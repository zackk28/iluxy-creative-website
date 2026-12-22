"use server";

import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserWithRole } from "@/lib/supabase/roles";
import {
  fetchAdminAnalyticsSummary,
  fetchAdminCustomersDirectory,
} from "@/lib/queries/admin";

/**
 * 1. Ambil Ringkasan Analitik Omzet & Performa Studio (PBI-19 / FR-17)
 */
export async function getAdminAnalyticsSummary() {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return null;
  }

  return fetchAdminAnalyticsSummary(supabase);
}

/**
 * 2. Ambil Direktori Pelanggan Lengkap (PBI-19 / FR-03 & FR-13)
 */
export async function getAdminCustomersDirectory() {
  const supabase = await createClient();

  const { user, role } = await getAuthenticatedUserWithRole(supabase);

  if (!user || role !== "ADMIN") {
    return [];
  }

  return fetchAdminCustomersDirectory(supabase);
}
