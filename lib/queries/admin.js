import { decryptGalleryPin } from "@/lib/security/gallerySession";

/**
 * Shared admin read queries. Authorization is verified by the caller
 * (server action or server component) so page renders do not repeat
 * auth/role lookups that the page has already performed.
 */

export async function fetchAdminAnalyticsSummary(supabase) {
  // Payments (minimal columns) and bookings are independent: fetch in parallel.
  const [{ data: payments, error: payErr }, { data: bookings, error: bookErr }] =
    await Promise.all([
      supabase
        .from("payments")
        .select("id, amount, payment_type, payment_status, created_at"),
      supabase
        .from("bookings")
        .select(`
          id,
          session_date,
          status,
          created_at,
          packages (
            id,
            name,
            price
          )
        `),
    ]);

  if (payErr) console.error("Gagal mengambil data pembayaran analitik:", payErr);
  if (bookErr) console.error("Gagal mengambil data booking analitik:", bookErr);

  // D. Hitung Total Omzet Kotor dari pembayaran VERIFIED
  const verifiedPayments = (payments || []).filter(
    (p) => p.payment_status === "VERIFIED"
  );

  const totalRevenue = verifiedPayments.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0
  );

  const pendingPaymentsCount = (payments || []).filter(
    (p) => p.payment_status === "PENDING_VERIFICATION"
  ).length;

  const totalBookingsCount = (bookings || []).length;
  const confirmedBookingsCount = (bookings || []).filter((b) =>
    ["CONFIRMED", "COMPLETED"].includes(b.status)
  ).length;

  // E. Agregasi Performa Bulanan (Untuk Recharts Area/Bar Chart)
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
  const now = new Date();
  const monthlyDataMap = {};

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
    monthlyDataMap[key] = { month: key, revenue: 0, bookings: 0 };
  }

  verifiedPayments.forEach((p) => {
    const d = new Date(p.created_at);
    const key = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
    if (monthlyDataMap[key]) {
      monthlyDataMap[key].revenue += Number(p.amount) || 0;
    }
  });

  (bookings || []).forEach((b) => {
    const d = new Date(b.created_at || b.session_date);
    const key = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
    if (monthlyDataMap[key]) {
      monthlyDataMap[key].bookings += 1;
    }
  });

  const monthlyData = Object.values(monthlyDataMap);

  // F. Agregasi Paket Terlaris (data riil dari database)
  const packageCountMap = {};
  (bookings || []).forEach((b) => {
    const pkgName = b.packages?.name || "Lainnya";
    packageCountMap[pkgName] = (packageCountMap[pkgName] || 0) + 1;
  });

  const topPackages = Object.entries(packageCountMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalRevenue,
    totalBookingsCount,
    confirmedBookingsCount,
    pendingPaymentsCount,
    chartData: monthlyData,
    topPackages,
  };
}

export async function fetchAdminCustomersDirectory(supabase) {
  const { data: customers, error } = await supabase
    .from("customers")
    .select(`
      id,
      city,
      address,
      created_at,
      users (
        id,
        full_name,
        email,
        phone_number,
        avatar_url,
        created_at
      ),
      bookings (
        id,
        booking_code,
        session_date,
        status,
        invoices (
          id,
          total_amount,
          remaining_amount,
          status
        )
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Gagal mengambil direktori pelanggan:", error);
    return [];
  }

  return (customers || []).map((c) => {
    const allBookings = c.bookings || [];
    const totalSpent = allBookings.reduce((sum, b) => {
      const inv = Array.isArray(b.invoices) ? b.invoices[0] : b.invoices;
      if (inv && inv.status === "PAID") {
        return sum + (Number(inv.total_amount) || 0);
      }
      return sum;
    }, 0);

    return {
      id: c.id,
      userId: c.users?.id,
      name: c.users?.full_name || "Pelanggan Tanpa Nama",
      email: c.users?.email || "-",
      phone: c.users?.phone_number || "-",
      avatarUrl: c.users?.avatar_url || null,
      city: c.city || "Kota Padang",
      address: c.address || "-",
      registeredAt: c.users?.created_at || c.created_at,
      totalBookings: allBookings.length,
      activeBookings: allBookings.filter((b) => ["CONFIRMED", "PENDING_DP"].includes(b.status)).length,
      totalSpent,
      lastBookingDate: allBookings[0]?.session_date || null,
    };
  });
}

export async function fetchAdminGalleriesOverview(supabase) {
  const [{ data: galleries, error: galErr }, { data: bookings }] =
    await Promise.all([
      supabase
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
        .order("created_at", { ascending: false }),
      supabase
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
        .order("session_date", { ascending: false }),
    ]);

  if (galErr) {
    console.error("Gagal mengambil daftar galeri admin:", galErr);
  }

  const existingBookingIds = new Set((galleries || []).map((g) => g.booking_id));
  const unassignedBookings = (bookings || []).filter(
    (b) => !existingBookingIds.has(b.id)
  );

  const mappedGalleries = (galleries || []).map((g) => ({
    ...g,
    display_pin: decryptGalleryPin(g.access_pin_hash),
  }));

  return {
    galleries: mappedGalleries,
    unassignedBookings,
  };
}

export async function fetchAdminPaymentsList(supabase) {
  const { data, error } = await supabase
    .from("payments")
    .select(`
      id,
      invoice_id,
      payment_type,
      amount,
      proof_image_url,
      payment_status,
      bank_name,
      sender_account_name,
      rejection_reason,
      created_at,
      invoices (
        id,
        invoice_number,
        total_amount,
        dp_amount,
        remaining_amount,
        status,
        bookings (
          id,
          booking_code,
          session_date,
          start_time,
          end_time,
          location_type,
          venue_address,
          status,
          crew_assignments (
            id,
            crew_name,
            role_title,
            contact_number
          ),
          customers (
            city,
            users (
              full_name,
              email,
              phone_number
            )
          ),
          packages (
            name,
            duration_hours
          )
        )
      )
    `)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Gagal mengambil data payments untuk admin:", error);
    return [];
  }

  return data || [];
}
