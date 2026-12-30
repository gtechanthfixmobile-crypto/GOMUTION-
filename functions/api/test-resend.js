export async function onRequestPost(context) {
  const { request, env } = context;

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data, null, 2), {
      status,
      headers: { "Content-Type": "application/json" }
    });

  try {
    const rawConfig = env.RESEND_CONFIG;
    if (!rawConfig) {
      return json(
        {
          ok: false,
          error: "Missing environment variable: RESEND_CONFIG is not set in Cloudflare Pages."
        },
        500
      );
    }

    // Support either a raw API key string OR a JSON string in RESEND_CONFIG
    let apiKey = "";
    let defaultFrom = "GOMUTION <onboarding@resend.dev>";

    if (typeof rawConfig === "string" && rawConfig.trim().startsWith("{")) {
      const parsed = JSON.parse(rawConfig);
      apiKey = parsed.apiKey || parsed.api_key || parsed.RESEND_API_KEY || "";
      if (parsed.from) defaultFrom = parsed.from;
    } else {
      apiKey = String(rawConfig).trim();
    }

    if (!apiKey) {
      return json(
        { ok: false, error: "RESEND_CONFIG was found, but no API key value could be read." },
        500
      );
    }

    const body = await request.json().catch(() => ({}));
    const to = String(body.to || "").trim();
    const subject = String(body.subject || "GOMUTION Resend Test").trim();
    const message = String(body.message || "Hello from Cloudflare Pages + RESEND_CONFIG!").trim();
    const from = String(body.from || defaultFrom).trim();

    if (!to) {
      return json({ ok: false, error: "Please provide a recipient email ('to')." }, 400);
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
        html: `<div style="font-family:sans-serif;padding:12px;">
                 <h2>GOMUTION Resend Test</h2>
                 <p>${message.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]))}</p>
               </div>`
      })
    });

    const data = await resendRes.json().catch(() => ({}));

    return json(
      {
        ok: resendRes.ok,
        status: resendRes.status,
        envKeyDetected: true,
        keyPreview: apiKey.slice(0, 6) + "..." + apiKey.slice(-3),
        resendResponse: data
      },
      resendRes.ok ? 200 : resendRes.status
    );
  } catch (err) {
    return json({ ok: false, error: String(err?.message || err) }, 500);
  }
}

// Quick GET check to verify RESEND_CONFIG is visible to Cloudflare without sending an email
export async function onRequestGet(context) {
  const { env } = context;
  const raw = env.RESEND_CONFIG;
  return new Response(
    JSON.stringify(
      {
        ok: Boolean(raw),
        envVar: "RESEND_CONFIG",
        configured: Boolean(raw),
        format: raw ? (String(raw).trim().startsWith("{") ? "json" : "string") : "missing"
      },
      null,
      2
    ),
    { status: raw ? 200 : 500, headers: { "Content-Type": "application/json" } }
  );
}
