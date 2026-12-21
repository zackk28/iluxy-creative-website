"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Eye, EyeOff, AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AnimatedButton } from "@/components/ui/AnimatedButton";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (password.length < 6) {
      setErrorMessage("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setErrorMessage(
          error.message || "Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru."
        );
        return;
      }

      setSuccessMessage("Kata sandi berhasil diperbarui! Mengalihkan ke halaman masuk...");
      setTimeout(() => {
        router.push("/login");
        router.refresh();
      }, 1500);
    } catch {
      setErrorMessage("Terjadi kesalahan saat menyimpan kata sandi baru.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-[80vh] items-center justify-center px-4 py-8">
      <div className="pointer-events-none absolute -top-20 left-1/2 h-[320px] w-[460px] -translate-x-1/2 rounded-full bg-amber-500/10 blur-[120px]" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/10 bg-neutral-900/75 p-6 shadow-2xl backdrop-blur-2xl sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
            <ShieldCheck className="size-5" />
          </div>
          <h1 className="text-2xl font-bold text-white">Atur Kata Sandi Baru</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
            Masukkan kata sandi baru yang kuat untuk mengamankan akun Iluxy Creative Anda.
          </p>
        </div>

        {errorMessage && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-neutral-300">
                Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border border-white/10 bg-neutral-950/60 py-2.5 pr-10 pl-10 text-xs text-white placeholder-neutral-600 focus:border-amber-500/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-3.5 -translate-y-1/2 cursor-pointer text-neutral-500 hover:text-neutral-300"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-neutral-300">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full rounded-xl border border-white/10 bg-neutral-950/60 py-2.5 pr-4 pl-10 text-xs text-white placeholder-neutral-600 focus:border-amber-500/60 focus:outline-none"
                />
              </div>
            </div>

            <AnimatedButton
              variant="primary"
              type="submit"
              isLoading={isLoading}
              className="w-full py-3 text-xs font-bold uppercase tracking-wider"
            >
              Simpan Kata Sandi Baru
            </AnimatedButton>

            <div className="pt-2 text-center">
              <Link href="/forgot-password" className="text-xs text-neutral-400 hover:text-amber-400">
                Butuh tautan reset baru?
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
