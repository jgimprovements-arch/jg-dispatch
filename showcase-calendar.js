/**
 * JG Platform - Social calendar  (showcase-calendar.js v3)
 * Plans two posts a week for Google and Facebook from jobs already on the map. Staff only.
 * Needs jg-map.js and showcase-app.js first. The page passes in an adapter. The sending itself runs on the server.
 */
(function () {
  'use strict';
  var TZ = 'America/Chicago', DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var two = function (n) { return ('0' + n).slice(-2); };
  // Days are plain 2027-01-18 strings, always Wisconsin time, whatever the computer is set to.
  var dayOf = function (t) { return new Date(t).toLocaleDateString('en-CA', { timeZone: TZ }); };
  var utc = function (d) { return new Date(d + 'T12:00:00Z'); };
  var plus = function (d, n) { var x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  var say = function (d, year) { var x = utc(d); return DAYS[x.getUTCDay()] + ', ' + MONTHS[x.getUTCMonth()] + ' ' + x.getUTCDate() + (year ? ', ' + x.getUTCFullYear() : ''); };
  var clock = function (t) { var h = +t.slice(0, 2); return (h % 12 || 12) + ':' + t.slice(3, 5) + (h < 12 ? ' AM' : ' PM'); };
  var iso = function (d) { return utc(d).getUTCDay() || 7; };

  var CSS = '.scc{display:grid;gap:16px}.scc .state{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;padding:14px 16px;border-radius:10px;background:#fff3e6;border:1px solid #f0b98a}.scc .state.on{background:#eaf5ee;border-color:#9ccbaf}.scc .state p{margin:0}.scc .state small{display:block;font-size:14px;color:#52657a}' +
    '.scc .two{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}.scc .state h3{margin:0 0 2px;font-size:15px;color:#52657a;font-weight:600}.scc .state>div{flex:1 1 220px}.scc .warn{display:grid;gap:8px;padding:14px 16px;border-radius:10px;background:#fdecec;border:2px solid #a32020}.scc .warn h3{margin:0;color:#a32020}.scc .warn p{margin:0}.scc .warn .sc-acts{margin:0}' +
    '.scc .bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.scc .bar h2{flex:1 1 auto}.scc .sq{width:44px;padding:0}' +
    '.scc .wide{display:grid;gap:20px;grid-template-columns:minmax(0,1fr)}' +
    '.scc .grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--line);gap:1px}' +
    '.scc .dow{background:#fff;padding:8px;font-size:14px;font-weight:600;color:var(--soft);text-align:center}.scc .day{background:#fff;min-height:112px;padding:6px;display:flex;flex-direction:column;gap:6px}.scc .day.past,.scc .day.out{background:#f4f6f9}.scc .day.over{box-shadow:inset 0 0 0 3px var(--orange)}' +
    '.scc .num{font-size:14px;color:var(--soft);line-height:24px}.scc .num i{display:none;font-style:normal}.scc .today .num b{display:inline-block;min-width:24px;padding:0 5px;text-align:center;border-radius:12px;background:var(--navy);color:#fff}.scc .num b{font-weight:600}' +
    '.scc .chip{display:grid;gap:6px;width:100%;padding:6px;border:1px solid var(--line);border-left:4px solid var(--navy);border-radius:8px;background:#fff;text-align:left;cursor:pointer;font-size:13px;line-height:1.35}.scc .chip[aria-current=true]{box-shadow:0 0 0 2px var(--navy)}.scc .chip img{width:100%;height:56px;object-fit:cover;border-radius:5px;display:block}' +
    '.scc .chip .t{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:600}.scc .chip .w{font-size:13px;color:var(--soft)}.scc .s-sent{border-left-color:#1c6b3a}.scc .s-failed,.scc .s-partly{border-left-color:#a32020}.scc .s-missed,.scc .s-approve{border-left-color:#e85d04}' +
    '.scc .st{font-weight:600}.scc .s-sent .st{color:#1c6b3a}.scc .s-failed .st,.scc .s-partly .st{color:#a32020}.scc .s-missed .st,.scc .s-approve .st{color:#8a4b00}' +
    '.scc .open{width:100%;min-height:44px;border:1px dashed #9fb0c0;border-radius:8px;background:none;color:var(--soft);cursor:pointer;font-size:13px;padding:4px}' +
    '.scc .side{display:grid;gap:14px;align-content:start}.scc .box{display:grid;gap:14px;background:#fff;border:1px solid var(--line);border-radius:10px;padding:18px}.scc .box p{margin:0}.scc .list{display:grid;gap:8px;max-height:520px;overflow-y:auto;padding:3px}' +
    '.scc .row{display:grid;grid-template-columns:72px minmax(0,1fr);gap:10px;align-items:center;width:100%;padding:8px;border:1px solid var(--line);border-radius:8px;background:#fff;text-align:left;cursor:pointer;font-size:14px}.scc .row img,.scc .row .no{width:72px;height:56px;object-fit:cover;border-radius:6px;display:block;background:var(--ground)}.scc .row b{display:block;font-size:15px}.scc .row small{display:block;color:var(--soft);font-size:14px}' +
    '.scc .pics{display:flex;gap:8px;overflow-x:auto;padding:4px}.scc .pics button{flex:none;padding:0;border:3px solid transparent;border-radius:9px;background:none;cursor:pointer}.scc .pics button[aria-pressed=true]{border-color:var(--orange)}.scc .pics img{display:block;width:104px;height:80px;object-fit:cover;border-radius:6px}' +
    '.scc .days{display:flex;flex-wrap:wrap;gap:6px}.scc .days label{display:flex;gap:6px;align-items:center;min-height:44px;padding:0 10px;border:1px solid var(--line);border-radius:8px;font-weight:400}.scc .days input{width:20px;height:20px;accent-color:var(--navy)}.scc .out-row{display:grid;gap:8px;padding:12px;border:1px solid var(--line);border-radius:8px}.scc .bad{color:#a32020}.scc .good{color:#1c6b3a}' +
    '.scv{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}.scv button{min-height:44px;padding:0 20px;border:1px solid #cdd7e1;border-radius:8px;background:#fff;color:#16263b;font:600 16px "DM Sans",system-ui,sans-serif;cursor:pointer}.scv button[aria-pressed=true]{background:#0d2d5e;border-color:#0d2d5e;color:#fff}' +
    '@media(max-width:700px){.scv{gap:6px}.scv button{flex:1 1 auto;padding:0 8px;font-size:15px}}' +
    '@media(min-width:1180px){.scc .wide{grid-template-columns:minmax(0,1fr) 380px}.scc .side{position:sticky;top:16px;max-height:calc(100vh - 32px);overflow-y:auto}}' +
    '@media(max-width:899px){.scc .grid{grid-template-columns:minmax(0,1fr)}.scc .dow,.scc .day.empty{display:none}.scc .day{min-height:0;padding:10px}.scc .num i{display:inline}.scc .chip{grid-template-columns:84px minmax(0,1fr);align-items:start}.scc .chip img{height:64px}.scc .side{order:-1}}';

  function start(host, io) {
    var S = { posts: [], sends: [], jobs: [], alerts: [], set: null, can: true, admin: false, month: '', cur: null, view: '', find: '', max: 20, day: '' };
    host.innerHTML = '<style>' + CSS + '</style><div class="sc scc"><p class="sc-note">Loading the calendar…</p></div>';
    var box = host.querySelector('.scc'), $ = function (q) { return box.querySelector(q); }, all = function (q) { return Array.prototype.slice.call(box.querySelectorAll(q)); };
    var jobOf = function (p) { return S.jobs.filter(function (j) { return j.id === p.story_id; })[0]; };
    var name = function (j) { return j ? (JGMap.names[j.service] || 'Job') + ' in ' + j.town : 'Job no longer on the map'; };
    var who = function (j) { return j ? [j.customer || 'No Albi match', j.job_ref, j.job_check ? 'check match' : ''].filter(Boolean).join(', ') : ''; };
    var today = function () { return dayOf(Date.now()); };
    // A post that needs approval can already have a suggested day. It shows on the calendar, and only approving it plans it.
    var planned = function (p) { return p.status !== 'skipped' && p.send_at; };
    var sent = function (p) { return S.sends.filter(function (x) { return x.post_id === p.id && x.status !== 'retried'; }); };
    // What the chip says. "Missed" is a planned post whose time passed while posting was off.
    var state = function (p) {
      if (p.status === 'scheduled') return Date.parse(p.send_at) < Date.now() - 6e5 ? ['missed', 'Missed'] : ['waiting', p.auto ? 'Planned automatically' : 'Planned'];
      return { sending: ['waiting', 'Going out now'], sent: ['sent', 'Sent'], partly: ['partly', 'One place failed'], failed: ['failed', 'Failed'], waiting: ['approve', p.hold_note ? 'Needs a look' : 'Needs approval'], skipped: ['skip', 'Skipped'] }[p.status] || ['waiting', p.status];
    };
    var places = function (p) { return [p.to_google && 'Google', p.to_facebook && 'Facebook'].filter(Boolean).join(' and '); };
    var taken = function (d) { return S.posts.some(function (p) { return planned(p) && dayOf(p.send_at) === d; }); };
    // A day that still takes a post: one of the chosen days, not before the first post date, and not past.
    var free = function (d) { return S.set.days.indexOf(iso(d)) >= 0 && d >= S.set.start_on && (d > today() || d === today() && new Date().toLocaleTimeString('en-GB', { timeZone: TZ }) < S.set.at_time) && !taken(d); };
    var nextOpen = function () { var d = today(), i = 0; if (S.set.start_on > d) d = S.set.start_on; for (; i < 800; i++, d = plus(d, 1)) if (free(d)) return d; return ''; };
    // A job posted or planned within the last or next few months is not offered again.
    var used = function (j) { var span = S.set.repeat_months * 30.4 * 864e5; return S.posts.some(function (p) { return p.story_id === j.id && (p.status === 'waiting' || planned(p) && Math.abs(Date.parse(p.send_at) - Date.now()) < span); }); };

    function load() {
      return Promise.all([io.posts(), io.sends(), io.settings(), io.jobs(), io.me(), io.alerts ? io.alerts() : []]).then(function (r) {
        S.alerts = r[5]; S.posts = r[0]; S.sends = r[1]; S.set = r[2]; S.jobs = r[3]; S.can = r[4].canPublish !== false; S.admin = !!r[4].admin;
        if (!S.month) S.month = (S.set.start_on > today() ? S.set.start_on : today()).slice(0, 7);
      });
    }
    function draw() {
      var s = S.set, list = s.days.map(function (d) { return DAYS[d % 7]; }), when = list.slice(0, -1).join(', ') + (list.length > 1 ? ' and ' : '') + list[list.length - 1];
      var pages = (s.pages || []).map(function (g) { return g.name; }), ready = [s.google_ready ? 'Google is connected.' : 'Google still needs connecting.', s.facebook_ready ? (pages.length > 1 ? 'Both Facebook pages are connected.' : 'Facebook is connected.') : 'Facebook still needs connecting.'];
      if (s.login_at) ready.push('Logins last tested ' + say(dayOf(s.login_at)) + '.');
      // Two switches, kept apart: one fills the calendar, the other sends what is on it.
      box.innerHTML = warnings() + '<div class="two"><div class="state' + (s.auto_on ? ' on' : '') + '"><div><h3>Automatic scheduling</h3><p><b>' + (s.auto_on ? 'On. Jobs on the map get a day with no approval.' : 'Off. A person approves each post.') + '</b><small>' + (s.auto_on ? 'New jobs first, then older ones. About two weeks are kept full.' : 'Planned posts stay on the calendar.') + '</small></p></div>' +
        (s.auto_on ? S.can ? '<button type="button" class="sc-btn" id="c-auto">Turn off automatic scheduling</button>' : '' : S.admin ? '<button type="button" class="sc-btn" id="c-auto">Turn on automatic scheduling</button>' : '') + '</div>' +
        '<div class="state' + (s.sending ? ' on' : '') + '"><div><h3>Sending the posts</h3><p><b>' + (s.sending ? 'On. Planned posts go out to Google and Facebook.' : 'Off. Nothing goes out yet.') + '</b><small>' + esc(ready.join(' ')) + '</small></p></div>' +
        (s.sending ? S.can ? '<button type="button" class="sc-btn" id="c-switch">Stop all posts</button>' : '' : S.admin ? '<button type="button" class="sc-btn" id="c-switch">Turn posting on</button>' : '') + '</div></div>' +
        '<div class="bar"><button type="button" class="sc-btn" id="c-today">Today</button><button type="button" class="sc-btn sq" id="c-prev" aria-label="Earlier month">‹</button><button type="button" class="sc-btn sq" id="c-next" aria-label="Later month">›</button><h2>' + MONTHS[+S.month.slice(5) - 1] + ' ' + S.month.slice(0, 4) + '</h2>' +
        '<button type="button" class="sc-btn" id="c-set">' + esc(when + ' at ' + clock(s.at_time)) + '</button><button type="button" class="sc-btn go" id="c-add">Add a job</button></div>' +
        '<p class="sc-note" id="c-note" role="status"></p><div class="wide"><div class="grid" id="c-grid"></div><div class="side" id="c-side"></div></div>';
      $('#c-today').onclick = function () { S.month = today().slice(0, 7); draw(); };
      $('#c-prev').onclick = function () { S.month = plus(S.month + '-01', -1).slice(0, 7); draw(); };
      $('#c-next').onclick = function () { S.month = plus(S.month + '-28', 5).slice(0, 7); draw(); };
      $('#c-set').onclick = function () { S.view = S.view === 'set' ? '' : 'set'; S.cur = null; draw(); look(); };
      $('#c-add').onclick = function () { add(''); };
      if ($('#c-switch')) $('#c-switch').onclick = function () {
        var b = this; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = s.sending ? 'Press again to stop' : 'Press again to start posting'; return; }
        run('Saving…', function () { return io.turn(!s.sending).then(function () { return s.sending ? 'Posting is off. Planned posts stay on the calendar.' : 'Posting is on.'; }); });
      };
      if ($('#c-auto')) $('#c-auto').onclick = function () {
        run('Saving…', function () { return io.auto(!s.auto_on).then(function () { return s.auto_on ? 'Automatic scheduling is off. What is planned stays planned.' : 'Automatic scheduling is on.' + (s.sending ? '' : ' Posting is still off, so nothing goes out.'); }); });
      };
      all('[data-see]').forEach(function (b) { b.onclick = function () { var p = S.posts.filter(function (x) { return x.id === b.dataset.see; })[0]; if (p && p.send_at) S.month = dayOf(p.send_at).slice(0, 7); open_(b.dataset.see); }; });
      if ($('#c-test')) $('#c-test').onclick = function () { run('Asking Google and Facebook…', function () { return io.test().then(function () { return 'The test is running. Reload the page in a minute to see the result.'; }); }); };
      grid(); side();
    }
    // What went wrong, why, and what to do. A notice goes away by itself once the problem is fixed.
    function warnings() {
      var l = S.alerts.slice(), s = S.set, tests = false;
      if (s.last_run && Date.now() - Date.parse(s.last_run) > 12e5) l.unshift({ title: 'The posting job has stopped', why: 'The server last looked at this calendar on ' + say(dayOf(s.last_run)) + ' at ' + new Date(s.last_run).toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }) + '. It should look every five minutes, so posts won\'t go out.', todo: 'Show this to Claude.' });
      return l.map(function (a) {
        var test = a.kind === 'login' || a.kind === 'check', seen = a.post_id && S.posts.some(function (p) { return p.id === a.post_id; }), h = '<div class="warn" role="alert"><h3>' + (a.kind === 'post' || a.kind === 'missed' ? 'Didn\'t go out: ' : '') + esc(a.title) + '</h3>' + (a.place ? '<p><b>Where:</b> ' + esc(a.place) + '</p>' : '') + '<p><b>Why:</b> ' + esc(a.why) + '</p><p><b>What to do:</b> ' + esc(a.todo) + '</p>' +
          (seen ? '<div class="sc-acts"><button type="button" class="sc-btn" data-see="' + esc(a.post_id) + '">Open the post</button></div>' : '') + (test && !tests && S.can ? '<div class="sc-acts"><button type="button" class="sc-btn" id="c-test">Test the logins now</button></div>' : '') + '</div>';
        if (test) tests = true; return h;
      }).join('');
    }
    function look() { if (innerWidth < 1180) $('#c-side').scrollIntoView({ block: 'start' }); }
    function add(d) { S.view = 'add'; S.cur = null; S.day = d; S.find = ''; S.max = 20; draw(); look(); }

    function grid() {
      var d = plus(S.month + '-01', -utc(S.month + '-01').getUTCDay()), h = DAYS.map(function (x) { return '<div class="dow">' + x.slice(0, 3) + '</div>'; }).join(''), now = today(), i = 0;
      do {
        var out = d.slice(0, 7) !== S.month, here = S.posts.filter(function (p) { return planned(p) && dayOf(p.send_at) === d; }), open = !out && free(d) && S.can;
        h += '<div class="day' + (out ? ' out' : '') + (d < now ? ' past' : '') + (d === now ? ' today' : '') + (!here.length && !open ? ' empty' : '') + '" data-day="' + d + '"><div class="num"><i>' + DAYS[utc(d).getUTCDay()] + ', ' + MONTHS[+d.slice(5, 7) - 1] + ' </i><b>' + +d.slice(8) + '</b></div>' +
          here.map(chip).join('') + (open ? '<button type="button" class="open" data-open="' + d + '">Open<span hidden> ' + d + '</span></button>' : '') + '</div>';
        d = plus(d, 1); i++;
      } while (i < 42 && !(i % 7 === 0 && d.slice(0, 7) > S.month));
      $('#c-grid').innerHTML = h;
      all('[data-open]').forEach(function (b) { b.setAttribute('aria-label', 'Add a job on ' + say(b.dataset.open)); b.onclick = function () { add(b.dataset.open); }; });
      all('.chip').forEach(function (b) { b.onclick = function () { open_(b.dataset.id); }; b.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', b.dataset.id); }); });
      if (S.can) all('.day').forEach(function (c) {
        c.addEventListener('dragover', function (e) { if (c.dataset.day >= now) { e.preventDefault(); c.classList.add('over'); } });
        c.addEventListener('dragleave', function () { c.classList.remove('over'); });
        c.addEventListener('drop', function (e) { e.preventDefault(); c.classList.remove('over'); var id = e.dataTransfer.getData('text/plain'), p = S.posts.filter(function (x) { return x.id === id; })[0]; if (p && dayOf(p.send_at) !== c.dataset.day) move(p, c.dataset.day); });
      });
    }
    function chip(p) {
      var t = state(p);
      return '<button type="button" class="chip s-' + t[0] + '" data-id="' + esc(p.id) + '"' + (p.status === 'scheduled' && S.can ? ' draggable="true"' : '') + ' aria-current="' + (S.cur === p.id) + '"><img loading="lazy" alt="" src="' + esc(p.photo) + '"><span><span class="t">' + esc(p.body.split('\n')[0]) + '</span><span class="w">' + esc(places(p)) + '</span><br><span class="st">' + t[1] + '</span></span></button>';
    }
    function row(j, img, small, data) { return '<button type="button" class="row" ' + data + '>' + (img ? '<img loading="lazy" alt="" src="' + esc(img) + '">' : '<span class="no"></span>') + '<span><b>' + esc(name(j)) + '</b><small>' + esc(small) + '</small></span></button>'; }
    function open_(id) { S.again = ''; S.cur = id; S.view = 'post'; draw(); look(); }
    function move(p, d) { run('Moving…', function () { return io.save({ id: p.id, day: d }).then(function () { return 'Moved to ' + say(d) + '.'; }); }); }

    function side() {
      if (S.view === 'set') return settings(); if (S.view === 'add') return picker();
      var p = S.view === 'post' && S.posts.filter(function (x) { return x.id === S.cur; })[0]; if (p) return p.status === 'waiting' || p.status === 'scheduled' || S.again === p.id ? edit(p) : done(p);
      var wait = S.posts.filter(function (x) { return x.status === 'waiting'; }).sort(function (a, b) { return (a.send_at || '9') < (b.send_at || '9') ? -1 : 1; }), skip = S.posts.filter(function (x) { return x.status === 'skipped'; }), miss = S.posts.filter(function (x) { return state(x)[0] === 'missed'; });
      var part = function (t, l, none) { return l.length || none ? '<h3>' + t + (l.length ? ' (' + l.length + ')' : '') + '</h3>' + (l.length ? '<div class="list">' + l.map(function (x) { return row(jobOf(x), x.photo, (x.hold_note ? x.hold_note + ' ' : x.status === 'waiting' && x.send_at ? 'For ' + say(dayOf(x.send_at)) + '. ' : '') + who(jobOf(x)), 'data-id="' + esc(x.id) + '"'); }).join('') + '</div>' : '<p class="sc-note">' + none + '</p>') : ''; };
      $('#c-side').innerHTML = '<div class="box">' + part(S.set.auto_on ? 'Needs a look' : 'Needs approval', wait, S.set.auto_on ? 'Nothing needs you. Jobs you publish to the map are planned by themselves. A post that fails a check shows up here with the reason.' : 'Nothing is waiting. When you publish a job to the map, its post shows up here.') + part('Missed', miss) + part('Skipped', skip) + '</div>';
      all('.row').forEach(function (b) { b.onclick = function () { open_(b.dataset.id); }; });
    }
    function close_() { S.view = ''; S.cur = null; draw(); }

    // Staff can always pick a job themselves, whether or not the calendar fills itself.
    function picker() {
      var v = $('#c-side'); v.innerHTML = '<div class="box"><h3>' + (S.day ? 'Pick a job for ' + say(S.day) : 'Pick a job to post') + '</h3><p class="sc-hint hint">Jobs on the map with a photo, newest first. Jobs posted in the last ' + S.set.repeat_months + ' months are left out.</p><input id="c-find" type="search" placeholder="Town, service, name or job number" aria-label="Find a job"><div class="list" id="c-jobs"></div><button type="button" class="sc-btn" id="c-close">Close</button></div>';
      $('#c-close').onclick = close_;
      var fill = function () {
        var l = S.jobs.filter(function (j) { return j.photos.length && !j.no_social && !used(j) && (!S.find || [name(j), j.customer, j.job_ref, j.body].join(' ').toLowerCase().indexOf(S.find) >= 0); });
        $('#c-jobs').innerHTML = l.slice(0, S.max).map(function (j) { return row(j, j.photos[0].url, [j.date_label, who(j)].filter(Boolean).join('. '), 'data-job="' + esc(j.id) + '"'); }).join('') + (l.length > S.max ? '<button type="button" class="sc-btn" id="c-more">Show more (' + (l.length - S.max) + ')</button>' : '') + (l.length ? '' : '<p class="sc-note">No job found.</p>');
        all('[data-job]').forEach(function (b) { b.onclick = function () { var j = S.jobs.filter(function (x) { return x.id === b.dataset.job; })[0]; edit({ id: null, status: 'waiting', story_id: j.id, photo: j.photos[0].url, body: JGShowcase.draftPost(j, [{ id: j.place_id, name: j.town }]), branch: j.branch, to_google: true, to_facebook: true }); look(); }; });
        if ($('#c-more')) $('#c-more').onclick = function () { S.max += 40; fill(); };
      };
      $('#c-find').oninput = function () { S.find = this.value.toLowerCase().trim(); S.max = 20; fill(); }; fill();
    }

    function edit(p) {
      var j = jobOf(p), home = pageFor(p.branch), on = p.status === 'scheduled', was = on ? dayOf(p.send_at) : '', miss = state(p)[0] === 'missed', idea = !on && p.send_at && Date.parse(p.send_at) > Date.now() ? dayOf(p.send_at) : '', day = on && !miss ? was : S.again && S.again === p.id ? nextOpen() : idea || S.day || nextOpen(), v = $('#c-side'), off = S.can ? '' : ' disabled';
      v.innerHTML = '<div class="box"><div><h3>' + esc(name(j)) + '</h3><p class="hint">' + esc(who(j)) + '. Only staff see the name.</p></div>' +
        (p.hold_note && !on ? '<p class="sc-hold"><b>Why it waits:</b> ' + esc(p.hold_note) + '</p>' : '') + (on && p.auto ? '<p class="hint">Planned automatically. You can move it, change it, skip it or remove it.</p>' : '') +
        (miss ? '<p class="sc-hold">This was planned for ' + say(was) + ', but it did not go out. Pick a new day.</p>' : '') +
        '<div class="lab">Photo<div class="pics">' + (j ? j.photos : []).map(function (x, i) { return '<button type="button" data-pic="' + i + '" aria-label="Photo ' + (i + 1) + '" aria-pressed="' + (x.url === p.photo) + '"' + off + '><img alt="" src="' + esc(x.url) + '"></button>'; }).join('') + '</div></div>' +
        '<label>Post<textarea id="c-body" maxlength="1400" style="min-height:200px"' + off + '>' + esc(p.body) + '</textarea></label>' +
        '<div class="lab">Where it goes<label class="tick"><input type="checkbox" id="c-g"' + (p.to_google ? ' checked' : '') + off + '><span>Google</span></label><select id="c-branch" aria-label="Google profile"' + off + '>' + S.set.branches.map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === p.branch ? ' selected' : '') + '>' + esc(b.name) + ' profile' + (j && b.id === j.branch ? ' (nearest)' : '') + '</option>'; }).join('') + '</select><label class="tick"><input type="checkbox" id="c-f"' + (p.to_facebook ? ' checked' : '') + off + '><span>Facebook</span></label><select id="c-page" aria-label="Facebook page"' + off + '>' + (S.set.pages || []).map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === (p.fb_page || home) ? ' selected' : '') + '>' + esc(g.name) + ' page</option>'; }).join('') + '</select></div>' +
        '<label>Day<input type="date" id="c-day" value="' + day + '" min="' + today() + '"' + off + '><span class="hint" id="c-when"></span></label>' +
        '<p class="sc-note" id="c-err" role="status"></p><div class="sc-acts">' + (S.can ? '<button type="button" class="sc-btn go" id="c-save">' + (on || S.again === p.id ? 'Save' : 'Approve') + '</button>' + (p.id && S.again !== p.id ? '<button type="button" class="sc-btn" id="c-skip">Skip</button><button type="button" class="sc-btn" id="c-drop">Remove</button>' : '') : '') + '<button type="button" class="sc-btn" id="c-close">Close</button></div></div>';
      var pic = p.photo, tell = function () { var d = $('#c-day').value; $('#c-when').textContent = d ? 'Goes out ' + say(d) + ' at ' + clock(S.set.at_time) + '.' + (taken(d) && d !== was && d !== idea ? (on && !miss ? ' That day has a post, so the two will trade days.' : ' That day already has a post.') : '') : ''; };
      tell(); $('#c-day').oninput = tell; $('#c-close').onclick = close_; if (!S.can) return;
      $('#c-branch').hidden = !p.to_google; $('#c-g').onchange = function () { $('#c-branch').hidden = !this.checked; };
      // The page follows the Google profile until someone picks another.
      $('#c-page').hidden = !p.to_facebook; $('#c-f').onchange = function () { $('#c-page').hidden = !this.checked; }; $('#c-branch').onchange = function () { $('#c-page').value = pageFor(this.value); };
      all('[data-pic]').forEach(function (b) { b.onclick = function () { pic = j.photos[+b.dataset.pic].url; all('[data-pic]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }; });
      $('#c-save').onclick = function () {
        var o = { body: $('#c-body').value, photo: pic, branch: $('#c-branch').value, fb_page: $('#c-page').value === pageFor($('#c-branch').value) ? '' : $('#c-page').value, to_google: $('#c-g').checked, to_facebook: $('#c-f').checked, approve: true }, d = $('#c-day').value;
        if (!d) return err('Pick a day.'); if (p.id) o.id = p.id; else o.story_id = p.story_id; if (d !== was || miss) o.day = d;
        var again = S.again === p.id; run('Saving…', function () { return io.save(o).then(function () { S.again = ''; S.view = ''; S.cur = null; S.month = d.slice(0, 7); return (on || again ? 'Saved. ' : 'Approved. ') + 'It is planned for ' + say(d) + '.' + (S.set.sending ? '' : ' Posting is still off.'); }); }, err);
      };
      if ($('#c-skip')) $('#c-skip').onclick = function () { run('Saving…', function () { return io.drop(p.id, 'skip').then(function () { S.view = ''; return 'Skipped. You can bring it back from Skipped.'; }); }, err); };
      if ($('#c-drop')) $('#c-drop').onclick = function () { var b = this; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Press again to remove'; return; } run('Removing…', function () { return io.drop(p.id, 'remove').then(function () { S.view = ''; return 'Removed. The job is still on the map' + (S.set.auto_on ? ', and it won\'t be picked again for ' + S.set.repeat_months + ' months.' : '.'); }); }, err); };
    }
    function pageFor(b) { var x = S.set.branches.filter(function (y) { return y.id === b; })[0]; return (x && x.facebook) || 'main'; }
    function err(t) { var n = $('#c-err') || $('#c-note'); n.textContent = t; n.className = 'sc-note bad'; }

    // A post that went out, failed or was skipped.
    function done(p) {
      var j = jobOf(p), v = $('#c-side'), skip = p.status === 'skipped';
      v.innerHTML = '<div class="box"><div><h3>' + esc(p.body.split('\n')[0]) + '</h3><p class="hint">' + esc(who(j)) + '</p></div>' + (p.photo ? '<img alt="" src="' + esc(p.photo) + '" style="width:100%;border-radius:8px">' : '') + '<p style="white-space:pre-line">' + esc(p.body) + '</p>' + (skip ? '' : '<p class="hint">' + say(dayOf(p.send_at), true) + '</p>') +
        sent(p).map(function (x) {
          var g = x.channel === 'google', n = g ? 'Google' : 'Facebook', good = x.status === 'sent', wait = x.status === 'sending' || x.status === 'taken';
          return '<div class="out-row"><p><b>' + n + ':</b> <span class="' + (good ? 'good' : wait ? '' : 'bad') + '">' + (good ? 'Sent' : wait ? 'Going out now' : x.status === 'unsure' ? 'Not sure it went out' : 'Did not go out') + '</span>' + (x.error ? '<br>' + esc(x.error) : '') + '</p><div class="sc-acts">' + (good && x.url ? '<a class="sc-btn" target="_blank" rel="noopener" href="' + esc(x.url) + '">See it on ' + n + '</a>' : '') +
            (!good && !wait && S.can ? '<button type="button" class="sc-btn" data-fix="again" data-ch="' + x.channel + '">' + (x.status === 'unsure' ? 'It isn\'t there, send it again' : 'Send again') + '</button><button type="button" class="sc-btn" data-fix="there" data-ch="' + x.channel + '">It\'s on the page</button><button type="button" class="sc-btn" data-fix="leave" data-ch="' + x.channel + '">Leave it</button>' : '') + '</div></div>';
        }).join('') + (skip && p.hold_note ? '<p class="hint">' + esc(p.hold_note) + '</p>' : '') + '<p class="sc-note" id="c-err" role="status"></p><div class="sc-acts">' + (S.can && p.status === 'failed' && sent(p).every(function (x) { return x.status === 'failed'; }) ? '<button type="button" class="sc-btn go" id="c-redo">Change it and pick a new day</button>' : '') + (skip && S.can ? '<button type="button" class="sc-btn go" id="c-back">Bring it back</button>' : '') + '<button type="button" class="sc-btn" id="c-close">Close</button></div></div>';
      $('#c-close').onclick = close_;
      if ($('#c-redo')) $('#c-redo').onclick = function () { S.again = p.id; edit(p); look(); };
      if ($('#c-back')) $('#c-back').onclick = function () { run('Saving…', function () { return io.drop(p.id, 'back').then(function () { return S.set.auto_on ? 'It gets a day within 5 minutes, if it passes the checks.' : 'It needs approval again.'; }); }, err); };
      all('[data-fix]').forEach(function (b) { b.onclick = function () { run('Saving…', function () { return io.fix(p.id, b.dataset.ch, b.dataset.fix).then(function () { return { again: 'It goes out within 5 minutes.', there: 'Marked as sent.', leave: 'Left as it is. The warning is closed.' }[b.dataset.fix]; }); }, err); }; });
    }

    function settings() {
      var s = S.set, v = $('#c-side'), off = S.can ? '' : ' disabled';
      v.innerHTML = '<div class="box"><h3>When posts go out</h3><div class="days">' + [1, 2, 3, 4, 5, 6, 7].map(function (d) { return '<label><input type="checkbox" value="' + d + '"' + (s.days.indexOf(d) >= 0 ? ' checked' : '') + off + '>' + DAYS[d % 7].slice(0, 3) + '</label>'; }).join('') + '</div>' +
        '<label>Time, Central<input type="time" id="c-time" value="' + s.at_time.slice(0, 5) + '"' + off + '></label><label>First post on or after<input type="date" id="c-start" value="' + s.start_on + '"' + off + '></label><label>Months before the same job can go out again<input type="number" id="c-rep" min="1" max="24" value="' + s.repeat_months + '"' + off + '></label>' +
        '<p class="hint">Saving puts every planned post on the new days, in the same order.</p><p class="sc-note" id="c-err" role="status"></p><div class="sc-acts">' + (S.can ? '<button type="button" class="sc-btn go" id="c-save">Save</button>' : '') + '<button type="button" class="sc-btn" id="c-close">Close</button></div></div>';
      $('#c-close').onclick = close_; if (!S.can) return;
      $('#c-save').onclick = function () {
        var o = { days: all('.days input').filter(function (x) { return x.checked; }).map(function (x) { return +x.value; }), at_time: $('#c-time').value, start_on: $('#c-start').value, repeat_months: +$('#c-rep').value };
        if (!o.at_time || !o.start_on || !(o.repeat_months >= 1)) return err('Fill in every box.');
        run('Saving…', function () { return io.set(o).then(function () { S.view = ''; S.month = ''; return 'Saved.'; }); }, err);
      };
    }

    function run(t, f, bad) {
      if (S.busy) return; S.busy = true; var n = $('#c-note'); n.textContent = t; n.className = 'sc-note';
      Promise.resolve().then(f).then(function (m) { return load().then(function () { S.busy = false; draw(); $('#c-note').textContent = m; }); }).catch(function (e) { S.busy = false; $('#c-note').textContent = ''; (bad || err)((e && e.message) || 'That did not work. Please try again.'); });
    }
    function show() { return load().then(function () { S.day = ''; draw(); }, function (e) { box.innerHTML = '<p class="sc-note bad">' + esc((e && e.message) || 'The calendar did not load. Reload the page to try again.') + '</p>'; }); }
    return { show: show };
  }

  // The buttons at the top of the page. list: [address word, label, panel, what to do when it opens]. The first one is the page itself.
  function tabs(nav, list) {
    nav.innerHTML = list.map(function (t) { return '<button type="button" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join(''); nav.className = 'scv';
    var want = function () { var h = location.hash.slice(1).split('/')[0]; return list.filter(function (t) { return t[0] === h; })[0] || list[0]; };
    var go = function (t) { list.forEach(function (x) { x[2].hidden = x !== t; }); nav.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === t[0]); }); if (t[3]) t[3](); };
    nav.querySelectorAll('button').forEach(function (b, i) { b.onclick = function () { history.replaceState(null, '', i ? '#' + list[i][0] : location.pathname); go(list[i]); }; });
    addEventListener('hashchange', function () { go(want()); }); go(want());
  }
  window.JGCalendar = { start: start, tabs: tabs };
})();
