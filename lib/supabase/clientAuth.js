/**
 * Resolves authenticated user's profile and authoritative role from public.users
 * for persistent navigation bars. The Supabase browser client is loaded lazily
 * so it stays out of the shared layout's initial JS bundle.
 */
export async function fetchClientNavAuth() {
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: dbUser } = await supabase
    .from("users")
    .select("role, full_name, avatar_url, customers(avatar_url)")
    .eq("id", user.id)
    .maybeSingle();

  const customer = Array.isArray(dbUser?.customers)
    ? dbUser?.customers[0]
    : dbUser?.customers;

  const avatarUrl =
    customer?.avatar_url ||
    dbUser?.avatar_url ||
    user.user_metadata?.avatar_url ||
    null;
  const fullName =
    dbUser?.full_name || user.user_metadata?.full_name || "Pelanggan";
  const initial = fullName.trim().charAt(0).toUpperCase() || "P";
  const role = dbUser?.role || "CLIENT";

  return {
    id: user.id,
    fullName,
    avatarUrl,
    initial,
    role,
  };
}
