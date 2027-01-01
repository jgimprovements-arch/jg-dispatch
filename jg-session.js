/**
 * JG Platform - verified database session  (jg-session.js v1)
 *
 * Google sign-in used to happen only in the browser, so the database could not
 * tell staff from strangers. This script trades the Google sign-in for a real
 * Supabase session and sends it with every database and file-storage call.
 *
 * Load it as the FIRST script on every staff page. Do NOT load it on pages that
 * customers, subs or vendors open from a link.
 *
 * TRANSITION MODE: if there is no session, or the database rejects it, the call
 * goes out with the public key exactly as before. Set FALLBACK to false only
 * when every staff member has a verified session.
 */
(function () {
  'use strict';
  if (window.JGSession) return;

  var FALLBACK = true;
  var SB_URL = 'https://nuykvchgecpiuikoerze.supabase.co';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im51eWt2Y2hnZWNwaXVpa29lcnplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNjM3ODYsImV4cCI6MjA5MTgzOTc4Nn0.39hZ8DdjT_0iFJXPeAL2FXUSLw8FZBirDVzxZTO1W9s';
  var KEY = 'jg_sb_session';
  var PENDING = 'jg_sb_pending';
  var USER_KEYS = ['jg_platform_user', 'jg_tc_user'];
  var realFetch = window.fetch.bind(window);

  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function lower(v) { return String(v || '').trim().toLowerCase(); }

  // Who the page believes is signed in (null after sign-out).
  function pageEmail() {
    for (var i = 0; i < USER_KEYS.length; i++) {
      var u = read(USER_KEYS[i]);
      if (u && u.email) return lower(u.email);
    }
    return null;
  }

  function authCall(grant, body) {
    var stop = window.AbortController ? new AbortController() : null;
    var timer = stop && setTimeout(function () { stop.abort(); }, 8000);
    return realFetch(SB_URL + '/auth/v1/token?grant_type=' + grant, {
      method: 'POST',
      headers: { apikey: ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: stop ? stop.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.ok && d.access_token) {
          var s = {
            access_token: d.access_token,
            refresh_token: d.refresh_token,
            expires_at: Date.now() + (d.expires_in || 3600) * 1000,
            email: lower(d.user && d.user.email)
          };
          write(KEY, s);
          return s;
        }
        var e = new Error(d.error_description || d.msg || ('sign-in service ' + r.status));
        e.rejected = r.status >= 400 && r.status < 500 && r.status !== 429;
        throw e;
      });
    }).finally(function () { if (timer) clearTimeout(timer); });
  }

  // One exchange or refresh at a time, across tabs.
  var busy = null;
  function once(work) {
    if (busy) return busy;
    var run = (navigator.locks && navigator.locks.request)
      ? navigator.locks.request('jg-sb-session', work)
      : Promise.resolve().then(work);
    busy = run.catch(function (e) {
      console.warn('[jg-session]', e && e.message);
      return null;
    }).then(function (s) { busy = null; return s; });
    return busy;
  }

  function exchangePending() {
    return once(function () {
      var p = read(PENDING);
      if (!p) return read(KEY);
      if (Date.now() - p.at > 50 * 60000) { drop(PENDING); return null; }
      return authCall('id_token', { provider: 'google', id_token: p.token }).then(function (s) {
        drop(PENDING);
        return s;
      }, function (e) {
        if (e.rejected) drop(PENDING);
        throw e;
      });
    });
  }

  function refresh() {
    return once(function () {
      var s = read(KEY);
      if (!s) return null;
      if (s.expires_at - Date.now() > 60000) return s;   // another tab already did it
      return authCall('refresh_token', { refresh_token: s.refresh_token }).catch(function (e) {
        if (e.rejected) drop(KEY);
        throw e;
      });
    });
  }

  function current() {
    if (read(PENDING)) return exchangePending();
    var s = read(KEY);
    if (!s) return Promise.resolve(null);
    var who = pageEmail();
    if (who && s.email && who !== s.email) { drop(KEY); return Promise.resolve(null); }
    if (s.expires_at - Date.now() > 60000) return Promise.resolve(s);
    return refresh();
  }

  // Never hold a page up for long: after 5 seconds carry on without the session.
  function currentSoon() {
    return Promise.race([current(), new Promise(function (ok) { setTimeout(function () { ok(null); }, 5000); })]);
  }

  function isDenied(res, url) {
    if (res.status === 401 || res.status === 403) return Promise.resolve(true);
    // Storage reports a blocked upload as 400 with the real code in the body.
    if (res.status === 400 && url.indexOf('/storage/v1/') !== -1) {
      return res.clone().text().then(function (t) {
        return /row-level security|"statusCode":"?40[13]|jwt|unauthorized/i.test(t);
      }, function () { return false; });
    }
    return Promise.resolve(false);
  }

  window.fetch = function (input, init) {
    var isReq = typeof Request !== 'undefined' && input instanceof Request;
    var url = isReq ? input.url : String(input);
    if (url.indexOf(SB_URL + '/rest/v1/') !== 0 && url.indexOf(SB_URL + '/storage/v1/') !== 0) {
      return realFetch(input, init);
    }
    var headers = new Headers((init && init.headers) || (isReq ? input.headers : undefined));
    var auth = headers.get('Authorization');
    // Leave alone anything already carrying its own login.
    if (auth && auth !== 'Bearer ' + ANON) return realFetch(input, init);

    return currentSoon().then(function (s) {
      if (!s) return realFetch(input, init);
      var spare = isReq ? input.clone() : input;
      headers.set('Authorization', 'Bearer ' + s.access_token);
      if (!headers.has('apikey')) headers.set('apikey', ANON);
      return realFetch(input, Object.assign({}, init, { headers: headers })).then(function (res) {
        if (!FALLBACK) return res;
        return isDenied(res, url).then(function (denied) {
          if (!denied) return res;
          // Denied calls were never carried out, so repeating one is safe.
          console.warn('[jg-session] verified call denied, using public key:', res.status, url.split('?')[0]);
          if (res.status === 401) drop(KEY);
          return realFetch(spare, init);
        });
      });
    });
  };

  window.JGSession = {
    // Called by every Google sign-in handler. Returns the credential unchanged.
    // Saved first, so it survives handlers that reload the page straight away.
    capture: function (response) {
      try {
        drop(KEY);
        write(PENDING, { token: response.credential, at: Date.now() });
        exchangePending();
      } catch (e) { console.warn('[jg-session]', e); }
      return response.credential;
    },
    status: function () {
      return current().then(function (s) {
        return s ? { verified: true, email: s.email, expires: new Date(s.expires_at).toString() }
                 : { verified: false, email: pageEmail() };
      });
    },
    // The verified sign-in itself, for JG's own email and contact services. Null if not signed in.
    token: function () {
      return currentSoon().then(function (s) { return s ? s.access_token : null; }, function () { return null; });
    },
    signOut: function () { drop(KEY); drop(PENDING); }
  };

  // Signed out on another page: forget the database session too.
  if (!pageEmail() && !read(PENDING)) drop(KEY);
  else current();
})();
