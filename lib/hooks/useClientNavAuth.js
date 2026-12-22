"use client";

import { useSyncExternalStore } from "react";
import { fetchClientNavAuth } from "@/lib/supabase/clientAuth";
import { AUTH_CHANGED_EVENT } from "@/lib/authEvents";

/**
 * Shared client-side auth store for the persistent desktop/mobile navbars.
 * - One initial fetch shared by every consumer (no duplicate auth + profile queries).
 * - One Supabase auth listener for the entire app.
 * - Only re-fetches on real auth changes, not on every route transition.
 */
let profile = null;
let loaded = false;
let inFlight = null;
let requestSeq = 0;
let initialized = false;
let authSubscription = null;

const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

function loadProfile() {
  const requestId = ++requestSeq;
  const promise = fetchClientNavAuth()
    .then((nextProfile) => {
      if (requestId !== requestSeq) return;
      profile = nextProfile;
      loaded = true;
      emit();
    })
    .catch(() => {
      if (requestId !== requestSeq) return;
      profile = null;
      loaded = true;
      emit();
    })
    .finally(() => {
      if (inFlight === promise) inFlight = null;
    });

  inFlight = promise;
  return promise;
}

function ensureProfile() {
  if (inFlight) return inFlight;
  if (loaded) return Promise.resolve(profile);
  return loadProfile();
}

function clearProfile() {
  requestSeq += 1;
  inFlight = null;
  profile = null;
  loaded = true;
  emit();
}

function handleExternalAuthChange() {
  loadProfile();
}

function initStore() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  window.addEventListener(AUTH_CHANGED_EVENT, handleExternalAuthChange);
  ensureProfile();

  import("@/lib/supabase/client")
    .then(({ createClient }) => {
      const supabase = createClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") {
          clearProfile();
        } else if (event === "SIGNED_IN" || event === "USER_UPDATED") {
          loadProfile();
        }
      });
      authSubscription = subscription;
    })
    .catch(() => {
      // Navbar gracefully stays in guest state if auth client fails to load.
    });
}

function subscribe(listener) {
  listeners.add(listener);
  initStore();

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && authSubscription) {
      authSubscription.unsubscribe();
      authSubscription = null;
      initialized = false;
      window.removeEventListener(AUTH_CHANGED_EVENT, handleExternalAuthChange);
    }
  };
}

function getSnapshot() {
  return profile;
}

function getServerSnapshot() {
  return null;
}

export function useClientNavAuth() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
