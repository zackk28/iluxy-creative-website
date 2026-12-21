export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
      <div className="size-9 animate-spin rounded-full border-2 border-white/10 border-t-amber-400" />
      <p className="text-xs font-medium text-neutral-400">
        Memuat halaman Iluxy Creative...
      </p>
    </div>
  );
}
