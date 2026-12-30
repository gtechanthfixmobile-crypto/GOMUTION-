function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])
  );
}

function resolveResendEnv(env) {
  const e = env || {};
  if (e.RESEND_CONFIG) {
    return { raw: e.RESEND_CONFIG, matchedKey: "RESEND_CONFIG", hasSpaceWarning: false };
  }
  const spaceKey = Object.keys(e).find((k) => k.replace(/\s+/g, "").toUpperCase() === "RESEND_CONFIG");
  if (spaceKey && e[spaceKey]) {
    return { raw: e[spaceKey], matchedKey: spaceKey, hasSpaceWarning: true };
  }
  return { raw: "", matchedKey: null, hasSpaceWarning: false };
}

function parseResendConfig(rawConfig) {
  if (!rawConfig) {
    return { apiKey: "", defaultFrom: "GOMUTION <onboarding@resend.dev>", format: "missing" };
  }

  const trimmed = String(rawConfig).trim();
  if (trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    const apiKey = String(
      parsed.apiKey || parsed.api_key || parsed.RESEND_API_KEY || parsed.key || ""
    ).trim();
    const defaultFrom = String(
      parsed.from || parsed.defaultFrom || "GOMUTION <onboarding@resend.dev>"
    ).trim();
    return { apiKey, defaultFrom, format: "json" };
  }

  return {
    apiKey: trimmed,
    defaultFrom: "GOMUTION <onboarding@resend.dev>",
    format: "string"
  };
}

function applyTemplateVars(template, vars) {
  if (!vars || typeof vars !== "object") return template;
  return String(template).replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, key) => {
    const parts = key.split(".");
    let cur = vars;
    for (const p of parts) {
      if (cur && Object.prototype.hasOwnProperty.call(cur, p)) {
        cur = cur[p];
      } else {
        return "";
      }
    }
    return cur == null ? "" : escapeHtml(String(cur));
  });
}

function buildEmailHtml({ subject, message, from, logoUrl, siteUrl, customHtml, templateData }) {
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message).replace(/\n/g, "<br />");
  const safeFrom = escapeHtml(from);
  const safeLogo = escapeHtml(logoUrl);
  const safeSite = escapeHtml(siteUrl);

  const mergedVars = {
    subject,
    message,
    from,
    logoUrl,
    siteUrl,
    ...(templateData && typeof templateData === "object" ? templateData : {})
  };

  if (typeof customHtml === "string" && customHtml.trim()) {
    return applyTemplateVars(customHtml.trim(), mergedVars);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:0;background:#070b14;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#f8fafc;">
  <div style="padding:28px 16px;">
    <div style="max-width:560px;margin:0 auto;background:#0f172a;border:1px solid rgba(148,163,184,0.22);border-radius:18px;overflow:hidden;">
      <div style="padding:18px 20px;background:linear-gradient(135deg,#0b1324,#10233f);border-bottom:1px solid rgba(148,163,184,0.16);display:flex;align-items:center;gap:12px;">
        <img src="${safeLogo}" alt="GOMUTION" width="44" height="44" style="width:44px;height:44px;border-radius:12px;object-fit:cover;border:1px solid rgba(34,211,238,0.5);display:block;" />
        <div>
          <div style="font-size:15px;font-weight:800;letter-spacing:0.04em;color:#22d3ee;">GOMUTION</div>
          <div style="font-size:12px;color:#94a3b8;">${safeFrom}</div>
        </div>
      </div>
      <div style="padding:22px 20px;">
        <h1 style="margin:0 0 10px;font-size:18px;color:#f8fafc;">${safeSubject}</h1>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#cbd5e1;">${safeMessage}</p>
        <a href="${safeSite}" style="display:inline-block;padding:10px 16px;border-radius:10px;background:#0284c7;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;">Open GOMUTION</a>
      </div>
      <div style="padding:12px 20px;background:#090f1d;font-size:11px;color:#64748b;border-top:1px solid rgba(148,163,184,0.12);">
        Sent via Cloudflare Pages &amp; Resend (RESEND_CONFIG)
      </div>
    </div>
  </div>
</body>
</html>`.trim();
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

export async function onRequestGet(context) {
  const env = context.env || {};
  const { raw, matchedKey, hasSpaceWarning } = resolveResendEnv(env);
  const detectedKeys = Object.keys(env).filter((k) => /resend|mail|email/i.test(k));

  return jsonResponse(
    {
      ok: Boolean(raw),
      envVar: "RESEND_CONFIG",
      matchedKey,
      hasSpaceWarning,
      warning: hasSpaceWarning
        ? `Found "${matchedKey}" with a space. Rename it to RESEND_CONFIG in Cloudflare Pages.`
        : null,
      configured: Boolean(raw),
      format: raw ? (String(raw).trim().startsWith("{") ? "json" : "string") : "missing",
      detectedRelatedEnvKeys: detectedKeys
    },
    raw ? 200 : 500
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const { raw: rawConfig, matchedKey, hasSpaceWarning } = resolveResendEnv(env);
    if (!rawConfig) {
      return jsonResponse(
        {
          ok: false,
          error: "Missing environment variable: RESEND_CONFIG is not set in Cloudflare Pages.",
          detectedRelatedEnvKeys: Object.keys(env || {}).filter((k) => /resend|mail|email/i.test(k))
        },
        500
      );
    }

    const { apiKey, defaultFrom, format } = parseResendConfig(rawConfig);
    if (!apiKey) {
      return jsonResponse(
        {
          ok: false,
          matchedKey,
          format,
          error: `${matchedKey} was found, but no API key value could be read.`
        },
        500
      );
    }

    const body = await request.json().catch(() => ({}));
    const to = String(body.to || "").trim();
    const subject = String(body.subject || "GOMUTION Resend Test").trim();
    const message = String(body.message || "Hello from Cloudflare Pages + RESEND_CONFIG!").trim();
    const from = String(body.from || defaultFrom).trim();
    const customHtml = typeof body.html === "string" ? body.html : "";
    const templateData =
      body.templateData && typeof body.templateData === "object" ? body.templateData : {};

    const origin = new URL(request.url).origin;
    const logoUrl = `${origin}/assets/Gallery/gomution-logo.jpg`;

    if (!to) {
      return jsonResponse({ ok: false, error: "Please provide a recipient email ('to')." }, 400);
    }

    const html = buildEmailHtml({
      subject,
      message,
      from,
      logoUrl,
      siteUrl: origin,
      customHtml,
      templateData
    });

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html
      })
    });

    const data = await resendRes.json().catch(() => ({}));

    return jsonResponse(
      {
        ok: resendRes.ok,
        status: resendRes.status,
        envKeyDetected: true,
        matchedKey,
        hasSpaceWarning,
        format,
        logoUrl,
        keyPreview: apiKey.slice(0, 6) + "..." + apiKey.slice(-3),
        resendResponse: data
      },
      resendRes.ok ? 200 : resendRes.status
    );
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err?.message || err) }, 500);
  }
}
