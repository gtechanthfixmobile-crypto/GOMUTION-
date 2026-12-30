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

    if (!to) {
      return jsonResponse({ ok: false, error: "Please provide a recipient email ('to')." }, 400);
    }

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
        html: `<div style="font-family:system-ui,sans-serif;padding:14px;line-height:1.5;">
                 <h2 style="margin:0 0 8px;">GOMUTION Resend Test</h2>
                 <p style="margin:0;">${escapeHtml(message)}</p>
               </div>`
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
        keyPreview: apiKey.slice(0, 6) + "..." + apiKey.slice(-3),
        resendResponse: data
      },
      resendRes.ok ? 200 : resendRes.status
    );
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err?.message || err) }, 500);
  }
}
