import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const hasSupabaseConfig = Boolean(
  url &&
  anonKey &&
  !url.includes("YOUR_PROJECT_ID") &&
  !anonKey.includes("YOUR_ANON_KEY")
);

// Browser sessions are stored by Supabase in local storage and refreshed automatically.
// This keeps a visitor signed in after closing and reopening the site on the same browser.
export const supabase = hasSupabaseConfig
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "nexora-studios-auth",
      },
    })
  : null;
