/**
 * Pure security validation and timezone helpers for server actions and API routes.
 */

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export function isAllowedImageMimeType(mimeType) {
  return ALLOWED_IMAGE_MIME_TYPES.has((mimeType || "").toLowerCase());
}

/**
 * Verifies binary magic bytes so spoofed Content-Type or SVG/HTML payloads are rejected.
 */
export function validateImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return false;
  const headerHex = buffer.toString("hex", 0, 4).toLowerCase();

  const isJpeg = headerHex.startsWith("ffd8ff");
  const isPng = headerHex === "89504e47";
  const isWebp =
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";

  return isJpeg || isPng || isWebp;
}

/**
 * Derives a safe file extension without trusting raw user filename segments.
 */
export function getSafeImageExtension(mimeType, fallback = "jpg") {
  const normalized = (mimeType || "").toLowerCase();
  if (normalized === "image/png") return "png";
  if (normalized === "image/webp") return "webp";
  if (normalized === "image/jpeg" || normalized === "image/jpg") return "jpg";
  return fallback;
}

/**
 * Prevents open redirects including protocol-relative URLs (//) and backslash bypasses (/\).
 */
export function sanitizeRedirectUrl(redirectTo, fallback = "/dashboard") {
  if (!redirectTo || typeof redirectTo !== "string") return fallback;
  const trimmed = redirectTo.trim();
  const isSafe =
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\") &&
    !/[\r\n\0]/.test(trimmed);

  return isSafe ? trimmed : fallback;
}

/**
 * Returns today's date normalized to 00:00:00 in Asia/Jakarta (WIB / UTC+7).
 */
export function getJakartaToday(now = new Date()) {
  const jakartaParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = Number(jakartaParts.find((p) => p.type === "year")?.value);
  const month = Number(jakartaParts.find((p) => p.type === "month")?.value);
  const day = Number(jakartaParts.find((p) => p.type === "day")?.value);

  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Parses a YYYY-MM-DD session_date string to UTC midnight for skew-free day difference math.
 */
export function parseSessionDateOnly(dateString) {
  if (!dateString || typeof dateString !== "string") return null;
  const [y, m, d] = dateString.split("T")[0].split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * Calendar-day difference between a session date and a Jakarta "today" date.
 * Positive = days remaining, 0 = today, negative = days in the past.
 */
export function getSessionDayDiff(sessionDate, today = getJakartaToday()) {
  const session = parseSessionDateOnly(sessionDate);
  if (
    !session ||
    !(today instanceof Date) ||
    Number.isNaN(today.getTime())
  ) {
    return null;
  }

  return Math.round((session.getTime() - today.getTime()) / 86400000);
}
