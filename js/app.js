// Progressive enhancement only. Without this script the CV is a normal page
// with all its content. With it, a network rack is drawn next to the CV and
// gets cabled as you scroll: one section, one set of cables, one camera move.
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var wide = window.matchMedia('(min-width: 1100px)');
  var header = document.querySelector('.site-header');
  var bar = document.querySelector('.scroll-progress span');
  var sections = Array.prototype.slice.call(document.querySelectorAll('.story > .block'));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-list a'));
  var scene = document.querySelector('.rack-scene');
  var logText = document.querySelector('.rack-log-text');
  var toggle = document.getElementById('toggle-classic');
  var toggleLabel = toggle && toggle.querySelector('.tool-label');
  var servers = Array.prototype.slice.call(document.querySelectorAll('.server'));

  function isClassic() { return root.classList.contains('classic'); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  // ======================================================================
  // The rack, drawn in SVG on the front face of a CSS 3D box.
  // Units: a 19-inch rack is 480 wide; 1U = 44; 18U plus top and bottom.
  // ======================================================================
  var W = 480, U = 44, TOP = 20, NU = 18, H = TOP * 2 + NU * U;
  var SVGNS = 'http://www.w3.org/2000/svg';
  function uy(u) { return TOP + (u - 1) * U; }

  var ports = {};   // named connection points, filled while drawing the devices
  var leds = {};    // LEDs that light up when their cable is plugged

  function led(id, x, y, color, cls) {
    leds[id] = { color: color };
    return '<circle class="led-dot ' + (cls || '') + '" data-led="' + id + '" cx="' + x + '" cy="' + y + '" r="2.2" fill="#24303b"/>';
  }
  function liveLed(x, y, color, cls) { // always on
    return '<circle class="' + (cls || '') + '" cx="' + x + '" cy="' + y + '" r="2.2" fill="' + color + '" filter="url(#fGlow)"/>';
  }
  function rj45(name, x, y) {
    ports[name] = { x: x + 5.5, y: y + 4.5 };
    return '<g><rect x="' + x + '" y="' + y + '" width="11" height="9" rx="1" fill="#04070a" stroke="#3a4552" stroke-width=".7"/>' +
      '<rect x="' + (x + 3.5) + '" y="' + (y + 6.5) + '" width="4" height="2.5" fill="#1a222b"/></g>';
  }
  function sfp(name, x, y) {
    ports[name] = { x: x + 8, y: y + 4.5 };
    return '<rect x="' + x + '" y="' + y + '" width="16" height="9" rx="1" fill="#05080b" stroke="#6b7785" stroke-width=".7"/>';
  }
  function face(u, n, target, fill) {
    var y = uy(u), h = n * U - 2;
    return '<g class="dev" data-target="' + target + '">' +
      '<rect x="24" y="' + (y + 1) + '" width="432" height="' + h + '" rx="2" fill="' + (fill || 'url(#gFace)') + '" stroke="#06090c"/>' +
      '<rect x="24" y="' + (y + 1) + '" width="432" height="2" fill="rgba(255,255,255,.08)"/>' +
      '<circle cx="31" cy="' + (y + 11) + '" r="2.4" fill="#5b6774"/><circle cx="449" cy="' + (y + 11) + '" r="2.4" fill="#5b6774"/>' +
      (n > 1 ? '<circle cx="31" cy="' + (y + h - 9) + '" r="2.4" fill="#5b6774"/><circle cx="449" cy="' + (y + h - 9) + '" r="2.4" fill="#5b6774"/>' : '');
  }
  function label(x, y, text, size) {
    return '<text x="' + x + '" y="' + y + '" font-size="' + (size || 9) + '" fill="#a3b3c2">' + text + '</text>';
  }
  function vents(x, y, w, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#pVent)"/>'; }

  function buildFront() {
    var s = '';
    // frame and rails with U numbers
    s += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#0a0e13"/>';
    s += '<rect x="0" y="0" width="24" height="' + H + '" fill="url(#gRail)"/><rect x="456" y="0" width="24" height="' + H + '" fill="url(#gRail)"/>';
    s += '<rect x="0" y="0" width="' + W + '" height="' + TOP + '" fill="url(#gMetal)"/><rect x="0" y="' + (H - TOP) + '" width="' + W + '" height="' + TOP + '" fill="url(#gMetal)"/>';
    for (var u = 1; u <= NU; u++) {
      for (var k = 0; k < 3; k++) {
        var hy = uy(u) + 7 + k * 14;
        s += '<rect x="9" y="' + hy + '" width="6" height="6" fill="#06090c"/><rect x="465" y="' + hy + '" width="6" height="6" fill="#06090c"/>';
      }
      s += '<text x="2" y="' + (uy(u) + 25) + '" font-size="6" fill="#5b6774">' + u + '</text>';
    }

    // U1 — edge firewall
    var y = uy(1);
    s += face(1, 1, 'contact') + label(42, y + 26, 'fw-edge-01') + liveLed(130, y + 22, '#3fd27a', 'slow') + liveLed(140, y + 22, '#3fd27a') + led('wan', 150, y + 22, '#ffb547', 'act');
    s += rj45('fw1', 300, y + 17) + rj45('fw2', 315, y + 17) + rj45('fw3', 330, y + 17) + rj45('fwWan', 352, y + 17) + sfp('fwSfp', 400, y + 17);
    s += label(352, y + 13, 'WAN', 6) + '</g>';

    // U2 — patch panel, 24 ports
    y = uy(2);
    s += face(2, 1, 'competences', 'url(#gMetal)') + label(34, y + 25, 'pp-01', 8);
    for (var p = 1; p <= 24; p++) {
      var px = 66 + (p - 1) * 15.5;
      s += '<text x="' + (px + 3) + '" y="' + (y + 12) + '" font-size="5" fill="#7d8995">' + p + '</text>' + rj45('pp' + p, px, y + 17);
    }
    s += '</g>';

    // U3, U5 — brush cable managers
    [3, 5].forEach(function (u) {
      var yy = uy(u);
      s += face(u, 1, '', '#141a21') + '<rect x="60" y="' + (yy + 12) + '" width="360" height="20" rx="3" fill="#05070a"/>';
      for (var b = 0; b < 60; b++) s += '<rect x="' + (61 + b * 6) + '" y="' + (yy + 12) + '" width="2" height="20" fill="#1a2028"/>';
      s += '</g>';
    });

    // U4 — core switch, 24 ports in two rows, 4 SFP uplinks
    y = uy(4);
    s += face(4, 1, 'experiences') + label(36, y + 20, 'sw-core-01') + label(36, y + 32, '24 × GbE', 7) + liveLed(108, y + 16, '#3fd27a', 'slow') + liveLed(108, y + 28, '#3fd27a');
    for (var q = 1; q <= 24; q++) {
      var col = Math.floor((q - 1) / 2), top = q % 2 === 1;
      var sx = 132 + col * 20, sy = top ? y + 9 : y + 26;
      s += rj45('sw' + q, sx, sy) + led('sw' + q, sx + 5.5, top ? sy - 3 : sy + 13.5, '#3fd27a', 'act');
    }
    s += sfp('sfp1', 384, y + 9) + sfp('sfp2', 404, y + 9) + sfp('sfp3', 384, y + 26) + sfp('sfp4', 404, y + 26) + led('sfp1', 392, y + 5, '#39c5cf', 'act');
    s += '</g>';

    // U6 — vented blank
    s += face(6, 1, '', '#131920') + vents(40, uy(6) + 8, 400, 28) + '</g>';

    // U7-8 — virtualisation node
    y = uy(7);
    s += face(7, 2, 'projets') + label(40, y + 20, 'pve-01') + '<circle cx="50" cy="' + (y + 52) + '" r="7" fill="#0b0f13" stroke="#3a4552"/>' + liveLed(50, y + 52, '#3fd27a');
    for (var d = 0; d < 8; d++) {
      var dx = 92 + d * 34;
      s += '<rect x="' + dx + '" y="' + (y + 8) + '" width="30" height="70" rx="2" fill="#161d25" stroke="#06090c"/>' +
        '<rect x="' + (dx + 4) + '" y="' + (y + 14) + '' + '" width="22" height="46" fill="url(#pVent)"/>' + led('pve' + d, dx + 15, y + 68, '#3fd27a', 'act');
    }
    s += rj45('pveNic', 384, y + 34) + rj45('pveNic2', 400, y + 34) + '</g>';

    // U9-10 — NAS
    y = uy(9);
    s += face(9, 2, 'projets') + label(40, y + 20, 'nas-01') + liveLed(50, y + 52, '#3fd27a');
    for (var n = 0; n < 4; n++) {
      var nx = 86 + n * 72;
      s += '<rect x="' + nx + '" y="' + (y + 8) + '" width="68" height="70" rx="2" fill="#161d25" stroke="#06090c"/>' +
        '<rect x="' + (nx + 6) + '" y="' + (y + 14) + '" width="56" height="40" fill="url(#pVent)"/>' + led('nas' + n, nx + 34, y + 66, '#39c5cf', 'act');
    }
    s += rj45('nasNic', 384, y + 34) + '</g>';

    // U11 — 1U server
    y = uy(11);
    s += face(11, 1, 'projets') + label(40, y + 26, 'srv-mail') + liveLed(110, y + 22, '#3fd27a');
    for (var m = 0; m < 4; m++) s += '<rect x="' + (140 + m * 54) + '" y="' + (y + 8) + '" width="50" height="28" rx="2" fill="#161d25" stroke="#06090c"/>' + led('mail' + m, 165 + m * 54, y + 31, '#3fd27a', 'act');
    s += rj45('mailNic', 384, y + 17) + '</g>';

    // U12 — KVM console drawer (its tray is a separate 3D element)
    y = uy(12);
    s += face(12, 1, 'profil', '#18202a') + label(40, y + 26, 'kvm-01') + '<rect x="190" y="' + (y + 16) + '" width="100" height="10" rx="5" fill="#2b3540"/>' + liveLed(120, y + 22, '#3fd27a', 'slow') + '</g>';

    // U13-14 — vented blank
    s += face(13, 2, '', '#131920') + vents(40, uy(13) + 10, 400, 64) + '</g>';

    // U15-16 — UPS with its display
    y = uy(15);
    s += face(15, 2, 'formation', '#1a2129') + label(40, y + 20, 'ups-01') +
      '<rect x="60" y="' + (y + 30) + '" width="130" height="44" rx="3" fill="#0c1a10" stroke="#06090c"/>' +
      '<text class="ups-l1" x="70" y="' + (y + 48) + '" font-size="10" fill="#3fd27a">SECTEUR 230V</text>' +
      '<text class="ups-l2" x="70" y="' + (y + 64) + '" font-size="10" fill="#3fd27a">BATT 0%</text>' +
      '<circle cx="220" cy="' + (y + 52) + '" r="8" fill="#0b0f13" stroke="#3a4552"/>' + led('ups', 220, y + 52, '#3fd27a', 'slow') +
      vents(260, y + 12, 180, 64) + rj45('upsOut', 230, y + 72) + '</g>';

    // U17 — PDU, 8 outlets
    y = uy(17);
    s += face(17, 1, 'formation', '#141a21') + label(40, y + 26, 'pdu-01') + led('pdu', 100, y + 22, '#ff5a45', '');
    for (var o = 0; o < 8; o++) {
      var ox = 130 + o * 38;
      ports['pdu' + o] = { x: ox + 12, y: y + 22 };
      s += '<rect x="' + ox + '" y="' + (y + 12) + '" width="24" height="20" rx="3" fill="#06090c" stroke="#3a4552" stroke-width=".7"/>' +
        '<rect x="' + (ox + 6) + '" y="' + (y + 19) + '" width="3" height="6" fill="#1a222b"/><rect x="' + (ox + 15) + '" y="' + (y + 19) + '" width="3" height="6" fill="#1a222b"/>';
    }
    s += '</g>';

    // U18 — vented blank
    s += face(18, 1, '', '#131920') + vents(40, uy(18) + 8, 400, 28) + '</g>';

    var defs = '<defs>' +
      '<linearGradient id="gMetal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46515d"/><stop offset=".5" stop-color="#2c353f"/><stop offset="1" stop-color="#1d242c"/></linearGradient>' +
      '<linearGradient id="gFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3640"/><stop offset="1" stop-color="#191f26"/></linearGradient>' +
      '<linearGradient id="gRail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#151a20"/><stop offset=".5" stop-color="#36414c"/><stop offset="1" stop-color="#141920"/></linearGradient>' +
      '<pattern id="pVent" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#141a21"/><circle cx="3" cy="3" r="1.5" fill="#05070a"/></pattern>' +
      '<filter id="fGlow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '</defs>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="' + SVGNS + '">' + defs + s + '</svg>';
  }

  // ---------- cables ----------
  // Each cable belongs to a section: it plugs in while that section scrolls in.
  function patchPath(a, b) {
    return 'M' + a.x + ' ' + a.y + 'C' + a.x + ' ' + (a.y + 34) + ' ' + b.x + ' ' + (b.y - 46) + ' ' + b.x + ' ' + b.y;
  }
  function lanePath(a, b, lane) { // out to a side lane, along it, back in
    var dir = lane > a.x ? 1 : -1;
    return 'M' + a.x + ' ' + a.y + 'C' + (a.x + 26 * dir) + ' ' + a.y + ' ' + lane + ' ' + (a.y + (b.y < a.y ? -6 : 6)) + ' ' + lane + ' ' + (a.y + (b.y < a.y ? -30 : 30)) +
      'L' + lane + ' ' + (b.y + (b.y < a.y ? 34 : -34)) + 'C' + lane + ' ' + (b.y + (b.y < a.y ? 8 : -8)) + ' ' + b.x + ' ' + (b.y + (b.y < a.y ? 26 : -26)) + ' ' + b.x + ' ' + b.y;
  }
  var cables = [];
  function cable(section, d, color, width, led, extra) {
    cables.push({ section: section, d: d, color: color, width: width, led: led, extra: extra || {} });
  }
  function defineCables() {
    var fam = ['#2f81f7', '#e3b341', '#a371f7', '#f85149', '#3fb950', '#8b949e'];
    // skills: six patch cords, one per family, panel -> switch
    fam.forEach(function (c, i) { cable(1, patchPath(ports['pp' + (1 + i * 2)], ports['sw' + (1 + i * 2)]), c, 4.2, 'sw' + (1 + i * 2), { order: i }); });
    // experiences: fibre uplink switch -> firewall, the packet runs on it
    cable(2, lanePath(ports.sfp1, ports.fwSfp, 446), '#39c5cf', 3, 'sfp1', { route: true });
    // projects: server uplinks -> switch
    cable(3, lanePath(ports.pveNic, ports.sw14, 446), '#2f81f7', 4.2, 'sw14', { order: 0, disks: 'pve' });
    cable(3, lanePath(ports.pveNic2, ports.sw16, 440), '#2f81f7', 4.2, 'sw16', { order: 1 });
    cable(3, lanePath(ports.nasNic, ports.sw18, 434), '#8b949e', 4.2, 'sw18', { order: 2, disks: 'nas' });
    cable(3, lanePath(ports.mailNic, ports.sw20, 428), '#3fb950', 4.2, 'sw20', { order: 3, disks: 'mail' });
    // education: power, UPS -> PDU -> machines
    cable(4, 'M' + ports.upsOut.x + ' ' + ports.upsOut.y + 'C' + ports.upsOut.x + ' ' + (ports.upsOut.y + 30) + ' ' + ports.pdu0.x + ' ' + (ports.pdu0.y - 40) + ' ' + ports.pdu0.x + ' ' + ports.pdu0.y, '#0d1116', 6, 'pdu', { order: 0, stroke: '#2b3540', ups: true });
    [['pdu2', 7, 'pve'], ['pdu3', 9, 'nas'], ['pdu4', 11, 'mail'], ['pdu5', 4, 'sw']].forEach(function (t, i) {
      var a = ports[t[0]], b = { x: 30 + 6 * i, y: uy(t[1]) + 30 };
      cable(4, 'M' + a.x + ' ' + a.y + 'C' + a.x + ' ' + (a.y - 30) + ' ' + (b.x + 10) + ' ' + (a.y - 20) + ' ' + b.x + ' ' + (a.y - 60) + 'L' + b.x + ' ' + b.y, '#0d1116', 5, '', { order: i + 1, stroke: '#2b3540' });
    });
    // contact: WAN out of the top of the rack, toward the Internet
    cable(6, 'M' + ports.fwWan.x + ' ' + ports.fwWan.y + 'C' + ports.fwWan.x + ' ' + (ports.fwWan.y - 20) + ' ' + (ports.fwWan.x + 30) + ' -10 ' + (ports.fwWan.x + 30) + ' -60L' + (ports.fwWan.x + 30) + ' -420', '#e3b341', 3, 'wan', { wan: true });
  }

  function buildCables() {
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="' + SVGNS + '"><defs>' +
      '<filter id="fDrop" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="2" flood-opacity=".75"/></filter>' +
      '<filter id="fPacket" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
    cables.forEach(function (c, i) {
      var edge = c.extra.stroke || 'rgba(0,0,0,.55)';
      s += '<g class="cable" data-i="' + i + '" filter="url(#fDrop)">' +
        '<path class="c-edge" d="' + c.d + '" fill="none" stroke="' + edge + '" stroke-width="' + (c.width + 2) + '" stroke-linecap="round"/>' +
        '<path class="c-core" d="' + c.d + '" fill="none" stroke="' + c.color + '" stroke-width="' + c.width + '" stroke-linecap="round"/>' +
        '<path class="c-shine" d="' + c.d + '" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="' + Math.max(1, c.width / 3) + '" stroke-linecap="round" transform="translate(-' + (c.width / 5) + ' -' + (c.width / 5) + ')"/>' +
        '<g class="c-plug"><rect x="-4.5" y="-8" width="9" height="12" rx="1.5" fill="' + (c.extra.stroke ? '#1a2129' : 'rgba(220,235,245,.85)') + '" stroke="' + c.color + '" stroke-width="1.2"/>' +
        '<rect x="-3" y="-13" width="6" height="6" rx="1" fill="' + c.color + '"/></g></g>';
    });
    s += '<circle class="packet-dot" r="4" fill="#fff" filter="url(#fPacket)" opacity="0"/>';
    s += '<circle class="packet-wan" r="4" fill="#fff8d6" filter="url(#fPacket)" opacity="0"/></svg>';
    return s;
  }

  // ---------- camera: one keyframe per section ----------
  var CAM = [
    { fy: 416, s: 1.0, rx: 8, ry: -24 },   // home: the whole rack
    { fy: 104, s: 2.1, rx: 5, ry: -12 },   // skills: patch panel
    { fy: 110, s: 1.7, rx: 6, ry: 20 },    // experiences: switch -> firewall, seen from the fibre side
    { fy: 390, s: 1.55, rx: 4, ry: -18 },  // projects: servers
    { fy: 700, s: 1.75, rx: -6, ry: -10 }, // education: UPS and PDU
    { fy: 520, s: 1.9, rx: 12, ry: 24 },   // profile: the console tray
    { fy: 160, s: 1.15, rx: 16, ry: -20 }  // contact: top of the rack, WAN going out
  ];

  var rack, rackEls = {}, built = false;
  function buildRack() {
    if (built || !scene) return;
    built = true;
    rack = document.createElement('div');
    rack.className = 'rack';
    rack.innerHTML = '<div class="rack-face rack-back"></div><div class="rack-side rack-left"></div><div class="rack-side rack-right"></div>' +
      '<div class="rack-top"></div><div class="rack-bottom"></div>' +
      '<div class="rack-face rack-front">' + buildFront() + '</div>' +
      '<div class="kvm-tray"><div class="kvm-lid"><div class="kvm-screen"></div></div><div class="kvm-deck"></div></div>';
    scene.appendChild(rack);
    defineCables();
    var layer = document.createElement('div');
    layer.className = 'rack-cables';
    layer.innerHTML = buildCables();
    rack.appendChild(layer);

    // KVM tray sits exactly on U12
    var tray = rack.querySelector('.kvm-tray');
    tray.style.top = (uy(12) / H * 100) + '%';
    tray.style.height = (40 / H * 100) + '%';
    rack.querySelector('.kvm-screen').textContent =
      'kvm-01 login: olivier\n$ systemctl status profil\n● langues   active (FR, EN B2)\n● atouts    active (4)\n● loisirs   active (7)\n$ _';
    rack.querySelector('.kvm-screen').style.whiteSpace = 'pre';

    rackEls.tray = tray;
    rackEls.ups = rack.querySelector('.ups-l2');
    rackEls.packet = rack.querySelector('.packet-dot');
    rackEls.wanPacket = rack.querySelector('.packet-wan');
    rackEls.ledEls = {};
    Array.prototype.forEach.call(rack.querySelectorAll('[data-led]'), function (el) { rackEls.ledEls[el.getAttribute('data-led')] = el; });
    cables.forEach(function (c, i) {
      var g = rack.querySelector('.cable[data-i="' + i + '"]');
      c.g = g;
      c.paths = g.querySelectorAll('path');
      c.plug = g.querySelector('.c-plug');
      c.len = c.paths[1].getTotalLength();
      c.state = -1;
      Array.prototype.forEach.call(c.paths, function (p) { p.style.strokeDasharray = c.len + ' ' + c.len; });
      if (c.extra.route) rackEls.route = c;
      if (c.extra.wan) rackEls.wan = c;
    });

    // devices: hover names them in the log, click goes to their section
    Array.prototype.forEach.call(rack.querySelectorAll('.dev'), function (dev) {
      var target = dev.getAttribute('data-target');
      if (!target) return;
      dev.style.cursor = 'pointer';
      dev.addEventListener('click', function () {
        var el = document.getElementById(target);
        if (el) el.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      });
    });
    sizeRack();
  }

  function sizeRack() {
    if (!rack) return;
    var box = scene.getBoundingClientRect();
    var h = Math.min(box.height * .9, (box.width * .62) * H / W);
    var w = h * W / H;
    rack.style.setProperty('--rh', h + 'px');
    rack.style.setProperty('--rw', w + 'px');
    rack.style.setProperty('--rd', (w * 1.05) + 'px');
    rack.style.marginTop = ((box.height - h) / 2) + 'px';
    rackEls.h = h;
  }

  // ---------- plugging ----------
  function setCable(c, t) {
    t = clamp(t, 0, 1);
    if (Math.abs(t - c.state) < .002) return;
    c.state = t;
    var off = c.len * (1 - t);
    Array.prototype.forEach.call(c.paths, function (p) { p.style.strokeDashoffset = off; });
    c.g.style.opacity = t > 0 ? 1 : 0;
    var path = c.paths[1];
    var at = path.getPointAtLength(c.len * t), back = path.getPointAtLength(Math.max(0, c.len * t - 2));
    var angle = Math.atan2(at.y - back.y, at.x - back.x) * 180 / Math.PI + 90;
    // the plug clicks into place: a little push at the end
    var push = t >= 1 ? 0 : 3;
    c.plug.setAttribute('transform', 'translate(' + at.x + ' ' + (at.y + push) + ') rotate(' + (t >= 1 ? 0 : angle) + ')');
    var ledEl = c.led && rackEls.ledEls[c.led];
    if (ledEl) {
      var on = t >= 1;
      ledEl.setAttribute('fill', on ? leds[c.led].color : '#24303b');
      ledEl.setAttribute('filter', on ? 'url(#fGlow)' : '');
    }
    if (c.extra.disks) {
      Array.prototype.forEach.call(rack.querySelectorAll('[data-led^="' + c.extra.disks + '"]'), function (el) {
        var id = el.getAttribute('data-led');
        el.setAttribute('fill', t >= 1 ? leds[id].color : '#24303b');
        el.setAttribute('filter', t >= 1 ? 'url(#fGlow)' : '');
      });
    }
    if (c.extra.ups && rackEls.ups) rackEls.ups.textContent = 'BATT ' + Math.round(t * 100) + '%';
  }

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

  var cam = { x: 0, y: 0, tx: 0, ty: 0 };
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

  function lerpCam(a, b, t) {
    return { fy: a.fy + (b.fy - a.fy) * t, s: a.s + (b.s - a.s) * t, rx: a.rx + (b.rx - a.rx) * t, ry: a.ry + (b.ry - a.ry) * t };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (isClassic() || document.hidden) return;
    // small screens show the rack once, at the top: fully cabled, no camera travel
    var still = reduceMotion.matches || !wide.matches;
    var s = storyPosition();
    var i = Math.min(sections.length - 1, Math.floor(s)), f = s - i;

    // current section: nav, log line
    if (i !== current) {
      current = i;
      navLinks.forEach(function (link) {
        if (link.getAttribute('href') === '#' + sections[i].id) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      if (logText) logText.textContent = sections[i].getAttribute('data-log') || '';
    }
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.width = (max > 0 ? window.scrollY / max * 100 : 0) + '%';

    if (!rack) return;

    // camera: hold on the section's device, travel to the next one near its end
    var key = still ? CAM[0] : lerpCam(CAM[i], CAM[Math.min(CAM.length - 1, i + 1)], smooth(.55, 1, f));
    cam.x += (cam.tx - cam.x) * .06;
    cam.y += (cam.ty - cam.y) * .06;
    var ty = (.5 - key.fy / H) * rackEls.h * key.s;
    rack.style.transform = 'translateY(' + ty.toFixed(1) + 'px) scale(' + key.s.toFixed(3) + ') rotateX(' +
      (key.rx - (still ? 0 : cam.y * 3)).toFixed(2) + 'deg) rotateY(' + (key.ry + (still ? 0 : cam.x * 6)).toFixed(2) + 'deg)';

    // cables of each section plug in as it arrives (all at once if motion is reduced)
    cables.forEach(function (c) {
      var t = !wide.matches ? 1 : still ? (s >= c.section - .3 ? 1 : 0) : clamp((s - c.section + .25) / .55, 0, 1);
      var order = c.extra.order || 0;
      setCable(c, clamp(t * 1.5 - order * .1, 0, 1));
    });
    sections.forEach(function (section, k) {
      var done = s >= k - .3 + .55;
      if (done && !linked[k]) {
        linked[k] = true;
        section.classList.add('is-linked');
        navLinks.forEach(function (link) { if (link.getAttribute('href') === '#' + section.id) link.classList.add('is-linked'); });
      }
    });

    // experiences: the packet follows the traceroute, in the page and on the fibre
    if (trace) {
      var r = trace.getBoundingClientRect();
      var q = clamp((window.innerHeight * .55 - r.top) / r.height, 0, 1);
      var y = q * trace.clientHeight;
      tracePacket.style.top = y.toFixed(1) + 'px';
      tracePacket.style.opacity = q > 0 && q < 1 ? 1 : .6;
      hops.forEach(function (hop) { hop.classList.toggle('is-hit', still || y >= hop.offsetTop - 4); });
      var route = rackEls.route;
      if (route && route.state >= 1 && q > 0 && q < 1) {
        var pt = route.paths[1].getPointAtLength(route.len * q);
        rackEls.packet.setAttribute('cx', pt.x); rackEls.packet.setAttribute('cy', pt.y);
        rackEls.packet.setAttribute('opacity', 1);
      } else rackEls.packet.setAttribute('opacity', 0);
    }

    // contact: once the WAN is plugged, packets keep leaving for the Internet
    var wan = rackEls.wan;
    if (wan && wan.state >= 1 && !still) {
      var w = (now / 1400) % 1;
      var p2 = wan.paths[1].getPointAtLength(wan.len * w);
      rackEls.wanPacket.setAttribute('cx', p2.x); rackEls.wanPacket.setAttribute('cy', p2.y);
      rackEls.wanPacket.setAttribute('opacity', w < .9 ? 1 : 0);
    } else rackEls.wanPacket.setAttribute('opacity', 0);

    // profile: the console tray slides out
    rackEls.tray.classList.toggle('is-out', !still && s > 4.75 && s < 5.95);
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
    sizeRack();
  }

  function setClassic(on) {
    root.classList.toggle('classic', on);
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(on));
      toggleLabel.textContent = on ? 'Revenir à la baie réseau' : 'Afficher le CV classique';
      toggle.title = toggleLabel.textContent;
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
      setClassic(on);
      savePref(on);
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
