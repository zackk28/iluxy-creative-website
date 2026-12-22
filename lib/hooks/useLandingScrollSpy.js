"use client";

import { useState, useEffect, useRef, useCallback } from "react";

const SECTION_ORDER = ["beranda", "keunggulan", "paket"];

function hrefToSection(href) {
  if (href === "/") return "beranda";
  if (href === "/#keunggulan") return "keunggulan";
  if (href === "/#paket") return "paket";
  return null;
}

/**
 * Tracks active landing page section (scrollspy) and provides smooth
 * scroll animation when clicking section links (no animation library needed).
 */
export function useLandingScrollSpy(pathname) {
  const [activeSection, setActiveSection] = useState("beranda");
  const isProgrammaticScrollRef = useRef(false);
  const rafRef = useRef(null);
  const unlockTimerRef = useRef(null);

  const smoothScrollToSection = useCallback((sectionId) => {
    if (typeof window === "undefined") return;

    let targetY = 0;
    if (sectionId !== "beranda") {
      const el = document.getElementById(sectionId);
      if (!el) return;
      const offsetTop = el.getBoundingClientRect().top + (window.scrollY || document.documentElement.scrollTop);
      targetY = Math.max(0, offsetTop - 108);
    }

    // Lock scrollspy briefly so the active pill glides directly to target
    isProgrammaticScrollRef.current = true;
    setActiveSection(sectionId);

    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const startY = window.scrollY || document.documentElement.scrollTop;
    const duration = 780;
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // Approximation of cubic-bezier(0.22, 1, 0.36, 1)
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = startY + (targetY - startY) * eased;
      window.scrollTo({ top: current, behavior: "instant" });

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        isProgrammaticScrollRef.current = false;
      }
    };

    rafRef.current = requestAnimationFrame(step);

    unlockTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 850);
  }, []);

  useEffect(() => {
    if (pathname !== "/") return;

    let hashTimer = null;
    const hash = window.location.hash?.replace("#", "");
    if (hash && SECTION_ORDER.includes(hash)) {
      hashTimer = setTimeout(() => smoothScrollToSection(hash), 80);
    }

    const detectActiveSection = () => {
      if (isProgrammaticScrollRef.current) return;

      const scrollPos = window.scrollY || document.documentElement.scrollTop || 0;
      if (scrollPos < 80) {
        setActiveSection("beranda");
        return;
      }

      const docHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight
      );
      if (window.innerHeight + scrollPos >= docHeight - 60) {
        setActiveSection("paket");
        return;
      }

      // Top-down threshold check so sections never fall into dead zones
      const triggerY = Math.min(360, window.innerHeight * 0.42);
      let current = "beranda";

      for (const id of SECTION_ORDER) {
        if (id === "beranda") continue;
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= triggerY) {
          current = id;
        }
      }

      setActiveSection(current);
    };

    detectActiveSection();
    window.addEventListener("scroll", detectActiveSection, { passive: true });
    window.addEventListener("resize", detectActiveSection, { passive: true });

    return () => {
      if (hashTimer) clearTimeout(hashTimer);
      window.removeEventListener("scroll", detectActiveSection);
      window.removeEventListener("resize", detectActiveSection);
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [pathname, smoothScrollToSection]);

  const handleNavClick = useCallback(
    (e, href) => {
      const sectionId = hrefToSection(href);
      if (!sectionId || pathname !== "/") return;

      e.preventDefault();
      const nextUrl = sectionId === "beranda" ? "/" : `/#${sectionId}`;
      window.history.replaceState(null, "", nextUrl);
      smoothScrollToSection(sectionId);
    },
    [pathname, smoothScrollToSection]
  );

  const isLandingItemActive = useCallback(
    (href) => {
      if (pathname !== "/") return false;
      const sectionId = hrefToSection(href);
      return sectionId ? activeSection === sectionId : false;
    },
    [pathname, activeSection]
  );

  return { activeSection, handleNavClick, isLandingItemActive };
}
