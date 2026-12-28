// functions/Schema.js
import { getSupabaseClient, getSupabaseConfig } from "./SUPABASE_CONFIG.js";
import { getFirebaseRealtimeDb, getFirebaseConfig } from "./FIREBASE_CONFIG.JS";
import { ref, get, set, child } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

export const GOMUTION_SCHEMA = Object.freeze({
  tables: Object.freeze({
    users: "users",
    streams: "streams",
    spotlights: "spotlights",
    pageControls: "page_controls"
  }),
  rtdbPaths: Object.freeze({
    users: "users",
    streams: "gomution/streams",
    spotlights: "gomution/config/introSpotlights",
    pageControls: "gomution/pageControls"
  })
});

export function createDataLayer(envSource) {
  const supabase = getSupabaseClient(envSource);
  const supabaseMeta = getSupabaseConfig(envSource);
  const rtdb = getFirebaseRealtimeDb(envSource);
  const firebaseMeta = getFirebaseConfig(envSource);

  return Object.freeze({
    hasSupabase: Boolean(supabase),
    hasFirebaseRtdb: Boolean(rtdb),
    supabaseSchema: supabaseMeta.schema,
    firebaseProjectConfigured: Boolean(firebaseMeta.projectId),

    async fetchStreams(limit = 12) {
      if (supabase) {
        const { data, error } = await supabase
          .from(GOMUTION_SCHEMA.tables.streams)
          .select("id,title,creator,description,thumbnail_url,created_at")
          .order("created_at", { ascending: false })
          .limit(limit);
        if (!error && Array.isArray(data)) return data;
      }

      if (rtdb) {
        const snap = await get(child(ref(rtdb), GOMUTION_SCHEMA.rtdbPaths.streams));
        if (snap.exists()) {
          const val = snap.val();
          return Array.isArray(val) ? val.slice(0, limit) : Object.values(val).slice(0, limit);
        }
      }

      return [];
    },

    async savePageControl(key, payload) {
      if (!key) return false;
      if (rtdb) {
        await set(ref(rtdb, `${GOMUTION_SCHEMA.rtdbPaths.pageControls}/${key}`), payload);
        return true;
      }
      if (supabase) {
        const { error } = await supabase
          .from(GOMUTION_SCHEMA.tables.pageControls)
          .upsert({ key, payload });
        return !error;
      }
      return false;
    }
  });
}
