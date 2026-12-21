"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import InvoiceBarcode from "@/components/invoice/InvoiceBarcode";
import {
  formatDateShortWIB,
  formatRupiahPlain,
  formatSessionDate,
  formatTimeRange,
  getPackageCode,
  terbilangRupiah,
} from "@/lib/invoice/format";

export default function InvoiceThermalReceipt({
  invoice,
  booking,
  pkg,
  customer,
  user,
  payments,
  totalAmount,
  dpAmount,
  remainingAmount,
  verifiedPaidAmount,
  primaryDueLabel,
  primaryDueValue,
  stampLabel,
  stampClass,
  bankAccounts,
  paymentTypeLabels,
  paymentStatusLabels,
}) {
  const isPaid = invoice.status === "PAID";
  const packageCode = getPackageCode(pkg?.slug, pkg?.name);

  return (
    <div className="mx-auto flex justify-center py-2 print:py-0">
      <Card className="w-full max-w-[340px] rounded-xl border border-neutral-300 bg-white py-0 text-neutral-900 shadow-2xl ring-0 print:w-[80mm] print:max-w-[80mm] print:rounded-none print:border-0 print:shadow-none">
        {/* Decorative receipt serrated top edge (screen only) */}
        <div className="h-1.5 w-full bg-neutral-900 print:hidden" />

        <CardContent className="space-y-3.5 px-5 py-6 font-mono text-[11px] leading-snug text-neutral-900 print:px-3 print:py-3 print:text-[10px]">
          {/* Header Toko */}
          <div className="space-y-1 text-center">
            <div className="mx-auto mb-1.5 flex size-9 items-center justify-center rounded-md bg-neutral-900 text-xs font-black tracking-tight text-amber-400">
              IX
            </div>
            <p className="text-sm font-extrabold tracking-wide text-neutral-950">
              ILUXY CREATIVE
            </p>
            <p className="text-[10px] text-neutral-600">
              Studio Fotografi &amp; Private Gallery
            </p>
            <p className="text-[10px] text-neutral-600">
              Jl. Veteran No. 42B, Padang Barat
            </p>
            <p className="text-[10px] text-neutral-600">
              WA: 0895-3360-75846 | @iluxycreative
            </p>
          </div>

          <Separator className="border-t border-dashed border-neutral-400 bg-transparent" />

          {/* Info Transaksi */}
          <div className="space-y-1 text-[10px]">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-600">NO. STRUK</span>
              <span className="font-bold text-neutral-950">
                {invoice.invoice_number}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-600">NO. ORDER</span>
              <span className="font-semibold">{booking?.booking_code || "-"}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-600">TANGGAL</span>
              <span>{formatDateShortWIB(invoice.created_at, true)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-600">KASIR</span>
              <span>Admin Studio</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-600">PELANGGAN</span>
              <span className="max-w-[165px] truncate text-right font-semibold">
                {user?.full_name || "Pelanggan"}
              </span>
            </div>
            {user?.phone_number && user.phone_number !== "-" && (
              <div className="flex justify-between gap-2">
                <span className="text-neutral-600">NO. HP</span>
                <span>{user.phone_number}</span>
              </div>
            )}
          </div>

          <Separator className="border-t border-dashed border-neutral-400 bg-transparent" />

          {/* Jadwal Sesi */}
          <div className="space-y-0.5 text-[10px]">
            <p className="font-bold text-neutral-950">JADWAL PEMOTRETAN</p>
            <p>{formatSessionDate(booking?.session_date)}</p>
            <p>{formatTimeRange(booking?.start_time, booking?.end_time)}</p>
            <p className="break-words text-neutral-600">
              [{booking?.location_type === "OUTDOOR" ? "OUTDOOR" : "STUDIO"}]{" "}
              {booking?.venue_address || customer?.city || "Padang"}
            </p>
          </div>

          <Separator className="border-t border-dashed border-neutral-400 bg-transparent" />

          {/* Item */}
          <div className="space-y-2 text-[10px]">
            <div className="flex justify-between font-bold text-neutral-950">
              <span>ITEM</span>
              <span>JUMLAH (Rp)</span>
            </div>

            <div className="space-y-0.5">
              <p className="font-bold text-neutral-950">
                {pkg?.name || "Paket Fotografi"}
              </p>
              <p className="text-[9px] text-neutral-600">
                {packageCode} • {pkg?.duration_hours || 2} Jam •{" "}
                {pkg?.max_photos_retouch || 20} Retouch
              </p>
              <div className="flex justify-between tabular-nums">
                <span className="text-neutral-600">
                  1 x {formatRupiahPlain(totalAmount)}
                </span>
                <span className="font-bold text-neutral-950">
                  {formatRupiahPlain(totalAmount)}
                </span>
              </div>
            </div>
          </div>

          <Separator className="border-t border-dashed border-neutral-400 bg-transparent" />

          {/* Total Kasir */}
          <div className="space-y-1 text-[10px] tabular-nums">
            <div className="flex justify-between">
              <span className="text-neutral-600">SUBTOTAL</span>
              <span>{formatRupiahPlain(totalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">DISKON</span>
              <span>0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">PAJAK (0%)</span>
              <span>0</span>
            </div>
            <div className="flex justify-between border-t border-neutral-300 pt-1 text-[11px] font-extrabold text-neutral-950">
              <span>TOTAL</span>
              <span>Rp {formatRupiahPlain(totalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">DP MINIMUM</span>
              <span>{formatRupiahPlain(dpAmount)}</span>
            </div>
            {verifiedPaidAmount > 0 && (
              <div className="flex justify-between font-semibold text-emerald-800">
                <span>DIBAYAR</span>
                <span>-{formatRupiahPlain(verifiedPaidAmount)}</span>
              </div>
            )}
            {!isPaid && (
              <div className="flex justify-between">
                <span className="text-neutral-600">SISA PIUTANG</span>
                <span>{formatRupiahPlain(remainingAmount)}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-y border-neutral-900 bg-neutral-100 px-2 py-1.5 text-[11px] font-extrabold text-neutral-950 tabular-nums">
            <span className="uppercase">{primaryDueLabel}</span>
            <span>Rp {formatRupiahPlain(primaryDueValue)}</span>
          </div>

          <p className="text-center text-[9px] italic text-neutral-600">
            # {terbilangRupiah(isPaid ? totalAmount : primaryDueValue)} #
          </p>

          {/* Riwayat Pembayaran */}
          {payments.length > 0 && (
            <>
              <Separator className="border-t border-dashed border-neutral-400 bg-transparent" />
              <div className="space-y-1 text-[9px]">
                <p className="font-bold text-neutral-950">RIWAYAT BAYAR</p>
                {payments.map((p) => (
                  <div key={p.id} className="flex justify-between gap-2 tabular-nums">
                    <span className="truncate text-neutral-700">
                      {paymentTypeLabels[p.payment_type] || p.payment_type} (
                      {paymentStatusLabels[p.payment_status] || p.payment_status})
                    </span>
                    <span className="shrink-0 font-semibold">
                      {formatRupiahPlain(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Stempel Status */}
          <div className="flex justify-center py-1">
            <span
              className={`inline-block -rotate-3 rounded border-2 px-3 py-0.5 text-[11px] font-black tracking-[0.2em] uppercase ${stampClass}`}
            >
              {stampLabel}
            </span>
          </div>

          {!isPaid && (
            <>
              <Separator className="border-t border-dashed border-neutral-400 bg-transparent" />
              <div className="space-y-1 text-center text-[9px] text-neutral-700">
                <p className="font-bold text-neutral-950">TRANSFER RESMI</p>
                {bankAccounts.map((acc) => (
                  <p key={acc.number}>
                    {acc.bank}: <strong>{acc.number}</strong>
                  </p>
                ))}
                <p className="pt-0.5 text-neutral-600">
                  Berita: {invoice.invoice_number}
                </p>
                {invoice.due_date && (
                  <p className="font-semibold text-neutral-900">
                    Batas DP: {formatDateShortWIB(invoice.due_date, true)}
                  </p>
                )}
              </div>
            </>
          )}

          <Separator className="border-t border-dashed border-neutral-400 bg-transparent" />

          {/* Barcode & Closing */}
          <div className="flex flex-col items-center gap-2 pt-0.5 text-center">
            <InvoiceBarcode value={invoice.invoice_number} height={30} />
            <div className="space-y-0.5 text-[9px] text-neutral-600">
              <p className="font-semibold text-neutral-900">
                Terima kasih atas kepercayaan Anda!
              </p>
              <p>Simpan struk ini sebagai bukti transaksi sah.</p>
              <p>Reschedule/batal maks. H-3 sebelum sesi.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
