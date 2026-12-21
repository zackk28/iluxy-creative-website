/**
 * Helper untuk membangun tautan notifikasi WhatsApp pre-filled (tanpa API key berbayar).
 * Catatan: Untuk pengiriman email otomatis (Resend), tambahkan RESEND_API_KEY di .env.local.
 */

export function formatWhatsAppNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function buildPaymentVerifiedWaUrl({ phone, clientName, invoiceNumber, bookingCode, isPaid }) {
  const wa = formatWhatsAppNumber(phone);
  if (!wa) return null;

  const statusText = isPaid
    ? "pembayaran Anda telah LUNAS 100% dan terverifikasi"
    : "uang muka (DP) Anda telah terverifikasi dan jadwal sesi resmi dikunci";

  const text = `Halo ${clientName || "Kak"}, ${statusText}.\n\nNo. Faktur: ${invoiceNumber}\nKode Booking: ${bookingCode}\n\nTerima kasih telah memilih Iluxy Creative Padang!`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
}

export function buildPaymentRejectedWaUrl({ phone, clientName, invoiceNumber, reason }) {
  const wa = formatWhatsAppNumber(phone);
  if (!wa) return null;

  const text = `Halo ${clientName || "Kak"}, mohon maaf bukti pembayaran untuk faktur ${invoiceNumber} belum dapat kami verifikasi.\n\nAlasan: ${reason || "Struk tidak terbaca / mutasi belum sesuai"}\n\nSilakan unggah ulang bukti transfer yang jelas melalui halaman invoice Anda. Terima kasih — Iluxy Creative Padang.`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
}

export function buildGalleryReadyWaUrl({ phone, clientName, galleryTitle, slug, pin, origin }) {
  const wa = formatWhatsAppNumber(phone);
  if (!wa) return null;

  const link = `${origin || ""}/galeri/${slug}`;
  const text = `Halo ${clientName || "Kak"}, galeri foto privat Anda "${galleryTitle}" di Iluxy Creative Padang sudah siap!\n\nLink Galeri: ${link}\nPIN Akses: ${pin}\n\nSilakan login dan pilih foto favorit Anda untuk proses retouch & cetak album.`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
}
