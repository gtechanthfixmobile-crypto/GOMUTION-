(function (global) {
  "use strict";

  const listeners = new Set();
  const state = {
    phase: "IDLE", // IDLE | LISTENING | PROCESSING | SPEAKING | HELD | ENDED
    volume: 0.8,
    muted: false,
    energy: 0.2,
    currentTrack: null
  };

  function emit() {
    const snapshot = Object.freeze({ ...state });
    listeners.forEach((fn) => {
      try { fn(snapshot); } catch (_e) {}
    });
  }

  const SteamPlayerEngine = {
    getState() {
      return { ...state };
    },
    subscribe(fn) {
      if (typeof fn !== "function") return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setPhase(phase) {
      state.phase = String(phase || "IDLE");
      emit();
    },
    setEnergy(energy) {
      const n = Number(energy);
      state.energy = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
      emit();
    },
    setVolume(vol) {
      const n = Number(vol);
      state.volume = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.8;
      emit();
    },
    setMuted(muted) {
      state.muted = Boolean(muted);
      emit();
    },
    setTrack(track) {
      state.currentTrack = track || null;
      emit();
    }
  };

  global.SteamPlayerEngine = SteamPlayerEngine;
})(window);
