"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useMotionValue, useMotionTemplate, useScroll, useSpring } from "framer-motion";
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

export default function DesktopNavbar() {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const { handleNavClick, isLandingItemActive } = useLandingScrollSpy(pathname);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 30,
    restDelta: 0.001,
  });

  // Re-sync auth state on mount, auth changes, AND route transitions (fixes stale state after server logout/login)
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

  // Dynamic mouse coordinates for ambient spotlight effect
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  function handleMouseMove({ currentTarget, clientX, clientY }) {
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  }

  const spotlightBg = useMotionTemplate`radial-gradient(160px circle at ${mouseX}px ${mouseY}px, rgba(245, 158, 11, 0.15), transparent 80%)`;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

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
        <motion.nav
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 350, damping: 25 }}
          layout
          onMouseMove={handleMouseMove}
          className={`group/nav pointer-events-auto relative flex items-center gap-2 px-3 py-2 rounded-full border shadow-2xl backdrop-blur-2xl transition-all duration-300 ${
            isScrolled
              ? "bg-neutral-950/90 border-amber-500/25 shadow-[0_15px_35px_rgba(0,0,0,0.8),0_0_20px_rgba(245,158,11,0.12)]"
              : "bg-neutral-900/85 border-white/10 hover:border-amber-500/20 shadow-[0_15px_35px_rgba(0,0,0,0.7)]"
          }`}
        >
          {/* 1. Dynamic Cursor Spotlight Glow & Scroll Progress */}
          <div className="pointer-events-none absolute inset-0 rounded-full overflow-hidden">
            <motion.div
              className="absolute -inset-px rounded-full opacity-0 group-hover/nav:opacity-100 transition-opacity duration-300"
              style={{ background: spotlightBg }}
            />
            {isScrolled && (
              <motion.div
                className="absolute bottom-0 left-4 right-4 h-[2px] origin-left rounded-full bg-gradient-to-r from-amber-500/80 via-amber-300 to-amber-500/80"
                style={{ scaleX }}
              />
            )}
          </div>

          {/* 2. Logo / Foto Profil Pengguna with Interactive Hover */}
          <Link
            href={profileHref}
            title={userProfile ? `Profil: ${userProfile.fullName} (${userProfile.role})` : "Studio Iluxy Creative"}
            className="group/logo relative z-10 flex items-center gap-2 px-3 py-1.5 rounded-full hover:bg-white/5 transition-colors"
          >
            <motion.div
              whileHover={{ scale: 1.1, rotate: userProfile?.avatarUrl ? 0 : 6 }}
              whileTap={{ scale: 0.94 }}
              transition={{ type: "spring", stiffness: 400, damping: 15 }}
              className="relative w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 via-amber-400 to-amber-200 flex items-center justify-center text-neutral-950 font-black text-xs shadow-md shadow-amber-500/30 group-hover/logo:shadow-amber-500/60 transition-shadow overflow-hidden border border-amber-300/40"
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
            </motion.div>

            <span className="font-bold tracking-wider text-sm bg-gradient-to-r from-white via-neutral-200 to-neutral-400 bg-clip-text text-transparent group-hover/logo:from-amber-200 group-hover/logo:via-white group-hover/logo:to-amber-300 transition-all duration-300">
              ILUXY
            </span>

            {isLoggedIn && (
              isAdmin ? (
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-neutral-950 shadow-md">
                  ADMIN
                </span>
              ) : (
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
                  PELANGGAN
                </span>
              )
            )}
          </Link>

          {/* Divider */}
          <div className="relative z-10 h-5 w-px bg-white/10 mx-0.5" />

          {/* 3. Nav Links with Magnetic Sliding Hover Pill */}
          <div
            className="relative z-10 flex items-center gap-0.5"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            {currentNavItems.map((item, idx) => {
              const isActive = isItemActive(item);
              const isHovered = hoveredIndex === idx;
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    if (!isLoggedIn) handleNavClick(e, item.href);
                  }}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  className={`group/item relative px-3.5 py-2 text-xs uppercase tracking-wider font-semibold rounded-full transition-colors duration-200 ${
                    isActive
                      ? "text-amber-400"
                      : isHovered
                      ? "text-white"
                      : "text-neutral-400 hover:text-neutral-200"
                  }`}
                >
                  {/* Sliding Hover Indicator Pill */}
                  {isHovered && (
                    <motion.div
                      layoutId="navbar-hover-pill"
                      className="absolute inset-0 rounded-full bg-white/10 border border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.15)] backdrop-blur-sm"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 30,
                      }}
                    />
                  )}

                  {/* Active Page Pill */}
                  {isActive && !isHovered && (
                    <motion.div
                      layoutId="navbar-active-pill"
                      className="absolute inset-0 rounded-full bg-amber-500/10 border border-amber-500/25 backdrop-blur-sm"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                    />
                  )}

                  {/* Item Content with micro-animated Icon */}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <motion.span
                      animate={{
                        y: isHovered ? -2 : 0,
                        scale: isHovered ? 1.15 : 1,
                        rotate: isHovered ? 6 : 0,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 20,
                      }}
                      className="inline-flex items-center"
                    >
                      <Icon
                        className={`w-3.5 h-3.5 transition-colors duration-200 ${
                          isActive
                            ? "text-amber-400"
                            : isHovered
                            ? "text-amber-300"
                            : "text-neutral-400 group-hover/item:text-neutral-200"
                        }`}
                      />
                    </motion.span>
                    <span className="transition-transform duration-200 group-hover/item:translate-x-0.5">
                      {item.label}
                    </span>
                  </span>

                  {/* Glowing Active Dot Indicator */}
                  {isActive && (
                    <motion.span
                      layoutId="navbar-active-dot"
                      className="absolute bottom-[3px] left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-amber-400 shadow-[0_0_8px_#f59e0b]"
                      transition={{
                        type: "spring",
                        stiffness: 350,
                        damping: 25,
                      }}
                    />
                  )}
                </Link>
              );
            })}
          </div>

          {/* 4. Quick Action Button & Logout (Guest: "Masuk" | Admin: "Web Publik" + Logout | Klien: "Book Slot" + Logout) */}
          <div className="relative z-10 pl-1 flex items-center gap-1.5">
            <motion.div
              whileHover={{ scale: 1.05, y: -1 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: "spring", stiffness: 450, damping: 20 }}
            >
              {!isLoggedIn ? (
                <Link
                  href="/login"
                  className="group/cta relative inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider text-neutral-950 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-full shadow-[0_0_20px_rgba(245,158,11,0.35)] hover:shadow-[0_0_25px_rgba(245,158,11,0.6)] overflow-hidden transition-all duration-300"
                >
                  <motion.div
                    className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12 pointer-events-none"
                    initial={{ x: "-180%" }}
                    animate={{ x: "280%" }}
                    transition={{
                      type: "tween",
                      repeat: Infinity,
                      duration: 2.8,
                      ease: "easeInOut",
                      repeatDelay: 1.2,
                    }}
                  />
                  <span className="relative z-10 flex items-center gap-1.5">
                    <LogIn className="w-3.5 h-3.5 transition-transform duration-300 group-hover/cta:translate-x-0.5" />
                    <span>Masuk</span>
                  </span>
                </Link>
              ) : isAdmin ? (
                <Link
                  href="/katalog"
                  title="Lihat Tampilan Katalog Publik Klien"
                  className="group/cta relative inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-amber-300 hover:text-white bg-neutral-800/80 hover:bg-neutral-800 border border-amber-500/30 hover:border-amber-400/60 rounded-full transition-all duration-300 shadow-md shadow-amber-500/5"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-amber-400 group-hover/cta:scale-110 transition-transform" />
                  <span>Web Publik</span>
                </Link>
              ) : (
                <Link
                  href="/booking"
                  className="group/cta relative inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider text-neutral-950 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-full shadow-[0_0_20px_rgba(245,158,11,0.35)] hover:shadow-[0_0_25px_rgba(245,158,11,0.6)] overflow-hidden transition-all duration-300"
                >
                  <motion.div
                    className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12 pointer-events-none"
                    initial={{ x: "-180%" }}
                    animate={{ x: "280%" }}
                    transition={{
                      type: "tween",
                      repeat: Infinity,
                      duration: 2.8,
                      ease: "easeInOut",
                      repeatDelay: 1.2,
                    }}
                  />
                  <span className="relative z-10 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 transition-transform duration-300 group-hover/cta:rotate-45 group-hover/cta:scale-125" />
                    <span>Book Slot</span>
                  </span>
                </Link>
              )}
            </motion.div>

            {isLoggedIn && (
              <LogoutButton
                variant="icon"
                onLoggedOut={() => setUserProfile(null)}
              />
            )}
          </div>
        </motion.nav>
      </div>
    </header>
  );
}
