// Hand-written WebGL2 renderer for the datacenter scene (no library).
//
// app.js draws every device front in SVG and decides, from the scroll, what
// the scene should look like (camera, door, exploded view, plugged cables...).
// This file only turns that into pixels: the SVG fronts become textures once,
// cables, LEDs and packets are real geometry, and a perspective camera with
// a depth buffer replaces CSS 3D (whose stacked layers flickered and lagged).
//
// World units are the SVG units of app.js: x as in the SVG, y going up
// (y_world = -y_svg), z toward the viewer. The main rack front is at z = D / 2.
(function () {
  'use strict';

  var gl, canvas, cfg, progs = {}, tex = {}, geo = {}, labels = [], ready = false, dirty = true;
  var D, cam = { view: null, proj: null, eye: [0, 0, 1] };
  var DOOR_Z, CABLE_Z, DUCT_Z;

  // ---------- small math ----------
  function mul(a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function ident() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function translate(x, y, z) { var m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; }
  function rotY(deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  function rotX(deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function lookAt(e, t) {
    var z = norm(sub(e, t)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  }
  function perspective(fovy, aspect, near, far, shiftX, shiftY) {
    var f = 1 / Math.tan(fovy / 2);
    // lens shift moves the image centre: the rack sits right of centre (or higher, on a phone) without turning the camera
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, shiftX, shiftY, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
  }
  function transform(m, p) {
    var x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    var z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [x / w, y / w, z / w, w];
  }

  // ---------- shaders ----------
  var VS = '#version 300 es\n' +
    'layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUV;\n' +
    'uniform mat4 uVP, uModel; out vec3 vWorld, vNor; out vec2 vUV;\n' +
    'void main(){ vec4 w = uModel * vec4(aPos, 1.); vWorld = w.xyz; vNor = mat3(uModel) * aNor; vUV = aUV; gl_Position = uVP * w; }';
  // one surface shader: textured fronts, procedural floor / metal, lit, with distance haze
  var FS = '#version 300 es\nprecision highp float;\n' +
    'in vec3 vWorld, vNor; in vec2 vUV; uniform sampler2D uTex; uniform int uMode; uniform vec3 uColor, uEye, uCenter;\n' +
    'uniform float uAlphaCut, uFloorZ, uTile, uAlpha; uniform int uOneSided; out vec4 o;\n' +
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
    'void main(){\n' +
    '  vec3 N = normalize(vNor); vec3 V = normalize(uEye - vWorld); if (dot(N, V) < 0.) N = -N;\n' +
    '  vec4 base = vec4(uColor, 1.);\n' +
    '  if (uMode == 1) { base = texture(uTex, vUV); if (base.a < uAlphaCut) discard; if (uOneSided == 1 && !gl_FrontFacing) base = vec4(.13, .16, .19, 1.); }\n' +
    '  else if (uMode == 2) {\n' +                                   // raised floor: 600 mm tiles, perforated cold aisle
    '    vec2 p = vWorld.xz / uTile; vec2 f = fract(p); float e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * uTile;\n' +
    '    float t = hash(floor(p)); base.rgb = vec3(.17, .19, .22) * (.92 + t * .12);\n' +
    '    if (vWorld.z > uFloorZ && vWorld.z < uFloorZ + 2. * uTile) { vec2 q = fract(vWorld.xz / 18.) - .5; base.rgb *= mix(.45, 1., smoothstep(.16, .24, length(q))); }\n' +
    '    base.rgb = mix(vec3(.02), base.rgb, smoothstep(1., 4., e));\n' +
    '  } else if (uMode == 3) {\n' +                                 // painted sheet metal with a faint grain
    '    float g = hash(floor(vWorld.xy * vec2(.6, 3.)) + floor(vWorld.z * .6)); base.rgb = uColor * (.9 + g * .12);\n' +
    '  }\n' +
    '  vec3 L = normalize(vec3(-.35, .8, .55));\n' +
    '  float diff = max(dot(N, L), 0.), amb = .55 + .25 * N.y;\n' +
    '  vec3 col = base.rgb * (amb + diff * .55);\n' +
    '  if (uMode == 1) col = base.rgb * (.82 + .3 * max(dot(N, normalize(uEye - uCenter)), 0.));\n' + // fronts keep their own drawn shading
    '  float dist = length(vWorld.xz - uCenter.xz); col = mix(col, vec3(.043, .059, .078), smoothstep(1500., 5200., dist));\n' +
    '  o = vec4(col, (uMode == 1 ? base.a : 1.) * uAlpha);\n' +
    '}';
  // cables: ribbons with a round-tube shading, cut at their plugging progress
  var CABLE_VS = '#version 300 es\nlayout(location=0) in vec3 aPos; layout(location=1) in vec2 aSide; uniform mat4 uVP; out vec2 vSide;\n' +
    'void main(){ vSide = aSide; gl_Position = uVP * vec4(aPos, 1.); }';
  var CABLE_FS = '#version 300 es\nprecision highp float; in vec2 vSide; uniform vec3 uColor; uniform float uProgress; out vec4 o;\n' +
    'void main(){ if (vSide.y > uProgress) discard; float s = vSide.x;\n' +
    '  float shade = .55 + .45 * sqrt(max(0., 1. - s * s)) + .35 * smoothstep(.2, .6, -s) * (1. - smoothstep(.6, .95, -s));\n' +
    '  o = vec4(uColor * shade * mix(.25, 1., smoothstep(1., .7, abs(s))), 1.); }';
  // LEDs and packets: soft glowing discs, added on top
  var GLOW_VS = '#version 300 es\nlayout(location=0) in vec3 aPos; layout(location=1) in vec2 aCorner; layout(location=2) in vec4 aColor;\n' +
    'uniform mat4 uVP; uniform float uTime; out vec2 vC; out vec4 vCol;\n' +
    'void main(){ vC = aCorner; vCol = aColor;\n' +
    '  float blink = aColor.a > 1.5 ? step(.25, fract(uTime * (.6 + fract(aPos.x * .13) * 1.4) + fract(aPos.y * .07))) : 1.;\n' +
    '  vCol.a = min(aColor.a, 1.) * blink; gl_Position = uVP * vec4(aPos, 1.); }';
  var GLOW_FS = '#version 300 es\nprecision highp float; in vec2 vC; in vec4 vCol; out vec4 o;\n' +
    'void main(){ float r = length(vC); if (r > 1.) discard; float core = smoothstep(.42, .3, r), halo = (1. - r) * (1. - r);\n' +
    '  o = vec4(vCol.rgb * (core * 1.4 + halo * .9) + vec3(core * .35), 1.) * vCol.a; }';

  function program(vs, fs) {
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var cache = {};
    return { id: p, u: function (n) { return n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n)); } };
  }

  // ---------- geometry ----------
  function mesh(data, stride, layout, mode) {
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW);
    var off = 0;
    layout.forEach(function (n, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); off += n; });
    gl.bindVertexArray(null);
    return { vao: vao, buf: buf, count: data.length / stride, mode: mode || gl.TRIANGLES };
  }
  // a quad in a plane: origin, axis U (width), axis V (height), normal, uv rect
  function quad(out, o, ux, vy, n, uv) {
    var p = function (a, b) { return [o[0] + ux[0] * a + vy[0] * b, o[1] + ux[1] * a + vy[1] * b, o[2] + ux[2] * a + vy[2] * b]; };
    var c = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
    c.forEach(function (k) {
      var q = p(k[0], k[1]);
      out.push(q[0], q[1], q[2], n[0], n[1], n[2], uv[0] + (uv[2] - uv[0]) * k[0], uv[1] + (uv[3] - uv[1]) * k[1]);
    });
  }
  function box(out, x0, y0, z0, x1, y1, z1) {
    quad(out, [x0, y0, z1], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, 1], [0, 0, 1, 1]);
    quad(out, [x1, y0, z0], [x0 - x1, 0, 0], [0, y1 - y0, 0], [0, 0, -1], [0, 0, 1, 1]);
    quad(out, [x0, y0, z0], [0, 0, z1 - z0], [0, y1 - y0, 0], [-1, 0, 0], [0, 0, 1, 1]);
    quad(out, [x1, y0, z1], [0, 0, z0 - z1], [0, y1 - y0, 0], [1, 0, 0], [0, 0, 1, 1]);
    quad(out, [x0, y1, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], [0, 1, 0], [0, 0, 1, 1]);
  }

  // ---------- textures ----------
  function emptyTex() {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 26, 32, 255]));
    return t;
  }
  function upload(t, source) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    dirty = true; // a texture arrived: the scene must be drawn again
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  // An SVG string becomes a texture: rasterised once in an offscreen canvas.
  // Rasterised one at a time (each is a long task): the page never freezes while loading.
  var queue = [], total = 0, loaded = 0;
  function svgTexture(svg, width) {
    var t = emptyTex();
    total++;
    queue.push(function (next) {
      var height = Math.round(width * cfg.H / cfg.VW), img = new Image();
      img.onload = function () {
        if (!gl.isContextLost()) {
          var c = document.createElement('canvas'); c.width = width; c.height = height;
          c.getContext('2d').drawImage(img, 0, 0, width, height);
          upload(t, c);
        }
        loaded++;
        setTimeout(next, 30);
      };
      img.onerror = function () { loaded++; dirty = true; setTimeout(next, 30); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
    return t;
  }
  function runQueue() { var job = queue.shift(); if (job) job(runQueue); }
  function canvasTexture(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = emptyTex(); upload(t, c);
    return { tex: t, canvas: c };
  }
  function wrapSVG(inner) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + cfg.VW + '" height="' + cfg.H + '" viewBox="' + cfg.X0 + ' 0 ' + cfg.VW + ' ' + cfg.H + '">' +
      '<style>text{font-family:ui-monospace,Consolas,"DejaVu Sans Mono",monospace}</style>' + cfg.defs + inner + '</svg>';
  }

  // perforated door: metal with transparent holes, a frame and a swing handle
  function doorCanvas(ctx, w, h) {
    ctx.fillStyle = '#20272f'; ctx.fillRect(0, 0, w, h);
    var g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.04)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    var pitch = w / 70, r = pitch * .42, m = w * .05;
    for (var y = m; y < h - m; y += pitch) for (var x = m + ((Math.round(y / pitch) % 2) * pitch / 2); x < w - m; x += pitch) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#2f3943'; ctx.lineWidth = w * .012; ctx.strokeRect(m * .55, m * .55, w - m * 1.1, h - m * 1.1);
    var hx = w * .9, hy = h * .46, hw = w * .045, hh = h * .1;
    var hg = ctx.createLinearGradient(hx, 0, hx + hw, 0); hg.addColorStop(0, '#9aa6b2'); hg.addColorStop(1, '#3d4752');
    ctx.fillStyle = hg; ctx.fillRect(hx, hy, hw, hh);
    ctx.fillStyle = '#c8a24a'; ctx.beginPath(); ctx.arc(hx + hw / 2, hy + hh * .25, hw * .28, 0, 6.2832); ctx.fill();
  }
  function keysCanvas(ctx, w, h) {
    ctx.fillStyle = '#1e252d'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0b0f13'; ctx.fillRect(w * .06, h * .38, w * .88, h * .5);
    ctx.fillStyle = '#2b333c';
    for (var r = 0; r < 4; r++) for (var c = 0; c < 14; c++) ctx.fillRect(w * .08 + c * w * .061, h * .41 + r * h * .115, w * .052, h * .09);
    ctx.fillStyle = '#101418'; ctx.fillRect(w * .4, h * .1, w * .2, h * .2);
  }
  function drawScreen(ctx, w, h, text) {
    ctx.fillStyle = '#1a2129'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#020406'; ctx.fillRect(w * .04, h * .05, w * .92, h * .9);
    ctx.font = Math.round(h * .068) + 'px ui-monospace, Consolas, monospace';
    ctx.fillStyle = '#3fd27a'; ctx.shadowColor = 'rgba(63,210,122,.7)'; ctx.shadowBlur = h * .02;
    text.split('\n').forEach(function (line, i) { ctx.fillText(line, w * .08, h * (.17 + i * .1)); });
    ctx.shadowBlur = 0;
  }

  // ---------- scene construction ----------
  function build() {
    D = cfg.VW * 1070 / 600;           // a 600 x 1070 mm cabinet
    DOOR_Z = D / 2 + 14; DUCT_Z = D / 2 + 9; CABLE_Z = D / 2 + 5;
    var X0 = cfg.X0, X1 = cfg.X0 + cfg.VW, HH = cfg.H;
    var big = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096);
    var hiW = Math.round(big * cfg.VW / cfg.H), loW = Math.round(hiW * .5);

    tex.frame = svgTexture(wrapSVG(cfg.frame), hiW);
    tex.devices = svgTexture(wrapSVG(cfg.devices), hiW);
    tex.ducts = svgTexture(wrapSVG(cfg.ducts), loW);
    tex.neighbours = cfg.neighbours.map(function (n) { return svgTexture(wrapSVG(cfg.frame + n.svg + cfg.ducts), loW); });
    tex.door = canvasTexture(1024, Math.round(1024 * cfg.H / cfg.VW * .5), doorCanvas).tex;
    tex.keys = canvasTexture(512, 512, keysCanvas).tex;
    tex.screen = canvasTexture(640, 420, function (c, w, h) { drawScreen(c, w, h, ''); });

    // cabinet bodies (sides, top, back) for the main rack and its neighbours
    var bodies = [];
    function cabinet(dx) {
      box(bodies, X0 + dx, -HH, -D / 2, X0 + dx + 4, 0, D / 2);   // left side
      box(bodies, X1 + dx - 4, -HH, -D / 2, X1 + dx, 0, D / 2);   // right side
      box(bodies, X0 + dx, -2, -D / 2, X1 + dx, 0, D / 2);        // top
      box(bodies, X0 + dx, -HH, -D / 2, X1 + dx, 0, -D / 2 + 4);  // back
    }
    cabinet(0);
    cfg.neighbours.forEach(function (n) { cabinet(n.k * (cfg.VW + 4)); });
    geo.bodies = mesh(bodies, 8, [3, 3, 2]);

    // fronts: main frame, neighbour fronts (devices + frame + ducts in one texture)
    var f = []; quad(f, [X0, -HH, D / 2 - 3], [cfg.VW, 0, 0], [0, HH, 0], [0, 0, 1], [0, 1, 1, 0]);
    geo.front = mesh(f, 8, [3, 3, 2]);
    geo.neighbours = cfg.neighbours.map(function (n) {
      var q = []; quad(q, [X0 + n.k * (cfg.VW + 4), -HH, D / 2 - 3], [cfg.VW, 0, 0], [0, HH, 0], [0, 0, 1], [0, 1, 1, 0]);
      return mesh(q, 8, [3, 3, 2]);
    });
    // device layers: each one a slice of the devices texture
    geo.layers = cfg.layers.map(function (l) {
      var y0 = cfg.TOP + (l.u0 - 1) * cfg.U, y1 = cfg.TOP + l.u1 * cfg.U;
      var q = []; quad(q, [X0, -y1, D / 2], [cfg.VW, 0, 0], [0, y1 - y0, 0], [0, 0, 1], [0, y1 / HH, 1, y0 / HH]);
      // the chassis of every device of this slice: what you see when it slides out
      var body = [];
      cfg.boxes.forEach(function (bx) {
        if (bx[0] < l.u0 || bx[0] > l.u1) return;
        var top = -(cfg.TOP + (bx[0] - 1) * cfg.U + 1), bottom = -(cfg.TOP + (bx[0] - 1 + bx[1]) * cfg.U - 1), back = -Math.max(4, bx[2] * D);
        box(body, 26, bottom, back, 454, top, -.6);
        quad(body, [26, bottom, -.6], [428, 0, 0], [0, 0, back + .6], [0, -1, 0], [0, 0, 1, 1]);
      });
      return { mesh: mesh(q, 8, [3, 3, 2]), body: body.length ? mesh(body, 8, [3, 3, 2]) : null, depth: l.depth, label: l.label, y: -(y0 + y1) / 2, kvm: l.kvm, top: -y0 };
    });
    var dq = []; quad(dq, [X0, -HH, 0], [cfg.VW, 0, 0], [0, HH, 0], [0, 0, 1], [0, 1, 1, 0]);
    geo.ducts = mesh(dq, 8, [3, 3, 2]);
    var door = []; quad(door, [0, -HH - 8, 0], [cfg.VW + 12, 0, 0], [0, HH + 16, 0], [0, 0, 1], [0, 1, 1, 0]);
    geo.door = mesh(door, 8, [3, 3, 2]);

    // the room: floor, cable tray over the row, WAN riser
    var fl = []; quad(fl, [-4200, -HH - 1, 3600], [9000, 0, 0], [0, 0, -7600], [0, 1, 0], [0, 0, 1, 1]);
    geo.floor = mesh(fl, 8, [3, 3, 2]);
    var tr = [], ty = 200, tz = -D * .32; // over the back of the row: cables leave the cabinets from the rear
    box(tr, -4200, ty, tz - 130, 4800, ty + 10, tz + 130);
    box(tr, -4200, ty + 10, tz - 130, 4800, ty + 70, tz - 120);
    box(tr, -4200, ty + 10, tz + 120, 4800, ty + 70, tz + 130);
    geo.tray = mesh(tr, 8, [3, 3, 2]);
    var duct = []; box(duct, -4200, ty + 10, tz - 40, 4800, ty + 46, tz + 40);
    geo.duct = mesh(duct, 8, [3, 3, 2]);
    var ub = []; box(ub, 0, 0, 0, 1, 1, 1); quad(ub, [0, 0, 1], [1, 0, 0], [0, 0, -1], [0, -1, 0], [0, 0, 1, 1]);
    geo.unit = mesh(ub, 8, [3, 3, 2]);
    geo.trayY = ty; geo.trayZ = tz;
    geo.racks = [0].concat(cfg.neighbours.map(function (n) { return n.k * (cfg.VW + 4); }));

    // console drawer parts (positioned each frame)
    var deckW = cfg.VW * .78, deckD = D * .45;
    var dk = []; quad(dk, [-deckW / 2, 0, 0], [deckW, 0, 0], [0, 0, -deckD], [0, 1, 0], [0, 1, 1, 0]);
    geo.deck = mesh(dk, 8, [3, 3, 2]); geo.deckD = deckD; geo.deckW = deckW;
    var ld = []; quad(ld, [-deckW / 2, 0, 0], [deckW, 0, 0], [0, deckW * .62, 0], [0, 0, 1], [0, 1, 1, 0]);
    geo.lid = mesh(ld, 8, [3, 3, 2]);

    // cables: ribbons sampled along the SVG paths
    var probe = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    probe.setAttribute('width', '0'); probe.setAttribute('height', '0'); probe.style.position = 'absolute';
    document.body.appendChild(probe);
    geo.cables = cfg.cables.map(function (c, i) {
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', c.d); probe.appendChild(p);
      var len = p.getTotalLength(), n = Math.max(2, Math.ceil(len / 2.5)), pts = [];
      for (var k = 0; k <= n; k++) { var q = p.getPointAtLength(len * k / n); pts.push([q.x, q.y]); }
      var data = [], z = CABLE_Z + (i % 7) * .25, w = c.width / 2;
      for (var j = 0; j < pts.length; j++) {
        var a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
        var tx = b[0] - a[0], ty2 = b[1] - a[1], tl = Math.hypot(tx, ty2) || 1, nx = -ty2 / tl, ny = tx / tl;
        var along = j / n;
        data.push(pts[j][0] + nx * w, -(pts[j][1] + ny * w), z, 1, along);
        data.push(pts[j][0] - nx * w, -(pts[j][1] - ny * w), z, -1, along);
      }
      return { mesh: mesh(data, 5, [3, 2], gl.TRIANGLE_STRIP), pts: pts, color: hex(c.color), plugEnd: !c.noEnd, plugStart: !!c.start, z: z };
    });
    probe.remove();

    // LEDs of the main rack that come alive when their cable is plugged
    geo.ledIds = Object.keys(cfg.leds);
    geo.glow = gl.createBuffer();
    geo.glowVao = gl.createVertexArray();
    gl.bindVertexArray(geo.glowVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, geo.glow);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20);
    gl.bindVertexArray(null);
    geo.plug = gl.createBuffer(); geo.plugVao = gl.createVertexArray();
    gl.bindVertexArray(geo.plugVao); gl.bindBuffer(gl.ARRAY_BUFFER, geo.plug);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    gl.bindVertexArray(null);

    // labels of the exploded view (HTML, placed over the canvas)
    labels = geo.layers.map(function (l) {
      if (!l.label) return null;
      var el = document.createElement('span'); el.className = 'ulabel'; el.textContent = l.label;
      canvas.parentNode.appendChild(el);
      return el;
    });
  }
  function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }

  // ---------- drawing ----------
  function useSurface(vp, eye, center) {
    var p = progs.surface; gl.useProgram(p.id);
    gl.uniformMatrix4fv(p.u('uVP'), false, vp);
    gl.uniform3fv(p.u('uEye'), eye); gl.uniform3fv(p.u('uCenter'), center);
    gl.uniform1f(p.u('uFloorZ'), D / 2 + 20); gl.uniform1f(p.u('uTile'), cfg.VW + 4);
    gl.uniform1i(p.u('uTex'), 0); gl.uniform1i(p.u('uOneSided'), 0); gl.uniform1f(p.u('uAlpha'), 1);
    return p;
  }
  function draw(p, m, model, mode, color, texture, alphaCut) {
    gl.uniformMatrix4fv(p.u('uModel'), false, model || ident());
    gl.uniform1i(p.u('uMode'), mode);
    gl.uniform3fv(p.u('uColor'), color || [1, 1, 1]);
    gl.uniform1f(p.u('uAlphaCut'), alphaCut == null ? .02 : alphaCut);
    if (texture) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture); }
    gl.bindVertexArray(m.vao); gl.drawArrays(m.mode, 0, m.count);
  }

  // Adaptive quality: if frames come too slowly, render fewer pixels; if even
  // that is not enough, give up and let app.js show the flat picture instead.
  // Judged on the average frame time over a few seconds: the short hitches of a fast scroll don't count.
  var quality = 1, avg = 16, slowFor = 0, lastCall = 0;
  function watch(now) {
    var dt = now - lastCall; lastCall = now;
    if (dt > 200) return true;                       // idle or first frame: not a measure
    avg += (dt - avg) * .03;
    slowFor = avg > 45 ? slowFor + dt : 0;
    if (slowFor < 2500) return true;
    slowFor = 0;
    if (quality > .5) { quality -= .25; return true; }
    ready = false;
    canvas.hidden = true;
    labels.forEach(function (el) { if (el) el.hidden = true; });
    if (cfg.onFail) cfg.onFail();
    return false;
  }

  // an axis-aligned block of painted metal (glands, risers, slides)
  function solid(p, x0, y0, z0, x1, y1, z1, color) {
    draw(p, geo.unit, [x1 - x0, 0, 0, 0, 0, y1 - y0, 0, 0, 0, 0, z1 - z0, 0, x0, y0, z0, 1], 3, color);
  }

  var screenText = null;
  function frame(s) {
    if (!ready || !watch(s.time)) return;
    var w = canvas.clientWidth, h = canvas.clientHeight;
    var ratio = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    var pw = Math.max(1, Math.round(w * ratio)), ph = Math.max(1, Math.round(h * ratio));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    gl.viewport(0, 0, pw, ph);

    // camera: orbit around the aimed point, zoom = how much of the screen the rack fills
    var fov = 30 * Math.PI / 180, k = s.cam;
    var dist = (cfg.H / (k.s * .86)) / (2 * Math.tan(fov / 2));
    var target = [240, -k.fy, D / 2]; // orbit around the front of the rack
    var yaw = -k.ry * Math.PI / 180, pitch = k.rx * Math.PI / 180;
    var eye = [target[0] + dist * Math.sin(yaw) * Math.cos(pitch), target[1] + dist * Math.sin(pitch), target[2] + dist * Math.cos(yaw) * Math.cos(pitch)];
    var proj = perspective(fov, w / h, 40, 20000, -k.x * 2, -(k.y || 0) * 2);
    var view = lookAt(eye, target), vp = mul(proj, view);
    cam.vp = vp; cam.eye = eye; cam.w = w; cam.h = h;

    gl.clearColor(.043, .059, .078, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    dirty = false;

    var center = [240, -cfg.H / 2, 0];
    var p = useSurface(vp, eye, center);
    draw(p, geo.floor, null, 2, [1, 1, 1]);
    draw(p, geo.bodies, null, 3, [.11, .14, .17]);
    draw(p, geo.tray, null, 3, [.29, .34, .4]);
    draw(p, geo.duct, null, 3, [.89, .7, .25]);
    draw(p, geo.front, null, 1, null, tex.frame);
    geo.neighbours.forEach(function (m, i) { draw(p, m, null, 1, null, tex.neighbours[i]); });

    // device layers (exploded view, console drawer)
    var dz = cfg.VW * .55;
    geo.layers.forEach(function (l, i) {
      var z = s.explode * l.depth * dz + (l.kvm ? s.drawer * (geo.deckD + 80) : 0); // the whole tray leaves the rack: the lifted screen (leaning back) stays in front of the servers
      if (l.body) draw(p, l.body, translate(0, 0, D / 2 + z), 3, [.2, .23, .27]);
      draw(p, l.mesh, translate(0, 0, z), 1, null, tex.devices, .5);
      var el = labels[i];
      if (el) {
        var sp = transform(vp, [cfg.X0 + cfg.VW + 20, l.y, D / 2 + z]);
        el.style.transform = 'translate(' + ((sp[0] * .5 + .5) * w).toFixed(1) + 'px,' + ((-sp[1] * .5 + .5) * h).toFixed(1) + 'px) translateY(-50%)';
        el.style.opacity = s.explode > .5 ? 1 : 0;
      }
      if (l.kvm) {
        // the drawer: keyboard deck on top of the unit, screen hinged at the back of the deck
        var front = D / 2 + z, deckY = l.y, cx = 240;
        if (s.drawer > .01) {
          draw(p, geo.deck, translate(cx, deckY, front), 1, null, tex.keys, .5);
          // telescopic slides, from inside the cabinet to the back of the tray
          [-1, 1].forEach(function (side) {
            var rx = cx + side * (geo.deckW / 2 + 4);
            solid(p, rx - 3, deckY - 5, D / 2 - 300, rx + 3, deckY + 1, front - 4, [.55, .6, .66]);
          });
          var lidM = mul(translate(cx, deckY + 1, front - geo.deckD), rotX(90 - s.lid * 96)); // folded on the keys, then lifted
          if (s.screenText !== screenText) {
            screenText = s.screenText;
            drawScreen(tex.screen.canvas.getContext('2d'), tex.screen.canvas.width, tex.screen.canvas.height, screenText);
            upload(tex.screen.tex, tex.screen.canvas);
          }
          gl.uniform1i(p.u('uOneSided'), 1);
          draw(p, geo.lid, lidM, 1, null, tex.screen.tex, .5);
          gl.uniform1i(p.u('uOneSided'), 0);
        }
      }
    });

    // roof: every cabinet has its brush gland, and its fibre rises from it into
    // the yellow trunk of the tray; ours rises once the WAN is plugged
    var top = geo.trayY + 28, tz = geo.trayZ;
    geo.racks.forEach(function (dx, k) {
      var x = cfg.entryX + dx, t = k === 0 ? s.riser : 1;
      solid(p, x - 46, 0, tz - 24, x + 46, 3, tz + 24, [.05, .06, .07]);      // gland plate
      solid(p, x - 38, 3, tz - 12, x + 38, 4.5, tz + 12, [.13, .14, .16]);    // brush
      if (t <= 0) return;
      solid(p, x - 10, 3, tz - 10, x + 10, 12, tz + 10, [.6, .46, .14]);      // collar
      solid(p, x - 6, 12, tz - 6, x + 6, 12 + (top - 12) * t, tz + 6, [.89, .7, .25]);
    });

    // cables
    var cp = progs.cable; gl.useProgram(cp.id);
    gl.uniformMatrix4fv(cp.u('uVP'), false, vp);
    var plugs = [];
    geo.cables.forEach(function (c, i) {
      var t = s.cables[i] || 0;
      if (t <= 0 || s.explode > .02) return;
      gl.uniform3fv(cp.u('uColor'), c.color);
      gl.uniform1f(cp.u('uProgress'), t);
      gl.bindVertexArray(c.mesh.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, c.mesh.count);
      var end = c.pts[Math.min(c.pts.length - 1, Math.round(t * (c.pts.length - 1)))];
      if (c.plugEnd) plugs.push([end[0], end[1] + (t < 1 ? 3 : 0), c.z + .3, c.color]);
      if (c.plugStart) plugs.push([c.pts[0][0], c.pts[0][1], c.z + .3, c.color]);
    });
    // plugs: small light boots with the cable's colour on the latch
    if (plugs.length) {
      var pd = [];
      plugs.forEach(function (q) {
        quad(pd, [q[0] - 4.3, -(q[1] + 3.5), q[2]], [8.6, 0, 0], [0, 11, 0], [0, 0, 1], [0, 0, 1, 1]);
      });
      gl.useProgram(progs.surface.id);
      gl.bindBuffer(gl.ARRAY_BUFFER, geo.plug); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pd), gl.DYNAMIC_DRAW);
      gl.uniformMatrix4fv(p.u('uModel'), false, ident()); gl.uniform1i(p.u('uMode'), 0); gl.uniform3fv(p.u('uColor'), [.88, .93, .96]);
      gl.bindVertexArray(geo.plugVao); gl.drawArrays(gl.TRIANGLES, 0, pd.length / 8);
    }

    // ducts over the cables, then doors
    gl.useProgram(progs.surface.id);
    draw(p, geo.ducts, translate(0, 0, DUCT_Z), 1, null, tex.ducts, .5);
    var doorM = mul(translate(cfg.X0 - 6, 0, DOOR_Z), rotY(-90 * s.door)); // hinged on the left, opens toward the aisle
    // perforations are blended, not cut: from afar they average out to a see-through mesh
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    cfg.neighbours.forEach(function (n) { draw(p, geo.door, translate(cfg.X0 - 6 + n.k * (cfg.VW + 4), 0, DOOR_Z), 1, null, tex.door, .02); });
    if (s.doorOpacity > .01) { // fades away (hiding it at once made it jump)
      gl.uniform1f(p.u('uAlpha'), s.doorOpacity);
      draw(p, geo.door, doorM, 1, null, tex.door, .02);
      gl.uniform1f(p.u('uAlpha'), 1);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);

    // glows: plugged LEDs, packets
    var gd = [];
    function glow(x, y, z, size, col, a) {
      [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (c) {
        gd.push(x + c[0] * size, -y + c[1] * size, z, c[0], c[1], col[0], col[1], col[2], a);
      });
    }
    if (s.explode < .02) {
      geo.ledIds.forEach(function (id) {
        if (!s.leds[id]) return;
        var l = cfg.leds[id]; glow(l.x, l.y, D / 2 + 1.2, 4.5, hex(l.color), l.blink ? 2 : 1);
      });
    }
    (s.packets || []).forEach(function (pk) { glow(pk.x, pk.y, pk.z == null ? CABLE_Z + 2 : pk.z, 9, pk.color || [1, 1, 1], 1); });
    if (gd.length) {
      var g = progs.glow; gl.useProgram(g.id);
      gl.uniformMatrix4fv(g.u('uVP'), false, vp); gl.uniform1f(g.u('uTime'), s.time / 1000);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      gl.bindBuffer(gl.ARRAY_BUFFER, geo.glow); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gd), gl.DYNAMIC_DRAW);
      gl.bindVertexArray(geo.glowVao); gl.drawArrays(gl.TRIANGLES, 0, gd.length / 9);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
  }

  // a point on the path of cable i (SVG units), for packets
  function along(i, t) {
    var pts = geo.cables[i].pts, f = Math.max(0, Math.min(1, t)) * (pts.length - 1), a = pts[Math.floor(f)], b = pts[Math.ceil(f)], k = f - Math.floor(f);
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k };
  }

  // which U of the main rack is under the pointer (null if none)
  function pick(clientX, clientY) {
    if (!cam.vp) return null;
    var r = canvas.getBoundingClientRect();
    var nx = (clientX - r.left) / r.width * 2 - 1, ny = -((clientY - r.top) / r.height * 2 - 1);
    // ray through the pixel, intersected with the front plane: solve by bisection on depth
    var inv = invert(cam.vp);
    var a = transform(inv, [nx, ny, -1]), b = transform(inv, [nx, ny, 1]);
    var dz = b[2] - a[2];
    if (Math.abs(dz) < 1e-6) return null;
    var t = (D / 2 - a[2]) / dz, x = a[0] + (b[0] - a[0]) * t, y = -(a[1] + (b[1] - a[1]) * t);
    if (x < 0 || x > 480 || y < cfg.TOP || y > cfg.TOP + 42 * cfg.U) return null;
    return Math.floor((y - cfg.TOP) / cfg.U) + 1;
  }
  function invert(m) {
    var inv = new Float32Array(16), det;
    inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
    inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
    inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
    inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
    inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
    inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
    inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
    inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
    inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
    inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
    inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
    inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
    inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
    inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
    inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
    inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
    det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
    for (var i = 0; i < 16; i++) inv[i] /= det || 1;
    return inv;
  }

  window.RACK3D = {
    // config: { X0, VW, H, TOP, U, defs, frame, devices, ducts, neighbours: [{k, svg}], layers, cables, leds, entryX }
    init: function (container, config) {
      cfg = config;
      canvas = document.createElement('canvas');
      canvas.className = 'rack-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      try {
        // no GPU (software rendering): refused, the flat picture is better there
        gl = canvas.getContext('webgl2', { antialias: true, alpha: false, failIfMajorPerformanceCaveat: true });
        if (!gl) return false;
        container.appendChild(canvas);
        progs.surface = program(VS, FS);
        progs.cable = program(CABLE_VS, CABLE_FS);
        progs.glow = program(GLOW_VS, GLOW_FS);
        build();
        runQueue();
      } catch (e) {
        if (window.console) console.error('Rack renderer disabled:', e.message);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        return false;
      }
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; });
      ready = true;
      return true;
    },
    frame: frame,
    along: along,
    pick: pick,
    depth: function () { return D; },
    trayHeight: function () { return geo.trayY + 28; },
    trayDepth: function () { return geo.trayZ; },
    progress: function () { return total ? loaded / total : 1; }, // textures ready (0..1)
    dirty: function () { return dirty; }
  };
})();
