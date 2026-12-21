"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

const emptySubscribe = () => () => {};
function useMounted() {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

const formatRupiah = (val) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(val) || 0);

const formatAxisRupiah = (val) => {
  const num = Number(val) || 0;
  if (num === 0) return "Rp0";
  if (num >= 1_000_000) {
    const jt = num / 1_000_000;
    const label = Number.isInteger(jt) ? jt.toString() : jt.toFixed(1).replace(".", ",");
    return `Rp${label}jt`;
  }
  if (num >= 1_000) {
    return `Rp${Math.round(num / 1_000)}rb`;
  }
  return `Rp${num}`;
};

const CustomTooltip = ({ active, payload, label, mode }) => {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0].payload;

  return (
    <div className="rounded-xl border border-amber-500/30 bg-neutral-950/95 p-3 text-xs shadow-2xl backdrop-blur-xl">
      <div className="mb-1.5 font-bold text-neutral-100">{label}</div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-neutral-400">Omzet:</span>
        <span className={`font-extrabold tabular-nums ${mode === "revenue" ? "text-amber-400" : "text-neutral-100"}`}>
          {formatRupiah(point.revenue)}
        </span>
      </div>
      {point.bookings !== undefined && (
        <div className="mt-0.5 flex items-center justify-between gap-4">
          <span className="text-neutral-400">Pesanan:</span>
          <span className={`font-bold tabular-nums ${mode === "bookings" ? "text-amber-400" : "text-neutral-200"}`}>
            {point.bookings} Sesi
          </span>
        </div>
      )}
    </div>
  );
};

export default function AdminAnalyticsChart({ data = [], topPackages = [] }) {
  const mounted = useMounted();
  const [chartMode, setChartMode] = useState("revenue");

  const safeData = Array.isArray(data) ? data : [];
  const safePackages = Array.isArray(topPackages) ? topPackages : [];

  // Ringkasan dinamis periode 6 bulan
  const totalPeriodRevenue = safeData.reduce(
    (sum, item) => sum + (Number(item.revenue) || 0),
    0
  );
  const totalPeriodBookings = safeData.reduce(
    (sum, item) => sum + (Number(item.bookings) || 0),
    0
  );
  const averageMonthlyRevenue =
    safeData.length > 0 ? Math.round(totalPeriodRevenue / safeData.length) : 0;

  const peakMonth = safeData.reduce(
    (best, item) =>
      (Number(item.revenue) || 0) > (Number(best?.revenue) || 0) ? item : best,
    safeData[0] || null
  );

  // Perhitungan perubahan bulan terakhir vs bulan sebelumnya (tidak lagi hardcoded)
  const latestMonth = safeData[safeData.length - 1];
  const prevMonth = safeData[safeData.length - 2];
  const latestRev = Number(latestMonth?.revenue) || 0;
  const prevRev = Number(prevMonth?.revenue) || 0;
  let momPercent = null;
  if (prevMonth && prevRev > 0) {
    momPercent = ((latestRev - prevRev) / prevRev) * 100;
  }

  // Statistik leaderboard paket
  const totalPackageSessions = safePackages.reduce(
    (sum, pkg) => sum + (Number(pkg.count) || 0),
    0
  );
  const maxPackageCount = Math.max(
    ...safePackages.map((pkg) => Number(pkg.count) || 0),
    1
  );

  const visiblePackages = safePackages.slice(0, 6);

  return (
    <div className="mb-8 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3">
      {/* Kolom 1-2: Grafik Tren Omzet / Booking */}
      <div className="flex flex-col rounded-3xl border border-white/10 bg-neutral-900/60 p-5 backdrop-blur-xl sm:p-6 lg:col-span-2">
        {/* Header */}
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-400">
                Analitik Omzet
              </span>

              {momPercent !== null ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    momPercent > 0
                      ? "bg-emerald-500/10 text-emerald-400"
                      : momPercent < 0
                      ? "bg-rose-500/10 text-rose-400"
                      : "bg-white/5 text-neutral-400"
                  }`}
                >
                  {momPercent > 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : momPercent < 0 ? (
                    <TrendingDown className="h-3 w-3" />
                  ) : (
                    <Minus className="h-3 w-3" />
                  )}
                  {momPercent > 0 ? "+" : ""}
                  {momPercent.toFixed(1)}% vs {prevMonth?.month || "bln lalu"}
                </span>
              ) : (
                <span className="text-[11px] text-neutral-400">
                  Periode 6 Bulan Berjalan
                </span>
              )}
            </div>

            <h3 className="text-lg font-bold tracking-tight text-white">
              {chartMode === "revenue"
                ? "Tren Pendapatan Kotor Studio"
                : "Tren Jumlah Pesanan Bulanan"}
            </h3>
          </div>

          {/* Toggle Mode Grafik */}
          <div className="inline-flex w-fit items-center rounded-xl border border-white/10 bg-neutral-950/70 p-1">
            <button
              type="button"
              onClick={() => setChartMode("revenue")}
              className={`cursor-pointer rounded-lg px-3 py-1 text-[11px] font-bold transition-all ${
                chartMode === "revenue"
                  ? "bg-amber-500 text-neutral-950 shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Omzet
            </button>
            <button
              type="button"
              onClick={() => setChartMode("bookings")}
              className={`cursor-pointer rounded-lg px-3 py-1 text-[11px] font-bold transition-all ${
                chartMode === "bookings"
                  ? "bg-amber-500 text-neutral-950 shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Booking
            </button>
          </div>
        </div>

        {/* Ringkasan KPI Mini (Mengisi ruang secara fungsional) */}
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/5 bg-neutral-950/50 px-3 py-2.5">
            <p className="text-[10px] font-medium text-neutral-400">
              Total 6 Bulan
            </p>
            <p className="mt-0.5 truncate text-xs font-extrabold text-white tabular-nums sm:text-sm">
              {formatAxisRupiah(totalPeriodRevenue)}
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-neutral-950/50 px-3 py-2.5">
            <p className="text-[10px] font-medium text-neutral-400">
              Rata-rata / Bln
            </p>
            <p className="mt-0.5 truncate text-xs font-extrabold text-neutral-100 tabular-nums sm:text-sm">
              {formatAxisRupiah(averageMonthlyRevenue)}
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-neutral-950/50 px-3 py-2.5">
            <p className="text-[10px] font-medium text-neutral-400">
              Puncak ({peakMonth?.month || "-"})
            </p>
            <p className="mt-0.5 truncate text-xs font-extrabold text-amber-400 tabular-nums sm:text-sm">
              {formatAxisRupiah(peakMonth?.revenue || 0)}
            </p>
          </div>
          <div className="rounded-xl border border-white/5 bg-neutral-950/50 px-3 py-2.5">
            <p className="text-[10px] font-medium text-neutral-400">
              Total Sesi (6 Bln)
            </p>
            <p className="mt-0.5 text-xs font-extrabold text-white tabular-nums sm:text-sm">
              {totalPeriodBookings} Sesi
            </p>
          </div>
        </div>

        {/* Area / Bar Chart mengisi ruang tersisa agar sejajar dengan kartu kanan */}
        <div className="relative min-h-[270px] w-full flex-1">
          <div className="absolute inset-0">
          {!mounted ? (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              Memuat visual grafik...
            </div>
          ) : safeData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-white/10 text-xs text-neutral-500">
              Belum ada data transaksi pada periode ini.
            </div>
          ) : chartMode === "revenue" ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={safeData}
                margin={{ top: 12, right: 14, left: 4, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  stroke="#737373"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  padding={{ left: 10, right: 10 }}
                />
                <YAxis
                  width={54}
                  stroke="#737373"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                  tickFormatter={formatAxisRupiah}
                />
                <Tooltip content={<CustomTooltip mode="revenue" />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#revenueGrad)"
                  dot={{ r: 3.5, fill: "#F59E0B", stroke: "#0A0A0E", strokeWidth: 2 }}
                  activeDot={{ r: 5.5, fill: "#FBBF24", stroke: "#0A0A0E", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={safeData}
                margin={{ top: 12, right: 14, left: 4, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.06)"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  stroke="#737373"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  width={42}
                  allowDecimals={false}
                  stroke="#737373"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={6}
                />
                <Tooltip
                  content={<CustomTooltip mode="bookings" />}
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                />
                <Bar
                  dataKey="bookings"
                  fill="#F59E0B"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 text-[11px] text-neutral-400">
          <span>
            Dihitung otomatis dari pembayaran DP &amp; Pelunasan terverifikasi.
          </span>
          <span className="font-medium text-neutral-500">
            Periode 6 bulan berjalan
          </span>
        </div>
      </div>

      {/* Kolom 3: Paket Paling Laris (Padat, Seimbang & Informatif) */}
      <div className="flex flex-col rounded-3xl border border-white/10 bg-neutral-900/60 p-5 backdrop-blur-xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <span className="mb-1.5 inline-block rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-400">
              Statistik Paket
            </span>
            <h3 className="text-lg font-bold tracking-tight text-white">
              Paket Paling Laris
            </h3>
          </div>
          <span className="shrink-0 rounded-full border border-white/10 bg-neutral-950/70 px-2.5 py-1 text-[10px] font-bold text-neutral-300 tabular-nums">
            {totalPackageSessions} Sesi
          </span>
        </div>

        {visiblePackages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-500">
            Belum ada pesanan paket tercatat.
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-2">
            {visiblePackages.map((pkg, idx) => {
              const count = Number(pkg.count) || 0;
              const sharePercent =
                totalPackageSessions > 0
                  ? Math.round((count / totalPackageSessions) * 100)
                  : 0;
              const barWidth = Math.max(8, Math.round((count / maxPackageCount) * 100));

              return (
                <div
                  key={`${pkg.name}-${idx}`}
                  className="rounded-xl border border-white/5 bg-neutral-950/60 px-3 py-2.5 transition-colors hover:border-amber-500/20"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-black ${
                          idx === 0
                            ? "bg-amber-500 text-neutral-950 shadow-sm shadow-amber-500/30"
                            : idx === 1
                            ? "bg-neutral-700 text-white"
                            : "bg-neutral-800 text-neutral-400"
                        }`}
                      >
                        #{idx + 1}
                      </div>
                      <h4 className="truncate text-xs font-semibold text-white">
                        {pkg.name}
                      </h4>
                    </div>

                    <div className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
                      <span className="text-[10px] font-medium text-neutral-500">
                        {sharePercent}%
                      </span>
                      <span className="text-xs font-extrabold text-amber-400">
                        {count} Sesi
                      </span>
                    </div>
                  </div>

                  {/* Bar Proporsi */}
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        idx === 0
                          ? "bg-gradient-to-r from-amber-500 to-amber-300"
                          : idx === 1
                          ? "bg-amber-500/70"
                          : "bg-amber-500/40"
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 border-t border-white/5 pt-3 text-center text-[11px] text-neutral-500">
          {safePackages.length > 6
            ? `Menampilkan 6 teratas dari ${safePackages.length} paket aktif`
            : "Pembaruan real-time dari pesanan terdaftar"}
        </div>
      </div>
    </div>
  );
}
