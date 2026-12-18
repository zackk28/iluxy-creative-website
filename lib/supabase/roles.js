/**
 * Authoritative server-side role resolution against public.users (never user_metadata).
 */
export async function getAuthenticatedUserWithRole(supabase) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, role: null };
  }

  const { data: dbUser } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = dbUser?.role || "CLIENT";
  return { user, role };
}
