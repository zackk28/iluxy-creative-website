"use server";

import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserWithRole } from "@/lib/supabase/roles";
import {
  getSafeImageExtension,
  isAllowedImageMimeType,
  validateImageMagicBytes,
} from "@/lib/security/validation";
import { revalidatePath } from "next/cache";

const ALLOWED_PAYMENT_TYPES = new Set(["DP", "FULL_PAYMENT", "REMAINING"]);

function normalizePaymentType(rawType) {
  const upper = String(rawType || "").trim().toUpperCase();
  if (upper === "SETTLEMENT") return "REMAINING";
  if (upper === "FULL") return "FULL_PAYMENT";
  return ALLOWED_PAYMENT_TYPES.has(upper) ? upper : null;
}

/**
 * 1. Upload Bukti Transfer & Simpan Catatan Pembayaran (PBI-13)
 */
export async function submitPaymentProof(formData) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sesi tidak valid. Silakan login kembali." };
  }

  const invoiceId = String(formData.get("invoiceId") || "").trim();
  const paymentType = normalizePaymentType(formData.get("paymentType") || "DP");
  const bankName = formData.get("bankName")?.trim();
  const senderAccountName = formData.get("senderAccountName")?.trim();
  const proofFile = formData.get("proofFile");

  if (!invoiceId || !paymentType || !bankName || !senderAccountName) {
    return { error: "Semua data konfirmasi pembayaran wajib diisi dengan benar." };
  }

  if (!proofFile || !(proofFile instanceof Blob) || proofFile.size === 0) {
    return { error: "File foto struk / bukti transfer bank wajib diunggah." };
  }

  // Validasi MIME Type (Hanya JPEG, PNG, WebP)
  if (!isAllowedImageMimeType(proofFile.type)) {
    return { error: "Format file tidak didukung. Harap unggah berkas gambar JPG, PNG, atau WebP." };
  }

  // Validasi Ukuran File (Maksimal 5MB)
  if (proofFile.size > 5 * 1024 * 1024) {
    return { error: "Ukuran file bukti transfer melebihi batas maksimal 5 MB." };
  }

  // Verifikasi kepemilikan invoice & ambil nominal otoritatif dari server
  const { role } = await getAuthenticatedUserWithRole(supabase);
  const { data: invoiceCheck } = await supabase
    .from("invoices")
    .select("id, total_amount, dp_amount, remaining_amount, status, bookings(customers(user_id))")
    .eq("id", invoiceId)
    .maybeSingle();

  if (!invoiceCheck) {
    return { error: "Invoice tidak ditemukan atau Anda tidak memiliki akses." };
  }
  if (role !== "ADMIN" && invoiceCheck.bookings?.customers?.user_id !== user.id) {
    return { error: "Akses ditolak: Anda tidak berhak mengunggah bukti untuk tagihan ini." };
  }
  if (invoiceCheck.status === "PAID") {
    return { error: "Tagihan ini sudah berstatus lunas." };
  }
  if (invoiceCheck.status === "CANCELLED") {
    return { error: "Tagihan ini telah dibatalkan dan tidak dapat dibayar." };
  }

  if (invoiceCheck.status === "PARTIALLY_PAID" && paymentType === "DP") {
    return { error: "Uang muka (DP) telah terverifikasi. Silakan pilih pelunasan sisa tagihan." };
  }

  const authoritativeAmount =
    paymentType === "DP"
      ? Number(invoiceCheck.dp_amount) || 0
      : paymentType === "FULL_PAYMENT"
      ? Number(invoiceCheck.total_amount) || 0
      : Number(invoiceCheck.remaining_amount) || 0;

  if (authoritativeAmount <= 0) {
    return { error: "Nominal tagihan tidak valid untuk jenis pembayaran yang dipilih." };
  }

  try {
    // A. Baca & Verifikasi Magic Bytes Biner Gambar (Cegah Spoofing / XSS SVG)
    const arrayBuffer = await proofFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!validateImageMagicBytes(buffer)) {
      return {
        error: "Keamanan: Berkas yang diunggah bukan file gambar biner yang valid (JPG/PNG/WebP).",
      };
    }

    // B. Generate Safe Unique File Name di Bucket Privat (Cegah Path Traversal)
    const fileExt = getSafeImageExtension(proofFile.type, "jpg");
    const uniqueFileName = `${invoiceId}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
    const filePath = `proofs/${uniqueFileName}`;

    // C. Upload ke Supabase Storage Bucket Privat 'payment-proofs'
    const { error: uploadError } = await supabase.storage
      .from("payment-proofs")
      .upload(filePath, buffer, {
        contentType: proofFile.type,
        upsert: false,
      });

    if (uploadError) {
      console.error("Upload ke bucket privat payment-proofs gagal:", uploadError);
      return {
        error:
          "Gagal mengunggah bukti transfer ke penyimpanan studio. Pastikan bucket 'payment-proofs' dan kebijakan RLS Storage sudah aktif.",
      };
    }

    // D. Simpan filePath privat (bukan public URL!) ke tabel payments
    const { data: paymentRecord, error: insertError } = await supabase
      .from("payments")
      .insert({
        invoice_id: invoiceId,
        payment_type: paymentType,
        amount: authoritativeAmount,
        proof_image_url: filePath,
        bank_name: bankName,
        sender_account_name: senderAccountName,
        payment_status: "PENDING_VERIFICATION",
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("Gagal simpan rekaman payment:", insertError);
      // Rollback file orphan di bucket jika insert DB gagal
      await supabase.storage.from("payment-proofs").remove([filePath]);
      return { error: "Gagal menyimpan rincian pembayaran ke database." };
    }

    // E. Perbarui timestamp invoice tanpa menimpa status eksisting (mis. PARTIALLY_PAID tetap PARTIALLY_PAID)
    await supabase
      .from("invoices")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", invoiceId);

    revalidatePath(`/invoice/${invoiceId}`);
    revalidatePath("/dashboard");
    revalidatePath("/admin/verifikasi");

    return {
      success: true,
      paymentId: paymentRecord.id,
      message: "Bukti transfer berhasil diunggah! Admin studio akan memverifikasi dalam kurun waktu 1x24 jam.",
    };
  } catch (err) {
    console.error("Crash upload bukti bayar:", err);
    return { error: "Terjadi gangguan sistem saat mengunggah bukti bayar." };
  }
}

/**
 * 2. Buat Signed URL Sementara (5 menit) untuk Admin Melihat Bukti Transfer Privat
 */
export async function getPaymentProofSignedUrl(paymentId) {
  const supabase = await createClient();
  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak membuka bukti transfer." };
  }

  const { data: payment, error } = await supabase
    .from("payments")
    .select("id, proof_image_url")
    .eq("id", paymentId)
    .maybeSingle();

  if (error || !payment?.proof_image_url) {
    return { error: "Berkas bukti transfer tidak ditemukan." };
  }

  const rawRef = String(payment.proof_image_url).trim();

  // Kompatibilitas untuk data seed lama berbasis URL eksternal
  if (/^https?:\/\//i.test(rawRef) && !rawRef.includes("/storage/v1/object/public/payment-proofs/")) {
    return { url: rawRef };
  }

  // Ekstrak storage path jika record lama menyimpan URL publik bucket payment-proofs
  let storagePath = rawRef;
  const legacyMarker = "/storage/v1/object/public/payment-proofs/";
  if (rawRef.includes(legacyMarker)) {
    storagePath = rawRef.split(legacyMarker)[1] || "";
  }

  if (storagePath.startsWith("/uploads/mock-proofs/")) {
    return {
      error: "Bukti ini berasal dari mode fallback lama dan tidak tersimpan di Supabase Storage.",
    };
  }

  if (!storagePath || storagePath.includes("..")) {
    return { error: "Path berkas bukti transfer tidak valid." };
  }

  const { data: signedData, error: signError } = await supabase.storage
    .from("payment-proofs")
    .createSignedUrl(storagePath, 300);

  if (signError || !signedData?.signedUrl) {
    console.error("Gagal membuat signed URL bukti bayar:", signError);
    return {
      error:
        "Gagal membuat tautan pratinjau privat. Pastikan kebijakan SELECT bucket 'payment-proofs' untuk admin sudah aktif.",
    };
  }

  return { url: signedData.signedUrl };
}

/**
 * 3. Admin Verifikasi Pembayaran Sah / Tolak (PBI-14)
 */
export async function verifyPaymentStatus(paymentId, action, rejectionReason = "") {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return { error: "Akses ditolak: Hanya admin yang berhak memverifikasi transaksi." };
  }

  if (!paymentId || !["VERIFY", "REJECT"].includes(action)) {
    return { error: "Parameter aksi tidak valid." };
  }

  // Ambil record payment beserta invoice & booking terkait
  const { data: payment, error: pError } = await supabase
    .from("payments")
    .select(`
      id,
      invoice_id,
      payment_type,
      amount,
      payment_status,
      invoices (
        id,
        booking_id,
        total_amount,
        dp_amount,
        remaining_amount,
        status,
        bookings (
          id,
          status
        )
      )
    `)
    .eq("id", paymentId)
    .single();

  if (pError || !payment) {
    return { error: "Data pembayaran tidak ditemukan." };
  }

  const now = new Date().toISOString();

  if (action === "VERIFY") {
    if (payment.payment_status === "VERIFIED") {
      return { error: "Pembayaran ini sudah diverifikasi sebelumnya." };
    }

    // 1. Update Payment Status -> VERIFIED
    const { error: payUpdateErr } = await supabase
      .from("payments")
      .update({
        payment_status: "VERIFIED",
        verified_by: user.id,
        verified_at: now,
      })
      .eq("id", paymentId);

    if (payUpdateErr) {
      console.error("Gagal memverifikasi pembayaran:", payUpdateErr);
      return { error: "Gagal memperbarui status pembayaran di database." };
    }

    // 2. Hitung ulang total terverifikasi, status invoice, & remaining_amount
    const { data: verifiedRows } = await supabase
      .from("payments")
      .select("amount")
      .eq("invoice_id", payment.invoice_id)
      .eq("payment_status", "VERIFIED");

    const totalAmount = Number(payment.invoices?.total_amount) || 0;
    const totalVerifiedPaid = (verifiedRows || []).reduce(
      (sum, row) => sum + (Number(row.amount) || 0),
      0
    );

    const normalizedType = normalizePaymentType(payment.payment_type);
    const isFullSettlement =
      normalizedType === "FULL_PAYMENT" ||
      normalizedType === "REMAINING" ||
      totalVerifiedPaid >= totalAmount;

    const newRemainingAmount = isFullSettlement
      ? 0
      : Math.max(0, totalAmount - totalVerifiedPaid);
    const newInvoiceStatus =
      isFullSettlement || newRemainingAmount <= 0 ? "PAID" : "PARTIALLY_PAID";

    const { error: invUpdateErr } = await supabase
      .from("invoices")
      .update({
        status: newInvoiceStatus,
        remaining_amount: newRemainingAmount,
        updated_at: now,
      })
      .eq("id", payment.invoice_id);

    if (invUpdateErr) {
      console.error("Gagal memperbarui invoice:", invUpdateErr);
      return { error: "Pembayaran diverifikasi, namun gagal memperbarui status invoice." };
    }

    // 3. Konfirmasi booking jika masih PENDING_DP (jangan turunkan IN_PROGRESS/COMPLETED)
    if (
      payment.invoices?.booking_id &&
      payment.invoices?.bookings?.status === "PENDING_DP"
    ) {
      await supabase
        .from("bookings")
        .update({
          status: "CONFIRMED",
          updated_at: now,
        })
        .eq("id", payment.invoices.booking_id);
    }

    revalidatePath("/admin/verifikasi");
    revalidatePath("/admin/dashboard");
    revalidatePath(`/invoice/${payment.invoice_id}`);
    revalidatePath("/dashboard");

    return {
      success: true,
      message:
        newInvoiceStatus === "PAID"
          ? "Pembayaran terverifikasi — tagihan kini LUNAS dan sisa tagihan Rp 0."
          : "DP berhasil diverifikasi dan jadwal sesi telah dikonfirmasi!",
    };
  } else {
    // Tolak Pembayaran
    const { error: rejectErr } = await supabase
      .from("payments")
      .update({
        payment_status: "REJECTED",
        rejection_reason: rejectionReason || "Bukti transfer tidak terbaca atau mutasi bank tidak sesuai.",
        verified_by: user.id,
        verified_at: now,
      })
      .eq("id", paymentId);

    if (rejectErr) {
      console.error("Gagal menolak pembayaran:", rejectErr);
      return { error: "Gagal memperbarui penolakan pembayaran." };
    }

    revalidatePath("/admin/verifikasi");
    revalidatePath(`/invoice/${payment.invoice_id}`);

    return { success: true, message: "Pembayaran telah ditolak." };
  }
}
