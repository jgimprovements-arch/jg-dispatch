// jg-pandadoc/src/index.js
// Cloudflare Worker — bridges the JG platform to PandaDoc for e-signature.
//
// It takes a tagged contract packet PDF (produced by jg-render-contract in
// sign_provider:'pandadoc' mode, merged by jg-packet-merge) and:
//   1. create_and_send  — creates a PandaDoc document from the packet URL,
//                         assigns the customer as the "owner" signer, sends it.
//   2. check_status     — polls a document; once completed, downloads the
//                         signed PDF (with PandaDoc's signature certificate)
//                         and stores it back in Supabase against the project.
//
// The tagged PDF already carries the field tags, so PandaDoc builds every
// signature/date field itself on upload — this worker never places fields.
// All customer-side fields are role "owner"; the recipient we add with
// role "owner" inherits them. JG's contractor signature is baked into the
// PDF at render time, so JG is never a PandaDoc recipient.
//
// Secrets (set in the Cloudflare dashboard, never in code):
//   PANDADOC_API_KEY           — PandaDoc API key
//   SUPABASE_URL               — e.g. https://xxxx.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY  — Supabase service role key
//
// No external npm deps, no browser binding — pure fetch.

const PD_BASE = 'https://api.pandadoc.com/public/v1';

// ─── CORS ────────────────────────────────────────────────────────────────
const ALLOWED_ORIGINS = [
  'https://jgimprovements-arch.github.io',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
];

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : '';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function preflight(request) {
  if (request.method !== 'OPTIONS') return null;
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

function jsonResponse(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
  });
}

// ─── PandaDoc helpers ────────────────────────────────────────────────────
function pdHeaders(env, extra = {}) {
  return {
    'Authorization': `API-Key ${env.PANDADOC_API_KEY}`,
    ...extra,
  };
}

async function pdCreateFromUrl(env, { name, url, recipients, metadata }) {
  const r = await fetch(`${PD_BASE}/documents`, {
    method: 'POST',
    headers: pdHeaders(env, { 'Content-Type': 'application/json' }),
    // No parse_form_fields → PandaDoc uses the embedded field tags.
    body: JSON.stringify({ name, url, recipients, metadata }),
  });
  const txt = await r.text();
  let json; try { json = JSON.parse(txt); } catch (_) { json = { raw: txt }; }
  if (!r.ok) throw new Error(`PandaDoc create failed (${r.status}): ${txt}`);
  return json; // { id, status, ... }
}

async function pdGet(env, id) {
  const r = await fetch(`${PD_BASE}/documents/${id}`, { headers: pdHeaders(env) });
  const txt = await r.text();
  let json; try { json = JSON.parse(txt); } catch (_) { json = { raw: txt }; }
  if (!r.ok) throw new Error(`PandaDoc status failed (${r.status}): ${txt}`);
  return json; // { id, status, ... }
}

// Full document details (includes recipient names). Best-effort — returns null
// on any failure, since it's only used to enrich the signer's display name.
async function pdGetDetails(env, id) {
  try {
    const r = await fetch(`${PD_BASE}/documents/${id}/details`, { headers: pdHeaders(env) });
    if (!r.ok) return null;
    return await r.json();
  } catch (_) {
    return null;
  }
}

// Poll until the document leaves 'document.uploaded' (i.e. reaches draft or
// errors). PandaDoc creation is async; a freshly created doc is not sendable
// until it is 'document.draft'.
async function pdWaitForDraft(env, id, { tries = 12, delayMs = 2000 } = {}) {
  for (let i = 0; i < tries; i++) {
    const d = await pdGet(env, id);
    const s = (d.status || '').toLowerCase();
    if (s === 'document.draft') return d;
    if (s && s !== 'document.uploaded') {
      // Any non-uploaded, non-draft status this early means creation didn't
      // land cleanly (e.g. document.error). Surface it.
      throw new Error(`Document ${id} reached unexpected status '${d.status}' before draft`);
    }
    await new Promise((res) => setTimeout(res, delayMs));
  }
  throw new Error(`Document ${id} did not reach draft within ${tries * delayMs}ms`);
}

async function pdSend(env, id, { subject, message, silent = false } = {}) {
  const r = await fetch(`${PD_BASE}/documents/${id}/send`, {
    method: 'POST',
    headers: pdHeaders(env, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ subject, message, silent }),
  });
  const txt = await r.text();
  let json; try { json = JSON.parse(txt); } catch (_) { json = { raw: txt }; }
  if (!r.ok) throw new Error(`PandaDoc send failed (${r.status}): ${txt}`);
  return json; // { id, status: 'document.sent', ... }
}

// Download the finished PDF. For a completed document PandaDoc includes the
// signed content and appends the signature/completion certificate.
async function pdDownload(env, id) {
  const r = await fetch(`${PD_BASE}/documents/${id}/download`, { headers: pdHeaders(env) });
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`PandaDoc download failed (${r.status}): ${txt}`);
  }
  return new Uint8Array(await r.arrayBuffer());
}

// ─── Supabase helpers ────────────────────────────────────────────────────
async function sbUploadPdf(env, path, bytes) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  const uploadUrl = `${env.SUPABASE_URL}/storage/v1/object/rebuild-documents/${path}`;
  const r = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
      'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/pdf',
      'x-upsert': 'true', // re-check may re-store; allow overwrite
    },
    body: bytes,
  });
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`Storage upload failed (${r.status}): ${txt}`);
  }
  return `${env.SUPABASE_URL}/storage/v1/object/public/rebuild-documents/${path}`;
}

// Best-effort PATCH of a packet row. Never throws — a DB hiccup must not
// undo a real PandaDoc send.
async function sbPatchPacket(env, packetId, body) {
  try {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return false;
    const url = `${env.SUPABASE_URL}/rest/v1/rebuild_contract_packets?id=eq.${encodeURIComponent(packetId)}`;
    const r = await fetch(url, {
      method: 'PATCH',
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify(body),
    });
    return r.ok;
  } catch (_) {
    return false;
  }
}

// Read a single row's field(s) from a table. Returns the row object or null.
async function sbSelectOne(env, table, filter, select) {
  try {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
    const url = `${env.SUPABASE_URL}/rest/v1/${table}?${filter}&select=${select}&limit=1`;
    const r = await fetch(url, {
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return (Array.isArray(rows) && rows[0]) ? rows[0] : null;
  } catch (_) {
    return null;
  }
}

// Read many rows' field(s) from a table. Returns an array (possibly empty).
async function sbSelectMany(env, table, filter, select) {
  try {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return [];
    const url = `${env.SUPABASE_URL}/rest/v1/${table}?${filter}&select=${select}`;
    const r = await fetch(url, {
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });
    if (!r.ok) return [];
    const rows = await r.json();
    return Array.isArray(rows) ? rows : [];
  } catch (_) {
    return [];
  }
}

// Best-effort PATCH of an arbitrary table row. Never throws.
async function sbUpdateRow(env, table, filter, body) {
  try {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return false;
    const url = `${env.SUPABASE_URL}/rest/v1/${table}?${filter}`;
    const r = await fetch(url, {
      method: 'PATCH',
      headers: {
        'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify(body),
    });
    return r.ok;
  } catch (_) {
    return false;
  }
}

// ─── Actions ─────────────────────────────────────────────────────────────
async function actionCreateAndSend(request, env, body) {
  const { packet_id, project_id, packet_pdf_url, signer, cc, subject, message } = body || {};
  if (!packet_pdf_url) return jsonResponse(request, { ok: false, error: 'packet_pdf_url required' }, 400);
  if (!signer || !signer.email) return jsonResponse(request, { ok: false, error: 'signer.email required' }, 400);
  if (!env.PANDADOC_API_KEY) return jsonResponse(request, { ok: false, error: 'PANDADOC_API_KEY not configured' }, 500);

  // Idempotency guard — every send is a paid credit, so never create a second
  // document for a packet that already has an active one. If a prior PandaDoc
  // doc exists for this packet and is still live (draft/sent/viewed/completed),
  // return it instead of creating (and charging for) a duplicate.
  if (packet_id) {
    const existing = await sbSelectOne(
      env, 'rebuild_contract_packets',
      `id=eq.${encodeURIComponent(packet_id)}`, 'pandadoc_document_id'
    );
    if (existing && existing.pandadoc_document_id) {
      try {
        const prior = await pdGet(env, existing.pandadoc_document_id);
        const ps = (prior.status || '').toLowerCase();
        if (['document.draft', 'document.sent', 'document.viewed', 'document.completed', 'document.paid'].includes(ps)) {
          return jsonResponse(request, { ok: true, document_id: existing.pandadoc_document_id, status: prior.status, deduped: true });
        }
      } catch (_) { /* prior doc missing/invalid — fall through and create a fresh one */ }
    }
  }

  // The tagged PDF assigns every customer field to role "owner", so the
  // signer must be added with that exact role.
  const recipients = [{
    email: signer.email,
    first_name: signer.first_name || '',
    last_name: signer.last_name || '',
    role: 'owner',
  }];
  // Optional CC recipients (no role → CC, cannot sign).
  if (Array.isArray(cc)) {
    for (const c of cc) {
      if (c && c.email) recipients.push({ email: c.email, first_name: c.first_name || '', last_name: c.last_name || '' });
    }
  }

  const name = `Contract Packet ${packet_id || ''}`.trim();
  const metadata = {};
  if (packet_id) metadata.packet_id = String(packet_id);
  if (project_id) metadata.project_id = String(project_id);

  // 1) Create from the tagged packet URL.
  const created = await pdCreateFromUrl(env, { name, url: packet_pdf_url, recipients, metadata });
  const docId = created.id;

  // 2) Wait for it to become a draft (async upload/parse).
  await pdWaitForDraft(env, docId);

  // 3) Send it to the signer. A freshly minted draft occasionally rejects the
  //    very first send — it's still settling server-side for a moment after it
  //    reports 'draft'. So we pause briefly, then retry the send with backoff.
  //    This keeps one create_and_send = one sent document, instead of the
  //    caller having to resend (which would create a duplicate draft).
  await new Promise((res) => setTimeout(res, 1200));
  let sent = null;
  let lastErr = null;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      sent = await pdSend(env, docId, {
        subject: subject || 'Your JG Restoration contract — ready to sign',
        message: message || 'Please review and sign your contract. Each signature line is signed individually. Thank you.',
        silent: false,
      });
      break;
    } catch (e) {
      lastErr = e;
      if (attempt < 4) await new Promise((res) => setTimeout(res, 1500 * attempt));
    }
  }
  if (!sent) {
    throw new Error('PandaDoc send failed after retries: ' + ((lastErr && lastErr.message) || String(lastErr)));
  }

  // 4) Record the document id on the packet (best-effort). We do NOT change the
  //    packet status here — the platform's RPC already set it to 'sent', which
  //    is what the packet UI and the auto-sweep both key on.
  await sbPatchPacket(env, packet_id, { pandadoc_document_id: docId });

  return jsonResponse(request, {
    ok: true,
    document_id: docId,
    status: sent.status || 'document.sent',
  });
}

// Extract the signer's display name from a PandaDoc document object.
function extractSignerName(d) {
  if (d && Array.isArray(d.recipients)) {
    const s = d.recipients.find((r) => r && r.has_completed)
      || d.recipients.find((r) => r && r.recipient_type === 'signer')
      || d.recipients[0];
    if (s) return [s.first_name, s.last_name].filter(Boolean).join(' ').trim();
  }
  return '';
}

// Core completion handler, shared by check_status and the auto-sweep. If the
// document is completed it flips the packet to 'customer_signed', stores the
// signed PDF (+ certificate), and surfaces it in Documents. Returns a plain
// result object (no HTTP). Idempotent — safe to run repeatedly.
async function processCompletion(env, { document_id, project_id, packet_id }) {
  const d = await pdGet(env, document_id);
  const status = (d.status || '').toLowerCase();
  if (status !== 'document.completed') {
    return { completed: false, status: d.status };
  }

  const signed_at = d.date_completed || new Date().toISOString();
  let signed_name = extractSignerName(d);
  if (!signed_name) {
    // The slim GET may omit recipient names; the details endpoint has them.
    const det = await pdGetDetails(env, document_id);
    if (det) signed_name = extractSignerName(det);
  }

  // Core status update first (long-standing columns only), so the packet flips
  // to signed even if the newer signed_pdf_url column is absent.
  if (packet_id) {
    await sbPatchPacket(env, packet_id, {
      status: 'customer_signed',
      signed_name: signed_name || null,
      signed_at,
    });
  }

  // Ungate the project. The WO/CO send gate (canSendExternal) and the gated tabs
  // key off rebuild_projects.contract_signed_at — what the old sign.html flow
  // set. Without this a PandaDoc-signed contract still reads as unsigned and work
  // orders can't be sent. Set it to the signing date.
  if (project_id) {
    await sbUpdateRow(env, 'rebuild_projects', `id=eq.${encodeURIComponent(project_id)}`, { contract_signed_at: signed_at });
  }

  // Download + store the signed PDF, record its URL, and surface it in Documents.
  let signed_pdf_url = null;
  if (project_id && packet_id) {
    const bytes = await pdDownload(env, document_id);
    const path = `projects/${project_id}/contracts/contract-${packet_id}-signed.pdf`;
    signed_pdf_url = await sbUploadPdf(env, path, bytes);
    await sbPatchPacket(env, packet_id, { signed_pdf_url });

    const pktRow = await sbSelectOne(
      env, 'rebuild_contract_packets',
      `id=eq.${encodeURIComponent(packet_id)}`, 'signed_document_id'
    );
    if (pktRow && pktRow.signed_document_id) {
      await sbUpdateRow(
        env, 'rebuild_documents',
        `id=eq.${encodeURIComponent(pktRow.signed_document_id)}`,
        { file_url: signed_pdf_url, signature_status: 'signed', customer_visible: true }
      );
    }
  }

  return { completed: true, status: d.status, signed_name, signed_at, signed_pdf_url };
}

async function actionCheckStatus(request, env, body) {
  const { document_id, packet_id, project_id } = body || {};
  if (!document_id) return jsonResponse(request, { ok: false, error: 'document_id required' }, 400);
  if (!env.PANDADOC_API_KEY) return jsonResponse(request, { ok: false, error: 'PANDADOC_API_KEY not configured' }, 500);
  const result = await processCompletion(env, { document_id, project_id, packet_id });
  return jsonResponse(request, { ok: true, ...result });
}

// Auto-sweep: find packets that are sent and awaiting signature, check each in
// PandaDoc, and complete the ones that are done. Runs on a schedule (cron) and
// is reachable as action 'sweep' for a manual run.
async function runSweep(env) {
  const pending = await sbSelectMany(
    env, 'rebuild_contract_packets',
    'status=eq.sent&pandadoc_document_id=not.is.null',
    'id,project_id,pandadoc_document_id'
  );
  const results = [];
  for (const p of (pending || [])) {
    try {
      const r = await processCompletion(env, {
        document_id: p.pandadoc_document_id,
        project_id: p.project_id,
        packet_id: p.id,
      });
      results.push({ packet_id: p.id, ...r });
    } catch (e) {
      results.push({ packet_id: p.id, error: (e && e.message) || String(e) });
    }
  }
  return results;
}

async function actionSweep(request, env) {
  if (!env.PANDADOC_API_KEY) return jsonResponse(request, { ok: false, error: 'PANDADOC_API_KEY not configured' }, 500);
  const results = await runSweep(env);
  const completed = results.filter((r) => r.completed).length;
  return jsonResponse(request, { ok: true, checked: results.length, completed, results });
}

export default {
  async fetch(request, env, ctx) {
    const pre = preflight(request);
    if (pre) return pre;

    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse(request, { ok: true, service: 'jg-pandadoc', version: 'v1.4' });
    }

    if (request.method !== 'POST') {
      return jsonResponse(request, { ok: false, error: 'POST only' }, 405);
    }

    let body;
    try {
      body = await request.json();
    } catch (_) {
      return jsonResponse(request, { ok: false, error: 'Invalid JSON body' }, 400);
    }

    const action = body && body.action;
    try {
      if (action === 'create_and_send') return await actionCreateAndSend(request, env, body);
      if (action === 'check_status') return await actionCheckStatus(request, env, body);
      if (action === 'sweep') return await actionSweep(request, env);
      return jsonResponse(request, { ok: false, error: `Unknown action '${action}'` }, 400);
    } catch (err) {
      console.error('jg-pandadoc error:', err.stack || err.message || err);
      return jsonResponse(request, { ok: false, error: err.message || String(err) }, 500);
    }
  },

  // Cron Trigger entrypoint — Cloudflare calls this on the schedule configured
  // in the worker's Settings → Triggers (e.g. every 15 minutes). It sweeps all
  // sent-and-awaiting-signature packets and completes any that are signed, so
  // packets flip to Signed and file their signed copy with no manual step.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runSweep(env).catch((err) => {
      console.error('jg-pandadoc scheduled sweep error:', err && (err.stack || err.message) || err);
    }));
  },
};