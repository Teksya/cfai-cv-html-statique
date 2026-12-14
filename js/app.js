// Progressive enhancement only. Without this script the CV is a normal page
// with all its content. With it, a network rack is drawn next to the CV and
// gets cabled as you scroll: one section, one set of cables, one camera move.
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // the room behind the CV: wide screens, and tablets held sideways
  var wide = window.matchMedia('(min-width: 1100px), (min-width: 900px) and (orientation: landscape) and (min-height: 560px)');
  var header = document.querySelector('.site-header');
  var bar = document.querySelector('.scroll-progress span');
  var sections = Array.prototype.slice.call(document.querySelectorAll('.story > .block'));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-list a'));
  var scene = document.querySelector('.rack-scene');
  var logText = document.querySelector('.rack-log-text');
  var toggle = document.getElementById('toggle-classic');
  var toggleLong = toggle && toggle.querySelector('.label-long');
  var toggleShort = toggle && toggle.querySelector('.label-short');
  var servers = Array.prototype.slice.call(document.querySelectorAll('.server'));

  function isClassic() { return root.classList.contains('classic'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  // ======================================================================
  // The rack: a 42U, 600 mm cabinet, drawn in SVG, shown in WebGL (rack3d.js).
  // Units: the 19-inch mounting area is 480 wide (x 0..480, rails included);
  // the cabinet frame adds 40 on each side (x -40..520). 1U = 44.
  // ======================================================================
  var W = 480, X0 = -40, VW = 560, U = 44, TOP = 40, NU = 42, BOT = 60, H = TOP + NU * U + BOT;
  var SVGNS = 'http://www.w3.org/2000/svg';
  function uy(u) { return TOP + (u - 1) * U; }

  var ports = {};   // named connection points, filled while drawing the devices
  var leds = {};    // LEDs that light up when their cable is plugged

  // Brushed-metal grain, made once in a small canvas: no image to download.
  function brushedNoise() {
    var c = document.createElement('canvas');
    c.width = 160; c.height = 48;
    var g = c.getContext('2d'), img = g.createImageData(160, 48), d = img.data;
    for (var y = 0; y < 48; y++) {
      var row = Math.random() * 60 - 30;
      for (var x = 0; x < 160; x++) {
        var v = 128 + row + (Math.random() * 46 - 23), i = (y * 160 + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }
  var NOISE = brushedNoise();

  // Neighbour racks reuse the device drawings with plain, always-on LEDs
  // (a few left dark), from a fixed pseudo-random sequence: same picture every visit.
  var liveMode = false, seed = 7;
  function rand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function led(id, x, y, color, cls) {
    if (liveMode) return rand() < .78 ? liveLed(x, y, color, cls) : '<circle cx="' + x + '" cy="' + y + '" r="2" fill="#1e2832"/>';
    leds[id] = { color: color, x: x, y: y, blink: cls === 'act' }; // lit by the renderer once plugged
    return '<circle cx="' + x + '" cy="' + y + '" r="2" fill="#1e2832"/>';
  }
  function liveLed(x, y, color) { // always on; the halo is a translucent stroke (a blur filter would cost a redraw)
    return '<circle cx="' + x + '" cy="' + y + '" r="2" fill="' + color + '" stroke="' + color + '" stroke-opacity=".3" stroke-width="3.5"/>';
  }
  function screw(x, y) {
    return '<circle cx="' + x + '" cy="' + y + '" r="3.4" fill="url(#gScrew)" stroke="#0b0f13" stroke-width=".6"/>' +
      '<path d="M' + (x - 1.8) + ' ' + y + 'h3.6M' + x + ' ' + (y - 1.8) + 'v3.6" stroke="#20272f" stroke-width=".9"/>';
  }
  function rj45(name, x, y) {
    if (name) ports[name] = { x: x + 5.5, y: y + 4.5 };
    return '<rect x="' + (x - .8) + '" y="' + (y - .8) + '" width="12.6" height="10.6" rx="1.2" fill="#3b4652"/>' +
      '<rect x="' + x + '" y="' + y + '" width="11" height="9" rx="1" fill="#020406"/>' +
      '<rect x="' + (x + 3.5) + '" y="' + (y + 6.3) + '" width="4" height="2.7" fill="#2a333d"/>' +
      '<path d="M' + (x + 1.5) + ' ' + (y + 1.5) + 'h8" stroke="#c8a24a" stroke-width=".6" stroke-dasharray=".6 .8"/>';
  }
  function sfp(name, x, y) {
    if (name) ports[name] = { x: x + 8, y: y + 4.5 };
    return '<rect x="' + x + '" y="' + y + '" width="16" height="9" rx="1" fill="#05080b" stroke="#8b96a2" stroke-width=".8"/>';
  }
  // A device front: body, brushed grain, bevel, rack ears with captive screws.
  function face(u, n, target, tone) {
    var y = uy(u) + 1, h = n * U - 2;
    var fill = tone === 'light' || tone === 'silver' ? 'url(#gLight)' : tone === 'black' ? 'url(#gBlack)' : 'url(#gFace)';
    var s = '<g class="dev"' + (target ? ' data-target="' + target + '"' : '') + '>' +
      '<rect x="24" y="' + y + '" width="432" height="' + h + '" rx="2.5" fill="' + fill + '"/>' +
      '<rect x="24" y="' + y + '" width="432" height="' + h + '" rx="2.5" fill="url(#pBrush)" opacity=".34" style="mix-blend-mode:soft-light"/>' +
      '<rect x="24" y="' + y + '" width="432" height="' + Math.min(h, 14) + '" rx="2.5" fill="url(#gSheen)"/>' +
      '<rect x="24.5" y="' + (y + .5) + '" width="431" height="' + (h - 1) + '" rx="2.5" fill="none" stroke="rgba(255,255,255,.13)"/>' +
      '<path d="M26 ' + (y + h - .5) + 'H454" stroke="rgba(0,0,0,.7)" stroke-width="1.5"/>' +
      '<rect x="24" y="' + y + '" width="15" height="' + h + '" fill="rgba(0,0,0,.18)"/><rect x="441" y="' + y + '" width="15" height="' + h + '" fill="rgba(0,0,0,.18)"/>' +
      screw(31.5, y + 11) + screw(448.5, y + 11);
    if (n > 1) s += screw(31.5, y + h - 11) + screw(448.5, y + h - 11);
    return s;
  }
  function label(x, y, text, size, color) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + (size || 8) + '" fill="' + (color || '#a3b3c2') + '" letter-spacing=".4">' + text + '</text>';
  }
  function asset(x, y, text) { // white asset tag
    return '<rect x="' + x + '" y="' + (y - 7) + '" width="' + (text.length * 5.2 + 8) + '" height="10" rx="1" fill="#e9edf1"/>' +
      '<text x="' + (x + 4) + '" y="' + (y + .5) + '" font-size="7" fill="#1b2128" font-weight="700">' + text + '</text>';
  }
  function hexVents(x, y, w, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.5" fill="url(#pHex)"/>'; }
  function handle(x, y, h) {
    return '<rect x="' + x + '" y="' + y + '" width="7" height="' + h + '" rx="3" fill="url(#gHandle)" stroke="#0b0f13" stroke-width=".6"/>';
  }

  // ---------- device catalogue ----------
  function cableEntry(u) {
    var y = uy(u) + 1, s = face(u, 1, '', 'black') + '<rect x="70" y="' + (y + 13) + '" width="340" height="16" rx="8" fill="#020305"/>';
    for (var b = 0; b < 84; b++) s += '<path d="M' + (74 + b * 4) + ' ' + (y + 13) + 'v' + (6 + (b % 3)) + 'M' + (74 + b * 4) + ' ' + (y + 29) + 'v-' + (6 + ((b + 1) % 3)) + '" stroke="#262e37" stroke-width="1.4"/>';
    ports.entry = { x: 240, y: y + 21 };
    return s + '</g>';
  }
  function firewall(u) {
    var y = uy(u) + 1;
    return face(u, 1, 'contact') + label(46, y + 17, 'fw-edge-01', 8.5) + asset(46, y + 31, 'FW-01') +
      '<rect x="128" y="' + (y + 10) + '" width="58" height="22" rx="2" fill="#071208" stroke="#0b0f13"/>' +
      label(132, y + 20, 'WAN UP', 6.5, '#3fd27a') + label(132, y + 29, 'VPN 2', 6.5, '#3fd27a') +
      liveLed(200, y + 14, '#3fd27a', 'slow') + liveLed(200, y + 27, '#3fd27a') + led('wan', 210, y + 14, '#ffb547', 'act') +
      rj45('fw1', 292, y + 16) + rj45('fw2', 308, y + 16) + rj45('fw3', 324, y + 16) + rj45('fwWan', 350, y + 16) + sfp('fwSfp', 392, y + 16) +
      label(350, y + 12, 'WAN', 5.5) + label(392, y + 12, 'SFP+', 5.5) + hexVents(418, y + 8, 18, 26) + '</g>';
  }
  function patchPanel(u, named) {
    var y = uy(u) + 1, s = face(u, 1, named ? 'competences' : '', 'light') + label(44, y + 26, named ? 'pp-01' : 'pp-02', 7.5, '#38414b');
    for (var p = 1; p <= 24; p++) {
      var px = 74 + (p - 1) * 15 + Math.floor((p - 1) / 6) * 3;
      s += '<rect x="' + (px - 1) + '" y="' + (y + 6) + '" width="13" height="7" fill="#f4f6f8" stroke="#c4cbd2" stroke-width=".4"/>' +
        '<text x="' + (px + 2.5) + '" y="' + (y + 11.6) + '" font-size="4.6" fill="#38414b">' + p + '</text>' + rj45(named ? 'pp' + p : '', px, y + 18);
    }
    return s + '</g>';
  }
  function brush(u) {
    var y = uy(u) + 1, s = face(u, 1, '', 'black');
    for (var r = 0; r < 5; r++) s += '<path d="M' + (88 + r * 76) + ' ' + (y + 34) + 'v-14a12 12 0 0 1 24 0v14" fill="none" stroke="#2c353f" stroke-width="4"/>';
    return s + '</g>';
  }
  function switchUnit(u, named) {
    var y = uy(u) + 1, pre = named ? 'sw' : '';
    var s = face(u, 1, named ? 'experiences' : '') + label(46, y + 15, named ? 'sw-core-01' : 'sw-access-01', 8) + label(46, y + 25, '24 × 1 GbE · 4 × SFP+', 5.5) +
      liveLed(46, y + 33, '#3fd27a', 'slow') + liveLed(56, y + 33, '#3fd27a') + rj45('', 70, y + 28);
    for (var q = 1; q <= 24; q++) {
      var col = Math.floor((q - 1) / 2), top = q % 2 === 1;
      var sx = 128 + col * 19 + Math.floor(col / 6) * 4, sy = top ? y + 7 : y + 26;
      s += rj45(named ? pre + q : '', sx, sy);
      if (named) s += led(pre + q, sx + 5.5, top ? sy - 2.6 : sy + 13, '#3fd27a', 'act');
      else s += liveLed(sx + 5.5, top ? sy - 2.6 : sy + 13, q % 5 ? '#3fd27a' : '#ffb547', q % 3 ? 'act' : '');
    }
    s += sfp(named ? 'sfp1' : '', 386, y + 7) + sfp('', 406, y + 7) + sfp('', 386, y + 26) + sfp('', 406, y + 26);
    if (named) s += led('sfp1', 394, y + 4.4, '#39c5cf', 'act');
    return s + '</g>';
  }
  function blank(u, n, vented) {
    var y = uy(u) + 1, s = face(u, n, '', 'black');
    if (vented) s += hexVents(48, y + 6, 384, n * U - 14);
    return s + '</g>';
  }
  function server(u, k, tone) { // one of the ten project servers (k > 100: a neighbour's)
    var y = uy(u) + 1, id = 'srv' + k, name = k > 100 ? 'node-' + (k % 100) : 'srv-' + (k < 10 ? '0' : '') + k;
    var s = face(u, 1, k > 100 ? '' : 'projets', tone) + handle(41, y + 6, 30) + handle(432, y + 6, 30) +
      asset(54, y + 14, name) + label(54, y + 31, k > 100 ? 'COMPUTE' : 'NODE ' + k, 5.5, tone === 'silver' ? '#2b333c' : '#a3b3c2') +
      '<circle cx="110" cy="' + (y + 21) + '" r="5" fill="#0d1218" stroke="#5b6774" stroke-width=".8"/>' + led(id + 'p', 110, y + 21, '#3fd27a', 'slow');
    for (var b = 0; b < 4; b++) {
      var bx = 128 + b * 52;
      s += '<rect x="' + bx + '" y="' + (y + 5) + '" width="49" height="32" rx="1.5" fill="#12181f" stroke="#05080b"/>' +
        '<rect x="' + (bx + 3) + '" y="' + (y + 8) + '" width="33" height="26" fill="url(#pHex)"/>' +
        '<rect x="' + (bx + 39) + '" y="' + (y + 8) + '" width="6" height="26" rx="1" fill="#2b3540"/>' + led(id + '_' + b, bx + 42, y + 12, '#3fd27a', 'act');
    }
    s += hexVents(340, y + 6, 40, 30) + rj45('nic' + k, 390, y + 16) + rj45('', 406, y + 16);
    return s + '</g>';
  }
  function kvm(u) {
    var y = uy(u) + 1;
    return face(u, 1, 'profil') + label(46, y + 26, 'kvm-01', 8) + liveLed(110, y + 21, '#3fd27a', 'slow') +
      '<rect x="170" y="' + (y + 15) + '" width="140" height="12" rx="6" fill="url(#gHandle)" stroke="#0b0f13"/>' + label(330, y + 25, 'PULL', 6) + '</g>';
  }
  function storage(u) {
    var y = uy(u) + 1, s = face(u, 4, 'projets') + asset(46, y + 16, 'NAS-01') + label(46, y + 30, '12 × 3.5" · RAID', 5.5) + liveLed(46, y + 40, '#3fd27a', 'slow');
    for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++) {
      var bx = 104 + c * 82, by = y + 6 + r * 56;
      s += '<rect x="' + bx + '" y="' + by + '" width="78" height="52" rx="2" fill="#12181f" stroke="#05080b"/>' +
        '<rect x="' + (bx + 4) + '" y="' + (by + 4) + '" width="54" height="44" fill="url(#pHex)"/>' +
        '<rect x="' + (bx + 62) + '" y="' + (by + 4) + '" width="12" height="44" rx="2" fill="#2b3540"/>' + led('nas' + (r * 4 + c), bx + 68, by + 10, '#39c5cf', 'act');
    }
    ports.nasNic = { x: 438, y: y + 150 };
    return s + '</g>';
  }
  function ups(u) {
    var y = uy(u) + 1;
    return face(u, 3, 'formation') + asset(46, y + 16, 'UPS-01') + label(46, y + 30, '3000 VA · ONLINE', 5.5) +
      '<rect x="70" y="' + (y + 44) + '" width="150" height="56" rx="3" fill="#0a170d" stroke="#05080b"/>' +
      '<text x="80" y="' + (y + 66) + '" font-size="11" fill="#3fd27a">SECTEUR 230V</text>' +
      '<text x="80" y="' + (y + 86) + '" font-size="11" fill="#3fd27a">BATT 100%</text>' +
      '<circle cx="250" cy="' + (y + 72) + '" r="10" fill="#0d1218" stroke="#5b6774"/>' + led('ups', 250, y + 72, '#3fd27a', 'slow') +
      hexVents(286, y + 8, 150, 112) + rj45('upsOut', 250, y + 100) + '</g>';
  }
  function pdu(u) {
    var y = uy(u) + 1, s = face(u, 1, 'formation', 'black') + label(46, y + 26, 'pdu-01', 7.5) + led('pdu', 100, y + 21, '#ff5a45', '');
    for (var o = 0; o < 8; o++) {
      var ox = 128 + o * 38;
      ports['pdu' + o] = { x: ox + 12, y: y + 21 };
      s += '<path d="M' + (ox + 3) + ' ' + (y + 11) + 'h18l3 4v12l-3 3h-18l-3-3v-12z" fill="#040608" stroke="#4b5866" stroke-width=".8"/>' +
        '<rect x="' + (ox + 6) + '" y="' + (y + 18) + '" width="2.5" height="6" fill="#2b3540"/><rect x="' + (ox + 15.5) + '" y="' + (y + 18) + '" width="2.5" height="6" fill="#2b3540"/>';
    }
    return s + '</g>';
  }

  // The whole front, cut into a frame and horizontal layers (see LAYERS).
  function buildFront() {
    var frame = '', layers = {};
    // cabinet frame: side uprights, top and plinth, then the mounting rails
    frame += '<rect x="' + X0 + '" y="0" width="' + VW + '" height="' + H + '" fill="#06080b"/>';
    frame += '<rect x="-40" y="0" width="34" height="' + H + '" fill="url(#gPost)"/><rect x="486" y="0" width="34" height="' + H + '" fill="url(#gPost)"/>';
    frame += '<rect x="-40" y="0" width="' + VW + '" height="' + TOP + '" fill="url(#gMetal)"/>';
    frame += '<rect x="-40" y="' + (H - BOT) + '" width="' + VW + '" height="' + BOT + '" fill="url(#gBlack)"/>' + hexVents(40, H - BOT + 14, 400, 30);
    frame += '<rect x="0" y="' + TOP + '" width="22" height="' + (NU * U) + '" fill="url(#gRail)"/><rect x="458" y="' + TOP + '" width="22" height="' + (NU * U) + '" fill="url(#gRail)"/>';
    for (var u = 1; u <= NU; u++) {
      for (var k = 0; k < 3; k++) {
        var hy = uy(u) + 8 + k * 13;
        frame += '<rect x="8" y="' + hy + '" width="6" height="6" fill="#020305"/><rect x="466" y="' + hy + '" width="6" height="6" fill="#020305"/>';
      }
      frame += '<text x="-1" y="' + (uy(u) + 26) + '" font-size="6" fill="#55606b" text-anchor="end">' + u + '</text>';
    }
    layers.top = cableEntry(1) + firewall(2);
    layers.net = patchPanel(3, true) + brush(4) + switchUnit(5, true) + brush(6) + patchPanel(7, false) + switchUnit(8, false);
    layers.b9 = blank(9, 1, true);
    layers.srv = '';
    for (var s = 1; s <= 10; s++) layers.srv += server(9 + s, s);
    layers.b20 = blank(20, 1, false);
    layers.kvm = kvm(21);
    layers.sto = storage(22);
    layers.mid = blank(28, 2, true) + blank(34, 1, false); // U26-27 and U30-33 stay empty: the back of the cabinet shows
    layers.pwr = ups(35) + pdu(38) + blank(39, 4, true);
    // chassis behind each front: [first U, height in U, depth as a share of the cabinet depth]
    var boxes = [[1, 1, .03], [2, 1, .45], [3, 1, .12], [4, 1, .1], [5, 1, .35], [6, 1, .1], [7, 1, .12], [8, 1, .35], [9, 1, .02],
      [20, 1, .02], [21, 1, .02], [22, 4, .75], [28, 2, .02], [34, 1, .02], [35, 3, .6], [38, 1, .2], [39, 4, .02]];
    for (var b = 10; b <= 19; b++) boxes.push([b, 1, .8]);

    var defs = '<defs>' +
      '<linearGradient id="gMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a5561"/><stop offset=".5" stop-color="#2d3640"/><stop offset="1" stop-color="#1b2229"/></linearGradient>' +
      '<linearGradient id="gFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a444f"/><stop offset=".12" stop-color="#2b343e"/><stop offset="1" stop-color="#1a2027"/></linearGradient>' +
      '<linearGradient id="gLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9d0d7"/><stop offset=".15" stop-color="#aeb7c0"/><stop offset="1" stop-color="#8a949e"/></linearGradient>' +
      '<linearGradient id="gBlack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#222a32"/><stop offset=".1" stop-color="#151b21"/><stop offset="1" stop-color="#0c1014"/></linearGradient>' +
      '<linearGradient id="gRail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#14191f"/><stop offset=".45" stop-color="#3c4753"/><stop offset=".55" stop-color="#2b343d"/><stop offset="1" stop-color="#11161b"/></linearGradient>' +
      '<linearGradient id="gPost" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0e1216"/><stop offset=".5" stop-color="#232b33"/><stop offset="1" stop-color="#0b0f13"/></linearGradient>' +
      '<linearGradient id="gHandle" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d7a87"/><stop offset=".5" stop-color="#9aa6b2"/><stop offset="1" stop-color="#3d4752"/></linearGradient>' +
      '<linearGradient id="gSheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,255,255,.14)"/><stop offset="1" stop-color="rgba(255,255,255,0)"/></linearGradient>' +
      '<radialGradient id="gScrew" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#b9c2cb"/><stop offset=".6" stop-color="#6b7682"/><stop offset="1" stop-color="#39424c"/></radialGradient>' +
      '<pattern id="pHex" width="6" height="10.4" patternUnits="userSpaceOnUse"><rect width="6" height="10.4" fill="#1b2229"/>' +
      '<path d="M3 .6l2.3 1.3v2.6L3 5.8.7 4.5V1.9zM0 5.8l2.3 1.3v2.6L0 11M6 5.8L3.7 7.1v2.6L6 11" fill="#030507"/></pattern>' +
      '<pattern id="pBrush" width="160" height="48" patternUnits="userSpaceOnUse"><image href="' + NOISE + '" width="160" height="48" preserveAspectRatio="none"/></pattern>' +
      '<filter id="fGlow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '</defs>';
    return { defs: defs, frame: frame, layers: layers, boxes: boxes };
  }

  // ---------- cables ----------
  // A tidy rack: cords run straight with rounded bends, through the horizontal
  // brush managers (U4, U6) and inside the vertical finger ducts on each side,
  // never across the frame. Each cable belongs to a section and plugs in
  // while that section scrolls in. The path ends at the port that clicks in.
  function route(pts, r) { // polyline with rounded corners
    r = r || 6;
    var d = 'M' + pts[0][0] + ' ' + pts[0][1];
    for (var i = 1; i < pts.length - 1; i++) {
      var p = pts[i], a = pts[i - 1], b = pts[i + 1];
      var la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      var ra = Math.min(r, la / 2), rb = Math.min(r, lb / 2);
      var ax = p[0] - (p[0] - a[0]) / la * ra, ay = p[1] - (p[1] - a[1]) / la * ra;
      var bx = p[0] + (b[0] - p[0]) / lb * rb, by = p[1] + (b[1] - p[1]) / lb * rb;
      d += 'L' + ax.toFixed(1) + ' ' + ay.toFixed(1) + 'Q' + p[0] + ' ' + p[1] + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
    }
    var z = pts[pts.length - 1];
    return d + 'L' + z[0] + ' ' + z[1];
  }
  function at(name) { return [ports[name].x, ports[name].y]; }
  var cables = [];
  function cable(section, d, color, width, led, extra) {
    cables.push({ section: section, d: d, color: color, width: width, led: led, extra: extra || {} });
  }
  var RIGHT_DUCT = 492, LEFT_DUCT = -14; // lanes inside the vertical ducts

  function defineCables() {
    var fam = ['#2f81f7', '#e3b341', '#a371f7', '#f85149', '#3fb950', '#8b949e'];
    var u4 = uy(4), u6 = uy(6);
    // skills: six patch cords, panel -> core switch (top row), through the U4 brush
    fam.forEach(function (c, i) {
      var a = at('pp' + (1 + i * 2)), b = at('sw' + (1 + i * 2)), y = u4 + 12 + i * 3.2;
      cable(1, route([a, [a[0], y], [b[0], y], b], 5), c, 3.6, 'sw' + (1 + i * 2), { order: i });
    });
    // experiences: fibre uplink, core switch SFP -> right duct -> firewall SFP
    var s1 = at('sfp1'), fw = at('fwSfp');
    cable(2, route([s1, [s1[0], u4 + 34], [RIGHT_DUCT + 14, u4 + 34], [RIGHT_DUCT + 14, fw[1]], fw], 6), '#39c5cf', 2.6, 'sfp1', { route: true });
    // projects: each server -> right duct -> U6 manager -> core switch (bottom row)
    var col = ['#2f81f7', '#2f81f7', '#3fb950', '#2f81f7', '#a371f7', '#2f81f7', '#3fb950', '#e3b341', '#a371f7', '#e3b341'];
    for (var k = 1; k <= 10; k++) {
      var n = at('nic' + k), sw = at('sw' + (2 + 2 * k)), lane = RIGHT_DUCT + k * 1.4, y6 = u6 + 10 + k * 2.2;
      cable(3, route([n, [lane, n[1]], [lane, y6], [sw[0], y6], sw], 5), col[k - 1], 3, 'sw' + (2 + 2 * k), { order: k - 1, disks: 'srv' + k + '_', power: 'srv' + k + 'p', start: true });
    }
    var nas = at('nasNic'), s24 = at('sw24');
    cable(3, route([nas, [RIGHT_DUCT + 17, nas[1]], [RIGHT_DUCT + 17, u6 + 36], [s24[0], u6 + 36], s24], 5), '#8b949e', 3, 'sw24', { order: 10, disks: 'nas', start: true });
    // education: UPS -> PDU, then short power cords from the left duct to the outlets
    var up = at('upsOut'), p0 = at('pdu0'), y37 = uy(38) - 6;
    cable(4, route([up, [up[0], y37], [p0[0], y37], p0], 6), '#0d1116', 5, 'pdu', { order: 0, stroke: '#3a4552', ups: true, start: true });
    for (var o = 1; o <= 7; o++) {
      var out = at('pdu' + o), yb = uy(38) + 38 + o * 1.1, lane2 = LEFT_DUCT - o * 1.6;
      cable(4, route([[lane2, yb], [out[0], yb], out], 5), '#0d1116', 3.8, '', { order: o, stroke: '#3a4552' });
    }
    // contact: WAN from the firewall into the brush cable entry; it reappears on the roof (riser)
    var w = at('fwWan');
    cable(6, route([w, [w[0], ports.entry.y]], 4), '#e3b341', 2.6, 'wan', { wan: true, start: true, noEnd: true });
  }

  // Finger ducts on each side, drawn over the cables (main rack and neighbours).
  function ductsSVG() {
    var s = '';
    [-36, 484].forEach(function (x) {
      s += '<rect x="' + x + '" y="' + TOP + '" width="32" height="' + (NU * U) + '" fill="rgba(0,0,0,.35)"/>';
      for (var y = TOP + 3; y < TOP + NU * U - 16; y += 22) {
        s += '<rect x="' + x + '" y="' + y + '" width="32" height="15" rx="2" fill="url(#gBlack)" stroke="#05070a" stroke-width=".8"/>' +
          '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="30" height="2" fill="rgba(255,255,255,.08)"/>';
      }
    });
    return s;
  }

  // Flat picture of the cabled rack: small screens, or no WebGL2.
  function pictureSVG(front, devices) {
    var s = '<svg xmlns="' + SVGNS + '" viewBox="' + X0 + ' 0 ' + VW + ' ' + H + '"><style>text{font-family:ui-monospace,Consolas,monospace}</style>' + front.defs + front.frame + devices;
    cables.forEach(function (c) {
      s += '<path d="' + c.d + '" fill="none" stroke="' + (c.extra.stroke || 'rgba(0,0,0,.6)') + '" stroke-width="' + (c.width + 1.4) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="' + c.d + '" fill="none" stroke="' + c.color + '" stroke-width="' + c.width + '" stroke-linecap="round" stroke-linejoin="round"/>';
    });
    Object.keys(leds).forEach(function (id) { s += liveLed(leds[id].x, leds[id].y, leds[id].color); });
    return s + ductsSVG() + '</svg>';
  }

  // ---------- layers: the front is split so that its devices can move in 3D ----------
  // [name, first U, last U, explode depth (hero), label shown in the exploded view]
  var LAYERS = [
    ['top', 1, 2, 7, 'Entrée de câbles · pare-feu WAN'],
    ['net', 3, 8, 6, 'Brassage · commutation'],
    ['b9', 9, 9, 1, ''],
    ['srv', 10, 19, 5, '10 serveurs · les projets'],
    ['b20', 20, 20, 1, ''],
    ['kvm', 21, 21, 4, 'Console KVM'],
    ['sto', 22, 25, 3, 'Stockage · NAS'],
    ['mid', 26, 34, 1, ''],
    ['pwr', 35, 42, 2, 'Onduleur · alimentation']
  ];

  // ---------- camera: one keyframe per section ----------
  // x: horizontal place of the rack on screen (fraction of the width, from the centre)
  // fy: rack height (SVG units) brought to the middle of the screen; s: zoom
  // rx: seen from above (deg); ry: turn around the rack (deg)
  var CAM = [
    { x: .2, fy: 990, s: .62, rx: 4, ry: -26 },    // home: the aisle, our rack in front
    { x: .2, fy: 250, s: 2.5, rx: 5, ry: -12 },    // skills: patch panel and core switch
    { x: .2, fy: 220, s: 2.1, rx: 6, ry: 22 },     // experiences: switch -> firewall, fibre side
    { x: .2, fy: 700, s: 1.75, rx: 4, ry: -18 },   // projects: the ten servers and the NAS
    { x: .2, fy: 1700, s: 2.1, rx: -6, ry: -12 },  // education: UPS and PDU
    { x: .2, fy: 980, s: 1.6, rx: 18, ry: 16 },    // profile: the console drawer, from above
    { x: .2, fy: 260, s: 1.25, rx: 18, ry: -22 }   // contact: top of the cabinet, WAN going out
  ];
  var HERO_EXPLODED = { x: .17, fy: 990, s: .58, rx: 8, ry: -46 };

  // a click on a device leads to its section
  function sectionOfU(u) {
    if (u === 2) return 'contact';
    if (u === 3) return 'competences';
    if (u === 5) return 'experiences';
    if (u === 21) return 'profil';
    if ((u >= 10 && u <= 19) || (u >= 22 && u <= 25)) return 'projets';
    if (u >= 35 && u <= 38) return 'formation';
    return null;
  }

  var built = false, gl3 = false, config, picture, loader;
  var view = { cables: [], leds: {}, packets: [] }, lastDraw = 0, routeIdx = -1, wanIdx = -1;

  function buildRack() {
    if (built || !scene) return;
    built = true;
    var front = buildFront();
    defineCables();
    var devices = LAYERS.map(function (l) { return front.layers[l[0]]; }).join('');
    var ledIds = Object.keys(leds);
    cables.forEach(function (c, i) {
      // LEDs that come alive with this cable: its port, the server's disks and power
      c.ledIds = ledIds.filter(function (id) {
        return id === c.led || id === c.extra.power || (c.extra.ups && id === 'ups') || (c.extra.disks && id.indexOf(c.extra.disks) === 0);
      });
      if (c.extra.route) routeIdx = i;
      if (c.extra.wan) wanIdx = i;
    });
    config = {
      X0: X0, VW: VW, H: H, TOP: TOP, U: U, defs: front.defs, frame: front.frame, devices: devices, ducts: ductsSVG(), boxes: front.boxes,
      neighbours: buildNeighbours(),
      layers: LAYERS.map(function (l) {
        return { u0: l[1], u1: l[2], depth: l[3], kvm: l[0] === 'kvm', label: l[4] ? 'U' + l[1] + (l[2] > l[1] ? '–' + l[2] : '') + ' · ' + l[4] : '' };
      }),
      cables: cables.map(function (c) { return { d: c.d, color: c.extra.stroke ? '#2a333d' : c.color, width: c.width, start: !!c.extra.start, noEnd: !!c.extra.noEnd }; }),
      leds: leds, entryX: ports.entry.x,
      onFail: function () { // too slow on this computer: the picture instead
        gl3 = false; picture.hidden = false;
        scene.classList.remove('is-loading');
        if (loader) { loader.remove(); loader = null; }
      }
    };
    picture = document.createElement('img');
    picture.className = 'rack-img';
    picture.alt = '';
    picture.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pictureSVG(front, devices));
    scene.appendChild(picture);
    startScene();

    scene.addEventListener('click', function (event) {
      var target = gl3 && sectionOfU(RACK3D.pick(event.clientX, event.clientY));
      var el = target && document.getElementById(target);
      if (el) el.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    });
    scene.addEventListener('pointermove', function (event) {
      if (gl3 && event.pointerType === 'mouse') scene.style.cursor = sectionOfU(RACK3D.pick(event.clientX, event.clientY)) ? 'pointer' : '';
    });
  }

  // The 3D rack on every screen; without WebGL2, or on a slow device, the picture stays.
  function startScene() {
    if (!built || gl3 || !window.RACK3D || startScene.tried) return;
    startScene.tried = true;
    gl3 = RACK3D.init(scene, config);
    if (!gl3) return;
    picture.hidden = true; lastY = -1;
    // while the fronts are turned into textures: a spinner, then the room fades in at once
    loader = document.createElement('div');
    loader.className = 'rack-loader';
    loader.setAttribute('aria-hidden', 'true');
    loader.innerHTML = '<span class="spinner"></span><span class="rack-loader-text">Mise sous tension de la baie… 0 %</span>';
    scene.appendChild(loader);
    scene.classList.add('is-loading');
  }

  // Every rack of the row has its own life: a storage rack, a half-empty one,
  // one with a single server, a compute rack, a network rack.
  var NEIGHBOURS = [
    [-3, function () { return patchPanel(3, false) + brush(4) + switchUnit(5, false) + storage(8) + storage(13) + pdu(38); }],
    [-2, function () { var s = patchPanel(2, false) + brush(3) + switchUnit(4, false); for (var k = 0; k < 4; k++) s += server(6 + k, 101 + k, 'silver'); return s + ups(36); }],
    [-1, function () { return blank(1, 1, false) + server(20, 120, 'silver'); }],
    [1, function () { var s = switchUnit(2, false) + brush(3); for (var k = 0; k < 14; k++) s += server(4 + k, 130 + k, k % 4 ? '' : 'silver'); return s + blank(18, 1, true) + storage(20) + pdu(40); }],
    [2, function () { return patchPanel(2, false) + brush(3) + switchUnit(4, false) + patchPanel(6, false) + switchUnit(7, false) + brush(8) + firewall(10) + pdu(40); }]
  ];
  function buildNeighbours() {
    var saved = JSON.stringify(ports);
    liveMode = true;
    var list = NEIGHBOURS.map(function (n) { return { k: n[0], svg: n[1]() }; });
    liveMode = false;
    ports = JSON.parse(saved); // the drawings above must not move the main rack's ports
    return list;
  }

  // The profile, as it gets typed on the console screen.
  var SCREEN = 'kvm-01 login: olivier\n$ systemctl status profil\n● langues   active  FR, EN (B2)\n● atouts    active  4 services\n● loisirs   active  7 services\n$ uptime\n en ligne, prêt pour la suite\n$ _';

  // ======================================================================
  // Scroll engine
  // ======================================================================
  var trace = document.querySelector('.trace');
  var hops = trace ? Array.prototype.slice.call(trace.querySelectorAll('.hop')) : [];
  var tracePacket;
  if (trace) {
    tracePacket = document.createElement('span');
    tracePacket.className = 'packet';
    tracePacket.setAttribute('aria-hidden', 'true');
    trace.appendChild(tracePacket);
  }
  var hero = sections[0];
  var heroCaption = document.querySelector('.hero-caption');
  var scrollHint = document.querySelector('.scroll-hint');
  // the cue (mouse only, hidden from assistive tech: the page scrolls as usual) moves the visit on a step,
  // and hops after a few seconds without scrolling
  if (scrollHint) {
    scrollHint.addEventListener('click', function () {
      window.scrollBy({ top: window.innerHeight * .8, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    });
    var idleTimer;
    var wakeHint = function () {
      scrollHint.classList.remove('is-idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(function () { scrollHint.classList.add('is-idle'); }, 4000);
    };
    window.addEventListener('scroll', wakeHint, { passive: true });
    wakeHint();
  }

  var cam = { x: 0, y: 0, tx: 0, ty: 0 };
  var camView = null, camLag = 0; // the camera as drawn, and how far it still is from where the scroll wants it
  window.addEventListener('pointermove', function (event) {
    if (event.pointerType !== 'mouse') return;
    cam.tx = event.clientX / window.innerWidth * 2 - 1;
    cam.ty = event.clientY / window.innerHeight * 2 - 1;
  }, { passive: true });

  var current = -1, linked = {};

  function storyPosition() {
    var line = window.innerHeight * .6, pos = 0;
    for (var i = 0; i < sections.length; i++) {
      var r = sections[i].getBoundingClientRect();
      if (r.top <= line) pos = i + clamp((line - r.top) / Math.max(1, r.height), 0, 1);
    }
    return pos;
  }
  function sectionProgress(el) { // 0 when its top reaches 60% of the screen, 1 when its bottom does
    var r = el.getBoundingClientRect(), line = window.innerHeight * .6;
    return clamp((line - r.top) / Math.max(1, r.height), 0, 1);
  }
  // phones and portrait tablets: each section opens with a gap on the scene; the device is drawn in the
  // gap that shows the most, and moves with it, as if it sat in the page
  var stage = window.matchMedia('(max-width: 1099px) and (orientation: portrait), (max-width: 899px) and (orientation: landscape) and (min-height: 560px)');
  var lastShift = 0;
  function gapShift() {
    var best = 0, vh = window.innerHeight;
    sections.forEach(function (el) { // the home is the first of them
      var r = el.getBoundingClientRect(), gap = parseFloat(getComputedStyle(el).paddingTop);
      var seen = Math.min(r.top + gap, vh) - Math.max(r.top, 0);
      if (seen > best) { best = seen; lastShift = clamp(.5 - (r.top + gap / 2) / vh, -1.5, 1.5); }
    });
    return lastShift;
  }
  function lerpCam(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, fy: a.fy + (b.fy - a.fy) * t, s: a.s + (b.s - a.s) * t, rx: a.rx + (b.rx - a.rx) * t, ry: a.ry + (b.ry - a.ry) * t };
  }

  var lastY = -1, lastW = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    if (isClassic() || document.hidden) return;
    // idle (no scroll, mouse settled, no packet on its way): only the LEDs blink, a few times a second
    var moving = Math.abs(cam.tx - cam.x) + Math.abs(cam.ty - cam.y) > .002 || camLag > .002;
    var busy = gl3 && wanIdx >= 0 && view.cables[wanIdx] >= 1 && current >= 5 && !reduceMotion.matches;
    if (window.scrollY === lastY && window.innerWidth === lastW && !moving && !busy && current !== -1) {
      if (gl3 && (now - lastDraw > 250 || RACK3D.dirty())) draw(now);
      return;
    }
    lastY = window.scrollY; lastW = window.innerWidth;
    var big = wide.matches; // the full room (pinned home, exploded view); smaller screens get the tour without them
    var still = reduceMotion.matches; // no camera travel, cables plugged at once
    var s = storyPosition();
    var i = Math.min(sections.length - 1, Math.floor(s)), f = s - i;

    if (i !== current) {
      current = i;
      navLinks.forEach(function (link) {
        if (link.getAttribute('href') === '#' + sections[i].id) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      if (logText) logText.textContent = sections[i].getAttribute('data-log') || '';
    }
    reveal();
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.width = (max > 0 ? window.scrollY / max * 100 : 0) + '%';
    sections.forEach(function (section, k) {
      if (!linked[k] && s >= k + .25) {
        linked[k] = true;
        section.classList.add('is-linked');
        navLinks.forEach(function (link) { if (link.getAttribute('href') === '#' + section.id) link.classList.add('is-linked'); });
      }
    });

    // experiences: the packet follows the traceroute in the page (and on the fibre, below)
    var q = 0;
    if (trace) {
      var r = trace.getBoundingClientRect();
      q = clamp((window.innerHeight * .55 - r.top) / r.height, 0, 1);
      // from the first router to the last one (each router is centred 13px below its hop's top)
      var y0 = hops[0].offsetTop + 13, y1 = hops[hops.length - 1].offsetTop + 13;
      var y = y0 + q * (y1 - y0);
      tracePacket.style.top = y.toFixed(1) + 'px';
      hops.forEach(function (hop) { hop.classList.toggle('is-hit', reduceMotion.matches || y >= hop.offsetTop + 9); });
    }
    // home is pinned: its own progress opens the door, explodes the rack, puts it back
    var hr = hero.getBoundingClientRect();
    // pinned on wide screens; elsewhere the door and the exploded view play over the first screen of scrolling,
    // while the scene still shows above the text
    var h = clamp(-hr.top / Math.max(1, big ? hr.height - window.innerHeight : window.innerHeight * .6), 0, 1);
    if (scrollHint) scrollHint.classList.toggle('is-gone', h > .85); // also without the 3D scene
    if (!gl3) return;
    var explode = still ? 0 : smooth(.34, .56, h) * (1 - smooth(.76, .94, h));
    if (heroCaption) heroCaption.style.opacity = explode.toFixed(3);

    var key;
    if (still) key = { x: big ? .2 : 0, fy: 990, s: big ? .9 : 1, rx: 6, ry: -24 };
    else if (i === 0) key = lerpCam(lerpCam(CAM[0], HERO_EXPLODED, explode), CAM[1], smooth(.92, 1, h) * smooth(.3, 1, f));
    else key = lerpCam(CAM[i], CAM[Math.min(CAM.length - 1, i + 1)], smooth(.55, 1, f));
    if (!big) {
      // phone or tablet: the rack centred, zoomed out to fit a narrow frame, aimed at the section's opening
      var aspect = scene.clientWidth / Math.max(1, scene.clientHeight);
      // (zoomed out, the camera stands further back: never from below, or it would go under the floor)
      key = { x: 0, y: stage.matches ? gapShift() : 0, fy: key.fy, s: key.s * Math.min(1, aspect / .75), rx: Math.max(key.rx, 6), ry: key.ry };
    }
    cam.x += (cam.tx - cam.x) * .06;
    cam.y += (cam.ty - cam.y) * .06;
    // the camera glides to where the scroll wants it: a fast scroll can't jerk it around
    // (y stays exact on phones, where the device follows its opening in the page)
    if (!camView || still) camView = { x: key.x, fy: key.fy, s: key.s, rx: key.rx, ry: key.ry };
    else ['x', 'fy', 's', 'rx', 'ry'].forEach(function (n) { camView[n] += (key[n] - camView[n]) * .12; });
    camLag = Math.abs(key.x - camView.x) + Math.abs(key.s - camView.s) + Math.abs(key.fy - camView.fy) / 100 +
      (Math.abs(key.rx - camView.rx) + Math.abs(key.ry - camView.ry)) / 10;
    view.cam = { x: camView.x, y: key.y || 0, fy: camView.fy, s: camView.s, rx: camView.rx - (still ? 0 : cam.y * 3), ry: camView.ry + (still ? 0 : cam.x * 6) };

    // the door swings open on its hinge, then goes away once the tour starts
    view.door = still ? 1 : smooth(.04, .3, h);
    view.doorOpacity = still ? 0 : 1 - smooth(.85, 1.2, s);
    view.explode = explode;
    // profile: the console drawer slides out, its screen lifts, the profile gets typed
    var p5 = sectionProgress(sections[5]);
    // ...and everything folds back before the section ends: screen first, then the drawer
    view.drawer = still ? 0 : smooth(.02, .3, p5) * (1 - smooth(.84, .98, p5));
    view.lid = still ? 0 : smooth(.25, .42, p5) * (1 - smooth(.72, .84, p5));
    view.screenText = SCREEN.slice(0, Math.round(SCREEN.length * smooth(.4, .68, p5)));

    // cables of each section plug in as it arrives; their LEDs light up when they click in
    view.leds = {};
    cables.forEach(function (c, k) {
      var t = still ? (s >= c.section - .3 ? 1 : 0) : clamp((s - c.section + .25) / .55, 0, 1);
      t = clamp(t * 1.5 - (c.extra.order || 0) * .1, 0, 1);
      view.cables[k] = t;
      if (t >= 1) c.ledIds.forEach(function (id) { view.leds[id] = true; });
    });
    draw(now, q);
  }

  // packets: one on the uplink fibre (traceroute), and the WAN ones leaving for the Internet
  var lastQ = 0;
  function draw(now, q) {
    if (q != null) lastQ = q;
    view.time = now;
    view.packets = [];
    if (routeIdx >= 0 && view.cables[routeIdx] >= 1 && lastQ > 0 && lastQ < 1) {
      var p = RACK3D.along(routeIdx, lastQ);
      view.packets.push({ x: p.x, y: p.y, color: [.85, 1, 1] });
    }
    var wanT = wanIdx >= 0 ? view.cables[wanIdx] || 0 : 0;
    view.riser = clamp(wanT * 1.4 - .4, 0, 1);
    if (wanT >= 1 && !reduceMotion.matches) {
      var w = (now / 1400) % 1;
      if (w < .5) {
        var p2 = RACK3D.along(wanIdx, w * 2);
        view.packets.push({ x: p2.x, y: p2.y, color: [1, .9, .55] });
      } else view.packets.push({ x: ports.entry.x, y: -(12 + (w - .5) * 2 * (RACK3D.trayHeight() - 12)), z: RACK3D.trayDepth(), color: [1, .9, .55] });
    }
    RACK3D.frame(view);
    lastDraw = now;
    if (loader) {
      var k = RACK3D.progress();
      loader.lastChild.textContent = 'Mise sous tension de la baie… ' + Math.round(k * 100) + ' %';
      if (k >= 1) { // everything is on the GPU: show the room, drop the loader
        scene.classList.remove('is-loading');
        setTimeout(loader.remove.bind(loader), 600);
        loader = null;
      }
    }
  }

  // ---------- text reveals and counters ----------
  // checked in the frame loop: cheaper to trust than observers inside a 3D page
  var pending = Array.prototype.slice.call(document.querySelectorAll('.block-head, .card, .server, .bootlog li, .terminal, .group-title, .stats li, .display'));
  pending.forEach(function (el, k) {
    el.classList.add('reveal');
    el.style.setProperty('--d', ((k % 3) * 70) + 'ms');
  });
  function reveal() {
    if (!pending.length) return;
    var limit = window.innerHeight * .92;
    pending = pending.filter(function (el) {
      if (el.getBoundingClientRect().top > limit) return true;
      el.classList.add('is-in');
      var n = el.querySelector('[data-count]');
      if (n && !reduceMotion.matches) countUp(n);
      return false;
    });
  }
  function countUp(el) {
    var end = Number(el.getAttribute('data-count')), start = performance.now();
    (function step(t) {
      var k = clamp((t - start) / 1200, 0, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    })(start);
  }

  // ======================================================================
  // Classic view, print, layout
  // ======================================================================
  function readPref() {
    try { return localStorage.getItem('cv-view') === 'classic'; } catch (e) { return false; }
  }
  function savePref(on) {
    try { localStorage.setItem('cv-view', on ? 'classic' : 'rack'); } catch (e) { /* storage blocked */ }
  }
  function syncHeaderHeight() {
    root.style.setProperty('--header-h', header.offsetHeight + 'px');
  }

  function readingSection() {
    // just under the floating header, with the room a section link leaves above its section
    var line = header.getBoundingClientRect().bottom + 24, found = null;
    sections.forEach(function (section) { if (section.getBoundingClientRect().top <= line) found = section; });
    return found;
  }

  function setClassic(on) {
    root.classList.toggle('classic', on);
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(on));
      toggleLong.textContent = on ? 'Revenir à la baie réseau' : 'Afficher le CV classique';
      toggleShort.textContent = on ? 'Vue baie' : 'CV classique';
      toggle.title = toggleLong.textContent;
    }
    // a CV on paper shows every project; the rack lets you open them one by one
    servers.forEach(function (server, k) { server.open = on || k === 0; });
    if (!on) buildRack();
    syncHeaderHeight();
  }

  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
      var on = !isClassic();
      var reading = readingSection();
      setClassic(on);
      savePref(on);
      // the two views have different heights: stay on the section being read
      if (reading) reading.scrollIntoView({ block: 'start', behavior: 'instant' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  var classicBeforePrint = false;
  window.addEventListener('beforeprint', function () {
    classicBeforePrint = isClassic();
    root.classList.add('classic');
    servers.forEach(function (server) { server.open = true; });
  });
  window.addEventListener('afterprint', function () {
    if (!classicBeforePrint) setClassic(false);
  });

  window.addEventListener('resize', syncHeaderHeight);
  if (wide.addEventListener) wide.addEventListener('change', syncHeaderHeight);

  setClassic(/[?&]classique\b/.test(location.search) || readPref());
  requestAnimationFrame(frame);
})();
