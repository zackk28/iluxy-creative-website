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
    .select("role, full_name, phone_number, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const role = dbUser?.role || "CLIENT";
  return { user, role, profile: dbUser || null };
}

/**
 * Ensure authenticated user has rows in public.users (always CLIENT on insert)
 * and public.customers before operations requiring customer_id.
 */
export async function ensureClientProfile(supabase, user, options = {}) {
  if (!user?.id) {
    return { customerId: null, error: new Error("User belum terautentikasi."), stage: "auth" };
  }

  const { data: existingUser, error: userSelectErr } = await supabase
    .from("users")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (userSelectErr) {
    console.error("Gagal membaca profil public.users:", userSelectErr);
  }

  if (!existingUser) {
    const email = user.email?.trim()?.toLowerCase();
    if (!email) {
      return { customerId: null, error: new Error("Email akun tidak tersedia."), stage: "users" };
    }

    const fullName =
      options.fullName?.trim() ||
      user.user_metadata?.full_name?.trim() ||
      email.split("@")[0] ||
      "Pelanggan";
    const phoneNumber =
      options.phoneNumber?.trim() ||
      user.user_metadata?.phone_number?.trim() ||
      "-";

    const { error: userInsertErr } = await supabase.from("users").insert({
      id: user.id,
      email,
      full_name: fullName,
      phone_number: phoneNumber,
      role: "CLIENT",
    });

    if (userInsertErr) {
      if (userInsertErr.code === "23505") {
        const { data: refetchedUser } = await supabase
          .from("users")
          .select("id")
          .eq("id", user.id)
          .maybeSingle();

        if (!refetchedUser) {
          return { customerId: null, error: userInsertErr, stage: "users_email_conflict" };
        }
      } else {
        return { customerId: null, error: userInsertErr, stage: "users" };
      }
    }
  }

  const { data: existingCustomer, error: custSelectErr } = await supabase
    .from("customers")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (custSelectErr) {
    console.error("Gagal membaca profil public.customers:", custSelectErr);
  }

  if (existingCustomer?.id) {
    return { customerId: existingCustomer.id, error: null, stage: "done" };
  }

  const customerPayload = {
    user_id: user.id,
    city: "Padang",
  };
  if (options.address) {
    customerPayload.address = options.address;
  }

  const { data: newCustomer, error: custInsertErr } = await supabase
    .from("customers")
    .insert(customerPayload)
    .select("id")
    .single();

  if (custInsertErr || !newCustomer) {
    if (custInsertErr?.code === "23505") {
      const { data: refetchedCustomer } = await supabase
        .from("customers")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (refetchedCustomer?.id) {
        return { customerId: refetchedCustomer.id, error: null, stage: "done" };
      }
    }
    return { customerId: null, error: custInsertErr, stage: "customers" };
  }

  return { customerId: newCustomer.id, error: null, stage: "done" };
}
