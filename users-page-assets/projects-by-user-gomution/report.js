(function (global) {
  "use strict";

  const STORAGE_KEY = "gomution_report_events_v1";

  function readEvents() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (_e) {
      return [];
    }
  }

  function writeEvents(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-200)));
    } catch (_e) {}
  }

  const GomutionReport = {
    recordEvent(type, meta) {
      const events = readEvents();
      events.push({
        type: String(type || "event"),
        meta: meta && typeof meta === "object" ? meta : {},
        at: Date.now()
      });
      writeEvents(events);
    },
    getSummary() {
      const events = readEvents();
      return {
        total: events.length,
        lastAt: events.length ? events[events.length - 1].at : null,
        events
      };
    },
    clear() {
      writeEvents([]);
    }
  };

  global.GomutionReport = GomutionReport;
})(window);
