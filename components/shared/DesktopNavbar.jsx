"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  Home,
  LogIn,
  UserPlus,
  Award,
} from "lucide-react";
import { useClientNavAuth } from "@/lib/hooks/useClientNavAuth";
import { useLandingScrollSpy } from "@/lib/hooks/useLandingScrollSpy";
import LogoutButton from "@/components/shared/LogoutButton";

const guestNavItems = [
  { label: "Beranda", href: "/", icon: Home },
  { label: "Keunggulan", href: "/#keunggulan", icon: Award },
  { label: "Paket", href: "/#paket", icon: Camera },
  { label: "Daftar", href: "/register", icon: UserPlus },
];

const clientNavItems = [
  { label: "Beranda", href: "/", icon: Home, exact: true },
  { label: "Katalog", href: "/katalog", icon: Camera, matchPrefixes: ["/katalog"] },
  { label: "Galeri Privat", href: "/galeri-privat", icon: Images, matchPrefixes: ["/galeri-privat", "/galeri/"] },
  { label: "Akun Saya", href: "/dashboard", icon: User, matchPrefixes: ["/dashboard", "/invoice/"] },
];

const adminNavItems = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard, exact: true },
  { label: "Verifikasi & Kru", href: "/admin/verifikasi", icon: CreditCard, matchPrefixes: ["/admin/verifikasi"] },
  { label: "Galeri & Watermark", href: "/admin/galeri", icon: UploadCloud, matchPrefixes: ["/admin/galeri"] },
  { label: "Paket & Harga", href: "/admin/paket", icon: Layers, matchPrefixes: ["/admin/paket"] },
  { label: "Pelanggan", href: "/admin/pelanggan", icon: Users, matchPrefixes: ["/admin/pelanggan"] },
];

const ctaShineStyle = {
  animation: "cta-shine 4s ease-in-out infinite",
};

export default function DesktopNavbar() {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const userProfile = useClientNavAuth();
  const { handleNavClick, isLandingItemActive } = useLandingScrollSpy(pathname);
  const navRef = useRef(null);
  const progressRef = useRef(null);

  // Track scroll state and scroll-progress directly on the DOM (no re-render per scroll tick)
  useEffect(() => {
    let rafId = null;

    const updateScrollState = () => {
      rafId = null;
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      setIsScrolled((prev) => {
        const next = scrollY > 40;
        return prev === next ? prev : next;
      });

      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`;
      }
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateScrollState);
      }
    };

    updateScrollState();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  // Dynamic mouse coordinates for ambient spotlight effect via CSS variables
  function handleMouseMove({ currentTarget, clientX, clientY }) {
    const rect = currentTarget.getBoundingClientRect();
    currentTarget.style.setProperty("--spot-x", `${clientX - rect.left}px`);
    currentTarget.style.setProperty("--spot-y", `${clientY - rect.top}px`);
  }

  const isLoggedIn = Boolean(userProfile);
  const isAdmin = userProfile?.role === "ADMIN";
  const currentNavItems = !isLoggedIn
    ? guestNavItems
    : isAdmin
    ? adminNavItems
    : clientNavItems;

  const profileHref = userProfile
    ? isAdmin
      ? "/admin/dashboard"
      : "/dashboard"
    : "/";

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
    <header className="hidden md:block fixed top-6 inset-x-0 z-50 pointer-events-none print:hidden">
      <div className="flex justify-center">
        <nav
          ref={navRef}
          onMouseMove={handleMouseMove}
          className={`group/nav pointer-events-auto relative flex items-center gap-2 px-3 py-2 rounded-full border shadow-2xl backdrop-blur-2xl transition-all duration-300 ${
            isScrolled
              ? "bg-neutral-950/90 border-amber-500/25 shadow-[0_15px_35px_rgba(0,0,0,0.8),0_0_20px_rgba(245,158,11,0.12)]"
              : "bg-neutral-900/85 border-white/10 hover:border-amber-500/20 shadow-[0_15px_35px_rgba(0,0,0,0.7)]"
          }`}
          style={{ animation: "nav-enter 0.5s cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          {/* 1. Dynamic Cursor Spotlight Glow & Scroll Progress */}
          <div className="pointer-events-none absolute inset-0 rounded-full overflow-hidden">
            <div
              className="absolute -inset-px rounded-full opacity-0 group-hover/nav:opacity-100 transition-opacity duration-300"
              style={{
                background:
                  "radial-gradient(160px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(245, 158, 11, 0.15), transparent 80%)",
              }}
            />
            <div
              ref={progressRef}
              className={`absolute bottom-0 left-4 right-4 h-[2px] origin-left rounded-full bg-gradient-to-r from-amber-500/80 via-amber-300 to-amber-500/80 transition-opacity duration-300 ${
                isScrolled ? "opacity-100" : "opacity-0"
              }`}
              style={{ transform: "scaleX(0)" }}
            />
          </div>

          {/* 2. Logo / Foto Profil Pengguna with Interactive Hover */}
          <Link
            href={profileHref}
            title={userProfile ? `Profil: ${userProfile.fullName} (${userProfile.role})` : "Studio Iluxy Creative"}
            className="group/logo relative z-10 flex items-center gap-2 px-3 py-1.5 rounded-full hover:bg-white/5 transition-colors"
          >
            <div
              className={`relative w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 via-amber-400 to-amber-200 flex items-center justify-center text-neutral-950 font-black text-xs shadow-md shadow-amber-500/30 group-hover/logo:shadow-amber-500/60 transition-all duration-200 group-hover/logo:scale-110 group-active/logo:scale-95 overflow-hidden border border-amber-300/40 ${
                userProfile?.avatarUrl ? "" : "group-hover/logo:rotate-6"
              }`}
            >
              {userProfile?.avatarUrl ? (
                <Image
                  src={userProfile.avatarUrl}
                  alt={userProfile.fullName || "Foto Profil"}
                  fill
                  unoptimized
                  className="object-cover rounded-full"
                />
              ) : (
                <span className="relative z-10">{userProfile?.initial || "IX"}</span>
              )}
              <span className="absolute inset-0 rounded-full bg-amber-400/30 blur-sm scale-110 opacity-0 group-hover/logo:opacity-100 transition-opacity duration-300 pointer-events-none" />
            </div>

            <span className="font-bold tracking-wider text-sm bg-gradient-to-r from-white via-neutral-200 to-neutral-400 bg-clip-text text-transparent group-hover/logo:from-amber-200 group-hover/logo:via-white group-hover/logo:to-amber-300 transition-all duration-300">
              ILUXY
            </span>

            {isLoggedIn &&
              (isAdmin ? (
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-neutral-950 shadow-md">
                  ADMIN
                </span>
              ) : (
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
                  PELANGGAN
                </span>
              ))}
          </Link>

          {/* Divider */}
          <div className="relative z-10 h-5 w-px bg-white/10 mx-0.5" />

          {/* 3. Nav Links with Sliding Hover Pill (CSS-driven, no re-render on hover) */}
          <div className="relative z-10 flex items-center gap-0.5">
            {currentNavItems.map((item) => {
              const isActive = isItemActive(item);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    if (!isLoggedIn) handleNavClick(e, item.href);
                  }}
                  className={`group/item relative px-3.5 py-2 text-xs uppercase tracking-wider font-semibold rounded-full transition-colors duration-200 ${
                    isActive
                      ? "text-amber-400"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {/* Hover Indicator Pill */}
                  <span className="absolute inset-0 rounded-full bg-white/10 border border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.15)] backdrop-blur-sm opacity-0 group-hover/item:opacity-100 transition-opacity duration-200 pointer-events-none" />

                  {/* Active Page Pill */}
                  {isActive && (
                    <span className="absolute inset-0 rounded-full bg-amber-500/10 border border-amber-500/25 backdrop-blur-sm transition-opacity duration-200 group-hover/item:opacity-0 pointer-events-none" />
                  )}

                  {/* Item Content with micro-animated Icon */}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <span className="inline-flex items-center transition-transform duration-200 group-hover/item:-translate-y-0.5 group-hover/item:scale-[1.15] group-hover/item:rotate-6">
                      <Icon
                        className={`w-3.5 h-3.5 transition-colors duration-200 ${
                          isActive
                            ? "text-amber-400"
                            : "text-neutral-400 group-hover/item:text-amber-300"
                        }`}
                      />
                    </span>
                    <span className="transition-transform duration-200 group-hover/item:translate-x-0.5">
                      {item.label}
                    </span>
                  </span>

                  {/* Glowing Active Dot Indicator */}
                  {isActive && (
                    <span className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b]" />
                  )}
                </Link>
              );
            })}
          </div>

          {/* 4. Quick Action Button & Logout (Guest: "Masuk" | Admin: Logout | Klien: "Book Slot" + Logout) */}
          <div className="relative z-10 pl-1 flex items-center gap-1.5">
            <div className="transition-transform duration-200 hover:scale-[1.05] hover:-translate-y-px active:scale-95">
              {!isLoggedIn ? (
                <Link
                  href="/login"
                  className="group/cta relative inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider text-neutral-950 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-full shadow-[0_0_20px_rgba(245,158,11,0.35)] hover:shadow-[0_0_25px_rgba(245,158,11,0.6)] overflow-hidden transition-all duration-300"
                >
                  <div
                    className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none"
                    style={ctaShineStyle}
                  />
                  <span className="relative z-10 flex items-center gap-1.5">
                    <LogIn className="w-3.5 h-3.5 transition-transform duration-300 group-hover/cta:translate-x-0.5" />
                    <span>Masuk</span>
                  </span>
                </Link>
              ) : isAdmin ? null : (
                <Link
                  href="/booking"
                  className="group/cta relative inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider text-neutral-950 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-full shadow-[0_0_20px_rgba(245,158,11,0.35)] hover:shadow-[0_0_25px_rgba(245,158,11,0.6)] overflow-hidden transition-all duration-300"
                >
                  <div
                    className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none"
                    style={ctaShineStyle}
                  />
                  <span className="relative z-10 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 transition-transform duration-300 group-hover/cta:rotate-45 group-hover/cta:scale-125" />
                    <span>Book Slot</span>
                  </span>
                </Link>
              )}
            </div>

            {isLoggedIn && <LogoutButton variant="icon" />}
          </div>
        </nav>
      </div>
    </header>
  );
}
