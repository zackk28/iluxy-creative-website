import { createClient } from "@/lib/supabase/client";

/**
 * Resolves authenticated user's profile and authoritative role from public.users
 * for persistent navigation bars.
 */
export async function fetchClientNavAuth() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: customer }, { data: dbUser }] = await Promise.all([
    supabase
      .from("customers")
      .select("avatar_url")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  const avatarUrl = customer?.avatar_url || user.user_metadata?.avatar_url || null;
  const fullName = user.user_metadata?.full_name || "Pelanggan";
  const initial = fullName.charAt(0).toUpperCase();
  const role = dbUser?.role || "CLIENT";

  return {
    id: user.id,
    fullName,
    avatarUrl,
    initial,
    role,
  };
}
