/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */
// Hero WebGL scene: a field of dune contour lines plus drifting sand.
// Pointer raises the sand under it; press and hold raises the wind (harmattan).
// Plain WebGL, no library, so it stays a few KB.
// Where the browser allows it, this file runs in a background thread (a worker drawing on an
// OffscreenCanvas), so starting the graphics never freezes the page. Otherwise main.js loads
// it on the page itself. Either way the page sends it the pointer, size, visibility and scroll.

const NOISE = `
  float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
  }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
  float dune(vec2 p, float wind, float hold){
    float ridge = sin(p.x*0.42 + wind*0.6 + fbm(p*0.25)*3.0);
    ridge = pow(ridge*0.5+0.5, 1.6);
    float h = ridge*1.15 + fbm(vec2(p.x*0.22 + wind*0.35, p.y*0.45))*1.4;
    h += sin(p.x*3.2 + p.y*0.8 + wind*3.0)*0.03*(1.0+hold*3.0);
    return h*(1.0 + hold*0.9) - 1.0;
  }
`;
const HEAD = 'precision highp float;\nuniform mat4 uView, uProj;\nuniform float uWind, uTime, uHold, uMouseAmt, uPixel;\nuniform vec2 uMouse;\n';

const LINE_VS = HEAD + NOISE + `
  attribute vec3 position; attribute float aRow;
  varying float vRow, vGlow, vCrest, vX, vHold;
  void main(){
    vec3 p = position;
    vHold = uHold;
    float h = dune(p.xz, uWind, uHold);
    float d = distance(p.xz, uMouse);
    p.y = h + exp(-d*d*0.35)*1.35*uMouseAmt + sin(d*3.2 - uTime*4.0)*exp(-d*0.55)*0.12*uMouseAmt;
    vGlow = exp(-d*d*0.22) * uMouseAmt;
    vCrest = smoothstep(0.35, 1.3, h);
    vRow = aRow; vX = p.x;
    gl_Position = uProj * uView * vec4(p, 1.0);
  }`;
const LINE_FS = `precision mediump float;
  uniform vec3 uInk, uAccent, uSand;
  varying float vRow, vGlow, vCrest, vX, vHold;
  void main(){
    float uHold = vHold;
    float far = smoothstep(0.0, 0.55, vRow);
    float near = 1.0 - smoothstep(0.86, 1.0, vRow);
    float side = 1.0 - smoothstep(11.0, 17.5, abs(vX));
    vec3 col = mix(uInk, uSand, vCrest*0.35*uHold);
    col = mix(col, uAccent, clamp(vGlow*1.2 + uHold*vCrest*0.7, 0.0, 1.0));
    float a = (0.10 + 0.42*far) * near * side + vGlow*0.55;
    gl_FragColor = vec4(col, a * (0.55 + 0.45*far));
  }`;
const DUST_VS = HEAD + NOISE + `
  attribute vec3 position; attribute float aSeed;
  varying float vA, vHold;
  void main(){
    vec3 p = position;
    vHold = uHold;
    p.x = mod(p.x + 18.0 + uWind*(1.5 + aSeed*2.5), 36.0) - 18.0;
    p.y = dune(p.xz, uWind, uHold) + 0.05 + p.y*(0.25 + uHold*2.2) + sin(uTime*1.3 + aSeed*30.0)*0.08;
    vec4 mv = uView * vec4(p, 1.0);
    gl_Position = uProj * mv;
    gl_PointSize = (1.0 + aSeed*1.6) * uPixel * (6.0 / -mv.z);
    vA = (0.22 + uHold*0.6) * (1.0 - smoothstep(13.0, 18.0, abs(p.x))) * (0.4 + aSeed*0.6);
  }`;
const DUST_FS = `precision mediump float;
  uniform vec3 uSand, uInk;
  varying float vA, vHold;
  void main(){
    float uHold = vHold;
    float m = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(mix(uInk, uSand, 0.4 + uHold*0.5), m*vA);
  }`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function createDunes(canvas, { small, reduce, onHold, onReady, onFail }) {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) { onFail('no WebGL'); return null; }

  const ROWS = small ? 40 : 72, COLS = small ? 120 : 240;
  const X0 = -18, X1 = 18, Z0 = -18, Z1 = 6;

  // ----- programs (compiled in parallel where the browser allows)
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  }
  const progs = [program(LINE_VS, LINE_FS), program(DUST_VS, DUST_FS)];

  // ----- geometry
  const segs = ROWS * (COLS - 1);
  const lp = new Float32Array(segs * 6), lr = new Float32Array(segs * 2);
  let k = 0, r = 0;
  for (let j = 0; j < ROWS; j++) {
    const z = Z0 + (Z1 - Z0) * (j / (ROWS - 1)), rv = j / (ROWS - 1);
    for (let i = 0; i < COLS - 1; i++) {
      lp[k++] = X0 + (X1 - X0) * (i / (COLS - 1)); lp[k++] = 0; lp[k++] = z;
      lp[k++] = X0 + (X1 - X0) * ((i + 1) / (COLS - 1)); lp[k++] = 0; lp[k++] = z;
      lr[r++] = rv; lr[r++] = rv;
    }
  }
  const COUNT = small ? 700 : 2200;
  const dp = new Float32Array(COUNT * 3), ds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    dp[i * 3] = X0 + Math.random() * (X1 - X0); dp[i * 3 + 1] = Math.random(); dp[i * 3 + 2] = Z0 + Math.random() * (Z1 - Z0);
    ds[i] = Math.random();
  }
  const buf = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
  const meshes = [
    { prog: progs[0], mode: gl.LINES, count: segs * 2, attrs: [['position', buf(lp), 3], ['aRow', buf(lr), 1]] },
    { prog: progs[1], mode: gl.POINTS, count: COUNT, attrs: [['position', buf(dp), 3], ['aSeed', buf(ds), 1]] },
  ];

  const U = {
    uInk: hex('#1b1d22'), uAccent: hex('#2f6bff'), uSand: hex('#c4802e'),
    uWind: 0, uTime: 0, uHold: 0, uMouseAmt: 0, uMouse: [99, 99], uPixel: 1, uView: null, uProj: null,
  };
  function setUniforms(p) {
    for (const [name, v] of Object.entries(U)) {
      const loc = gl.getUniformLocation(p, name);
      if (!loc || v === null) continue;
      if (typeof v === 'number') gl.uniform1f(loc, v);
      else if (v.length === 2) gl.uniform2fv(loc, v);
      else if (v.length === 3) gl.uniform3fv(loc, v);
      else gl.uniformMatrix4fv(loc, false, v);
    }
  }

  // ----- camera
  const cam = { fov: 42, aspect: 1, eye: [0, 3.1, 8.5], target: [0, 0, -2.5] };
  function matrices() {
    const f = 1 / Math.tan((cam.fov * Math.PI) / 360), n = 0.1, fa = 100;
    U.uProj = new Float32Array([f / cam.aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, (2 * fa * n) / (n - fa), 0]);
    const z = norm(sub(cam.eye, cam.target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), e = cam.eye;
    U.uView = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
    return { x, y, z };
  }

  // ----- pointer (-1..1 across the canvas): cast a ray from the camera onto the sand plane (y = 0.2)
  const mouseTarget = [99, 99], par = { x: 0, y: 0, tx: 0, ty: 0 };
  let basis = matrices(), mouseAmtTarget = 0, holding = false, holdVal = 0, sentHold = [0, false];
  function move(nx, ny) {
    par.tx = nx; par.ty = ny;
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const dir = norm([0, 1, 2].map((i) => -basis.z[i] + basis.x[i] * nx * t * cam.aspect + basis.y[i] * ny * t));
    if (dir[1] < -1e-4) {
      const s = (0.2 - cam.eye[1]) / dir[1];
      mouseTarget[0] = cam.eye[0] + dir[0] * s; mouseTarget[1] = cam.eye[2] + dir[2] * s; mouseAmtTarget = 1;
    }
  }

  // ----- size (CSS pixels and the screen's pixel ratio)
  function resize(w, h, ratio) {
    if (!w || !h) return;
    const dpr = Math.min(ratio || 1, small ? 1.5 : 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    cam.aspect = w / h; cam.fov = w / h < 0.8 ? 58 : 42; U.uPixel = dpr;
  }

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  // ----- loop (paused when the hero is off screen); workers have their own animation frames
  const frame = globalThis.requestAnimationFrame ? (f) => globalThis.requestAnimationFrame(f) : (f) => setTimeout(() => f(performance.now()), 16);
  let visible = true, scroll = 0, last = performance.now(), raf = 0, started = false;
  const loop = () => { if (raf) return; last = performance.now(); raf = frame(tick); };

  function tick(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    holdVal += ((holding ? 1 : 0) - holdVal) * (holding ? dt * 1.4 : dt * 2.6);
    // hold progress for the cursor ring, sent only when it changes
    const hp = holding ? Math.round(Math.min(1, holdVal / 0.95) * 100) / 100 : 0;
    if (hp !== sentHold[0] || holding !== sentHold[1]) { sentHold = [hp, holding]; onHold(hp, holding); }
    U.uWind += dt * (reduce ? 0.02 : 0.12 + holdVal * 1.6);
    U.uTime += dt; U.uHold = holdVal;
    const m = 1 - Math.pow(0.001, dt);
    U.uMouse = [U.uMouse[0] + (mouseTarget[0] - U.uMouse[0]) * m, U.uMouse[1] + (mouseTarget[1] - U.uMouse[1]) * m];
    U.uMouseAmt += (mouseAmtTarget - U.uMouseAmt) * Math.min(1, dt * 3);
    par.x += (par.tx - par.x) * Math.min(1, dt * 2); par.y += (par.ty - par.y) * Math.min(1, dt * 2);
    cam.eye = [par.x * 0.6, 3.1 + par.y * 0.25 + scroll * 2.4 + holdVal * 0.3 * Math.sin(now * 0.02), 8.5 - scroll * 3];
    cam.target = [0, -scroll * 1.2, -2.5];
    basis = matrices();

    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const mesh of meshes) {
      gl.useProgram(mesh.prog);
      setUniforms(mesh.prog);
      for (const [name, b, size] of mesh.attrs) {
        const loc = gl.getAttribLocation(mesh.prog, name);
        if (loc < 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      }
      gl.drawArrays(mesh.mode, 0, mesh.count);
      for (const [name] of mesh.attrs) { const loc = gl.getAttribLocation(mesh.prog, name); if (loc >= 0) gl.disableVertexAttribArray(loc); }
    }
    if (visible) raf = frame(tick);
  }

  // Start once the shaders are ready (compiled in the background), then let the page fade the canvas in.
  const ready = () => progs.every((p) => !ext || gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR));
  (function wait() {
    if (!ready()) return setTimeout(wait, 16);
    const bad = progs.find((p) => !gl.getProgramParameter(p, gl.LINK_STATUS));
    if (bad) { onFail(gl.getProgramInfoLog(bad)); return; }
    started = true;
    if (visible) loop();
    onReady();
  })();

  return {
    move,
    down(nx, ny, primary) { if (primary) holding = true; move(nx, ny); },
    up() { holding = false; },
    leave() { mouseAmtTarget = 0; holding = false; },
    resize,
    visible(v) { visible = v; if (v && started) loop(); },
    setScroll(p) { scroll = p; },
  };
}

// In a worker: the page sends the canvas first, then pointer, size, visibility and scroll updates.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let dunes = null;
  self.onmessage = ({ data: m }) => {
    if (m.type === 'init') {
      dunes = createDunes(m.canvas, {
        small: m.small,
        reduce: m.reduce,
        onHold: (p, holding) => self.postMessage({ type: 'hold', p, holding }),
        onReady: () => self.postMessage({ type: 'ready' }),
        onFail: (why) => self.postMessage({ type: 'fail', why: String(why || '') }),
      });
      if (dunes) dunes.resize(m.w, m.h, m.dpr);
    } else if (dunes && typeof dunes[m.type] === 'function') {
      dunes[m.type](...(m.args || []));
    }
  };
}
