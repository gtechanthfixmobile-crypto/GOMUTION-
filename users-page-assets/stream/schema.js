// users-page-assets/stream/schema.js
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
  }),
  routes: Object.freeze({
    feed: "./feed-stream.html",
    studio: "./studio.html",
    schema: "./schema.js",
    apiStreams: "/api/streams",
    apiControls: "/api/controls"
  })
});

export function normalizeStreamItem(raw = {}) {
  const id = String(raw.id || `stream-${Date.now()}`);
  const isPhoto = raw.type === "photo" || raw.tab === "photo";
  return {
    id,
    type: isPhoto ? "photo" : "video",
    tab: isPhoto ? "photo" : (raw.tab === "following" ? "following" : "explore"),
    author: String(raw.author || "GOMUTION").trim() || "GOMUTION",
    title: String(raw.title || "Untitled Stream").trim(),
    body: String(raw.body || "").trim(),
    media: String(raw.media || "").trim(),
    poster: String(raw.poster || "").trim(),
    views: Number(raw.views || 0),
    likes: Number(raw.likes || 0),
    comments: Array.isArray(raw.comments) ? raw.comments : [],
    createdAt: Number(raw.createdAt || Date.now())
  };
}

export function createClientStreamSchema(storageKey = "gomution_stream_catalog_v1") {
  function readLocal() {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeStreamItem) : [];
    } catch {
      return [];
    }
  }

  function writeLocal(items) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items.map(normalizeStreamItem)));
      return true;
    } catch {
      return false;
    }
  }

  return Object.freeze({
    schema: GOMUTION_SCHEMA,
    listLocal: readLocal,
    saveLocal: writeLocal,
    addLocal(item) {
      const normalized = normalizeStreamItem(item);
      const current = readLocal().filter((x) => x.id !== normalized.id);
      const next = [normalized, ...current];
      writeLocal(next);
      return normalized;
    },
    async publishStream(item, options = {}) {
      const normalized = this.addLocal(item);
      const endpoint = options.endpoint || GOMUTION_SCHEMA.routes.apiStreams;
      if (typeof fetch !== "function" || options.localOnly) {
        return { ok: true, mode: "local", item: normalized };
      }
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(normalized)
        });
        if (!res.ok) return { ok: true, mode: "queued-local", item: normalized };
        const data = await res.json().catch(() => ({}));
        return { ok: true, mode: "remote", item: normalizeStreamItem(data.item || normalized) };
      } catch {
        return { ok: true, mode: "queued-local", item: normalized };
      }
    }
  });
}
