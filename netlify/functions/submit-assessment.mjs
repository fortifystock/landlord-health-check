/*
 * Netlify Function: POST /api/submit-assessment
 *
 * 1. Validates the request (size, origin, honeypot, contact details, answers).
 * 2. RECALCULATES all scores and service recommendations on the server from
 *    the raw answers, using the same config.js and scoring.js as the page.
 * 3. Stores the submission in a private Netlify Blobs store (not publicly
 *    readable; only server-side code and your Netlify account can access it).
 * 4. Optionally: sends the report and syncs the contact to Brevo, and/or
 *    posts the record to an automation webhook (Zapier, Make, n8n...).
 *
 * Environment variables (Netlify > Site configuration > Environment variables):
 *   ALLOWED_ORIGIN          e.g. https://healthcheck.fortifystock.com (recommended)
 *   BREVO_API_KEY           enables Brevo (optional)
 *   BREVO_SENDER_EMAIL      verified sender, e.g. info@fortifystock.com
 *   BREVO_SENDER_NAME       e.g. Fortify Stock
 *   BREVO_REPORT_LIST_ID    list for everyone who requested a report (optional)
 *   BREVO_MARKETING_LIST_ID list for people who ticked marketing consent (optional)
 *   BREVO_TEMPLATE_ID       use your own Brevo template instead of the built-in email (optional)
 *   NOTIFY_EMAIL            internal address to be told about each new lead (optional, needs Brevo)
 *   AUTOMATION_WEBHOOK_URL  optional webhook; receives the full record
 *   AUTOMATION_WEBHOOK_SECRET  sent as X-Webhook-Secret header
 */
import { getStore } from "@netlify/blobs";
import appConfig from "../../js/config.js";
import scoring from "../../js/scoring.js";

const MAX_BYTES = 20000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
  });

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function cleanProfile(raw) {
  const out = {};
  for (const q of appConfig.profile) {
    const v = raw && raw[q.id];
    if (!q.options.some((o) => o.value === v)) throw new Error(`Invalid profile answer: ${q.id}`);
    out[q.id] = v;
  }
  return out;
}

function cleanAnswers(raw) {
  const out = {};
  for (const q of appConfig.questions) {
    const a = raw && raw[q.id];
    if (a && typeof a.variant === "string" && Number.isInteger(a.score)) out[q.id] = { variant: a.variant, score: a.score };
  }
  return out;
}

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });

  const allowed = process.env.ALLOWED_ORIGIN;
  const origin = req.headers.get("origin");
  if (allowed && origin && origin !== allowed) return json(403, { ok: false, error: "Origin not allowed" });

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json(413, { ok: false, error: "Payload too large" });

  let body;
  try { body = JSON.parse(raw); } catch { return json(400, { ok: false, error: "Invalid JSON" }); }

  // Honeypot: bots fill hidden fields. Reply as normal but store nothing.
  if (body.website) return json(200, { ok: true, emailSent: false });

  const firstName = String(body.contact?.firstName || "").trim().slice(0, 80);
  const email = String(body.contact?.email || "").trim().toLowerCase().slice(0, 254);
  const marketingConsent = body.contact?.marketingConsent === true;
  if (!firstName) return json(400, { ok: false, error: "First name is required" });
  if (!EMAIL_RE.test(email)) return json(400, { ok: false, error: "A valid email is required" });

  let profile, answers, results;
  try {
    profile = cleanProfile(body.profile);
    answers = cleanAnswers(body.answers);
    results = scoring.computeResults(appConfig, profile, answers);
  } catch (e) {
    return json(400, { ok: false, error: e.message });
  }
  if (!results.complete) return json(400, { ok: false, error: "Assessment incomplete" });

  const id = crypto.randomUUID();
  const submittedAt = new Date().toISOString();
  const serviceNames = results.services.map((sid) => appConfig.services.find((s) => s.id === sid)?.name || sid);

  const record = {
    id,
    submittedAt,
    configVersion: appConfig.version,
    contact: { firstName, email },
    consent: {
      report: true,
      reportConsentText: appConfig.copy.reportConsentText,
      marketing: marketingConsent,
      marketingConsentText: marketingConsent ? appConfig.copy.marketingConsentLabel : null,
      privacyPolicyUrl: appConfig.brand.privacyPolicyUrl,
      capturedAt: submittedAt
    },
    profile,
    portfolioSize: profile.size,
    answers,
    scores: {
      overall: results.overall,
      band: results.bandLabel,
      categories: Object.fromEntries(results.categories.map((c) => [c.id, c.score]))
    },
    priorities: results.priorities,
    recommendedServices: results.services,
    recommendedServiceNames: serviceNames
  };

  // ---- 1. Store privately (fails the request if storage fails: never pretend success)
  try {
    const store = getStore({ name: "assessment-submissions", consistency: "strong" });
    await store.setJSON(`${submittedAt.slice(0, 10)}/${id}`, record);
  } catch (e) {
    console.error("Blob storage failed", e);
    return json(500, { ok: false, error: "Could not save submission" });
  }

  // ---- 2. Optional integrations (failures are logged, not hidden from the user)
  let emailSent = false;
  if (process.env.BREVO_API_KEY) {
    try {
      await brevoUpsertContact(record, results);
      await brevoSendReport(record, results);
      emailSent = true;
      if (process.env.NOTIFY_EMAIL) await brevoNotify(record).catch((e) => console.error("Notify failed", e));
    } catch (e) {
      console.error("Brevo failed", e);
    }
  }
  if (process.env.AUTOMATION_WEBHOOK_URL) {
    try {
      const r = await fetch(process.env.AUTOMATION_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Webhook-Secret": process.env.AUTOMATION_WEBHOOK_SECRET || "" },
        body: JSON.stringify(record)
      });
      if (!r.ok) throw new Error("Webhook HTTP " + r.status);
    } catch (e) {
      console.error("Webhook failed", e);
    }
  }

  return json(200, { ok: true, reference: id, emailSent });
};

export const config = { path: "/api/submit-assessment" };

// ------------------------------------------------------------------ Brevo
async function brevo(path, payload) {
  const r = await fetch("https://api.brevo.com/v3" + path, {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload)
  });
  if (!r.ok) throw new Error(`Brevo ${path} ${r.status}: ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

function brevoUpsertContact(record, results) {
  const lists = [];
  if (process.env.BREVO_REPORT_LIST_ID) lists.push(Number(process.env.BREVO_REPORT_LIST_ID));
  if (record.consent.marketing && process.env.BREVO_MARKETING_LIST_ID) lists.push(Number(process.env.BREVO_MARKETING_LIST_ID));
  // Create these contact attributes in Brevo first (Contacts > Settings > Contact attributes).
  return brevo("/contacts", {
    email: record.contact.email,
    updateEnabled: true,
    listIds: lists,
    attributes: {
      FIRSTNAME: record.contact.firstName,
      HC_SCORE: results.overall,
      HC_BAND: results.bandLabel,
      HC_COMPLIANCE: record.scores.categories.compliance,
      HC_TIME: record.scores.categories.time,
      HC_FINANCIAL: record.scores.categories.financial,
      HC_SYSTEMS: record.scores.categories.systems,
      HC_SUSTAINABILITY: record.scores.categories.sustainability,
      HC_PORTFOLIO_SIZE: record.portfolioSize,
      HC_SERVICES: record.recommendedServiceNames.join(", "),
      HC_MARKETING_CONSENT: record.consent.marketing,
      HC_DATE: record.submittedAt.slice(0, 10)
    }
  });
}

function brevoSendReport(record, results) {
  const sender = { email: process.env.BREVO_SENDER_EMAIL, name: process.env.BREVO_SENDER_NAME || appConfig.brand.company };
  const to = [{ email: record.contact.email, name: record.contact.firstName }];
  if (process.env.BREVO_TEMPLATE_ID) {
    return brevo("/smtp/email", {
      sender, to, templateId: Number(process.env.BREVO_TEMPLATE_ID),
      params: {
        firstName: record.contact.firstName, score: results.overall, band: results.bandLabel, summary: results.summary,
        categories: results.categories.map((c) => ({ label: c.label, score: c.score, band: c.bandLabel, advice: c.advice })),
        actions: results.actions.map((a) => a.text), services: record.recommendedServiceNames
      }
    });
  }
  return brevo("/smtp/email", {
    sender, to,
    subject: `Your Landlord Portfolio Health Check: ${results.overall}/100`,
    htmlContent: reportEmailHtml(record, results)
  });
}

function brevoNotify(record) {
  return brevo("/smtp/email", {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: "Health Check" },
    to: [{ email: process.env.NOTIFY_EMAIL }],
    subject: `New health check lead: ${record.scores.overall}/100 (${record.portfolioSize} properties)`,
    htmlContent: `<p>${esc(record.contact.firstName)} &lt;${esc(record.contact.email)}&gt;</p>
      <p>Score ${record.scores.overall} (${esc(record.scores.band)}). Marketing consent: ${record.consent.marketing ? "yes" : "no"}.</p>
      <p>Suggested: ${esc(record.recommendedServiceNames.join(", ") || "none")}</p><p>Ref ${record.id}</p>`
  });
}

function reportEmailHtml(record, r) {
  const services = r.services.map((id) => appConfig.services.find((s) => s.id === id)).filter(Boolean);
  const row = (c) => `<tr><td style="padding:6px 0">${esc(c.label)}</td><td style="padding:6px 0;text-align:right"><b>${c.score}</b>/100 · ${esc(c.bandLabel)}</td></tr>`;
  return `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#15212a;max-width:620px;margin:0 auto;padding:24px;line-height:1.55">
  <p>Hello ${esc(record.contact.firstName)},</p>
  <p>Thank you for completing ${esc(appConfig.brand.product)}. Here is your report.</p>
  <h2 style="color:#1d4f5e;margin-bottom:4px">${r.overall}/100: ${esc(r.bandLabel)}</h2>
  <p>${esc(r.summary)}</p>
  ${r.contextNotes.map((n) => `<p>${esc(n)}</p>`).join("")}
  <table style="width:100%;border-collapse:collapse;border-top:1px solid #dde3e6">${r.categories.map(row).join("")}</table>
  <h3>Advice by category</h3>
  ${r.categories.map((c) => `<p><b>${esc(c.label)}.</b> ${esc(c.advice)}</p>`).join("")}
  ${r.actions.length ? `<h3>Recommended actions</h3><ul>${r.actions.map((a) => `<li>${esc(a.text)}</li>`).join("")}</ul>` : ""}
  <h3>Where we could help</h3>
  ${services.length ? services.map((s) => `<p><b>${esc(s.name)}</b><br>${esc(s.summary)}</p>`).join("") +
      `<p>To talk it through, reply to this email or visit ${esc(appConfig.brand.bookingUrl)}.</p>`
    : `<p>${esc(appConfig.copy.noServicesNeeded)}</p>`}
  <p style="font-size:12px;color:#56636c;border-top:1px solid #dde3e6;padding-top:12px">${esc(appConfig.copy.disclaimer)}</p>
  <p style="font-size:12px;color:#56636c">${esc(appConfig.brand.company)} · ${esc(appConfig.brand.email)} · <a href="${esc(appConfig.brand.privacyPolicyUrl)}">Privacy policy</a></p>
  </body></html>`;
}
