/**
 * users-page-assets/authentication/schema-auth.js
 * Shared frozen schema, validation rules, and route constants for GOMUTION Auth.
 */
(function (global) {
  "use strict";

  const AUTH_SCHEMA = Object.freeze({
    version: "2.0.0",
    brandName: "GOMUTION",
    routes: Object.freeze({
      home: "../../index.html",
      signIn: "./siginIN.html",
      signUp: "./siginUP.html",
      normalFeed: "../stream/feed-stream.html",
      proFeed: "../stream/studio.html",
      terms: "../../terms.html",
      favicon: "../../167.png",
      firebaseConfigEndpoint: "/FIREBASE_CONFIG",
      configFallbackEndpoints: Object.freeze(["/config", "/api/config"])
    }),
    storageKeys: Object.freeze({
      session: "gomution_session",
      activeUser: "gomution_active_user",
      user: "gomution_user",
      timedAuth: "gomution_timed_auth",
      lastEmail: "gomution_last_auth_email_v2",
      savedPasscode: "gomution_saved_passcode",
      termsAccepted: "gomution_terms_accepted_v3",
      biometricMap: "gomution_biometric_email_map_v2",
      biometricLegacy: "gomution_device_biometric",
      syncEvent: "gomution_auth_sync_event"
    }),
    syncChannel: "gomution_platform_auth_sync",
    timings: Object.freeze({
      thirtyMinutesMs: 30 * 60 * 1000,
      resetTtlMs: 15 * 60 * 1000,
      bioTimeoutMs: 25 * 1000,
      bubbleSwapMs: 30 * 1000,
      shortCooldownMs: 60 * 1000,
      longCooldownMs: 15 * 60 * 1000
    }),
    fallbackRtdbUrl: "https://g-tech-anthoflock-security-web-default-rtdb.firebaseio.com",
    disposableDomains: Object.freeze([
      "mailinator.com", "tempmail.com", "10minutemail.com", "guerrillamail.com",
      "yopmail.com", "trashmail.com", "fakeinbox.com", "sharklasers.com", "getnada.com"
    ]),
    domainTypoSuggestions: Object.freeze({
      "gmial.com": "gmail.com",
      "gamil.com": "gmail.com",
      "gmai.com": "gmail.com",
      "yaho.com": "yahoo.com",
      "yahooo.com": "yahoo.com",
      "hotmal.com": "hotmail.com",
      "outlok.com": "outlook.com"
    })
  });

  function sanitizePlainText(raw, maxLen = 120) {
    return String(raw || "")
      .replace(/<[^>]*>/g, "")
      .replace(/[<>]/g, "")
      .trim()
      .slice(0, maxLen);
  }

  function validateHumanName(raw) {
    const name = sanitizePlainText(raw, 35);
    if (name.length < 2 || name.length > 35) return false;
    if (!/^[A-Za-z][A-Za-z\s'-]*[A-Za-z]$/.test(name)) return false;
    if (/(.)\1{2,}/i.test(name)) return false;
    if (!/[aeiouyAEIOUY]/.test(name)) return false;
    return true;
  }

  function validateRealEmail(raw) {
    const email = sanitizePlainText(raw, 120).toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
      return { ok: false, reason: "Enter a valid email address." };
    }
    const [local, domain] = email.split("@");
    if (local.length < 2 || domain.includes("..") || domain.startsWith("-") || domain.endsWith("-")) {
      return { ok: false, reason: "Check email formatting." };
    }
    if (AUTH_SCHEMA.domainTypoSuggestions[domain]) {
      return { ok: false, reason: `Did you mean ${local}@${AUTH_SCHEMA.domainTypoSuggestions[domain]}?` };
    }
    if (AUTH_SCHEMA.disposableDomains.includes(domain)) {
      return { ok: false, reason: "Use a personal email address." };
    }
    return { ok: true, email };
  }

  function checkPasscodeRules(pass) {
    const s = String(pass || "");
    return {
      len: s.length >= 8,
      upper: /[A-Z]/.test(s),
      num: /[0-9]/.test(s),
      sym: /[^A-Za-z0-9]/.test(s)
    };
  }

  function passesAllConditions(pass) {
    const r = checkPasscodeRules(pass);
    return r.len && r.upper && r.num && r.sym;
  }

  function safeKeyFromEmail(email) {
    return "usr_" + sanitizePlainText(email, 120).toLowerCase().replace(/[^a-z0-9]/g, "_");
  }

  function generateUniqueCreatorIdentity(firstNameRaw, lastNameRaw) {
    const cleanFirst = sanitizePlainText(firstNameRaw, 30).replace(/[^A-Za-z\s'-]/g, "").split(/\s+/)[0] || "Creator";
    const cleanLast = sanitizePlainText(lastNameRaw, 30).replace(/[^A-Za-z\s'-]/g, "").split(/\s+/)[0] || "Member";
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
    const invertedDisplay = `${cap(cleanLast)} ${cap(cleanFirst)}`;
    const slugBase = `${cleanLast.toLowerCase()}-${cleanFirst.toLowerCase()}`.replace(/[^a-z0-9-]/g, "");

    let suffixNum = 1000 + Math.floor(Math.random() * 9000);
    if (global.crypto && global.crypto.getRandomValues) {
      suffixNum = 1000 + (global.crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
    }

    return Object.freeze({
      invertedDisplay,
      uniqueHandle: `${slugBase}-${suffixNum}`,
      trackerId: `#GM-${suffixNum}`
    });
  }

  function isValidatedDeveloper(profile) {
    if (!profile || typeof profile !== "object") return false;
    const role = String(profile.role || "").toLowerCase();
    return Boolean(
      profile.developerVerified === true ||
      profile.isDeveloper === true ||
      role === "developer" ||
      role === "pro_developer" ||
      role === "admin"
    );
  }

  function buildUserRecord(opts) {
    const now = Date.now();
    return Object.freeze({
      id: opts.id,
      firstName: opts.firstName,
      lastName: opts.lastName,
      fullName: opts.fullName,
      handle: opts.uniqueHandle,
      uniqueHandle: opts.uniqueHandle,
      trackerId: opts.trackerId,
      email: opts.email,
      photoURL: opts.photoURL || "",
      authProvider: opts.authProvider || "email",
      passSalt: opts.passSalt || "",
      passHash: opts.passHash || "",
      role: "member",
      developerVerified: false,
      biometricCredentialId: opts.biometricCredentialId || "",
      biometricHash: opts.biometricHash || "",
      sessionToken: opts.sessionToken,
      createdAt: now,
      lastSeen: now
    });
  }

  global.GomutionAuthSchema = Object.freeze({
    schema: AUTH_SCHEMA,
    sanitizePlainText,
    validateHumanName,
    validateRealEmail,
    checkPasscodeRules,
    passesAllConditions,
    safeKeyFromEmail,
    generateUniqueCreatorIdentity,
    isValidatedDeveloper,
    buildUserRecord
  });
})(window);
