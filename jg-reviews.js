// jg-reviews.js — the "send a review request" window, shared by the
// Reviews tab (timeclock_admin.html) and the project header (rebuild.html).
//   JGReviews.resend(requestId, { done })   same link again, by text or email
//   JGReviews.create(project, { done })     first request for a project
// A resend reuses the ORIGINAL request, so the link, the credit and the single
// $25 never change. Contact details come from review_contact(), which answers
// only signed-in Admin, Office, Payroll and Project Managers.
(function () {
  'use strict';
  var URL_ = 'https://nuykvchgecpiuikoerze.supabase.co';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im51eWt2Y2hnZWNwaXVpa29lcnplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNjM3ODYsImV4cCI6MjA5MTgzOTc4Nn0.39hZ8DdjT_0iFJXPeAL2FXUSLw8FZBirDVzxZTO1W9s';
  var LINK = 'https://jg-review-redirect.josh-70f.workers.dev/r/';
  var TEXT_HOOK = 'https://hooks.zapier.com/hooks/catch/12653197/uvule41/';
  var ALBI_HOOK = 'https://hooks.zapier.com/hooks/catch/12653197/uvugxag/';
  var MAILER = 'https://jg-platform-mailer.josh-70f.workers.dev/send';
  var ALBI_LIST = 'https://jg-albi-proxy.josh-70f.workers.dev';
  var SENDERS = ['info@jg-restoration.com', 'josh@jg-restoration.com'];
  var LISTING = {
    appleton: 'https://hibu.us/merchants/56595/take_survey?ac=url',   // Hibu form (Josh, 2026-12-30)
    stevens_point: 'https://search.google.com/local/writereview?placeid=ChIJqRWDZo9dbicR74SgGG40-iI'
  };
  var cur = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function say(m) { if (typeof window.toast === 'function') window.toast(m); }
  function me() { try { return JSON.parse(localStorage.getItem('jg_platform_user') || 'null') || {}; } catch (e) { return {}; } }
  function first(n) { return String(n || '').trim().split(/\s+/)[0]; }
  function e164(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 10) d = '1' + d; return d.length === 11 && d[0] === '1' ? '+' + d : null; }
  function goodEmail(v) { return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v); }
  function newToken() { return (window.crypto && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 24); }

  async function api(path, body, prefer) {
    var h = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
    if (prefer) h.Prefer = prefer;
    var r = await fetch(URL_ + '/rest/v1/' + path, body ? { method: 'POST', headers: h, body: JSON.stringify(body) } : { headers: h });
    var t = await r.text(), d = null;
    try { d = t ? JSON.parse(t) : null; } catch (e) { /* empty body */ }
    if (!r.ok) throw new Error(r.status === 401 ? 'Sign out and back in, then try again.' : (d && d.message) || 'Request failed (' + r.status + ')');
    return d;
  }

  // Mitigation jobs live only in Albi, so their contact info does too.
  async function albiContact(albiId) {
    for (var page = 1; page <= 200; page += 10) {
      var batch = await Promise.all(Array.from({ length: 10 }, function (_, i) {
        return fetch(ALBI_LIST + '?pageSize=50&page=' + (page + i)).then(function (r) { return r.ok ? r.json() : []; })
          .then(function (d) { return Array.isArray(d) ? d : (d.data || d.results || d.projects || d.items || []); }).catch(function () { return []; });
      }));
      var all = [].concat.apply([], batch);
      var hit = all.find(function (p) { return String(p.id || p.projectId) === String(albiId); });
      if (hit) return { email: hit.customerEmail || '', phone: hit.customerPhoneNumber || '' };
      if (all.length < 500) return null;
    }
    return null;
  }

  function site(c) { return c.location === 'stevens_point' ? 'Google' : 'Hibu'; }
  function ask(c) { return c.location === 'stevens_point' ? 'a Google review' : 'a review'; }   // what the customer reads

  function wording(c) {
    var hi = 'Hi ' + (first(c.customer_name) || 'there') + ", it's " + (first(c.sender_name) || 'the team') + ' with JG Restoration';
    return c.isNew
      ? hi + " — thank you for trusting us with your project! If you have a minute, we'd appreciate your honest feedback in " + ask(c) + ":"
      : hi + ". Just following up in case my last note got buried. If you have a minute, we'd appreciate your honest feedback in " + ask(c) + ":";
  }

  function emailHtml(c, msg, link) {
    var photo = c.sender_photo ? '<img src="' + esc(c.sender_photo) + '" width="72" height="72" alt="' + esc(c.sender_name) + '" style="display:block;width:72px;height:72px;border-radius:36px;object-fit:cover;margin:0 0 16px;">' : '';
    return '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>' +
      '<body style="margin:0;padding:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1a2540;">' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f4f6fb;"><tr><td align="center" style="padding:24px 12px;">' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="560" style="width:100%;max-width:560px;background:#ffffff;border-radius:10px;overflow:hidden;">' +
      '<tr><td style="background:#0d2d5e;padding:18px 28px;color:#ffffff;font-size:18px;font-weight:bold;">JG Restoration</td></tr>' +
      '<tr><td style="padding:28px 28px 8px;">' + photo + '<p style="margin:0 0 22px;font-size:16px;line-height:1.55;">' + esc(msg).replace(/\n/g, '<br>') + '</p>' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:6px;background:#c94f00;"><a href="' + link + '" target="_blank" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;">Leave ' + ask(c) + '</a></td></tr></table>' +
      '<p style="margin:26px 0 20px;font-size:15px;line-height:1.5;">Thank you,<br><b>' + esc(c.sender_name || 'JG Restoration') + '</b><br>JG Restoration</p></td></tr>' +
      '<tr><td style="padding:14px 28px;background:#eef1f7;font-size:12px;color:#5b6784;line-height:1.5;">Appleton (920) 428-4200 &nbsp; Stevens Point (715) 600-3883<br>Reply to this email if you would rather not hear from us about this.</td></tr>' +
      '</table></td></tr></table></body></html>';
  }

  async function sendEmail(c, to, msg, link) {
    var k = await api("platform_settings?key=eq.mailer_api_key&select=value");
    if (!k || !k[0]) throw new Error('Email is not set up on this login. Sign out and back in.');
    var err;
    for (var i = 0; i < SENDERS.length; i++) {
      var r = await fetch(MAILER, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Mailer-Key': k[0].value }, body: JSON.stringify({
        from: SENDERS[i], from_name: (c.sender_name ? c.sender_name + ' at ' : '') + 'JG Restoration', to: to,
        subject: 'How did we do on your project?', html: emailHtml(c, msg, link), text: msg + ' ' + link + '\n\n' + (c.sender_name || '') + '\nJG Restoration',
        reply_to: me().email || SENDERS[0] }) });
      var d = await r.json().catch(function () { return {}; });
      if (r.ok && d.ok) return;
      err = d.error || 'The email service returned ' + r.status;
      if (r.status !== 403 && !/authoriz(ed|ation)|sender/i.test(err)) break;   // only a refused sender earns a second try
    }
    throw new Error('Email did not send: ' + err);
  }

  function sendText(c, phone, msg, link) {
    return fetch(TEXT_HOOK, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      project_id: c.project_id || null, channel: 'sms', to_phone: phone, from_name: 'JG Restoration', recipient_name: c.customer_name || null,
      recipient_type: 'customer', subject: null, body: msg + ' ' + link, media_url: c.sender_photo || null }) });
  }

  function logIt(c, channel) {
    var u = me(), who = u.name || u.email || 'JG Restoration', type = c.isNew ? 'review_requested' : 'review_resent';
    var note = site(c) + ' review request ' + (c.isNew ? '' : 're-') + (channel === 'email' ? 'emailed' : 'texted') + ' to ' + (c.customer_name || 'customer') + ' by ' + who + ' (' + (c.location === 'stevens_point' ? 'Stevens Point' : 'Appleton') + ' listing)';
    api('activity_log', { project_id: c.project_id || null, albi_project_id: c.albi_project_id || null, albi_job_number: c.job_id || null, event_type: type, note_text: note, actor_email: u.email || null, actor_name: u.name || null, source: 'platform' }, 'return=minimal')
      .catch(function (e) { console.warn('review activity log failed:', e.message); });
    if (c.albi_project_id) fetch(ALBI_HOOK, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      albi_project_id: c.albi_project_id, albi_job_number: c.job_id || '', event_type: type, note_text: note, actor: u.email || 'platform', timestamp: new Date().toISOString() }) }).catch(function () {});
  }

  function close() { var m = $('jgrv'); if (m) m.remove(); document.removeEventListener('keydown', onKey); cur = null; }
  function onKey(e) { if (e.key === 'Escape' && !(cur && cur.busy)) close(); }
  function problem(m) { var e = $('jgrv-err'); if (e) { e.textContent = m || ''; e.style.display = m ? '' : 'none'; } }

  function pick(channel) {
    cur.channel = channel;
    ['sms', 'email'].forEach(function (k) {
      var on = k === channel, b = $('jgrv-' + k);
      b.setAttribute('aria-pressed', on); b.style.background = on ? '#0d2d5e' : '#fff'; b.style.color = on ? '#fff' : '#0d2d5e';
      $('jgrv-row-' + k).style.display = on ? '' : 'none';
    });
    $('jgrv-send').textContent = channel === 'email' ? 'Send email' : 'Send text';
    problem('');
  }

  function show(c, opts) {
    close();
    cur = { c: c, opts: opts || {}, busy: false };
    var inp = 'width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #cdd5e4;border-radius:8px;font:inherit;font-size:15px;color:#1a2540;background:#fff;';
    var lab = 'display:block;font-size:12px;font-weight:700;color:#5b6784;margin:14px 0 5px;';
    var tab = 'flex:1;padding:10px;border:1.5px solid #0d2d5e;border-radius:8px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;';
    var when = c.last_sent_at ? new Date(c.last_sent_at) : null, days = when ? Math.floor((Date.now() - when) / 864e5) : null;
    var ago = days === 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago';
    var info = c.isNew ? '' : '<div style="margin-top:12px;padding:10px 12px;border-radius:8px;font-size:13px;line-height:1.45;' + (days < 3 ? 'background:#fff4e0;color:#7a4100;' : 'background:#eef1f7;color:#3b4663;') + '">Last sent ' + ago + (c.resend_count ? '. Already resent ' + c.resend_count + (c.resend_count === 1 ? ' time' : ' times') : '') + '.' + (days < 3 ? ' Consider giving them a few days.' : '') + ' ' + esc(c.sender_name || 'The original sender') + ' keeps the credit.</div>';
    var d = document.createElement('div');
    d.id = 'jgrv';
    d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(13,29,58,.55);display:flex;align-items:center;justify-content:center;padding:16px;';
    d.innerHTML = '<div role="dialog" aria-modal="true" aria-labelledby="jgrv-title" style="background:#fff;color:#1a2540;border-radius:12px;width:100%;max-width:460px;max-height:92vh;overflow:auto;padding:22px;box-sizing:border-box;">' +
      '<div id="jgrv-title" style="font-size:18px;font-weight:800;color:#0d2d5e;">' + (c.isNew ? 'Request a review' : 'Resend review request') + '</div>' +
      '<div style="font-size:13px;color:#5b6784;margin-top:3px;">' + esc(c.customer_name || 'Customer') + (c.job_id ? ' · ' + esc(c.job_id) : '') + ' · ' + (c.location === 'stevens_point' ? 'Stevens Point' : 'Appleton') + ' · ' + site(c) + '</div>' + info +
      '<div style="display:flex;gap:8px;margin-top:14px;"><button type="button" id="jgrv-sms" style="' + tab + '">Text</button><button type="button" id="jgrv-email" style="' + tab + '">Email</button></div>' +
      '<div id="jgrv-row-sms"><label for="jgrv-phone" style="' + lab + '">Customer phone</label><input id="jgrv-phone" type="tel" style="' + inp + '" value="' + esc(c.phone || '') + '"></div>' +
      '<div id="jgrv-row-email"><label for="jgrv-to" style="' + lab + '">Customer email</label><input id="jgrv-to" type="email" style="' + inp + '" value="' + esc(c.email || '') + '"><div id="jgrv-hint" style="font-size:12px;color:#5b6784;margin-top:4px;"></div></div>' +
      '<label for="jgrv-msg" style="' + lab + '">Message</label><textarea id="jgrv-msg" rows="5" style="' + inp + 'resize:vertical;">' + esc(wording(c)) + '</textarea>' +
      '<div style="font-size:12px;color:#5b6784;margin-top:4px;">The review link is added automatically.</div>' +
      '<div id="jgrv-err" role="alert" style="display:none;margin-top:12px;color:#b3261e;font-size:13px;font-weight:600;"></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:18px;"><button type="button" id="jgrv-x" style="padding:10px 16px;border:1.5px solid #cdd5e4;border-radius:8px;background:#fff;color:#1a2540;font:inherit;font-size:14px;cursor:pointer;">Cancel</button>' +
      '<button type="button" id="jgrv-send" style="padding:10px 20px;border:0;border-radius:8px;background:#c94f00;color:#fff;font:inherit;font-size:14px;font-weight:700;cursor:pointer;"></button></div></div>';
    document.body.appendChild(d);
    $('jgrv-sms').onclick = function () { pick('sms'); };
    $('jgrv-email').onclick = function () { pick('email'); };
    $('jgrv-x').onclick = close;
    $('jgrv-send').onclick = send;
    document.addEventListener('keydown', onKey);
    pick(c.phone || !c.email ? 'sms' : 'email');
    if (c.albi_project_id && (!c.email || !c.phone)) {
      var mine = cur;
      $('jgrv-hint').textContent = 'Checking Albi…';
      albiContact(c.albi_project_id).then(function (a) {
        if (cur !== mine) return;
        var e = $('jgrv-to'), p = $('jgrv-phone');
        if (a && a.email && !e.value) e.value = a.email;
        if (a && a.phone && !p.value) p.value = a.phone;
        $('jgrv-hint').textContent = e.value ? '' : 'No email in Albi for this customer.';
      });
    } else if (!c.email) $('jgrv-hint').textContent = 'No email on file for this customer.';
  }

  async function send() {
    var s = cur; if (!s || s.busy) return;
    var c = s.c, email = s.channel === 'email', msg = $('jgrv-msg').value.trim();
    var mail = $('jgrv-to').value.trim(), phone = $('jgrv-phone').value.trim();
    if (email && !goodEmail(mail)) return problem('Enter a valid email address.');
    if (!email && !e164(phone)) return problem('Enter a 10-digit phone number.');
    if (!msg) return problem('Enter a message.');
    var b = $('jgrv-send'), label = b.textContent;
    s.busy = true; b.disabled = $('jgrv-x').disabled = true; b.textContent = 'Sending…'; problem('');
    try {
      if (c.isNew && !c.saved) {
        await api('review_requests', { token: c.token, project_id: c.project_id || null, job_id: c.job_id || null, job_name: c.customer_name || null, customer_name: c.customer_name || null,
          customer_phone: phone || null, customer_email: mail || null, location: c.location, review_url: LISTING[c.location], sender_name: c.sender_name, sender_id: c.sender_id || null,
          sender_role: c.sender_role || null, albi_project_id: c.albi_project_id || null, channel: email ? 'email' : 'sms', status: 'sent' }, 'return=minimal');
        c.saved = true;   // a retry after a failed send must not create a second request
      }
      if (email) await sendEmail(c, mail, msg, LINK + c.token); else await sendText(c, e164(phone), msg, LINK + c.token);
    } catch (e) {
      s.busy = false; b.disabled = $('jgrv-x').disabled = false; b.textContent = label;
      return problem(e.message || 'Could not send. Try again.');
    }
    var recorded = true;
    if (!c.isNew) await api('rpc/review_mark_resent', { p_request: c.id, p_channel: s.channel, p_phone: phone || null, p_email: mail || null }).catch(function (e) { recorded = false; console.error('resend not recorded:', e.message); });
    logIt(c, s.channel);
    close();
    say(recorded ? '⭐ Review request ' + (email ? 'emailed' : 'texted') + ' to ' + (c.customer_name || 'the customer') : 'Sent, but the date did not save. Do not send it again.');
    if (s.opts.done) s.opts.done();
  }

  window.JGReviews = {
    resend: async function (id, opts) {
      try {
        var rows = await api('rpc/review_contact', { p_request: id });
        var c = rows && rows[0];
        if (!c) return say('That request was not found');
        if (c.verified) return say('This customer already left a verified review');
        c.id = id; show(c, opts);
      } catch (e) { say(e.message); }
    },
    create: function (c, opts) { c.isNew = true; c.token = newToken(); show(c, opts); }
  };
})();
