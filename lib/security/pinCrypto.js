import crypto from "crypto";

function getSigningSecret() {
  return (
    process.env.GALLERY_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "iluxy-default-dev-secret"
  );
}

function getPinEncryptionKey() {
  return crypto.createHash("sha256").update(getSigningSecret()).digest();
}

/**
 * Encrypts a 6-digit gallery PIN with AES-256-GCM so Admins can view it
 * while keeping it encrypted at rest in the database.
 */
export function encryptGalleryPin(pin) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getPinEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(String(pin).trim(), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `enc:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts an AES-256-GCM encrypted PIN (returns null for one-way scrypt hashes).
 */
export function decryptGalleryPin(storedPin) {
  if (typeof storedPin !== "string") return null;
  const trimmed = storedPin.trim();
  if (trimmed.startsWith("scrypt:")) return null;
  if (!trimmed.startsWith("enc:")) return trimmed;

  const [, ivHex, tagHex, dataHex] = trimmed.split(":");
  if (!ivHex || !tagHex || !dataHex) return null;

  try {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getPinEncryptionKey(),
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Hash a 6-digit gallery PIN using scrypt with a random per-PIN salt.
 */
export function hashGalleryPin(pin) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(pin).trim(), salt, 32).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

/**
 * Constant-time PIN verification supporting enc: (AES-GCM), scrypt:, and legacy plaintext.
 */
export function constantTimePinEquals(inputPin, storedPin) {
  if (typeof inputPin !== "string" || typeof storedPin !== "string") return false;
  const trimmedStored = storedPin.trim();
  const trimmedInput = inputPin.trim();

  if (trimmedStored.startsWith("scrypt:")) {
    const [, salt, hexHash] = trimmedStored.split(":");
    if (!salt || !hexHash) return false;
    const derived = crypto.scryptSync(trimmedInput, salt, 32);
    const expected = Buffer.from(hexHash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  const plainStored = trimmedStored.startsWith("enc:")
    ? decryptGalleryPin(trimmedStored)
    : trimmedStored;
  if (plainStored === null) return false;

  const a = crypto.createHash("sha256").update(trimmedInput).digest();
  const b = crypto.createHash("sha256").update(plainStored).digest();
  return crypto.timingSafeEqual(a, b);
}
