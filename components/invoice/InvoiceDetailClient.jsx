"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Info,
  MessageCircle,
  Printer,
  ReceiptText,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import InvoiceBarcode from "@/components/invoice/InvoiceBarcode";
import InvoiceThermalReceipt from "@/components/invoice/InvoiceThermalReceipt";

// Load the upload modal (and framer-motion) only when the user opens it.
const PaymentUploadModal = dynamic(
  () => import("@/components/payment/PaymentUploadModal"),
  { ssr: false }
);
import {
  formatDateShortWIB,
  formatDateWIB,
  formatRupiah,
  formatRupiahPlain,
  formatSessionDate,
  formatTimeRange,
  getPackageCode,
  terbilangRupiah,
} from "@/lib/invoice/format";

const BANK_ACCOUNTS = [
  {
    bank: "Bank Nagari",
    number: "710002018899",
    name: "ILUXY CREATIVE STUDIO",
    branch: "KCU Padang",
  },
  {
    bank: "BCA",
    number: "812390123344",
    name: "ZACKRI KURNIA AMRI",
    branch: "KCU Padang Sudirman",
  },
];

const INVOICE_STATUS_MAP = {
  UNPAID: {
    label: "Menunggu DP",
    stampLabel: "BELUM LUNAS",
    stampClass: "border-amber-700 text-amber-800 bg-amber-50/70",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-900",
    terms: "DP 24 Jam",
  },
  PENDING_VERIFICATION: {
    label: "Menunggu Verifikasi",
    stampLabel: "VERIFIKASI",
    stampClass: "border-sky-700 text-sky-800 bg-sky-50/70",
    badgeClass: "border-sky-300 bg-sky-50 text-sky-900",
    terms: "Proses Cek",
  },
  PARTIALLY_PAID: {
    label: "DP Terverifikasi",
    stampLabel: "DP DITERIMA",
    stampClass: "border-sky-700 text-sky-800 bg-sky-50/70",
    badgeClass: "border-sky-300 bg-sky-50 text-sky-900",
    terms: "Pelunasan",
  },
  PAID: {
    label: "Lunas",
    stampLabel: "LUNAS",
    stampClass: "border-emerald-700 text-emerald-800 bg-emerald-50/70",
    badgeClass: "border-emerald-300 bg-emerald-50 text-emerald-900",
    terms: "Lunas",
  },
  CANCELLED: {
    label: "Dibatalkan",
    stampLabel: "DIBATALKAN",
    stampClass: "border-rose-700 text-rose-800 bg-rose-50/70",
    badgeClass: "border-rose-300 bg-rose-50 text-rose-900",
    terms: "Batal",
  },
};

const BOOKING_STATUS_LABELS = {
  PENDING_DP: "Menunggu DP",
  CONFIRMED: "Terkonfirmasi",
  IN_PROGRESS: "Sedang Diproses",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const PAYMENT_TYPE_LABELS = {
  DP: "DP",
  FULL_PAYMENT: "Penuh",
  REMAINING: "Pelunasan",
  SETTLEMENT: "Pelunasan",
};

const PAYMENT_STATUS_LABELS = {
  VERIFIED: "Terverifikasi",
  PENDING_VERIFICATION: "Pending",
  REJECTED: "Ditolak",
};

const PAYMENT_STATUS_CLASSES = {
  VERIFIED: "border-emerald-300 bg-emerald-50 text-emerald-900",
  PENDING_VERIFICATION: "border-sky-300 bg-sky-50 text-sky-900",
  REJECTED: "border-rose-300 bg-rose-50 text-rose-900",
};

export default function InvoiceDetailClient({ invoice }) {
  const router = useRouter();
  const [copiedBank, setCopiedBank] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  if (!invoice) {
    return (
      <Card className="mx-auto max-w-lg border-white/10 bg-neutral-900/80 p-8 text-center">
        <p className="text-sm text-neutral-400">
          Invoice tidak ditemukan atau telah dihapus.
        </p>
        <Button asChild variant="link" className="mt-2 text-amber-400">
          <Link href="/dashboard">Kembali ke Dashboard Klien</Link>
        </Button>
      </Card>
    );
  }

  const payments = Array.isArray(invoice.payments)
    ? [...invoice.payments].sort(
        (a, b) => new Date(a.created_at) - new Date(b.created_at)
      )
    : [];

  const booking = invoice.bookings;
  const pkg = booking?.packages;
  const customer = booking?.customers;
  const user = customer?.users;

  const totalAmount = Number(invoice.total_amount) || 0;
  const dpAmount = Number(invoice.dp_amount) || 0;
  const remainingAmount = Number(invoice.remaining_amount) || 0;
  const isPaid = invoice.status === "PAID";
  const isCancelled = invoice.status === "CANCELLED";
  const isPartiallyPaid = invoice.status === "PARTIALLY_PAID";

  const verifiedPaidAmount = payments
    .filter((p) => p.payment_status === "VERIFIED")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const hasPendingVerification = payments.some(
    (p) => p.payment_status === "PENDING_VERIFICATION"
  );

  const currentStatus =
    INVOICE_STATUS_MAP[invoice.status] || INVOICE_STATUS_MAP.UNPAID;
  const bookingStatusLabel =
    BOOKING_STATUS_LABELS[booking?.status] || booking?.status || "Menunggu DP";
  const packageCode = getPackageCode(pkg?.slug, pkg?.name);
  const packageFeatures = Array.isArray(pkg?.features)
    ? pkg.features.slice(0, 4)
    : [];

  const primaryDueLabel = isPaid
    ? "Sisa Tagihan"
    : isPartiallyPaid
    ? "Sisa Pelunasan"
    : "Tagihan DP Saat Ini";
  const primaryDueValue = isPaid
    ? 0
    : isPartiallyPaid
    ? remainingAmount
    : dpAmount;
  const uploadButtonLabel = isPartiallyPaid
    ? "Unggah Bukti Pelunasan"
    : invoice.status === "UNPAID"
    ? "Unggah Bukti DP"
    : "Unggah Bukti Pembayaran";

  async function handleCopyAccount(accountNumber, bankName) {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedBank(accountNumber);
      toast.success(`Nomor rekening ${bankName} berhasil disalin.`);
      setTimeout(() => setCopiedBank(null), 2500);
    } catch {
      toast.error("Tidak dapat menyalin nomor rekening. Silakan salin manual.");
    }
  }

  return (
    <div className="mx-auto w-full max-w-[900px] space-y-4 font-sans print:max-w-none print:space-y-0">
      {/* Action Toolbar (Screen only) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="w-fit text-neutral-400 hover:bg-white/5 hover:text-white"
        >
          <Link href="/dashboard">
            <ArrowLeft className="size-4" />
            <span>Kembali ke Dashboard</span>
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="cursor-pointer border-white/15 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 hover:text-white"
          >
            <Printer className="size-3.5" />
            <span>Cetak / PDF</span>
          </Button>

          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-emerald-500/30 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/40 hover:text-emerald-200"
          >
            <a
              href={`https://wa.me/62895336075846?text=${encodeURIComponent(
                `Halo Admin Iluxy Creative, saya ingin mengonfirmasi faktur ${invoice.invoice_number} (${booking?.booking_code || "-"}).`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="size-3.5" />
              <span>Konfirmasi WhatsApp</span>
            </a>
          </Button>

          {!isPaid && !isCancelled && (
            <Button
              type="button"
              size="sm"
              onClick={() => setIsUploadOpen(true)}
              className="cursor-pointer bg-amber-500 font-semibold text-neutral-950 hover:bg-amber-400"
            >
              <UploadCloud className="size-3.5" />
              <span>{uploadButtonLabel}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Format Switcher (Faktur Penjualan A4 vs Struk Kasir 80mm) */}
      <Tabs defaultValue="faktur" className="w-full gap-4 print:gap-0">
        <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center print:hidden">
          <TabsList className="border border-white/10 bg-neutral-900/90 p-1">
            <TabsTrigger
              value="faktur"
              className="cursor-pointer gap-1.5 px-3 text-xs text-neutral-400 data-active:bg-amber-500 data-active:text-neutral-950"
            >
              <FileText className="size-3.5" />
              <span>Faktur Penjualan (A4)</span>
            </TabsTrigger>
            <TabsTrigger
              value="struk"
              className="cursor-pointer gap-1.5 px-3 text-xs text-neutral-400 data-active:bg-amber-500 data-active:text-neutral-950"
            >
              <ReceiptText className="size-3.5" />
              <span>Struk Kasir (80mm)</span>
            </TabsTrigger>
          </TabsList>

          <p className="text-[11px] text-neutral-400">
            Pilih format tampilan sebelum menekan <strong className="text-neutral-200">Cetak / PDF</strong>.
          </p>
        </div>

        {/* TAB 1: FAKTUR PENJUALAN RESMI (A4 — Gaya Accurate) */}
        <TabsContent value="faktur" className="mt-0">
          <Card className="overflow-hidden rounded-xl border border-neutral-300 bg-white py-0 text-neutral-900 shadow-2xl ring-0 print:rounded-none print:border print:border-neutral-300 print:shadow-none">
            {/* Garis Kop Atas */}
            <div className="flex h-1.5 w-full">
              <div className="w-3/4 bg-neutral-900" />
              <div className="w-1/4 bg-amber-500" />
            </div>

            <CardContent className="space-y-4 p-5 sm:p-8 print:space-y-3.5 print:p-6">
              {/* 1. Header Perusahaan & Box Metadata Faktur */}
              <div className="flex flex-col justify-between gap-4 border-b-2 border-neutral-900 pb-4 sm:flex-row sm:items-start print:flex-row print:items-start">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-neutral-900 text-sm font-black tracking-tight text-amber-400">
                      IX
                    </div>
                    <div>
                      <h1 className="text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
                        ILUXY CREATIVE
                      </h1>
                      <p className="text-[11px] font-semibold tracking-wide text-neutral-600 uppercase">
                        Studio Fotografi, Videografi &amp; Private Gallery
                      </p>
                    </div>
                  </div>

                  <div className="space-y-0.5 text-[11px] leading-snug text-neutral-600">
                    <p>Jl. Veteran No. 42B, Padang Barat, Kota Padang, Sumatera Barat 25115</p>
                    <p>Telp / WA: 0895-3360-75846 • Instagram: @iluxycreative</p>
                    <p>Operasional: Senin – Minggu, 09.00 – 21.00 WIB</p>
                  </div>
                </div>

                <div className="w-full shrink-0 space-y-2 sm:w-[270px] print:w-[260px]">
                  <div className="flex items-start justify-between gap-2 sm:justify-end">
                    <div className="sm:text-right">
                      <h2 className="text-base font-black tracking-[0.08em] text-neutral-950 uppercase sm:text-lg">
                        Faktur Penjualan
                      </h2>
                      <p className="text-[10px] font-semibold tracking-[0.18em] text-neutral-500 uppercase">
                        Sales Invoice
                      </p>
                    </div>
                  </div>

                  <table className="w-full border-collapse border border-neutral-300 text-[10.5px]">
                    <tbody>
                      <tr className="border-b border-neutral-300">
                        <td className="w-[104px] bg-neutral-100 px-2 py-1 font-semibold text-neutral-700">
                          No. Faktur
                        </td>
                        <td className="px-2 py-1 font-mono font-bold text-neutral-950">
                          {invoice.invoice_number}
                        </td>
                      </tr>
                      <tr className="border-b border-neutral-300">
                        <td className="bg-neutral-100 px-2 py-1 font-semibold text-neutral-700">
                          No. Booking
                        </td>
                        <td className="px-2 py-1 font-mono font-semibold text-neutral-900">
                          {booking?.booking_code || "-"}
                        </td>
                      </tr>
                      <tr className="border-b border-neutral-300">
                        <td className="bg-neutral-100 px-2 py-1 font-semibold text-neutral-700">
                          Tgl. Faktur
                        </td>
                        <td className="px-2 py-1 text-neutral-900">
                          {formatDateWIB(invoice.created_at)}
                        </td>
                      </tr>
                      <tr className="border-b border-neutral-300">
                        <td className="bg-neutral-100 px-2 py-1 font-semibold text-neutral-700">
                          Jatuh Tempo
                        </td>
                        <td className="px-2 py-1 font-semibold text-neutral-900">
                          {isPaid
                            ? "Lunas"
                            : invoice.due_date
                            ? formatDateWIB(invoice.due_date, true)
                            : "-"}
                        </td>
                      </tr>
                      <tr className="border-b border-neutral-300">
                        <td className="bg-neutral-100 px-2 py-1 font-semibold text-neutral-700">
                          Kasir / Admin
                        </td>
                        <td className="px-2 py-1 text-neutral-900">
                          Admin Studio Iluxy
                        </td>
                      </tr>
                      <tr>
                        <td className="bg-neutral-100 px-2 py-1 font-semibold text-neutral-700">
                          Syarat / Status
                        </td>
                        <td className="px-2 py-1">
                          <Badge
                            variant="outline"
                            className={`h-4 rounded px-1.5 text-[9px] font-bold uppercase ${currentStatus.badgeClass}`}
                          >
                            {currentStatus.label}
                          </Badge>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Notice jika bukti bayar menunggu verifikasi */}
              {hasPendingVerification && !isPaid && (
                <div className="flex items-start gap-2 rounded-md border border-sky-300 bg-sky-50 px-3 py-2 text-[11px] text-sky-900">
                  <Info className="mt-0.5 size-3.5 shrink-0 text-sky-700" />
                  <p>
                    Bukti transfer Anda sedang dalam proses verifikasi oleh admin/kasir studio. Status faktur akan diperbarui otomatis setelah diverifikasi.
                  </p>
                </div>
              )}

              {/* 2. Identitas Pelanggan & Detail Sesi (Boxed 2 Kolom Gaya Accurate) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2">
                <div className="overflow-hidden rounded border border-neutral-300">
                  <div className="border-b border-neutral-300 bg-neutral-100 px-3 py-1.5 text-[10px] font-bold tracking-[0.12em] text-neutral-800 uppercase">
                    Kepada Yth. (Pelanggan)
                  </div>
                  <div className="space-y-0.5 px-3 py-2.5 text-[11px] leading-snug text-neutral-700">
                    <p className="text-xs font-bold text-neutral-950">
                      {user?.full_name || "Pelanggan Terhormat"}
                    </p>
                    {user?.email && <p>{user.email}</p>}
                    {user?.phone_number && user.phone_number !== "-" && (
                      <p>Telp / WA: {user.phone_number}</p>
                    )}
                    <p>
                      {customer?.address ? `${customer.address}, ` : ""}
                      {customer?.city || "Padang"}
                    </p>
                  </div>
                </div>

                <div className="overflow-hidden rounded border border-neutral-300">
                  <div className="flex items-center justify-between border-b border-neutral-300 bg-neutral-100 px-3 py-1.5 text-[10px] font-bold tracking-[0.12em] text-neutral-800 uppercase">
                    <span>Jadwal &amp; Lokasi Sesi</span>
                    <span className="font-semibold tracking-normal text-neutral-600 normal-case">
                      Order: {bookingStatusLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-[74px_1fr] gap-x-2 gap-y-0.5 px-3 py-2.5 text-[11px] leading-snug text-neutral-700">
                    <span className="font-semibold text-neutral-600">Paket</span>
                    <span className="font-bold text-neutral-950">
                      {pkg?.name || "-"}
                      {pkg?.package_categories?.name
                        ? ` (${pkg.package_categories.name})`
                        : ""}
                    </span>
                    <span className="font-semibold text-neutral-600">Tanggal</span>
                    <span>{formatSessionDate(booking?.session_date)}</span>
                    <span className="font-semibold text-neutral-600">Waktu</span>
                    <span>{formatTimeRange(booking?.start_time, booking?.end_time)}</span>
                    <span className="font-semibold text-neutral-600">Lokasi</span>
                    <span className="break-words">
                      <strong className="font-semibold text-neutral-900">
                        [{booking?.location_type === "OUTDOOR" ? "OUTDOOR" : "STUDIO"}]
                      </strong>{" "}
                      {booking?.venue_address || "-"}
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Tabel Rincian Transaksi Bergaris Tegas (shadcn Table) */}
              <div className="overflow-hidden rounded border border-neutral-300 print:break-inside-avoid">
                <Table className="border-collapse text-[11px]">
                  <TableHeader className="bg-neutral-900">
                    <TableRow className="border-neutral-900 hover:bg-neutral-900">
                      <TableHead className="h-8 w-8 border-r border-neutral-700 px-1.5 text-center text-[10px] font-bold tracking-wider text-white uppercase">
                        No
                      </TableHead>
                      <TableHead className="h-8 w-[68px] border-r border-neutral-700 px-1.5 text-center text-[10px] font-bold tracking-wider text-white uppercase">
                        Kode
                      </TableHead>
                      <TableHead className="h-8 border-r border-neutral-700 px-2.5 text-[10px] font-bold tracking-wider text-white uppercase">
                        Deskripsi Layanan / Paket
                      </TableHead>
                      <TableHead className="h-8 w-9 border-r border-neutral-700 px-1.5 text-center text-[10px] font-bold tracking-wider text-white uppercase">
                        Qty
                      </TableHead>
                      <TableHead className="h-8 w-[58px] border-r border-neutral-700 px-1.5 text-center text-[10px] font-bold tracking-wider text-white uppercase">
                        Satuan
                      </TableHead>
                      <TableHead className="h-8 w-[82px] border-r border-neutral-700 px-2 text-right text-[10px] font-bold tracking-wider text-white uppercase">
                        Harga
                      </TableHead>
                      <TableHead className="h-8 w-[54px] border-r border-neutral-700 px-1.5 text-right text-[10px] font-bold tracking-wider text-white uppercase">
                        Diskon
                      </TableHead>
                      <TableHead className="h-8 w-[86px] px-2 text-right text-[10px] font-bold tracking-wider text-white uppercase">
                        Jumlah
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow className="border-neutral-300 hover:bg-transparent">
                      <TableCell className="border-r border-neutral-200 px-1.5 py-2.5 text-center align-top font-mono text-neutral-700">
                        1
                      </TableCell>
                      <TableCell className="border-r border-neutral-200 px-1.5 py-2.5 text-center align-top font-mono text-[10px] font-semibold text-neutral-800">
                        {packageCode}
                      </TableCell>
                      <TableCell className="whitespace-normal border-r border-neutral-200 px-2.5 py-2.5 align-top">
                        <p className="font-bold text-neutral-950">
                          {pkg?.name || "Paket Fotografi"}
                        </p>
                        <p className="mt-0.5 text-[10px] text-neutral-600">
                          Durasi paket {pkg?.duration_hours || 2} jam • Termasuk{" "}
                          {pkg?.max_photos_retouch || 20} foto retouch album &amp; Private Gallery digital.
                        </p>
                        {packageFeatures.length > 0 && (
                          <ul className="mt-1.5 grid grid-cols-1 gap-x-3 gap-y-0.5 text-[10px] text-neutral-600 sm:grid-cols-2 print:grid-cols-2">
                            {packageFeatures.map((feature, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-neutral-400" />
                                <span>{feature}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </TableCell>
                      <TableCell className="border-r border-neutral-200 px-1.5 py-2.5 text-center align-top font-mono tabular-nums text-neutral-800">
                        1
                      </TableCell>
                      <TableCell className="border-r border-neutral-200 px-1.5 py-2.5 text-center align-top text-neutral-700">
                        Paket
                      </TableCell>
                      <TableCell className="border-r border-neutral-200 px-2 py-2.5 text-right align-top font-mono tabular-nums text-neutral-900">
                        {formatRupiahPlain(totalAmount)}
                      </TableCell>
                      <TableCell className="border-r border-neutral-200 px-1.5 py-2.5 text-right align-top font-mono tabular-nums text-neutral-600">
                        0
                      </TableCell>
                      <TableCell className="px-2 py-2.5 text-right align-top font-mono font-bold tabular-nums text-neutral-950">
                        {formatRupiahPlain(totalAmount)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>

              {/* 4. Strip Terbilang (Ciri khas Faktur Accurate / Kasir Indonesia) */}
              <div className="rounded border border-neutral-300 bg-neutral-100 px-3 py-1.5 text-[11px] print:break-inside-avoid">
                <span className="font-semibold text-neutral-600">Terbilang: </span>
                <span className="font-bold italic text-neutral-950">
                  # {terbilangRupiah(totalAmount)} #
                </span>
              </div>

              {/* 5. Blok Bawah 2 Kolom: Pembayaran/Catatan (Kiri) + Ringkasan Akuntansi (Kanan) */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12 print:break-inside-avoid print:grid-cols-12">
                {/* Kiri: Bank Transfer, Riwayat Pembayaran, Syarat */}
                <div className="space-y-3 md:col-span-7 print:col-span-7">
                  {isPaid ? (
                    <div className="flex items-start gap-2.5 rounded border border-emerald-300 bg-emerald-50 p-3 text-[11px] text-emerald-900">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                      <div>
                        <p className="font-bold text-emerald-950">
                          Pembayaran Telah Lunas &amp; Terverifikasi
                        </p>
                        <p className="mt-0.5 leading-snug">
                          Terima kasih atas pembayaran Anda. Unduhan file master resolusi tinggi (ZIP) dapat diakses melalui Dashboard Klien.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded border border-neutral-300">
                      <div className="flex items-center justify-between border-b border-neutral-300 bg-neutral-100 px-3 py-1.5">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.1em] text-neutral-800 uppercase">
                          <Building2 className="size-3" />
                          Rekening Pembayaran Resmi
                        </span>
                        <span className="text-[10px] text-neutral-500 print:hidden">
                          Klik ikon salin
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-2 print:grid-cols-2">
                        {BANK_ACCOUNTS.map((account) => {
                          const isCopied = copiedBank === account.number;
                          return (
                            <div
                              key={account.number}
                              className="flex items-center justify-between gap-2 rounded border border-neutral-200 bg-neutral-50 px-2.5 py-2"
                            >
                              <div className="min-w-0">
                                <p className="text-[10.5px] font-bold text-neutral-900">
                                  {account.bank}{" "}
                                  <span className="font-normal text-neutral-500">
                                    • {account.branch}
                                  </span>
                                </p>
                                <p className="font-mono text-xs font-extrabold tracking-wide text-neutral-950 tabular-nums">
                                  {account.number}
                                </p>
                                <p className="truncate text-[9.5px] text-neutral-600">
                                  a.n. {account.name}
                                </p>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() =>
                                  handleCopyAccount(account.number, account.bank)
                                }
                                className="shrink-0 cursor-pointer text-neutral-600 hover:bg-neutral-200 hover:text-neutral-950 print:hidden"
                                title={`Salin rekening ${account.bank}`}
                              >
                                {isCopied ? (
                                  <Check className="size-3.5 text-emerald-700" />
                                ) : (
                                  <Copy className="size-3.5" />
                                )}
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                      <p className="border-t border-neutral-200 bg-white px-3 py-1.5 text-[10px] text-neutral-600">
                        Berita transfer wajib mencantumkan nomor faktur:{" "}
                        <strong className="font-mono text-neutral-950">
                          {invoice.invoice_number}
                        </strong>
                      </p>
                    </div>
                  )}

                  {payments.length > 0 && (
                    <div className="overflow-hidden rounded border border-neutral-300">
                      <div className="border-b border-neutral-300 bg-neutral-100 px-3 py-1 text-[10px] font-bold tracking-[0.1em] text-neutral-800 uppercase">
                        Riwayat Pembayaran
                      </div>
                      <Table className="text-[10px]">
                        <TableHeader className="bg-neutral-50">
                          <TableRow className="border-neutral-200 hover:bg-neutral-50">
                            <TableHead className="h-7 px-2.5 text-[9.5px] font-bold text-neutral-600">
                              Tanggal
                            </TableHead>
                            <TableHead className="h-7 px-2 text-[9.5px] font-bold text-neutral-600">
                              Jenis
                            </TableHead>
                            <TableHead className="h-7 px-2 text-[9.5px] font-bold text-neutral-600">
                              Pengirim / Bank
                            </TableHead>
                            <TableHead className="h-7 px-2 text-[9.5px] font-bold text-neutral-600">
                              Status
                            </TableHead>
                            <TableHead className="h-7 px-2.5 text-right text-[9.5px] font-bold text-neutral-600">
                              Nominal
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {payments.map((payment) => (
                            <TableRow
                              key={payment.id}
                              className="border-neutral-200 hover:bg-transparent"
                            >
                              <TableCell className="px-2.5 py-1.5 text-neutral-700">
                                {formatDateShortWIB(payment.created_at)}
                              </TableCell>
                              <TableCell className="px-2 py-1.5 font-semibold text-neutral-900">
                                {PAYMENT_TYPE_LABELS[payment.payment_type] ||
                                  payment.payment_type}
                              </TableCell>
                              <TableCell className="whitespace-normal px-2 py-1.5 text-neutral-700">
                                {payment.sender_account_name} ({payment.bank_name})
                              </TableCell>
                              <TableCell className="px-2 py-1.5">
                                <Badge
                                  variant="outline"
                                  className={`h-4 rounded px-1.5 text-[9px] font-bold ${
                                    PAYMENT_STATUS_CLASSES[payment.payment_status] ||
                                    PAYMENT_STATUS_CLASSES.PENDING_VERIFICATION
                                  }`}
                                >
                                  {PAYMENT_STATUS_LABELS[payment.payment_status] ||
                                    payment.payment_status}
                                </Badge>
                              </TableCell>
                              <TableCell className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums text-neutral-950">
                                {formatRupiahPlain(payment.amount)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}

                  <div className="space-y-0.5 rounded border border-dashed border-neutral-300 bg-neutral-50/70 px-3 py-2 text-[10px] leading-snug text-neutral-600">
                    <p className="font-bold tracking-wider text-neutral-800 uppercase">
                      Catatan &amp; Ketentuan
                    </p>
                    <p>1. Slot pemotretan dikunci setelah DP diverifikasi (maks. 24 jam).</p>
                    <p>2. Pembatalan atau reschedule dilayani maks. H-3 sebelum jadwal sesi.</p>
                    <p>3. Akses unduh file master ZIP terbuka otomatis setelah faktur lunas.</p>
                  </div>
                </div>

                {/* Kanan: Ringkasan Total Bergaya Ledger Akuntansi */}
                <div className="space-y-2 md:col-span-5 print:col-span-5">
                  <div className="overflow-hidden rounded border border-neutral-300 text-[11px] tabular-nums">
                    <div className="border-b border-neutral-300 bg-neutral-100 px-3 py-1.5 text-[10px] font-bold tracking-[0.12em] text-neutral-800 uppercase">
                      Ringkasan Pembayaran
                    </div>
                    <div className="divide-y divide-neutral-200">
                      <div className="flex justify-between px-3 py-1.5 text-neutral-700">
                        <span>Subtotal</span>
                        <span className="font-mono font-medium text-neutral-950">
                          {formatRupiah(totalAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between px-3 py-1.5 text-neutral-700">
                        <span>Diskon</span>
                        <span className="font-mono text-neutral-600">Rp 0</span>
                      </div>
                      <div className="flex justify-between px-3 py-1.5 text-neutral-700">
                        <span>Pajak / PPN (0%)</span>
                        <span className="font-mono text-neutral-600">Rp 0</span>
                      </div>
                      <div className="flex justify-between bg-neutral-100 px-3 py-2 font-bold text-neutral-950">
                        <span>TOTAL FAKTUR</span>
                        <span className="font-mono">{formatRupiah(totalAmount)}</span>
                      </div>
                      <div className="flex justify-between px-3 py-1.5 text-neutral-700">
                        <span>Uang Muka (DP) Wajib</span>
                        <span className="font-mono font-medium text-neutral-900">
                          {formatRupiah(dpAmount)}
                        </span>
                      </div>
                      {verifiedPaidAmount > 0 && (
                        <div className="flex justify-between px-3 py-1.5 text-emerald-800">
                          <span className="font-medium">Telah Dibayar</span>
                          <span className="font-mono font-bold">
                            − {formatRupiah(verifiedPaidAmount)}
                          </span>
                        </div>
                      )}
                      {!isPaid && !isPartiallyPaid && (
                        <div className="flex justify-between px-3 py-1.5 text-neutral-700">
                          <span>Sisa Pelunasan</span>
                          <span className="font-mono font-medium text-neutral-900">
                            {formatRupiah(remainingAmount)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between bg-neutral-900 px-3 py-2.5 text-white">
                        <span className="text-[10.5px] font-bold tracking-wide uppercase">
                          {primaryDueLabel}
                        </span>
                        <span className="font-mono text-sm font-black text-amber-300">
                          {formatRupiah(primaryDueValue)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!isPaid && (
                    <p className="rounded border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-[10px] text-neutral-600">
                      <span className="font-semibold text-neutral-700">
                        Terbilang tagihan:{" "}
                      </span>
                      <span className="italic text-neutral-900">
                        # {terbilangRupiah(primaryDueValue)} #
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <Separator className="bg-neutral-300" />

              {/* 6. Area Tanda Tangan Resmi, Barcode & Stempel Kasir */}
              <div className="grid grid-cols-1 items-end gap-4 pt-1 text-center text-[10.5px] text-neutral-700 sm:grid-cols-3 print:break-inside-avoid print:grid-cols-3">
                <div className="space-y-10">
                  <div>
                    <p className="font-semibold text-neutral-800">
                      Diterima Oleh,
                    </p>
                    <p className="text-[9.5px] text-neutral-500">
                      Pelanggan / Pemesan
                    </p>
                  </div>
                  <div className="mx-auto w-36 border-t border-neutral-400 pt-1">
                    <p className="truncate font-bold text-neutral-950">
                      {user?.full_name || "Pelanggan"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center gap-1.5 pb-1">
                  <InvoiceBarcode value={invoice.invoice_number} height={32} className="max-w-full" />
                  <p className="text-[9px] text-neutral-500">
                    Dokumen elektronik sah tanpa tanda tangan basah
                  </p>
                </div>

                <div className="relative space-y-10">
                  <div>
                    <p className="text-[10px] text-neutral-600">
                      Padang, {formatDateWIB(invoice.created_at)}
                    </p>
                    <p className="font-semibold text-neutral-800">
                      Hormat Kami, Kasir Studio
                    </p>
                  </div>

                  {/* Stempel Status Kasir */}
                  <div className="pointer-events-none flex justify-center sm:absolute sm:inset-x-0 sm:top-6 print:absolute print:inset-x-0 print:top-6">
                    <span
                      className={`inline-block -rotate-6 rounded border-2 px-3 py-0.5 text-[11px] font-black tracking-[0.18em] uppercase opacity-90 ${currentStatus.stampClass}`}
                    >
                      {currentStatus.stampLabel}
                    </span>
                  </div>

                  <div className="mx-auto w-36 border-t border-neutral-400 pt-1">
                    <p className="font-bold text-neutral-950">
                      Iluxy Creative Padang
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: STRUK KASIR THERMAL (80mm) */}
        <TabsContent value="struk" className="mt-0">
          <InvoiceThermalReceipt
            invoice={invoice}
            booking={booking}
            pkg={pkg}
            customer={customer}
            user={user}
            payments={payments}
            totalAmount={totalAmount}
            dpAmount={dpAmount}
            remainingAmount={remainingAmount}
            verifiedPaidAmount={verifiedPaidAmount}
            primaryDueLabel={primaryDueLabel}
            primaryDueValue={primaryDueValue}
            stampLabel={currentStatus.stampLabel}
            stampClass={currentStatus.stampClass}
            bankAccounts={BANK_ACCOUNTS}
            paymentTypeLabels={PAYMENT_TYPE_LABELS}
            paymentStatusLabels={PAYMENT_STATUS_LABELS}
          />
        </TabsContent>
      </Tabs>

      {/* Modal Upload Bukti Bayar */}
      {isUploadOpen && (
        <PaymentUploadModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          invoiceId={invoice.id}
          dpAmount={dpAmount}
          remainingAmount={remainingAmount}
          totalAmount={totalAmount}
          invoiceStatus={invoice.status}
          onSuccess={() => {
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
