/**
 * functions/email-webhook-by-resend.js
 * Cloudflare Pages Function -> /email-webhook-by-resend
 *
 * Environment variables required (set in Cloudflare Pages -> Settings -> Environment Variables):
 *   RESEND_CONFIG = {"RESEND_API_KEY":"re_...","RESEND_WEBHOOK_SECRET":"whsec_..."}
 *   (Or set RESEND_API_KEY and RESEND_WEBHOOK_SECRET individually.)
 */

function parseResendConfig(env) {
  let apiKey = "";
  let webhookSecret = "";

  if (env && env.RESEND_CONFIG) {
    try {
      const parsed = typeof env.RESEND_CONFIG === "string"
        ? JSON.parse(env.RESEND_CONFIG)
        : env.RESEND_CONFIG;
      if (parsed && typeof parsed === "object") {
        apiKey = String(parsed.RESEND_API_KEY || parsed.apiKey || "").trim();
        webhookSecret = String(parsed.RESEND_WEBHOOK_SECRET || parsed.webhookSecret || "").trim();
      }
    } catch (_err) {
      // Never log raw env values
    }
  }

  if (!apiKey && env && env.RESEND_API_KEY) {
    apiKey = String(env.RESEND_API_KEY).trim();
  }
  if (!webhookSecret && env && env.RESEND_WEBHOOK_SECRET) {
    webhookSecret = String(env.RESEND_WEBHOOK_SECRET).trim();
  }

  return Object.freeze({ apiKey, webhookSecret });
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function timingSafeEqual(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

async function verifySvixSignature(rawBody, headers, secret) {
  if (!secret) return false;
  const svixId = headers.get("svix-id") || "";
  const svixTimestamp = headers.get("svix-timestamp") || "";
  const svixSignature = headers.get("svix-signature") || "";

  if (!svixId || !svixTimestamp || !svixSignature) return false;

  // Reject replayed requests older than 5 minutes
  const tsNum = Number(svixTimestamp);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
    return false;
  }

  const secretRaw = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  let keyBytes;
  try {
    keyBytes = base64ToBytes(secretRaw);
  } catch (_err) {
    return false;
  }

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signedPayload = `${svixId}.${svixTimestamp}.${rawBody}`;
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(signedPayload)
  );
  const expectedSig = bytesToBase64(new Uint8Array(sigBuf));

  // Header can contain multiple versioned signatures: "v1,abc... v1,def..."
  const candidates = svixSignature.split(" ").map((entry) => entry.trim());
  for (const item of candidates) {
    const [version, sig] = item.split(",");
    if (version === "v1" && timingSafeEqual(sig, expectedSig)) {
      return true;
    }
  }
  return false;
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const config = parseResendConfig(env);

  if (!config.webhookSecret) {
    return jsonResponse({ ok: false, error: "Webhook configuration missing." }, 500);
  }

  const rawBody = await request.text();
  const isValid = await verifySvixSignature(rawBody, request.headers, config.webhookSecret);

  if (!isValid) {
    return jsonResponse({ ok: false, error: "Invalid webhook signature." }, 401);
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch (_err) {
    return jsonResponse({ ok: false, error: "Malformed JSON payload." }, 400);
  }

  const eventType = String(event?.type || "unknown");
  const emailId = String(event?.data?.email_id || "");

  // Handle tracked Resend email lifecycle events
  switch (eventType) {
    case "email.sent":
    case "email.delivered":
    case "email.delivery_delayed":
    case "email.bounced":
    case "email.complained":
    case "email.failed":
      return jsonResponse({
        ok: true,
        received: true,
        type: eventType,
        emailId
      }, 200);
    default:
      return jsonResponse({
        ok: true,
        received: true,
        ignored: true,
        type: eventType
      }, 200);
  }
}

export async function onRequestGet() {
  return jsonResponse({
    ok: true,
    service: "GOMUTION Resend Webhook Endpoint",
    status: "active"
  }, 200);
}
