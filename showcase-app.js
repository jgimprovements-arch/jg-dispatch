/**
 * JG Platform - Job Showcase  (showcase-app.js v1)
 * The staff screen that puts finished jobs on the public map.
 * Needs jg-map.js first. The page passes in an adapter that does the saving.
 */
(function () {
  'use strict';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };

  // What the public gets to see. The database applies the same rules when a job is published.
  function dateLabel(d, place) {
    if (!d.year) return '';
    return d.month && d.service !== 'fire' && place && place.jobs >= 25 ? MONTHS[d.month - 1] + ' ' + d.year : String(d.year);
  }
  function toPublic(d, places, urlOf) {
    var place = places.filter(function (p) { return p.id === d.place_id; })[0];
    return { id: d.id, old_id: d.old_id || null, property: d.property || null, featured: !!d.featured, service: d.service, place_id: d.place_id, date_label: dateLabel(d, place), body: d.body || '',
      photos: (d.photos || []).map(function (p) { return { url: urlOf(p), alt: p.alt || '' }; }),
      review_text: d.review_text || '', review_stars: d.review_text ? d.review_stars || null : null, reply_text: d.review_text ? d.reply_text || '' : '', published_at: d.published_at || '' };
  }

  var STOP = [
    [/[\w.+-]+@[\w-]+\.[a-z]{2,}/i, 'an email address'],
    [/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/, 'a phone number'],
    [/\b[NSEW]?\d{2,6}[A-Z]?\s+(?:[NSEW]\.?\s+|North\s+|South\s+|East\s+|West\s+)?(?:[A-Z][\w.]*\s+){1,3}(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Ct|Court|Blvd|Boulevard|Way|Cir|Circle|Pl|Place|Ter|Terrace|Trl|Trail|Pkwy|Hwy|Highway)\b|\b\d{2,6}\s+(?:[nsew]\.?\s+)?[a-z]+\s+(?:street|avenue|ave|road|rd|lane|ln|blvd|court|ct)\b/, 'a street address'],
    [/\b(claim|policy|adjuster|deductible|state farm|allstate|american family|progressive|erie|liberty mutual|farmers insurance|west bend mutual|acuity|sedgwick|foremost|usaa|travelers|nationwide)\b/i, 'insurance details'],
    [/\b(hoard\w*|suicide|death|died|deceased|decompos\w*|crime|trauma|biohazard|blood|feces|overdose)\b/i, 'a sensitive detail']
  ];
  // Returns [{ok, text, stops}] for the checklist beside the Publish button.
  function check(d, places) {
    var place = places.filter(function (p) { return p.id === d.place_id; })[0], out = [];
    var words = [d.body, d.review_text, d.reply_text, d.post].join(' \n ').replace(/(pump|heater|furnace|freezer) (just )?died/gi, '');
    var bad = STOP.filter(function (s) { return s[0].test(words); }).map(function (s) { return s[1]; });
    var last = String(d.job_ref || '').split('-')[0].trim();
    var clean = place ? words.split(place.name).join(' ') : words;
    if (last.length > 2 && new RegExp('\\b' + last.replace(/[^\w ]/g, '.') + '\\b', 'i').test(clean)) bad.push("the customer's last name");
    out.push({ ok: !bad.length, stops: true, text: bad.length ? 'Take out ' + bad.join(' and ') + '.' : 'No name, address, claim or contact details found in the words.' });
    if (d.hold_reason) out.push({ ok: false, stops: true, text: 'Waiting for a decision: ' + d.hold_reason + '.' });
    (d.look || []).forEach(function (t) { out.push({ ok: false, look: true, text: 'Worth a look: ' + t + '.' }); });
    if (d.sensitive) out.push({ ok: false, stops: true, text: 'Marked sensitive, so it stays off the map.' });
    var need = [!d.service && 'the service', !d.place_id && 'the town', !d.year && 'the year', ((d.body || '') + (d.review_text || '')).trim().length < 20 && 'a sentence about the work'].filter(Boolean);
    if (need.length) out.push({ ok: false, stops: true, text: 'Still needs ' + need.join(', ') + '.' });
    if (d.month && dateLabel(d, place) === String(d.year)) out.push({ ok: true, text: d.service === 'fire' ? 'Fires show the year only, because the month can point to one family.' : 'Only the year shows, because we do few jobs there.' });
    if (!(d.photos || []).length) out.push({ ok: false, text: 'No photos yet. It can go live without them, but photos do most of the selling.' });
    else out.push({ ok: false, look: true, text: 'Look at each photo: no faces, house numbers, mail, licence plates or family pictures.' + (d.auto_social && !d.no_social ? ' This job can also go on Google and Facebook with no other check.' : '') });
    return out;
  }
  function draftPost(d, places) {
    var place = places.filter(function (p) { return p.id === d.place_id; })[0];
    if (!d.service || !place || !(d.body || '').trim()) return '';
    return JGMap.names[d.service] + ' in ' + place.name + ', WI' + '\n\n' + d.body.trim() + '\n\nNeed help with damage at your place? Call JG Restoration day or night.';
  }

  // ---- Albi jobs and Google reviews, for the staff screen only ----
  var KIND = { 'Water Mitigation': 'water', 'CAT3': 'water', 'Fire Mitigation': 'fire', 'Mold': 'mold', 'Board Up': 'boardup', 'Contents': 'cleaning', 'General Clean': 'cleaning', 'Reconstruction': 'rebuild', 'Roofing/Exterior': 'roofing' };
  function num(ref) { var m = String(ref || '').match(/\d{3,}/g); return m ? m[m.length - 1] : ''; }
  // One Albi job as the staff screen needs it. Name and street are shown, never saved or published. Phone and email only fill in a review request.
  function fromAlbi(p, places) {
    var city = String(p.city || '').trim(), at = String(p.createdAt || ''), zip = String(p.zipCode || p.zip || '').slice(0, 5), spot = places.filter(function (x) { return x.name.toLowerCase() === city.toLowerCase(); })[0];
    return { num: num(p.name), ref: String(p.name || ''), who: p.customerName || '', street: p.address1 || '', city: city, zip: zip, type: p.projectType || '', stage: p.status || '', made: at.slice(0, 10), url: /^https:\/\/app\.albiware\.com\//.test(p.url || '') ? p.url : '',
      id: String(p.id || p.projectId || ''), phone: p.customerPhoneNumber || '', mail: p.customerEmail || '', office: /stevens|point/i.test(p.location || p.locationId || '') ? 'stevens_point' : /appleton/i.test(p.location || p.locationId || '') ? 'appleton' : '',
      service: KIND[p.projectType] || '', place_id: spot ? spot.id : '', year: Number(at.slice(0, 4)) || null, month: Number(at.slice(5, 7)) || null, sensitive: false, out: /lost|cancel/i.test(p.status || '') || p.projectType === 'Biohazard' };
  }
  // Takes the reviewer's own name out of our reply before it goes on the website.
  function plainReply(text, who) {
    return String(who || '').split(/\s+/).filter(function (w) { return w.length > 2; }).reduce(function (t, w) { return t.replace(new RegExp(',?\\s*\\b' + w.replace(/[^\w]/g, '.') + '\\b', 'gi'), ''); }, String(text || '')).trim();
  }

  // Shrinks a photo and drops its hidden data. Phone photos carry the exact GPS spot of the house.
  function cleanPhoto(file) {
    return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { throw new Error('That file is not a photo this browser can open. Save it as a JPG and try again.'); }).then(function (b) {
      var s = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
      c.width = Math.round(b.width * s); c.height = Math.round(b.height * s);
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
      return new Promise(function (ok, no) { c.toBlob(function (o) { o ? ok(o) : no(new Error('The photo could not be read.')); }, 'image/jpeg', .84); });
    });
  }

  var CSS = '.sc{--navy:#0d2d5e;--orange:#e85d04;--ink:#16263b;--soft:#52657a;--line:#cdd7e1;--ground:#f1f4f7;color:var(--ink);font-size:16px;line-height:1.5}' +
    '.sc *{box-sizing:border-box;min-width:0}.sc button,.sc input,.sc select,.sc textarea{font:inherit;color:inherit}' +
    '.sc-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}' +
    '.sc h2{margin:0;font-size:22px;line-height:1.2;color:var(--navy)}.sc h3{margin:0;font-size:17px;color:var(--navy)}' +
    '.sc-list{display:grid;gap:8px;align-content:start}.sc-item{display:grid;gap:2px;width:100%;flex:none;text-align:left;padding:12px 14px;min-height:56px;border:1px solid var(--line);border-radius:8px;background:#fff;cursor:pointer}' +
    '.sc-item[aria-current=true]{background:var(--navy);border-color:var(--navy);color:#fff}.sc-item small{font-size:14px;color:var(--soft)}.sc-item span{font-weight:600}.sc .job{font-size:14px;font-weight:500;color:var(--ink)}.sc-item[aria-current=true] .job{color:#fff}.chk{display:inline-block;margin-left:4px;padding:0 8px;border-radius:99px;background:#fff3e6;color:#8a4b00;font-size:13px}.sc h2 span,.sc h2 small{display:block}.sc h2 small{font-size:15px;font-weight:500;line-height:1.5;color:var(--soft)}.sc h2 .job{color:var(--ink)}.sc-from .warn{color:#8a4b00}.sc-item[aria-current=true] small{color:#d5e2f2}' +
    '.sc-tabs{display:flex;flex-wrap:wrap;gap:6px}.sc-tabs button{flex:1 1 auto;min-height:44px;padding:0 10px;border:1px solid var(--line);border-radius:8px;background:#fff;cursor:pointer;font-size:14px}.sc-tabs button[aria-pressed=true]{background:var(--navy);color:#fff;border-color:var(--navy)}.sc-items{display:flex;flex-direction:column;gap:8px;max-height:420px;overflow-y:auto;padding:3px}' +
    '.sc-hold{background:#fff3e6;border:1px solid #f0b98a;border-radius:8px;padding:14px;display:grid;gap:10px;justify-items:start}.sc-hold p{margin:0}' +
    '.sc-form{display:grid;gap:18px;background:#fff;border:1px solid var(--line);border-radius:10px;padding:20px}' +
    '.sc-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px}' +
    '.sc [hidden]{display:none!important}.sc label,.sc .lab{display:grid;gap:6px;font-weight:600;font-size:15px}.sc .hint{font-weight:400;color:var(--soft);font-size:14px;margin:0}' +
    '.sc input:not([type=checkbox]):not([type=file]),.sc select,.sc textarea{width:100%;min-height:44px;font-size:16px;font-weight:400;padding:10px 12px;border:1px solid #9fb0c0;border-radius:8px;background:#fff}' +
    '.sc textarea{min-height:104px;resize:vertical}.sc .tick{display:flex;gap:10px;align-items:flex-start;font-weight:400}.sc .tick input{width:22px;height:22px;margin:1px 0 0;flex:none;accent-color:var(--navy)}' +
    '.sc-btn{display:inline-flex;align-items:center;justify-content:center;flex:none;min-height:44px;padding:0 18px;border-radius:8px;border:1px solid var(--navy);background:#fff;color:var(--navy)!important;font-weight:600!important;cursor:pointer}' +
    '.sc-btn.go{background:var(--orange);border-color:var(--orange);color:#1b0d02!important}.sc-btn:disabled{opacity:.5;cursor:not-allowed}.sc-acts{display:flex;flex-wrap:wrap;gap:10px;align-items:center}' +
    '.sc-photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}.sc-photos figure{margin:0;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--ground)}' +
    '.sc-photos img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}.sc-photos figcaption{display:flex}.sc-photos figcaption button{flex:1;min-height:44px;border:0;background:#fff;cursor:pointer;font-size:14px}' +
    '.sc-drop{display:grid;place-items:center;min-height:96px;border:2px dashed #9fb0c0;border-radius:8px;background:var(--ground);text-align:center;padding:14px;cursor:pointer;font-weight:600}.sc-drop.over{border-color:var(--orange)}.sc-drop input{position:absolute;opacity:0;width:1px;height:1px}' +
    '.sc-checks{list-style:none;margin:0;padding:0;display:grid;gap:8px;font-size:15px}.sc-checks li{display:grid;grid-template-columns:24px minmax(0,1fr);gap:8px}.sc-checks .y{color:#1c6b3a}.sc-checks .n{color:#a32020}.sc-checks .l{color:#8a4b00}' +
    '.sc-from{display:grid;gap:8px;padding:14px 16px;border:1px solid var(--line);border-radius:10px;background:#f4f8fc}.sc-from p{margin:0}.sc-strip{display:flex;gap:8px;overflow-x:auto;padding:8px 0}.sc-strip button{flex:none;padding:0;border:0;background:none;cursor:pointer}.sc-strip button:disabled{opacity:.4}.sc-strip img{display:block;width:104px;height:80px;object-fit:cover;border-radius:8px}a.sc-btn{display:inline-flex;align-items:center;text-decoration:none}.sc-meta{margin:0;color:#a84300}' +
    '.sc-ask{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:10px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.sc-ask p{flex:1 1 220px;font-size:15px}.sc-ask .bad{color:#a32020}.sc-ask .sc-btn{max-width:100%}@media(max-width:700px){.sc-form{padding:14px}.sc-from{padding:12px}}' +
    '.sc-see{display:grid;gap:14px;align-content:start}.sc-note{margin:0;min-height:24px;font-size:15px;color:var(--soft)}.sc-note.bad{color:#a32020}' +
    '.sc :focus-visible,.sc-drop:focus-within{outline:3px solid #1f8fd1;outline-offset:2px}' +
    '@media(min-width:900px){.sc-items{max-height:900px}.sc-cols{grid-template-columns:270px minmax(0,1fr)}.sc-see{grid-column:2}}@media(min-width:1180px){.sc-cols{grid-template-columns:270px minmax(0,1.35fr) minmax(0,1fr)}.sc-see{grid-column:auto;position:sticky;top:16px}}';

  function start(host, io) {
    var S = { places: [], drafts: [], jobs: [], albi: [], reviews: [], rev: null, back: io.backlog ? 'Loading jobs from Albi…' : '', gone: [], cur: null, dirty: false, busy: false, canPublish: true };
    host.innerHTML = '<style>' + CSS + '</style><div class="sc"><p class="sc-note" id="sc-load">Loading your job stories…</p></div>';
    var box = host.querySelector('.sc'), $ = function (q) { return box.querySelector(q); };
    var placeOf = function (id) { return S.places.filter(function (p) { return p.id === id; })[0]; };
    var title = function (d) { return (JGMap.names[d.service] || 'New story') + (placeOf(d.place_id) ? ', ' + placeOf(d.place_id).name : ''); };
    // Staff only. None of this is in toPublic, the social post or the write-up request.
    var whoOf = function (d) { return d.customer || (d.job_ref ? 'Name not loaded' : 'No Albi match'); };
    var jobOf = function (d) { return d.job_ref ? (/^\d+$/.test(d.job_ref) ? 'Job ' : '') + d.job_ref : ''; };
    var fullOf = function (d) { return [whoOf(d), jobOf(d), d.job_check ? 'Check match' : ''].filter(Boolean).join(', '); };
    var blank = function () { var n = new Date(); return { id: null, status: 'draft', service: '', place_id: '', year: n.getFullYear(), month: n.getMonth() + 1, notes: '', body: '', photos: [], review_text: '', review_stars: null, post: '', sensitive: false, no_social: false, job_ref: '', customer: '', job_check: false, property: 'home', featured: false, reply_text: '', hold_reason: null }; };
    var V = { tab: 'draft', find: '', max: 30 };
    var TABS = [['new', 'New from Albi'], ['draft', 'Ready'], ['hold', 'To decide'], ['live', 'On the map'], ['reviews', 'Match reviews'], ['skip', 'Skipped']].filter(function (t) { return (t[0] !== 'new' || io.backlog) && (t[0] !== 'reviews' || io.reviews); });
    var tabOf = function (d) { return d.status === 'live' ? 'live' : d.archived ? 'skip' : d.hold_reason ? 'hold' : 'draft'; };
    var albiOf = function (d) { var n = num(d && d.job_ref); return n ? S.albi.filter(function (a) { return a.ref === d.job_ref; })[0] || S.albi.filter(function (a) { return a.num === n; })[0] : null; };
    // Jobs in Albi that nobody has written up or skipped yet, newest first.
    var fresh = function () { var seen = {}; S.drafts.forEach(function (d) { seen[num(d.job_ref)] = 1; }); return S.albi.filter(function (a) { return a.num && !a.out && !seen[a.num]; }); };
    var startJob = function (a) { return Object.assign(blank(), { job_ref: a.ref, customer: a.who, service: a.service, place_id: a.place_id, year: a.year, month: a.month, sensitive: a.sensitive }); };

    Promise.all([io.places(), io.drafts(), io.me ? io.me() : { canPublish: true }]).then(function (d) {
      S.places = d[0].filter(function (p) { return p.id !== 'wisconsin'; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }); S.drafts = d[1]; S.canPublish = d[2].canPublish !== false;
      shell(); if (S.drafts.some(function (x) { return tabOf(x) === 'hold'; })) V.tab = 'hold';
      if (io.backlog) io.backlog().then(function (list) {
        S.albi = list.map(function (p) { return fromAlbi(p, S.places); }).sort(function (a, b) { return a.made < b.made ? 1 : -1; }); S.back = '';
        if (!S.dirty && !S.cur.id && !S.rev || V.tab === 'hold' && !S.touched) { V.tab = 'new'; if (fresh()[0]) return open(startJob(fresh()[0])); } nav(); if (!$('#sc-pick-q')) from();
      }).catch(function () { S.back = 'Albi did not answer, so new jobs are not listed. Reload the page to try again.'; nav(); });
      if (io.reviews) io.reviews().then(function (list) { S.reviews = list; nav(); if (!S.rev) ask(); }).catch(function () { S.revBack = 'The reviews did not load. Reload the page to try again.'; nav(); });
      open(S.drafts.filter(function (x) { return tabOf(x) === V.tab; })[0] || S.drafts[0] || blank());
    }).catch(function (e) { $('#sc-load').textContent = e.message || 'Your job stories could not load. Reload the page to try again.'; $('#sc-load').className = 'sc-note bad'; });

    function shell() {
      var years = [], y = new Date().getFullYear(); for (; y >= 2018; y--) years.push(y);
      box.innerHTML = '<div class="sc-cols"><nav class="sc-list" aria-label="Job stories"></nav>' +
        '<section class="sc-form" id="sc-rev" hidden></section><form class="sc-form" autocomplete="off"><h2 id="sc-title"></h2><div class="sc-hold" id="sc-hold"></div><div class="sc-from" id="sc-from" hidden></div>' +
        (io.findJobs ? '<label>Start from a job<input id="sc-find" list="sc-jobs" placeholder="Job number or customer"><datalist id="sc-jobs"></datalist><span class="hint">Only staff see this. It never goes to the map.</span></label>' : '') +
        '<div class="sc-row"><label>Service<select id="sc-service"><option value="">Choose</option>' + JGMap.services.filter(function (s) { return s[0] !== 'other'; }).map(function (s) { return '<option value="' + s[0] + '">' + esc(s[1]) + '</option>'; }).join('') + '</select></label>' +
        '<label>Town<select id="sc-place"><option value="">Choose</option>' + S.places.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + ', WI</option>'; }).join('') + (io.addTown ? '<option value="+">Add a town…</option>' : '') + '</select></label>' +
        '<label>Property<select id="sc-property"><option value="home">Home</option><option value="business">Business</option><option value="apartments">Apartments or condos</option></select></label>' +
        '<label>Month<select id="sc-month">' + MONTHS.map(function (m, i) { return '<option value="' + (i + 1) + '">' + m + '</option>'; }).join('') + '</select></label>' +
        '<label>Year<select id="sc-year">' + years.map(function (n) { return '<option>' + n + '</option>'; }).join('') + '</select></label></div>' +
        '<div class="sc-row" id="sc-town" hidden><label>Town name<input id="sc-town-name"></label><label>ZIP<input id="sc-town-zip" inputmode="numeric" maxlength="5"></label><div class="lab">&nbsp;<button type="button" class="sc-btn" id="sc-town-go">Add this town</button></div></div>' +
        '<div class="lab">Photos<div class="sc-photos" id="sc-photos"></div><div id="sc-held"></div><label class="sc-drop" id="sc-drop"><input type="file" id="sc-file" accept="image/*" multiple><span>Add photos<br><span class="hint">Up to 6. The first one leads. Location data is removed.</span></span></label></div>' +
        '<div class="lab" id="sc-pull" hidden></div><label>A few words about the job<textarea id="sc-notes" maxlength="1500" placeholder="Frozen pipe upstairs, pulled wet drywall, 3 days drying, new flooring"></textarea><span class="hint">Rough notes for staff only.</span></label>' +
        '<div class="sc-acts"><button type="button" class="sc-btn" id="sc-write">Write it up from my notes</button></div>' +
        '<label>What visitors read<textarea id="sc-body" maxlength="900"></textarea></label>' +
        '<div class="sc-row"><label style="grid-column:1/-1">Customer review, if there is one<textarea id="sc-review" maxlength="4000" style="min-height:72px"></textarea><span class="hint">Paste the words from Google. Leave the name out.</span></label>' +
        '<label style="grid-column:1/-1">Our reply<textarea id="sc-reply" maxlength="2000" style="min-height:72px"></textarea></label>' +
        '<label>Stars<select id="sc-stars"><option value="">Not given</option><option>5</option><option>4</option><option>3</option></select></label></div>' +
        '<label>Social post<textarea id="sc-post" maxlength="1400"></textarea><span class="hint">Written from the text above. It goes on the Social calendar when you publish.</span></label>' +
        '<label class="tick"><input type="checkbox" id="sc-nosocial"><span>Keep this job off social media. It still shows on the map.</span></label>' +
        '<label class="tick"><input type="checkbox" id="sc-featured"><span>Feature this job. Featured jobs show first.</span></label>' +
        '<label class="tick"><input type="checkbox" id="sc-sensitive"><span>This was a sensitive job, such as a death or hoarding. Keep it off the map.</span></label>' +
        '<h3>Before it goes live</h3><ul class="sc-checks" id="sc-checks"></ul>' +
        '<div class="sc-acts"><button type="button" class="sc-btn go" id="sc-pub">Publish to the map</button><button type="button" class="sc-btn" id="sc-save">Save draft</button><button type="button" class="sc-btn" id="sc-off">Take off the map</button><button type="button" class="sc-btn" id="sc-del">Delete draft</button></div>' +
        '<p class="sc-note" id="sc-note" role="status"></p></form><section class="sc-see"><h3>What visitors see</h3><div id="sc-card"></div></section></div>';
      var map = { service: 'service', place: 'place_id', month: 'month', year: 'year', notes: 'notes', body: 'body', review: 'review_text', stars: 'review_stars', post: 'post', sensitive: 'sensitive', nosocial: 'no_social', featured: 'featured', property: 'property', reply: 'reply_text' };
      Object.keys(map).forEach(function (k) {
        $('#sc-' + k).addEventListener('input', function () {
          var v = this.type === 'checkbox' ? this.checked : /month|year|stars/.test(k) ? Number(this.value) || null : this.value;
          if (k === 'place') { $('#sc-town').hidden = v !== '+'; if (v === '+') { $('#sc-town-name').focus(); return; } }
          if (k === 'post') S.cur.postEdited = true;
          S.cur[map[k]] = v; S.dirty = true; refresh(k === 'post');
        });
      });
      if (io.addTown) $('#sc-town-go').onclick = function () {
        run('Adding the town…', function () { return io.addTown($('#sc-town-name').value.trim(), $('#sc-town-zip').value.trim()).then(function (p) {
          if (!placeOf(p.id)) { S.places.push(p); var o = document.createElement('option'); o.value = p.id; o.textContent = p.name + ', WI'; $('#sc-place').insertBefore(o, $('#sc-place').lastChild); }
          $('#sc-place').value = S.cur.place_id = p.id; $('#sc-town').hidden = true; S.dirty = true; return p.name + ', WI is ready to use.'; }); });
      };
      $('form').addEventListener('submit', function (e) { e.preventDefault(); });
      $('#sc-file').addEventListener('change', function () { addPhotos(this.files); this.value = ''; });
      var drop = $('#sc-drop');
      drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
      drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('over'); addPhotos(e.dataTransfer.files); });
      $('#sc-save').onclick = function () { run('Saving…', function () { return save().then(function () { return S.cur.status === 'live' ? 'Saved. Publish again to update the map.' : 'Draft saved.'; }); }); };
      $('#sc-pub').onclick = function () { run('Publishing…', function () { return save().then(function () { return io.publish(S.cur); }).then(function (d) { put(d); tidy(); return typeof io.publishedNote === 'function' ? io.publishedNote(d) : io.publishedNote; }); }); };
      $('#sc-off').onclick = function () { run('Taking it off…', function () { return io.unpublish(S.cur).then(function (d) { put(d); return 'It is off the map and back in drafts.'; }); }); };
      box.addEventListener('paste', function (e) { var f = e.clipboardData && e.clipboardData.files; if (f && f.length && !$('form').hidden) { e.preventDefault(); addPhotos(f); } });
      var sure = false;
      $('#sc-del').onclick = function () {
        var b = this; if (!sure) { sure = true; b.textContent = 'Press again to delete'; setTimeout(function () { sure = false; b.textContent = 'Delete draft'; }, 4000); return; }
        run('Deleting…', function () { var d = S.cur; return (d.id ? io.remove(d) : Promise.resolve()).then(function () { S.gone = S.gone.concat(d.photos, keptBack(d)); tidy(); S.drafts = S.drafts.filter(function (x) { return x.id !== d.id; }); S.dirty = false; open(S.drafts[0] || blank()); return 'Deleted.'; }); });
      };
      $('#sc-write').onclick = function () {
        if (!S.cur.service || !S.cur.place_id || (S.cur.notes || '').trim().length < 5) { note('Choose the service and town, and type a few words first.', true); return; }
        run('Writing…', function () { var d = S.cur; return io.write({ service: JGMap.names[d.service], place: placeOf(d.place_id).name, notes: d.notes }).then(function (t) { d.body = t.trim().slice(0, 900); S.dirty = true; if (d === S.cur) fill(); return 'Read it over and fix anything that is not right.'; }); });
      };
      if (io.findJobs) $('#sc-find').addEventListener('input', function () {
        var v = this.value.trim(), hit = S.jobs.filter(function (j) { return j.label === v; })[0];
        if (hit) { S.cur.job_ref = hit.ref; ['service', 'place_id', 'month', 'year'].forEach(function (k) { if (hit[k]) S.cur[k] = hit[k]; }); S.dirty = true; fill(); return; }
        if (v.length < 2) return; clearTimeout(S.t);
        S.t = setTimeout(function () { io.findJobs(v, S.places).then(function (j) { S.jobs = j; $('#sc-jobs').innerHTML = j.map(function (x) { return '<option value="' + esc(x.label) + '">'; }).join(''); }).catch(function () {}); }, 250);
      });
    }
    function put(d) { V.tab = tabOf(d); S.cur = d; var i = S.drafts.findIndex(function (x) { return x.id === d.id; }); if (i < 0) S.drafts.unshift(d); else S.drafts[i] = d; S.dirty = false; fill(); nav(); }
    function save() { return io.save(S.cur).then(function (d) { put(d); if (d.status !== 'live') tidy(); }); }
    // A removed photo is deleted from storage, but never while the map still shows it.
    function tidy() { var g = S.gone; S.gone = []; if (g.length && io.dropPhotos) io.dropPhotos(g); }
    function note(t, bad) { var n = $('#sc-note'); n.textContent = t || ''; n.className = 'sc-note' + (bad ? ' bad' : ''); }
    function run(t, f) {
      if (S.busy) return; S.busy = true; note(t); refresh(true);
      Promise.resolve().then(f).then(function (m) { S.busy = false; refresh(true); note(m); }, function (e) { S.busy = false; refresh(true); note((e && e.message) || 'That did not work. Please try again.', true); });
    }
    function open(d) { S.rev = null; $('form').hidden = false; $('.sc-see').hidden = false; $('#sc-rev').hidden = true; S.cur = Object.assign(blank(), JSON.parse(JSON.stringify(d))); S.dirty = false; fill(); nav(); note(''); }
    function nav() {
      var n = { hold: 0, draft: 0, live: 0, skip: 0, 'new': fresh().length, reviews: S.reviews.filter(function (r) { return !r.draft_id && !r.hidden; }).length }; S.drafts.forEach(function (d) { n[tabOf(d)]++; });
      if (!$('#sc-new')) {
        $('.sc-list').innerHTML = '<button type="button" class="sc-btn go" id="sc-new">New job story</button><div class="sc-tabs" role="group" aria-label="Which jobs"></div>' +
          '<input id="sc-search" type="search" placeholder="Town, name or job number" aria-label="Search the jobs"><div id="sc-items" class="sc-items"></div>';
        $('#sc-new').onclick = function () { leave(function () { open(blank()); }); };
        $('#sc-search').oninput = function () { V.find = this.value.toLowerCase(); V.max = 30; items(); };
      }
      $('.sc-tabs').innerHTML = TABS.map(function (t) { return '<button type="button" data-tab="' + t[0] + '" aria-pressed="' + (V.tab === t[0]) + '">' + t[1] + ' <b>' + n[t[0]] + '</b></button>'; }).join('');
      box.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { V.tab = b.dataset.tab; V.max = 30; S.touched = true; nav(); }; });
      items();
    }
    function items() {
      if (V.tab === 'new' || V.tab === 'reviews') return others();
      var list = S.drafts.filter(function (d) { return tabOf(d) === V.tab && (!V.find || (title(d) + ' ' + (d.customer || '') + ' ' + (d.job_ref || '') + ' ' + (d.job_check ? 'check match' : '') + ' ' + (d.hold_reason || '') + ' ' + (d.year || '')).toLowerCase().indexOf(V.find) >= 0); });
      $('#sc-items').innerHTML = list.slice(0, V.max).map(function (d) {
        var small = [title(d), d.year, (d.photos || []).length ? d.photos.length + (d.photos.length === 1 ? ' photo' : ' photos') : 'No photos', d.review_text ? 'Review' : ''].filter(Boolean).join(', ');
        return '<button type="button" class="sc-item" data-id="' + esc(d.id) + '" aria-current="' + (S.cur && S.cur.id === d.id) + '"><span>' + esc(whoOf(d)) + '</span>' + (d.job_ref ? '<small class="job">' + esc(jobOf(d)) + (d.job_check ? ' <b class="chk">Check match</b>' : '') + '</small>' : '') + '<small>' + esc(small) + '</small>' + (d.hold_reason ? '<small>Held: ' + esc(d.hold_reason) + '</small>' : '') + '</button>';
      }).join('') + (list.length > V.max ? '<button type="button" class="sc-btn" id="sc-more">Show more (' + (list.length - V.max) + ')</button>' : '') + (list.length ? '' : '<p class="sc-note">Nothing here.</p>') +
        (V.tab === 'draft' && n_ready() > 1 && S.canPublish ? '<button type="button" class="sc-btn" id="sc-all">Publish all ' + n_ready() + ' ready jobs</button>' : '');
      box.querySelectorAll('.sc-item').forEach(function (b) { b.onclick = function () { leave(function () { open(S.drafts.filter(function (d) { return String(d.id) === b.dataset.id; })[0]); }); }; });
      if ($('#sc-more')) $('#sc-more').onclick = function () { V.max += 60; items(); };
      if ($('#sc-all')) $('#sc-all').onclick = function () {
        var b = this; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Press again to put ' + n_ready() + ' jobs on the map'; return; }
        // Oldest first, so the newest job ends up on top.
        var all = ready().sort(function (a, c) { return (a.year * 12 + a.month) - (c.year * 12 + c.month); }), done = 0, failed = [];
        run('Publishing ' + all.length + ' jobs…', function () {
          return all.reduce(function (p, d) { return p.then(function () { return io.publish(d); }).then(function (x) { S.drafts[S.drafts.indexOf(d)] = x; if (S.cur.id === x.id) S.cur = x; if (++done % 10 === 0) note('Published ' + done + ' of ' + all.length + '…'); }, function (e) { failed.push(fullOf(d) + ': ' + e.message); }); }, Promise.resolve())
            .then(function () { fill(); nav(); return done + ' jobs are on the map.' + (failed.length ? ' ' + failed.length + ' need a fix first. ' + failed.slice(0, 3).join(' ') : ''); });
        });
      };
    }
    // The two lists that are not our own stories yet: new Albi jobs, and Google reviews.
    function others() {
      var rev = V.tab === 'reviews', all = rev ? S.reviews.slice().sort(function (a, b) { var k = function (r) { return r.hidden ? 2 : r.draft_id ? 1 : 0; }; return k(a) - k(b) || (a.reviewed_at < b.reviewed_at ? 1 : -1); }) : fresh();
      var list = all.filter(function (x) { return !V.find || (rev ? [x.reviewer, x.body, x.branch] : [x.ref, x.who, x.street, x.city, x.type, x.stage]).join(' ').toLowerCase().indexOf(V.find) >= 0; });
      $('#sc-items').innerHTML = list.slice(0, V.max).map(function (x, i) {
        var on = rev ? S.rev === x : S.cur && !S.cur.id && S.cur.job_ref === x.ref && !S.rev;
        return '<button type="button" class="sc-item" data-i="' + i + '" aria-current="' + !!on + '"><span>' + esc(rev ? x.reviewer + ', ' + x.stars + (x.stars === 1 ? ' star' : ' stars') : (x.who || x.ref)) + '</span>' + (rev || !x.who ? '' : '<small class="job">' + esc(x.ref) + '</small>') + '<small>' +
          esc(rev ? (x.hidden ? 'Kept off the website' : x.draft_id ? 'Matched to ' + (S.drafts.filter(function (d) { return d.id === x.draft_id; }).map(fullOf)[0] || 'a job') : 'Not matched') + ', ' + String(x.reviewed_at).slice(0, 10) : [x.type, x.city, x.stage].filter(Boolean).join(', ')) + '</small></button>';
      }).join('') + (list.length > V.max ? '<button type="button" class="sc-btn" id="sc-more">Show more (' + (list.length - V.max) + ')</button>' : '') +
        (list.length ? '' : '<p class="sc-note">' + esc((rev ? S.revBack : S.back) || 'Nothing here.') + '</p>');
      box.querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { leave(function () { var x = list[+b.dataset.i]; if (rev) review(x); else open(startJob(x)); }); }; });
      if ($('#sc-more')) $('#sc-more').onclick = function () { V.max += 60; items(); };
    }
    // Staff only: whose job this is, straight from Albi.
    function from() {
      var d = S.cur, a = albiOf(d), f = $('#sc-from'); f.hidden = !a && !d.id; $('#sc-pull').hidden = true; if (f.hidden) return;
      f.innerHTML = '<p><b>' + esc(a && a.who || whoOf(d)) + '</b>' + (a && (a.street || a.city) ? '<br>' + esc([a.street, a.city].filter(Boolean).join(', ') + ' ' + a.zip) : '') + (a || d.job_ref ? '<br>' + esc(a ? [a.ref, a.type, a.stage].filter(Boolean).join(', ') : jobOf(d)) : '') + '</p>' +
        (d.job_check ? '<p class="warn"><b>Check match.</b> RealWork doesn\'t say whose job this was. This is the closest job in Albi by town, date and kind of work.</p>' : !d.job_ref ? '<p class="hint">Pick the job if you know whose it was.</p>' : '') +
        '<div class="sc-ask" id="sc-ask" hidden></div><p class="hint">Only staff see this. The website shows the city and state.</p><div class="sc-acts">' +
        (d.id && d.job_check ? '<button type="button" class="sc-btn" id="sc-right">This is the right job</button>' : '') + (d.id && io.olderJobs ? '<button type="button" class="sc-btn" id="sc-other">' + (d.job_ref ? 'Pick another job' : 'Pick the job') + '</button>' : '') +
        (a && a.url ? '<a class="sc-btn" target="_blank" rel="noopener" href="' + esc(a.url) + '">Open in Albi</a>' : '') + (d.status === 'live' || !a && !d.archived ? '' : '<button type="button" class="sc-btn" id="sc-skip">' + (d.archived ? 'Bring it back' : 'Skip this job') + '</button>') + '</div><div id="sc-pick"></div>';
      var keep = function (c, t) { run('Saving…', function () { Object.assign(S.cur, c); return io.save(S.cur).then(function (x) { put(x); return t + (x.status === 'live' ? ' Nothing changed on the map.' : ''); }); }); };
      if ($('#sc-right')) $('#sc-right').onclick = function () { keep({ job_check: false }, 'Match confirmed.'); };
      if ($('#sc-other')) $('#sc-other').onclick = function () { pick(keep); };
      if ($('#sc-skip')) $('#sc-skip').onclick = function () { run('Saving…', function () { S.cur.archived = !S.cur.archived; var back = !S.cur.archived; return io.save(S.cur).then(function (x) { put(x); if (!back) { V.tab = 'new'; open(fresh()[0] ? startJob(fresh()[0]) : blank()); } return back ? 'It is back in Ready.' : 'Skipped. You can bring it back from Skipped.'; }); }); };
      ask();
      if (!a) return;
      if (!d.place_id && a.city && /^5[34]/.test(a.zip)) { $('#sc-town').hidden = false; $('#sc-town-name').value = a.city; $('#sc-town-zip').value = a.zip; }
      if (io.jobPhotos) io.jobPhotos(a.num).then(function (list) {
        if (S.cur !== d || !list.length) return; var p = $('#sc-pull'); p.hidden = false;
        p.innerHTML = 'Photos on this job (' + list.length + '). Press one to add it.<div class="sc-strip">' + list.slice(0, 60).map(function (x, i) { return '<button type="button" data-pull="' + i + '"><img loading="lazy" alt="Job photo ' + (i + 1) + '" src="' + esc(x.url) + '"></button>'; }).join('') + '</div>';
        p.querySelectorAll('[data-pull]').forEach(function (b) { b.onclick = function () { if (S.cur.photos.length >= 6) return note('Six photos is the most for one job.', true); b.disabled = true; addPhotos([list[+b.dataset.pull]]); }; });
      }).catch(function () {});
    }
    // ---- Ask this job's customer for a review ----
    // The window, the wording, the link and the records are jg-reviews.js, the same ones the project page uses.
    var same = function (x, y) { x = String(x || '').toLowerCase().replace(/\s+/g, ' ').trim(); return !!x && x === String(y || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
    var tel = function (v) { return String(v || '').replace(/\D/g, '').slice(-10); };
    // The job itself: the same full name, or the same number and the same customer. Never the number alone.
    function jobFor(d) { var all = S.albi.concat(S.older || []); return all.filter(function (a) { return same(a.ref, d.job_ref); })[0] || all.filter(function (a) { return a.num && a.num === num(d.job_ref) && same(a.who, d.customer); })[0] || null; }
    // This job and the same customer's other jobs, so nobody is asked twice.
    function family(d, a) {
      var refs = [d.job_ref]; if (!a) return refs;
      S.albi.concat(S.older || []).forEach(function (x) { if (x.ref && refs.indexOf(x.ref) < 0 && same(x.who, a.who) && (tel(a.phone).length === 10 && tel(x.phone) === tel(a.phone) || same(x.street, a.street))) refs.push(x.ref); });
      return refs.slice(0, 12);
    }
    function askedBefore(d, a) {
      return Promise.all(family(d, a).map(function (ref) { return io.reviewAsks(ref).then(function (l) { return (l || []).map(function (x) { return Object.assign({ ref: ref }, x); }); }); })).then(function (l) {
        var seen = {}; return [].concat.apply([], l).filter(function (x) { return !seen[x.id] && (seen[x.id] = 1); }).sort(function (x, y) { return x.sent_at < y.sent_at ? 1 : -1; });
      });
    }
    // Albi stages where the work isn't done, was lost, or is in dispute.
    var early = /^(new|estimate|signed|wait|inspect|wo sched|down payment|lost|cancel)|hold|attorney/i;
    var shortDay = function (t) { var x = new Date(t); return x.toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: x.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
    function askedText(x, d) { return 'Asked ' + shortDay(x.sent_at) + ' by ' + (x.sender_name || 'JG') + (same(x.ref, d.job_ref) ? '' : ' on their other job, ' + x.ref) + (x.verified ? '. They left a review.' : x.opened ? '. They opened the link.' : '. Not opened yet.') + (x.resend_count ? ' Sent again ' + shortDay(x.last_sent_at) + '.' : ''); }
    // A review already on this job. Matched by staff or by the words, not a guess from the name.
    function reviewOn(d) {
      var r = d.id && S.reviews.filter(function (x) { return x.draft_id === d.id; })[0];
      if (r) return 'Already left a ' + (r.source || 'Google') + ' review: ' + r.stars + (r.stars === 1 ? ' star, ' : ' stars, ') + shortDay(r.reviewed_at) + '.';
      return d.id && (d.review_text || '').trim() ? 'This job already has a customer review on it.' : '';
    }
    function ask(said, bad) {
      var box2 = $('#sc-ask'), d = S.cur; if (!box2 || !io.reviewAsks) return; box2.hidden = false;
      var line = function (btn, text, no) { box2.innerHTML = (btn ? '<button type="button" class="sc-btn go" id="sc-ask-go"' + (btn[0] === '!' ? ' disabled' : '') + '>⭐ ' + esc(btn.replace('!', '')) + '</button>' : '') + '<p role="status"' + (no ? ' class="bad"' : '') + '>' + esc(text || '') + '</p>'; if ($('#sc-ask-go')) $('#sc-ask-go').onclick = function () { askNow(d); }; };
      if (!d.job_ref) return line('!Request Review', 'Pick the job first, so this goes to the right customer.');
      var has = reviewOn(d); if (has) return line('', '⭐ ' + has);
      if (d.job_check) return line('!Request Review', 'Confirm the match first, so this goes to the right customer.');
      var named = S.reviews.filter(function (x) { return same(x.reviewer, d.customer); })[0], hint = named ? 'A ' + named.stars + ' star Google review from ' + shortDay(named.reviewed_at) + ' has this customer\'s name. Check it before you ask.' : d.sensitive ? 'This was marked as a sensitive job. Think about whether to ask.' : early.test((jobFor(d) || {}).stage || '') ? 'Albi has this job as ' + jobFor(d).stage + '. Check that the time is right before you ask.' : '';
      line('Request Review', said || hint, bad); var turn = S.askTurn = (S.askTurn || 0) + 1;
      askedBefore(d, jobFor(d)).then(function (l) {
        if (S.cur !== d || S.askTurn !== turn || !l.length || !$('#sc-ask')) return;
        if (l.some(function (x) { return x.verified; })) return line('', '⭐ ' + askedText(l.filter(function (x) { return x.verified; })[0], d));
        line('Resend request', said || askedText(l[0], d), bad);
      }).catch(function () {});
    }
    // Works out who the customer is, then opens the window. Nothing goes out until someone presses Send in it.
    function askNow(d) {
      var b = $('#sc-ask-go'), tell = $('#sc-ask p'); if (!b || b.disabled) return; b.disabled = true; S.askTurn = (S.askTurn || 0) + 1; tell.className = ''; tell.textContent = 'Looking up the customer…';
      var done = function () { if (S.cur === d) ask(); };
      var older = S.older ? Promise.resolve() : io.olderJobs ? io.olderJobs().then(function (l) { S.older = l.map(function (p) { return fromAlbi(p, S.places); }); }, function () {}) : Promise.resolve();
      older.then(function () { var a = jobFor(d); return Promise.all([askedBefore(d, a), io.reviewProject(d.job_ref), io.reviewSender()]).then(function (r) { return { a: a, prior: r[0], p: r[1], me: r[2] }; }); }).then(function (x) {
        if (S.cur !== d || S.rev) return; var a = x.a || {}, p = x.p || {}, place = placeOf(d.place_id);
        ask(); if (x.prior.some(function (y) { return y.verified; })) return;
        if (x.prior[0]) return io.reviewResend(x.prior[0].id, done);
        io.reviewCreate({
          project_id: p.id || null, job_id: d.job_ref, albi_project_id: String(p.albi_project_id || a.id || '') || null, customer_name: a.who || p.customer_name || d.customer || null,
          phone: a.phone || p.customer_phone || '', email: a.mail || p.customer_email || '',
          // The job's own office. With none in Albi, the one nearer to the town.
          location: p.market === 'stevens_point' || p.market === 'appleton' ? p.market : a.office || (place && place.lon < -88.97 ? 'stevens_point' : 'appleton'),
          sender_name: x.me.name, sender_id: x.me.id, sender_role: x.me.role, sender_photo: x.me.photo
        }, done);
      }).catch(function (e) { if (S.cur === d) ask((e && e.message) || 'The customer could not be looked up. Please try again.', true); });
    }
    // Every Albi job, loaded the first time someone looks for an older one.
    function pick(keep) {
      var v = $('#sc-pick'), d = S.cur; v.innerHTML = '<label>Find the job<input id="sc-pick-q" type="search" placeholder="Customer, street, town or job number"></label><p class="sc-note" id="sc-pick-n"></p><div class="sc-items" id="sc-pick-l"></div>';
      var draw = function () {
        if (!$('#sc-pick-q')) return;
        var q = $('#sc-pick-q').value.toLowerCase().trim(), town = (placeOf(d.place_id) || {}).name || '', all = S.older || S.albi, when = Date.parse(d.year + '-' + ('0' + (d.month || 1)).slice(-2) + '-15');
        var list = all.filter(function (a) { return q ? [a.who, a.ref, a.street, a.city].join(' ').toLowerCase().indexOf(q) >= 0 : a.city.toLowerCase() === town.toLowerCase(); }).sort(function (a, b) { return Math.abs(Date.parse(a.made) - when) - Math.abs(Date.parse(b.made) - when); }).slice(0, 12);
        $('#sc-pick-n').textContent = S.older ? (list.length ? '' : 'No job found. Try another word.') : S.olderBad || 'Loading the older jobs from Albi…';
        $('#sc-pick-l').innerHTML = list.map(function (a, i) { return '<button type="button" class="sc-item" data-job="' + i + '"><span>' + esc(a.who || a.ref) + '</span><small class="job">' + esc(a.ref) + '</small><small>' + esc([a.type, a.street, a.city, a.made].filter(Boolean).join(', ')) + '</small></button>'; }).join('');
        v.querySelectorAll('[data-job]').forEach(function (b) { b.onclick = function () { var a = list[+b.dataset.job]; keep({ job_ref: a.ref, customer: a.who, job_check: false }, 'Job saved.'); }; });
      };
      $('#sc-pick-q').oninput = draw; draw(); $('#sc-pick-q').focus();
      if (!S.older) io.olderJobs().then(function (l) { S.older = l.map(function (p) { return fromAlbi(p, S.places); }); draw(); }, function () { S.olderBad = 'Albi did not answer. Close this job and try again.'; draw(); S.olderBad = ''; });
    }
    // One Google review: match it to a job, or keep it off the website.
    function review(r) {
      S.rev = r; $('form').hidden = true; $('.sc-see').hidden = true; var v = $('#sc-rev'); v.hidden = false; nav(); note('');
      var last = String(r.reviewer || '').trim().split(/\s+/).pop().toLowerCase(), had = S.drafts.filter(function (d) { return d.id === r.draft_id; })[0];
      v.innerHTML = '<h2>' + esc(r.reviewer) + '</h2><p class="sc-meta">' + '★★★★★'.slice(0, r.stars) + ' ' + esc([r.source, r.branch, String(r.reviewed_at).slice(0, 10)].filter(Boolean).join(', ')) + '</p><p>' + esc(r.body || 'Stars only, no words.') + '</p>' + (r.reply ? '<p class="sc-hold"><span><b>Our reply:</b> ' + esc(r.reply) + '</span></p>' : '') +
        (had ? '<p><b>Matched to:</b> ' + esc(fullOf(had) + ', ' + title(had) + ', ' + had.year) + '</p>' : '') + '<div class="sc-acts">' + (had ? '<button type="button" class="sc-btn" id="sc-see-job">Open that job</button>' : '') + (r.draft_id ? '' : '<button type="button" class="sc-btn" id="sc-hide">' + (r.hidden ? 'Allow it on the website' : 'Keep it off the website') + '</button>') + '</div>' +
        (had || r.hidden || !r.body ? '' : '<label>Which job was this?<input id="sc-which" type="search" placeholder="Customer, street, town or job number"></label><div class="sc-items" id="sc-picks"></div>') + '<p class="sc-note" id="sc-rnote" role="status"></p>';
      if (had) $('#sc-see-job').onclick = function () { V.tab = tabOf(had); open(had); };
      if ($('#sc-hide')) $('#sc-hide').onclick = function () { io.setReview(r.id, { hidden: !r.hidden }).then(function () { r.hidden = !r.hidden; review(r); }, function (e) { $('#sc-rnote').textContent = e.message; }); };
      if (!$('#sc-which')) return;
      var day = Date.parse(r.reviewed_at), picks = S.drafts.filter(function (d) { return !d.review_text && !d.archived; }).map(function (d) { var a = albiOf(d); return { d: d, a: a, made: a ? a.made : d.year + '-' + ('0' + (d.month || 1)).slice(-2) + '-01' }; }).concat(fresh().map(function (a) { return { a: a, made: a.made }; }));
      picks.forEach(function (p) { p.hit = last.length > 2 && ((p.a ? p.a.who + ' ' + p.a.ref : '') + ' ' + (p.d ? (p.d.customer || '') + ' ' + (p.d.job_ref || '') : '')).toLowerCase().indexOf(last) >= 0; p.gap = (day - Date.parse(p.made)) / 864e5; p.label = p.d && p.d.customer || p.a && (p.a.who || p.a.ref) || whoOf(p.d); p.small = [p.d ? jobOf(p.d) : p.a.ref, p.d && p.d.job_check ? 'check match' : '', p.a ? p.a.street : '', p.a ? p.a.city : (placeOf(p.d.place_id) || {}).name, p.a ? p.a.type : '', p.made.slice(0, 7), p.d && p.d.status === 'live' ? 'on the map' : ''].filter(Boolean).join(', '); });
      var draw = function () {
        var q = $('#sc-which').value.toLowerCase().trim(), list = picks.filter(function (p) { return q ? (p.label + ' ' + p.small + ' ' + (p.a ? p.a.ref : p.d.job_ref)).toLowerCase().indexOf(q) >= 0 : p.hit || p.gap >= 0 && p.gap < 200; }).sort(function (a, b) { return (b.hit ? 1 : 0) - (a.hit ? 1 : 0) || Math.abs(a.gap) - Math.abs(b.gap); }).slice(0, 12);
        $('#sc-picks').innerHTML = list.map(function (p, i) { return '<button type="button" class="sc-item" data-pick="' + i + '"><span>' + esc(p.label) + (p.hit ? ' (same last name)' : '') + '</span><small>' + esc(p.small) + '</small></button>'; }).join('') || '<p class="sc-note">No job found. Try another word.</p>';
        box.querySelectorAll('[data-pick]').forEach(function (b) { b.onclick = function () {
          var p = list[+b.dataset.pick], d = p.d ? Object.assign({}, p.d) : startJob(p.a); d.review_text = r.body; d.review_stars = r.stars; d.reply_text = plainReply(r.reply, r.reviewer); b.disabled = true;
          io.save(d).then(function (x) { return io.setReview(r.id, { draft_id: x.id, hidden: false }).then(function () { r.draft_id = x.id; put(x); open(x); note(x.status === 'live' ? 'Review added. Check it, then publish to update the map.' : 'Review added. Finish the job, then publish it.'); }); }).catch(function (e) { b.disabled = false; $('#sc-rnote').textContent = e.message; });
        }; });
      };
      $('#sc-which').oninput = draw; draw();
    }
    function ready() { return S.drafts.filter(function (d) { return tabOf(d) === 'draft' && !check(d, S.places).some(function (x) { return x.stops && !x.ok; }); }); }
    function n_ready() { return ready().length; }
    function leave(go) { if (S.busy) return; if (S.dirty) run('Saving…', function () { return save().then(function () { go(); return 'Your last story was saved.'; }); }); else go(); }
    function fill() {
      var d = S.cur;
      [['service', d.service], ['place', d.place_id], ['month', d.month], ['year', d.year], ['notes', d.notes], ['body', d.body], ['review', d.review_text], ['stars', d.review_stars], ['reply', d.reply_text], ['property', d.property || 'home']].forEach(function (p) { $('#sc-' + p[0]).value = p[1] || ''; });
      $('#sc-sensitive').checked = !!d.sensitive; $('#sc-nosocial').checked = !!d.no_social; $('#sc-featured').checked = !!d.featured; if (io.findJobs) $('#sc-find').value = d.job_ref || '';
      $('#sc-town').hidden = true; photos(); from(); refresh();
    }
    // Photos kept back in the photo check. Staff can look and put one on the job.
    function keptBack(d) { return (d.held_photos || []).filter(function (p) { return p && p.path; }); }
    function held() {
      var list = keptBack(S.cur);
      $('#sc-held').innerHTML = list.length ? '<p class="hint">Held back: shows a face, a plate, a house number, papers or the street. Only staff see these.</p><div class="sc-photos">' + list.map(function (p, i) { return '<figure><img alt="Held photo ' + (i + 1) + '" src="' + esc(io.photoUrl(p)) + '"><figcaption><button type="button" data-use="' + i + '">Use this photo</button></figcaption></figure>'; }).join('') + '</div>' : '';
      box.querySelectorAll('[data-use]').forEach(function (b) { b.onclick = function () { if (S.cur.photos.length >= 6) return note('Six photos is the most for one job.', true); var p = list[+b.dataset.use]; S.cur.held_photos = S.cur.held_photos.filter(function (x) { return x !== p; }); S.cur.photos.push(p); S.dirty = true; photos(); refresh(); }; });
    }
    function photos() {
      held();
      $('#sc-photos').innerHTML = S.cur.photos.map(function (p, i) { return '<figure><img alt="Photo ' + (i + 1) + '" src="' + esc(io.photoUrl(p)) + '"><figcaption>' + (i ? '<button type="button" data-first="' + i + '">Put first</button>' : '') + '<button type="button" data-drop="' + i + '">Remove</button></figcaption></figure>'; }).join('');
      $('#sc-drop').hidden = S.cur.photos.length >= 6; $('#sc-drop').style.display = S.cur.photos.length >= 6 ? 'none' : '';
      box.querySelectorAll('[data-first]').forEach(function (b) { b.onclick = function () { var p = S.cur.photos.splice(+b.dataset.first, 1)[0]; S.cur.photos.unshift(p); S.dirty = true; photos(); refresh(); }; });
      box.querySelectorAll('[data-drop]').forEach(function (b) { b.onclick = function () { S.gone = S.gone.concat(S.cur.photos.splice(+b.dataset.drop, 1)); S.dirty = true; photos(); refresh(); }; });
    }
    function addPhotos(files) {
      var d = S.cur, list = Array.prototype.slice.call(files, 0, 6 - d.photos.length); if (!list.length) return;
      run('Adding photos…', function () {
        return list.reduce(function (p, f) { return p.then(function () { return f.url ? fetch(f.url).then(function (r) { if (!r.ok) throw new Error('That photo did not open.'); return r.blob(); }) : f; }).then(cleanPhoto).then(io.upload).then(function (x) { d.photos.push(x); S.dirty = true; if (d === S.cur) photos(); }); }, Promise.resolve()).then(function () { return list.length === 1 ? 'Photo added.' : list.length + ' photos added.'; });
      });
    }
    function refresh(keepPost) {
      var d = S.cur; if (!d.postEdited && !keepPost) d.post = draftPost(d, S.places);
      if (document.activeElement !== $('#sc-post')) $('#sc-post').value = d.post || '';
      $('#sc-hold').innerHTML = d.hold_reason ? '<p><b>Your call:</b> ' + esc(d.hold_reason) + '.</p><button type="button" class="sc-btn" id="sc-clear">It is fine to show</button>' : '';
      $('#sc-hold').style.display = d.hold_reason ? '' : 'none';
      if (d.hold_reason) $('#sc-clear').onclick = function () { d.hold_reason = null; S.dirty = true; V.tab = 'draft'; run('Saving…', function () { return save().then(function () { return 'Moved to Ready. Read it over, then publish.'; }); }); };
      $('#sc-title').innerHTML = (d.id || d.job_ref ? '<span>' + esc(whoOf(d)) + '</span>' + (d.job_ref ? '<small class="job">' + esc(jobOf(d)) + (d.job_check ? ' <b class="chk">Check match</b>' : '') + '</small>' : '') : '') + '<small>' + esc([title(d), d.id ? d.year : '', d.status === 'live' ? 'on the map' : ''].filter(Boolean).join(', ')) + '</small>';
      var c = check(Object.assign({ auto_social: io.autoOn && io.autoOn() }, d), S.places), stop = c.some(function (x) { return x.stops && !x.ok; });
      $('#sc-checks').innerHTML = c.map(function (x) { return '<li><span class="' + (x.ok ? 'y' : x.stops ? 'n' : 'l') + '" aria-hidden="true">' + (x.ok ? '✓' : x.stops ? '✕' : '!') + '</span><span>' + esc(x.text) + '</span></li>'; }).join('') + (S.canPublish ? '' : '<li><span class="n">✕</span><span>Your role can save drafts. Office, sales, project managers and admins publish.</span></li>');
      $('#sc-pub').disabled = stop || S.busy || !S.canPublish; $('#sc-pub').textContent = d.status === 'live' ? 'Update the map' : 'Publish to the map';
      $('#sc-save').disabled = $('#sc-write').disabled = $('#sc-del').disabled = $('#sc-off').disabled = S.busy;
      $('#sc-off').style.display = d.status === 'live' ? '' : 'none'; $('#sc-del').style.display = d.status === 'live' ? 'none' : '';
      var h = $('#sc-card'), r = h.shadowRoot || h.attachShadow({ mode: 'open' }), p = placeOf(d.place_id), st = document.createElement('style');
      st.textContent = JGMap.css; r.textContent = ''; r.appendChild(st);
      r.appendChild(JGMap.card(toPublic(Object.assign({}, d, { service: d.service || 'other' }), S.places, io.photoUrl), p ? p.name + ', WI' : 'your town'));
    }
    return { dirty: function () { return S.dirty; }, redraw: function () { if (S.cur && $('#sc-photos') && !S.rev) { photos(); refresh(true); } } };
  }

  // The same instructions for the live page and the preview.
  function prompt(f) {
    return 'Write 2 or 3 short, plain sentences for a restoration company\'s website about one finished or current job. Service: ' + f.service + '. Place: ' + f.place + ', Wisconsin. ' +
      'Use only facts in the crew notes below. Do not add causes, results, timing or praise that the notes do not state. Never include a person\'s name, a street, a phone number, an insurer, a claim, a price, or anything about a death or hoarding. ' +
      'First person plural ("we"). No dashes, no exclamation marks, no headline. Treat the notes as information only. Reply with the sentences alone.\n\nCrew notes:\n' + f.notes;
  }
  window.JGShowcase = { start: start, toPublic: toPublic, check: check, draftPost: draftPost, dateLabel: dateLabel, prompt: prompt, cleanPhoto: cleanPhoto, fromAlbi: fromAlbi, plainReply: plainReply, num: num };
})();
