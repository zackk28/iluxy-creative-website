const BOOKING_HISTORY_COLUMNS = `
  id,
  booking_code,
  session_date,
  start_time,
  end_time,
  location_type,
  venue_address,
  status,
  created_at,
  packages (
    name,
    price,
    cover_image_url,
    duration_hours
  ),
  invoices (
    id,
    invoice_number,
    status,
    total_amount,
    dp_amount,
    remaining_amount
  )
`;

export async function fetchUserBookings(supabase, customerId) {
  if (!customerId) return [];

  const { data, error } = await supabase
    .from("bookings")
    .select(BOOKING_HISTORY_COLUMNS)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Gagal mengambil riwayat booking:", error);
    return [];
  }

  return data || [];
}

/**
 * Single round-trip fetch for the client dashboard: customer profile fields
 * plus their booking history (RLS scopes both to the current user).
 */
export async function fetchClientDashboardData(supabase, userId) {
  if (!userId) {
    return { customer: null, bookings: [] };
  }

  const { data: customer, error } = await supabase
    .from("customers")
    .select(`
      avatar_url,
      address,
      city,
      instagram_handle,
      bookings (
        ${BOOKING_HISTORY_COLUMNS}
      )
    `)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Gagal mengambil data dashboard klien:", error);
    return { customer: null, bookings: [] };
  }

  if (!customer) {
    return { customer: null, bookings: [] };
  }

  const bookings = Array.isArray(customer.bookings)
    ? [...customer.bookings].sort(
        (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
      )
    : [];

  return { customer, bookings };
}

export async function fetchInvoiceById(supabase, invoiceId) {
  if (!invoiceId) return null;

  const { data, error } = await supabase
    .from("invoices")
    .select(`
      id,
      invoice_number,
      total_amount,
      dp_amount,
      remaining_amount,
      status,
      due_date,
      created_at,
      bookings (
        id,
        booking_code,
        session_date,
        start_time,
        end_time,
        location_type,
        venue_address,
        notes,
        status,
        customers (
          id,
          city,
          address,
          users (
            id,
            full_name,
            email,
            phone_number
          )
        ),
        packages (
          id,
          name,
          slug,
          price,
          dp_amount,
          duration_hours,
          max_photos_retouch,
          features,
          package_categories (
            name
          )
        )
      ),
      payments (
        id,
        payment_type,
        amount,
        payment_status,
        bank_name,
        sender_account_name,
        verified_at,
        created_at
      )
    `)
    .eq("id", invoiceId)
    .single();

  if (error || !data) {
    console.error("Gagal mengambil data invoice:", error);
    return null;
  }

  return data;
}
