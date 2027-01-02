// Jobs add-on, the screens. Plain script, no build step. JGJobs.start(element, io, saved)
// io does the talking: the live page sends each call to the private server function, the practice site answers from made-up data.
// shell (optional) is the site around these screens: its menu, its own pages, and cards it adds to a project. See jobs-site.js.
window.JGJobs = (function () {
  'use strict';
  // Project types, status steps and referral sources as set up in JG's Albi, read Jan 2, 2027.
  var TYPES = { BIO: 'Biohazard', BRD: 'Board Up', CT3: 'CAT3', CON: 'Contents', FRE: 'Fire Mitigation', CLN: 'General Clean', MLD: 'Mold', NPF: 'Non-Profit Related Work', SUB: 'Pass Thru', RZE: 'Raze', REB: 'Reconstruction', REM: 'Remodel', EXT: 'Roofing/Exterior', UNB: 'Shop Unbillable', WTR: 'Water Mitigation' };
  var ENDS = ['Waiting For Adjuster', 'Waiting For Attorney', 'Receivables', 'Final Review', 'Closed', 'Lost'], BUILD = ['Estimate Shipped', 'Down Payment Received', 'Material Hold', 'WO Scheduling', 'Active Construction', 'Final Construction', 'Const. Complete'];
  var ORDER = ['Wait for Mit', 'New', 'Inspected', 'Estimate Shipped', 'Signed Job', 'Down Payment Received', 'Material Hold', 'WO Scheduling', 'In Production', 'Mitigation Hold', 'Active Construction', 'Final Construction', 'Completed MIT', 'Const. Complete', 'Completed Not Invoiced'].concat(ENDS);
  function steps(code) {
    if (code === 'BRD') return ['New', 'Signed Job', 'Const. Complete'].concat(ENDS);
    if (code === 'REB' || code === 'REM') return ['Wait for Mit', 'New'].concat(BUILD, ['Completed Not Invoiced'], ENDS);
    if (code === 'RZE') return ['Wait for Mit', 'New'].concat(BUILD, ENDS);
    if (code === 'EXT') return ['New'].concat(BUILD, ENDS);
    return ['New', 'Inspected', 'Estimate Shipped', 'Signed Job', 'In Production'].concat(code === 'FRE' ? [] : ['Mitigation Hold'], ['Completed MIT', 'Completed Not Invoiced'], ENDS);
  }
  var LOOK = { New: 'New', 'Wait for Mit': 'New', Inspected: 'In', 'Signed Job': 'In', 'In Production': 'In', 'WO Scheduling': 'In', 'Active Construction': 'In', 'Final Construction': 'In', 'Completed MIT': 'Ready', 'Const. Complete': 'Ready', 'Completed Not Invoiced': 'Ready', Receivables: 'Billed', 'Final Review': 'Billed', 'Down Payment Received': 'Billed', Closed: 'Closed', Lost: 'Lost' };
  var PLACES = { appleton: 'Appleton', stevens_point: 'Stevens Point' }, CT = 'America/Chicago';
  var SOURCES = ['33 Mile', 'Adjuster', 'Agent', 'BBB Lead', 'Competitor', 'Corporate Phone Number', 'Facebook', 'Fire Chase', 'Foundation Referral', 'Google Search', 'Inquirly', 'Insurance Company', 'JG Friend/Family', 'Networking Groups', 'Non-Referring', 'Online Marketing', 'Placeholder', 'Plumber', 'Previous Customer Word of Mouth', 'Program Work', 'Property Management', 'Public Adjuster', 'Realtor', 'Repeat Customer', 'Seen in person', 'Vehicle Wraps', 'Website'];
  var PROPERTY = ['Commercial', 'Residential', 'Education', 'Government', 'Healthcare', 'Hospitality', 'Industrial/Manufacturing', 'Office Complex', 'Retail', 'Religious / Non-Profit', 'Restaurant', 'Transportation Facilities', 'Manufactured Home', 'Multi-Family (Apartments)', 'Multi-Family (Condo-Townhouse)', 'Senior Living', 'Single Family'];
  var DATES = [['loss_signed', 'Loss signed'], ['first_contacted', 'First contacted'], ['arrived_on_site', 'Arrived on site'], ['estimate_complete', 'Estimate complete'], ['estimate_approved', 'Estimate approved'], ['referral_paid', 'Referral paid'], ['work_start', 'Work start'], ['work_complete', 'Work complete'], ['salesman_paid', 'Salesman paid'], ['invoiced', 'Invoiced'], ['company_paid', 'Company paid'], ['file_closed', 'File closed'], ['lost', 'Lost'], ['inspection_date', 'Inspection date'], ['review_sent', 'Review sent']];
  var FIELDS = [
    ['Customer information', [['customer_name', 'Customer name', 'w2', 1], ['phone', 'Phone number', '', 0, 'tel'], ['email', 'Email', '', 0, 'email'], ['address', 'Address', '', 1], ['city', 'City', ''], ['state', 'State', ''], ['zip', 'ZIP code', '']]],
    ['Basic information', [['type_code', 'Project type', '', 1, TYPES], ['property_type', 'Property type', '', 0, PROPERTY], ['location', 'Location', '', 1, PLACES], ['year_built', 'Year built', ''], ['date_of_loss', 'Date of loss', '', 0, 'date'], ['cause', 'Cause of loss', ''], ['details', 'Internal details', 'w2', 0, 'area']]],
    ['Insurance information', [['insurer', 'Insurance company', ''], ['claim_number', 'Claim number', ''], ['policy_number', 'Policy number', ''], ['deductible', 'Deductible', '', 0, 'money'], ['adjuster_name', 'Adjuster', ''], ['adjuster_phone', 'Adjuster phone', '', 0, 'tel'], ['adjuster_email', 'Adjuster email', 'w2', 0, 'email']]],
    ['Referrer information', [['referral_source', 'Referral source', '', 0, SOURCES]]]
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
  var material = function (m) { return m ? ({ woodsillplate: 'Wood sill plate' }[m] || String(m).replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); })) : 'Point'; };
  function drying(d) {
    var pts = {}, days = {};
    d.readings.filter(function (r) { return r.kind === 'moisture'; }).forEach(function (r) {
      var p = pts[r.v.point_id] = pts[r.v.point_id] || { no: r.v.point, name: r.v.name || material(r.v.material), room: r.room, by: {}, goal: r.v.goal }, k = day(r.taken_at);
      p.by[k] = r.v.mc; p.last = r.v.mc; p.u = p.u || {}; p.u[k] = p.unit = r.v.unit || '%'; if (r.v.goal != null) p.goal = r.v.goal; if (r.v.removed) p.removed = r.v.removed; days[k] = 1;
    });
    var seen = Object.keys(days).sort(), all = [], gaps = [];
    if (seen.length) for (var k = seen[0], i = 0; k <= seen[seen.length - 1] && i < 90; k = next(k), i++) { all.push(k); if (!days[k]) gaps.push(k); }
    var list = Object.keys(pts).map(function (k) { return pts[k]; }).sort(function (a, b) { return a.no - b.no; });
    list.forEach(function (p) { p.dry = !!p.removed || (p.goal != null && p.last <= p.goal); });
    return { points: list, days: all, gaps: gaps, goals: list.filter(function (p) { return p.goal != null; }).length };
  }
  // What an insurer looks for before paying a water bill.
  function billing(d) {
    var j = d.job, dr = drying(d), wet = dr.points.filter(function (p) { return !p.dry; }), out = d.equipment.filter(function (e) { return !e.removed_at; });
    var photos = d.files.filter(function (f) { return f.kind === 'photo'; }), shot = photos.map(function (f) { return f.taken_at; }).filter(Boolean).sort(), many = shot.length && day(shot[0]) !== day(shot[shot.length - 1]);
    var auth = d.files.filter(function (f) { return f.kind === 'form' && /auth/i.test(f.filename || ''); })[0], rep = d.files.filter(function (f) { return f.kind === 'report'; });
    var water = j.type_code === 'WTR' || j.type_code === 'CT3', c = [];
    c.push([!!auth, 'Signed work authorization', auth ? 'Signed ' + nice(auth.taken_at) : 'None found on this job']);
    c.push([!!many, 'Photos from start to finish', photos.length ? count(photos.length, 'photo') + (many ? ', ' + nice(shot[0]) + ' to ' + nice(shot[shot.length - 1]) : ', all from one day') : 'No photos yet']);
    if (water) {
      c.push([!!dr.days.length && !dr.gaps.length, 'Moisture readings every day', !dr.days.length ? 'No readings yet' : dr.gaps.length ? 'None for ' + list(dr.gaps.map(function (g) { return nice(g); })) : count(dr.days.length, 'day') + ', none missed']);
      c.push([!!dr.points.length && !wet.length, 'Everything dried to its goal', !dr.points.length ? 'No readings yet' : !dr.goals ? 'No dry goal was set on any of the ' + count(dr.points.length, 'point') : wet.length ? wet.length + ' of ' + count(dr.points.length, 'point') + ' still wet' : 'All ' + count(dr.points.length, 'point') + ' are dry']);
      c.push([!!d.equipment.length && !out.length, 'Equipment picked up', !d.equipment.length ? 'No equipment logged' : out.length ? out.length + ' still on site' : 'All ' + count(d.equipment.length, 'piece') + ' logged out']);
      c.push([!!rep.length, 'Encircle report', rep.length ? rep[rep.length - 1].filename : 'Not made yet']);
    }
    c.push([!!j.claim_number, 'Claim number', j.claim_number || 'Missing']);
    return c;
  }

  // ---- Albi's Excel or CSV export, read in the browser. An .xlsx is a zip of small XML files. ----
  function unzip(buf) {
    var v = new DataView(buf), b = new Uint8Array(buf), e = b.length - 22, out = {}, td = new TextDecoder(); while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return Promise.reject(new Error('That file isn\'t an Excel file from Albi.'));
    var n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), jobs = [];
    for (var i = 0; i < n; i++) { (function () { var how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = td.decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!/sharedStrings\.xml$|worksheets\/sheet1\.xml$/.test(name)) return; var from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(from, from + size);
      jobs.push((how === 0 ? Promise.resolve(td.decode(raw)) : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()).then(function (t) { out[/shared/.test(name) ? 'words' : 'sheet'] = t; })); })(); }
    return Promise.all(jobs).then(function () { return out; });
  }
  var plain = function (x) { return x.replace(/<[^>]+>/g, '').replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(+d); }).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&amp;/g, '&'); };
  function readSheet(file) { // gives rows of text
    return file.arrayBuffer().then(function (buf) {
      var head = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
      if (head[0] !== 0x50 || head[1] !== 0x4b) { // csv
        var t = new TextDecoder().decode(buf).replace(/^\ufeff/, ''), rows = [[]], c = '', q = false; if (/[\0]/.test(t.slice(0, 500))) throw new Error('That file isn\'t an Excel or CSV file from Albi.');
        for (var i = 0; i < t.length; i++) { var x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { rows[rows.length - 1].push(c); c = ''; } else if (x === '\n') { rows[rows.length - 1].push(c.replace(/\r$/, '')); c = ''; rows.push([]); } else c += x; }
        rows[rows.length - 1].push(c); return rows;
      }
      return unzip(buf).then(function (z) {
        if (!z.sheet) throw new Error('That Excel file has no list in it.'); var words = (z.words || '').match(/<si\b[\s\S]*?<\/si>|<si\s*\/>/g) || []; words = words.map(plain);
        return (z.sheet.match(/<row\b[^>]*>[\s\S]*?<\/row>/g) || []).map(function (r) { var o = [], k = 0; (r.match(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) || []).forEach(function (c) { var ref = (c.match(/^<c\b[^>]*\br="([A-Z]+)/) || [])[1]; if (ref) k = ref.split('').reduce(function (a, l) { return a * 26 + l.charCodeAt(0) - 64; }, 0) - 1; var type = (c.match(/^<c\b[^>]*\bt="(\w+)"/) || [])[1], v = (c.match(/<v\b[^>]*>([\s\S]*?)<\/v>/) || [])[1]; o[k++] = type === 's' ? words[+v] : type === 'inlineStr' ? plain((c.match(/<is>([\s\S]*)<\/is>/) || ['', ''])[1]) : v == null ? '' : plain(v); }); return o; });
      });
    });
  }
  var ST = { wisconsin: 'WI', illinois: 'IL', michigan: 'MI', minnesota: 'MN', iowa: 'IA' };
  var AS_FIRM = /\b(llc|l\.l\.c|inc|corp|co|ltd|company|companies|apartments?|properties|property|management|mgmt|realty|church|school|schools|district|hotel|motel|inn|suites|condos?|condominiums?|association|hoa|bank|restaurant|bar|grill|county|city of|village of|town of|insurance|ins|mutual|plumbing|heating|electric|agency|services?|construction|contractors?|restoration|roofing|flooring|floors|carpet|cleaning|drywall|painting|builders|enterprises|group|associates|systems|solutions|sewer|drain|rooter|fire department|fire dept|clinic|center|centre|university|college|ymca|library|museum|club|lodge|supply|homes|rentals?|storage|exteriors|interiors|cabinets?|glass|masonry|concrete|excavating|landscaping|dental|hospital|farms?|foundation|furniture|store|shop|salon|care|living|village|estates?|partners|holdings|investments|trust|state farm|allstate)\b/i; // the same words as is_firm in the database: a contact named like a company is kept as a company, as in the first load
  function fromExport(rows) { // Albi's column names to ours
    var h = -1; for (var i = 0; i < Math.min(rows.length, 10); i++) if (rows[i].indexOf('Name') > -1 && rows[i].indexOf('Email') > -1) { h = i; break; }
    if (h < 0) throw new Error('That file doesn\'t have Albi\'s columns. Use Export to Excel on the Contacts or the Organizations list.');
    var H = rows[h], company = H.indexOf('Mobile Number') < 0, g = function (r, n) { var k = H.indexOf(n); return k < 0 || r[k] == null ? '' : String(r[k]).trim(); };
    return rows.slice(h + 1).filter(function (r) { return g(r, 'Name').length > 1 && !/^(true|yes|1)$/i.test(g(r, 'Sandbox')); }).map(function (r) {
      var made = g(r, 'Created At'), d = /^\d+(\.\d+)?$/.test(made) ? new Date(Math.round((+made - 25569) * 864e5)) : made ? new Date(made.replace(/(\d{1,2}\/\d{1,2}\/\d{4})(,?\s*)/, '$1 ') + (/[zZ]$|GMT/.test(made) ? '' : ' UTC')) : null, s = g(r, 'State');
      var o = { kind: company || AS_FIRM.test(g(r, 'Name')) ? 'company' : 'person', name: g(r, 'Name'), types: g(r, 'Type').split(/\s*[,\n]\s*/).filter(Boolean), phone: g(r, company ? 'Phone Number' : 'Mobile Number'), email: g(r, 'Email'), address: [g(r, 'Address 1') || g(r, 'Address'), g(r, 'Address 2')].filter(Boolean).join(', '), city: g(r, 'City'), state: ST[s.toLowerCase()] || s, zip: g(r, 'Zip Code'), referral_source: g(r, 'Referral Source'), salesperson: g(r, 'Salesperson'), made_at: d && !isNaN(d) ? d.toISOString() : null };
      if (!company) { o.job_title = g(r, 'Job Title'); o.company = g(r, 'Organization'); } if (/^\d+$/.test(g(r, 'Id'))) o[company ? 'albi_org_id' : 'albi_contact_id'] = g(r, 'Id'); return o;
    });
  }

  var TABS = { info: 'Basic Info', dates: 'Dates', timeline: 'Timeline', money: 'Financial', dry: 'Drybook', files: 'File Manager' };
  function start(el, io, saved, shell) {
    var S = saved || {}, jobs = null, cur = null, tab = TABS[S.tab] ? S.tab : 'info', view = 'All', find = '', col = {}, sort = ['', 1], folder = 'all', sub = 'notes', editing = false, dlg = null, turn = 0;
    el.className = 'jgj';
    var $ = function (s) { return el.querySelector(s); }, each = function (s, f) { Array.prototype.forEach.call(el.querySelectorAll(s), f); };
    var banner = shell ? '' : io.sample ? '<div class="test"><div class="in">Test build with made-up customers. Try anything: nothing here is saved or sent.</div></div>' : '<div class="test"><div class="in">Test build, admins only. Albi is still the real record.</div></div>';
    var go = function (h) { if (location.hash === h || (!h && !location.hash)) route(); else location.hash = h || '#jobs'; };
    var fail = function (e) { el.innerHTML = banner + '<div class="in"><div class="title"><h1>Projects</h1></div><div class="card"><p class="empty" role="alert">' + esc(e.message || 'That didn\'t work. Try again.') + '</p><button id="again">Try again</button></div></div>'; $('#again').onclick = route; };

    function route() {
      var h = location.hash.slice(1), mine = ++turn; editing = false; window.scrollTo(0, 0);
      if (shell) { shell.at(h); var own = shell.page(h); if (own) { cur = null; dlg = null; el.innerHTML = '<div class="in"><p class="hint" role="status">Opening the page.</p></div>'; return Promise.resolve(own(el, function () { return mine === turn; })).catch(fail); } }
      if (/^(directory|contacts|companies)(\/|$)/.test(h)) { cur = null; if (h !== 'directory') dir.kind = h.indexOf('companies') ? 'person' : 'company'; if (shell && h === 'directory') dir.kind = ''; dir.q = decodeURIComponent(h.split('/')[1] || (h === 'directory' ? dir.q : '')); if (h !== 'directory') dir.type = ''; return directory(); }
      if (h === 'new') return Promise.all([io.list(), staffList()]).then(function (x) { return x[0]; }).then(function (x) { if (mine === turn) { jobs = x; if (shell && shell.draft()) S.draft = shell.draft(); form(null); } }).catch(fail);
      if (/^job-/.test(h)) return io.get(h.slice(4)).then(function (d) { if (mine === turn) { if (!cur || cur.job.id !== d.job.id) { tab = TABS[S.tab] ? S.tab : 'info'; folder = 'all'; sub = 'notes'; } S.tab = null; cur = d; detail(); } }).catch(fail);
      return io.list().then(function (x) { if (mine === turn) { jobs = x; cur = null; home(); } }).catch(fail);
    }

    // ---- list: a table with a filter under each heading ----
    var COLS = [['number', 'Project'], ['customer_name', 'Customer'], ['type', 'Type'], ['addr', 'Address'], ['status', 'Status'], ['phone', 'Customer phone'], ['claim_number', 'Claim number'], ['place', 'Location'], ['salesperson', 'Sales person'], ['project_manager', 'Project manager'], ['created_at', 'Created']];
    var cell = function (j, k) { return k === 'type' ? TYPES[j.type_code] || '' : k === 'addr' ? [j.address, j.city].filter(Boolean).join(', ') : k === 'place' ? PLACES[j.location] || '' : j[k] || ''; };
    var pill = function (s) { return '<span class="st ' + (LOOK[s] || 'Waiting') + '">' + esc(s) + '</span>'; };
    function home() {
      var n = {}; jobs.forEach(function (j) { n[j.status] = (n[j.status] || 0) + 1; }); if (view !== 'All' && !n[view]) view = 'All';
      el.innerHTML = banner + '<div class="in"><div class="crumb">Projects / All</div><div class="title"><h1>Projects <span class="n">' + jobs.length + '</span></h1><div class="acts">' + (shell ? '' : '<button id="book">Directory</button>') + '<button id="enc">Bring in from Encircle</button><button class="go" id="new">+ Create new</button></div></div>' +
        '<div class="card list"><div class="tools"><select id="view" aria-label="Choose a view"><option value="All">All projects (' + jobs.length + ')</option>' + ORDER.filter(function (s) { return n[s]; }).map(function (s) { return '<option value="' + s + '"' + (s === view ? ' selected' : '') + '>' + s + ' (' + n[s] + ')</option>'; }).join('') + '</select><input id="find" type="search" placeholder="Search names, phone numbers, addresses and claims" aria-label="Search projects"></div>' +
        '<div class="scroll"><table class="plist"><thead><tr>' + COLS.map(function (c) { return '<th><button data-k="' + c[0] + '">' + c[1] + '<i></i></button></th>'; }).join('') + '</tr><tr class="flt">' + COLS.map(function (c) { return '<td><input data-c="' + c[0] + '" aria-label="Filter by ' + c[1].toLowerCase() + '" value="' + esc(col[c[0]] || '') + '"></td>'; }).join('') + '</tr></thead><tbody></tbody></table></div><p class="tot" id="tot" role="status"></p></div></div>';
      $('#find').value = find; rows();
      $('#find').oninput = function () { find = this.value; rows(); }; $('#view').onchange = function () { view = this.value; rows(); };
      $('#new').onclick = function () { go('#new'); }; $('#enc').onclick = bring; if ($('#book')) $('#book').onclick = function () { go('#directory'); };
      each('.flt input', function (i) { i.oninput = function () { col[i.dataset.c] = i.value; rows(); }; });
      each('.plist th button', function (b) { b.onclick = function () { sort = [b.dataset.k, sort[0] === b.dataset.k ? -sort[1] : 1]; rows(); }; });
    }
    function rows() {
      var q = find.toLowerCase().trim(), dig = q.replace(/\D/g, '');
      var show = jobs.filter(function (j) { return (view === 'All' || j.status === view) && COLS.every(function (c) { var f = (col[c[0]] || '').toLowerCase().trim(); return !f || (c[0] === 'created_at' ? nice(j.created_at, 1) : cell(j, c[0])).toLowerCase().indexOf(f) > -1; }) && (!q || [j.number, j.outside_number, j.customer_name, j.address, j.city, j.claim_number, j.insurer, j.project_manager].join(' ').toLowerCase().indexOf(q) > -1 || (dig.length > 3 && String(j.phone || '').replace(/\D/g, '').indexOf(dig) > -1)); });
      if (sort[0]) show.sort(function (a, b) { var x = cell(a, sort[0]), y = cell(b, sort[0]); if (sort[0] === 'status') { x = ORDER.indexOf(x); y = ORDER.indexOf(y); return (x - y) * sort[1]; } return !x ? 1 : !y ? -1 : String(x).localeCompare(String(y), 'en', { numeric: true }) * sort[1]; });
      each('.plist th button', function (b) { var on = b.dataset.k === sort[0]; b.querySelector('i').textContent = on ? (sort[1] > 0 ? ' \u2191' : ' \u2193') : ''; b.parentNode.setAttribute('aria-sort', on ? (sort[1] > 0 ? 'ascending' : 'descending') : 'none'); });
      $('.plist tbody').innerHTML = show.map(function (j) {
        return '<tr data-id="' + esc(j.id) + '"><td class="c1"><a href="#job-' + esc(j.id) + '">' + esc(j.number) + '</a></td><td class="c2">' + esc(j.customer_name) + '</td><td class="c3">' + esc(TYPES[j.type_code]) + '</td><td class="c4">' + esc(cell(j, 'addr')) + '</td><td class="c5">' + pill(j.status) + '</td>' + ['phone', 'claim_number', 'place', 'salesperson', 'project_manager'].map(function (k) { return '<td class="cx">' + esc(cell(j, k)) + '</td>'; }).join('') + '<td class="cx">' + nice(j.created_at, 1) + '</td></tr>';
      }).join('') || '<tr><td colspan="11" class="empty">' + (jobs.length ? 'No projects match. Clear the search and filters.' : 'No projects yet. Create one, or bring one in from Encircle.') + '</td></tr>';
      $('#tot').textContent = show.length === jobs.length ? count(jobs.length, 'project') : show.length + ' of ' + count(jobs.length, 'project');
      each('.plist tbody tr[data-id]', function (r) { r.onclick = function (e) { if (e.target.tagName !== 'A') go('#job-' + r.dataset.id); }; });
    }

    // ---- one project: header, numbered status steps, then the tabs in the order staff know ----
    function detail() {
      var j = cur.job, ST = steps(j.type_code), at = ST.indexOf(j.status), dr = drying(cur), c = billing(cur), miss = c.filter(function (x) { return !x[0]; }).length, water = j.type_code === 'WTR' || j.type_code === 'CT3', site = cur.equipment.filter(function (e) { return !e.removed_at; }).length, place = [j.address, j.city, j.state, j.zip].filter(Boolean).join(', ');
      var box = function (l, v, sub, alert) { return '<div class="kpi' + (alert ? ' alert' : '') + '"><div class="label">' + l + '</div><div class="value">' + v + '</div><div class="sub">' + sub + '</div></div>'; };
      var dry = dr.points.filter(function (p) { return p.dry; }).length, days = j.date_of_loss ? Math.max(0, Math.round((new Date(day(Date.now())) - new Date(j.date_of_loss)) / 864e5)) : null, photos = cur.files.filter(function (f) { return f.kind === 'photo'; }).length;
      var badge = { files: cur.files.length, timeline: cur.notes.length };
      el.innerHTML = banner + '<div class="in"><div class="crumb"><button class="back" id="back">Projects</button> / Manage details</div>' +
        '<div class="detail-head"><div class="who"><div class="detail-tag">' + esc(TYPES[j.type_code]) + '</div><h1>' + esc(j.number) + '</h1><div class="cust">' + esc(j.customer_name) + '</div><div class="contacts">' + (j.phone ? '<a href="tel:' + esc(String(j.phone).replace(/[^\d+]/g, '')) + '">' + esc(j.phone) + '</a>' : '') + (j.email ? '<a href="mailto:' + esc(j.email) + '">' + esc(j.email) + '</a>' : '') + '<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place) + '">' + esc(place) + '</a></div></div>' +
        '<div class="side"><div class="acts">' + (j.encircle_claim_id ? '' : '<button class="pillb" id="ship">Send to Encircle</button>') + '<button class="pillb" id="addnote">Add note</button><button class="pillb" id="edit">Edit</button></div><div class="tags"><span>' + esc(PLACES[j.location]) + '</span>' + (j.insurer ? '<span>' + esc(j.insurer) + '</span>' : '') + (j.outside_number ? '<span>Albi: ' + esc(j.outside_number) + '</span>' : '') + (j.encircle_claim_id ? '<span>In Encircle' + (j.encircle_sent_at ? ' since ' + nice(j.encircle_sent_at) : '') + '</span>' : '') + '</div></div></div>' +
        '<ol class="steps" aria-label="Status">' + ST.map(function (s, i) { var was = j.status !== 'Lost' && i < at, hit = cur.history.filter(function (h) { return h.detail && h.detail.status && h.detail.status[1] === s; })[0], d = i > at ? '' : hit ? hit.at : s === 'New' ? j.created_at : ''; return '<li class="' + (i === at ? 'on' : was ? 'was' : '') + '"><button data-s="' + s + '"' + (i === at ? ' aria-current="step"' : '') + '><i>' + (was ? '\u2713' : i + 1) + '</i>' + s + (d ? '<small>' + nice(d) + '</small>' : '') + '</button></li>'; }).join('') + '</ol>' +
        '<div class="kpis">' + box('Before billing', miss ? miss + ' missing' : 'Ready', miss ? 'of ' + c.length + ' things an insurer checks' : 'nothing missing', miss) + (water ? box('Drying', dr.points.length ? dry + ' of ' + dr.points.length : 'None', dr.points.length ? (dr.goals ? 'points at goal' : 'points, no dry goals set') : 'no readings yet', dr.points.length && dry < dr.points.length) : '') + box('Equipment', site, 'on site now') + box('Photos', photos, photos ? 'on this project' : 'none yet') + box('Since the loss', days == null ? 'Not set' : count(days, 'day'), j.date_of_loss ? nice(j.date_of_loss, 1) : 'no date of loss') + '</div>' +
        '<div class="tabs" role="tablist">' + Object.keys(TABS).map(function (t) { return '<button role="tab" data-t="' + t + '" aria-selected="' + (t === tab) + '">' + TABS[t] + (badge[t] ? '<span class="badge">' + badge[t] + '</span>' : '') + '</button>'; }).join('') + '</div><div class="body" id="pane" role="tabpanel"></div></div><dialog></dialog>';
      dlg = $('dialog'); dlg.onclick = function (e) { if (e.target === dlg) dlg.close(); };
      $('#back').onclick = function () { go(''); }; $('#edit').onclick = function () { editing = true; form(j); };
      if ($('#ship')) $('#ship').onclick = ship;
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
    var reach = function (t, m) { return '<td>' + (m ? '<a href="mailto:' + esc(m) + '">' + esc(m) + '</a>' : '<span class="na">N/A</span>') + '</td><td>' + (t ? '<a href="tel:' + esc(String(t).replace(/[^\d+]/g, '')) + '">' + esc(t) + '</a>' : '<span class="na">N/A</span>') + '</td>'; };
    var grid = function (title, heads, rows, none, more) { return '<section class="card"><div class="head"><h2>' + title + '</h2>' + (more || '') + '</div>' + (rows.length ? '<div class="scroll"><table><thead><tr>' + heads.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' : '<p class="empty">' + none + '</p>') + '</section>'; };
    function gear() { return cur.equipment.map(function (e) { var n = Math.ceil((new Date(e.removed_at || Date.now()) - new Date(e.placed_at)) / 864e5); return '<tr><td><b>' + esc(e.asset || '') + '</b></td><td>' + esc(material(e.type || 'Equipment')) + '</td><td>' + esc(e.label) + '</td><td>' + esc(e.room) + '</td><td>' + nice(e.placed_at) + '</td><td' + (e.removed_at ? '>' + nice(e.removed_at) : ' class="gap">Still there') + '</td><td>' + n + '</td></tr>'; }); }
    var GEAR = ['Asset', 'Type', 'Equipment', 'Room', 'Set', 'Picked up', 'Days'];
    function info(p) {
      var j = cur.job, c = billing(cur), miss = c.filter(function (x) { return !x[0]; }).length, place = [j.address, j.city, j.state, j.zip].filter(Boolean).join(', ');
      p.innerHTML = '<div class="two"><section class="card"><div class="head"><h2>Basic information</h2></div>' + facts([['Project type', TYPES[j.type_code]], ['Cause of loss', j.cause], ['Status', j.status], ['Property type', j.property_type], ['Date of loss', nice(j.date_of_loss, 1)], ['Location', PLACES[j.location]], ['Address', place], ['Referral source', j.referral_source], ['Year built', j.year_built], ['Insurance', j.insurer], ['Claim number', j.claim_number], ['Deductible', money(j.deductible_cents)]]) + (j.details ? '<div class="long"><dt>Internal details</dt><dd>' + esc(j.details) + '</dd></div>' : '') + '</section>' +
        '<section class="card"><div class="head"><h2>' + (miss ? count(miss, 'thing') + ' missing before billing' : 'Ready to bill') + '</h2></div><ul class="check">' + c.map(function (x) { return '<li class="' + (x[0] ? 'yes' : 'no') + '">' + (x[0] ? TICK : CROSS) + '<div><b>' + x[1] + '</b><small>' + esc(x[2]) + '</small></div></li>'; }).join('') + '</ul></section></div><div id="linked"></div><div id="extra"></div>' +
        peopleCards() +
        grid('Assigned equipment', GEAR, gear(), 'No equipment yet. It comes in with the project from Encircle.');
      wirePeople(); if (shell) shell.job(cur, $('#extra'));
      io.matches({ address: j.address, city: j.city }).then(function (m) { // other projects at this address
        var box = $('#linked'); if (!box || cur.job.id !== j.id) return; m = m.filter(function (x) { return x.id !== j.id; });
        if (m.length) box.innerHTML = grid('Linked projects', ['Name', 'Customer', 'Status'], m.map(function (x) { return '<tr><td><a href="#job-' + esc(x.id) + '"><b>' + esc(x.number) + '</b></a></td><td>' + esc(x.customer_name) + '</td><td>' + pill(x.status) + '</td></tr>'; }));
      }).catch(function () {});
    }
    function dates(p) {
      var j = cur.job, dr = drying(cur), by = function (a) { return a.filter(Boolean).sort(); }, ph = by(cur.files.filter(function (f) { return f.kind === 'photo'; }).map(function (f) { return f.taken_at; })), set = by(cur.equipment.map(function (e) { return e.placed_at; })), off = by(cur.equipment.map(function (e) { return e.removed_at; })), last = dr.days[dr.days.length - 1];
      var R = [['Date of loss', nice(j.date_of_loss, 1), 'Entered on the project'], ['First photo', ph.length ? nice(ph[0], 1) : '', 'From the photos'], ['Equipment set', set.length ? nice(set[0], 1) : '', 'From the equipment log'], ['First moisture reading', dr.days.length ? nice(dr.days[0], 1) : '', 'From the readings'], ['Everything dry', dr.points.length && dr.points.every(function (x) { return x.dry; }) ? nice(last, 1) : '', 'When every point reached its goal'], ['Equipment picked up', set.length && off.length === cur.equipment.length ? nice(off[off.length - 1], 1) : '', 'From the equipment log']];
      var D = j.dates || {};
      p.innerHTML = '<form class="card" id="df"><div class="head"><h2>Dates</h2></div><div class="g g3"><div><label>Created at<input disabled value="' + when(j.created_at) + '"></label></div><div><label>Last activity<input disabled value="' + when(j.updated_at || j.created_at) + '"></label></div>' + DATES.map(function (d) { return '<div><label>' + d[1] + '<input type="date" name="' + d[0] + '" value="' + esc(D[d[0]] || '') + '"></label></div>'; }).join('') + '</div><p class="msg" id="dm" role="alert"></p><p class="ends left"><button class="go" id="ds">Save</button></p></form><section class="card"><div class="head"><h2>From the field</h2></div><div class="scroll"><table><thead><tr><th>Date</th><th>When</th><th>Where it comes from</th></tr></thead><tbody>' + R.map(function (r) { return '<tr><td><b>' + r[0] + '</b></td><td' + (r[1] ? '>' + r[1] : ' class="na">Not yet') + '</td><td>' + r[2] + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
      $('#df').onsubmit = function (e) { e.preventDefault(); var o = {}, b = $('#ds'); DATES.forEach(function (d) { o[d[0]] = $('#df').elements[d[0]].value; }); b.disabled = true; io.update(j.id, { dates: o }).then(function () { return io.get(j.id); }).then(function (d) { cur = d; detail(); }).catch(function (x) { b.disabled = false; $('#dm').textContent = x.message; }); };
    }
    // ---- staff on the job, and everyone else connected to it ----
    var ROLES = [], crew = null, staffList = function () { return crew ? Promise.resolve(crew) : io.staffList().then(function (x) { crew = x; return x; }); };
    var opts = function (a, on, first) { return (first ? '<option value="">' + first + '</option>' : '') + a.map(function (x) { var v = Array.isArray(x) ? x : [x, x]; return '<option value="' + esc(v[0]) + '"' + (v[0] === on ? ' selected' : '') + '>' + esc(v[1]) + '</option>'; }).join(''); };
    var kinds = function (x) { return (x.types || []).filter(function (t) { return t !== 'Subcontractor' || !(x.trades || []).length; }).concat((x.trades || []).length ? ['Sub: ' + x.trades.join(', ')] : []).join(', '); };
    var who = function (x) { return [x.company, kinds(x), x.phone, x.email, x.city].filter(Boolean).join(', '); };
    function box(html) { if (!dlg || !el.contains(dlg)) { dlg = document.createElement('dialog'); el.appendChild(dlg); dlg.onclick = function (e) { if (e.target === dlg) dlg.close(); }; } dlg.innerHTML = '<div class="d">' + html + '</div>'; if (!dlg.open) dlg.showModal(); var x = q1('#x'); if (x) x.onclick = shut; }
    function busy(b, go) { b.disabled = true; q1('#pm').textContent = ''; go().catch(function (e) { b.disabled = false; var m = q1('#pm'); if (m) m.textContent = e.message; }); }
    var MSG = '<p class="msg" id="pm" role="alert"></p>', FITS = [[/sales|project manager/i, 'Project Manager'], [/estimator/i, 'Estimator'], [/carpenter/i, 'Carpenter'], [/tech/i, 'Technician'], [/office|admin/i, 'Accountant/Billing']];
    var fits = function (r) { var f = FITS.filter(function (x) { return x[0].test(r || ''); })[0]; return f ? f[1] : 'Technician'; };
    function addStaff() {
      var id = cur.job.id; box('<h2>Add staff</h2><p role="status">Getting the staff list.</p><p class="ends"><button id="x">Cancel</button></p>');
      staffList().then(function (c) {
        if (!dlg.open) return;
        box('<h2>Add staff</h2><p>Everyone active on your employee list.</p><label>Staff<select id="se">' + opts(c.people.map(function (p) { return [p.id, p.name + (p.role ? ' (' + p.role.replace(/,\s*/g, ', ') + ')' : '')]; }), '', 'Choose') + '</select></label><label>Role on this job<select id="sr">' + opts(c.roles) + '</select></label>' + MSG + '<p class="ends"><button id="x">Cancel</button><button class="go" id="sy">Add</button></p>');
        q1('#se').onchange = function () { q1('#pm').textContent = ''; var p = c.people.filter(function (p) { return p.id === q1('#se').value; })[0]; if (p) q1('#sr').value = fits(p.role); };
        q1('#sy').onclick = function () { if (!q1('#se').value) { q1('#pm').textContent = 'Choose who to add.'; return; } busy(this, function () { return io.staffAdd(id, q1('#se').value, q1('#sr').value).then(function () { return fresh(id); }); }); };
      }).catch(function (e) { box('<h2>Add staff</h2><p role="alert">' + esc(e.message) + '</p><p class="ends"><button id="x">Close</button></p>'); });
    }
    function takeOff(name, role, go) { var id = cur.job.id; box('<h2>Take ' + esc(name) + ' off this job?</h2><p>They are on it as ' + esc(role) + '. The history keeps that they were.</p>' + MSG + '<p class="ends"><button id="x">Cancel</button><button class="go" id="ty">Take off</button></p>'); q1('#ty').onclick = function () { busy(this, function () { return go(id).then(function () { return fresh(id); }); }); }; }
    function addPerson() {
      var id = cur.job.id, last = 0, timer;
      box('<h2>Add a relationship</h2><label>Search the directory<input id="pq" type="search" autocomplete="off" placeholder="Name, company, phone or email"></label><div id="ph" class="found"></div>' + MSG + '<p class="ends"><button id="pn">Add someone new</button><button id="x">Cancel</button></p>');
      var look = function () { var n = ++last, t = q1('#pq').value; io.directory({ q: t, limit: 8 }).then(function (r) { var h = q1('#ph'); if (n !== last || !h) return; h.innerHTML = r.people.length ? '<ul class="hits">' + r.people.map(function (x, i) { return '<li><div><b>' + esc(x.name) + '</b><small>' + esc(who(x)) + '</small></div><button data-i="' + i + '">Choose</button></li>'; }).join('') + '</ul>' + (r.found > r.people.length ? '<small>' + (r.found - r.people.length) + ' more. Keep typing to narrow it.</small>' : '') : '<p class="empty">Nobody by that name yet. Add them as new.</p>'; Array.prototype.forEach.call(h.querySelectorAll('button'), function (b) { b.onclick = function () { relate(r.people[+b.dataset.i]); }; }); }).catch(function (e) { var m = q1('#pm'); if (m) m.textContent = e.message; }); };
      q1('#pq').oninput = function () { clearTimeout(timer); timer = setTimeout(look, 250); }; q1('#pq').focus(); look();
      q1('#pn').onclick = function () { var t = q1('#pq').value.trim(); person({ name: /\d|@/.test(t) ? '' : t }, function (x) { relate(x); }); };
    }
    function relate(x) {
      var id = cur.job.id, R = ROLES.filter(function (r) { return r !== 'Customer'; }), on = (x.types || []).filter(function (t) { return R.indexOf(t) > -1; })[0];
      box('<h2>' + esc(x.name) + '</h2><p>' + esc(who(x)) + '</p><label>How they relate to this job<select id="rr">' + opts(R, on, 'Choose') + '</select></label>' + MSG + '<p class="ends"><button id="x">Cancel</button><button class="go" id="ry">Add to this job</button></p>');
      q1('#ry').onclick = function () { if (!q1('#rr').value) { q1('#pm').textContent = 'Choose how they relate to this job.'; return; } busy(this, function () { return io.personAdd(id, x.id, q1('#rr').value).then(function () { return fresh(id); }); }); };
    }
    // New, or a change to one. Before saving a new one it shows anyone already there with the same name, phone or email.
    function person(v, done) {
      var pid = v.person_id || null, others = v.other_jobs || 0, F2 = [['company', 'Company', 1], ['job_title', 'Job title', 1], ['phone', 'Phone number'], ['email', 'Email'], ['address', 'Address'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP code']];
      box('<h2>' + (pid ? 'Edit ' + esc(v.name) : 'Add to the directory') + '</h2>' + (others ? '<p class="warnline">Also on ' + count(others, 'other job') + '. A change here shows there too.</p>' : '') + '<form id="pf" class="g g2"><label>Name <input name="name" autocomplete="off" value="' + esc(v.name || '') + '"></label><label>Kind<select name="kind"' + (pid ? ' disabled' : '') + '>' + opts([['person', 'Person'], ['company', 'Company']], v.kind || 'person') + '</select></label>' + F2.map(function (f) { return '<label' + (f[2] ? ' class="ponly"' : '') + '>' + f[1] + '<input name="' + f[0] + '" autocomplete="off" value="' + esc(v[f[0]] || '') + '"></label>'; }).join('') + '<button hidden></button></form>' + MSG + '<div id="pa"></div><p class="ends"><button id="x">Cancel</button><button class="go" id="py">Save</button></p>');
      var F = q1('#pf'), kind = function () { Array.prototype.forEach.call(dlg.querySelectorAll('.ponly'), function (l) { l.hidden = F.elements.kind.value === 'company'; }); }; F.elements.kind.onchange = kind; kind();
      var save = function (sure) { busy(q1('#py'), function () {
        var o = { kind: F.elements.kind.value, name: F.elements.name.value.trim() }; F2.forEach(function (f) { o[f[0]] = f[2] && o.kind === 'company' ? '' : F.elements[f[0]].value.trim(); });
        return io.personSave(o, pid, sure).then(function (r) {
          if (!r.ask) return done(Object.assign(o, { id: r.id, types: v.types || [] }));
          q1('#py').disabled = false; q1('#pa').innerHTML = '<div class="same"><b>Already in the directory?</b><ul class="hits">' + r.ask.map(function (h, i) { return '<li><div><b>' + esc(h.name) + '</b><small>' + esc(who(h)) + '</small></div><button type="button" data-i="' + i + '">Use this one</button></li>'; }).join('') + '</ul><button type="button" id="ps">No, save as new</button></div>';
          Array.prototype.forEach.call(dlg.querySelectorAll('#pa [data-i]'), function (b) { b.onclick = function () { done(r.ask[+b.dataset.i], true); }; }); q1('#ps').onclick = function () { save(true); }; q1('#pa').scrollIntoView({ block: 'nearest' });
        }); }); };
      q1('#py').onclick = function () { save(false); }; F.onsubmit = function (e) { e.preventDefault(); save(false); };
    }
    function peopleCards() {
      var j = cur.job, P = cur.people || [], S2 = cur.staff || [], has = function (r) { return S2.some(function (s) { return s.role === r; }); }, loose = [[j.project_manager, 'Project Manager'], [j.salesperson, 'Salesperson']].filter(function (x) { return x[0] && !has(x[1]); }), na = '<span class="na">N/A</span>'; ROLES = cur.people_roles || ROLES;
      return grid('Relationships', ['Name', 'Relationship', 'Email', 'Phone number', 'Address', ''], P.map(function (x, i) { var main = x.role === 'Customer' && x.from_job, at = [x.address, x.city, x.state, x.zip].filter(Boolean).join(', '); return '<tr><td><b>' + esc(x.name) + '</b>' + (x.company ? '<small>' + esc(x.company) + '</small>' : '') + '</td><td>' + esc(x.role) + '</td>' + reach(x.phone, x.email) + '<td>' + (esc(at) || na) + '</td><td class="do"><button data-pe="' + i + '">Edit</button>' + (main ? '' : '<button data-pr="' + i + '">Remove</button>') + '</td></tr>'; }), '', '<button id="ap">+ Add relationship</button>') +
        grid('Assigned staff', ['Staff', 'Project role', 'Email', 'Phone number', ''], S2.map(function (x, i) { return '<tr><td><b>' + esc(x.name) + '</b>' + (x.left ? '<small>No longer on staff</small>' : '') + '</td><td>' + esc(x.role) + '</td>' + reach(x.phone, x.email) + '<td class="do"><button data-sr="' + i + '">Remove</button></td></tr>'; }).concat(loose.map(function (x) { return '<tr><td><b>' + esc(x[0]) + '</b><small>Name only, not picked from the staff list</small></td><td>' + x[1] + '</td><td>' + na + '</td><td>' + na + '</td><td></td></tr>'; })), 'Nobody is assigned yet.', '<button id="as">+ Add staff</button>');
    }
    function wirePeople() {
      var id = cur.job.id; $('#ap').onclick = addPerson; $('#as').onclick = addStaff;
      each('[data-pe]', function (b) { b.onclick = function () { person(cur.people[+b.dataset.pe], function () { return fresh(id); }); }; });
      each('[data-pr]', function (b) { b.onclick = function () { var x = cur.people[+b.dataset.pr]; takeOff(x.name, x.role, function (id) { return io.personRemove(id, x.link); }); }; });
      each('[data-sr]', function (b) { b.onclick = function () { var x = cur.staff[+b.dataset.sr]; takeOff(x.name, x.role, function (id) { return io.staffRemove(id, x.link); }); }; });
    }

    // ---- the directory: one record per person or company, searched on the server, 50 at a time ----
    var dir = { q: '', kind: '', type: '' }, pulled = 0;
    function directory() {
      el.innerHTML = banner + '<div class="in"><div class="crumb"><button class="back" id="back">' + (shell ? 'Relationships</button> / ' + (dir.kind === 'company' ? 'Organizations' : dir.kind ? 'Contacts' : 'All') : 'Projects</button> / Directory') + '</div><div class="title"><h1>' + (shell && dir.kind ? dir.kind === 'company' ? 'Organizations' : 'Contacts' : 'Directory') + ' <span class="n" id="dn"></span></h1><div class="acts"><button id="dr" hidden></button><button id="dl">Bring in from Albi</button><button class="go" id="da">+ Add</button></div></div><p id="du" role="status" class="hint"></p><div class="card list"><div class="tools three"><select id="dk" aria-label="People or companies">' + opts([['', 'People and companies'], ['person', 'People'], ['company', 'Companies']], dir.kind) + '</select><select id="dt" aria-label="Type"><option value="">Every type</option></select><input id="dq" type="search" placeholder="Search names, companies, phone numbers and emails" aria-label="Search the directory"></div><div class="scroll"><table class="dir"><thead><tr><th>Name</th><th>Type</th><th>Company</th><th>Phone number</th><th>Email</th><th>Town</th><th>Comes from</th><th>Jobs</th></tr></thead><tbody></tbody></table></div><p class="tot" role="status"></p></div></div>'; dlg = null;
      $('#back').onclick = function () { go(shell ? '#directory' : ''); }; $('#dq').value = dir.q; var shown = [], last = 0, timer;
      var load = function (more) { var n = ++last; return io.directory({ q: dir.q, kind: dir.kind, type: dir.type, skip: more === 1 ? shown.length : 0, limit: 50 }).then(function (r) {
        if (n !== last || !$('.dir')) return; shown = more === 1 ? shown.concat(r.people) : r.people; $('#dn').textContent = (shell && dir.kind ? r.found : r.total).toLocaleString('en-US'); $('#dt').innerHTML = opts(r.types, dir.type, 'Every type');
        $('#dr').hidden = !r.review; $('#dr').textContent = r.review === 1 ? '1 possible repeat' : r.review.toLocaleString('en-US') + ' possible repeats';
        $('.dir tbody').innerHTML = shown.map(function (x, i) { var j = (x.jobs || 0) + (x.rebuild_jobs || 0); return '<tr><td><button class="lnk" data-i="' + i + '">' + esc(x.name) + '</button>' + (x.job_title ? '<small>' + esc(x.job_title) + '</small>' : '') + '</td><td>' + esc(kinds(x)) + '</td><td>' + esc(x.company || '') + '</td><td>' + esc(x.phone || '') + '</td><td>' + esc(x.email || '') + '</td><td>' + esc(x.city || '') + '</td><td>' + esc((x.came_from || ['Added here']).join(', ')) + '</td><td>' + (j || '') + '</td></tr>'; }).join('') || '<tr><td colspan="8" class="empty">' + (r.total ? 'Nobody matches. Clear the search.' : 'Empty so far. Bring your contacts in from Albi, or add someone.') + '</td></tr>';
        $('.tot').innerHTML = 'Showing ' + shown.length + ' of ' + r.found.toLocaleString('en-US') + (shown.length < r.found ? ' <button id="dm">Show more</button>' : ''); if ($('#dm')) $('#dm').onclick = function () { this.disabled = true; load(1); };
        each('.dir [data-i]', function (b) { b.onclick = function () { card(shown[+b.dataset.i], load); }; });
        if (r.follows && Date.now() - pulled > 6e5) { pulled = Date.now(); follow(load); }
      }).catch(fail); };
      $('#dq').oninput = function () { dir.q = this.value; clearTimeout(timer); timer = setTimeout(load, 250); }; $('#dk').onchange = function () { dir.kind = this.value; load(); }; $('#dt').onchange = function () { dir.type = this.value; load(); };
      $('#da').onclick = function () { person({}, function () { shut(); return load(); }); }; $('#dl').onclick = function () { fromAlbi(load); }; $('#dr').onclick = function () { repeats(load); }; return load();
    }
    function follow(load) { // brings over what was added or changed in the sales app and on the platform since last time
      var sum = 0, step = function () { return io.directoryPull().then(function (r) { sum += r.done; var u = $('#du'); if (u) u.textContent = r.done ? 'Bringing in new and changed contacts: ' + sum.toLocaleString('en-US') + ' so far.' : ''; if (r.done >= 300) return step(); if (u) u.textContent = sum ? sum.toLocaleString('en-US') + ' new or changed ' + (sum === 1 ? 'contact' : 'contacts') + ' came in from the platform and the sales app.' : ''; if (sum) return load(); }); };
      return step().catch(function (e) { var u = $('#du'); if (u) u.textContent = 'New contacts could not be brought in just now. ' + e.message; });
    }
    var FROM = { albi_company: 'Albi, companies', albi_contact: 'Albi, contacts', albi_export: 'Albi, newest list', sales_partner: 'Sales app, partners', sales_contact: 'Sales app, contacts', sub: 'Platform, subs', sub_person: 'Platform, subs', rebuild_job: 'Rebuild job', rebuild_albi: 'Rebuild job, from Albi', door_knock: 'Sales app, loss chase', rebuttal: 'Adjuster rebuttals' };
    function card(x, load) { // one person or company: how to reach them, their jobs, and everywhere they came from
      box('<h2>' + esc(x.name) + '</h2>' + facts([['Type', kinds(x)], ['Company', x.company], ['Phone number', [x.phone].concat(x.more_phones || []).filter(Boolean).join(', ')], ['Email', [x.email].concat(x.more_emails || []).filter(Boolean).join(', ')], ['Address', [x.address, x.city, x.state, x.zip].filter(Boolean).join(', ')]]) + '<div id="pw"><p class="hint" role="status">Looking up their history.</p></div>' + '<p class="ends"><button id="x">Close</button><button class="go" id="ce">Edit</button></p>');
      q1('#ce').onclick = function () { person(Object.assign({ person_id: x.id, other_jobs: x.jobs }, x), function () { shut(); return load(); }); };
      io.personMore(x.id).then(function (m) {
        var w = q1('#pw'); if (!w) return; var H = function (t, a) { return a.length ? '<h3>' + t + '</h3><ul class="plainlist">' + a.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>' : ''; };
        w.innerHTML = H('Jobs', m.jobs.map(function (j) { return '<a href="#job-' + esc(j.id) + '">' + esc(j.number) + '</a>, ' + esc(j.role); }).concat(m.rebuild.map(function (r) { return esc(r) + ', on Rebuild'; }))) +
          H('Sales history', m.sales.map(function (s) { return esc([s.rep && 'Rep: ' + s.rep, s.visits ? count(s.visits, 'visit') : '', s.last_visit && 'last on ' + nice(s.last_visit, 1)].filter(Boolean).join(', ') || 'No visits yet') + (s.notes ? '<br>' + esc(s.notes) : '') + (s.last_talk ? '<br>' + esc(s.last_talk) : ''); })) +
          H('Where this came from', m.sources.map(function (s) { return '<b>' + (FROM[s.src] || esc(s.src)) + '</b>: ' + esc([s.name, s.phone, s.email].filter(Boolean).join(', ')); })); Array.prototype.forEach.call(w.querySelectorAll('a'), function (a) { a.onclick = shut; });
      }).catch(function (e) { var w = q1('#pw'); if (w) w.innerHTML = '<p class="msg">' + esc(e.message) + '</p>'; });
    }
    // Pairs that may be the same. Nothing is joined until someone says so, and the last answer can be taken back.
    function repeats(after) {
      var done = null, show = function () { return io.reviewList().then(function (r) {
        var p = r.pairs[0], undo = done ? '<p class="hint">' + done.text + ' <button id="ru">Undo</button></p>' : '';
        if (!p) box('<h2>Possible repeats</h2>' + undo + '<p>Nothing left to look at.</p><p class="ends"><button id="x">Close</button></p>');
        else {
          var side = function (x, i) { return '<div class="side2"><b>' + esc(x.name) + '</b>' + [kinds(x), x.company, x.phone, x.email, [x.address, x.city].filter(Boolean).join(', ')].filter(Boolean).map(function (t) { return '<small>' + esc(t) + '</small>'; }).join('') + '<button data-k="' + i + '">Same, keep this name</button></div>'; };
          box('<h2>Are these the same?</h2><p class="hint">' + esc(p.why) + '. ' + (r.left === 1 ? 'The last one.' : r.left.toLocaleString('en-US') + ' left.') + '</p>' + undo + '<div class="pair">' + side(p.two[0], 0) + side(p.two[1], 1) + '</div>' + MSG + '<p class="ends"><button id="x">Close</button><button class="go" id="rn">Not the same</button></p>');
          var say = function (b, keep, other, same) { busy(b, function () { return io.reviewDecide(keep.id, other.id, same).then(function () { done = { keep: keep.id, other: other.id, text: same ? esc(other.name) + ' was joined to ' + esc(keep.name) + '.' : 'Kept apart.' }; return show(); }); }); };
          Array.prototype.forEach.call(dlg.querySelectorAll('[data-k]'), function (b) { b.onclick = function () { say(b, p.two[+b.dataset.k], p.two[1 - b.dataset.k], true); }; }); q1('#rn').onclick = function () { say(this, p.two[0], p.two[1], false); };
        }
        if (q1('#ru')) q1('#ru').onclick = function () { this.disabled = true; var d = done; io.reviewDecide(d.keep, d.other, false, true).then(function () { done = null; return show(); }).catch(function (e) { done = null; if (q1('#pm')) q1('#pm').textContent = e.message; }); };
      }); };
      box('<h2>Possible repeats</h2><p role="status">Getting the list.</p><p class="ends"><button id="x">Close</button></p>'); dlg.onclose = function () { this.onclose = null; after(); }; show().catch(function (e) { box('<h2>Possible repeats</h2><p role="alert">' + esc(e.message) + '</p><p class="ends"><button id="x">Close</button></p>'); });
    }
    // Albi's own Excel export of its Contacts and Organizations lists. Read here in the browser, then saved to the private directory.
    function fromAlbi(after) {
      var sets = [], all = function () { return sets.reduce(function (a, s) { return a.concat(s.rows); }, []); };
      box('<h2>Bring in from Albi</h2><ol class="how"><li>In Albi open <b>Relationships</b>, then <b>Contacts</b>, and press <b>Export to Excel</b>.</li><li>Do the same under <b>Organizations</b>.</li><li>' + (io.sample ? 'Choose both files. Here in the preview, a made-up list stands in for them.' : 'Choose both files here.') + '</li></ol>' + (io.sample ? '<p><button id="fs">Use the made-up list</button></p>' : '<label>The files from Albi<input id="ff" type="file" multiple accept=".xlsx,.csv"></label>') + '<p id="fw" role="status"></p>' + MSG + '<div class="bar" hidden><i style="width:0"></i></div><p class="ends"><button id="x">Close</button><button class="go" id="fy" disabled>Bring them in</button></p>');
      var ready = function () { var c = function (k) { return all().filter(function (r) { return r.kind === k; }).length; }, n = function (k, w) { return c(k).toLocaleString('en-US') + ' ' + w; }; q1('#fw').textContent = all().length ? 'Found ' + n('person', 'people') + ' and ' + n('company', 'companies') + '. Anyone already here is updated, not doubled.' : ''; q1('#fy').disabled = !all().length; };
      if (io.sample) q1('#fs').onclick = function () { sets = [{ rows: io.albiList() }]; ready(); };
      else q1('#ff').onchange = function () { q1('#pm').textContent = ''; Promise.all(Array.prototype.map.call(this.files, function (f) { return readSheet(f).then(fromExport).then(function (rows) { return { rows: rows }; }); })).then(function (x) { sets = x; ready(); }).catch(function (e) { sets = []; ready(); q1('#pm').textContent = e.message; }); };
      var finished = function (sum, n) { // one plain ending: what came in, and one button
        if (!dlg.open) return;
        box('<h2>Done</h2><p role="status">' + (n === 1 ? 'The one contact in your file is in.' : 'All ' + n.toLocaleString('en-US') + ' in your file are in.') + ' ' + sum.added.toLocaleString('en-US') + ' added, ' + sum.updated.toLocaleString('en-US') + ' already here and updated.</p><p class="ends"><button id="x" class="go">Close</button></p>'); q1('#x').focus();
      };
      q1('#fy').onclick = function () { busy(this, function () {
        var rows = all().sort(function (a, b) { return (a.kind === 'company' ? 0 : 1) - (b.kind === 'company' ? 0 : 1); }), at = 0, sum = { added: 0, updated: 0 }; q1('.bar').hidden = false;
        var step = function () { return io.directoryLoad(rows.slice(at, at + 200)).then(function (r) { at += 200; sum.added += r.added; sum.updated += r.updated; if (!q1('#fw')) return; q1('.bar i').style.width = Math.min(100, 100 * at / rows.length) + '%'; if (at < rows.length) { q1('#fw').textContent = at.toLocaleString('en-US') + ' of ' + rows.length.toLocaleString('en-US') + ' done. Keep this page open.'; return step(); } finished(sum, rows.length); return after(); }); };
        return step(); }); };
    }

    // ---- Send to Encircle: shows what goes, looks for the job there first, and asks. Each one costs JG a job in Encircle. ----
    var SENT = [['policyholder_name', 'Customer'], ['contractor_identifier', 'Job number'], ['full_address', 'Address'], ['policyholder_phone_number', 'Phone'], ['policyholder_email_address', 'Email'], ['type_of_loss', 'Type of loss'], ['loss_details', 'Cause'], ['date_of_loss', 'Date of loss'], ['insurance_company_name', 'Insurance company'], ['insurer_identifier', 'Claim number'], ['policy_number', 'Policy number'], ['adjuster_name', 'Adjuster'], ['project_manager_name', 'Project manager']];
    var q1 = function (s) { return dlg.querySelector(s); }, shut = function () { dlg.close(); }, fresh = function (id) { return io.get(id).then(function (d) { if (cur && cur.job.id === id) { cur = d; if (dlg.open) dlg.close(); detail(); } }); };
    var numberForm = '<form id="nf"><label>Albi job number<input name="n" placeholder="Lastname-1234-WTR" autocomplete="off"></label><p class="msg" id="nm" role="alert"></p><p class="ends left"><button class="go" id="ny">Save</button></p></form>';
    function numbered(box) { var id = cur.job.id, f = box.querySelector('#nf'); if (f) f.onsubmit = function (e) { e.preventDefault(); var b = f.querySelector('#ny'); b.disabled = true; f.querySelector('#nm').textContent = ''; io.jobNumber(id, f.elements.n.value.trim()).then(function () { return fresh(id); }).catch(function (x) { b.disabled = false; f.querySelector('#nm').textContent = x.message; }); }; }
    function ship() {
      var id = cur.job.id, busy = false; dlg.innerHTML = '<div class="d"><h2>Send to Encircle</h2><p role="status">Looking in Encircle first.</p><p class="ends"><button id="x">Cancel</button></p></div>'; if (!dlg.open) dlg.showModal(); q1('#x').onclick = shut;
      io.encircleCheck(id).then(function (c) {
        if (!dlg.open || !cur || cur.job.id !== id) return;
        if (!c.number) { dlg.innerHTML = '<div class="d"><h2>Send to Encircle</h2><p>Encircle needs the real job number. Add the one Albi gave this job.</p>' + numberForm + '<p class="ends"><button id="x">Cancel</button></p></div>'; q1('#x').onclick = shut; numbered(dlg); return; }
        var same = (c.already || []).filter(function (a) { return a.same; }), near = (c.already || []).filter(function (a) { return !a.same; }), P = c.places || [];
        var what = '<dl class="sent">' + SENT.filter(function (f) { return c.will[f[0]]; }).map(function (f) { return '<div><dt>' + f[1] + '</dt><dd>' + esc(f[0] === 'date_of_loss' ? nice(c.will[f[0]], 1) : c.will[f[0]]) + '</dd></div>'; }).join('') + '</dl>';
        var hits = function (a) { return '<ul class="hits">' + a.map(function (h) { return '<li><div><b>' + esc(h.number || h.name) + '</b><small>' + esc([h.name, h.address, h.made ? 'made ' + nice(h.made, 1) : ''].filter(Boolean).join(', ')) + '</small></div><button data-l="' + esc(h.claim) + '">Link to this one</button></li>'; }).join('') + '</ul>'; };
        dlg.innerHTML = '<div class="d"><h2>' + (same.length ? 'Encircle already has this job' : 'Send this job to Encircle?') + '</h2>' + (same.length ? '<p>Linking to it uses no paid job.</p>' + hits(same) : '<p><b>This uses one paid Encircle job.</b> It can\'t be taken back from here.</p>' + (near.length ? '<div class="same"><p><b>Encircle has a job at this address.</b> If it is this one, link to it and pay nothing.</p>' + hits(near) + '</div>' : '') + what + (P.length > 1 ? '<label>Encircle company<select id="pl"><option value="">Choose</option>' + P.map(function (x, i) { return '<option value="' + i + '">' + esc(x.name) + '</option>'; }).join('') + '</select></label>' : '')) +
          (c.on ? '' : '<p class="off">Sending isn\'t turned on yet. This only shows what would go.</p>') + '<p class="msg" id="em" role="alert"></p><p class="ends"><button id="x">Cancel</button>' + (same.length ? '' : '<button class="go" id="ey"' + (c.on ? '' : ' disabled') + '>' + (near.length ? 'Send as a new paid job' : 'Send, use one paid job') + '</button>') + '</p></div>';
        q1('#x').onclick = shut;
        var run = function (f) { if (busy) return; busy = true; q1('#em').textContent = ''; Array.prototype.forEach.call(dlg.querySelectorAll('button'), function (b) { b.disabled = true; }); f().then(function () { return fresh(id); }).catch(function (e) { busy = false; Array.prototype.forEach.call(dlg.querySelectorAll('button'), function (b) { b.disabled = false; }); q1('#em').textContent = e.message; }); };
        Array.prototype.forEach.call(dlg.querySelectorAll('[data-l]'), function (b) { b.onclick = function () { run(function () { return io.encircleLink(id, +b.dataset.l); }); }; });
        if (q1('#ey') && c.on) q1('#ey').onclick = function () { var pl = q1('#pl'), x = pl ? P[pl.value] : P[0]; if (pl && !pl.value) { q1('#em').textContent = 'Choose which Encircle company this job belongs to.'; return; } run(function () { return io.encircleSend(id, { organization_id: x && x.organization_id, brand_id: x && x.brand_id, seen: near.map(function (h) { return h.claim; }) }); }); };
      }).catch(function (e) { if (dlg.open) { dlg.innerHTML = '<div class="d"><h2>Send to Encircle</h2><p role="alert">' + esc(e.message) + '</p><p class="ends"><button id="x">Close</button></p></div>'; q1('#x').onclick = shut; } });
    }

    // ---- money, as QuickBooks has it ----
    var usd = function (c) { return (c < 0 ? '-' : '') + '$' + (Math.abs(c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
    function moneyTab(p) {
      var j = cur.job, sw = (cur.switches || {}).quickbooks || 'off', m = cur.money && cur.money.v, real = j.outside_number || !/-T\d+-/.test(j.number), top = '';
      var box = function (l, v, sub, alert) { return '<div class="kpi' + (alert ? ' alert' : '') + '"><div class="label">' + l + '</div><div class="value">' + v + '</div><div class="sub">' + sub + '</div></div>'; };
      if (m) {
        var by = {}, inc = m.income, pct = inc ? Math.round(100 * m.profit / inc) : null, cost = m.lines.filter(function (l) { return /cost|expense/.test(l.kind); }); cost.forEach(function (l) { var a = String(l.account || 'Other').replace(/^\d+(\.\d+)?\s+/, ''); by[a] = (by[a] || 0) + l.cents; });
        var table = function (title, heads, rows, none) { return '<section class="card"><div class="head"><h2>' + title + '</h2></div>' + (rows.length ? '<div class="scroll"><table class="cash"><thead><tr>' + heads.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' : '<p class="empty">' + none + '</p>') + '</section>'; };
        top = '<div class="kpis">' + box('Billed', usd(m.billed), 'invoices') + box('Paid', usd(m.paid), 'payments received') + box('Still owed', usd(m.owed), m.owed ? 'open on invoices' : 'nothing open', m.owed > 0) + box('Job costs', usd(m.costs), 'bills, cards and overhead') + box('Profit', usd(m.profit), pct == null ? 'nothing billed yet' : pct + '% of income', m.profit < 0) + '</div><div class="qb"><span>From QuickBooks, read ' + when(cur.money.read_at) + '</span><button id="qr">Refresh</button><p class="msg" id="qm" role="alert"></p></div><div class="two even">' +
          table('Invoices and payments', ['Date', 'What', 'Number', 'Amount', 'Still owed'], m.papers.map(function (x) { return '<tr><td>' + nice(x.date, 1) + '</td><td>' + esc(x.type) + '</td><td>' + esc(x.no || '') + '</td><td>' + usd(x.cents) + '</td><td' + (x.open ? ' class="gap"' : '') + '>' + (x.type === 'Invoice' ? usd(x.open) : '') + '</td></tr>'; }), 'No invoices or payments in QuickBooks yet.') +
          table('Costs by category', ['Category', 'Amount'], Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + usd(by[k]) + '</td></tr>'; }), 'No costs in QuickBooks yet.') + '</div>' +
          table('Every cost on this job', ['Date', 'What', 'Who or memo', 'Category', 'Amount'], cost.sort(function (a, b) { return a.date < b.date ? 1 : -1; }).map(function (l) { return '<tr><td>' + nice(l.date, 1) + '</td><td>' + esc(l.type) + '</td><td>' + esc(l.memo || l.who || '') + '</td><td>' + esc(String(l.account || '').replace(/^\d+(\.\d+)?\s+/, '')) + '</td><td>' + usd(l.cents) + '</td></tr>'; }), 'No costs in QuickBooks yet.');
      } else top = '<section class="card"><div class="head"><h2>QuickBooks</h2></div>' + (sw === 'off' ? '<p>QuickBooks isn\'t connected to this page yet. Once it is, invoices, payments, costs and profit for this job show here. Keep using Albi and QuickBooks until then.</p>' : j.qb_customer_id ? '<p>This job is linked to QuickBooks.</p><p class="msg" id="qm" role="alert"></p><p class="ends left"><button class="go" id="qr">Read its figures</button></p>' : real ? '<p>This job isn\'t linked to QuickBooks yet.</p><p class="msg" id="qm" role="alert"></p><p class="ends left"><button class="go" id="qs">' + (sw === 'create' ? 'Set up in QuickBooks' : 'Find it in QuickBooks') + '</button></p>' : '<p>Add the number Albi gave this job, and its figures come in from QuickBooks.</p>' + numberForm) + '</section>';
      p.innerHTML = top + '<section class="card"><div class="head"><h2>Insurance</h2></div>' + facts([['Insurance company', j.insurer], ['Claim number', j.claim_number], ['Policy number', j.policy_number], ['Deductible', money(j.deductible_cents)], ['Adjuster', j.adjuster_name], ['Adjuster phone', j.adjuster_phone], ['Adjuster email', j.adjuster_email]]) + '</section>';
      numbered(p);
      var bad = function (b) { return function (e) { b.disabled = false; var m = $('#qm'); if (m) m.textContent = e.message; }; };
      if ($('#qr')) $('#qr').onclick = function () { var b = this; b.disabled = true; $('#qm').textContent = ''; io.qbRefresh(j.id).then(function () { return fresh(j.id); }).catch(bad(b)); };
      if ($('#qs')) $('#qs').onclick = function () { link(this); };
      function link(b, choice) {
        b.disabled = true; if ($('#qm')) $('#qm').textContent = '';
        io.qbSetup(j.id, choice).then(function (r) {
          if (!r || !r.ask) return fresh(j.id); b.disabled = false;
          dlg.innerHTML = '<div class="d"><h2>Is this the same customer?</h2><p>QuickBooks already has <b>' + esc(r.ask.name) + '</b>, with different details.</p>' + facts([['Phone', r.ask.phone], ['Email', r.ask.email], ['Address', [r.ask.address, r.ask.city].filter(Boolean).join(', ')]]) + '<p class="ends"><button id="x">Cancel</button><button id="nw">No, a new customer</button><button id="sm2">Yes, the same</button></p></div>'; dlg.showModal();
          q1('#x').onclick = shut; q1('#nw').onclick = function () { shut(); link(b, 'new'); }; q1('#sm2').onclick = function () { shut(); link(b, 'same'); };
        }).catch(bad(b));
      }
    }
    function minis(dr) {
      var top = Math.max.apply(null, dr.points.map(function (p) { return Math.max.apply(null, Object.keys(p.by).map(function (k) { return p.by[k]; }).concat(p.goal || 0)); })) * 1.1 || 1, W = 200, H = 96, n = Math.max(1, dr.days.length - 1);
      var X = function (k) { return 5 + dr.days.indexOf(k) / n * (W - 10); }, Y = function (v) { return H - 4 - v / top * (H - 10); };
      return '<div class="minis">' + dr.points.map(function (p) {
        var ks = dr.days.filter(function (k) { return p.by[k] != null; });
        return '<div><h3>' + esc(p.name) + '</h3><small>' + esc(p.room || '') + '</small><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(p.name + ' from ' + p.by[ks[0]] + ' to ' + p.last + ', goal ' + p.goal) + '">' + (p.goal != null ? '<rect x="0" y="' + Y(p.goal) + '" width="' + W + '" height="' + (H - Y(p.goal)) + '" fill="#dff3e7"/>' : '') +
          '<polyline fill="none" stroke="' + (p.dry ? '#1f8b4c' : '#e85d04') + '" stroke-width="3" vector-effect="non-scaling-stroke" points="' + ks.map(function (k) { return X(k).toFixed(1) + ',' + Y(p.by[k]).toFixed(1); }).join(' ') + '"/></svg><span class="big' + (p.dry ? '' : ' wet') + '">' + esc(p.last) + (p.unit === 'pt' ? ' pt' : '%') + '</span><small>' + (p.removed ? 'Removed' : 'Goal ' + esc(p.goal == null ? 'not set' : p.goal + '%')) + '</small></div>';
      }).join('') + '</div>';
    }
    // ---- files: folders on the left, what's in them on the right ----
    function files(p) {
      var G = [['all', 'All'], ['docs', 'Documents', ['form', 'document', 'sketch']], ['photo', 'Images', ['photo']], ['video', 'Videos', ['video']], ['report', 'Reports', ['report']]], K = { form: 'Form', document: 'Document', sketch: 'Sketch', video: 'Video', report: 'Report' };
      var inside = function (g) { return cur.files.filter(function (f) { return !g[2] || g[2].indexOf(f.kind) > -1; }); }, g = G.filter(function (x) { return x[0] === folder; })[0], f = inside(g), ph = f.filter(function (x) { return x.kind === 'photo'; }), other = f.filter(function (x) { return x.kind !== 'photo'; }), rooms = {};
      ph.forEach(function (x) { var r = x.room || 'No room'; (rooms[r] = rooms[r] || []).push(x); });
      var body = (other.length ? '<ul class="files">' + other.map(function (x) { return '<li><div><b>' + esc(x.filename) + '</b><small>' + K[x.kind] + ', ' + when(x.taken_at) + '</small></div>' + (x.url ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(x.url) + '">Open</a>' : io.sample ? '<button class="sm">Open</button>' : '<small>' + (x.copy_error ? 'Could not be copied' : 'Not copied yet') + '</small>') + '</li>'; }).join('') + '</ul>' : '') +
        Object.keys(rooms).map(function (r) { return '<h3>' + esc(r) + '</h3><div class="photos">' + rooms[r].map(function (x) { return '<button data-i="' + ph.indexOf(x) + '">' + (x.url ? '<img loading="lazy" alt="' + esc(r + (x.stage === 'after' ? ', after' : '')) + '" src="' + esc(x.url) + '">' : '<img alt="Not copied yet">') + '<small>' + (x.stage === 'after' ? 'After, ' : '') + when(x.taken_at) + '</small></button>'; }).join('') + '</div>'; }).join('');
      p.innerHTML = '<section class="card fm"><nav class="folders" aria-label="Folders"><h3>Folders</h3>' + G.map(function (x) { return '<button data-f="' + x[0] + '" aria-pressed="' + (x[0] === folder) + '">' + x[1] + '<span>' + inside(x).length + '</span></button>'; }).join('') + '</nav><div><h2>' + g[1] + '</h2>' + (body || '<p class="empty">This folder is empty. Files come in with the project from Encircle.</p>') + '</div></section>';
      each('.folders button', function (b) { b.onclick = function () { folder = b.dataset.f; files(p); }; });
      each('.photos button', function (b) { b.onclick = function () { show(ph, +b.dataset.i); }; });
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
      var dr = drying(cur), air = cur.readings.filter(function (r) { return r.kind !== 'moisture'; }), K = { air: 'Affected area', outside_air: 'Unaffected or outside', dehumidifier: 'Dehumidifier' }, unit = function (r) { var e = cur.equipment.filter(function (e) { return e.source_id === r.v.unit_id; })[0]; return K[r.kind] + (e && e.asset ? ' ' + e.asset : ''); };
      p.innerHTML = (dr.points.length ? '<section class="card"><div class="head"><h2>' + (!dr.goals ? 'No dry goals set' : dr.points.every(function (x) { return x.dry; }) ? 'Everything is dry' : dr.points.filter(function (x) { return x.dry; }).length + ' of ' + dr.points.length + ' points are dry') + '</h2></div>' + minis(dr) + '</section><section class="card"><div class="head"><h2>Moisture log</h2></div><div class="scroll"><table><thead><tr><th>Point</th><th>Room</th><th>Goal</th>' + dr.days.map(function (k) { return '<th>' + nice(k) + '</th>'; }).join('') + '</tr></thead><tbody>' + dr.points.map(function (x) {
        return '<tr><td>' + esc(x.no + '. ' + x.name) + '</td><td>' + esc(x.room) + '</td><td>' + esc(x.goal == null ? '' : x.goal + '%') + '</td>' + dr.days.map(function (k) { var v = x.by[k]; return v == null ? '<td' + (dr.gaps.indexOf(k) > -1 ? ' class="gap">Missed' : '>') + '</td>' : '<td' + (x.goal != null && v <= x.goal ? ' class="dry"' : '') + '>' + esc(v) + (x.u[k] === 'pt' ? ' pt' : '%') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></section>' : '<section class="card"><p class="empty">No moisture readings yet. They come in with the project from Encircle.</p></section>') +
        (air.length ? '<section class="card"><div class="head"><h2>Air</h2></div><div class="scroll"><table><thead><tr><th>When</th><th>Where</th><th>Room</th><th>Temperature</th><th>Humidity</th><th>Grains</th></tr></thead><tbody>' + air.map(function (r) { return '<tr><td>' + when(r.taken_at) + '</td><td>' + esc(unit(r)) + '</td><td>' + esc(r.room) + '</td><td>' + (r.v.temp_f == null ? '' : esc(r.v.temp_f) + ' °F') + '</td><td>' + (r.v.rh == null ? '' : esc(r.v.rh) + '%') + '</td><td>' + esc(r.v.gpp) + '</td></tr>'; }).join('') + '</tbody></table></div></section>' : '') +
        (cur.equipment.length ? grid('Equipment', GEAR, gear()) : '') + roomsCard();
    }
    // Each room's shape and size as measured in Encircle, turned the way a floor plan reads.
    function outline(o) {
      if (!o || o.length < 3) return ''; var xs = o.map(function (q) { return q[0]; }), ys = o.map(function (q) { return q[1]; }), x0 = Math.min.apply(null, xs), y1 = Math.max.apply(null, ys), s = 56 / (Math.max(Math.max.apply(null, xs) - x0, y1 - Math.min.apply(null, ys)) || 1);
      return '<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><polygon fill="#eaf0f8" stroke="#0d2d5e" stroke-width="2" points="' + o.map(function (q) { return (4 + (q[0] - x0) * s).toFixed(1) + ',' + (4 + (y1 - q[1]) * s).toFixed(1); }).join(' ') + '"/></svg>';
    }
    function roomsCard() {
      var R = (cur.job.rooms || []).filter(function (r) { return r.area != null || r.outline; }), n = function (v, u) { return v == null ? '<td class="na">Not set</td>' : '<td>' + esc(v) + u + '</td>'; };
      return R.length ? grid('Rooms', ['Shape', 'Room', 'Floor area', 'Walls around', 'Ceiling height', 'Floor affected', 'Walls affected'], R.map(function (r) { return '<tr><td>' + outline(r.outline) + '</td><td><b>' + esc(r.name) + '</b></td>' + n(r.area, ' sq ft') + n(r.perimeter, ' ft') + n(r.height, ' ft') + n(r.floor, '%') + n(r.walls, '%') + '</tr>'; })) : '';
    }
    // ---- timeline: notes and changes together, newest first ----
    function timeline(p) {
      var N = cur.notes.map(function (n) { return { at: n.written_at, who: n.written_by || 'Encircle', tag: 'Note', html: (n.title ? '<b>' + esc(n.title) + '</b> ' : '') + esc(n.body) }; });
      var what = function (h) { var d = h.detail || {}, k = Object.keys(d); return esc(h.what) + (d.status ? ': ' + esc(d.status[1]) : h.what === 'Changed the job' && k.length ? ': ' + esc(k.join(', ').replace(/_/g, ' ').replace(' cents', '')) : ''); };
      var T = sub === 'notes' ? N : N.concat(cur.history.map(function (h) { return { at: h.at, who: h.who, tag: 'Change', html: what(h) }; }));
      T.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
      p.innerHTML = '<section class="card"><div class="head"><div class="subs">' + [['all', 'Activities'], ['notes', 'Notes']].map(function (x) { return '<button data-u="' + x[0] + '" aria-pressed="' + (x[0] === sub) + '">' + x[1] + '</button>'; }).join('') + '</div></div><label>New note<textarea id="nt"></textarea></label><p class="msg" id="ne" role="alert"></p><p class="ends left"><button class="go" id="ns">Create note</button></p><ul class="tl">' + (T.map(function (t) { return '<li class="' + t.tag + '"><span class="st">' + t.tag + '</span><div><small><b>' + esc(t.who) + '</b> ' + when(t.at) + '</small>' + t.html + '</div></li>'; }).join('') || '<li class="empty">No notes yet.</li>') + '</ul></section>';
      each('.subs button', function (b) { b.onclick = function () { sub = b.dataset.u; timeline(p); }; });
      $('#ns').onclick = function () { var b = this, t = $('#nt').value.trim(); if (!t) { $('#ne').textContent = 'Write the note first.'; return; } b.disabled = true; io.note(cur.job.id, t).then(function () { return io.get(cur.job.id); }).then(function (d) { cur = d; detail(); }).catch(function (e) { b.disabled = false; $('#ne').textContent = e.message; }); };
    }

    // ---- new job, and edit ----
    function form(j) {
      var v = j ? Object.assign({}, j, { deductible: j.deductible_cents == null ? '' : j.deductible_cents / 100 }) : Object.assign({ state: 'WI' }, S.draft); S.draft = null;
      var names = function (k) { var o = {}; (jobs || []).forEach(function (x) { if (x[k]) o[x[k]] = 1; }); return Object.keys(o); };
      var input = function (f) {
        var k = f[0], t = f[4], val = v[k] == null ? '' : v[k], at = ' id="f-' + k + '" name="' + k + '"';
        if (t && typeof t === 'object') { var o = Array.isArray(t) ? t.map(function (x) { return [x, x]; }) : Object.keys(t).map(function (x) { return [x, t[x]]; }); return '<select' + at + '><option value="">Choose</option>' + o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === val ? ' selected' : '') + '>' + esc(x[1]) + (k === 'type_code' ? ' (' + x[0] + ')' : '') + '</option>'; }).join('') + '</select>'; }
        if (t === 'area') return '<textarea' + at + '>' + esc(val) + '</textarea>';
        return '<input' + at + ' autocomplete="off" type="' + (t === 'money' ? 'text" inputmode="decimal' : t || 'text') + '"' + (k === 'date_of_loss' ? ' max="' + day(Date.now()) + '"' : '') + (k === 'insurer' ? ' list="l-insurer"' : '') + ' value="' + esc(val) + '">';
      };
      el.innerHTML = banner + '<div class="in"><div class="crumb"><button class="back" id="back">' + (j ? esc(j.number) : 'Projects') + '</button> / ' + (j ? 'Edit' : 'New') + '</div><div class="title"><h1>' + (j ? 'Edit ' + esc(j.number) : 'New project') + '</h1></div><form class="card form" novalidate><div id="same"></div>' +
        FIELDS.map(function (g) { return '<section><h2>' + g[0] + '</h2><div class="g">' + g[1].filter(function (f) { return !(j && f[0] === 'type_code'); }).map(function (f) { return '<div class="' + f[2] + '"><label' + (f[3] ? ' class="need"' : '') + '>' + f[1] + (f[3] ? ' <em>needed</em>' : '') + input(f) + '</label><p class="msg" id="m-' + f[0] + '"></p></div>'; }).join('') + '</div></section>'; }).join('') +
        (j ? '<section><p class="hint">Staff, and everyone else on the job, are changed on the Basic Info tab.</p></section>' : '<section><h2>Assigned staff</h2><div class="g">' + [['Project Manager', 'Project manager'], ['Salesperson', 'Salesperson']].map(function (r) { return '<div><label>' + r[1] + '<select name="staff" data-role="' + r[0] + '">' + opts(crew.people.map(function (p) { return [p.id, p.name]; }), (v.staff || {})[r[0]], 'Choose') + '</select></label></div>'; }).join('') + '</div></section>') +
        '<div class="foot"><button type="button" id="cancel">' + (j ? 'Cancel' : 'Back to list') + '</button><button class="go" id="save">' + (j ? 'Save' : 'Create') + '</button><p class="msg" id="err" role="alert"></p><p id="will"></p></div><datalist id="l-insurer">' + names('insurer').map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist></form></div>';
      var picks = function () { return Array.prototype.map.call(el.querySelectorAll('[name=staff]'), function (s) { return { employee_id: s.value, role: s.dataset.role }; }).filter(function (x) { return x.employee_id; }); };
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
        if (out.year_built && !/^(1[6-9]|20)\d\d$/.test(out.year_built)) bad.year_built = 'Use four digits, like 1985.';
        if (out.zip && !/^\d{5}(-\d{4})?$/.test(out.zip)) bad.zip = 'Use five digits.';
        if (out.date_of_loss && out.date_of_loss > day(Date.now())) bad.date_of_loss = 'This date is in the future.';
        var d = out.deductible.replace(/[$,\s]/g, ''); if (d && !/^\d+(\.\d{1,2})?$/.test(d)) bad.deductible = 'Use a dollar amount, like 1000.'; out.deductible_cents = d ? String(Math.round(d * 100)) : ''; delete out.deductible;
        FIELDS.forEach(function (g) { g[1].forEach(function (f) { var m = $('#m-' + f[0]); if (m) { m.textContent = bad[f[0]] || ''; F.elements[f[0]].classList.toggle('bad', !!bad[f[0]]); } }); });
        var first = Object.keys(bad)[0]; if (first) { F.elements[first].focus(); $('#err').textContent = 'Check the fields in red.'; return; }
        $('#save').disabled = true; $('#err').textContent = '';
        (j ? io.update(j.id, out).then(function () { return j.id; }) : io.create(out, picks()).then(function (x) { return x.id; })).then(function (id) { tab = 'info'; go('#job-' + id); }).catch(function (x) { $('#save').disabled = false; $('#err').textContent = x.message; });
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
    return { state: function () { var F = $('form'), o = null; if (F && !editing) { o = {}; Array.prototype.forEach.call(F.elements, function (x) { if (x.name === 'staff') (o.staff = o.staff || {})[x.dataset.role] = x.value; else if (x.name) o[x.name] = x.value; }); } return { tab: tab, draft: o }; } };
  }
  return { U: { esc: esc, nice: nice, when: when, day: day, money: money, count: count, list: list, TYPES: TYPES, PLACES: PLACES, ORDER: ORDER, LOOK: LOOK, SOURCES: SOURCES, PROPERTY: PROPERTY, material: material }, start: start, readSheet: readSheet, fromExport: fromExport, shortName: shortName, drying: drying, billing: billing, steps: steps };
})();
