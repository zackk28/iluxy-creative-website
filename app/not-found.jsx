import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-neutral-900/70 p-8 text-center shadow-2xl backdrop-blur-2xl">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-400">
          <Compass className="size-7" />
        </div>
        <p className="font-mono text-xs font-bold tracking-[0.25em] text-amber-400 uppercase">
          Error 404
        </p>
        <h1 className="mt-2 text-2xl font-black text-white">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-neutral-400">
          Tautan yang Anda buka mungkin telah dipindahkan, kedaluwarsa, atau salah ketik.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-neutral-950 transition-colors hover:bg-amber-400"
          >
            <Home className="size-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
