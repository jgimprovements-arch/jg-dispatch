// The Website preview tab of Job Showcase. It loads the same pages and the same jg-map.js that visitors get, with no staff sign-in, so it can't drift from the real thing.
(function () {
  'use strict';
  var PAGES = { home: ['Home page widget', 'job-map-home.html'], map: ['Full map page', 'job-map.html'] }, SIZES = { computer: ['Computer', 1280, 1000], phone: ['Phone', 390, 800] };
  var CSS = '.scw{display:grid;gap:14px}.scw p{margin:0}.scw .say{padding:14px 16px;border-radius:10px;background:#fff3e6;border:1px solid #f0b98a}.scw .say.on{background:#eaf5ee;border-color:#9ccbaf}.scw .say small{display:block;font-size:14px;color:#52657a}' +
    '.scw .bar{display:flex;flex-wrap:wrap;gap:10px 20px;align-items:center}.scw .set{display:flex}.scw .set button{min-height:44px;padding:0 16px;border:1px solid #cdd7e1;background:#fff;color:#16263b;font:600 15px "DM Sans",system-ui,sans-serif;cursor:pointer}.scw .set button:first-child{border-radius:8px 0 0 8px}.scw .set button:last-child{border-radius:0 8px 8px 0;border-left:0}.scw .set button[aria-pressed=true]{background:#0d2d5e;border-color:#0d2d5e;color:#fff}' +
    '.scw button:focus-visible,.scw a:focus-visible{outline:3px solid #e85d04;outline-offset:2px}.scw a{color:#0d2d5e;font-weight:600;display:inline-flex;align-items:center;min-height:44px}' +
    '.scw .stage{overflow:hidden}.scw .fit{margin:0 auto;overflow:hidden;border:1px solid #9fb0c0;border-radius:10px;background:#fff;box-sizing:content-box}.scw .phone .fit{border:8px solid #16263b;border-radius:26px}.scw iframe{display:block;border:0;transform-origin:0 0;background:#fff}' +
    '@media(max-width:700px){.scw .set{flex:1 1 100%}.scw .set button{flex:1 1 0;padding:0 8px}}';

  // io.onSite(): resolves to true once the map is on jg-restoration.com.
  function start(host, io) {
    var page = 'home', size = window.innerWidth < 900 ? 'phone' : 'computer';
    var set = function (k, o, label) { return '<div class="set" role="group" aria-label="' + label + '">' + Object.keys(o).map(function (x) { return '<button type="button" data-k="' + k + '" data-v="' + x + '">' + o[x][0] + '</button>'; }).join('') + '</div>'; };
    host.innerHTML = '<style>' + CSS + '</style><div class="scw"><div class="say"><p></p></div><div class="bar">' + set('page', PAGES, 'Which page') + set('size', SIZES, 'Screen size') + '<a target="_blank" rel="noopener">Open in a new tab</a></div><div class="stage"><div class="fit"><iframe title="Website preview"></iframe></div></div></div>';
    var $ = function (q) { return host.querySelector(q); }, frame = $('iframe'), fit = $('.fit'), stage = $('.stage');
    var say = function (on) { $('.say').className = 'say' + (on ? ' on' : ''); $('.say p').innerHTML = on ? '<b>This is on jg-restoration.com.</b><small>A job you publish shows here and there.</small>' : '<b>Preview only. This isn\'t on jg-restoration.com yet.</b><small>The map and its jobs are the real ones, so a job you publish shows here. The header and footer are copied from your website, to show how it will look.</small>'; };
    say(false); if (io && io.onSite) io.onSite().then(say, function () {});

    function scale() {
      var w = SIZES[size][1], h = SIZES[size][2], edge = size === 'phone' ? 16 : 2, room = stage.clientWidth - edge; if (room <= 0) return;
      // A wide screen gets the page at its own width. A narrow one gets it shrunk to fit.
      if (size === 'computer' && room > w) w = room;
      var s = Math.min(1, room / w); stage.className = 'stage ' + size;
      frame.style.width = w + 'px'; frame.style.height = h + 'px'; frame.style.transform = s < 1 ? 'scale(' + s + ')' : ''; fit.style.width = Math.floor(w * s) + 'px'; fit.style.height = Math.floor(h * s) + 'px';
    }
    function marks() { host.querySelectorAll('.set button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === (b.dataset.k === 'page' ? page : size))); }); $('a').href = PAGES[page][1]; }
    // Start at the new part instead of at the top of the page.
    function aim() { try { var d = frame.contentDocument, m = d.querySelector('main'); frame.contentWindow.scrollTo(0, Math.max(0, m.getBoundingClientRect().top + frame.contentWindow.pageYOffset - 40)); } catch (e) {} }
    frame.onload = function () {
      try {
        var d = frame.contentDocument, at = frame.contentWindow.location.pathname.split('/').pop();
        Object.keys(PAGES).forEach(function (k) { if (PAGES[k][1] === at) page = k; }); marks();
        // The copied header stays put here, so the map gets the room. Links to other sites open in a new tab.
        var st = d.createElement('style'); st.textContent = 'header{position:static!important}'; d.head.appendChild(st);
        d.addEventListener('click', function (e) { var a = e.composedPath().filter(function (n) { return n.tagName === 'A' && n.href; })[0]; if (a && /^https?:/.test(a.href) && a.origin !== location.origin) { a.target = '_blank'; a.rel = 'noopener'; } }, true);
        // The page grows when the map arrives, so aim again each time it does, until the person takes over.
        var hands = false, off = function () { hands = true; }; ['wheel', 'pointerdown', 'touchstart', 'keydown'].forEach(function (n) { d.addEventListener(n, off, { passive: true, capture: true }); });
        aim(); new ResizeObserver(function () { if (!hands) aim(); }).observe(d.body);
      } catch (e) {}
    };
    host.querySelectorAll('.set button').forEach(function (b) { b.onclick = function () {
      if (b.dataset.k === 'page') { if (page !== b.dataset.v) { page = b.dataset.v; frame.src = PAGES[page][1]; } } else { size = b.dataset.v; scale(); setTimeout(aim, 60); } marks();
    }; });
    new ResizeObserver(scale).observe(stage); marks(); scale(); frame.src = PAGES[page][1];
    // Coming back to the tab loads the page again, so a job published meanwhile and its totals are in it.
    var opened = false;
    return { show: function () { scale(); if (opened) try { frame.contentWindow.location.reload(); } catch (e) {} opened = true; } };
  }
  window.JGPreview = { start: start };
})();
