"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { updateClientProfile } from "@/lib/actions/auth";

export default function ClientProfileEditModal({ profile }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsSaving(true);
    try {
      const formData = new FormData(e.currentTarget);
      const res = await updateClientProfile(formData);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(res?.message || "Profil berhasil diperbarui.");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Gagal memperbarui profil.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="cursor-pointer border-white/15 bg-neutral-900/80 text-xs text-neutral-200 hover:border-amber-500/40 hover:bg-neutral-800 hover:text-white"
        >
          <Pencil className="size-3.5" />
          <span>Edit Profil</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="border-white/10 bg-neutral-900 text-neutral-100 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-white">
            Edit Profil Pelanggan
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-400">
            Perbarui informasi kontak dan domisili Anda untuk kebutuhan konfirmasi sesi dan faktur.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 pt-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-300">
              Nama Lengkap *
            </label>
            <input
              type="text"
              name="full_name"
              required
              defaultValue={profile?.fullName || ""}
              className="w-full rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-300">
                Nomor WhatsApp *
              </label>
              <input
                type="tel"
                name="phone_number"
                required
                defaultValue={profile?.phoneNumber && profile.phoneNumber !== "-" ? profile.phoneNumber : ""}
                placeholder="081234567890"
                className="w-full rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-300">
                Kota / Domisili
              </label>
              <input
                type="text"
                name="city"
                defaultValue={profile?.city || "Padang"}
                className="w-full rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-300">
              Username Instagram
            </label>
            <input
              type="text"
              name="instagram_handle"
              defaultValue={profile?.instagramHandle || ""}
              placeholder="@username"
              className="w-full rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-300">
              Alamat Lengkap
            </label>
            <textarea
              name="address"
              rows={2}
              defaultValue={profile?.address || ""}
              placeholder="Jalan, kecamatan, kota..."
              className="w-full rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              className="text-neutral-300 hover:bg-white/5 hover:text-white"
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSaving}
              className="cursor-pointer bg-amber-500 font-bold text-neutral-950 hover:bg-amber-400"
            >
              {isSaving && <Loader2 className="size-3.5 animate-spin" />}
              <span>{isSaving ? "Menyimpan..." : "Simpan Perubahan"}</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
