/**
 * Gallery read queries shared by public gallery page and server actions.
 * Callers are responsible for verifying gallery authorization first.
 */

export async function fetchGalleryBySlug(supabase, slug) {
  if (!slug) return null;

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

export async function fetchGalleryMediaAssets(supabase, galleryId) {
  if (!galleryId) return [];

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

export async function fetchProofingSelections(supabase, galleryId) {
  if (!galleryId) return [];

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
