"use server";

import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserWithRole } from "@/lib/supabase/roles";

/**
 * 1. Ambil Ringkasan Analitik Omzet & Performa Studio (PBI-19 / FR-17)
 */
export async function getAdminAnalyticsSummary() {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return null;
  }

  // A. Ambil semua invoice
  const { data: invoices, error: invErr } = await supabase
    .from("invoices")
    .select("id, total_amount, dp_amount, remaining_amount, status, created_at");

  // B. Ambil semua pembayaran terverifikasi
  const { data: payments, error: payErr } = await supabase
    .from("payments")
    .select("id, amount, payment_type, payment_status, created_at");

  // C. Ambil semua bookings dengan package
  const { data: bookings, error: bookErr } = await supabase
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
    `);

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
  // Buat default 6 bulan terakhir
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
  const now = new Date();
  const monthlyDataMap = {};

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
    monthlyDataMap[key] = { month: key, revenue: 0, bookings: 0 };
  }

  // Petakan pembayaran aktual
  verifiedPayments.forEach((p) => {
    const d = new Date(p.created_at);
    const key = `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`;
    if (monthlyDataMap[key]) {
      monthlyDataMap[key].revenue += Number(p.amount) || 0;
    }
  });

  // Petakan booking aktual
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

/**
 * 2. Ambil Direktori Pelanggan Lengkap (PBI-19 / FR-03 & FR-13)
 */
export async function getAdminCustomersDirectory() {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return [];
  }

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

  // Format data per customer
  const formatted = (customers || []).map((c) => {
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

  return formatted;
}
