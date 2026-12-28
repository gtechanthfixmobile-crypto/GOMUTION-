// functions/SUPABASE_CONFIG.js
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm";

const SUPABASE_ENV_KEY = "SUPABASE_CONFIG";

function parseSupabaseEnvConfig(envSource) {
  const raw =
    (envSource && envSource[SUPABASE_ENV_KEY]) ||
    (typeof import.meta !== "undefined" && import.meta.env && import.meta.env[SUPABASE_ENV_KEY]) ||
    (typeof process !== "undefined" && process.env && process.env[SUPABASE_ENV_KEY]) ||
    null;

  if (!raw) {
    return Object.freeze({ url: "", anonKey: "", schema: "public" });
  }

  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Object.freeze({
      url: String(parsed.url || parsed.supabaseUrl || ""),
      anonKey: String(parsed.anonKey || parsed.key || parsed.publishableKey || ""),
      schema: String(parsed.schema || "public")
    });
  } catch {
    return Object.freeze({ url: "", anonKey: "", schema: "public" });
  }
}

let cachedSupabaseClient = null;

export function getSupabaseConfig(envSource) {
  return parseSupabaseEnvConfig(envSource);
}

export function getSupabaseClient(envSource) {
  if (cachedSupabaseClient) return cachedSupabaseClient;
  const cfg = parseSupabaseEnvConfig(envSource);
  if (!cfg.url || !cfg.anonKey) return null;

  cachedSupabaseClient = createClient(cfg.url, cfg.anonKey, {
    db: { schema: cfg.schema },
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  return cachedSupabaseClient;
}
