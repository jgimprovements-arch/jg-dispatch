// Jobs add-on, the screens. Plain script, no build step. JGJobs.start(element, io, saved)
// io does the talking: the live page sends each call to the private server function, the preview answers from made-up data.
window.JGJobs = (function () {
  'use strict';
  var TYPES = { WTR: 'Water', CT3: 'Category 3 water', FRE: 'Fire', MLD: 'Mold', REB: 'Rebuild', CON: 'Contents', BRD: 'Board up', CLN: 'Cleaning', EXT: 'Exterior', RZE: 'Raze', BIO: 'Biohazard' };
  var STATUS = ['New', 'In progress', 'Drying', 'Waiting on insurance', 'Ready to bill', 'Billed', 'Closed', 'Lost'];
  var PLACES = { appleton: 'Appleton', stevens_point: 'Stevens Point' }, CT = 'America/Chicago';
  var SOURCES = ['Google', 'Past customer', 'Insurance agent', 'Adjuster', 'Plumber', 'Property manager', 'Employee', 'Other'];
  var FIELDS = [
    ['Customer information', [['customer_name', 'Customer name', 'w2', 1], ['phone', 'Phone number', '', 0, 'tel'], ['email', 'Email', '', 0, 'email'], ['address', 'Address', '', 1], ['city', 'City', ''], ['state', 'State', ''], ['zip', 'ZIP code', '']]],
    ['Basic information', [['type_code', 'Project type', '', 1, TYPES], ['location', 'Location', '', 1, PLACES], ['date_of_loss', 'Date of loss', '', 0, 'date'], ['cause', 'Cause of loss', ''], ['details', 'Internal details', 'w4', 0, 'area']]],
    ['Insurance information', [['insurer', 'Insurance company', ''], ['claim_number', 'Claim number', ''], ['policy_number', 'Policy number', ''], ['deductible', 'Deductible', '', 0, 'money'], ['adjuster_name', 'Adjuster', ''], ['adjuster_phone', 'Adjuster phone', '', 0, 'tel'], ['adjuster_email', 'Adjuster email', 'w2', 0, 'email']]],
    ['Referrer information', [['referral_source', 'Referral source', '', 0, SOURCES], ['salesperson', 'Salesperson', '']]],
    ['Assigned staff', [['project_manager', 'Project manager', '']]]
  ];
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var day = function (t) { return t ? new Date(t).toLocaleDateString('en-CA', { timeZone: CT }) : ''; };
  var nice = function (d, y) { if (!d) return ''; var x = /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T12:00:00Z') : new Date(d); return x.toLocaleDateString('en-US', y ? { month: 'short', day: 'numeric', year: 'numeric', timeZone: CT } : { month: 'short', day: 'numeric', timeZone: CT }); };
  var when = function (t) { return t ? nice(t) + ', ' + new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: CT }) : ''; };
  var next = function (d) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
  var money = function (c) { return c == null ? '' : '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0 }); };
  var list = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
  var count = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };

  // "Dana Marlowe" and "Marlowe, Dana" give Marlowe. A business gives its first word. Same rule as in the database.
  var FIRM = /\b(llc|inc|corp|co|company|apartments?|properties|property|management|realty|church|school|district|hotel|motel|inn|suites|condos?|condominiums?|association|hoa|bank|restaurant|county|city of|village of|town of)\b/i;
  function shortName(n) { n = String(n || '').trim(); return (n.indexOf(',') > -1 && !FIRM.test(n) ? n.split(',')[0] : FIRM.test(n) ? n.replace(/^(the|city of|village of|town of)\s+/i, '').split(/[\s,]+/)[0] : n.split(/\s+/).pop() || '').replace(/[^\p{L}\p{N}]/gu, ''); }

  // ---- what the readings say ----
  function drying(d) {
    var pts = {}, days = {};
    d.readings.filter(function (r) { return r.kind === 'moisture'; }).forEach(function (r) {
      var p = pts[r.v.point_id] = pts[r.v.point_id] || { no: r.v.point, name: r.v.name || r.v.material || 'Point', room: r.room, by: {}, goal: r.v.goal }, k = day(r.taken_at);
      p.by[k] = r.v.mc; p.last = r.v.mc; if (r.v.goal != null) p.goal = r.v.goal; if (r.v.removed) p.removed = r.v.removed; days[k] = 1;
    });
    var seen = Object.keys(days).sort(), all = [], gaps = [];
    if (seen.length) for (var k = seen[0], i = 0; k <= seen[seen.length - 1] && i < 90; k = next(k), i++) { all.push(k); if (!days[k]) gaps.push(k); }
    var list = Object.keys(pts).map(function (k) { return pts[k]; }).sort(function (a, b) { return a.no - b.no; });
    list.forEach(function (p) { p.dry = !!p.removed || (p.goal != null && p.last <= p.goal); });
    return { points: list, days: all, gaps: gaps };
  }
  // What an insurer looks for before paying a water bill.
  function billing(d) {
    var j = d.job, dr = drying(d), wet = dr.points.filter(function (p) { return !p.dry; }), out = d.equipment.filter(function (e) { return !e.removed_at; });
    var photos = d.files.filter(function (f) { return f.kind === 'photo'; }), after = photos.filter(function (f) { return f.stage === 'after'; });
    var auth = d.files.filter(function (f) { return f.kind === 'form' && /auth/i.test(f.filename || ''); })[0], rep = d.files.filter(function (f) { return f.kind === 'report'; });
    var water = j.type_code === 'WTR' || j.type_code === 'CT3', c = [];
    c.push([!!auth, 'Signed work authorization', auth ? 'Signed ' + nice(auth.taken_at) : 'None found on this job']);
    c.push([!!photos.length && !!after.length, 'Photos before and after', photos.length ? count(photos.length, 'photo') + ', ' + (after.length ? after.length + ' taken after the work' : 'none taken after the work') : 'No photos yet']);
    if (water) {
      c.push([!!dr.days.length && !dr.gaps.length, 'Moisture readings every day', !dr.days.length ? 'No readings yet' : dr.gaps.length ? 'None for ' + list(dr.gaps.map(function (g) { return nice(g); })) : count(dr.days.length, 'day') + ', none missed']);
      c.push([!!dr.points.length && !wet.length, 'Everything dried to its goal', !dr.points.length ? 'No readings yet' : wet.length ? wet.length + ' of ' + count(dr.points.length, 'point') + ' still wet' : 'All ' + count(dr.points.length, 'point') + ' are dry']);
      c.push([!!d.equipment.length && !out.length, 'Equipment picked up', !d.equipment.length ? 'No equipment logged' : out.length ? out.length + ' still on site' : 'All ' + count(d.equipment.length, 'piece') + ' logged out']);
      c.push([!!rep.length, 'Encircle report', rep.length ? rep[rep.length - 1].filename : 'Not made yet']);
    }
    c.push([!!j.claim_number, 'Claim number', j.claim_number || 'Missing']);
    return c;
  }

  var TABS = { info: 'Basic Info', dates: 'Dates', timeline: 'Timeline', money: 'Financial', dry: 'Drybook', files: 'File Manager' };
  function start(el, io, saved) {
    var S = saved || {}, jobs = null, cur = null, tab = TABS[S.tab] ? S.tab : 'info', view = 'All', find = '', col = {}, sort = ['', 1], folder = 'photo', editing = false, dlg = null, turn = 0;
    el.className = 'jgj';
    var $ = function (s) { return el.querySelector(s); }, each = function (s, f) { Array.prototype.forEach.call(el.querySelectorAll(s), f); };
    var banner = io.sample ? '<div class="test"><div class="in">Test build with made-up customers. Try anything: nothing here is saved or sent.</div></div>' : '<div class="test"><div class="in">Test build, admins only. Albi is still the real record.</div></div>';
    var go = function (h) { if (location.hash === h || (!h && !location.hash)) route(); else location.hash = h || '#jobs'; };
    var fail = function (e) { el.innerHTML = banner + '<div class="in"><div class="title"><h1>Projects</h1></div><div class="card"><p class="empty" role="alert">' + esc(e.message || 'That didn\'t work. Try again.') + '</p><button id="again">Try again</button></div></div>'; $('#again').onclick = route; };

    function route() {
      var h = location.hash.slice(1), mine = ++turn; editing = false;
      if (h === 'new') return io.list().then(function (x) { if (mine === turn) { jobs = x; form(null); } }).catch(fail);
      if (/^job-/.test(h)) return io.get(h.slice(4)).then(function (d) { if (mine === turn) { if (!cur || cur.job.id !== d.job.id) { tab = TABS[S.tab] ? S.tab : 'info'; folder = 'photo'; } S.tab = null; cur = d; detail(); } }).catch(fail);
      return io.list().then(function (x) { if (mine === turn) { jobs = x; cur = null; home(); } }).catch(fail);
    }

    // ---- list: a table with a filter under each heading ----
    var COLS = [['number', 'Project'], ['customer_name', 'Customer'], ['type', 'Type'], ['addr', 'Address'], ['status', 'Status'], ['insurer', 'Insurance'], ['project_manager', 'Project manager'], ['date_of_loss', 'Date of loss']];
    var cell = function (j, k) { return k === 'type' ? TYPES[j.type_code] || '' : k === 'addr' ? [j.address, j.city].filter(Boolean).join(', ') : j[k] || ''; };
    var pill = function (s) { return '<span class="st ' + esc(s.split(' ')[0]) + '">' + esc(s) + '</span>'; };
    function home() {
      var n = {}; jobs.forEach(function (j) { n[j.status] = (n[j.status] || 0) + 1; }); if (view !== 'All' && !n[view]) view = 'All';
      el.innerHTML = banner + '<div class="in"><div class="crumb">Projects / All</div><div class="title"><h1>Projects <span class="n">' + jobs.length + '</span></h1><div class="acts"><button id="enc">Bring in from Encircle</button><button class="go" id="new">+ Create new</button></div></div>' +
        '<div class="card list"><div class="tools"><select id="view" aria-label="Choose a view"><option value="All">All projects (' + jobs.length + ')</option>' + STATUS.filter(function (s) { return n[s]; }).map(function (s) { return '<option value="' + s + '"' + (s === view ? ' selected' : '') + '>' + s + ' (' + n[s] + ')</option>'; }).join('') + '</select><input id="find" type="search" placeholder="Search names, phone numbers, addresses and claims" aria-label="Search projects"></div>' +
        '<div class="scroll"><table class="plist"><thead><tr>' + COLS.map(function (c) { return '<th><button data-k="' + c[0] + '">' + c[1] + '<i></i></button></th>'; }).join('') + '</tr><tr class="flt">' + COLS.map(function (c) { return '<td><input data-c="' + c[0] + '" aria-label="Filter by ' + c[1].toLowerCase() + '" value="' + esc(col[c[0]] || '') + '"></td>'; }).join('') + '</tr></thead><tbody></tbody></table></div><p class="tot" id="tot" role="status"></p></div></div>';
      $('#find').value = find; rows();
      $('#find').oninput = function () { find = this.value; rows(); }; $('#view').onchange = function () { view = this.value; rows(); };
      $('#new').onclick = function () { go('#new'); }; $('#enc').onclick = bring;
      each('.flt input', function (i) { i.oninput = function () { col[i.dataset.c] = i.value; rows(); }; });
      each('.plist th button', function (b) { b.onclick = function () { sort = [b.dataset.k, sort[0] === b.dataset.k ? -sort[1] : 1]; rows(); }; });
    }
    function rows() {
      var q = find.toLowerCase().trim(), dig = q.replace(/\D/g, '');
      var show = jobs.filter(function (j) { return (view === 'All' || j.status === view) && COLS.every(function (c) { var f = (col[c[0]] || '').toLowerCase().trim(); return !f || (c[0] === 'date_of_loss' ? nice(j.date_of_loss, 1) + ' ' + cell(j, c[0]) : cell(j, c[0])).toLowerCase().indexOf(f) > -1; }) && (!q || [j.number, j.outside_number, j.customer_name, j.address, j.city, j.claim_number, j.insurer, j.project_manager].join(' ').toLowerCase().indexOf(q) > -1 || (dig.length > 3 && String(j.phone || '').replace(/\D/g, '').indexOf(dig) > -1)); });
      if (sort[0]) show.sort(function (a, b) { var x = cell(a, sort[0]), y = cell(b, sort[0]); if (sort[0] === 'status') { x = STATUS.indexOf(x); y = STATUS.indexOf(y); return (x - y) * sort[1]; } return !x ? 1 : !y ? -1 : String(x).localeCompare(String(y), 'en', { numeric: true }) * sort[1]; });
      each('.plist th button', function (b) { var on = b.dataset.k === sort[0]; b.querySelector('i').textContent = on ? (sort[1] > 0 ? ' \u2191' : ' \u2193') : ''; b.parentNode.setAttribute('aria-sort', on ? (sort[1] > 0 ? 'ascending' : 'descending') : 'none'); });
      $('.plist tbody').innerHTML = show.map(function (j) {
        return '<tr data-id="' + esc(j.id) + '"><td class="c1"><a href="#job-' + esc(j.id) + '">' + esc(j.number) + '</a></td><td class="c2">' + esc(j.customer_name) + '</td><td class="c3">' + esc(TYPES[j.type_code]) + '</td><td class="c4">' + esc(cell(j, 'addr')) + '</td><td class="c5">' + pill(j.status) + '</td><td class="c6">' + esc(j.insurer) + '</td><td class="c7">' + esc(j.project_manager) + '</td><td class="c8">' + nice(j.date_of_loss, 1) + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="empty">' + (jobs.length ? 'No projects match. Clear the search and filters.' : 'No projects yet. Create one, or bring one in from Encircle.') + '</td></tr>';
      $('#tot').textContent = show.length === jobs.length ? count(jobs.length, 'project') : show.length + ' of ' + count(jobs.length, 'project');
      each('.plist tbody tr[data-id]', function (r) { r.onclick = function (e) { if (e.target.tagName !== 'A') go('#job-' + r.dataset.id); }; });
    }

    // ---- one project: header, numbered status steps, then the tabs in the order staff know ----
    function detail() {
      var j = cur.job, at = STATUS.indexOf(j.status), dr = drying(cur), c = billing(cur), miss = c.filter(function (x) { return !x[0]; }).length, water = j.type_code === 'WTR' || j.type_code === 'CT3', site = cur.equipment.filter(function (e) { return !e.removed_at; }).length, place = [j.address, j.city, j.state, j.zip].filter(Boolean).join(', ');
      var box = function (l, v, sub, alert) { return '<div class="kpi' + (alert ? ' alert' : '') + '"><div class="label">' + l + '</div><div class="value">' + v + '</div><div class="sub">' + sub + '</div></div>'; };
      var dry = dr.points.filter(function (p) { return p.dry; }).length, days = j.date_of_loss ? Math.max(0, Math.round((new Date(day(Date.now())) - new Date(j.date_of_loss)) / 864e5)) : null, photos = cur.files.filter(function (f) { return f.kind === 'photo'; }).length;
      var badge = { files: cur.files.length, timeline: cur.notes.length };
      el.innerHTML = banner + '<div class="in"><div class="crumb"><button class="back" id="back">Projects</button> / Manage details</div>' +
        '<div class="detail-head"><div class="who"><div class="detail-tag">' + esc(TYPES[j.type_code]) + '</div><h1>' + esc(j.number) + '</h1><div class="cust">' + esc(j.customer_name) + '</div><div class="contacts">' + (j.phone ? '<a href="tel:' + esc(String(j.phone).replace(/[^\d+]/g, '')) + '">' + esc(j.phone) + '</a>' : '') + (j.email ? '<a href="mailto:' + esc(j.email) + '">' + esc(j.email) + '</a>' : '') + '<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place) + '">' + esc(place) + '</a></div></div>' +
        '<div class="side"><div class="acts"><button class="pillb" id="addnote">Add note</button><button class="pillb" id="edit">Edit</button></div><div class="tags"><span>' + esc(PLACES[j.location]) + '</span>' + (j.insurer ? '<span>' + esc(j.insurer) + '</span>' : '') + (j.outside_number ? '<span>Albi: ' + esc(j.outside_number) + '</span>' : '') + '</div></div></div>' +
        '<ol class="steps" aria-label="Status">' + STATUS.map(function (s, i) { var was = at < 7 && i < at; return '<li class="' + (i === at ? 'on' : was ? 'was' : '') + '"><button data-s="' + s + '"' + (i === at ? ' aria-current="step"' : '') + '><i>' + (was ? '\u2713' : i + 1) + '</i>' + s + '</button></li>'; }).join('') + '</ol>' +
        '<div class="kpis">' + box('Before billing', miss ? miss + ' missing' : 'Ready', miss ? 'of ' + c.length + ' things an insurer checks' : 'nothing missing', miss) + (water ? box('Drying', dr.points.length ? dry + ' of ' + dr.points.length : 'None', dr.points.length ? 'points at goal' : 'no readings yet', dr.points.length && dry < dr.points.length) : '') + box('Equipment', site, 'on site now') + box('Photos', photos, photos ? 'on this project' : 'none yet') + box('Since the loss', days == null ? 'Not set' : count(days, 'day'), j.date_of_loss ? nice(j.date_of_loss, 1) : 'no date of loss') + '</div>' +
        '<div class="tabs" role="tablist">' + Object.keys(TABS).map(function (t) { return '<button role="tab" data-t="' + t + '" aria-selected="' + (t === tab) + '">' + TABS[t] + (badge[t] ? '<span class="badge">' + badge[t] + '</span>' : '') + '</button>'; }).join('') + '</div><div class="body" id="pane" role="tabpanel"></div></div><dialog></dialog>';
      dlg = $('dialog'); dlg.onclick = function (e) { if (e.target === dlg) dlg.close(); };
      $('#back').onclick = function () { go(''); }; $('#edit').onclick = function () { editing = true; form(j); };
      $('#addnote').onclick = function () { pick('timeline'); $('#nt').focus(); };
      each('.steps button', function (b) { b.onclick = function () { if (b.dataset.s !== j.status) move(b.dataset.s); }; });
      var on = $('.steps .on'), strip = $('.steps'); if (on && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2;
      each('.tabs button', function (b) { b.onclick = function () { pick(b.dataset.t); }; });
      pane();
    }
    function pick(t) { tab = t; each('.tabs button', function (x) { x.setAttribute('aria-selected', x.dataset.t === t); }); pane(); }
    function move(s) {
      var j = cur.job; dlg.innerHTML = '<div class="d"><h2>Change the status to ' + esc(s) + '?</h2><p>It is ' + esc(j.status) + ' now.</p><p class="msg" id="sm" role="alert"></p><p class="ends"><button id="x">Cancel</button><button class="go" id="sy">Change it</button></p></div>'; dlg.showModal();
      dlg.querySelector('#x').onclick = function () { dlg.close(); };
      dlg.querySelector('#sy').onclick = function () { var b = this; b.disabled = true; io.update(j.id, { status: s }).then(function () { return io.get(j.id); }).then(function (d) { cur = d; detail(); }).catch(function (e) { b.disabled = false; dlg.querySelector('#sm').textContent = e.message; }); };
    }
    function note(t) { dlg.innerHTML = '<div class="d"><p role="alert">' + esc(t) + '</p><button id="x">Close</button></div>'; dlg.showModal(); dlg.querySelector('#x').onclick = function () { dlg.close(); }; }
    function pane() { ({ info: info, dates: dates, timeline: timeline, money: moneyTab, dry: readings, files: files })[tab]($('#pane')); }

    var TICK = '<svg viewBox="0 0 24 24" aria-label="Done"><circle cx="12" cy="12" r="11" fill="#1f8b4c"/><path d="M7 12.5l3.5 3.5L17 8.8" fill="none" stroke="#fff" stroke-width="2.4"/></svg>', CROSS = '<svg viewBox="0 0 24 24" aria-label="Missing"><circle cx="12" cy="12" r="10" fill="#fff" stroke="#c42b2b" stroke-width="2"/><path d="M12 6.5v7M12 16v1.8" stroke="#c42b2b" stroke-width="2.4"/></svg>';
    var facts = function (a) { return '<dl class="facts">' + a.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd' + (x[1] ? '>' + esc(x[1]) : ' class="na">Not set') + '</dd></div>'; }).join('') + '</dl>'; };
    var person = function (role, name, sub, a) { return '<div class="rel"><div class="nm">' + esc(name) + '</div><div class="ro">' + role + '</div>' + (sub ? '<div class="su">' + esc(sub) + '</div>' : '') + (a && a.length ? '<div class="ln">' + a.join('') + '</div>' : '') + '</div>'; };
    var reach = function (t, m) { return [t ? '<a href="tel:' + esc(String(t).replace(/[^\d+]/g, '')) + '">' + esc(t) + '</a>' : '', m ? '<a href="mailto:' + esc(m) + '">' + esc(m) + '</a>' : ''].filter(Boolean); };
    function info(p) {
      var j = cur.job, c = billing(cur), miss = c.filter(function (x) { return !x[0]; }).length;
      p.innerHTML = '<div class="two"><section class="card"><div class="head"><h2>Basic information</h2></div>' + facts([['Project type', TYPES[j.type_code]], ['Cause of loss', j.cause], ['Status', j.status], ['Location', PLACES[j.location]], ['Date of loss', nice(j.date_of_loss, 1)], ['Referral source', j.referral_source], ['Insurance', j.insurer], ['Claim number', j.claim_number], ['Deductible', money(j.deductible_cents)]]) + (j.details ? '<div class="long"><dt>Internal details</dt><dd>' + esc(j.details) + '</dd></div>' : '') + '</section>' +
        '<section class="card"><div class="head"><h2>' + (miss ? count(miss, 'thing') + ' missing before billing' : 'Ready to bill') + '</h2></div><ul class="check">' + c.map(function (x) { return '<li class="' + (x[0] ? 'yes' : 'no') + '">' + (x[0] ? TICK : CROSS) + '<div><b>' + x[1] + '</b><small>' + esc(x[2]) + '</small></div></li>'; }).join('') + '</ul></section></div>' +
        '<h2 class="grp">Relationships</h2><div class="rels">' + person('Customer', j.customer_name, '', reach(j.phone, j.email)) + (j.adjuster_name ? person('Adjuster', j.adjuster_name, j.insurer, reach(j.adjuster_phone, j.adjuster_email)) : '') + '</div>' +
        '<h2 class="grp">Assigned staff</h2>' + (j.project_manager || j.salesperson ? '<div class="rels">' + (j.project_manager ? person('Project manager', j.project_manager) : '') + (j.salesperson ? person('Salesperson', j.salesperson) : '') + '</div>' : '<p class="empty">Nobody is assigned yet. Press Edit to add a project manager.</p>');
    }
    function dates(p) {
      var j = cur.job, dr = drying(cur), by = function (a) { return a.filter(Boolean).sort(); }, ph = by(cur.files.filter(function (f) { return f.kind === 'photo'; }).map(function (f) { return f.taken_at; })), set = by(cur.equipment.map(function (e) { return e.placed_at; })), off = by(cur.equipment.map(function (e) { return e.removed_at; })), last = dr.days[dr.days.length - 1];
      var R = [['Date of loss', nice(j.date_of_loss, 1), 'Entered on the project'], ['Project created', nice(j.created_at, 1), j.encircle_claim_id ? 'Brought in from Encircle' : 'Created here'], ['First photo', ph.length ? nice(ph[0], 1) : '', 'From the photos'], ['Equipment set', set.length ? nice(set[0], 1) : '', 'From the equipment log'], ['First moisture reading', dr.days.length ? nice(dr.days[0], 1) : '', 'From the readings'], ['Everything dry', dr.points.length && dr.points.every(function (x) { return x.dry; }) ? nice(last, 1) : '', 'When every point reached its goal'], ['Equipment picked up', set.length && off.length === cur.equipment.length ? nice(off[off.length - 1], 1) : '', 'From the equipment log']];
      p.innerHTML = '<section class="card"><div class="head"><h2>Dates</h2></div><div class="scroll"><table><thead><tr><th>Date</th><th>When</th><th>Where it comes from</th></tr></thead><tbody>' + R.map(function (r) { return '<tr><td><b>' + r[0] + '</b></td><td' + (r[1] ? '>' + r[1] : ' class="na">Not yet') + '</td><td>' + r[2] + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    }
    function moneyTab(p) {
      var j = cur.job;
      p.innerHTML = '<section class="card"><div class="head"><h2>Insurance</h2></div>' + facts([['Insurance company', j.insurer], ['Claim number', j.claim_number], ['Policy number', j.policy_number], ['Deductible', money(j.deductible_cents)], ['Adjuster', j.adjuster_name], ['Adjuster phone', j.adjuster_phone], ['Adjuster email', j.adjuster_email]]) + '</section><section class="card"><div class="head"><h2>Invoices and payments</h2></div><p class="empty">Not in the test build yet. Keep using Albi and QuickBooks for these.</p></section>';
    }
    function minis(dr) {
      var top = Math.max.apply(null, dr.points.map(function (p) { return Math.max.apply(null, Object.keys(p.by).map(function (k) { return p.by[k]; }).concat(p.goal || 0)); })) * 1.1 || 1, W = 200, H = 96, n = Math.max(1, dr.days.length - 1);
      var X = function (k) { return 5 + dr.days.indexOf(k) / n * (W - 10); }, Y = function (v) { return H - 4 - v / top * (H - 10); };
      return '<div class="minis">' + dr.points.map(function (p) {
        var ks = dr.days.filter(function (k) { return p.by[k] != null; });
        return '<div><h3>' + esc(p.name) + '</h3><small>' + esc(p.room || '') + '</small><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(p.name + ' from ' + p.by[ks[0]] + ' to ' + p.last + ', goal ' + p.goal) + '">' + (p.goal != null ? '<rect x="0" y="' + Y(p.goal) + '" width="' + W + '" height="' + (H - Y(p.goal)) + '" fill="#dff3e7"/>' : '') +
          '<polyline fill="none" stroke="' + (p.dry ? '#1f8b4c' : '#e85d04') + '" stroke-width="3" vector-effect="non-scaling-stroke" points="' + ks.map(function (k) { return X(k).toFixed(1) + ',' + Y(p.by[k]).toFixed(1); }).join(' ') + '"/></svg><span class="big' + (p.dry ? '' : ' wet') + '">' + esc(p.last) + '%</span><small>' + (p.removed ? 'Removed' : 'Goal ' + esc(p.goal == null ? 'not set' : p.goal + '%')) + '</small></div>';
      }).join('') + '</div>';
    }
    // ---- files: folders on the left, what's in them on the right ----
    function files(p) {
      var G = [['photo', 'Photos'], ['form', 'Signed forms'], ['report', 'Reports'], ['sketch', 'Sketches'], ['document', 'Documents'], ['video', 'Videos']], inside = function (k) { return cur.files.filter(function (f) { return f.kind === k; }); }, f = inside(folder), body;
      if (folder === 'photo') {
        var rooms = {}; f.forEach(function (x) { var r = x.room || 'No room'; (rooms[r] = rooms[r] || []).push(x); });
        body = Object.keys(rooms).map(function (r) { return '<h3>' + esc(r) + '</h3><div class="photos">' + rooms[r].map(function (x) { return '<button data-i="' + f.indexOf(x) + '">' + (x.url ? '<img loading="lazy" alt="' + esc(r + (x.stage === 'after' ? ', after' : '')) + '" src="' + esc(x.url) + '">' : '<img alt="Not copied yet">') + '<small>' + (x.stage === 'after' ? 'After, ' : '') + when(x.taken_at) + '</small></button>'; }).join('') + '</div>'; }).join('') || '<p class="empty">No photos yet. They come in with the project from Encircle.</p>';
      } else body = f.length ? '<ul class="files">' + f.map(function (x) { return '<li><div><b>' + esc(x.filename) + '</b><small>' + when(x.taken_at) + '</small></div>' + (x.url ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(x.url) + '">Open</a>' : io.sample ? '<button class="sm">Open</button>' : '<small>' + (x.copy_error ? 'Could not be copied' : 'Not copied yet') + '</small>') + '</li>'; }).join('') + '</ul>' : '<p class="empty">This folder is empty.</p>';
      p.innerHTML = '<section class="card fm"><nav class="folders" aria-label="Folders">' + G.map(function (g) { return '<button data-f="' + g[0] + '" aria-pressed="' + (g[0] === folder) + '">' + g[1] + '<span>' + inside(g[0]).length + '</span></button>'; }).join('') + '</nav><div>' + body + '</div></section>';
      each('.folders button', function (b) { b.onclick = function () { folder = b.dataset.f; files(p); }; });
      each('.photos button', function (b) { b.onclick = function () { show(f, +b.dataset.i); }; });
      each('.sm', function (b) { b.onclick = function () { note('This is a sample, so there is no file behind it. On a real project the PDF from Encircle opens here.'); }; });
    }
    function show(ph, i) {
      var f = ph[i = (i + ph.length) % ph.length];
      dlg.innerHTML = '<img alt="' + esc(f.room || 'Photo') + '" src="' + esc(f.url || '') + '"><div class="d"><div class="head"><div><b>' + esc(f.room || 'No room') + (f.stage === 'after' ? ', after the work' : '') + '</b><small>' + when(f.taken_at) + (f.taken_by ? ', ' + esc(f.taken_by) : '') + '</small></div><div><button id="p">Previous</button> <button id="n">Next</button> <button id="x">Close</button></div></div></div>';
      dlg.querySelector('#p').onclick = function () { show(ph, i - 1); }; dlg.querySelector('#n').onclick = function () { show(ph, i + 1); }; dlg.querySelector('#x').onclick = function () { dlg.close(); };
      dlg.onkeydown = function (e) { if (e.key === 'ArrowLeft') show(ph, i - 1); if (e.key === 'ArrowRight') show(ph, i + 1); };
      if (!dlg.open) dlg.showModal();
    }
    function readings(p) {
      var dr = drying(cur), air = cur.readings.filter(function (r) { return r.kind !== 'moisture'; }), K = { air: 'Affected area', outside_air: 'Unaffected or outside', dehumidifier: 'Dehumidifier' };
      p.innerHTML = (dr.points.length ? '<section class="card"><div class="head"><h2>' + (dr.points.every(function (x) { return x.dry; }) ? 'Everything is dry' : dr.points.filter(function (x) { return x.dry; }).length + ' of ' + dr.points.length + ' points are dry') + '</h2></div>' + minis(dr) + '</section><section class="card"><div class="head"><h2>Moisture log</h2></div><div class="scroll"><table><thead><tr><th>Point</th><th>Room</th><th>Goal</th>' + dr.days.map(function (k) { return '<th>' + nice(k) + '</th>'; }).join('') + '</tr></thead><tbody>' + dr.points.map(function (x) {
        return '<tr><td>' + esc(x.no + '. ' + x.name) + '</td><td>' + esc(x.room) + '</td><td>' + esc(x.goal == null ? '' : x.goal + '%') + '</td>' + dr.days.map(function (k) { var v = x.by[k]; return v == null ? '<td' + (dr.gaps.indexOf(k) > -1 ? ' class="gap">Missed' : '>') + '</td>' : '<td' + (x.goal != null && v <= x.goal ? ' class="dry"' : '') + '>' + esc(v) + '%</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></section>' : '<section class="card"><p class="empty">No moisture readings yet. They come in with the project from Encircle.</p></section>') +
        (air.length ? '<section class="card"><div class="head"><h2>Air</h2></div><div class="scroll"><table><thead><tr><th>When</th><th>Where</th><th>Room</th><th>Temperature</th><th>Humidity</th><th>Grains</th></tr></thead><tbody>' + air.map(function (r) { return '<tr><td>' + when(r.taken_at) + '</td><td>' + K[r.kind] + '</td><td>' + esc(r.room) + '</td><td>' + (r.v.temp_f == null ? '' : esc(r.v.temp_f) + ' °F') + '</td><td>' + (r.v.rh == null ? '' : esc(r.v.rh) + '%') + '</td><td>' + esc(r.v.gpp) + '</td></tr>'; }).join('') + '</tbody></table></div></section>' : '') +
        (cur.equipment.length ? '<section class="card"><div class="head"><h2>Equipment</h2></div><div class="scroll"><table><thead><tr><th>Equipment</th><th>Room</th><th>Set</th><th>Picked up</th><th>Days</th></tr></thead><tbody>' + cur.equipment.map(function (e) { var n = Math.ceil((new Date(e.removed_at || Date.now()) - new Date(e.placed_at)) / 864e5); return '<tr><td>' + esc(e.label || String(e.type || 'Equipment').replace(/_/g, ' ')) + '</td><td>' + esc(e.room) + '</td><td>' + nice(e.placed_at) + '</td><td' + (e.removed_at ? '>' + nice(e.removed_at) : ' class="gap">Still there') + '</td><td>' + n + '</td></tr>'; }).join('') + '</tbody></table></div></section>' : '');
    }
    // ---- timeline: notes and changes together, newest first ----
    function timeline(p) {
      var T = cur.notes.map(function (n) { return { at: n.written_at, who: n.written_by || 'Encircle', tag: 'Note', html: (n.title ? '<b>' + esc(n.title) + '</b> ' : '') + esc(n.body) }; }).concat(cur.history.map(function (h) { return { at: h.at, who: h.who, tag: 'Change', html: esc(h.what) + (h.detail && h.detail.status ? ': ' + esc(h.detail.status[1]) : '') }; })).sort(function (a, b) { return a.at < b.at ? 1 : -1; });
      p.innerHTML = '<section class="card"><div class="head"><h2>Add a note</h2></div><textarea id="nt" aria-label="Note"></textarea><p class="msg" id="ne" role="alert"></p><p class="ends"><button class="go" id="ns">Save note</button></p></section><section class="card"><div class="head"><h2>Timeline</h2></div><ul class="tl">' + T.map(function (t) { return '<li class="' + t.tag + '"><span class="st">' + t.tag + '</span><div>' + t.html + '<small>' + esc(t.who) + ', ' + when(t.at) + '</small></div></li>'; }).join('') + '</ul></section>';
      $('#ns').onclick = function () { var b = this, t = $('#nt').value.trim(); if (!t) { $('#ne').textContent = 'Write the note first.'; return; } b.disabled = true; io.note(cur.job.id, t).then(function () { return io.get(cur.job.id); }).then(function (d) { cur = d; detail(); }).catch(function (e) { b.disabled = false; $('#ne').textContent = e.message; }); };
    }

    // ---- new job, and edit ----
    function form(j) {
      var v = j ? Object.assign({}, j, { deductible: j.deductible_cents == null ? '' : j.deductible_cents / 100 }) : Object.assign({ state: 'WI' }, S.draft); S.draft = null;
      var names = function (k) { var o = {}; (jobs || []).forEach(function (x) { if (x[k]) o[x[k]] = 1; }); return Object.keys(o); };
      var input = function (f) {
        var k = f[0], t = f[4], val = v[k] == null ? '' : v[k], at = ' id="f-' + k + '" name="' + k + '"';
        if (t && typeof t === 'object') { var o = Array.isArray(t) ? t.map(function (x) { return [x, x]; }) : Object.keys(t).map(function (x) { return [x, t[x]]; }); return '<select' + at + '><option value="">Choose</option>' + o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === val ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select>'; }
        if (t === 'area') return '<textarea' + at + '>' + esc(val) + '</textarea>';
        return '<input' + at + ' autocomplete="off" type="' + (t === 'money' ? 'text" inputmode="decimal' : t || 'text') + '"' + (k === 'date_of_loss' ? ' max="' + day(Date.now()) + '"' : '') + (k === 'insurer' || k === 'project_manager' ? ' list="l-' + k + '"' : '') + ' value="' + esc(val) + '">';
      };
      el.innerHTML = banner + '<div class="in"><div class="crumb"><button class="back" id="back">' + (j ? esc(j.number) : 'Projects') + '</button> / ' + (j ? 'Edit' : 'New') + '</div><div class="title"><h1>' + (j ? 'Edit ' + esc(j.number) : 'New project') + '</h1></div><form class="card form" novalidate><div id="same"></div>' +
        FIELDS.map(function (g) { return '<section><h2>' + g[0] + '</h2><div class="g">' + g[1].filter(function (f) { return !(j && f[0] === 'type_code'); }).map(function (f) { return '<div class="' + f[2] + '"><label' + (f[3] ? ' class="need"' : '') + '>' + f[1] + (f[3] ? ' <em>needed</em>' : '') + input(f) + '</label><p class="msg" id="m-' + f[0] + '"></p></div>'; }).join('') + '</div></section>'; }).join('') +
        '<div class="foot"><p id="will"></p><p class="msg" id="err" role="alert"></p><button type="button" id="cancel">Cancel</button><button class="go" id="save">' + (j ? 'Save' : 'Create') + '</button></div><datalist id="l-insurer">' + names('insurer').map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist><datalist id="l-project_manager">' + names('project_manager').map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist></form></div>';
      var F = $('form'), val = function (k) { return F.elements[k] ? F.elements[k].value.trim() : ''; }, leave = function () { if (j) { editing = false; detail(); } else go(''); };
      $('#back').onclick = $('#cancel').onclick = leave;
      var will = function () { if (j) return; var n = val('customer_name'), t = val('type_code'), last = shortName(n); $('#will').textContent = last && t ? 'It will be named ' + last + ', then the next number, then ' + t + '.' : 'Four fields are needed to start. The rest can wait.'; };
      var seen = '', same = function () {
        if (j) return; var q = { address: val('address'), city: val('city'), phone: val('phone') }, key = JSON.stringify(q); if (key === seen) return; seen = key;
        io.matches(q).then(function (m) { if (key !== seen || !$('#same')) return; $('#same').innerHTML = m.length ? '<div class="same" role="status"><b>' + (m.length === 1 ? 'There is already a project' : 'There are already ' + m.length + ' projects') + ' with this address or phone.</b> Open it first, so the same loss isn\'t entered twice.<br>' + m.map(function (x) { return '<button type="button" data-id="' + esc(x.id) + '">' + esc(x.number) + '</button>'; }).join('') + '</div>' : ''; each('.same button', function (b) { b.onclick = function () { go('#job-' + b.dataset.id); }; }); }).catch(function () {});
      };
      F.oninput = function (e) { e.target.classList.remove('bad'); var m = $('#m-' + e.target.name); if (m) m.textContent = ''; will(); }; F.onchange = same; will(); if (!j && (v.address || v.phone)) same();
      F.onsubmit = function (e) {
        e.preventDefault(); var bad = {}, out = {};
        FIELDS.forEach(function (g) { g[1].forEach(function (f) { if (j && f[0] === 'type_code') return; var x = val(f[0]); if (f[3] && !x) bad[f[0]] = 'Needed to start the project.'; out[f[0]] = x; }); });
        if (out.phone && out.phone.replace(/\D/g, '').length < 10) bad.phone = 'That\'s too short for a phone number.';
        ['email', 'adjuster_email'].forEach(function (k) { if (out[k] && !/^\S+@\S+\.\S+$/.test(out[k])) bad[k] = 'That doesn\'t look like an email address.'; });
        if (out.zip && !/^\d{5}(-\d{4})?$/.test(out.zip)) bad.zip = 'Use five digits.';
        if (out.date_of_loss && out.date_of_loss > day(Date.now())) bad.date_of_loss = 'This date is in the future.';
        var d = out.deductible.replace(/[$,\s]/g, ''); if (d && !/^\d+(\.\d{1,2})?$/.test(d)) bad.deductible = 'Use a dollar amount, like 1000.'; out.deductible_cents = d ? String(Math.round(d * 100)) : ''; delete out.deductible;
        FIELDS.forEach(function (g) { g[1].forEach(function (f) { var m = $('#m-' + f[0]); if (m) { m.textContent = bad[f[0]] || ''; F.elements[f[0]].classList.toggle('bad', !!bad[f[0]]); } }); });
        var first = Object.keys(bad)[0]; if (first) { F.elements[first].focus(); $('#err').textContent = 'Check the fields in red.'; return; }
        $('#save').disabled = true; $('#err').textContent = '';
        (j ? io.update(j.id, out).then(function () { return j.id; }) : io.create(out).then(function (x) { return x.id; })).then(function (id) { tab = 'info'; go('#job-' + id); }).catch(function (x) { $('#save').disabled = false; $('#err').textContent = x.message; });
      };
      window.scrollTo(0, 0);
    }

    // ---- one job from Encircle ----
    function bring() {
      var d = document.createElement('dialog'); el.appendChild(d);
      d.innerHTML = '<div class="d"><h2>Bring in one project from Encircle</h2><p>This only reads from Encircle. Nothing there changes.</p><label>The job\'s address in Encircle, or its number<input id="lk" autocomplete="off"' + (io.sample ? ' value="555001"' : '') + '></label><p class="msg" id="lm" role="alert"></p><p id="lp" role="status"></p><div class="bar" hidden><i style="width:0"></i></div><p class="ends"><button id="lx">Close</button><button class="go" id="lg">Bring it in</button></p></div>';
      var q = function (s) { return d.querySelector(s); }; d.showModal(); q('#lx').onclick = function () { d.close(); }; d.onclose = function () { d.remove(); };
      q('#lg').onclick = function () {
        q('#lg').disabled = true; q('#lm').textContent = ''; q('#lp').textContent = 'Reading the project.';
        io.fromEncircle(q('#lk').value).then(function (r) {
          var total = r.got.files, step = function () { return io.copyFiles(r.id).then(function (c) { q('.bar').hidden = false; q('.bar i').style.width = (total ? 100 * (total - c.left) / total : 100) + '%'; q('#lp').textContent = 'Saving our own copies: ' + (total - c.left) + ' of ' + total + ' files.'; if (c.left && !c.expired) return step(); }); };
          return step().then(function () { d.close(); go('#job-' + r.id); });
        }).catch(function (e) { q('#lg').disabled = false; q('#lp').textContent = ''; q('#lm').textContent = e.message; });
      };
    }

    window.addEventListener('hashchange', route); route();
    return { state: function () { var F = $('form'), o = null; if (F && !editing) { o = {}; Array.prototype.forEach.call(F.elements, function (x) { if (x.name) o[x.name] = x.value; }); } return { tab: tab, draft: o }; } };
  }
  return { start: start, shortName: shortName, drying: drying, billing: billing };
})();
