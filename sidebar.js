/**
 * JG Restoration — Shared Sidebar
 * ================================
 * Single source of truth for the platform navigation.
 *
 * HOW TO USE: Add this ONE line to each page's <head> or before </body>:
 *   <script src="sidebar.js"></script>
 *
 * Then REMOVE the page's existing sidebar <style> and <nav id="jg-sidebar"> blocks.
 *
 * Auto-injects:
 *   - Sidebar CSS (scoped to #jg-sidebar)
 *   - Sidebar nav element
 *   - body padding-left to offset the collapsed rail
 *   - Active state for the current page
 *
 * To add/rename/remove menu items, edit the SIDEBAR_MENU array below.
 */
(function() {
  'use strict';

  // ── MENU DEFINITION ── single source of truth
  // key: the name used by the Access tab (Time Clock / Payroll), so changes there apply here.
  // allow: titles that may use the page when the Access tab has no setting for it.
  // main: titles that use it daily. Everyone else allowed finds it under "More".
  var PM = 'Project Manager', ALL = ['Technician', 'Carpenter', PM, 'Estimator', 'Sales', 'Payroll', 'Office', 'Admin'];
  var DESK = [PM, 'Estimator', 'Sales', 'Payroll', 'Office', 'Admin'];
  var SIDEBAR_MENU = [
    { label: 'My To-Dos',           icon: '✅',  url: 'todos.html',           key: 'todos',           allow: ALL,  main: ALL },
    { label: 'Dispatch',            icon: '📋',  url: 'index.html',           key: 'dispatch',        allow: [PM, 'Estimator', 'Office', 'Admin'], main: [PM, 'Estimator', 'Office', 'Admin'] },
    { label: 'Rebuild Projects',    icon: '🔨',  url: 'rebuild.html',         key: 'rebuild',         allow: [PM, 'Estimator', 'Office', 'Admin'], main: [PM, 'Estimator', 'Office', 'Admin'] },
    { label: 'Subcontractors',      icon: '🧰',  url: 'subs.html',            key: 'subs',            allow: [PM, 'Estimator', 'Office', 'Admin'], main: [PM] },
    { label: 'Time Clock / Payroll',icon: '⏱',  url: 'timeclock_admin.html', key: 'timeclock_admin', allow: [PM, 'Payroll', 'Office', 'Admin'], main: [PM, 'Payroll', 'Office', 'Admin'], always: [PM, 'Payroll'] },
    { label: 'Clock In/Out',        icon: '🕐',  url: 'timeclock.html',       key: 'timeclock',       allow: ALL,  main: ['Technician', 'Carpenter', PM, 'Estimator', 'Sales', 'Payroll', 'Office'], always: ALL },
    { label: 'Sales Dashboard',     icon: '📈',  url: 'sales.html',           key: 'sales',           allow: DESK, main: ['Sales', 'Admin'], always: ['Sales'] },
    { label: 'Contacts',            icon: '📇',  url: 'contacts.html',        key: 'contacts',        allow: ALL,  main: ALL },
    { label: 'Admin Panel',         icon: '🛡',  url: 'admin.html',           key: 'admin',           allow: ['Admin'], main: ['Admin'] },
    { label: 'Fleet',               icon: '🚐',  url: 'vehicles.html',        key: 'fleet',           allow: [PM, 'Office', 'Admin'], main: [] },
    { label: 'Time Reports',        icon: '📊',  url: 'time_reports.html',    key: 'time_reports',    allow: [PM, 'Office', 'Admin'], main: ['Payroll'] },
    { label: 'QA Review',           icon: '🔍',  url: 'qa.html',              key: 'qa',              allow: [PM, 'Estimator', 'Office', 'Admin'], main: [], group: 'ai' },
    { label: 'Adjuster Rebuttal',   icon: '⚖️',  url: 'adjuster.html',        key: 'adjuster',        allow: [PM, 'Estimator', 'Office', 'Admin'], main: ['Estimator'], group: 'ai' },
    { label: 'Recon Estimate',      icon: '🏗️',  url: 'recon.html',           key: 'recon',           allow: [PM, 'Estimator', 'Admin'], main: ['Estimator'], group: 'ai' },
    { label: 'Adjuster Intel',      icon: '🧠',  url: 'intelligence.html',    key: 'intelligence',    allow: [PM, 'Estimator', 'Office', 'Admin'], main: [], group: 'ai' },
    { label: 'PM Performance',      icon: '🏆',  url: 'pm_dashboard.html',    key: 'pm_dashboard',    allow: [PM, 'Office', 'Admin'], main: [] },
    { label: 'Job Showcase',        icon: '🗺',  url: 'showcase.html',        key: 'showcase',        allow: [PM, 'Sales', 'Office', 'Admin'], main: ['Office', 'Admin'], officeOnly: true }
  ];
  // group 'ai': these pages share one menu item, AI Tools, and show each other as tabs across the top.
  // Each page keeps its own key, so the Access tab still decides page by page who gets which tab.
  var AI_TOOLS = { label: 'AI Tools', icon: '🤖' };
  // officeOnly: platform menu only. Left out of the Time Clock page and anything opened as a phone app.
  var IN_APP = /\/timeclock\.html$/.test(location.pathname) || navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (IN_APP) SIDEBAR_MENU = SIDEBAR_MENU.filter(function (m) { return !m.officeOnly; });

  // ── WHO SEES WHAT ──
  // This only tidies the menu. It is not a lock: each page still does its own checks.
  var SB = 'https://nuykvchgecpiuikoerze.supabase.co/rest/v1/';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im51eWt2Y2hnZWNwaXVpa29lcnplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNjM3ODYsImV4cCI6MjA5MTgzOTc4Nn0.39hZ8DdjT_0iFJXPeAL2FXUSLw8FZBirDVzxZTO1W9s';
  var ADMIN_EMAILS = ['josh@jg-restoration.com', 'josh.greil@jg-restoration.com', 'lisa@jg-restoration.com', 'jgimprovements@gmail.com'];
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function myEmail() { var u = read('jg_platform_user') || read('jg_tc_user'); return u && u.email ? String(u.email).toLowerCase() : ''; }
  function profile() { var p = read('jg_menu_profile'); return p && p.email === myEmail() && p.roles && p.roles.length ? p : null; }
  function overlap(a, b) { return (a || []).some(function (x) { return (b || []).indexOf(x) !== -1; }); }

  // Returns { main, more, ai }. When we don't know who this is, show everything rather than hide work.
  // ai: the AI pages this person may use. They become one AI Tools item, where the first of them would have been.
  function menuFor(p) {
    var ai = [], group = null;
    if (!p) { ai = SIDEBAR_MENU.filter(function (m) { return m.group === 'ai'; }); return { main: SIDEBAR_MENU.filter(function (m) { return m.group !== 'ai' || m === ai[0]; }).map(function (m) { return m === ai[0] ? aiItem(ai) : m; }), more: [], ai: ai }; }
    var set = p.settings || {}, extra = set['_emp_' + p.id] || [], deny = set['_deny_' + p.id] || [];
    var out = { main: [], more: [], ai: ai }, order = [];
    SIDEBAR_MENU.forEach(function (m) {
      if (deny.indexOf(m.key) !== -1) return;
      var given = extra.indexOf(m.key) !== -1;
      if (!given && !overlap(p.roles, set[m.key] || m.allow) && !overlap(p.roles, m.always)) return;
      if (m.group === 'ai') {
        ai.push(m);
        if (!group) { group = {}; order.push({ item: group, main: false }); }
        if (overlap(p.roles, m.main)) order.filter(function (o) { return o.item === group; })[0].main = true;
        return;
      }
      order.push({ item: m, main: overlap(p.roles, m.main) });
    });
    order.forEach(function (o) { out[o.main ? 'main' : 'more'].push(o.item === group ? aiItem(ai) : o.item); });
    if (out.more.length === 1) { out.main = out.main.concat(out.more); out.more = []; }
    return out;
  }

  // AI Tools opens the tab this person used last, or their first one. On one of the tabs it points at that tab.
  function aiItem(ai) {
    var last = null; try { last = localStorage.getItem('jg_ai_tab'); } catch (e) {}
    var is = function (url) { return ai.filter(function (m) { return m.url === url; })[0]; }, go = is(currentFilename()) || is(last) || ai[0];
    return { label: AI_TOOLS.label, icon: AI_TOOLS.icon, url: go.url, urls: ai.map(function (m) { return m.url; }) };
  }

  function refreshProfile() {
    var email = myEmail(); if (!email) return;
    var h = { apikey: KEY, Authorization: 'Bearer ' + KEY }, e = encodeURIComponent(email);
    var get = function (path) { return fetch(SB + path, { headers: h }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
    Promise.all([
      get('employees?or=(email.eq.' + e + ',personal_email.eq.' + e + ')&select=id,role&limit=1'),
      get('access_settings?id=eq.current&select=settings').catch(function () { return []; })
    ]).then(function (d) {
      var emp = d[0] && d[0][0], roles = emp ? String(emp.role || '').split(',').map(function (r) { return r.trim(); }).filter(Boolean) : [];
      if (ADMIN_EMAILS.indexOf(email) !== -1 && roles.indexOf('Admin') === -1) roles.push('Admin');
      if (!roles.length) return;
      var next = JSON.stringify({ email: email, id: emp ? emp.id : null, roles: roles, settings: (d[1][0] && d[1][0].settings) || {} });
      if (next === localStorage.getItem('jg_menu_profile')) return;
      localStorage.setItem('jg_menu_profile', next);
      injectSidebar(); tryPopulateUser();
    }).catch(function () { /* keep the menu that is showing */ });
  }

  // ── CSS ── scoped to #jg-sidebar, platform styling
  var CSS = `
#jg-sidebar{position:fixed;left:0;top:0;bottom:0;width:48px;background:#0d2d5e;display:flex;flex-direction:column;z-index:90;box-shadow:2px 0 12px rgba(0,0,0,.15);transition:width .22s cubic-bezier(.4,0,.2,1);overflow:hidden;white-space:nowrap;font-family:'DM Sans',system-ui,sans-serif;}
#jg-sidebar:hover,#jg-sidebar.expanded{width:200px;z-index:200;box-shadow:4px 0 24px rgba(0,0,0,.3);overflow-y:auto;}
#jg-sidebar::-webkit-scrollbar{width:4px;}
#jg-sidebar::-webkit-scrollbar-thumb{background:rgba(255,255,255,.15);border-radius:2px;}
#jg-sidebar .sb-logo{padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.1);display:flex;align-items:center;min-height:52px;flex-shrink:0;}
#jg-sidebar .sb-logo img{height:28px;width:28px;object-fit:contain;flex-shrink:0;border-radius:4px;}
#jg-sidebar .sb-sec{font-size:9px;font-weight:700;color:rgba(255,255,255,.3);text-transform:uppercase;letter-spacing:.1em;padding:12px 14px 4px;font-family:monospace;opacity:0;transition:opacity .15s .1s;flex-shrink:0;}
#jg-sidebar:hover .sb-sec,#jg-sidebar.expanded .sb-sec{opacity:1;}
#jg-sidebar a.sb-lnk{display:flex;align-items:center;gap:10px;padding:9px 14px;font-size:12px;font-weight:500;color:rgba(255,255,255,.65);text-decoration:none;border-left:3px solid transparent;transition:all .15s;flex-shrink:0;}
#jg-sidebar a.sb-lnk:hover{background:rgba(255,255,255,.08);color:#fff;border-left-color:rgba(255,255,255,.3);}
#jg-sidebar a.sb-lnk.active{background:rgba(255,255,255,.12);color:#fff;border-left-color:#e85d04;font-weight:600;}
#jg-sidebar .sb-more{display:flex;align-items:center;gap:10px;width:100%;padding:9px 14px;font:500 12px 'DM Sans',system-ui,sans-serif;color:rgba(255,255,255,.65);background:none;border:0;border-left:3px solid transparent;border-top:1px solid rgba(255,255,255,.1);margin-top:6px;cursor:pointer;text-align:left;flex-shrink:0;}
#jg-sidebar .sb-more:hover{background:rgba(255,255,255,.08);color:#fff;}
#jg-sidebar .sb-more:focus-visible,#jg-sidebar a.sb-lnk:focus-visible{outline:2px solid #fff;outline-offset:-2px;}
#jg-sidebar .sb-more-list[hidden]{display:none;}
#jg-sidebar .sb-more-list{flex-shrink:0;}
#jg-sidebar .sb-icon{font-size:16px;width:20px;text-align:center;flex-shrink:0;}
#jg-sidebar .sb-label{opacity:0;transition:opacity .15s .05s;overflow:hidden;}
#jg-sidebar:hover .sb-label,#jg-sidebar.expanded .sb-label{opacity:1;}
#jg-sidebar .sb-btm{margin-top:auto;padding:10px 14px;border-top:1px solid rgba(255,255,255,.1);flex-shrink:0;}
#jg-sidebar .sb-user{display:flex;align-items:center;gap:8px;font-size:11px;color:rgba(255,255,255,.55);cursor:pointer;padding:4px 0;}
#jg-sidebar .sb-user:hover{color:#fff;}
#jg-sidebar .sb-user-label{opacity:0;transition:opacity .15s .05s;overflow:hidden;}
#jg-sidebar:hover .sb-user-label,#jg-sidebar.expanded .sb-user-label{opacity:1;}
body{padding-left:48px;box-sizing:border-box;}
#jg-ai-tabs{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:0 auto 16px;max-width:920px;font-family:'DM Sans',system-ui,sans-serif;}
#jg-ai-tabs a{display:flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;min-height:44px;padding:0 18px;border:1px solid #c9d3de;border-radius:8px;background:#fff;color:#0d2d5e;font-size:15px;font-weight:600;line-height:1.2;text-decoration:none;}
#jg-ai-tabs a:hover{border-color:#0d2d5e;}
#jg-ai-tabs a[aria-current]{background:#0d2d5e;border-color:#0d2d5e;color:#fff;}
#jg-ai-tabs a:focus-visible{outline:3px solid #e85d04;outline-offset:2px;}
@media(max-width:700px){#jg-ai-tabs{display:grid;grid-template-columns:1fr 1fr;margin-left:10px;}#jg-ai-tabs a{padding:6px 8px;font-size:14px;}}
@media print{#jg-ai-tabs{display:none;}}
`;

  // ── DETERMINE ACTIVE PAGE ──
  function currentFilename() {
    var path = window.location.pathname;
    var filename = path.substring(path.lastIndexOf('/') + 1) || 'index.html';
    var q = filename.indexOf('?');
    if (q !== -1) filename = filename.substring(0, q);
    return filename;
  }

  // ── BUILD HTML ──
  function buildSidebarHtml() {
    var activePage = currentFilename();
    var html = '<div class="sb-logo"><img src="https://jgimprovements-arch.github.io/jg-dispatch/logo.png" alt="JG"></div>';

    var link = function (item) {
      var isActive = (item.urls || [item.url]).indexOf(activePage) !== -1;
      return '<a href="' + item.url + '" class="sb-lnk' + (isActive ? ' active' : '') + '">' +
        '<span class="sb-icon">' + item.icon + '</span><span class="sb-label">' + item.label + '</span></a>';
    };
    var menu = menuFor(profile());
    html += menu.main.map(link).join('');
    if (menu.more.length) {
      var open = menu.more.some(function (m) { return (m.urls || [m.url]).indexOf(activePage) !== -1; });
      html += '<button type="button" class="sb-lnk sb-more" aria-expanded="' + open + '" onclick="var o=this.getAttribute(\'aria-expanded\')!==\'true\';this.setAttribute(\'aria-expanded\',o);this.nextElementSibling.hidden=!o;">' +
        '<span class="sb-icon">⋯</span><span class="sb-label">More</span></button>' +
        '<div class="sb-more-list"' + (open ? '' : ' hidden') + '>' + menu.more.map(link).join('') + '</div>';
    }

    html += '<div class="sb-btm">';
    html += '<div class="sb-user" onclick="if(typeof jgSignOut===\'function\')jgSignOut();else window.location=\'hub.html\'" title="Sign out">';
    html += '<span id="sb-av">👤</span>';
    html += '<span class="sb-user-label"><span id="sb-nm">...</span></span>';
    html += '</div></div>';

    return html;
  }

  // ── INJECTION ──
  function injectSidebar() {
    var existing = document.getElementById('jg-sidebar');
    if (existing) existing.remove();

    if (!document.getElementById('jg-sidebar-css')) {
      var style = document.createElement('style');
      style.id = 'jg-sidebar-css';
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    var nav = document.createElement('nav');
    nav.id = 'jg-sidebar';
    nav.innerHTML = buildSidebarHtml();
    document.body.insertBefore(nav, document.body.firstChild);
    injectAiTabs();
  }

  // ── AI TOOLS TABS ── on the AI pages only. Each tab is its own page, so a tab is an ordinary link.
  var aiTouched = false;   // something was typed or added on this page, which opening another tab would lose
  function injectAiTabs() {
    var here = currentFilename(), old = document.getElementById('jg-ai-tabs');
    var mine = SIDEBAR_MENU.some(function (m) { return m.group === 'ai' && m.url === here; });
    var ai = mine ? menuFor(profile()).ai : [];
    if (ai.some(function (m) { return m.url === here; })) { try { localStorage.setItem('jg_ai_tab', here); } catch (e) {} }
    var html = ai.map(function (m) {
      return '<a href="' + m.url + '"' + (m.url === here ? ' aria-current="page"' : '') + '><span aria-hidden="true">' + m.icon + '</span>' + m.label + '</a>';
    }).join('');
    if (old) { if (old.innerHTML === html) return; old.remove(); }
    if (!ai.length) return;
    var bar = document.createElement('nav');
    bar.id = 'jg-ai-tabs'; bar.setAttribute('aria-label', 'AI Tools'); bar.innerHTML = html;
    bar.addEventListener('click', function (e) {
      var a = e.target.closest('a'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (a.hasAttribute('aria-current')) { e.preventDefault(); return; }
      if (aiTouched && !confirm('Open ' + a.textContent.replace(/^\W+/, '') + '? Anything you typed or added here that is not saved will be lost.')) e.preventDefault();
    });
    var side = document.getElementById('jg-sidebar');
    document.body.insertBefore(bar, side ? side.nextSibling : document.body.firstChild);
    if (!injectAiTabs.on) {
      injectAiTabs.on = true;
      // The project search box on Adjuster Intel only filters a list, so it has nothing to lose.
      if (here !== 'intelligence.html') ['input', 'change', 'drop'].forEach(function (t) { document.addEventListener(t, function (e) { if (!e.target.closest || !e.target.closest('#jg-help-panel')) aiTouched = true; }, true); });
    }
  }

  // ── USER NAME POPULATION ──
  function tryPopulateUser() {
    var nmEl = document.getElementById('sb-nm');
    var avEl = document.getElementById('sb-av');
    if (!nmEl) return;

    var user = null;
    try {
      var cached = localStorage.getItem('jg_platform_user');
      if (cached) user = JSON.parse(cached);
    } catch(e) {}

    if (!user) user = window.JG_USER || window._user;

    if (user && (user.name || user.email || user.given_name)) {
      var displayName = user.given_name || (user.name ? user.name.split(' ')[0] : null) || user.email.split('@')[0];
      nmEl.textContent = displayName;
      if (avEl && user.picture) {
        avEl.innerHTML = '<img src="' + user.picture + '" style="width:22px;height:22px;border-radius:50%;object-fit:cover;">';
      } else if (avEl) {
        avEl.textContent = '👤';
      }
    }
  }

  // ── SOCIAL POST WARNINGS ── admins only. A red note on every page while a Google or Facebook post needs fixing.
  function showWarnings() {
    var p = profile(); if (!p || p.roles.indexOf('Admin') === -1 || !localStorage.getItem('jg_sb_session') || currentFilename() === 'showcase.html') return;
    fetch(SB + 'showcase_alerts?select=id,title,kind&cleared_at=is.null&kind=neq.off&order=opened_at.desc', { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } }).then(function (r) { return r.ok ? r.json() : []; }).then(function (l) {
      var seen = l.map(function (x) { return x.id; }).join();
      if (!l.length || document.getElementById('jg-warn') || sessionStorage.getItem('jg_warn_hidden') === seen) return;
      var box = document.createElement('div'), a = document.createElement('a'), x = document.createElement('button'); box.id = 'jg-warn'; box.setAttribute('role', 'alert');
      box.style.cssText = "position:fixed;left:60px;bottom:14px;z-index:95;max-width:min(520px,calc(100vw - 150px));display:flex;gap:4px;align-items:flex-start;background:#a32020;color:#fff;border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.3);font:600 15px/1.4 'DM Sans',system-ui,sans-serif";
      a.href = 'showcase.html#calendar'; a.style.cssText = 'color:#fff;padding:12px 0 12px 16px;text-decoration:underline';
      a.textContent = (/post|missed/.test(l[0].kind) ? "A post didn't go out: " : 'Social calendar: ') + l[0].title + (l.length > 1 ? ', and ' + (l.length - 1) + ' more' : '') + '. Open the calendar to fix it.';
      x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Hide for now'); x.style.cssText = 'min-width:44px;min-height:44px;border:0;background:none;color:#fff;font-size:22px;cursor:pointer';
      x.onclick = function () { sessionStorage.setItem('jg_warn_hidden', seen); box.remove(); };
      box.appendChild(a); box.appendChild(x); document.body.appendChild(box);
    }).catch(function () {});
  }

  // ── INIT ──
  function init() {
    injectSidebar();
    tryPopulateUser();
    refreshProfile();
    setTimeout(tryPopulateUser, 500);
    setTimeout(tryPopulateUser, 1500);
    setTimeout(showWarnings, 2000);
    window.addEventListener('storage', function(e) {
      if (e.key === 'jg_platform_user') { tryPopulateUser(); refreshProfile(); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ── PUBLIC API ──
  window.JGSidebar = {
    refresh: tryPopulateUser,
    setActive: function(filename) {
      document.querySelectorAll('#jg-sidebar a.sb-lnk').forEach(function(a) {
        var ai = SIDEBAR_MENU.filter(function (m) { return m.group === 'ai'; }).map(function (m) { return m.url; }), url = a.getAttribute('href').split('?')[0];
        a.classList.toggle('active', url === filename || (ai.indexOf(url) !== -1 && ai.indexOf(filename) !== -1));
      });
    },
    menu: SIDEBAR_MENU,
    menuFor: menuFor
  };
})();
/* ── Help & Feedback widget — loads on every page ── */
(function(){
  if (window.__jgHelpLoaded || document.getElementById('jg-help-fab')) return;
  var s = document.createElement('script'); s.src = 'help-widget.js?v=3'; s.async = true;
  document.head.appendChild(s);
})();
