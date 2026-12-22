"use server";

import crypto from "crypto";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserWithRole } from "@/lib/supabase/roles";
import {
  clearPinAttempts,
  constantTimePinEquals,
  decryptGalleryPin,
  encryptGalleryPin,
  getPinRateLimitStatus,
  hasGalleryAccessCookie,
  recordFailedPinAttempt,
  setGalleryAccessCookie,
} from "@/lib/security/gallerySession";
import { revalidatePath } from "next/cache";

/**
 * Helper otorisasi akses galeri privat:
 * Valid jika Admin, pemilik booking, atau memegang signed HttpOnly PIN cookie.
 */
async function isGalleryAuthorized(supabase, galleryId) {
  if (!galleryId) return false;

  const { user, role } = await getAuthenticatedUserWithRole(supabase);
  if (role === "ADMIN") return true;

  if (await hasGalleryAccessCookie(galleryId)) return true;

  if (user) {
    const { data: owned } = await supabase
      .from("galleries")
      .select("id, bookings(customers(user_id))")
      .eq("id", galleryId)
      .maybeSingle();

    if (owned?.bookings?.customers?.user_id === user.id) {
      return true;
    }
  }

  return false;
}

/**
 * 1. Ambil Data Galeri Berdasarkan Slug Akses (Tanpa access_pin_hash & PII sensitif)
 */
export async function getGalleryBySlug(slug) {
  if (!slug) return null;

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("galleries")
    .select(`
      id,
      booking_id,
      title,
      access_slug,
      max_selection_quota,
      status,
      published_at,
      expires_at,
      created_at,
      bookings (
        id,
        booking_code,
        session_date,
        packages (
          name,
          slug,
          max_photos_retouch
        ),
        customers (
          user_id,
          city,
          users (
            full_name
          )
        ),
        invoices (
          id,
          invoice_number,
          total_amount,
          remaining_amount,
          status
        )
      )
    `)
    .eq("access_slug", slug)
    .maybeSingle();

  if (error) {
    console.warn("Gagal membaca galeri untuk slug:", slug, error.message);
    return null;
  }

  return data || null;
}

/**
 * 1b. Cari Slug Galeri dari Input Bebas (slug, URL /galeri/..., atau kode booking)
 */
export async function resolveGalleryAccessSlug(rawInput) {
  const input = String(rawInput || "").trim();
  if (!input) {
    return { error: "Masukkan slug, tautan, atau kode booking galeri." };
  }

  let candidate = input;
  // Ekstrak slug jika user menempelkan URL penuh atau path /galeri/...
  const pathMatch = input.match(/\/galeri\/([^/?#\s]+)/i);
  if (pathMatch?.[1]) {
    candidate = decodeURIComponent(pathMatch[1]);
  }
  const normalizedSlug = candidate
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-_]/g, "");

  const supabase = await createClient();

  // 1. Cocokkan access_slug langsung
  if (normalizedSlug) {
    const { data: bySlug } = await supabase
      .from("galleries")
      .select("access_slug")
      .ilike("access_slug", normalizedSlug)
      .maybeSingle();

    if (bySlug?.access_slug) {
      return { slug: bySlug.access_slug };
    }
  }

  // 2. Cocokkan kode booking (mis. IX-20261222-FAUZ)
  const { data: byBooking } = await supabase
    .from("bookings")
    .select("galleries(access_slug)")
    .ilike("booking_code", candidate)
    .maybeSingle();

  const bookingGallery = Array.isArray(byBooking?.galleries)
    ? byBooking.galleries[0]
    : byBooking?.galleries;
  if (bookingGallery?.access_slug) {
    return { slug: bookingGallery.access_slug };
  }

  // 3. Cocokkan judul galeri (escape wildcard SQL LIKE)
  const safeTitle = candidate.replace(/[%_\\]/g, "\\$&");
  const { data: byTitle } = await supabase
    .from("galleries")
    .select("access_slug")
    .ilike("title", `%${safeTitle}%`)
    .limit(1)
    .maybeSingle();

  if (byTitle?.access_slug) {
    return { slug: byTitle.access_slug };
  }

  return {
    error: "Galeri tidak ditemukan. Periksa kembali slug, kode booking, atau tautan dari studio.",
  };
}

/**
 * 2. Verifikasi PIN 6-Digit Galeri (PBI-16) dengan Constant-Time Check & Server Lockout
 */
export async function verifyGalleryPin(slug, inputPin) {
  if (!slug || !inputPin) {
    return { success: false, error: "Slug galeri dan PIN 6-digit wajib diisi." };
  }

  const rateLimit = await getPinRateLimitStatus(slug);
  if (rateLimit.blocked) {
    const mins = Math.max(1, Math.ceil(rateLimit.remainingMs / 60000));
    return {
      success: false,
      lockedOut: true,
      error: `Terlalu banyak percobaan PIN salah. Akses dikunci sementara selama ${mins} menit.`,
    };
  }

  const supabase = await createClient();

  const { data: gallery, error } = await supabase
    .from("galleries")
    .select("id, access_pin_hash, status")
    .eq("access_slug", slug)
    .single();

  if (error || !gallery) {
    return { success: false, error: "Galeri foto tidak ditemukan." };
  }

  const isMatch = constantTimePinEquals(inputPin, gallery.access_pin_hash);

  if (!isMatch) {
    const attempt = await recordFailedPinAttempt(slug);
    return {
      success: false,
      lockedOut: attempt.locked,
      attemptCount: attempt.count,
      error: attempt.locked
        ? "Terlalu banyak percobaan PIN salah (5x). Akses dikunci sementara selama 15 menit."
        : "PIN 6-digit yang Anda masukkan salah. Silakan periksa kembali pesan dari studio.",
    };
  }

  await clearPinAttempts(slug);
  await setGalleryAccessCookie(gallery.id);

  // Ambil aset preview watermark & pilihan proofing setelah PIN lolos
  const [{ data: mediaAssets }, { data: selections }] = await Promise.all([
    supabase
      .from("media_assets")
      .select("id, gallery_id, file_name, watermark_url, thumbnail_url, width, height, sort_order")
      .eq("gallery_id", gallery.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("proofing_selections")
      .select("id, gallery_id, media_asset_id, customer_notes, selected_at")
      .eq("gallery_id", gallery.id),
  ]);

  return {
    success: true,
    galleryId: gallery.id,
    mediaAssets: mediaAssets || [],
    selections: selections || [],
    message: "PIN valid! Selamat datang di Private Gallery Anda.",
  };
}

/**
 * 3. Ambil Semua Foto Preview Ber-Watermark dalam Galeri (Tanpa original_url)
 */
export async function getGalleryMediaAssets(galleryId) {
  if (!galleryId) return [];

  const supabase = await createClient();
  const authorized = await isGalleryAuthorized(supabase, galleryId);
  if (!authorized) return [];

  const { data, error } = await supabase
    .from("media_assets")
    .select("id, gallery_id, file_name, watermark_url, thumbnail_url, width, height, sort_order")
    .eq("gallery_id", galleryId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Gagal mengambil aset foto galeri:", error);
    return [];
  }

  return data || [];
}

/**
 * 4. Ambil Daftar Foto yang Sudah Dipilih Klien (Proofing)
 */
export async function getProofingSelections(galleryId) {
  if (!galleryId) return [];

  const supabase = await createClient();
  const authorized = await isGalleryAuthorized(supabase, galleryId);
  if (!authorized) return [];

  const { data, error } = await supabase
    .from("proofing_selections")
    .select("id, gallery_id, media_asset_id, customer_notes, selected_at")
    .eq("gallery_id", galleryId);

  if (error) {
    console.error("Gagal mengambil data kurasi proofing:", error);
    return [];
  }

  return data || [];
}

/**
 * 5. Toggle Pilihan Foto Proofing & Catatan Retouch (PBI-17)
 */
export async function toggleProofingSelection(galleryId, mediaAssetId, customerNotes = "") {
  const supabase = await createClient();
  const { role } = await getAuthenticatedUserWithRole(supabase);
  if (role === "ADMIN") {
    return {
      error: "Mode baca saja: Admin tidak dapat mengubah pilihan foto cetak milik klien.",
    };
  }
  if (!(await isGalleryAuthorized(supabase, galleryId))) {
    return { error: "Akses ditolak: Silakan verifikasi PIN galeri terlebih dahulu." };
  }

  // A. Ambil kuota maksimal dari galeri
  const { data: gallery, error: galErr } = await supabase
    .from("galleries")
    .select("id, access_slug, max_selection_quota, status")
    .eq("id", galleryId)
    .single();

  if (galErr || !gallery) {
    return { error: "Galeri tidak ditemukan." };
  }

  if (gallery.status === "PROOFING_SUBMITTED" || gallery.status === "CLOSED") {
    return { error: "Kurasi telah difinalisasi dan terkunci untuk proses cetak album." };
  }

  // B. Cek apakah foto ini sudah dipilih sebelumnya
  const { data: existing } = await supabase
    .from("proofing_selections")
    .select("id")
    .eq("gallery_id", galleryId)
    .eq("media_asset_id", mediaAssetId)
    .maybeSingle();

  if (existing) {
    // Hapus dari pilihan (uncheck)
    const { error: delErr } = await supabase
      .from("proofing_selections")
      .delete()
      .eq("id", existing.id);

    if (delErr) return { error: "Gagal membatalkan pilihan foto." };

    revalidatePath(`/galeri/${gallery.access_slug}`);
    return { success: true, action: "REMOVED", message: "Foto dihapus dari daftar kurasi cetak." };
  } else {
    // Cek batas kuota maksimal cetak
    const { count, error: countErr } = await supabase
      .from("proofing_selections")
      .select("id", { count: "exact", head: true })
      .eq("gallery_id", galleryId);

    const currentCount = count || 0;
    if (currentCount >= gallery.max_selection_quota) {
      return {
        error: `Kuota cetak album telah mencapai batas maksimal (${gallery.max_selection_quota} foto). Hapus beberapa foto terlebih dahulu jika ingin menggantinya.`,
      };
    }

    // Tambahkan foto ke daftar kurasi
    const { error: insErr } = await supabase
      .from("proofing_selections")
      .insert({
        gallery_id: galleryId,
        media_asset_id: mediaAssetId,
        customer_notes: customerNotes || null,
      });

    if (insErr) return { error: "Gagal memilih foto." };

    revalidatePath(`/galeri/${gallery.access_slug}`);
    return { success: true, action: "ADDED", message: "Foto berhasil ditambahkan ke kurasi cetak album!" };
  }
}

/**
 * 6. Simpan / Perbarui Catatan Retouch Khusus pada Foto Tertentu (PBI-17)
 */
export async function updateRetouchNote(galleryId, mediaAssetId, customerNotes) {
  const supabase = await createClient();
  const { role } = await getAuthenticatedUserWithRole(supabase);
  if (role === "ADMIN") {
    return {
      error: "Mode baca saja: Admin tidak dapat mengubah catatan retouch milik klien.",
    };
  }
  if (!(await isGalleryAuthorized(supabase, galleryId))) {
    return { error: "Akses ditolak: Silakan verifikasi PIN galeri terlebih dahulu." };
  }

  const { error } = await supabase
    .from("proofing_selections")
    .update({ customer_notes: customerNotes })
    .eq("gallery_id", galleryId)
    .eq("media_asset_id", mediaAssetId);

  if (error) {
    return { error: "Gagal menyimpan catatan retouch foto." };
  }

  return { success: true, message: "Catatan retouch tersimpan!" };
}

/**
 * 7. Finalisasi Kurasi Album (Kunci Pilihan Klien) (PBI-17)
 */
export async function finalizeProofing(galleryId) {
  const supabase = await createClient();
  const { role } = await getAuthenticatedUserWithRole(supabase);
  if (role === "ADMIN") {
    return {
      error: "Mode baca saja: Hanya klien yang dapat memfinalisasi kurasi foto cetak.",
    };
  }
  if (!(await isGalleryAuthorized(supabase, galleryId))) {
    return { error: "Akses ditolak: Silakan verifikasi PIN galeri terlebih dahulu." };
  }

  const { data: gallery, error: fetchErr } = await supabase
    .from("galleries")
    .select("id, access_slug, max_selection_quota")
    .eq("id", galleryId)
    .single();

  if (fetchErr || !gallery) {
    return { error: "Galeri tidak ditemukan." };
  }

  // Hitung berapa foto yang sudah dipilih
  const { count } = await supabase
    .from("proofing_selections")
    .select("id", { count: "exact", head: true })
    .eq("gallery_id", galleryId);

  if (!count || count === 0) {
    return { error: "Silakan pilih minimal 1 foto sebelum melakukan finalisasi kurasi." };
  }

  const { error: updateErr } = await supabase
    .from("galleries")
    .update({
      status: "PROOFING_SUBMITTED",
      updated_at: new Date().toISOString(),
    })
    .eq("id", galleryId);

  if (updateErr) {
    return { error: "Gagal memfinalisasi kurasi album." };
  }

  revalidatePath(`/galeri/${gallery.access_slug}`);
  revalidatePath("/admin/dashboard");

  return {
    success: true,
    message: `Kurasi ${count} foto berhasil difinalisasi dan dikirimkan ke tim editor album studio Iluxy Creative!`,
  };
}

/**
 * 8. Gated Master ZIP Generation (PBI-18)
 */
export async function getMasterZipDownloadToken(galleryId) {
  const supabase = await createClient();
  if (!(await isGalleryAuthorized(supabase, galleryId))) {
    return { error: "Akses ditolak: Silakan verifikasi PIN galeri terlebih dahulu." };
  }

  // Ambil galeri dan periksa status lunas invoice
  const { data: gallery, error: galErr } = await supabase
    .from("galleries")
    .select(`
      id,
      title,
      master_zip_path,
      bookings (
        id,
        invoices (
          id,
          status,
          total_amount,
          remaining_amount
        )
      )
    `)
    .eq("id", galleryId)
    .single();

  if (galErr || !gallery) {
    return { error: "Galeri tidak ditemukan." };
  }

  const invoice = Array.isArray(gallery.bookings?.invoices)
    ? gallery.bookings.invoices[0]
    : gallery.bookings?.invoices;

  // Syarat Mutlak Lunas 100%
  if (!invoice || invoice.status !== "PAID") {
    return {
      locked: true,
      error: "Unduhan Master ZIP Resolusi Tinggi hanya dapat diakses setelah tagihan lunas 100%.",
      invoiceId: invoice?.id,
      remainingAmount: invoice?.remaining_amount || 0,
    };
  }

  if (!gallery.master_zip_path) {
    return {
      locked: false,
      unavailable: true,
      error:
        "Arsip Master ZIP resolusi tinggi belum diunggah oleh admin studio. Silakan hubungi admin melalui WhatsApp untuk konfirmasi pengemasan file.",
    };
  }

  // Generate Token Acak Kriptografis Berlaku 48 Jam
  const token = `ZIP-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 48);

  const downloadEndpoint = `/api/download/master/${token}`;

  const { error: insertErr } = await supabase.from("master_downloads").insert({
    gallery_id: galleryId,
    download_token: token,
    zip_file_url: gallery.master_zip_path,
    expires_at: expiresAt.toISOString(),
  });

  if (insertErr) {
    console.error("Gagal membuat token unduhan Master ZIP:", insertErr);
    return { error: "Gagal membuat tautan unduhan Master ZIP." };
  }

  return {
    locked: false,
    success: true,
    downloadToken: token,
    downloadUrl: downloadEndpoint,
    expiresAt: expiresAt.toISOString(),
    message: "Akses master ZIP disetujui! Link unduh aktif selama 48 jam.",
  };
}

/**
 * 9. Admin Upload Batch Metadata Foto Galeri (file sudah diunggah ke Supabase Storage)
 */
export async function uploadGalleryPhotosBatch(galleryId, photos) {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak mengunggah foto galeri." };
  }

  if (!galleryId || !Array.isArray(photos) || photos.length === 0) {
    return { error: "Data foto tidak valid." };
  }

  // Tolak base64 data URI agar database tidak terbebani dan pastikan watermark & original terpisah
  for (const p of photos) {
    if (
      !p?.watermarkUrl ||
      !p?.originalUrl ||
      String(p.watermarkUrl).startsWith("data:") ||
      String(p.originalUrl).startsWith("data:")
    ) {
      return {
        error:
          "Keamanan & Storage: Foto harus diunggah ke bucket Supabase Storage terlebih dahulu (bukan base64 data URL).",
      };
    }
    if (String(p.originalUrl).includes("..")) {
      return { error: "Path berkas foto original tidak valid." };
    }
  }

  const { data: lastPhoto } = await supabase
    .from("media_assets")
    .select("sort_order")
    .eq("gallery_id", galleryId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const startOrder = (Number(lastPhoto?.sort_order) || 0) + 1;

  // Masukkan rekaman media_assets
  const records = photos.map((p, index) => ({
    gallery_id: galleryId,
    file_name: String(p.fileName || `photo-${startOrder + index}.jpg`).slice(0, 200),
    original_url: p.originalUrl,
    watermark_url: p.watermarkUrl,
    thumbnail_url: p.thumbnailUrl || p.watermarkUrl,
    file_size_bytes: Number(p.fileSizeBytes) > 0 ? Number(p.fileSizeBytes) : null,
    width: Number(p.width) > 0 ? Math.round(Number(p.width)) : null,
    height: Number(p.height) > 0 ? Math.round(Number(p.height)) : null,
    sort_order: startOrder + index,
  }));

  const { data, error } = await supabase
    .from("media_assets")
    .insert(records)
    .select("id");

  if (error) {
    console.error("Gagal simpan media assets:", error);
    return { error: "Gagal menyimpan metadata foto ke basis data." };
  }

  // Update status galeri menjadi PUBLISHED jika sebelumnya DRAFT
  await supabase
    .from("galleries")
    .update({
      status: "PUBLISHED",
      published_at: new Date().toISOString(),
    })
    .eq("id", galleryId)
    .eq("status", "DRAFT");

  revalidatePath("/admin/galeri");

  return {
    success: true,
    count: data.length,
    message: `${data.length} foto berhasil diunggah dan galeri dipublikasikan!`,
  };
}

/**
 * 9b. Simpan Path Arsip Master ZIP Galeri di Bucket Privat 'master-zips'
 */
export async function saveGalleryMasterZip(galleryId, storagePath) {
  const supabase = await createClient();
  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak mengatur Master ZIP." };
  }

  const cleanPath = String(storagePath || "").trim();
  if (
    !galleryId ||
    !cleanPath ||
    cleanPath.startsWith("/") ||
    cleanPath.includes("..") ||
    !cleanPath.toLowerCase().endsWith(".zip")
  ) {
    return { error: "Path arsip Master ZIP tidak valid (wajib file .zip di bucket master-zips)." };
  }

  const { data: existing } = await supabase
    .from("galleries")
    .select("id, access_slug, master_zip_path")
    .eq("id", galleryId)
    .maybeSingle();

  if (!existing) {
    return { error: "Galeri tidak ditemukan." };
  }

  const { error: updateErr } = await supabase
    .from("galleries")
    .update({
      master_zip_path: cleanPath,
      updated_at: new Date().toISOString(),
    })
    .eq("id", galleryId);

  if (updateErr) {
    console.error("Gagal menyimpan master_zip_path:", updateErr);
    return {
      error:
        "Gagal menyimpan path Master ZIP ke database. Pastikan kolom 'master_zip_path' pada tabel galleries sudah ditambahkan (jalankan supabase_security_patch.sql).",
    };
  }

  // Hapus file ZIP lama jika diganti dengan arsip baru
  if (existing.master_zip_path && existing.master_zip_path !== cleanPath) {
    await supabase.storage.from("master-zips").remove([existing.master_zip_path]);
  }

  revalidatePath("/admin/galeri");
  revalidatePath(`/galeri/${existing.access_slug}`);

  return {
    success: true,
    masterZipPath: cleanPath,
    message: "Arsip Master ZIP berhasil disimpan dan siap diunduh klien setelah lunas.",
  };
}

/**
 * 10. Ambil Ringkasan Semua Galeri untuk Admin (PBI-15)
 */
export async function getAdminGalleriesOverview() {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { galleries: [], unassignedBookings: [] };
  }

  // 1. Ambil semua galeri
  const { data: galleries, error: galErr } = await supabase
    .from("galleries")
    .select(`
      id,
      booking_id,
      title,
      access_slug,
      access_pin_hash,
      max_selection_quota,
      master_zip_path,
      status,
      published_at,
      created_at,
      bookings (
        id,
        booking_code,
        session_date,
        packages (
          name,
          max_photos_retouch
        ),
        customers (
          users (
            full_name,
            phone_number
          )
        ),
        invoices (
          id,
          status,
          total_amount,
          remaining_amount
        )
      ),
      media_assets (
        id
      ),
      proofing_selections (
        id
      )
    `)
    .order("created_at", { ascending: false });

  if (galErr) {
    console.error("Gagal mengambil daftar galeri admin:", galErr);
  }

  // 2. Ambil pesanan yang belum dibuatkan galeri
  const { data: bookings } = await supabase
    .from("bookings")
    .select(`
      id,
      booking_code,
      session_date,
      packages (
        name,
        max_photos_retouch
      ),
      customers (
        users (
          full_name,
          phone_number
        )
      )
    `)
    .in("status", ["CONFIRMED", "COMPLETED"])
    .order("session_date", { ascending: false });

  const existingBookingIds = new Set((galleries || []).map((g) => g.booking_id));
  const unassignedBookings = (bookings || []).filter((b) => !existingBookingIds.has(b.id));

  const mappedGalleries = (galleries || []).map((g) => ({
    ...g,
    display_pin: decryptGalleryPin(g.access_pin_hash),
  }));

  return {
    galleries: mappedGalleries,
    unassignedBookings: unassignedBookings || [],
  };
}

/**
 * 11. Buat atau Edit Konfigurasi Galeri (PBI-15)
 */
export async function createOrUpdateBookingGallery(formData) {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak mengatur galeri." };
  }

  const galleryId = formData.get("galleryId");
  const bookingId = formData.get("bookingId");
  const title = formData.get("title")?.trim();
  const accessSlug = formData.get("accessSlug")?.trim()?.toLowerCase()?.replace(/\s+/g, "-");
  const pin = formData.get("pin")?.trim();
  const maxQuota = parseInt(formData.get("maxQuota") || "20", 10);

  if (!title || !accessSlug || !pin) {
    return { error: "Judul galeri, slug URL akses, dan PIN 6-digit wajib diisi." };
  }

  if (pin.length !== 6 || !/^\d+$/.test(pin)) {
    return { error: "PIN akses wajib berupa 6 digit angka numerik." };
  }

  const encryptedPin = encryptGalleryPin(pin);

  if (galleryId) {
    // Update
    const { error } = await supabase
      .from("galleries")
      .update({
        title,
        access_slug: accessSlug,
        access_pin_hash: encryptedPin,
        max_selection_quota: maxQuota,
        updated_at: new Date().toISOString(),
      })
      .eq("id", galleryId);

    if (error) {
      if (error.code === "23505") {
        return { error: `Slug URL "${accessSlug}" telah digunakan oleh sesi lain. Gunakan slug unik.` };
      }
      return { error: "Gagal memperbarui pengaturan galeri." };
    }

    revalidatePath("/admin/galeri");
    revalidatePath(`/galeri/${accessSlug}`);
    return { success: true, message: "Pengaturan galeri berhasil diperbarui!" };
  } else {
    // Insert baru
    if (!bookingId) {
      return { error: "ID Pesanan wajib dipilih untuk membuat galeri baru." };
    }

    const { data, error } = await supabase
      .from("galleries")
      .insert({
        booking_id: bookingId,
        title,
        access_slug: accessSlug,
        access_pin_hash: encryptedPin,
        max_selection_quota: maxQuota,
        status: "DRAFT",
      })
      .select("id")
      .single();

    if (error) {
      if (error.code === "23505") {
        return { error: `Slug URL "${accessSlug}" telah digunakan. Silakan modifikasi slug.` };
      }
      return { error: "Gagal membuat galeri baru: " + error.message };
    }

    revalidatePath("/admin/galeri");
    return { success: true, galleryId: data.id, message: "Galeri sesi berhasil dibuat (Status: Draft)!" };
  }
}

/**
 * 15. Admin Reset / Perbarui PIN 6-Digit Galeri (tersimpan terenkripsi AES-256-GCM)
 */
export async function resetGalleryPinAdmin(galleryId, newPin) {
  const supabase = await createClient();
  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak mengubah PIN galeri." };
  }

  const cleanPin = String(newPin || "").trim();
  if (!/^\d{6}$/.test(cleanPin)) {
    return { error: "PIN akses wajib berupa tepat 6 digit angka." };
  }

  const { error } = await supabase
    .from("galleries")
    .update({
      access_pin_hash: encryptGalleryPin(cleanPin),
      updated_at: new Date().toISOString(),
    })
    .eq("id", galleryId);

  if (error) {
    console.error("Gagal memperbarui PIN galeri:", error);
    return { error: "Gagal menyimpan PIN baru." };
  }

  revalidatePath("/admin/galeri");
  return { success: true, pin: cleanPin, message: `PIN galeri berhasil diperbarui ke ${cleanPin}.` };
}

/**
 * 14. Admin Ubah Status Galeri / Kurasi (DRAFT | PUBLISHED | PROOFING_SUBMITTED | CLOSED)
 */
export async function updateGalleryStatusAdmin(galleryId, nextStatus) {
  const supabase = await createClient();
  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak mengubah status galeri." };
  }

  const allowed = new Set(["DRAFT", "PUBLISHED", "PROOFING_SUBMITTED", "CLOSED"]);
  if (!galleryId || !allowed.has(nextStatus)) {
    return { error: "Status galeri tidak valid." };
  }

  const { data: gal, error } = await supabase
    .from("galleries")
    .update({
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", galleryId)
    .select("access_slug")
    .maybeSingle();

  if (error) {
    console.error("Gagal ubah status galeri:", error);
    return { error: "Gagal memperbarui status galeri." };
  }

  revalidatePath("/admin/galeri");
  if (gal?.access_slug) {
    revalidatePath(`/galeri/${gal.access_slug}`);
  }

  return { success: true, status: nextStatus, message: `Status galeri diperbarui ke ${nextStatus}.` };
}

/**
 * 13. Ambil Daftar Hasil Kurasi Proofing & Catatan Retouch untuk Admin
 */
export async function getGalleryProofingDetails(galleryId) {
  const supabase = await createClient();
  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak melihat hasil proofing." };
  }

  const { data, error } = await supabase
    .from("proofing_selections")
    .select(`
      id,
      customer_notes,
      selected_at,
      media_assets (
        id,
        file_name,
        watermark_url,
        sort_order
      )
    `)
    .eq("gallery_id", galleryId)
    .order("selected_at", { ascending: true });

  if (error) {
    console.error("Gagal mengambil detail proofing:", error);
    return { error: "Gagal mengambil daftar foto pilihan klien." };
  }

  return { items: data || [] };
}

/**
 * 12. Hapus Satu Foto dari Galeri (PBI-15)
 */
export async function deleteGalleryPhoto(mediaAssetId, galleryId) {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak." };
  }

  const { data: asset } = await supabase
    .from("media_assets")
    .select("id, original_url, watermark_url")
    .eq("id", mediaAssetId)
    .maybeSingle();

  const { error } = await supabase
    .from("media_assets")
    .delete()
    .eq("id", mediaAssetId);

  if (error) {
    return { error: "Gagal menghapus foto." };
  }

  // Hapus berkas fisik dari storage bucket jika tersimpan di Supabase Storage
  if (asset?.original_url && !/^https?:\/\//i.test(asset.original_url) && !asset.original_url.startsWith("data:")) {
    await supabase.storage.from("gallery-originals").remove([asset.original_url]);
  }
  const wmMarker = "/storage/v1/object/public/gallery-watermarked/";
  if (asset?.watermark_url && asset.watermark_url.includes(wmMarker)) {
    const wmPath = asset.watermark_url.split(wmMarker)[1];
    if (wmPath) {
      await supabase.storage.from("gallery-watermarked").remove([wmPath]);
    }
  }

  revalidatePath("/admin/galeri");
  return { success: true, message: "Foto berhasil dihapus dari galeri." };
}
