"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  MapPin,
  FileText,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  ChevronRight,
  Loader2,
  Trash2,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import AnimatedButton from "@/components/ui/AnimatedButton";
import {
  cancelBooking,
  getBookedSlotsForDate,
  rescheduleBooking,
} from "@/lib/actions/booking";
import {
  getJakartaToday,
  getSessionDayDiff,
} from "@/lib/security/validation";

function formatRupiah(amount) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

const RESCHEDULE_SLOTS = [
  { id: "slot-1", label: "Sesi Pagi", start: "09:00", end: "11:00", display: "09:00 - 11:00 WIB" },
  { id: "slot-2", label: "Sesi Siang 1", start: "11:00", end: "13:00", display: "11:00 - 13:00 WIB" },
  { id: "slot-3", label: "Sesi Siang 2", start: "14:00", end: "16:00", display: "14:00 - 16:00 WIB" },
  { id: "slot-4", label: "Sesi Sore", start: "16:00", end: "18:00", display: "16:00 - 18:00 WIB" },
  { id: "slot-5", label: "Sesi Malam", start: "19:30", end: "21:30", display: "19:30 - 21:30 WIB" },
];

export default function ClientBookingsList({ bookings = [] }) {
  const router = useRouter();
  const [cancellingBookingId, setCancellingBookingId] = useState(null);
  const [cancelModalBooking, setCancelModalBooking] = useState(null);
  const [cancellationReason, setCancellationReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // State modal reschedule
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState(RESCHEDULE_SLOTS[0]);
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);

  async function loadSlotsForDate(dateStr) {
    if (!dateStr) {
      setBookedSlots([]);
      return;
    }
    setIsLoadingSlots(true);
    try {
      const result = await getBookedSlotsForDate(dateStr);
      if (result?.error) {
        setBookedSlots([]);
        toast.error(result.error);
        return;
      }
      setBookedSlots(Array.isArray(result?.slots) ? result.slots : []);
    } catch {
      setBookedSlots([]);
      toast.error("Gagal memuat ketersediaan slot. Coba pilih tanggal lain.");
    } finally {
      setIsLoadingSlots(false);
    }
  }

  function getSlotState(slot) {
    const slotStart = `${slot.start}:00`;
    const slotEnd = `${slot.end}:00`;
    const isCurrentOwnSlot =
      rescheduleTarget &&
      newDate === rescheduleTarget.session_date &&
      rescheduleTarget.start_time?.slice(0, 5) === slot.start;

    if (isCurrentOwnSlot) return "current";

    const conflict = bookedSlots.some((b) => {
      if (b.id && rescheduleTarget?.id && b.id === rescheduleTarget.id) return false;
      const bStart = String(b.start_time || "");
      const bEnd = String(b.end_time || "");
      return slotStart < bEnd && slotEnd > bStart;
    });

    return conflict ? "booked" : "available";
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minRescheduleDate = `${tomorrow.getFullYear()}-${String(
    tomorrow.getMonth() + 1
  ).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;

  async function handleConfirmReschedule(e) {
    e.preventDefault();
    if (!rescheduleTarget || !newDate || !selectedSlot) return;
    setIsRescheduling(true);
    try {
      const res = await rescheduleBooking(
        rescheduleTarget.id,
        newDate,
        selectedSlot.start,
        selectedSlot.end
      );
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(res?.message || "Jadwal berhasil diperbarui.");
      setRescheduleTarget(null);
      router.refresh();
    } catch {
      toast.error("Gagal memproses reschedule.");
    } finally {
      setIsRescheduling(false);
    }
  }

  const today = getJakartaToday();

  function openCancelModal(booking) {
    setActionError("");
    setActionSuccess("");
    setCancellationReason("");
    setCancelModalBooking(booking);
  }

  async function handleConfirmCancel() {
    if (!cancelModalBooking) return;
    setActionError("");
    setActionSuccess("");
    setCancellingBookingId(cancelModalBooking.id);

    try {
      const result = await cancelBooking(cancelModalBooking.id, cancellationReason);

      if (result.error) {
        setActionError(result.error);
        setCancellingBookingId(null);
        return;
      }

      setActionSuccess(result.message);
      setCancellingBookingId(null);
      setTimeout(() => {
        setCancelModalBooking(null);
        setCancellationReason("");
        setActionSuccess("");
        router.refresh();
      }, 1500);
    } catch (err) {
      console.error("Gagal membatalkan pesanan:", err);
      setActionError("Terjadi kesalahan sistem saat memproses pembatalan.");
      setCancellingBookingId(null);
    }
  }

  if (bookings.length === 0) {
    return (
      <div className="p-8 sm:p-12 rounded-3xl bg-neutral-900/40 border border-white/5 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center mx-auto">
          <Calendar className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-base font-bold text-white">Belum Ada Riwayat Pemesanan Sesi</h3>
          <p className="text-xs text-neutral-400 max-w-md mx-auto mt-1 leading-relaxed">
            Anda belum pernah memesan jadwal sesi foto. Pilih paket impian dan amankan slot waktu terbaik Anda sekarang.
          </p>
        </div>
        <Link href="/booking" className="inline-block pt-2">
          <AnimatedButton variant="primary" className="py-2.5 px-6 text-xs uppercase font-extrabold tracking-wider">
            <span>Pesan Sesi Foto Pertama</span>
          </AnimatedButton>
        </Link>
      </div>
    );
  }

  const statusBadges = {
    PENDING_DP: { label: "Menunggu DP", color: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
    CONFIRMED: { label: "Jadwal Terkonfirmasi", color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
    IN_PROGRESS: { label: "Sedang Diproses", color: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
    COMPLETED: { label: "Selesai", color: "bg-neutral-800 text-neutral-300 border-white/10" },
    CANCELLED: { label: "Dibatalkan", color: "bg-rose-500/15 text-rose-400 border-rose-500/30" },
  };

  return (
    <div className="space-y-4">
      {bookings.map((item) => {
        const sessionDateObj = new Date(item.session_date);
        sessionDateObj.setHours(0, 0, 0, 0);

        const diffDays = getSessionDayDiff(item.session_date, today);
        const hasValidDate = Number.isFinite(diffDays);
        const canCancel =
          hasValidDate &&
          diffDays >= 3 &&
          item.status !== "CANCELLED" &&
          item.status !== "COMPLETED";
        const countdownLabel = hasValidDate
          ? diffDays >= 0
            ? `H-${diffDays}`
            : `H+${Math.abs(diffDays)}`
          : "H-3";

        const badge = statusBadges[item.status] || statusBadges.PENDING_DP;
        const invoiceData = Array.isArray(item.invoices) ? item.invoices[0] : item.invoices;

        return (
          <div
            key={item.id}
            className="p-5 sm:p-6 rounded-3xl bg-neutral-900/60 border border-white/5 hover:border-white/10 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            {/* Metadata Pesanan */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-amber-400">{item.booking_code}</span>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.color}`}>
                  {badge.label}
                </span>
                {item.location_type === "STUDIO" ? (
                  <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-[10px] font-semibold text-neutral-300">
                    Studio Indoor
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-[10px] font-semibold text-neutral-300">
                    Outdoor
                  </span>
                )}
              </div>

              <h4 className="text-base font-bold text-white">{item.packages?.name || "Paket Sesi Foto"}</h4>

              <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-neutral-400">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {sessionDateObj.toLocaleDateString("id-ID", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </span>

                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {item.start_time?.substring(0, 5)} - {item.end_time?.substring(0, 5)} WIB
                  </span>
                </span>

                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  <span className="max-w-xs truncate">{item.venue_address}</span>
                </span>
              </div>
            </div>

            {/* Aksi Invoice & Pembatalan H-3 */}
            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto border-t md:border-t-0 border-white/5 pt-3 md:pt-0">
              {invoiceData && (
                <Link
                  href={`/invoice/${invoiceData.id}`}
                  className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-amber-300 hover:text-white flex items-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Lembar Invoice</span>
                </Link>
              )}

              {canCancel ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const currentStart = item.start_time?.slice(0, 5) || "09:00";
                      const matchedSlot =
                        RESCHEDULE_SLOTS.find((s) => s.start === currentStart) ||
                        RESCHEDULE_SLOTS[0];
                      const initialDate = item.session_date || minRescheduleDate;
                      setRescheduleTarget(item);
                      setNewDate(initialDate);
                      setSelectedSlot(matchedSlot);
                      loadSlotsForDate(initialDate);
                    }}
                    className="px-3 py-2 rounded-xl bg-amber-950/30 hover:bg-amber-900/40 border border-amber-500/20 text-xs font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>Reschedule</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCancelModal(item)}
                    className="px-3 py-2 rounded-xl bg-rose-950/30 hover:bg-rose-900/40 border border-rose-500/20 text-xs font-semibold text-rose-300 hover:text-rose-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Batalkan ({countdownLabel})</span>
                  </button>
                </>
              ) : item.status !== "CANCELLED" && item.status !== "COMPLETED" ? (
                <span
                  title={
                    hasValidDate && diffDays < 0
                      ? "Jadwal sesi sudah lewat. Hubungi admin studio bila perlu bantuan."
                      : "Jadwal tersisa kurang dari 3 hari. Pembatalan otomatis terkunci sesuai kebijakan studio."
                  }
                  className="px-3 py-1.5 rounded-xl bg-neutral-950 border border-white/5 text-[11px] text-neutral-500 flex items-center gap-1 cursor-help"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-neutral-600" />
                  <span>Terkunci ({countdownLabel})</span>
                </span>
              ) : null}
            </div>
          </div>
        );
      })}

      {/* MODAL RESCHEDULE JADWAL (SIMPEL: TANGGAL + 1 KLIK SLOT) */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={() => setRescheduleTarget(null)}
        >
          <form
            onSubmit={handleConfirmReschedule}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-neutral-900 border border-white/10 p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white">Ubah Jadwal</h3>
                <p className="text-[11px] text-neutral-400 truncate">
                  {rescheduleTarget.booking_code} •{" "}
                  {new Date(rescheduleTarget.session_date).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}{" "}
                  ({rescheduleTarget.start_time?.slice(0, 5)} WIB)
                </p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-neutral-300">
                  Pilih Tanggal Baru
                </label>
                <input
                  type="date"
                  required
                  min={minRescheduleDate}
                  value={newDate}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setNewDate(nextDate);
                    loadSlotsForDate(nextDate);
                  }}
                  className="w-full rounded-xl border border-white/10 bg-neutral-950 px-3.5 py-2.5 text-xs text-white [color-scheme:dark] focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Pilih Slot Waktu Studio</span>
                  </label>
                  {isLoadingSlots && (
                    <span className="flex items-center gap-1 text-[10px] text-neutral-400">
                      <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                      Cek jadwal...
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RESCHEDULE_SLOTS.map((slot) => {
                    const state = getSlotState(slot);
                    const isBooked = state === "booked";
                    const isCurrent = state === "current";
                    const isActive = selectedSlot?.id === slot.id && !isBooked;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={isBooked}
                        onClick={() => setSelectedSlot(slot)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                          isBooked
                            ? "border-rose-500/25 bg-rose-950/20 text-neutral-500 cursor-not-allowed opacity-70"
                            : isActive
                            ? "border-amber-400 bg-amber-500/15 text-white cursor-pointer shadow-sm shadow-amber-500/10"
                            : "border-white/10 bg-neutral-950/70 text-neutral-300 hover:border-amber-500/40 cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                            {slot.label}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              isBooked
                                ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                                : isCurrent
                                ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                            }`}
                          >
                            {isBooked ? "Terpesan" : isCurrent ? "Jadwal Anda" : "Tersedia"}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-xs font-bold">
                          {slot.display}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[10px] italic text-neutral-500">
                  *Slot merah telah dipesan klien lain dan terkunci otomatis oleh sistem anti-bentrok.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-xl bg-neutral-800 text-xs font-semibold text-neutral-300 hover:text-white cursor-pointer"
              >
                Batal
              </button>
              <AnimatedButton
                variant="primary"
                type="submit"
                isLoading={isRescheduling}
                disabled={
                  isRescheduling ||
                  isLoadingSlots ||
                  !newDate ||
                  !selectedSlot ||
                  getSlotState(selectedSlot) === "booked"
                }
                className="py-2 px-5 text-xs font-bold"
              >
                <span>Simpan</span>
              </AnimatedButton>
            </div>
          </form>
        </div>
      )}

      {/* MODAL KONFIRMASI PEMBATALAN H-3 */}
      {cancelModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-3xl bg-neutral-900 border border-white/10 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Batalkan Pesanan Sesi?</h3>
                <p className="text-xs text-neutral-400">Kode: {cancelModalBooking.booking_code}</p>
              </div>
            </div>

            <p className="text-xs text-neutral-300 leading-relaxed">
              Jadwal sesi Anda masih memenuhi ketentuan minimal <strong>H-3</strong> dari hari pelaksanaan. Setelah
              dibatalkan, slot jam ini akan dibuka kembali untuk pelanggan lain.
            </p>

            {actionError && (
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">
                {actionError}
              </div>
            )}

            {actionSuccess && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs">
                {actionSuccess}
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-neutral-300 uppercase tracking-wider block mb-1.5">
                Alasan Pembatalan (Opsional)
              </label>
              <textarea
                rows={2}
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                placeholder="Contoh: Perubahan agenda acara keluarga..."
                className="w-full px-3 py-2 rounded-xl bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelModalBooking(null)}
                disabled={Boolean(cancellingBookingId)}
                className="px-4 py-2 rounded-xl bg-neutral-800 text-xs font-bold text-neutral-300 hover:text-white transition-colors cursor-pointer"
              >
                Kembali
              </button>

              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={Boolean(cancellingBookingId)}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {cancellingBookingId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{cancellingBookingId ? "Membatalkan..." : "Ya, Batalkan Jadwal"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
