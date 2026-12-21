import test from "node:test";
import assert from "node:assert/strict";

import {
  formatRupiahPlain,
  generateBarcodeBars,
  getPackageCode,
  terbilangRupiah,
} from "../lib/invoice/format.js";
import {
  buildGalleryReadyWaUrl,
  buildPaymentVerifiedWaUrl,
  formatWhatsAppNumber,
} from "../lib/notifications/whatsapp.js";
import {
  getSafeImageExtension,
  isAllowedImageMimeType,
  sanitizeRedirectUrl,
  validateImageMagicBytes,
} from "../lib/security/validation.js";

test("terbilangRupiah converts Indonesian amounts accurately", () => {
  assert.equal(terbilangRupiah(0), "Nol Rupiah");
  assert.equal(terbilangRupiah(1000), "Seribu Rupiah");
  assert.equal(terbilangRupiah(1500000), "Satu Juta Lima Ratus Ribu Rupiah");
  assert.equal(terbilangRupiah(5000000), "Lima Juta Rupiah");
  assert.equal(terbilangRupiah(11500000), "Sebelas Juta Lima Ratus Ribu Rupiah");
});

test("formatRupiahPlain, getPackageCode, and generateBarcodeBars are deterministic", () => {
  assert.equal(formatRupiahPlain(5000000), "5.000.000");
  assert.equal(getPackageCode("wedding-royale-gold", "Wedding Royale Gold"), "PKT-WRG");
  const a = generateBarcodeBars("INV-20261222-ABCD");
  const b = generateBarcodeBars("INV-20261222-ABCD");
  assert.deepEqual(a, b);
  assert.ok(a.bars.length > 10 && a.totalWidth > 0);
});

test("WhatsApp helpers normalize Indonesian phone numbers and build valid links", () => {
  assert.equal(formatWhatsAppNumber("0812-3456-7890"), "6281234567890");
  assert.equal(formatWhatsAppNumber("+62 895 3360 75846"), "62895336075846");
  const payUrl = buildPaymentVerifiedWaUrl({
    phone: "081234567890",
    clientName: "Budi",
    invoiceNumber: "INV-001",
    bookingCode: "IX-001",
    isPaid: true,
  });
  assert.ok(payUrl.startsWith("https://wa.me/6281234567890?text="));

  const galUrl = buildGalleryReadyWaUrl({
    phone: "081234567890",
    clientName: "Budi",
    galleryTitle: "Wedding Budi",
    slug: "wedding-budi",
    pin: "123456",
    origin: "https://iluxy.test",
  });
  assert.ok(galUrl.includes("wedding-budi"));
});

test("security validation rejects unsafe redirects, MIME types, and non-image magic bytes", () => {
  assert.equal(sanitizeRedirectUrl("/dashboard", "/login"), "/dashboard");
  assert.equal(sanitizeRedirectUrl("https://evil.example", "/dashboard"), "/dashboard");
  assert.equal(sanitizeRedirectUrl("//evil.example", "/dashboard"), "/dashboard");

  assert.equal(isAllowedImageMimeType("image/jpeg"), true);
  assert.equal(isAllowedImageMimeType("image/svg+xml"), false);
  assert.equal(getSafeImageExtension("image/png"), "png");
  assert.equal(getSafeImageExtension("text/html", "jpg"), "jpg");

  // Minimal valid 12-byte JPEG header (FF D8 FF E0 ...)
  assert.equal(
    validateImageMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
    true
  );
  // Minimal valid 12-byte PNG header (89 50 4E 47 ...)
  assert.equal(
    validateImageMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])),
    true
  );
  // Minimal valid 12-byte WebP header (RIFF????WEBP)
  assert.equal(validateImageMagicBytes(Buffer.from("RIFF0000WEBP", "ascii")), true);
  // Too short or spoofed SVG payload
  assert.equal(validateImageMagicBytes(Buffer.from([0xff, 0xd8, 0xff])), false);
  assert.equal(validateImageMagicBytes(Buffer.from("<svg onload=alert(1)>")), false);
});
