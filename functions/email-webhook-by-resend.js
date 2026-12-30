export async function onRequestPost(context) {
  const { request } = context;
  try {
    const payload = await request.json().catch(() => ({}));
    const event = payload?.type || "unknown";
    const emailId = payload?.data?.email_id || null;
    const to = payload?.data?.to || null;

    return new Response(
      JSON.stringify(
        {
          ok: true,
          received: true,
          event,
          emailId,
          to,
          receivedAt: new Date().toISOString()
        },
        null,
        2
      ),
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: String(err?.message || err) }, null, 2),
      { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }
}
