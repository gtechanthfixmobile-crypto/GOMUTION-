(function (global) {
  "use strict";

  const Schema = global.GomutionUserSchema;
  const Core = global.GomutionCore;
  const FALLBACK_RTDB_URL = "https://g-tech-anthoflock-security-web-default-rtdb.firebaseio.com";
  const channel =
    typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel((Schema && Schema.STORAGE_KEYS.syncChannel) || "gomution_dev_sync_v1")
      : null;

  function readSession() {
    if (Core && typeof Core.getDeviceSession === "function") {
      try {
        const s = Core.getDeviceSession();
        if (s && typeof s === "object") return s;
      } catch (_e) {}
    }
    try {
      const raw =
        global.localStorage?.getItem("gomution_session") ||
        global.sessionStorage?.getItem("gomution_session");
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  function getUserStorageKey(session) {
    const s = session || readSession();
    const key = String(s?.userKey || s?.id || s?.uniqueHandle || s?.handle || "").trim();
    return key ? key.replace(/[^a-zA-Z0-9_-]/g, "_") : "";
  }

  async function rtdbRequest(path, method, payload) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
    const clean = String(path || "").replace(/^\/+/, "").replace(/\.json$/i, "");
    if (!clean) return null;

    if (Core && typeof Core.rtdb === "function") {
      try {
        const res = await Core.rtdb(clean, method || "GET", payload);
        if (res !== undefined && res !== null) return res;
      } catch (_e) {}
    }

    try {
      const base = (Core && Core.rtdbUrl ? String(Core.rtdbUrl) : FALLBACK_RTDB_URL).replace(/\/+$/, "");
      const verb = method || "GET";
      const opts = { method: verb, cache: "no-store" };
      if (payload !== undefined && verb !== "GET") {
        opts.headers = { "Content-Type": "application/json" };
        opts.body = JSON.stringify(payload);
      }
      const resp = await fetch(`${base}/${clean}.json`, opts);
      if (!resp.ok) return null;
      return await resp.json();
    } catch (_e) {
      return null;
    }
  }

  function applyTheme(theme) {
    const next = theme === "midnight" ? "midnight" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      global.localStorage?.setItem("gomution_idx_theme", next);
    } catch (_e) {}
    return next;
  }

  function loadLocalSettings() {
    const fallback = Schema ? Schema.createDefaultSettings() : { theme: "dark", publicProfile: true };
    try {
      const raw = global.localStorage?.getItem("gomution_user_settings_v1");
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Schema ? Schema.createDefaultSettings(parsed) : Object.assign({}, fallback, parsed);
    } catch (_e) {
      return fallback;
    }
  }

  async function saveSettings(partial) {
    const current = loadLocalSettings();
    const merged = Schema
      ? Schema.createDefaultSettings(Object.assign({}, current, partial, { updatedAt: Date.now() }))
      : Object.assign({}, current, partial, { updatedAt: Date.now() });

    applyTheme(merged.theme);

    try {
      global.localStorage?.setItem("gomution_user_settings_v1", JSON.stringify(merged));
    } catch (_e) {}

    const userKey = getUserStorageKey();
    if (userKey) {
      await rtdbRequest(`users/${userKey}/settings`, "PUT", merged);
    }

    if (channel) {
      try {
        channel.postMessage({ type: "USER_SETTINGS_UPDATED", settings: merged });
      } catch (_e) {}
    }

    return merged;
  }

  async function hydrateSettings() {
    const local = loadLocalSettings();
    applyTheme(local.theme);

    const userKey = getUserStorageKey();
    if (!userKey) return local;

    const remote = await rtdbRequest(`users/${userKey}/settings`, "GET");
    if (remote && typeof remote === "object") {
      const merged = Schema
        ? Schema.createDefaultSettings(Object.assign({}, local, remote))
        : Object.assign({}, local, remote);
      applyTheme(merged.theme);
      try {
        global.localStorage?.setItem("gomution_user_settings_v1", JSON.stringify(merged));
      } catch (_e) {}
      return merged;
    }
    return local;
  }

  global.GomutionUserSettings = Object.freeze({
    readSession,
    getUserStorageKey,
    rtdbRequest,
    applyTheme,
    loadLocalSettings,
    saveSettings,
    hydrateSettings
  });
})(window);
