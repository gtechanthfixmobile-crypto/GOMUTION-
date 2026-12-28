// functions/FIREBASE_CONFIG.JS
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";

const FIREBASE_ENV_KEY = "FIREBASE_CONFIG";

function parseFirebaseEnvConfig(envSource) {
  const raw =
    (envSource && envSource[FIREBASE_ENV_KEY]) ||
    (typeof import.meta !== "undefined" && import.meta.env && import.meta.env[FIREBASE_ENV_KEY]) ||
    (typeof process !== "undefined" && process.env && process.env[FIREBASE_ENV_KEY]) ||
    null;

  if (!raw) {
    return Object.freeze({
      apiKey: "",
      authDomain: "",
      databaseURL: "",
      projectId: "",
      storageBucket: "",
      messagingSenderId: "",
      appId: ""
    });
  }

  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Object.freeze({
      apiKey: String(parsed.apiKey || ""),
      authDomain: String(parsed.authDomain || ""),
      databaseURL: String(parsed.databaseURL || ""),
      projectId: String(parsed.projectId || ""),
      storageBucket: String(parsed.storageBucket || ""),
      messagingSenderId: String(parsed.messagingSenderId || ""),
      appId: String(parsed.appId || "")
    });
  } catch {
    return Object.freeze({
      apiKey: "",
      authDomain: "",
      databaseURL: "",
      projectId: "",
      storageBucket: "",
      messagingSenderId: "",
      appId: ""
    });
  }
}

let cachedFirebaseApp = null;
let cachedFirebaseDb = null;

export function getFirebaseConfig(envSource) {
  return parseFirebaseEnvConfig(envSource);
}

export function getFirebaseApp(envSource) {
  if (cachedFirebaseApp) return cachedFirebaseApp;
  const cfg = parseFirebaseEnvConfig(envSource);
  if (!cfg.apiKey || !cfg.projectId) return null;

  cachedFirebaseApp = getApps().length ? getApp() : initializeApp(cfg);
  return cachedFirebaseApp;
}

export function getFirebaseRealtimeDb(envSource) {
  if (cachedFirebaseDb) return cachedFirebaseDb;
  const app = getFirebaseApp(envSource);
  if (!app) return null;
  cachedFirebaseDb = getDatabase(app);
  return cachedFirebaseDb;
}
