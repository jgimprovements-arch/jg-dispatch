/**
 * JG Platform - AI calls  (jg-ai.js v2)
 *
 * The Claude API key is NOT in the browser. Pages call JGAI.send(body), which goes
 * to the jg-anthropic-proxy Worker with the employee's verified Google sign-in. The
 * Worker checks that sign-in and adds the key on the server.
 *
 * Load it right after jg-session.js on pages that use AI.
 */
(function () {
  'use strict';
  if (window.JGAI) return;

  var ENDPOINT = 'https://jg-anthropic-proxy.josh-70f.workers.dev';
  var SIGN_IN = 'Sign out and sign in again with Google to use the AI tools.';

  // Older versions kept the key in the browser. Clear any copy left behind.
  ['jg_key', 'jg_dispatch_api_key'].forEach(function (k) {
    try { localStorage.removeItem(k); } catch (e) {}
  });

  // The verified session's token, refreshed first if it is about to expire.
  function token() {
    if (!window.JGSession) return Promise.resolve(null);
    return JGSession.status().then(function (s) {
      if (!s.verified) return null;
      var saved = JSON.parse(localStorage.getItem('jg_sb_session') || 'null');
      return (saved && saved.access_token) || null;
    }).catch(function () { return null; });
  }

  // Tell the page when someone finishes a Google sign-in without a reload.
  var waiting = [];
  if (window.JGSession) {
    var capture = JGSession.capture;
    JGSession.capture = function (response) {
      var out = capture(response);
      JGSession.status().catch(function () {}).then(function () { waiting.forEach(function (f) { f(); }); });
      return out;
    };
  }

  function jsonResponse(status, body) {
    return new Response(JSON.stringify(body), { status: status, headers: { 'Content-Type': 'application/json' } });
  }
  function failed(status, message) {
    return jsonResponse(status, { type: 'error', error: { type: 'jg_ai', message: message } });
  }

  // Claude's answer arrives in pieces. Put them back together as one message.
  async function collect(res) {
    var reader = res.body.getReader(), decoder = new TextDecoder();
    var buffer = '', msg = null, finished = false;

    function handle(line) {
      if (line.indexOf('data:') !== 0) return;
      var ev = JSON.parse(line.slice(5));
      if (ev.type === 'message_start') msg = ev.message;
      else if (ev.type === 'content_block_start') msg.content[ev.index] = ev.content_block;
      else if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') msg.content[ev.index].text += ev.delta.text;
      else if (ev.type === 'message_delta') { Object.assign(msg, ev.delta); Object.assign(msg.usage || {}, ev.usage); }
      else if (ev.type === 'message_stop') finished = true;
      else if (ev.type === 'error') throw new Error((ev.error && ev.error.message) || 'Claude stopped early.');
    }

    try {
      for (;;) {
        var part = await reader.read();
        buffer += part.done ? decoder.decode() : decoder.decode(part.value, { stream: true });
        var lines = buffer.split(/\r?\n/);
        buffer = lines.pop();
        lines.forEach(handle);
        if (part.done) break;
      }
      if (buffer) handle(buffer);
    } catch (e) {
      return failed(502, 'The AI answer was cut off: ' + e.message + ' Please run it again.');
    }
    if (!finished) return failed(502, 'The AI answer was cut off. Please run it again.');
    return jsonResponse(200, msg);
  }

  window.JGAI = {
    endpoint: ENDPOINT,
    // True when this person's sign-in can use the AI tools.
    ready: function () { return token().then(Boolean); },
    // Headers for a page that makes the call itself (wo-builder-parser.js).
    headers: function () {
      return token().then(function (t) {
        if (!t) throw new Error(SIGN_IN);
        return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t };
      });
    },
    // Same request body and same kind of Response as calling Claude directly.
    send: async function (body) {
      var t = await token();
      if (!t) return failed(401, SIGN_IN);
      var res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        body: JSON.stringify(Object.assign({}, body, { stream: true }))
      });
      return res.ok ? collect(res) : res;
    },
    // Runs f after a Google sign-in on this page.
    onSignIn: function (f) { waiting.push(f); },
    // Opens this page's Google sign-in box.
    signIn: function () {
      ['jg_platform_user', 'jg_platform_exp'].forEach(function (k) { localStorage.removeItem(k); });
      if (window.JGSession) JGSession.signOut();
      var box = document.getElementById('jg-login');
      if (box) box.style.display = 'flex'; else location.href = 'hub.html';
    }
  };
})();
