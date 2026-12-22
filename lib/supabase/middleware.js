import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { getAuthenticatedUserWithRole } from "@/lib/supabase/roles";

export async function updateSession(request) {
  const pathname = request.nextUrl.pathname;

  // Routes that never redirect based on auth state: skip auth network/DB calls.
  // Session cookies are still refreshed on subsequent protected navigations.
  if (
    pathname === "/" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password"
  ) {
    return NextResponse.next();
  }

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

  const publicRoutes = new Set([
    "/",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
  ]);
  const isAdminRoute = pathname.startsWith("/admin");
  const isAuthPage = pathname === "/login" || pathname === "/register";

  // Authenticate user. Role lookup (extra DB query) is only needed for admin
  // gates and auth-page redirects; other routes only need a valid user.
  let user = null;
  let role = null;
  if (isAdminRoute || isAuthPage) {
    ({ user, role } = await getAuthenticatedUserWithRole(supabase));
  } else {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    user = authUser;
  }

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
  if (isAdminRoute) {
    if (role !== "ADMIN") {
      // Klien biasa dilarang mengakses panel admin studio
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
  }

  // 2. Auto-redirect jika sudah login dan mengunjungi halaman auth (/login atau /register)
  if (isAuthPage) {
    if (user) {
      const url = request.nextUrl.clone();
      url.pathname = role === "ADMIN" ? "/admin/dashboard" : "/dashboard";
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
