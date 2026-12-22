"use server";

import { createClient } from "@/lib/supabase/server";
import { ensureClientProfile, getAuthenticatedUserWithRole } from "@/lib/supabase/roles";
import {
  fetchInvoiceById,
  fetchUserBookings,
} from "@/lib/queries/booking";
import { revalidatePath } from "next/cache";

/**
 * Helper: Generate Random Unique Suffix
 */
function generateCodeSuffix() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < 4; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * 1. Ambil Semua Paket Aktif untuk Wizard Booking
 */
export async function getActivePackagesForBooking() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("packages")
    .select("id, name, slug, price, dp_amount, duration_hours, max_photos_retouch, description, features, cover_image_url, category_id, package_categories(id, name, slug)")
    .eq("is_active", true)
    .order("price", { ascending: true });

  if (error) {
    console.error("Gagal mengambil paket aktif:", error);
    return [];
  }

  return data || [];
}

/**
 * 2. Ambil slot waktu yang sudah terisi pada tanggal tertentu.
 * RPC SECURITY DEFINER melihat seluruh booking lintas pelanggan & paket,
 * tetapi hanya mengembalikan rentang jam (tanpa data pribadi).
 * Return: { slots, error } — error berisi pesan siap tampil, atau null.
 */
export async function getBookedSlotsForDate(sessionDate) {
  if (!sessionDate) return { slots: [], error: null };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_booked_slots_for_date", {
    p_date: sessionDate,
  });

  if (error) {
    console.error("Gagal mengambil slot terpesan:", error);
    const isMissingFunction =
      error.code === "PGRST202" || error.code === "42883" || error.code === "404";
    return {
      slots: [],
      error: isMissingFunction
        ? "Sistem ketersediaan jadwal belum aktif di database. Admin perlu menjalankan migrasi slot availability."
        : "Gagal memuat ketersediaan jadwal dari server.",
    };
  }

  return { slots: data || [], error: null };
}

/**
 * 3. Validasi Ketersediaan Slot (Anti Double-Booking Engine)
 * Cek global per tanggal + jam; package_id tidak ikut menentukan ketersediaan.
 */
export async function checkSlotAvailability(sessionDate, startTime, endTime) {
  if (!sessionDate || !startTime || !endTime) {
    return { available: false, error: "Parameter tanggal dan jam sesi tidak lengkap." };
  }

  const supabase = await createClient();
  const { data: isAvailable, error: rpcError } = await supabase.rpc(
    "check_slot_availability",
    {
      p_date: sessionDate,
      p_start: startTime,
      p_end: endTime,
    }
  );

  if (rpcError || typeof isAvailable !== "boolean") {
    console.error("Gagal memverifikasi ketersediaan slot:", rpcError);
    return {
      available: false,
      error:
        "Ketersediaan jadwal belum dapat diverifikasi. Pastikan migrasi slot availability sudah dijalankan di database.",
    };
  }

  return { available: isAvailable };
}

/**
 * 4. Buat Reservasi Pemesanan Baru & Terbitkan Tagihan Digital (PBI-09 & PBI-10)
 */
export async function createBookingOrder(payload) {
  const supabase = await createClient();

  // A. Verifikasi Autentikasi Pengguna
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "Sesi Anda telah berakhir atau belum login. Silakan login terlebih dahulu untuk melakukan reservasi.",
      requireLogin: true,
    };
  }

  const {
    packageId,
    sessionDate,
    startTime,
    endTime,
    locationType = "STUDIO",
    venueAddress,
    notes,
    customerName,
    customerPhone,
    instagram,
  } = payload;

  // B. Validasi Field Mandatori
  if (!packageId || !sessionDate || !startTime || !endTime) {
    return { error: "Paket, tanggal sesi, dan jam pemotretan wajib dipilih." };
  }

  if (locationType === "OUTDOOR" && (!venueAddress || venueAddress.trim() === "")) {
    return { error: "Alamat lokasi acara outdoor wajib dicantumkan." };
  }

  // C. Dapatkan atau Buat Record User & Customer
  const {
    customerId,
    error: profileErr,
    stage: profileStage,
  } = await ensureClientProfile(supabase, user, {
    fullName: customerName,
    phoneNumber: customerPhone,
    address: venueAddress || "Padang",
  });

  if (profileErr || !customerId) {
    console.error("Gagal sinkronisasi data pelanggan:", { profileStage, profileErr });
    if (profileStage === "users_email_conflict") {
      return {
        error:
          "Email akun Anda bentrok dengan data pengguna lain di database. Hubungi admin studio untuk sinkronisasi akun.",
      };
    }
    if (profileErr?.code === "42501") {
      return {
        error:
          "Akses penyimpanan profil pelanggan ditolak oleh kebijakan RLS Supabase. Jalankan ulang supabase_security_patch.sql di SQL Editor Supabase.",
      };
    }
    if (profileErr?.code === "23503") {
      return {
        error:
          "Profil pengguna belum tersinkronisasi di tabel public.users. Jalankan ulang supabase_security_patch.sql di SQL Editor Supabase.",
      };
    }
    return { error: "Gagal menghubungkan profil pelanggan ke database." };
  }

  // D. Hitung Harga Murni Server-Side (Cegah Client-Side Price Tampering)
  const { data: pkg, error: pkgErr } = await supabase
    .from("packages")
    .select("id, name, price, dp_amount, duration_hours, is_active")
    .eq("id", packageId)
    .single();

  if (pkgErr || !pkg || !pkg.is_active) {
    return { error: "Paket layanan tidak ditemukan atau sedang dinonaktifkan." };
  }

  const totalAmount = parseFloat(pkg.price);
  const dpAmount = parseFloat(pkg.dp_amount);
  const remainingAmount = totalAmount - dpAmount;

  // E. Anti Double-Booking Concurrency Check
  const availability = await checkSlotAvailability(sessionDate, startTime, endTime);
  if (!availability.available) {
    return {
      error:
        availability.error ||
        "Maaf, slot waktu pada tanggal dan jam tersebut baru saja dipesan oleh pelanggan lain. Silakan pilih jam atau tanggal lain.",
    };
  }

  // F. Format Kode Unik Booking & Invoice
  const now = new Date();
  const dateStr =
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0");
  const randomSuffix = generateCodeSuffix();

  const bookingCode = `IX-${dateStr}-${randomSuffix}`;
  const invoiceNumber = `INV-${dateStr}-${randomSuffix}`;

  const studioDefaultAddress = "Studio Iluxy Creative, Jl. Veteran No. 42B, Padang Barat, Kota Padang";
  const finalAddress = locationType === "STUDIO" ? studioDefaultAddress : venueAddress;
  const combinedNotes = [
    customerName ? `Pemesan: ${customerName}` : null,
    customerPhone ? `WA: ${customerPhone}` : null,
    instagram ? `IG: ${instagram}` : null,
    notes ? `Catatan: ${notes}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  // G. Insert Transaksi ke Tabel Bookings
  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .insert({
      booking_code: bookingCode,
      customer_id: customerId,
      package_id: pkg.id,
      session_date: sessionDate,
      start_time: startTime,
      end_time: endTime,
      location_type: locationType,
      venue_address: finalAddress,
      notes: combinedNotes,
      status: "PENDING_DP",
    })
    .select("id, booking_code")
    .single();

  if (bookingErr || !booking) {
    console.error("Gagal membuat booking:", bookingErr);
    if (bookingErr?.code === "23P01") {
      return {
        error:
          "Maaf, slot waktu pada tanggal dan jam tersebut baru saja dipesan oleh pelanggan lain. Silakan pilih jam atau tanggal lain.",
      };
    }
    return { error: "Gagal menyimpan jadwal pesanan. Silakan coba kembali." };
  }

  // H. Penerbitan Tagihan Digital di Tabel Invoices (Batas Bayar DP 24 Jam)
  const dueDate = new Date();
  dueDate.setHours(dueDate.getHours() + 24);

  const { data: invoice, error: invoiceErr } = await supabase
    .from("invoices")
    .insert({
      invoice_number: invoiceNumber,
      booking_id: booking.id,
      total_amount: totalAmount,
      dp_amount: dpAmount,
      remaining_amount: remainingAmount,
      status: "UNPAID",
      due_date: dueDate.toISOString(),
    })
    .select("id, invoice_number")
    .single();

  if (invoiceErr || !invoice) {
    console.error("Gagal menerbitkan invoice:", invoiceErr);
    // Rollback manual jika invoice gagal
    await supabase.from("bookings").delete().eq("id", booking.id);
    return { error: "Gagal menerbitkan lembar tagihan digital." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/admin/dashboard");

  return {
    success: true,
    bookingId: booking.id,
    bookingCode: booking.booking_code,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoice_number,
    message: "Reservasi berhasil diajukan! Mengalihkan ke lembar tagihan...",
  };
}

/**
 * 5. Ambil Detail Tagihan Invoice (PBI-12)
 */
export async function getInvoiceById(invoiceId) {
  if (!invoiceId) return null;

  const supabase = await createClient();
  return fetchInvoiceById(supabase, invoiceId);
}

/**
 * 6. Ambil Riwayat Booking Klien (PBI-11)
 */
export async function getUserBookings() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return [];

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!customer) return [];

  return fetchUserBookings(supabase, customer.id);
}

function describeRemainingDays(days) {
  if (days > 0) return `tersisa ${days} hari lagi`;
  if (days === 0) return "jatuh tempo hari ini";
  return `sudah lewat ${Math.abs(days)} hari`;
}

function mapBookingRpcError(error, action) {
  const isCancel = action === "cancel";
  const code = error?.code;
  const message = String(error?.message || "");

  if (code === "PGRST202" || /could not find the function/i.test(message)) {
    console.error(
      `RPC ${action === "cancel" ? "cancel_own_booking" : "reschedule_own_booking"} belum tersedia. Jalankan migrasi supabase/migrations/20261222_booking_customer_functions.sql.`,
      error
    );
    return isCancel
      ? "Layanan pembatalan belum dikonfigurasi di database. Hubungi admin studio."
      : "Layanan reschedule belum dikonfigurasi di database. Hubungi admin studio.";
  }

  if (message.includes("AUTH_REQUIRED")) {
    return "Sesi tidak valid. Silakan login kembali.";
  }
  if (message.includes("BOOKING_NOT_FOUND")) {
    return "Pesanan booking tidak ditemukan.";
  }
  if (message.includes("FORBIDDEN")) {
    return isCancel
      ? "Akses ditolak: Anda tidak memiliki wewenang membatalkan pesanan ini."
      : "Akses ditolak: Anda tidak berwenang mengubah jadwal pesanan ini.";
  }
  if (message.includes("ALREADY_CANCELLED")) {
    return "Pesanan ini sudah dibatalkan sebelumnya.";
  }
  if (message.includes("ALREADY_COMPLETED")) {
    return "Pesanan yang sudah selesai tidak dapat diubah.";
  }
  if (message.includes("ALREADY_FINAL")) {
    return "Pesanan yang sudah selesai atau dibatalkan tidak dapat dijadwalkan ulang.";
  }

  const h3Policy = message.match(/H3_POLICY:(-?\d+)/);
  if (h3Policy) {
    const days = Number(h3Policy[1]);
    return `Kebijakan H-3 Berlaku: Sesi Anda ${describeRemainingDays(days)}. Pembatalan mandiri hanya diizinkan minimal 3 hari sebelum tanggal sesi. Silakan hubungi admin studio via WhatsApp untuk konsultasi reschedule.`;
  }

  const h3Current = message.match(/H3_CURRENT:(-?\d+)/);
  if (h3Current) {
    const days = Number(h3Current[1]);
    return `Kebijakan H-3 Berlaku: Sesi saat ini ${describeRemainingDays(days)}. Hubungi admin via WhatsApp untuk bantuan reschedule.`;
  }

  if (message.includes("NEW_DATE_TOO_SOON")) {
    return "Tanggal sesi baru minimal besok (H+1).";
  }
  if (message.includes("INVALID_TIME_RANGE") || message.includes("INVALID_SCHEDULE")) {
    return "Tanggal dan jam sesi baru tidak valid.";
  }
  if (
    code === "23P01" ||
    message.includes("SLOT_CONFLICT") ||
    message.includes("no_overlapping_bookings")
  ) {
    return "Slot waktu baru bentrok dengan pesanan lain. Silakan pilih jam atau tanggal berbeda.";
  }

  console.error(
    `Gagal ${isCancel ? "membatalkan" : "mengubah jadwal"} booking:`,
    error
  );
  return isCancel
    ? "Gagal memproses pembatalan di database."
    : "Gagal menyimpan jadwal baru.";
}

/**
 * 7. Pembatalan Booking dengan Validasi Ketat Kebijakan H-3 (PBI-11)
 * Update dilakukan lewat RPC SECURITY DEFINER agar RLS tetap ketat dan
 * tidak ada update senyap 0 baris saat klien membatalkan booking sendiri.
 */
export async function cancelBooking(bookingId, reason = "") {
  const supabase = await createClient();
  const { user } = await getAuthenticatedUserWithRole(supabase);

  if (!user) {
    return { error: "Sesi tidak valid. Silakan login kembali." };
  }

  if (!bookingId) {
    return { error: "Pesanan booking tidak ditemukan." };
  }

  const cleanReason =
    typeof reason === "string" ? reason.trim().slice(0, 500) : "";

  const { error: rpcErr } = await supabase.rpc("cancel_own_booking", {
    p_booking_id: bookingId,
    p_reason: cleanReason || null,
  });

  if (rpcErr) {
    return { error: mapBookingRpcError(rpcErr, "cancel") };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/riwayat");
  return { success: true, message: "Pesanan berhasil dibatalkan." };
}

/**
 * 8. Pengajuan Reschedule Jadwal Sesi (Validasi H-3 & Anti Double-Booking)
 * RPC mengunci baris booking dan mengecek bentrok lintas pelanggan dengan aman.
 */
export async function rescheduleBooking(bookingId, newDate, newStartTime, newEndTime) {
  const supabase = await createClient();
  const { user } = await getAuthenticatedUserWithRole(supabase);

  if (!user) {
    return { error: "Sesi tidak valid. Silakan login kembali." };
  }

  if (!bookingId || !newDate || !newStartTime || !newEndTime) {
    return { error: "Tanggal dan jam sesi baru wajib diisi." };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(newDate))) {
    return { error: "Format tanggal tidak valid." };
  }

  if (newStartTime >= newEndTime) {
    return { error: "Jam selesai harus lebih akhir dari jam mulai." };
  }

  const { error: rpcErr } = await supabase.rpc("reschedule_own_booking", {
    p_booking_id: bookingId,
    p_new_date: newDate,
    p_new_start: newStartTime,
    p_new_end: newEndTime,
  });

  if (rpcErr) {
    return { error: mapBookingRpcError(rpcErr, "reschedule") };
  }

  revalidatePath("/dashboard");
  revalidatePath("/admin/verifikasi");
  revalidatePath("/admin/dashboard");
  return { success: true, message: "Jadwal sesi berhasil diperbarui!" };
}

/**
 * 9. Admin Ubah Status Operasional Booking (CONFIRMED / IN_PROGRESS / COMPLETED)
 */
export async function updateBookingStatusAdmin(bookingId, nextStatus) {
  const supabase = await createClient();
  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak mengubah status sesi." };
  }

  const allowed = new Set(["CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);
  if (!bookingId || !allowed.has(nextStatus)) {
    return { error: "Status booking tidak valid." };
  }

  const { error } = await supabase
    .from("bookings")
    .update({
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookingId);

  if (error) {
    return { error: "Gagal memperbarui status booking." };
  }

  revalidatePath("/admin/verifikasi");
  revalidatePath("/admin/dashboard");
  revalidatePath("/dashboard");

  return { success: true, message: `Status pesanan berhasil diubah ke ${nextStatus}.` };
}
