"use server";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { ensureClientProfile, getAuthenticatedUserWithRole } from "@/lib/supabase/roles";
import {
  getSafeImageExtension,
  isAllowedImageMimeType,
  sanitizeRedirectUrl,
  validateImageMagicBytes,
} from "@/lib/security/validation";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/**
 * Registrasi akun Klien baru ke Supabase Auth & Tabel Users
 */
export async function registerClient(formData) {
  const full_name = formData.get("full_name")?.trim();
  const email = formData.get("email")?.trim()?.toLowerCase();
  const phone_number = formData.get("phone_number")?.trim();
  const password = formData.get("password");
  const confirm_password = formData.get("confirm_password");

  // 1. Validasi Input Dasar
  if (!full_name || !email || !phone_number || !password) {
    return { error: "Semua field formulir wajib diisi." };
  }

  if (password.length < 6) {
    return { error: "Kata sandi minimal harus 6 karakter." };
  }

  if (password !== confirm_password) {
    return { error: "Konfirmasi kata sandi tidak cocok." };
  }

  const phoneRegex = /^(\+62|62|0)8[1-9][0-9]{6,10}$/;
  if (!phoneRegex.test(phone_number.replace(/\s|-/g, ""))) {
    return { error: "Nomor WhatsApp tidak valid (contoh: 081234567890)." };
  }

  const supabase = await createClient();

  // 2. Registrasi Akun di Supabase Auth
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name,
        phone_number,
        role: "CLIENT",
      },
    },
  });

  if (error) {
    if (error.message.includes("already registered") || error.message.includes("User already registered")) {
      return { error: "Email ini sudah terdaftar. Silakan login." };
    }
    if (
      error.message.toLowerCase().includes("signups not allowed") ||
      error.code === "signup_disabled"
    ) {
      return {
        error: "Pendaftaran akun baru dinonaktifkan di Supabase. Aktifkan 'Allow new users to sign up' di Dashboard Supabase (Authentication -> Sign In / Providers -> User Signups).",
      };
    }
    return { error: error.message };
  }

  // 3. Sinkronisasi ke Tabel Relasional (public.users & public.customers) saat sesi aktif
  if (data?.user && data?.session) {
    const { error: syncErr, stage: syncStage } = await ensureClientProfile(supabase, data.user, {
      fullName: full_name,
      phoneNumber: phone_number,
    });
    if (syncErr) {
      console.warn("Sinkronisasi database publik saat registrasi gagal:", { syncStage, syncErr });
    }
  }

  // Jika membutuhkan konfirmasi email
  if (data?.user && !data?.session) {
    return {
      success: true,
      needsEmailConfirmation: true,
      message: "Pendaftaran berhasil! Silakan periksa inbox email Anda untuk verifikasi akun.",
    };
  }

  revalidatePath("/", "layout");
  return {
    success: true,
    needsEmailConfirmation: false,
    message: "Pendaftaran berhasil! Akun Anda telah aktif.",
  };
}

/**
 * Login Multi-Role (Klien atau Admin Studio)
 */
export async function loginUser(formData) {
  const email = formData.get("email")?.trim()?.toLowerCase();
  const password = formData.get("password");
  const redirectTo = formData.get("redirectTo") || "";

  if (!email || !password) {
    return { error: "Email dan kata sandi wajib diisi." };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (error.message.includes("Email logins are disabled") || error.status === 422) {
      return {
        error: "Supabase Auth Error: Email logins are disabled. Harap aktifkan Email Provider di Dashboard Supabase (Authentication -> Providers -> Email -> Enable).",
      };
    }
    return { error: "Email atau kata sandi tidak valid. Silakan coba lagi." };
  }

  // Identifikasi peran dari tabel public.users (otoritatif, tidak dapat dimanipulasi klien)
  const { data: dbUser } = await supabase
    .from("users")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!dbUser && data.user) {
    const { error: syncErr, stage: syncStage } = await ensureClientProfile(supabase, data.user);
    if (syncErr) {
      console.warn("Sinkronisasi profil saat login gagal:", { syncStage, syncErr });
    }
  }

  const role = dbUser?.role || "CLIENT";

  revalidatePath("/", "layout");

  const defaultDest = role === "ADMIN" ? "/admin/dashboard" : "/dashboard";
  const destination = sanitizeRedirectUrl(redirectTo, defaultDest);

  return {
    success: true,
    role,
    redirectTo: destination,
  };
}

async function clearAuthAndGalleryCookies() {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.startsWith("iluxy_gal_access_")) {
      cookieStore.delete(cookie.name);
    }
  }

  revalidatePath("/", "layout");
}

/**
 * Logout User & Hapus Session Token (Form Action)
 */
export async function logoutUser() {
  await clearAuthAndGalleryCookies();
  redirect("/login");
}

/**
 * Logout User untuk Client Component (mengembalikan hasil tanpa throw NEXT_REDIRECT)
 */
export async function signOutClientSession() {
  await clearAuthAndGalleryCookies();
  return { success: true };
}

/**
 * Update Profil Pelanggan (Nama, WhatsApp, Alamat, Kota, Instagram)
 */
export async function updateClientProfile(formData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sesi Anda tidak valid. Silakan login kembali." };
  }

  const full_name = formData.get("full_name")?.trim();
  const phone_number = formData.get("phone_number")?.trim();
  const city = formData.get("city")?.trim() || "Padang";
  const address = formData.get("address")?.trim() || "";
  const instagram_handle = formData.get("instagram_handle")?.trim() || "";

  if (!full_name || full_name.length < 2) {
    return { error: "Nama lengkap minimal 2 karakter." };
  }

  const phoneRegex = /^(\+62|62|0)8[1-9][0-9]{6,10}$/;
  if (!phone_number || !phoneRegex.test(phone_number.replace(/\s|-/g, ""))) {
    return { error: "Nomor WhatsApp tidak valid (contoh: 081234567890)." };
  }

  const now = new Date().toISOString();

  const { error: userErr } = await supabase
    .from("users")
    .update({
      full_name,
      phone_number,
      updated_at: now,
    })
    .eq("id", user.id);

  if (userErr) {
    console.error("Gagal update public.users:", userErr);
    return { error: "Gagal menyimpan perubahan data akun." };
  }

  const { error: custErr } = await supabase
    .from("customers")
    .update({
      city,
      address: address || null,
      instagram_handle: instagram_handle || null,
      updated_at: now,
    })
    .eq("user_id", user.id);

  if (custErr) {
    console.error("Gagal update public.customers:", custErr);
    return { error: "Gagal menyimpan detail profil pelanggan." };
  }

  await supabase.auth.updateUser({
    data: { full_name, phone_number },
  });

  revalidatePath("/", "layout");
  revalidatePath("/dashboard");

  return {
    success: true,
    message: "Profil pelanggan berhasil diperbarui!",
  };
}

/**
 * Update Foto Profil Pelanggan (Avatar) di Tabel Customers & Users
 */
export async function updateProfileAvatar(formData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sesi Anda tidak valid. Silakan login kembali." };
  }

  const avatarFile = formData.get("avatarFile");
  if (!avatarFile || !(avatarFile instanceof Blob) || avatarFile.size === 0) {
    return { error: "Silakan pilih berkas foto profil yang ingin diunggah." };
  }

  if (avatarFile.size > 3 * 1024 * 1024) {
    return { error: "Ukuran foto profil melebihi batas maksimal 3 MB." };
  }

  if (!isAllowedImageMimeType(avatarFile.type)) {
    return { error: "Format gambar harus berupa JPG, PNG, atau WebP." };
  }

  try {
    const arrayBuffer = await avatarFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!validateImageMagicBytes(buffer)) {
      return { error: "Keamanan: Berkas yang diunggah bukan file gambar biner yang valid (JPG/PNG/WebP)." };
    }

    const ext = getSafeImageExtension(avatarFile.type, "jpg");
    const fileName = `${user.id}-${Date.now()}.${ext}`;
    const filePath = `avatars/${fileName}`;

    const { error: uploadErr } = await supabase.storage
      .from("avatars")
      .upload(filePath, buffer, {
        contentType: avatarFile.type,
        upsert: true,
      });

    let publicUrl = "";
    if (uploadErr) {
      console.warn("Storage upload fallback ke data URI:", uploadErr);
      const base64 = buffer.toString("base64");
      publicUrl = `data:${avatarFile.type};base64,${base64}`;
    } else {
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      publicUrl = urlData?.publicUrl || filePath;
    }

    // Update tabel customers
    await supabase
      .from("customers")
      .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
      .eq("user_id", user.id);

    // Update tabel users
    await supabase
      .from("users")
      .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
      .eq("id", user.id);

    // Update user metadata di Supabase Auth
    await supabase.auth.updateUser({
      data: { avatar_url: publicUrl },
    });

    revalidatePath("/", "layout");
    revalidatePath("/dashboard");

    return {
      success: true,
      avatarUrl: publicUrl,
      message: "Foto profil berhasil diperbarui!",
    };
  } catch (err) {
    console.error("Gagal update foto profil:", err);
    return { error: "Terjadi gangguan sistem saat memperbarui foto profil." };
  }
}
