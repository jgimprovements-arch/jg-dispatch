/**
 * JG Platform — Unified Auth
 * ==========================
 * Single source of truth for authentication across the platform.
 *
 *   Google sign-in only — @jg-restoration.com OR any email in employees table.
 *   (Email + password was removed 2026-12-31: it never creates the verified
 *   database session that jg-session.js sets up from a Google sign-in.)
 *
 * HOW TO USE:
 *   Just add <script src="auth.js"></script> to any page that has a login box
 *   with id="jg-login". Everything else works automatically:
 *
 *   - Overrides the existing jgGoogleCb() function with a stricter version
 *     that checks the employees table whitelist
 *   - Sets jg_platform_user / jg_platform_exp in localStorage on success
 *     (same keys every page already reads)
 *
 * EXISTING PAGE CODE IS UNTOUCHED. Pages still call jgCheckAuth() and friends
 * exactly as before — they just now get the improved behavior automatically.
 */
(function(){
  'use strict';

  var SB_URL = 'https://nuykvchgecpiuikoerze.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im51eWt2Y2hnZWNwaXVpa29lcnplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNjM3ODYsImV4cCI6MjA5MTgzOTc4Nn0.39hZ8DdjT_0iFJXPeAL2FXUSLw8FZBirDVzxZTO1W9s';
  var JG_KEY = 'jg_platform_user';
  var JG_EXP = 'jg_platform_exp';

  // ── HELPERS ──
  function showErr(msg){
    var e = document.getElementById('jg-login-err');
    if (e) { e.textContent = msg; e.style.color = '#c0392b'; }
  }
  function clearErr(){ showErr(''); }

  async function checkEmployee(email){
    // Returns the employee record if they exist AND active, else null.
    // Checks BOTH `email` (work/company) and `personal_email` columns so
    // employees can sign in with either their JG address or personal Gmail.
    try {
      var e = encodeURIComponent(email.toLowerCase());
      // PostgREST `or` filter matches either column
      var filter = 'or=(email.eq.' + e + ',personal_email.eq.' + e + ')';
      var r = await fetch(SB_URL + '/rest/v1/employees?' + filter + '&select=id,name,role,market,active,pending_approval,email,personal_email', {
        headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY }
      });
      if (!r.ok) return null;
      var rows = await r.json();
      return rows && rows[0] ? rows[0] : null;
    } catch(e) { return null; }
  }

  function setSession(user){
    localStorage.setItem(JG_KEY, JSON.stringify(user));
    localStorage.setItem(JG_EXP, String(Date.now() + 43200000)); // 12 hours
  }

  // ── OVERRIDE jgGoogleCb ──
  // Every page defines its own jgGoogleCb to handle Google Sign-In. We override
  // it with a stricter version that validates against the employees table.
  // Called by Google Identity Services after user picks an account.
  window.jgGoogleCb = async function(response){
    clearErr();
    try {
      var payload = JSON.parse(atob((window.JGSession?JGSession.capture(response):response.credential).split('.')[1]));
      var email = (payload.email || '').toLowerCase();
      if (!email) { showErr('Sign-in failed — no email returned.'); return; }

      var isJGDomain = email.endsWith('@jg-restoration.com');

      // If NOT a JG email, must exist in employees roster
      if (!isJGDomain) {
        var emp = await checkEmployee(email);
        if (!emp) {
          showErr('Your email is not authorized. Contact the office at (920) 428-4200.');
          return;
        }
        if (emp.active === false && !emp.pending_approval) {
          showErr('Your account has been disabled. Contact the office at (920) 428-4200.');
          return;
        }
        // Note: we let pending_approval users through — hub.html shows them the pending screen
      }

      var user = {
        name: payload.name || payload.given_name || email.split('@')[0],
        email: email,
        picture: payload.picture || '',
        auth_method: 'google'
      };
      setSession(user);

      // Check for ?return= redirect param (used by sales_app → sales.html flow)
      var ret = new URLSearchParams(window.location.search).get('return');
      if (ret && ret.indexOf('jgimprovements-arch.github.io') !== -1) {
        window.location.replace(ret);
        return;
      }

      // Hide login — reload triggers each page's own auth flow to pick up the session
      window.location.reload();
    } catch(e) {
      showErr('Sign-in failed — ' + (e.message || 'please try again'));
    }
  };

  // ── PUBLIC API ──
  window.JGAuth = {
    check: async function(email){ return await checkEmployee(email); },
    signOut: function(){
      localStorage.removeItem(JG_KEY);
      localStorage.removeItem(JG_EXP);
      window.location.reload();
    },
    user: function(){
      try { return JSON.parse(localStorage.getItem(JG_KEY)||'null'); } catch(e) { return null; }
    }
  };
})();
