import crypto from "crypto";
import { cookies } from "next/headers";

const GALLERY_COOKIE_PREFIX = "iluxy_gal_access_";
const PIN_ATTEMPT_COOKIE_PREFIX = "iluxy_pin_try_";
const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

// In-memory rate-limit fallback for non-cookie automated requests
const inMemoryPinAttempts = new Map();

function getSigningSecret() {
  return (
    process.env.GALLERY_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "iluxy-default-dev-secret"
  );
}

function signPayload(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedPayload(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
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
 * Constant-time PIN verification supporting both scrypt hashes and legacy plaintext PINs.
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

  const a = crypto.createHash("sha256").update(trimmedInput).digest();
  const b = crypto.createHash("sha256").update(trimmedStored).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function setGalleryAccessCookie(galleryId) {
  const cookieStore = await cookies();
  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const token = signPayload({ galleryId, exp });

  cookieStore.set(`${GALLERY_COOKIE_PREFIX}${galleryId}`, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 24 * 60 * 60,
  });
}

export async function hasGalleryAccessCookie(galleryId) {
  if (!galleryId) return false;
  const cookieStore = await cookies();
  const raw = cookieStore.get(`${GALLERY_COOKIE_PREFIX}${galleryId}`)?.value;
  const payload = verifySignedPayload(raw);
  return Boolean(payload && payload.galleryId === galleryId && payload.exp > Date.now());
}

function normalizeSlugKey(slug) {
  return String(slug || "").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

export async function getPinRateLimitStatus(slug) {
  const key = normalizeSlugKey(slug);
  const now = Date.now();

  const mem = inMemoryPinAttempts.get(key);
  if (mem && mem.lockedUntil && mem.lockedUntil > now) {
    return { blocked: true, remainingMs: mem.lockedUntil - now };
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(`${PIN_ATTEMPT_COOKIE_PREFIX}${key}`)?.value;
  const cookieData = verifySignedPayload(raw);
  if (cookieData && cookieData.lockedUntil && cookieData.lockedUntil > now) {
    return { blocked: true, remainingMs: cookieData.lockedUntil - now };
  }

  return { blocked: false, remainingMs: 0 };
}

export async function recordFailedPinAttempt(slug) {
  const key = normalizeSlugKey(slug);
  const now = Date.now();

  const cookieStore = await cookies();
  const raw = cookieStore.get(`${PIN_ATTEMPT_COOKIE_PREFIX}${key}`)?.value;
  const cookieData = verifySignedPayload(raw);
  const memData = inMemoryPinAttempts.get(key);

  const prevCount = Math.max(
    cookieData?.lockedUntil > now ? MAX_PIN_ATTEMPTS : cookieData?.count || 0,
    memData?.lockedUntil > now ? MAX_PIN_ATTEMPTS : memData?.count || 0
  );

  const nextCount = prevCount + 1;
  const lockedUntil = nextCount >= MAX_PIN_ATTEMPTS ? now + LOCKOUT_MS : 0;

  inMemoryPinAttempts.set(key, { count: nextCount, lockedUntil });

  const token = signPayload({ count: nextCount, lockedUntil });
  cookieStore.set(`${PIN_ATTEMPT_COOKIE_PREFIX}${key}`, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.ceil(LOCKOUT_MS / 1000),
  });

  return { count: nextCount, locked: lockedUntil > 0 };
}

export async function clearPinAttempts(slug) {
  const key = normalizeSlugKey(slug);
  inMemoryPinAttempts.delete(key);
  const cookieStore = await cookies();
  cookieStore.delete(`${PIN_ATTEMPT_COOKIE_PREFIX}${key}`);
}
