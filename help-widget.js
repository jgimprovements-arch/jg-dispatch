/**
 * JG Restoration — Help & Feedback Widget
 * =======================================
 * Floating "?" button on every page. Opens a panel with:
 *   1. A link to the full training guide (guide.html)
 *   2. A "Report an issue / request a change" form that reaches Josh
 *
 * HOW TO LOAD (one line, already cascades to every page via sidebar.js):
 *   <script src="help-widget.js"></script>
 *
 * CONFIG (two values, set once below):
 *   FEEDBACK_HOOK  – your Zapier catch-hook URL (routes the message to Josh's inbox).
 *   CONTACT_EMAIL  – only used as a backup if the hook ever fails: the form then
 *                    opens the user's own mail app addressed here. Replace the
 *                    placeholder with the address you want backups to go to.
 */
(function () {
  'use strict';
  if (window.__jgHelpLoaded) return;
  window.__jgHelpLoaded = true;

  // ─────────── CONFIG ───────────
  var CFG = {
    // Page-aware guide: the dispatch board (index.html) opens its own guide;
    // every other page opens the rebuild training guide. Override anywhere with
    // window.JG_GUIDE_URL before this script loads.
    guideUrl: window.JG_GUIDE_URL || (pageName() === 'index.html' ? 'dispatch-guide.html' : 'guide.html'),
    feedbackHook: window.JG_FEEDBACK_HOOK || 'https://hooks.zapier.com/hooks/catch/12653197/MWTgJbtNwuvChV79/',
    fallbackEmail: window.JG_FEEDBACK_EMAIL || '__CONTACT_EMAIL__', // ← backup inbox (replace placeholder)
    token: 'jg-platform-feedback'
  };

  // ─────────── SCREENSHOT UPLOAD (public anon config, same as the app) ───────────
  var SB_URL = 'https://nuykvchgecpiuikoerze.supabase.co';
  var SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im51eWt2Y2hnZWNwaXVpa29lcnplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNjM3ODYsImV4cCI6MjA5MTgzOTc4Nn0.39hZ8DdjT_0iFJXPeAL2FXUSLw8FZBirDVzxZTO1W9s';
  var _sbPromise = null;
  function getSB() {
    if (_sbPromise) return _sbPromise;
    _sbPromise = import('https://esm.sh/@supabase/supabase-js@2')
      .then(function (m) { return m.createClient(SB_URL, SB_ANON); });
    return _sbPromise;
  }
  // Uploads the attached image to the shared documents bucket and returns a public URL.
  function uploadScreenshot(file) {
    return getSB().then(function (sb) {
      var safe = (file.name || 'screenshot.png').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
      var path = 'feedback/' + Date.now() + '-' + safe;
      return sb.storage.from('rebuild-documents')
        .upload(path, file, { contentType: file.type || 'image/png', upsert: false })
        .then(function (up) {
          if (up.error) throw up.error;
          return sb.storage.from('rebuild-documents').getPublicUrl(path).data.publicUrl;
        });
    });
  }

  // ─────────── CURRENT USER (same source as sidebar.js) ───────────
  function getUser() {
    try {
      var c = localStorage.getItem('jg_platform_user');
      if (c) return JSON.parse(c);
    } catch (e) {}
    return window.JG_USER || window._user || null;
  }
  function userLabel() {
    var u = getUser();
    if (!u) return '';
    return (u.name || u.given_name || '') + (u.email ? ' <' + u.email + '>' : '');
  }
  function pageName() {
    var p = window.location.pathname;
    var f = p.substring(p.lastIndexOf('/') + 1) || 'index.html';
    return f.split('?')[0];
  }

  // ─────────── STYLES ───────────
  var CSS = `
#jg-help-fab{position:fixed;right:20px;bottom:20px;width:52px;height:52px;border-radius:50%;
  background:#e85d04;color:#fff;border:none;cursor:pointer;z-index:2147483000;
  box-shadow:0 6px 20px rgba(13,34,64,.28);font-size:24px;font-weight:700;line-height:1;
  display:flex;align-items:center;justify-content:center;transition:transform .15s,box-shadow .15s;
  font-family:'DM Sans',system-ui,sans-serif;}
#jg-help-fab:hover{transform:translateY(-2px) scale(1.04);box-shadow:0 10px 26px rgba(13,34,64,.36);}
#jg-help-fab.open{background:#0d2d5e;}
#jg-help-panel{position:fixed;right:20px;bottom:84px;width:360px;max-width:calc(100vw - 32px);
  background:#fff;border-radius:16px;z-index:2147483000;overflow:hidden;
  box-shadow:0 18px 50px rgba(13,34,64,.30);border:1px solid #e4e8ef;
  font-family:'DM Sans',system-ui,sans-serif;color:#1a2230;
  transform:translateY(12px) scale(.98);opacity:0;pointer-events:none;transition:all .18s cubic-bezier(.4,0,.2,1);}
#jg-help-panel.open{transform:none;opacity:1;pointer-events:auto;}
#jg-help-panel .hp-head{background:linear-gradient(120deg,#0d2d5e,#13325c);color:#fff;padding:16px 18px;}
#jg-help-panel .hp-head h3{margin:0;font-size:16px;font-weight:700;}
#jg-help-panel .hp-head p{margin:3px 0 0;font-size:12px;color:#cfdcef;}
#jg-help-panel .hp-body{padding:16px 18px 18px;max-height:min(70vh,560px);overflow-y:auto;}
#jg-help-panel .hp-guide{display:flex;align-items:center;gap:10px;width:100%;text-decoration:none;
  background:#f6f8fb;border:1px solid #e4e8ef;border-radius:11px;padding:12px 14px;color:#0d2d5e;
  font-weight:600;font-size:14px;margin-bottom:16px;transition:background .15s;}
#jg-help-panel .hp-guide:hover{background:#eef3fb;}
#jg-help-panel .hp-guide .ic{font-size:20px;}
#jg-help-panel .hp-guide .ar{margin-left:auto;color:#5a6679;font-weight:700;}
#jg-help-panel .hp-lbl{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;
  color:#5a6679;margin:0 0 7px;}
#jg-help-panel .hp-ctx{font-size:12px;color:#5a6679;background:#f6f8fb;border-radius:8px;
  padding:7px 10px;margin:0 0 10px;border:1px solid #eef0f4;}
#jg-help-panel .hp-ctx b{color:#1a2230;}
#jg-help-panel textarea{width:100%;box-sizing:border-box;border:1px solid #d7dce6;border-radius:10px;
  padding:10px 12px;font:inherit;font-size:14px;resize:vertical;min-height:92px;color:#1a2230;}
#jg-help-panel textarea:focus{outline:none;border-color:#e85d04;box-shadow:0 0 0 3px rgba(232,93,4,.12);}
#jg-help-panel .hp-attach-row{display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap;}
#jg-help-panel .hp-attach-btn{display:inline-flex;align-items:center;gap:6px;background:#f6f8fb;border:1px solid #d7dce6;
  border-radius:9px;padding:8px 12px;font-size:13px;font-weight:600;color:#0d2d5e;cursor:pointer;}
#jg-help-panel .hp-attach-btn:hover{background:#eef3fb;}
#jg-help-panel .hp-attach-name{font-size:12px;color:#5a6679;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:150px;}
#jg-help-panel .hp-attach-tip{font-size:11px;color:#8b94a5;margin:6px 0 0;}
#jg-help-panel .hp-thumb-wrap{position:relative;margin-top:8px;display:none;}
#jg-help-panel .hp-thumb{max-width:100%;max-height:120px;border-radius:9px;border:1px solid #e4e8ef;display:block;}
#jg-help-panel .hp-thumb-x{position:absolute;top:-8px;right:-8px;width:22px;height:22px;border-radius:50%;
  background:#0d2d5e;color:#fff;border:2px solid #fff;cursor:pointer;font-size:14px;line-height:1;
  display:flex;align-items:center;justify-content:center;padding:0;}
#jg-help-panel .hp-send{margin-top:10px;width:100%;background:#e85d04;color:#fff;border:none;border-radius:10px;
  padding:11px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;transition:background .15s;}
#jg-help-panel .hp-send:hover{background:#cf5103;}
#jg-help-panel .hp-send:disabled{background:#f0a877;cursor:default;}
#jg-help-panel .hp-note{font-size:11px;color:#8b94a5;margin:9px 0 0;text-align:center;}
#jg-help-panel .hp-msg{font-size:13px;border-radius:9px;padding:10px 12px;margin-top:10px;display:none;}
#jg-help-panel .hp-msg.ok{display:block;background:#eafaf0;border:1px solid #bfe9cf;color:#1f7a44;}
#jg-help-panel .hp-msg.err{display:block;background:#fdf1f1;border:1px solid #f3cccc;color:#a33;}
@media(max-width:560px){
  #jg-help-panel{right:8px;left:8px;width:auto;bottom:80px;}
}
`;

  // ─────────── BUILD ───────────
  // ─────────── ATTACHMENT STATE (file-pick or paste) ───────────
  var _attachment = null;
  function setAttachment(file) {
    if (!file) return;
    _attachment = file;
    var nameEl = document.getElementById('hp-file-name');
    var wrap = document.getElementById('hp-thumb-wrap');
    var thumb = document.getElementById('hp-thumb');
    if (nameEl) nameEl.textContent = file.name || 'pasted image';
    if (wrap && thumb) {
      var rd = new FileReader();
      rd.onload = function (e) { thumb.src = e.target.result; wrap.style.display = 'inline-block'; };
      rd.readAsDataURL(file);
    }
  }
  function clearAttachment() {
    _attachment = null;
    var fi = document.getElementById('hp-file'); if (fi) fi.value = '';
    var nm = document.getElementById('hp-file-name'); if (nm) nm.textContent = '';
    var wr = document.getElementById('hp-thumb-wrap'); if (wr) wr.style.display = 'none';
    var th = document.getElementById('hp-thumb'); if (th) th.src = '';
  }

  function build() {
    if (!document.getElementById('jg-help-css')) {
      var st = document.createElement('style');
      st.id = 'jg-help-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }

    var fab = document.createElement('button');
    fab.id = 'jg-help-fab';
    fab.setAttribute('aria-label', 'Help & feedback');
    fab.innerHTML = '?';
    document.body.appendChild(fab);

    var panel = document.createElement('div');
    panel.id = 'jg-help-panel';
    panel.innerHTML =
      '<div class="hp-head"><h3>Help &amp; Feedback</h3>' +
      '<p>Look up how a page works, or flag something for Josh.</p></div>' +
      '<div class="hp-body">' +
        '<a class="hp-guide" href="' + CFG.guideUrl + '" target="_blank" rel="noopener">' +
          '<span class="ic">📘</span><span>Open the training guide</span><span class="ar">↗</span></a>' +
        '<p class="hp-lbl">Report an issue / request a change</p>' +
        '<div class="hp-ctx">About this page: <b id="hp-page"></b></div>' +
        '<textarea id="hp-text" placeholder="What\'s wrong, or what would you like changed? Be specific — e.g. ‘the margin tile shows the wrong number on split trades.’"></textarea>' +
        '<div class="hp-attach-row">' +
          '<label class="hp-attach-btn" for="hp-file">📎 Attach / paste a screenshot</label>' +
          '<input type="file" id="hp-file" accept="image/*" style="position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;">' +
          '<span class="hp-attach-name" id="hp-file-name"></span>' +
        '</div>' +
        '<p class="hp-attach-tip">Take a screenshot (⊞ Win+Shift+S · Mac ⌘⇧4), then <b>paste it right into the box above</b> (Ctrl/Cmd+V) — or use Attach.</p>' +
        '<div class="hp-thumb-wrap" id="hp-thumb-wrap">' +
          '<img class="hp-thumb" id="hp-thumb" alt="screenshot preview">' +
          '<button type="button" class="hp-thumb-x" id="hp-file-clear" title="Remove screenshot">&times;</button>' +
        '</div>' +
        '<button class="hp-send" id="hp-send">Send to Josh</button>' +
        '<div class="hp-msg" id="hp-result"></div>' +
        '<p class="hp-note">Goes straight to Josh so he can make the edit.</p>' +
      '</div>';
    document.body.appendChild(panel);

    document.getElementById('hp-page').textContent = (document.title || pageName());

    function toggle(open) {
      var isOpen = (open === undefined) ? !panel.classList.contains('open') : open;
      panel.classList.toggle('open', isOpen);
      fab.classList.toggle('open', isOpen);
      fab.innerHTML = isOpen ? '&times;' : '?';
      if (isOpen) setTimeout(function(){ var t=document.getElementById('hp-text'); if(t) t.focus(); }, 180);
    }
    fab.addEventListener('click', function(){ toggle(); });
    document.addEventListener('keydown', function(e){ if(e.key==='Escape') toggle(false); });

    document.getElementById('hp-send').addEventListener('click', submit);

    // Screenshot: pick a file…
    var fileInput = document.getElementById('hp-file');
    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (f) setAttachment(f); else clearAttachment();
    });
    document.getElementById('hp-file-clear').addEventListener('click', clearAttachment);

    // …or paste a screenshot straight into the message box (Ctrl/Cmd+V).
    var ta = document.getElementById('hp-text');
    ta.addEventListener('paste', function (e) {
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image') === 0) {
          var blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault(); // keep the raw image data out of the textarea
            var named = blob;
            try { named = new File([blob], 'pasted-screenshot.png', { type: blob.type || 'image/png' }); } catch (err) {}
            setAttachment(named);
          }
          return;
        }
      }
    });
  }

  // ─────────── SUBMIT ───────────
  function submit() {
    var btn = document.getElementById('hp-send');
    var ta = document.getElementById('hp-text');
    var res = document.getElementById('hp-result');
    var msg = (ta.value || '').trim();
    res.className = 'hp-msg';
    if (msg.length < 4) {
      res.className = 'hp-msg err';
      res.textContent = 'Please add a little more detail first.';
      return;
    }
    btn.disabled = true; btn.textContent = 'Sending…';

    // If a screenshot is attached (pasted or picked), upload it first, then send with its URL.
    var file = _attachment;
    if (file) {
      btn.textContent = 'Uploading screenshot…';
      uploadScreenshot(file)
        .then(function (url) { send(url); })
        .catch(function (e) { console.warn('[help] screenshot upload failed:', e); send(''); });
    } else {
      send('');
    }

    function send(screenshotUrl) {
      btn.textContent = 'Sending…';
      var payload = {
        token: CFG.token,
        page: pageName(),
        pageTitle: document.title || '',
        url: window.location.href,
        user: userLabel(),
        message: msg,
        screenshotUrl: screenshotUrl || '',
        userAgent: navigator.userAgent,
        submittedAt: new Date().toISOString()
      };

      var hookSet = CFG.feedbackHook && CFG.feedbackHook.indexOf('__FEEDBACK_HOOK__') === -1;
      var emailSet = CFG.fallbackEmail && CFG.fallbackEmail.indexOf('__CONTACT_EMAIL__') === -1;

      function clearAttach() { clearAttachment(); }
      function ok() {
        res.className = 'hp-msg ok';
        res.textContent = screenshotUrl
          ? 'Sent with screenshot — thanks. Josh will take a look.'
          : 'Sent — thanks. Josh will take a look.';
        ta.value = ''; clearAttach();
        btn.disabled = false; btn.textContent = 'Send to Josh';
        setTimeout(function(){ res.className='hp-msg'; }, 6000);
      }
      function fallbackMailto() {
        if (!emailSet) {
          res.className = 'hp-msg err';
          res.textContent = screenshotUrl
            ? 'Message couldn’t send, but your screenshot uploaded. Please try again.'
            : 'Could not send right now. Please try again shortly.';
          btn.disabled = false; btn.textContent = 'Send to Josh';
          return;
        }
        var subject = 'Platform feedback: ' + payload.page;
        var body = payload.message + '\n\n— — —\nPage: ' + payload.pageTitle + ' (' + payload.page + ')\n' +
                   'URL: ' + payload.url + '\nFrom: ' + (payload.user || 'unknown') +
                   (payload.screenshotUrl ? '\nScreenshot: ' + payload.screenshotUrl : '') +
                   '\nAt: ' + payload.submittedAt;
        window.location.href = 'mailto:' + CFG.fallbackEmail +
          '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        res.className = 'hp-msg ok';
        res.textContent = 'Opening your email to send it…';
        btn.disabled = false; btn.textContent = 'Send to Josh';
      }

      if (!hookSet) { fallbackMailto(); return; }

      // no-cors + no JSON content-type header avoids the CORS preflight that
      // Zapier catch hooks reject (same pattern as the app's other hooks). The
      // response is opaque, so a resolved promise = delivered, reject = network fail.
      fetch(CFG.feedbackHook, {
        method: 'POST',
        mode: 'no-cors',
        body: JSON.stringify(payload)
      }).then(function(){ ok(); }).catch(function(){ fallbackMailto(); });
    }
  }

  // ─────────── INIT ───────────
  function init(){ build(); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }

  window.JGHelp = { open: function(){ var f=document.getElementById('jg-help-fab'); if(f) f.click(); } };
})();
