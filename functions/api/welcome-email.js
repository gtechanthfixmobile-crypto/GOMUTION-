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
    return { apiKey: "", defaultFrom: "GOMUTION <onboarding@resend.dev>" };
  }
  const trimmed = String(rawConfig).trim();
  if (trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    return {
      apiKey: String(parsed.apiKey || parsed.api_key || parsed.RESEND_API_KEY || parsed.key || "").trim(),
      defaultFrom: String(parsed.from || parsed.defaultFrom || "GOMUTION <onboarding@resend.dev>").trim()
    };
  }
  return { apiKey: trimmed, defaultFrom: "GOMUTION <onboarding@resend.dev>" };
}

function buildNaturalWelcomeHtml({ name, email, plan, handle, origin, logoUrl }) {
  const safeName = escapeHtml(name || "Builder");
  const safeEmail = escapeHtml(email || "");
  const safePlan = escapeHtml(plan || "Free Account");
  const safeHandle = escapeHtml(handle || "@gomution_user");
  const safeLogo = escapeHtml(logoUrl);
  const safeOrigin = escapeHtml(origin);
  const year = new Date().getUTCFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to GOMUTION</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f7fb;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="padding:22px 24px;background-color:#0b1324;border-bottom:1px solid #1e293b;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:12px;">
                    <img src="${safeLogo}" alt="GOMUTION" width="42" height="42" style="display:block;width:42px;height:42px;border-radius:10px;object-fit:cover;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="font-size:16px;font-weight:800;letter-spacing:0.04em;color:#f8fafc;line-height:1.2;">GOMUTION</div>
                    <div style="font-size:12px;color:#94a3b8;line-height:1.3;">Account Welcome</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:26px 24px 18px;">
              <h1 style="margin:0 0 10px;font-size:21px;line-height:1.3;color:#0f172a;font-weight:800;">
                Welcome, ${safeName}
              </h1>
              <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#334155;">
                Your GOMUTION account is active. You now have access to chats, rooms, and GOMUTION AI.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin:0 0 20px;">
                <tr>
                  <td style="padding:14px 16px;font-size:13px;line-height:1.7;color:#334155;">
                    <div><strong style="color:#0f172a;">Name:</strong> ${safeName}</div>
                    <div><strong style="color:#0f172a;">Handle:</strong> ${safeHandle}</div>
                    <div><strong style="color:#0f172a;">Email:</strong> ${safeEmail}</div>
                    <div><strong style="color:#0f172a;">Tier:</strong> ${safePlan}</div>
                  </td>
                </tr>
              </table>

              <a href="${safeOrigin}/users-page-assets/projects-by-user-gomution/chat-users.html"
                 style="display:inline-block;padding:12px 20px;border-radius:10px;background-color:#0284c7;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;">
                Open GOMUTION Workspace
              </a>
            </td>
          </tr>

          <tr>
            <td style="padding:16px 24px 22px;border-top:1px solid #f1f5f9;font-size:12px;line-height:1.6;color:#64748b;">
              GOMUTION &middot; ${year}<br />
              If you did not create this account, you can ignore this message.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const { raw: rawConfig } = resolveResendEnv(env);
    const { apiKey, defaultFrom } = parseResendConfig(rawConfig);
    if (!apiKey) {
      return jsonResponse({ ok: false, error: "RESEND_CONFIG is missing or invalid." }, 500);
    }

    const body = await request.json().catch(() => ({}));
    const email = String(body.email || "").trim();
    const name = String(body.name || "").trim();
    const handle = String(body.handle || "").trim();
    const plan = String(body.plan || "Free Account").trim();
    const eventType = String(body.event || "signup").trim(); // "signup" | "login"

    if (!email) {
      return jsonResponse({ ok: false, error: "Recipient email is required." }, 400);
    }

    const origin = new URL(request.url).origin;
    const logoUrl = `${origin}/assets/Gallery/gomution-logo.jpg`;
    const subject =
      eventType === "login"
        ? `Signed in to GOMUTION — ${name || email}`
        : `Welcome to GOMUTION, ${name || "Builder"}`;

    const html = buildNaturalWelcomeHtml({
      name: name || email.split("@")[0],
      email,
      plan,
      handle: handle || `@${email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "_")}`,
      origin,
      logoUrl
    });

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: defaultFrom,
        to: [email],
        subject,
        html
      })
    });

    const data = await resendRes.json().catch(() => ({}));
    return jsonResponse(
      { ok: resendRes.ok, status: resendRes.status, resendResponse: data },
      resendRes.ok ? 200 : resendRes.status
    );
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err?.message || err) }, 500);
  }
}
