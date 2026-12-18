"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { signOutClientSession } from "@/lib/actions/auth";

export default function LogoutButton({
  label = "Keluar Sesi",
  variant = "button", // 'button' | 'icon' | 'mobile-tab'
  onLoggedOut,
  className = "",
}) {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await signOutClientSession();
      onLoggedOut?.();
      router.replace("/login");
      router.refresh();
    } catch (err) {
      console.error("Gagal logout:", err);
      router.replace("/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        title="Keluar Akun (Logout)"
        aria-label="Keluar Akun"
        className={`inline-flex items-center justify-center w-8 h-8 rounded-full bg-neutral-800/80 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/40 text-neutral-400 hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-50 ${className}`}
      >
        {isLoggingOut ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <LogOut className="w-3.5 h-3.5" />
        )}
      </button>
    );
  }

  if (variant === "mobile-tab") {
    return (
      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        className={`relative flex flex-col items-center justify-center py-2 px-2.5 rounded-2xl flex-1 transition-all text-neutral-400 hover:text-rose-400 cursor-pointer disabled:opacity-50 ${className}`}
      >
        <div className="relative z-10 flex flex-col items-center gap-1">
          {isLoggingOut ? (
            <Loader2 className="w-5 h-5 animate-spin text-rose-400" />
          ) : (
            <LogOut className="w-5 h-5" />
          )}
          <span className="text-[9px] font-medium tracking-tight">Keluar</span>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoggingOut}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-neutral-800/80 hover:bg-neutral-800 border border-white/10 hover:border-rose-500/30 text-xs font-semibold text-neutral-300 hover:text-rose-400 transition-colors cursor-pointer disabled:opacity-50 ${className}`}
    >
      {isLoggingOut ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : (
        <LogOut className="w-3.5 h-3.5" />
      )}
      <span>{isLoggingOut ? "Keluar..." : label}</span>
    </button>
  );
}
