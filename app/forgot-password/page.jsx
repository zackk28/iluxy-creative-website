"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft, AlertCircle, CheckCircle2, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AnimatedButton } from "@/components/ui/AnimatedButton";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMessage("Masukkan alamat email akun Anda.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setSuccessMessage(
        "Jika email terdaftar, tautan reset kata sandi telah dikirim ke inbox Anda. Silakan periksa folder inbox atau spam."
      );
    } catch {
      setErrorMessage("Terjadi kesalahan saat mengirim tautan reset.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-[80vh] items-center justify-center px-4 py-8">
      <div className="pointer-events-none absolute -top-20 left-1/2 h-[320px] w-[460px] -translate-x-1/2 rounded-full bg-amber-500/10 blur-[120px]" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/10 bg-neutral-900/75 p-6 shadow-2xl backdrop-blur-2xl sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-amber-300 text-sm font-black text-neutral-950">
            IX
          </div>
          <h1 className="text-2xl font-bold text-white">Lupa Kata Sandi</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
            Masukkan email akun Anda untuk menerima tautan pemulihan kata sandi dari Supabase Auth.
          </p>
        </div>

        {errorMessage && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs leading-relaxed text-emerald-200">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              <span>{successMessage}</span>
            </div>
            <Link
              href="/login"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-neutral-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-neutral-700"
            >
              <ArrowLeft className="size-3.5" />
              <span>Kembali ke Halaman Masuk</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-neutral-300">
                Alamat Email Terdaftar
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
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
              <Send className="mr-1.5 size-3.5" />
              <span>Kirim Tautan Reset</span>
            </AnimatedButton>

            <div className="pt-2 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-amber-400"
              >
                <ArrowLeft className="size-3.5" />
                <span>Kembali ke halaman masuk</span>
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
