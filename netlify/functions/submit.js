// Netlify Function: submit.js (Supabase + Perplexity + Resend)
// Receives POST form (email, prompt), stores in Supabase, calls Perplexity, updates record, emails user.

const PERPLEXITY_URL = "https://api.perplexity.ai/chat/completions";

function htmlResponse(statusCode, html) {
  return { statusCode, headers: { "Content-Type": "text/html; charset=utf-8" }, body: html };
}
function textResponse(statusCode, text) {
  return { statusCode, headers: { "Content-Type": "text/plain; charset=utf-8" }, body: text };
}
function parseForm(body) {
  const params = new URLSearchParams(body || "");
  const email = (params.get("email") || "").trim();
  const prompt = (params.get("prompt") || "").trim();
  return { email, prompt };
}
function isValidEmail(email) { return /.+@.+\..+/.test(email); }

async function callPerplexity(prompt) {
  const apiKey = process.env.PPLX_API_KEY;
  if (!apiKey) throw new Error("Missing PPLX_API_KEY env var");
  const res = await fetch(PERPLEXITY_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.PPLX_MODEL || "sonar",
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Perplexity error ${res.status}: ${t}`);
  }
  const data = await res.json();
  const answer = data?.choices?.[0]?.message?.content || "";
  if (!answer) throw new Error("Perplexity returned empty answer");
  return { answer };
}

function supabaseHeaders() {
  const { SUPABASE_SERVICE_ROLE, SUPABASE_ANON_KEY, SUPABASE_URL } = process.env;
  const key = SUPABASE_SERVICE_ROLE || SUPABASE_ANON_KEY; // prefer service role for inserts/updates server-side
  if (!SUPABASE_URL || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_*KEY env vars");
  return { baseUrl: SUPABASE_URL, headers: { "apikey": key, "Authorization": `Bearer ${key}`, "Content-Type": "application/json" } };
}

async function supabaseInsert({ email, prompt, status, answer = null }) {
  const table = process.env.SUPABASE_TABLE || "submissions";
  const schema = process.env.SUPABASE_SCHEMA || "public";
  const { baseUrl, headers } = supabaseHeaders();
  const now = new Date().toISOString();
  const payload = { email, prompt, status, answer, created_at: now, updated_at: now };
  const url = `${baseUrl}/rest/v1/${schema}.${encodeURIComponent(table)}`;
  const res = await fetch(url, { method: "POST", headers: { ...headers, Prefer: "return=representation" }, body: JSON.stringify(payload) });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Supabase insert error ${res.status}: ${t}`);
  }
  const data = await res.json();
  return data?.[0]; // return inserted row
}

async function supabaseUpdate(id, { status, answer }) {
  const table = process.env.SUPABASE_TABLE || "submissions";
  const schema = process.env.SUPABASE_SCHEMA || "public";
  const { baseUrl, headers } = supabaseHeaders();
  const now = new Date().toISOString();
  const body = { status, answer, updated_at: now };
  const url = `${baseUrl}/rest/v1/${schema}.${encodeURIComponent(table)}?id=eq.${encodeURIComponent(id)}`;
  const res = await fetch(url, { method: "PATCH", headers: { ...headers, Prefer: "return=representation" }, body: JSON.stringify(body) });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Supabase update error ${res.status}: ${t}`);
  }
  const data = await res.json();
  return data?.[0];
}

async function sendEmail({ to, subject, text, html }) {
  const { RESEND_API_KEY, MAIL_FROM } = process.env;
  if (!RESEND_API_KEY || !MAIL_FROM) return { skipped: true };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Authorization": `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to, subject, text, html }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Email error ${res.status}: ${t}`);
  }
  return await res.json();
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return textResponse(405, "Method Not Allowed");

  try {
    const rawBody = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : (event.body || "");
    const { email, prompt } = parseForm(rawBody);
    if (!isValidEmail(email) || !prompt) {
      return htmlResponse(400, `<!doctype html><html lang="es"><body><p>Datos inválidos. Verifica el correo y el prompt.</p><p><a href="/">Volver</a></p></body></html>`);
    }

    // Save pending
    let record = null;
    try { record = await supabaseInsert({ email, prompt, status: "pending" }); } catch (_) {}

    // Perplexity
    const { answer } = await callPerplexity(prompt);

    // Update completed
    try { if (record?.id != null) await supabaseUpdate(record.id, { status: "completed", answer }); else await supabaseInsert({ email, prompt, status: "completed", answer }); } catch (_) {}

    // Email
    const subject = "Resultado de tu investigación - Investigador Gremial";
    const text = `Hola,\n\nAquí tienes el resultado a tu prompt:\n\n${answer}\n\n— Investigador Gremial`;
    const safe = (s) => s.replace(/[<>&]/g, (c) => ({"<":"&lt;", ">":"&gt;", "&":"&amp;"}[c]));
    const html = `<p>Hola,</p><p>Aquí tienes el resultado a tu prompt:</p><pre style="white-space:pre-wrap;border:1px solid #eee;padding:12px;border-radius:8px;background:#fafafa">${safe(answer)}</pre><p>— Investigador Gremial</p>`;
    try { await sendEmail({ to: email, subject, text, html }); } catch (_) {}

    return htmlResponse(200, `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Recibido</title><style>body{font-family:Inter,system-ui,Segoe UI,Roboto,Arial;padding:32px;line-height:1.6}</style></head><body><h1>¡Recibido!</h1><p>Procesamos tu solicitud. Te enviaremos el resultado a <strong>${email}</strong>.</p><p><a href="/">Volver</a></p></body></html>`);
  } catch (err) {
    console.error(err);
    return htmlResponse(500, `<!doctype html><html lang="es"><body><p>Ocurrió un error procesando tu solicitud.</p><p><a href="/">Volver</a></p></body></html>`);
  }
};
