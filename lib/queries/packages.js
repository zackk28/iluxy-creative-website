import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export const PACKAGE_DETAIL_COLUMNS = `
  id,
  category_id,
  name,
  slug,
  price,
  dp_amount,
  duration_hours,
  max_photos_retouch,
  description,
  features,
  cover_image_url,
  is_active,
  created_at,
  updated_at,
  package_categories (
    id,
    name,
    slug,
    description
  )
`;

export async function fetchPackageBySlug(supabase, slug) {
  if (!slug) return null;

  const { data, error } = await supabase
    .from("packages")
    .select(PACKAGE_DETAIL_COLUMNS)
    .eq("slug", slug)
    .single();

  if (error || !data) {
    return null;
  }

  return data;
}

/**
 * Request-scoped cache so generateMetadata() and the page component share a
 * single package query per navigation.
 */
export const getPackageBySlugCached = cache(async (slug) => {
  if (!slug) return null;
  const supabase = await createClient();
  return fetchPackageBySlug(supabase, slug);
});
