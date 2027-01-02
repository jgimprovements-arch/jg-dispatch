/**
 * JG Restoration - public job map  (jg-map.js v5)
 *
 * Load this file once, in the <head> of every page or right beside the map. It does nothing on a page without one of these:
 *   <div id="jg-map"><p>Words shown until the map is here.</p></div>      the full map   (or <div data-jg-map>)
 *   <div id="jg-home"><p>Words shown until the map is here.</p></div>     the home page widget (or <div data-jg-home>)
 *   <div id="jg-reviews"></div>                                           only the customer reviews (or <div data-jg-reviews>)
 *
 * One town or one service, for a city page:
 *   <div data-jg-map data-town="Neenah" data-service="water"></div>
 *
 * The home page widget: the map, the town picker and customer reviews. A press leads to the jobs page:
 *   <div data-jg-home data-jobs-page="https://www.jg-restoration.com/recent-projects"></div>
 * If the full map is on the same page, the widget leads there instead.
 *
 * Wrap a block in <div class="jg-block"> (or <div data-jg-block>) and its headings and town links get the website's look too.
 * Fonts come from the page itself (Poppins and Roboto on jg-restoration.com). Nothing extra is loaded.
 *
 * The words inside the div stay on the page until the map has loaded, and if it cannot load.
 * Old links with ?jobId= or ?rwlLocation= in them open the same job or town here.
 *
 * It reads two public tables (showcase_places, showcase_stories). Neither holds a
 * customer name, an address, a claim number or an exact location.
 */
(function () {
  'use strict';
  if (window.JGMap) return;

  var SB = 'https://nuykvchgecpiuikoerze.supabase.co/rest/v1/';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im51eWt2Y2hnZWNwaXVpa29lcnplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYyNjM3ODYsImV4cCI6MjA5MTgzOTc4Nn0.39hZ8DdjT_0iFJXPeAL2FXUSLw8FZBirDVzxZTO1W9s';
  var GEO = {"W":1000,"H":1069,"lon0":-92.95,"k":161.2903225806451,"top":53.59881103382259,"outer":"M789 320.6L798.8 317.2L804 325.8L817.9 326.6L823.2 334.1L828.9 336.7L833.6 345.4L826.6 348L834.7 362.9L830.1 376.5L831.8 385.8L828.4 393.7L820.8 400.4L822.6 407.9L818.5 412.7L822.6 421.9L822.6 421.9L838.2 420L847.5 410.7L853.8 415.6L855 422.3L848.6 431.8L839.9 455L841.1 460.7L848.6 466.2L853.3 475.4L864.3 478.2L858.5 489.6L857.9 505.3L836.5 507.8L824.3 515.6L826 524.8L819.7 536.4L814.5 539.3L808.1 555.5L801.2 563.7L800 573.2L798.8 588.8L791.3 598.5L802.9 606.7L809.8 605.3L813.9 595L828.9 582.6L836.5 580.8L841.1 573.4L843.4 562.7L861.4 536.7L876.4 529.7L882.8 531.1L889.1 524.4L897.8 530.7L894.4 521.7L901.3 502.7L916.9 481.3L921 461.7L927.9 462.7L940.1 456.4L940.7 444.8L950.5 433L963.2 433.6L962.1 450.7L952.8 451.7L951.7 479.6L944.7 487.4L940.1 486.6L937.2 497L929.1 507.2L932 515.6L924.5 523.3L926.8 528.3L916.4 534.8L908.8 546.9L899.6 573.8L889.1 589.8L883.9 601.9L872.4 652.5L872.4 660.2L877 672L875.8 685.8L868.9 693.7L855.6 702.6L853.8 714.5L849.2 721.7L841.7 750.3L842.3 768.6L846.9 778.2L845.7 797.7L833.6 820.3L831.8 828.2L829.5 846.3L817.9 866.7L812.7 893.2L815.6 906.1L814.5 918.1L819.1 934.2L815 945L823.2 956.8L823.2 972.9L826 983.3L835.9 995.9L833.6 1012.7L829.5 1021.6L827.2 1032.9L830.7 1060.1L766.4 1059.2L749 1059.4L684.2 1059.8L673.2 1060L646.6 1059.4L578.3 1058.3L572.5 1058.3L501.9 1057.1L487.4 1056.9L406.9 1056.8L372.2 1056.4L372.2 1049.4L361.8 1028.9L331.1 1019.9L317.8 1014.8L303.9 1003.3L298.1 974.2L291.1 969.5L289.4 951.1L285.9 930.8L285.9 919.4L291.1 914.9L294.6 905L305 893.6L297.5 879.1L281.9 871.3L281.3 854.9L276.7 847.7L279.5 837.7L274.9 827.6L277.2 819.2L271.4 812.1L270.3 798.5L273.2 787.4L274.9 776.8L268.5 760.3L252.3 736.3L246 729.6L243.7 725.7L224.5 720.5L218.8 719.2L200.2 702.8L198.5 697.2L182.9 689.3L175.9 682.7L170.7 674.2L170.1 664.3L165.5 661.4L165.5 651.1L157.4 643.4L139.4 634.5L118.6 627.5L114 623.8L104.1 612.7L102.4 604.2L98.9 601.3L83.3 598.7L65.9 598.4L60.7 589.8L52.6 586.7L53.2 582L35.2 565.1L23.7 557.8L23.1 552.8L30 537.1L29.5 531.5L28.3 522.5L32.3 514.3L28.9 506.2L30 493.5L23.7 486.8L32.9 475.4L29.5 457.6L31.2 452.1L30.6 433.4L32.9 432.4L40.5 423.7L39.9 418L48.6 408.7L49.1 398.9L35.8 382.1L36.4 375.9L28.3 369.6L22.5 371.4L10.3 367.2L10.3 352.2L13.8 334.1L17.3 332.3L26.6 324.4L38.1 295L49.7 285.6L64.2 281L68.8 273.4L76.9 276L82.7 264.9L96.6 266.3L100.1 254.5L105.9 252.5L105.9 233.3L105.9 172.5L105.9 114.9L118.6 118.2L125 109.5L119.8 105.6L129 102.8L130.8 96.9L138.9 94.7L151 104.8L162.6 110.9L182.3 108.7L225.7 93.1L232.1 92.7L259.9 78.5L274.3 73.1L277.8 67.8L287.7 72.3L291.7 65.6L306.2 63.5L318.9 49.3L327 51.8L335.1 44.7L340.9 45.5L354.8 61.9L346.7 77.3L332.8 93.1L338 107.9L328.8 114.9L322.4 130.5L326.4 133.3L347.9 124L354.2 119L357.1 108.1L363.5 114.7L387.2 133.5L394.2 132.3L408.6 137.7L412.1 145.6L419.1 144.4L419.1 144.4L424.9 149.2L440.5 152.4L456.7 186L456.1 191.4L487.4 200L622.3 237.7L638.5 247.3L647.7 252.7L667.4 264.9L679 263.5L688.3 266.5L691.2 271.4L699.3 272.4L701 266.1L716.6 265.7L717.8 270.6L729.9 274.8L736.9 271.8L750.8 281.2L758.9 278.4L779.7 288L786.1 301.5L776.3 311.9L781.5 318.2L789 320.6Z","inner":"M836.5 507.8L837 502.1L807.5 501.5L807.5 495.3L778.6 494.7L779.2 474.9L767.6 474.5L768.2 454.8L748.5 453.8L749 414.2L729.4 413.7L729.9 334.1L789 336.3L789 320.6M600.8 671.5L600.8 572.5L701 573L700.4 593.1L679.6 593.1L679 671.5L655.3 671.7M841.7 750.3L791.9 750.3L791.3 730.7L791.3 672L816.2 672L816.8 652.5L835.9 652.5L872.4 652.5M468.9 472.5L444 472.5L444 492.3L424.9 492.3L405.8 492.9L327 492.9L326.4 433.2L326.4 413.1L366.4 413.5L401.7 413.7L468.9 412.7L468.9 372.8L567.8 372.8L568.4 392.9L568.4 472.7L468.9 472.5L468.3 422.1L468.9 412.7M568.4 472.7L600.8 472.9L600.8 493.3L600.8 572.5L558 571.5L500.7 571.7L424.9 571.7L424.9 492.3M424.9 571.7L424.9 630.6L385.5 631.2L346.7 631L346.7 611.4L327 611.4L327 591.7L327 532.4L327 492.9M540.6 670.9L600.8 671.5L655.3 671.7L655.3 729.9L610.1 729.9L540.6 730.1L540.6 670.9L520.4 670.5L519.8 611L500.7 611L500.7 571.7M520.4 670.5L491.4 670.1L425.4 670.3L424.3 669L424.9 630.6M568.4 392.9L578.3 392.3L629.8 393.5L649.5 393.5L648.9 413.3L688.8 413.3L688.8 453L695.2 453.2L695.2 473.1L720.1 473.3L719.5 532.8L679.6 532.6L679.6 512.9L640.2 513.1L640.2 493.3L640.2 473.1L695.2 473.1M655.3 729.9L655.3 749.6L655.3 808.1L636.2 808.1L616.5 808.5L616.5 805.8L597.4 806L597.4 779.9L610.1 778.6L610.1 768.6L604.9 768.2L604.9 753.8L610.1 753.8L610.1 729.9M273.2 787.4L328.8 787.6L405.8 787.4L425.4 786.2L425.4 806.4L425.4 825.7L445.1 825.5L444.5 912.2L433.5 904.8L419.1 902.1L406.3 904L387.8 901.8L368.1 910.5L368.1 854.9L367.5 826.1L425.4 825.7M578.3 1058.3L577.7 982.7L635 982.1L673.2 983.1L672.6 1002.5L673.2 1060M749 1059.4L749 1034L768.2 1033.8L768.2 1021.2L829.5 1021.6M597.4 806L540.6 806L540.6 730.1M366.4 274L427.2 274.2L468.9 274L468.9 293.8L468.9 372.8M366.4 413.5L366.4 353.5M640.2 493.3L600.8 493.3M327 532.4L209.5 532.8L209.5 472.3L207.2 472.3L207.2 452.5L226.9 452.8L227.4 433.2L326.4 433.2M326.4 133.3L326.4 233.9M227.4 353.7L148.1 353.2L147.6 273.6L145.2 273.6L145.2 233.3L225.7 233.3L276.1 233.1L326.4 233.9L326.4 274.2L366.4 274L366.4 353.5L227.4 353.7L226.9 273.8L225.7 273.6L225.7 233.3L225.7 93.1M368.1 854.9L281.3 854.9M729.9 334.1L689.4 334.1L689.4 274L688.3 266.5M815.6 906.1L788.4 906.1L788.4 867.3L791.9 867.3L791.9 828.4L831.8 828.2M655.3 808.1L733.4 808.7L734 828L733.4 866.5L731.1 866.5L731.1 905.6M712 905.2L731.1 905.6L788.4 906.1L787.3 944.8L787.3 983.1L749 983.3L710.8 983.1L710.8 944.3L712 905.2L635.6 904.8L635.6 885.6L636.2 866.3L636.2 808.1M29.5 531.5L92.6 531.3L131.3 532.4L131.3 571.7L131.3 604.6L102.4 604.2M10.3 352.2L67.7 352.8L68.2 332.7L128.4 333.3L128.4 353.2L127.9 452.1L31.2 452.1M207.2 452.5L127.9 452.1L127.9 472.1L131.3 472.3L131.3 532.4M635.6 885.6L578.3 886.3L578.3 883.5L521 883.7L521 877.8L527.9 868.6L540.1 864.3L540.6 824.9L519.2 821.9L521.5 816.1L512.3 812.7L510.5 806.4L540.6 806M131.3 571.7L209.5 571.9L209.5 591.7L153.3 591.7L149.3 593.1L145.8 611.2L139.4 634.5M791.9 750.3L772.2 750.3L772.2 740.1L733.4 740L733.4 671.3L767.6 671.7L791.3 672M700.4 593.1L758.9 594.3L767.6 593.9L767.6 671.7M733.4 671.3L679 671.5M209.5 591.7L229.2 591.7L229.2 670.7L217.6 678.6L215.9 687.5L223.4 692.7L228.6 704.5L222.2 717.6L224.5 720.5M128.4 353.2L148.1 353.2M227.4 353.7L227.4 433.2M841.1 573.4L899.6 573.8M835.9 652.5L836.5 580.8M487.4 200L487.4 274L468.9 274M427.2 274.2L427.2 233.9L406.9 234.1L406.9 213.9L386.6 213.9L387.2 133.5M368.1 910.5L364.6 910.3L356 921.1L347.3 924.4L339.2 931.4L324.1 934.8L321.8 938.8L304.4 950.1L292.3 948.6L289.4 951.1M105.9 233.3L145.2 233.3M577.7 982.7L577.7 980L501.9 979.9L501.9 902.9L507.1 895.7L519.2 892.8L521 883.7M635.6 904.8L635 982.1M406.3 904L406.9 989.7L406.9 1056.8M787.3 983.1L826 983.3M749 1034L749 983.3M246 729.6L262.8 729.6L259.9 717.6L271.4 709.9L279 714.1L282.4 706.4L290 708.2L290 710.1L318.9 710.3L328.8 710.1L328.8 787.6M327 591.7L287.7 591.5L229.2 591.7M209.5 571.9L209.5 532.8M425.4 670.3L425.4 691.2L405.8 690L331.6 690.6L318.3 697L318.9 710.3M290 708.2L290 670.5L287.7 670.5L287.7 591.5M688.8 413.3L729.4 413.7M800 573.2L761.2 574.4L759.5 572.8L757.7 553.2L758.3 533.4L719.5 532.8M406.9 989.7L501.9 989.5L501.9 1057.1M501.9 989.5L501.9 979.9M647.7 252.7L647.7 274L629.2 274L629.2 294.2L608.4 293.2L609 303.1L588.7 302.1L588.7 292.8L568.4 293.4L468.9 293.8M759.5 572.8L758.9 594.3M655.3 749.6L733.4 750.1L733.4 740M772.2 750.3L772.2 828.2L734 828M772.2 828.2L791.9 828.4M673.2 983.1L710.8 983.1M425.4 806.4L510.5 806.4L504.7 794.9L497.8 774.5L482.2 756.5L478.7 745L483.3 743L479.9 727.1L474.6 724.2L471.7 706L479.3 698.5L480.4 688.7L488 692L491.4 683.1L488 678.2L491.4 670.1M501.9 902.9L491.4 906.9L476.4 905.4L462.5 913L444.5 912.2M629.2 294.2L629.8 393.5M425.4 691.2L425.4 786.2"};
  var SERVICES = [
    ['water', 'Water damage'], ['rebuild', 'Rebuild'], ['roofing', 'Roofing and siding'], ['fire', 'Fire and smoke'],
    ['mold', 'Mold removal'], ['boardup', 'Board-up'], ['cleaning', 'Cleaning and contents'], ['other', 'Other work']
  ];
  var MAP = '[data-jg-map],#jg-map', HOMES = '[data-jg-home],#jg-home', REVS = '[data-jg-reviews],#jg-reviews', BLOCK = '[data-jg-block],.jg-block';
  var NAME = {}; SERVICES.forEach(function (s) { NAME[s[0]] = s[1]; });
  var KINDS = { home: 'Home', business: 'Business', apartments: 'Apartments or condos' };
  var HOME = [-90.15, 43.0, -87.45, 45.35];   // the part of Wisconsin shown first

  function liveSource() {
    function once(path) {
      return fetch(SB + path, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } }).then(function (r) {
        if (!r.ok) throw new Error('map data ' + r.status);
        return r.json();
      });
    }
    // A phone with a weak signal can lose or stall a request. Ask again after 6 seconds, or 1.5 after an error, three times in all.
    function get(path) {
      return new Promise(function (done, fail) {
        var left = 3, open = 0, ok = false;
        function go() {
          if (ok || !left) return;
          left--; open++;
          once(path).then(function (d) { ok = true; done(d); }, function (e) { open--; if (left) setTimeout(go, 1500); else if (!open) fail(e); });
          if (left) setTimeout(go, 6000);
        }
        go();
      });
    }
    return {
      load: function () {
        return Promise.all([
          get('showcase_places?select=id,name,is_area,lat,lon,jobs,by_service&order=jobs.desc'),
          get('showcase_stories?select=id,old_id,service,property,featured,place_id,date_label,body,photos,review_text,review_stars,reply_text,published_at&order=published_at.desc&limit=1000')
        ]).then(function (d) { return { places: d[0], stories: d[1] }; });
      }
    };
  }

  function el(tag, attrs, kids) {
    var svg = /^(svg|g|path|circle|text)$/.test(tag);
    var n = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function plural(n) { return n.toLocaleString('en-US') + (n === 1 ? ' job' : ' jobs'); }
  function mercY(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI; }
  function project(lon, lat) { return [(lon - GEO.lon0) * GEO.k, (GEO.top - mercY(lat)) * GEO.k]; }

  var CSS = ':host{display:block;--navy:#043e6e;--blue:#269bcf;--flame:#ee4926;--ink:#000;--soft:#4d5c68;--line:#d3dae0;--grey:#dadfe3;--pale:#f2f2f2;color:var(--ink);font-family:var(--jg-body,Roboto,Arial,sans-serif);font-size:16px;line-height:1.5;text-align:left}*{box-sizing:border-box;min-width:0}button,select{font:inherit;color:inherit}.wrap{container-type:inline-size;scroll-margin-top:320px}h3,h4,h5{font-family:var(--jg-head,Poppins,Arial,sans-serif);font-weight:700;color:var(--navy);margin:0;text-wrap:balance}.bar{display:flex;flex-wrap:wrap;gap:8px;padding:0 0 16px}.bar button{min-height:44px;padding:0 16px;border:1px solid var(--blue);border-radius:8px;background:#fff;color:var(--navy);font-weight:700;cursor:pointer}.bar button:hover{background:#e9f5fb}.bar button[aria-pressed=true]{background:var(--navy);border-color:var(--navy);color:#fff}.body{display:grid;grid-template-columns:minmax(0,1fr);border:1px solid var(--line);border-radius:8px;overflow:hidden;background:#fff}.map{position:relative;height:420px;background:var(--grey);overflow:hidden}svg{display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab}svg.drag{cursor:grabbing}.land{fill:#fff}.county{fill:none;stroke:#d5dce2;stroke-width:1;vector-effect:non-scaling-stroke}.dot{cursor:pointer;outline:none}.dot circle{fill:var(--blue);stroke:#fff;stroke-width:1.5}.dot:hover circle{fill:var(--navy)}.dot.area circle{fill-opacity:.35}.dot.on circle{fill:var(--flame);stroke-width:3}.dot:focus-visible circle{stroke:var(--navy);stroke-width:4}svg text{fill:var(--navy);font-size:13px;font-weight:700;paint-order:stroke;stroke:#fff;stroke-width:3.5px;stroke-linejoin:round;pointer-events:none}svg text.area{font-weight:400}svg text.n{stroke:none;text-anchor:middle;fill:#00243f}.zoom{position:absolute;right:12px;bottom:12px;display:grid;gap:6px}.zoom button{width:44px;height:44px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--navy);font-size:22px;font-weight:700;line-height:1;cursor:pointer}.zoom button.all{font-size:13px}.side{background:#fff;padding:20px;display:flex;flex-direction:column;gap:16px}.side label{font-size:14px;font-weight:700;display:grid;gap:4px}select{width:100%;min-height:44px;font-size:16px;padding:0 12px;border:1px solid #98a5b0;border-radius:5px;background:#fff}h3{font-size:24px;line-height:1.25}.sub{margin:4px 0 0;color:var(--soft)}.bars{display:grid;gap:8px;margin:0;padding:0;list-style:none}.bars li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;font-size:15px}.bars i{grid-column:1/-1;display:block;height:6px;border-radius:3px;background:var(--grey)}.bars b{display:block;height:6px;border-radius:3px;background:var(--blue)}.call{display:flex;align-items:center;justify-content:center;min-height:44px;border:1px solid #fff;background:var(--blue);color:#fff;font-weight:700;text-decoration:none;border-radius:8px;padding:8px 16px;text-align:center;cursor:pointer}.call:hover{background:var(--navy)}.stories{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;padding:40px 0 0;scroll-margin-top:320px}.stories h4{font-size:27px;line-height:1.3}.grid{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}.card{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:#fff}.photos{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;background:var(--grey)}.photos img{flex:0 0 100%;width:100%;aspect-ratio:4/3;object-fit:cover;scroll-snap-align:start;display:block}.txt{padding:16px 18px 18px;display:grid;gap:8px}.txt h5{font-size:18px;line-height:1.3}.txt p{margin:0}blockquote{margin:4px 0 0;padding:12px 14px;background:var(--pale);border-radius:8px;font-size:15px}.tags{display:flex;flex-wrap:wrap;gap:4px 14px;color:var(--soft);font-size:14px}.tags b{color:#b93110}.reply{display:block;margin-top:8px;padding-top:8px;border-top:1px solid #d0d5d9;font-size:14px;color:var(--soft)}.card.hit{outline:3px solid var(--flame);outline-offset:3px}.pair{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px}.pair select{width:220px}.more{justify-self:center;min-height:44px;padding:0 24px;border:1px solid var(--blue);border-radius:8px;background:#fff;color:var(--navy);font-weight:700;cursor:pointer}.more:hover{background:#e9f5fb}.stars{color:#f5a800;letter-spacing:2px;display:block;font-size:18px;line-height:1.2}.none{color:var(--soft);margin:0}.home .map{height:340px}.home .side{gap:14px}.pickd{display:grid;gap:10px}.pickd img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px;display:block;background:var(--grey)}.pickd p{margin:0}.clamp{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.revs{position:relative;margin-top:20px}.strip{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.strip::-webkit-scrollbar{display:none}.rev{flex:0 0 86%;scroll-snap-align:start;display:flex;flex-direction:column;gap:10px;align-items:center;text-align:center;background:#fff;border:1px solid var(--line);border-radius:8px;padding:20px 18px;color:var(--ink);cursor:pointer}.rev .clamp{-webkit-line-clamp:5;font-size:15px;line-height:1.45}.rev .go{color:var(--navy);font-weight:700;text-decoration:underline;font-size:14px}.rev:hover{border-color:var(--blue)}.rev .who{margin-top:auto;font-size:14px;color:var(--soft)}.step{display:flex;gap:8px;align-items:center;justify-content:center;margin-top:12px}.step button{width:44px;height:44px;border:1px solid #fff;border-radius:8px;background:var(--blue);color:#fff;font-size:22px;font-weight:700;line-height:1;cursor:pointer}.step button:hover{background:var(--navy)}.step a{color:var(--navy);font-weight:700;padding:10px 8px}dialog{width:min(560px,calc(100vw - 32px));max-height:min(80vh,720px);overflow:auto;border:0;border-radius:8px;padding:24px;color:var(--ink)}dialog::backdrop{background:rgba(0,20,38,.6)}dialog .in{display:grid;gap:12px}dialog p{margin:0}dialog .call{justify-self:start;min-width:120px}button:focus-visible,select:focus-visible,a:focus-visible,.strip:focus-visible,.photos:focus-visible{outline:3px solid #0b6fa4;outline-offset:2px}@container(min-width:620px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.rev{flex-basis:calc((100% - 16px)/2)}}@container(min-width:820px){.body{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)}.map{height:600px}.side{padding:24px;height:600px;overflow-y:auto}.grid{grid-template-columns:repeat(3,minmax(0,1fr))}.home .map,.home .side{height:560px}.side{border-left:1px solid var(--line)}.home .side{order:-1;border-left:0;border-right:1px solid var(--line)}.home .body{grid-template-columns:360px minmax(0,1fr)}.rev{flex-basis:calc((100% - 48px)/4)}}@media(prefers-reduced-motion:no-preference){.strip{scroll-behavior:smooth}}';


  // The page's own fonts, read off the page, so the map follows the website if its fonts ever change.
  function fonts(host) {
    // The font that carries the most words, so one odd heading or button doesn't decide it.
    function most(sel, name) {
      var sum = {}, top = '';
      Array.prototype.forEach.call(document.querySelectorAll(sel), function (n) {
        if (!n.offsetWidth || n.closest([BLOCK, MAP, HOMES, REVS].join())) return;
        var f = getComputedStyle(n).fontFamily; if (!f || /^(times|"times|serif)/i.test(f)) return;
        sum[f] = (sum[f] || 0) + n.textContent.length; if (!top || sum[f] > sum[top]) top = f;
      });
      if (top) host.style.setProperty(name, top);
    }
    most('h1,h2', '--jg-head'); most('p', '--jg-body');
  }
  // Headings and links that sit beside the map in the pasted block.
  function dress() {
    if (document.getElementById('jg-block-css') || !document.querySelector(BLOCK)) return;
    var st = el('style', { id: 'jg-block-css', text: ':is([data-jg-block],.jg-block){max-width:1200px;margin:0 auto;font:16px/1.5 var(--jg-body,Roboto,Arial,sans-serif);color:#000;text-align:left}' +
      ':is([data-jg-block],.jg-block) h2,:is([data-jg-block],.jg-block) h3{font-family:var(--jg-head,Poppins,Arial,sans-serif);font-weight:700;color:#043e6e;line-height:1.3;letter-spacing:normal;text-wrap:balance}' +
      ':is([data-jg-block],.jg-block) h2{font-size:27px;margin:0 0 8px;text-align:center}:is([data-jg-block],.jg-block) h2+p{max-width:920px;margin:0 auto 24px;text-align:center}:is([data-jg-block],.jg-block) h3{font-size:22px;margin:40px 0 12px}' +
      ':is([data-jg-block],.jg-block) h4{color:#043e6e}:is([data-jg-block],.jg-block) a{color:#043e6e}' +
      ':is([data-jg-block],.jg-block) .jg-towns{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:0 16px}:is([data-jg-block],.jg-block) .jg-towns a{display:block;padding:9px 0;text-decoration:underline}' +
      ':is([data-jg-block],.jg-block) .jg-all-jobs summary{cursor:pointer;padding:14px 16px;background:#f2f2f2;margin:0 0 8px;color:#043e6e;font-weight:700}:is([data-jg-block],.jg-block) .jg-all-jobs summary h3{display:inline;margin:0}:is([data-jg-block],.jg-block) .jg-all-jobs article{padding:4px 16px 14px;max-width:80ch}' });
    document.head.appendChild(st);
    Array.prototype.forEach.call(document.querySelectorAll(BLOCK), fonts);
  }
  function stars(n) { return n ? el('span', { 'class': 'stars', role: 'img', 'aria-label': n + ' out of 5 stars', text: '\u2605\u2605\u2605\u2605\u2605'.slice(0, n) }) : null; }

  function card(s, placeName) {
    var photos = (s.photos || []).filter(function (p) { return p && p.url; });
    return el('article', { 'class': 'card', 'data-id': s.id }, [
      photos.length ? el('div', { 'class': 'photos', tabindex: photos.length > 1 ? 0 : null, role: 'group', 'aria-label': plural(photos.length).replace('job', 'photo') }, photos.map(function (p, i) {
        return el('img', { src: p.url, loading: 'lazy', alt: p.alt || (NAME[s.service] + ' in ' + placeName + ', photo ' + (i + 1)) });
      })) : null,
      el('div', { 'class': 'txt' }, [
        el('h5', { text: NAME[s.service] + ' in ' + placeName }),
        el('span', { 'class': 'tags' }, [s.featured ? el('b', { text: 'Featured job' }) : null, s.date_label ? el('span', { text: s.date_label }) : null, KINDS[s.property] ? el('span', { text: KINDS[s.property] }) : null]),
        s.body ? el('p', { text: s.body }) : null,
        s.review_text ? el('blockquote', {}, [
          stars(s.review_stars),
          el('span', { text: '\u201c' + s.review_text + '\u201d' }),
          s.reply_text ? el('span', { 'class': 'reply', text: 'Our reply: ' + s.reply_text }) : null
        ]) : null
      ])
    ]);
  }

  // Customer reviews side by side. A press opens the whole review and our reply.
  function strip(d, root, allReviews) {
    var names = {}; d.places.forEach(function (p) { names[p.id] = p.name + ', WI'; });
    var list = d.stories.filter(function (s) { return s.review_stars && s.review_text && s.review_text.length > 40; }).slice(0, 20);
    if (!list.length) return null;
    var box = el('dialog', { 'aria-label': 'Customer review' });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    var where = function (s) { return NAME[s.service] + ' in ' + (names[s.place_id] || 'Wisconsin'); };
    var row = el('div', { 'class': 'strip', tabindex: 0, role: 'group', 'aria-label': 'Customer reviews' }, list.map(function (s) {
      return el('button', { type: 'button', 'class': 'rev', onclick: function () {
        box.textContent = '';
        box.appendChild(el('div', { 'class': 'in' }, [stars(s.review_stars), el('h5', { text: where(s) }), el('p', { text: '\u201c' + s.review_text + '\u201d' }),
          s.reply_text ? el('blockquote', { text: 'Our reply: ' + s.reply_text }) : null,
          el('button', { type: 'button', 'class': 'call', text: 'Close', onclick: function () { box.close(); } })]));
        box.showModal();
      } }, [stars(s.review_stars), el('span', { 'class': 'clamp', text: '\u201c' + s.review_text + '\u201d' }), s.review_text.length > 170 || s.reply_text ? el('span', { 'class': 'go', text: 'Read it all' }) : null, el('span', { 'class': 'who', text: where(s) })]);
    }));
    function move(way) { var c = row.firstChild; row.scrollBy({ left: way * Math.max(c.offsetWidth + 16, row.clientWidth - 40) }); }
    return el('div', { 'class': 'revs' }, [row, el('div', { 'class': 'step' }, [
      el('button', { type: 'button', 'aria-label': 'Earlier reviews', text: '\u2039', onclick: function () { move(-1); } }),
      allReviews ? el('a', { href: allReviews, text: 'All our reviews' }) : null,
      el('button', { type: 'button', 'aria-label': 'More reviews', text: '\u203a', onclick: function () { move(1); } })
    ]), box]);
  }
  function reviews(host, opts) {
    opts = opts || {};
    return (opts.source || liveSource()).load().then(function (d) {
      var root = host.shadowRoot || host.attachShadow({ mode: 'open' }), row = strip(d, root, host.getAttribute('data-reviews-page')); if (!row) return;
      root.textContent = ''; fonts(host);
      root.appendChild(el('style', { text: CSS })); root.appendChild(el('div', { 'class': 'wrap' }, [row]));
    });
  }

  function mount(host, opts) {
    opts = opts || {};
    var root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    root.textContent = '';
    var onlyTown = opts.town || host.getAttribute('data-town') || '';
    var onlyService = opts.service || host.getAttribute('data-service') || '';
    var home = !!(opts.home || host.matches(HOMES));
    var jobsPage = opts.jobsPage || host.getAttribute('data-jobs-page') || 'https://www.jg-restoration.com/recent-projects';
    var reviewsPage = host.getAttribute('data-reviews-page') || 'https://www.jg-restoration.com/reviews';
    fonts(host);
    var phone = opts.phone || host.getAttribute('data-phone') || '(920) 428-4200';
    var source = opts.source || liveSource();
    var data = null, service = onlyService, kind = '', picked = null, view = null, userMoved = false, step = onlyTown ? 60 : 12, max = step, hit = null, text = null;
    var asked = opts.link === undefined ? location.search : opts.link;

    var bar = el('div', { 'class': 'bar', role: 'group', 'aria-label': 'Filter by service' });
    var land = el('g', {}, [el('path', { 'class': 'land', d: GEO.outer }), el('path', { 'class': 'county', d: GEO.inner })]);
    var dots = el('g', {});
    var svg = el('svg', { role: 'group', 'aria-label': 'Map of Wisconsin with a dot for each town we have worked in' }, [land, dots]);
    var map = el('div', { 'class': 'map' }, [svg, el('div', { 'class': 'zoom' }, [
      el('button', { type: 'button', 'aria-label': 'Zoom in', text: '+', onclick: function () { zoom(1.6); } }),
      el('button', { type: 'button', 'aria-label': 'Zoom out', text: '\u2212', onclick: function () { zoom(1 / 1.6); } }),
      el('button', { type: 'button', 'class': 'all', 'aria-label': 'Show the whole area', text: 'All', onclick: function () { userMoved = false; pick(null); } })
    ])]);
    var side = el('div', { 'class': 'side', 'aria-live': 'polite' });
    var stories = el('div', { 'class': 'stories' });
    root.appendChild(el('style', { text: CSS }));
    var wrap = el('div', { 'class': 'wrap' + (home ? ' home' : '') }, home ? [el('div', { 'class': 'body' }, [map, side])] : [onlyService ? null : bar, el('div', { 'class': 'body' }, [map, side]), stories, el('slot', { name: 'jg-all' })]);
    root.appendChild(wrap);

    // A town's few fires or mold jobs are not counted out loud, but a published story always gets its dot.
    function label(p) { return p.name + (p.is_area ? '' : ', WI'); }
    function count(p) { return service ? Math.max((p.by_service || {})[service] || 0, data.stories.filter(function (s) { return s.place_id === p.id && s.service === service; }).length) : Math.max(p.jobs, data.stories.filter(function (s) { return s.place_id === p.id; }).length); }
    function shown() { return data.places.filter(function (p) { return count(p) > 0 && p.lat !== null && p.lat !== undefined; }); }
    function byId(id) { return data.places.filter(function (p) { return p.id === id; })[0]; }

    function fit(box) {
      var a = project(box[0], box[3]), b = project(box[2], box[1]), w = map.clientWidth || 600, h = map.clientHeight || 420;
      var s = Math.min(w / (b[0] - a[0]), h / (b[1] - a[1]));
      view = { s: s, x: w / 2 - s * (a[0] + b[0]) / 2, y: h / 2 - s * (a[1] + b[1]) / 2 };
    }
    function zoom(f, cx, cy) {
      var w = map.clientWidth, h = map.clientHeight; cx = cx === undefined ? w / 2 : cx; cy = cy === undefined ? h / 2 : cy;
      var s = Math.max(w / GEO.W * 0.6, Math.min(22, view.s * f)); f = s / view.s;
      view = { s: s, x: cx - (cx - view.x) * f, y: cy - (cy - view.y) * f }; userMoved = true; draw();
    }
    function draw() {
      land.setAttribute('transform', 'translate(' + view.x + ' ' + view.y + ') scale(' + view.s + ')');
      var boxes = [], list = shown().slice().sort(function (a, b) { return (a.is_area ? 1 : 0) - (b.is_area ? 1 : 0) || count(b) - count(a); });
      var focused = root.activeElement && root.activeElement.getAttribute('data-id');
      var made = list.map(function (p) {
        var q = project(p.lon, p.lat), x = q[0] * view.s + view.x, y = q[1] * view.s + view.y, n = count(p);
        var r = Math.min(34, 3.2 + Math.sqrt(n) * 1.45) * (map.clientWidth < 560 ? .78 : 1), on = picked === p.id;
        return { p: p, x: x, y: y, n: n, r: r, on: on };
      });
      // Name as many towns as fit, biggest first. A name never covers another name.
      made.slice().sort(function (a, b) { return b.on - a.on; }).forEach(function (m) {
        var w = m.p.name.length * 7.4 + 6;
        var tries = [[m.x + m.r + 4, m.y + 4, 'start'], [m.x - m.r - 4, m.y + 4, 'end'], [m.x, m.y - m.r - 5, 'middle'], [m.x, m.y + m.r + 15, 'middle']];
        for (var i = 0; i < tries.length; i++) {
          var t = tries[i], left = t[2] === 'start' ? t[0] : t[2] === 'end' ? t[0] - w : t[0] - w / 2, b = [left, t[1] - 12, left + w, t[1] + 4];
          var hit = left < 2 || left + w > map.clientWidth - 2 || boxes.some(function (c) { return b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]; }) ||
            made.some(function (c) { return c !== m && c.n >= m.n / 3 && !c.p.is_area && b[0] < c.x + c.r * .8 && b[2] > c.x - c.r * .8 && b[1] < c.y + c.r * .8 && b[3] > c.y - c.r * .8; });
          if (!hit) { boxes.push(b); m.t = t; break; }
        }
      });
      dots.textContent = '';
      made.sort(function (a, b) { return a.on - b.on || b.r - a.r; }).forEach(function (m) {
        dots.appendChild(el('g', {
          'class': 'dot' + (m.p.is_area ? ' area' : '') + (m.on ? ' on' : ''), tabindex: 0, role: 'button', 'data-id': m.p.id,
          'aria-label': label(m.p) + ', ' + plural(m.n), 'aria-pressed': m.on ? 'true' : 'false',
          onclick: function () { if (!moved) pick(m.p.id); },
          onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(m.p.id); } }
        }, [
          el('circle', { cx: m.x, cy: m.y, r: m.r })
        ]));
      });
      // Names and numbers go on last, so a small dot never hides them.
      var said = [];
      made.slice().sort(function (a, b) { return b.on - a.on || b.n - a.n; }).forEach(function (m) {
        if (m.r > 12.5 && !said.some(function (c) { return Math.abs(c.x - m.x) < 27 && Math.abs(c.y - m.y) < 14; }) && said.push(m)) dots.appendChild(el('text', { 'class': 'n', x: m.x, y: m.y + 4.5, text: m.n }));
        if (m.t) dots.appendChild(el('text', { 'class': m.p.is_area ? 'area' : '', x: m.t[0], y: m.t[1], 'text-anchor': m.t[2], text: m.p.name }));
      });
      if (focused) { var f = dots.querySelector('[data-id="' + CSS_escape(focused) + '"]'); if (f) f.focus({ preventScroll: true }); }
    }
    function CSS_escape(s) { return String(s).replace(/["\\]/g, '\\$&'); }

    function pick(id) {
      picked = id; max = step;
      var p = id && byId(id);
      if (p && p.lat !== null) { var d = p.is_area ? .55 : .3; fit([p.lon - d, p.lat - d * .8, p.lon + d, p.lat + d * .8]); } else fit(HOME);
      draw(); panel(); list();
    }
    // On the home page a press shows one job from that town and the way to the rest.
    function toJobs(id) {
      var full = document.querySelector(MAP);
      if (full) return { href: '#' + (full.id || 'jg-map'), onclick: function (e) { if (full.jgPick) { e.preventDefault(); full.jgPick(id); } } };
      var p = id && byId(id);
      return { href: jobsPage + (p ? (jobsPage.indexOf('?') < 0 ? '?' : '&') + 'town=' + encodeURIComponent(p.name) : '') };
    }
    function homePanel() {
      var p = picked && byId(picked), total = data.all ? data.all.jobs : 0;
      side.textContent = '';
      side.appendChild(el('label', { text: 'Find your town' }, [towns()]));
      if (!p) {
        side.appendChild(el('div', {}, [el('h3', { text: total.toLocaleString('en-US') + ' jobs across Wisconsin' }), el('p', { 'class': 'sub', text: 'Since 2022, by JG Restoration.' })]));
        side.appendChild(el('ul', { 'class': 'bars' }, SERVICES.slice(0, 5).map(function (s) {
          var n = (data.all && data.all.by_service[s[0]]) || 0, b = el('b', {}); b.style.width = Math.max(2, n / (data.all ? data.all.by_service.water || 1 : 1) * 100) + '%';
          return n ? el('li', {}, [el('span', { text: s[1] }), el('span', { text: n.toLocaleString('en-US') }), el('i', {}, [b])]) : null;
        })));
        side.appendChild(el('a', Object.assign({ 'class': 'call', text: 'See all our jobs' }, toJobs(null))));
        return;
      }
      var here = data.stories.filter(function (s) { return s.place_id === p.id; }), photo = function (s) { return (s.photos || []).filter(function (x) { return x && x.url; })[0]; };
      var s = here.filter(function (x) { return x.featured && photo(x); })[0] || here.filter(photo)[0] || here[0], pic = s && photo(s), n = count(p);
      side.appendChild(el('h3', { text: n.toLocaleString('en-US') + (n === 1 ? ' job in ' : ' jobs in ') + label(p) }));
      if (s) side.appendChild(el('div', { 'class': 'pickd' }, [pic ? el('img', { src: pic.url, alt: pic.alt || NAME[s.service] + ' in ' + label(p) }) : null,
        el('span', { 'class': 'tags' }, [el('b', { text: NAME[s.service] }), s.date_label ? el('span', { text: s.date_label }) : null]), s.body ? el('p', { 'class': 'clamp', text: s.body }) : null]));
      else side.appendChild(el('p', { 'class': 'none', text: 'Call us for work we have done near you.' }));
      side.appendChild(here.length ? el('a', Object.assign({ 'class': 'call', text: here.length === 1 ? 'Read this job' : 'Read ' + here.length + ' job stories' }, toJobs(p.id))) : el('a', { 'class': 'call', href: 'tel:+1' + phone.replace(/\D/g, ''), text: 'Call ' + phone }));
    }
    function towns() {
      var s = el('select', { onchange: function () { pick(this.value || null); var n = side.querySelector('select'); if (n) n.focus({ preventScroll: true }); } }, [el('option', { value: '', text: 'All towns' })]
        .concat(data.places.filter(function (q) { return count(q) > 0; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (q) { return el('option', { value: q.id, text: label(q) + ' (' + count(q).toLocaleString('en-US') + ')' }); })));
      s.value = picked || ''; return s;
    }
    function panel() {
      if (home) return homePanel();
      var p = picked && byId(picked), total = 0, sums = {};
      (p ? [p] : data.all ? [data.all] : data.places).forEach(function (q) { total += q === data.all ? (service ? q.by_service[service] || 0 : q.jobs) : count(q); Object.keys(q.by_service || {}).forEach(function (k) { sums[k] = (sums[k] || 0) + q.by_service[k]; }); });
      var max = Math.max.apply(null, Object.keys(sums).map(function (k) { return sums[k]; }).concat([1]));
      var what = service ? NAME[service].toLowerCase() + ' ' : '';
      side.textContent = '';
      if (!onlyTown) side.appendChild(el('label', { text: 'Find your town' }, [towns()]));
      side.appendChild(el('div', {}, [
        el('h3', { text: p ? total.toLocaleString('en-US') + ' ' + what + (total === 1 ? 'job' : 'jobs') + ' in ' + label(p) : total.toLocaleString('en-US') + ' ' + what + 'jobs across Wisconsin' }),
        el('p', { 'class': 'sub', text: 'Since 2022, by JG Restoration.' })
      ]));
      if (!service) side.appendChild(el('ul', { 'class': 'bars' }, SERVICES.filter(function (s) { return sums[s[0]]; }).map(function (s) {
        var bar = el('b', {}); bar.style.width = Math.max(2, sums[s[0]] / max * 100) + '%';
        return el('li', {}, [el('span', { text: s[1] }), el('span', { text: sums[s[0]].toLocaleString('en-US') }), el('i', {}, [bar])]);
      })));
      side.appendChild(el('a', { 'class': 'call', href: 'tel:+1' + phone.replace(/\D/g, ''), text: 'Call ' + phone + ', day or night' }));
    }
    function list() {
      if (home) return;
      var p = picked && byId(picked);
      var year = function (s) { return Number(String(s.date_label || '').slice(-4)) || 0; };
      var here = data.stories.filter(function (s) { return (!service || s.service === service) && (!picked || s.place_id === picked); });
      var items = here.filter(function (s) { return !kind || s.property === kind; });
      items = items.map(function (s, i) { return [s, i]; }).sort(function (a, b) {
        return (b[0].id === hit) - (a[0].id === hit) || (b[0].featured ? 1 : 0) - (a[0].featured ? 1 : 0) || year(b[0]) - year(a[0]) || a[1] - b[1];
      }).map(function (x) { return x[0]; });
      stories.textContent = '';
      var kinds = Object.keys(KINDS).filter(function (k) { return here.some(function (s) { return s.property === k; }); });
      stories.appendChild(el('div', { 'class': 'pair' }, [
        el('h4', { text: items.length.toLocaleString('en-US') + (items.length === 1 ? ' job story' : ' job stories') + (p ? ' in ' + label(p) : '') }),
        kinds.length > 1 || kind ? el('label', { 'class': 'kind' }, [(function () {
          var s = el('select', { 'aria-label': 'Type of property', onchange: function () { kind = this.value; max = step; list(); var n = stories.querySelector('select'); if (n) n.focus({ preventScroll: true }); } },
            [el('option', { value: '', text: 'All properties' })].concat(Object.keys(KINDS).map(function (k) { return el('option', { value: k, text: KINDS[k] }); })));
          s.value = kind; return s;
        })()]) : null
      ]));
      stories.appendChild(items.length ? el('div', { 'class': 'grid' }, items.slice(0, max).map(function (s) {
        var q = byId(s.place_id), c = card(s, q ? label(q) : 'Wisconsin'); if (s.id === hit) c.classList.add('hit'); return c;
      })) : el('p', { 'class': 'none', text: 'No job stories here yet.' }));
      if (items.length > max) stories.appendChild(el('button', { type: 'button', 'class': 'more', text: 'Show more jobs', onclick: function () {
        var was = max; max += 24; list(); var c = stories.querySelectorAll('.card')[was]; if (c) { c.setAttribute('tabindex', -1); c.focus({ preventScroll: true }); }
      } }));
    }
    function filters() {
      bar.textContent = '';
      [['', 'All jobs']].concat(SERVICES.filter(function (s) { return s[0] !== 'other'; })).forEach(function (s) {
        bar.appendChild(el('button', { type: 'button', 'aria-pressed': service === s[0] ? 'true' : 'false', text: s[1], onclick: function () {
          service = s[0]; if (picked && !count(byId(picked))) { picked = null; fit(HOME); }
          Array.prototype.forEach.call(bar.children, function (b) { b.setAttribute('aria-pressed', b === this ? 'true' : 'false'); }, this);
          max = step; draw(); panel(); list();
        } }));
      });
    }

    var start = null, moved = false;
    svg.addEventListener('pointerdown', function (e) { if (!view) return; start = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; moved = false; });
    svg.addEventListener('pointermove', function (e) {
      if (!start) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 6) return;
      if (!moved) { moved = true; svg.classList.add('drag'); try { svg.setPointerCapture(e.pointerId); } catch (x) {} }
      view.x = start.vx + dx; view.y = start.vy + dy; userMoved = true; draw();
    });
    ['pointerup', 'pointercancel'].forEach(function (t) { svg.addEventListener(t, function () { start = null; svg.classList.remove('drag'); setTimeout(function () { moved = false; }, 0); }); });
    svg.addEventListener('dblclick', function (e) { var r = svg.getBoundingClientRect(); zoom(1.8, e.clientX - r.left, e.clientY - r.top); });
    var size = '';
    var watch = new ResizeObserver(function () {
      var now = map.clientWidth + 'x' + map.clientHeight;
      if (!data || !map.clientWidth || now === size) return;
      size = now; if (!userMoved) { var p = picked && byId(picked), d = p && p.is_area ? .55 : .3; fit(p && p.lat !== null ? [p.lon - d, p.lat - d * .8, p.lon + d, p.lat + d * .8] : HOME); } draw();
    });
    watch.observe(map);

    function take(d) {
      var all = d.places.filter(function (p) { return p.id === 'wisconsin'; })[0];
      data = { places: d.places.filter(function (p) { return p !== all; }), stories: d.stories, all: all };
    }
    // Every job in words, by town. It sits in the page itself, not in the map's own corner,
    // so search engines read it as part of the page and visitors can browse without the map.
    function words() {
      if (home || onlyTown || onlyService) return;
      if (!text) { text = el('div', { slot: 'jg-all', 'class': 'jg-all-jobs' }); text.style.marginTop = '32px'; host.appendChild(text); }
      text.textContent = '';
      var h3 = el('h3', { text: 'All job stories by town' }), all = el('details', {}, [el('summary', {}, [h3])]); h3.style.cssText = 'display:inline;margin:0'; text.appendChild(all);
      data.places.slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; }).forEach(function (p) {
        var here = data.stories.filter(function (s) { return s.place_id === p.id; }); if (!here.length) return;
        var d = el('details', {}, [el('summary', { text: label(p) + ' (' + here.length + ')' })]);
        here.forEach(function (s) {
          var h = el('h4', { text: NAME[s.service] + ' in ' + label(p) }), box = el('article', {}, [h, el('p', { text: [s.date_label ? s.date_label + '.' : '', s.body].join(' ').trim() }), s.review_text ? el('p', { text: 'Customer review: \u201c' + s.review_text + '\u201d' }) : null]);
          h.style.cssText = 'font-size:1.05em;margin:0 0 4px'; box.querySelectorAll('p').forEach(function (x) { x.style.margin = '0 0 6px'; }); d.appendChild(box);
        });
        all.appendChild(d);
      });
    }
    function load() {
      return source.load().then(function (d) {
        take(d);
        if (onlyTown && !picked) data.places.forEach(function (p) { if (p.name.toLowerCase() === onlyTown.toLowerCase()) picked = p.id; });
        if (picked && !byId(picked)) picked = null;
        // Links that people saved from the old map.
        try {
          var q = new URLSearchParams(asked), job = q.get('jobId'), town = (q.get('town') || q.get('rwlLocation') || '').split(',')[0].trim().toLowerCase();
          var s = job && d.stories.filter(function (x) { return x.old_id === job; })[0];
          if (home) { s = null; town = ''; }
          if (s) { hit = s.id; picked = s.place_id; }
          else if (town) d.places.forEach(function (p) { if (p.name.toLowerCase() === town) picked = p.id; });
        } catch (e) {}
        filters(); pick(picked); words();
        if (hit) stories.scrollIntoView({ block: 'start' });
        if (home) { var row = strip(d, root, reviewsPage); if (row) wrap.appendChild(row); }
        else host.jgPick = function (id) { service = onlyService; kind = ''; filters(); pick(id || null); (id ? stories : wrap).scrollIntoView({ block: 'start', behavior: 'smooth' }); };
      }).catch(function (e) {
        console.warn('[jg-map]', e && e.message);
        side.textContent = ''; side.appendChild(el('p', { 'class': 'none', text: 'The job map could not load. Call us at ' + phone + '.' }));
      });
    }
    load();
    return { reload: function () { return source.load().then(function (d) { take(d); if (picked && !byId(picked)) picked = null; draw(); panel(); list(); words(); }); } };
  }

  window.JGMap = { mount: mount, reviews: reviews, card: card, css: CSS, names: NAME, services: SERVICES };
  // The page keeps its own words until the jobs are here, and keeps them if they never come.
  // The home page widget waits until a visitor comes near it, so it never slows the top of the page.
  var seen = [], got = null, eye = null;
  function auto() {
    var q = function (x) { return Array.prototype.filter.call(document.querySelectorAll(x), function (n) { return seen.indexOf(n) < 0 && seen.push(n); }); };
    var maps = q(MAP), near = q([HOMES, REVS].join());
    if (!maps.length && !near.length) return;
    dress();
    function go(n) {
      got = got || liveSource().load();
      got.then(function (d) {
        var ready = { load: function () { return Promise.resolve(d); } };
        if (!n.shadowRoot) (n.matches(REVS) ? reviews : mount)(n, { source: ready });
      }).catch(function (e) { console.warn('[jg-map]', e && e.message); });
    }
    maps.forEach(go);
    if (!near.length) return;
    if (!window.IntersectionObserver) return near.forEach(go);
    eye = eye || new IntersectionObserver(function (saw) { saw.forEach(function (x) { if (x.isIntersecting) { eye.unobserve(x.target); go(x.target); } }); }, { rootMargin: '900px' });
    near.forEach(function (n) { eye.observe(n); });
  }
  // Some site builders add a block after the page has loaded, so look again then.
  function again() { auto(); setTimeout(auto, 3000); }
  if (document.readyState === 'complete') setTimeout(again, 0); else window.addEventListener('load', again);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
