"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function GlobalError({ reset }) {
  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-rose-500/20 bg-neutral-900/75 p-8 text-center shadow-2xl backdrop-blur-2xl">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-400">
          <AlertTriangle className="size-7" />
        </div>
        <h1 className="text-xl font-black text-white">Terjadi Gangguan Sistem</h1>
        <p className="mt-2 text-xs leading-relaxed text-neutral-400">
          Maaf, halaman ini mengalami kendala saat memuat data. Silakan coba muat ulang atau kembali ke beranda.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => reset?.()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-neutral-950 transition-colors hover:bg-amber-400"
          >
            <RotateCcw className="size-3.5" />
            <span>Coba Lagi</span>
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-neutral-800 px-4 py-2.5 text-xs font-semibold text-neutral-200 transition-colors hover:bg-neutral-700"
          >
            <Home className="size-3.5" />
            <span>Beranda</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
