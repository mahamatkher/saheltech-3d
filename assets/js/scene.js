// Hero WebGL scene: a field of dune contour lines plus drifting sand.
// Pointer raises the sand under it; press and hold raises the wind (harmattan).
import * as THREE from 'three';

const NOISE = /* glsl */`
  float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
  }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
  float dune(vec2 p, float wind, float hold){
    // long asymmetric dune ridges plus fine ripples
    float ridge = sin(p.x*0.42 + wind*0.6 + fbm(p*0.25)*3.0);
    ridge = pow(ridge*0.5+0.5, 1.6);
    float h = ridge*1.15 + fbm(vec2(p.x*0.22 + wind*0.35, p.y*0.45))*1.4;
    h += sin(p.x*3.2 + p.y*0.8 + wind*3.0)*0.03*(1.0+hold*3.0);
    return h*(1.0 + hold*0.9) - 1.0;
  }
`;

export function initDunes(canvas, { onHold } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    canvas.classList.add('no-webgl');
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const camBase = new THREE.Vector3(0, 3.1, 8.5);
  camera.position.copy(camBase);
  const lookAt = new THREE.Vector3(0, 0, -2.5);

  const small = window.innerWidth < 700;
  const ROWS = small ? 46 : 72;
  const COLS = small ? 140 : 240;
  const X0 = -18, X1 = 18, Z0 = -18, Z1 = 6;

  const uniforms = {
    uWind: { value: 0 },
    uTime: { value: 0 },
    uHold: { value: 0 },
    uMouse: { value: new THREE.Vector2(99, 99) },
    uMouseAmt: { value: 0 },
    uInk: { value: new THREE.Color('#1b1d22') },
    uAccent: { value: new THREE.Color('#2f6bff') },
    uSand: { value: new THREE.Color('#c4802e') },
    uPixel: { value: Math.min(window.devicePixelRatio, 2) },
  };

  // ----- dune lines (one LineSegments draw call)
  const segs = ROWS * (COLS - 1);
  const pos = new Float32Array(segs * 2 * 3);
  const row = new Float32Array(segs * 2);
  let k = 0, r = 0;
  for (let j = 0; j < ROWS; j++) {
    const z = Z0 + (Z1 - Z0) * (j / (ROWS - 1));
    const rv = j / (ROWS - 1);
    for (let i = 0; i < COLS - 1; i++) {
      const xa = X0 + (X1 - X0) * (i / (COLS - 1));
      const xb = X0 + (X1 - X0) * ((i + 1) / (COLS - 1));
      pos[k++] = xa; pos[k++] = 0; pos[k++] = z;
      pos[k++] = xb; pos[k++] = 0; pos[k++] = z;
      row[r++] = rv; row[r++] = rv;
    }
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  lineGeo.setAttribute('aRow', new THREE.BufferAttribute(row, 1));

  const lineMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      ${NOISE}
      uniform float uWind, uTime, uHold, uMouseAmt;
      uniform vec2 uMouse;
      attribute float aRow;
      varying float vRow, vGlow, vCrest, vX;
      void main(){
        vec3 p = position;
        float h = dune(p.xz, uWind, uHold);
        float d = distance(p.xz, uMouse);
        float mound = exp(-d*d*0.35) * 1.35 * uMouseAmt;
        float ring = sin(d*3.2 - uTime*4.0) * exp(-d*0.55) * 0.12 * uMouseAmt;
        p.y = h + mound + ring;
        vGlow = exp(-d*d*0.22) * uMouseAmt;
        vCrest = smoothstep(0.35, 1.3, h);
        vRow = aRow;
        vX = p.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uInk, uAccent, uSand;
      uniform float uHold;
      varying float vRow, vGlow, vCrest, vX;
      void main(){
        float far = smoothstep(0.0, 0.55, vRow);          // fade into the distance
        float near = 1.0 - smoothstep(0.86, 1.0, vRow);   // fade at the bottom edge
        float side = 1.0 - smoothstep(11.0, 17.5, abs(vX));
        vec3 col = mix(uInk, uSand, vCrest*0.35*uHold);
        col = mix(col, uAccent, clamp(vGlow*1.2 + uHold*vCrest*0.7, 0.0, 1.0));
        float a = (0.10 + 0.42*far) * near * side + vGlow*0.55;
        gl_FragColor = vec4(col, a * (0.55 + 0.45*far));
      }
    `,
  });
  scene.add(new THREE.LineSegments(lineGeo, lineMat));

  // ----- drifting sand
  const COUNT = small ? 900 : 2200;
  const sp = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    sp[i * 3] = X0 + Math.random() * (X1 - X0);
    sp[i * 3 + 1] = Math.random();
    sp[i * 3 + 2] = Z0 + Math.random() * (Z1 - Z0);
    seed[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const dustMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      ${NOISE}
      uniform float uWind, uTime, uHold, uPixel;
      attribute float aSeed;
      varying float vA;
      void main(){
        vec3 p = position;
        float span = ${(X1 - X0).toFixed(1)};
        p.x = mod(p.x - ${X0.toFixed(1)} + uWind*(1.5 + aSeed*2.5), span) + ${X0.toFixed(1)};
        float ground = dune(p.xz, uWind, uHold);
        p.y = ground + 0.05 + p.y*(0.25 + uHold*2.2) + sin(uTime*1.3 + aSeed*30.0)*0.08;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.0 + aSeed*1.6) * uPixel * (6.0 / -mv.z);
        float edge = 1.0 - smoothstep(13.0, 18.0, abs(p.x));
        vA = (0.22 + uHold*0.6) * edge * (0.4 + aSeed*0.6);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uSand, uInk;
      uniform float uHold;
      varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float m = smoothstep(0.5, 0.1, length(c));
        gl_FragColor = vec4(mix(uInk, uSand, 0.4 + uHold*0.5), m*vA);
      }
    `,
  });
  scene.add(new THREE.Points(dustGeo, dustMat));

  // ----- pointer
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2);
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  const mouseTarget = new THREE.Vector2(99, 99);
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  let mouseAmtTarget = 0;
  let holding = false, holdVal = 0;

  function onMove(e) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    parallax.tx = ndc.x; parallax.ty = ndc.y;
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, hit)) { mouseTarget.set(hit.x, hit.z); mouseAmtTarget = 1; }
  }
  const onLeave = () => { mouseAmtTarget = 0; holding = false; };
  const onDown = (e) => { if (e.button === 0 || e.pointerType !== 'mouse') holding = true; onMove(e); };
  const onUp = () => { holding = false; };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerleave', onLeave);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('blur', onUp);

  // ----- size
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio, small ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 58 : 42;
    camera.updateProjectionMatrix();
    uniforms.uPixel.value = dpr;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // ----- loop
  let visible = true, scroll = 0, running = true, last = performance.now(), raf = 0;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && running) loop(); }, { threshold: 0 });
  io.observe(canvas);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function loop() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    // hold builds up over ~1.4 s and falls faster
    holdVal += ((holding ? 1 : 0) - holdVal) * (holding ? dt * 1.4 : dt * 2.6);
    if (onHold) onHold(holding ? Math.min(1, holdVal / 0.95) : 0, holding);
    const speed = reduce ? 0.02 : 0.12 + holdVal * 1.6;
    uniforms.uWind.value += dt * speed;
    uniforms.uTime.value += dt;
    uniforms.uHold.value = holdVal;
    uniforms.uMouse.value.lerp(mouseTarget, 1 - Math.pow(0.001, dt));
    uniforms.uMouseAmt.value += (mouseAmtTarget - uniforms.uMouseAmt.value) * Math.min(1, dt * 3);
    parallax.x += (parallax.tx - parallax.x) * Math.min(1, dt * 2);
    parallax.y += (parallax.ty - parallax.y) * Math.min(1, dt * 2);

    camera.position.set(
      camBase.x + parallax.x * 0.6,
      camBase.y + parallax.y * 0.25 + scroll * 2.4 + holdVal * 0.3 * Math.sin(now * 0.02),
      camBase.z - scroll * 3.0
    );
    camera.lookAt(lookAt.x, lookAt.y - scroll * 1.2, lookAt.z);
    renderer.render(scene, camera);
    if (visible && running) raf = requestAnimationFrame(tick);
  }
  // Compile shaders off the main thread where supported, then fade the canvas in,
  // so the page's text paints first.
  const start = () => { loop(); requestAnimationFrame(() => canvas.classList.add('is-ready')); };
  (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(start, start);

  return {
    setScroll(p) { scroll = p; },
    setRunning(v) { running = v; if (v) { last = performance.now(); loop(); } },
  };
}
