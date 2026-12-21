"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { 
  Camera, 
  Images, 
  User, 
  Sparkles, 
  LayoutDashboard,
  CreditCard,
  UploadCloud,
  Layers,
  Users,
  ExternalLink,
  Home,
  LogIn,
  UserPlus,
  Award
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { fetchClientNavAuth } from "@/lib/supabase/clientAuth";
import { useLandingScrollSpy } from "@/lib/hooks/useLandingScrollSpy";
import LogoutButton from "@/components/shared/LogoutButton";

const guestNavItems = [
  { label: "Beranda", href: "/", icon: Home },
  { label: "Keunggulan", href: "/#keunggulan", icon: Award },
  { label: "Paket", href: "/#paket", icon: Camera },
  { label: "Daftar", href: "/register", icon: UserPlus },
];

const adminNavItems = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard, exact: true },
  { label: "Verifikasi", href: "/admin/verifikasi", icon: CreditCard, matchPrefixes: ["/admin/verifikasi"] },
  { label: "Galeri", href: "/admin/galeri", icon: UploadCloud, matchPrefixes: ["/admin/galeri"] },
  { label: "Paket", href: "/admin/paket", icon: Layers, matchPrefixes: ["/admin/paket"] },
  { label: "Klien", href: "/admin/pelanggan", icon: Users, matchPrefixes: ["/admin/pelanggan"] },
];

const clientNavItems = [
  { label: "Beranda", href: "/", icon: Home, exact: true },
  { label: "Katalog", href: "/katalog", icon: Camera, matchPrefixes: ["/katalog"] },
  { label: "Galeri", href: "/galeri-privat", icon: Images, matchPrefixes: ["/galeri-privat", "/galeri/"] },
  { label: "Akun", href: "/dashboard", icon: User, matchPrefixes: ["/dashboard", "/invoice/"] },
];

export default function MobileBottomBar() {
  const pathname = usePathname();
  const [userProfile, setUserProfile] = useState(null);
  const { handleNavClick, isLandingItemActive } = useLandingScrollSpy(pathname);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    fetchClientNavAuth()
      .then((profile) => {
        if (active) setUserProfile(profile);
      })
      .catch(() => {
        if (active) setUserProfile(null);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        if (active) setUserProfile(null);
      } else {
        fetchClientNavAuth()
          .then((profile) => {
            if (active) setUserProfile(profile);
          })
          .catch(() => {
            if (active) setUserProfile(null);
          });
      }
    });

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [pathname]);

  const isLoggedIn = Boolean(userProfile);
  const isAdmin = userProfile?.role === "ADMIN";
  const navItems = !isLoggedIn
    ? guestNavItems
    : isAdmin
    ? adminNavItems
    : clientNavItems;

  function isItemActive(item) {
    if (!isLoggedIn && (item.href === "/" || item.href.startsWith("/#"))) {
      return isLandingItemActive(item.href);
    }
    if (item.exact) {
      return pathname === item.href;
    }
    if (item.matchPrefixes) {
      return item.matchPrefixes.some((prefix) => pathname.startsWith(prefix));
    }
    return pathname === item.href;
  }

  return (
    <nav className="md:hidden fixed bottom-4 inset-x-4 z-50 print:hidden">
      <div className="bg-neutral-950/90 backdrop-blur-2xl border border-white/10 rounded-3xl p-1.5 shadow-2xl shadow-black/90 flex items-center justify-around relative">
        {navItems.map((item) => {
          const isActive = isItemActive(item);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(e) => {
                if (!isLoggedIn) handleNavClick(e, item.href);
              }}
              className="relative flex flex-col items-center justify-center py-2 px-2.5 rounded-2xl flex-1 transition-all"
            >
              {isActive && (
                <motion.div
                  layoutId="mobile-active-blob"
                  className="absolute inset-0 bg-amber-500/15 rounded-2xl border border-amber-500/30"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <motion.div
                whileTap={{ scale: 0.85 }}
                className="relative z-10 flex flex-col items-center gap-1"
              >
                <Icon 
                  className={`w-5 h-5 transition-colors ${
                    isActive ? "text-amber-400" : "text-neutral-400"
                  }`} 
                />
                <span 
                  className={`text-[9px] font-medium tracking-tight line-clamp-1 ${
                    isActive ? "text-white font-semibold" : "text-neutral-400"
                  }`}
                >
                  {item.label}
                </span>
              </motion.div>
            </Link>
          );
        })}

        {isLoggedIn && !isAdmin && (
          <LogoutButton
            variant="mobile-tab"
            onLoggedOut={() => setUserProfile(null)}
          />
        )}

        {/* Floating Quick Action Button on Mobile */}
        <Link
          href={!isLoggedIn ? "/login" : isAdmin ? "/katalog" : "/booking"}
          className="absolute -top-5 right-6 w-11 h-11 rounded-full bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center text-neutral-950 shadow-lg shadow-amber-500/40 active:scale-90 transition-transform"
          aria-label={!isLoggedIn ? "Masuk Akun" : isAdmin ? "Lihat Web Publik" : "Pesan Slot Sesi"}
          title={!isLoggedIn ? "Masuk Akun" : isAdmin ? "Lihat Web Publik" : "Pesan Slot Sesi"}
        >
          {!isLoggedIn ? (
            <LogIn className="w-5 h-5" />
          ) : isAdmin ? (
            <ExternalLink className="w-5 h-5" />
          ) : (
            <Sparkles className="w-5 h-5 animate-pulse" />
          )}
        </Link>
      </div>
    </nav>
  );
}
