import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { getAuthenticatedUserWithRole } from "@/lib/supabase/roles";

export async function updateSession(request) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Authenticate user securely against public.users table (not writable user_metadata)
  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  const pathname = request.nextUrl.pathname;
  const publicRoutes = new Set([
    "/",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ]);

  // 0. Mode Wajib Login: Tamu (belum login) hanya boleh mengakses Landing Page (/) & Auth (/login, /register)
  if (!user && !publicRoutes.has(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan untuk mengakses endpoint ini." },
        { status: 401 }
      );
    }

    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  // 1. Proteksi Akses Studio Admin (/admin/*)
  if (pathname.startsWith("/admin")) {
    if (role !== "ADMIN") {
      // Klien biasa dilarang mengakses panel admin studio
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
  }

  // 2. Auto-redirect jika sudah login dan mengunjungi halaman auth (/login atau /register)
  if (pathname === "/login" || pathname === "/register") {
    if (user) {
      const url = request.nextUrl.clone();
      url.pathname = role === "ADMIN" ? "/admin/dashboard" : "/dashboard";
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
