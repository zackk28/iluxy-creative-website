import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserWithRole } from "@/lib/supabase/roles";

export async function GET(request, { params }) {
  const { token } = await params;

  if (!token) {
    return new NextResponse("Token unduhan tidak valid.", { status: 400 });
  }

  const supabase = await createClient();
  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user) {
    return new NextResponse("Unauthorized: Silakan login terlebih dahulu.", {
      status: 401,
    });
  }

  // 1. Verifikasi Token di Database + Kepemilikan + Status Lunas Invoice
  const { data: record, error } = await supabase
    .from("master_downloads")
    .select(`
      id,
      download_token,
      zip_file_url,
      expires_at,
      download_count,
      max_downloads,
      gallery_id,
      galleries (
        title,
        master_zip_path,
        bookings (
          booking_code,
          customers (
            user_id
          ),
          invoices (
            status
          )
        )
      )
    `)
    .eq("download_token", token)
    .maybeSingle();

  if (error || !record) {
    return new NextResponse("Link unduhan tidak valid atau telah kedaluwarsa.", {
      status: 404,
    });
  }

  // 2. Verifikasi Kepemilikan (cegah IDOR antar klien)
  const ownerUserId = record.galleries?.bookings?.customers?.user_id;
  if (role !== "ADMIN" && ownerUserId !== user.id) {
    return new NextResponse("Forbidden: Anda tidak berwenang mengunduh arsip ini.", {
      status: 403,
    });
  }

  // 3. Pastikan tagihan benar-benar berstatus PAID
  const invoice = Array.isArray(record.galleries?.bookings?.invoices)
    ? record.galleries.bookings.invoices[0]
    : record.galleries?.bookings?.invoices;

  if (!invoice || invoice.status !== "PAID") {
    return new NextResponse(
      "Unduhan ditolak: Tagihan pemesanan belum berstatus lunas 100%.",
      { status: 402 }
    );
  }

  // 4. Cek batas jumlah unduhan
  if (record.max_downloads && (record.download_count || 0) >= record.max_downloads) {
    return new NextResponse(
      "Batas maksimal unduhan untuk token ini telah tercapai. Silakan buat token baru.",
      { status: 429 }
    );
  }

  // 5. Cek batas kedaluwarsa (48 Jam)
  if (new Date(record.expires_at) < new Date()) {
    return new NextResponse(
      "Akses token Master ZIP telah kedaluwarsa (Batas 48 Jam). Silakan buat token baru melalui Private Gallery Anda.",
      { status: 410 }
    );
  }

  // 6. Resolusi path arsip .zip asli di bucket privat 'master-zips'
  const rawPath = record.zip_file_url || record.galleries?.master_zip_path || "";
  const isLegacyMock =
    !rawPath || rawPath.startsWith("/api/") || rawPath.includes("..") || !rawPath.toLowerCase().endsWith(".zip");

  if (isLegacyMock) {
    return new NextResponse(
      "Arsip Master ZIP belum tersedia di penyimpanan studio. Silakan hubungi admin studio.",
      { status: 404 }
    );
  }

  const bookingCode = String(record.galleries?.bookings?.booking_code || "iluxy-session")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-");
  const downloadFileName = `iluxy-master-${bookingCode}.zip`;

  const { data: signedData, error: signErr } = await supabase.storage
    .from("master-zips")
    .createSignedUrl(rawPath, 60, { download: downloadFileName });

  if (signErr || !signedData?.signedUrl) {
    console.error("Gagal membuat signed URL Master ZIP:", signErr);
    return new NextResponse(
      "Gagal mengakses file Master ZIP di storage. Pastikan file telah diunggah dan kebijakan RLS bucket 'master-zips' aktif.",
      { status: 500 }
    );
  }

  // 7. Update download count hanya setelah tautan unduh valid diterbitkan
  await supabase
    .from("master_downloads")
    .update({
      download_count: (record.download_count || 0) + 1,
      last_downloaded_at: new Date().toISOString(),
    })
    .eq("id", record.id);

  const response = NextResponse.redirect(signedData.signedUrl, 302);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
