/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */
// The home page's dunes: a still drawing (SVG) that build.mjs writes into site/assets/img/.
// Until 2026-12-19 the dunes were a live WebGL scene (src/js/scene.js, in the git history). It kept the
// graphics chip and the processor busy for as long as the home page was open: on a laptop about 56 MB
// more memory than without it, and about half of one processor core. This drawing is the same scene in
// its first seconds (same sand formula, camera, shading and fading), drawn once like any picture.
// Two drawings, framed the way the scene framed them:
//   dunes-wide.svg  heroes wider than tall: the scene's 42° lens, drawn 2.4:1. A narrower hero shows its
//                   middle (CSS background-size: cover), exactly what the scene's camera showed.
//   dunes-tall.svg  heroes narrower than 4:5: the scene's 58° lens and its phone setting (40 lines).
// Matching the scene:
// - The sand formula is the scene's shader code with every step rounded to 32 bits, as graphics chips
//   compute: it magnifies tiny rounding differences, so 64-bit JavaScript gives different dunes. Checked
//   against a graphics chip (2026-12-19): all but 17 of 4800 heights (phone grid) and 41 of 17280 (wide)
//   within 0.02.
// - The scene blended its canvas so that a line showed at its opacity squared (0.42 showed as 0.18), in a
//   near-black ink: the drawing uses those squared values.
// - Its drifting sand grains showed at 5% at most, too faint to see: the drawing leaves them out.

// ---------- the sand: the scene's shader functions, rounded to 32 bits at every step ----------
const r = Math.fround;
const fract = (x) => r(x - Math.floor(x));
const mix = (a, b, t) => r(a + r(r(b - a) * t));
const K = [r(123.34), r(456.21), r(45.32)];
function hash(x, y) {
  let px = fract(r(x * K[0])), py = fract(r(y * K[1]));
  const d = r(r(px * r(px + K[2])) + r(py * r(py + K[2])));
  px = r(px + d); py = r(py + d);
  return fract(r(px * py));
}
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = r(x - ix), fy = r(y - iy);
  const ux = r(fx * r(fx * r(3 - r(2 * fx)))), uy = r(fy * r(fy * r(3 - r(2 * fy))));
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), ux), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy);
}
function fbm(x, y) {
  let v = 0, a = 0.5;
  for (let i = 0; i < 4; i++) { v = r(v + r(a * noise(x, y))); x = r(x * r(2.03)); y = r(y * r(2.03)); a *= 0.5; }
  return v;
}
// height of the sand at (x, z) for an amount of wind (the scene's dune(), nobody holding)
function dune(x, z, w) {
  x = r(x); z = r(z);
  const s = r(Math.sin(r(r(r(x * r(0.42)) + r(w * r(0.6))) + r(fbm(r(x * 0.25), r(z * 0.25)) * 3))));
  const ridge = r(Math.pow(r(r(s * 0.5) + 0.5), 1.6));
  const f2 = fbm(r(r(x * r(0.22)) + r(w * r(0.35))), r(z * r(0.45)));
  const s2 = r(Math.sin(r(r(r(x * r(3.2)) + r(z * r(0.8))) + r(w * 3))));
  return r(r(r(r(ridge * r(1.15)) + r(f2 * r(1.4))) + r(s2 * r(0.03))) - 1);
}
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- the scene's camera at rest (top of the page, pointer away) ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function camera(fov, W, H) {
  const eye = [0, 3.1, 8.5], target = [0, 0, -2.5];
  const z = norm(sub(eye, target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  const f = 1 / Math.tan((fov * Math.PI) / 360), aspect = W / H;
  // a point of the scene -> its place in the drawing (y down)
  return (p) => {
    const d = sub(p, eye), depth = -dot(z, d);
    return [((f / aspect) * dot(x, d) / depth + 1) / 2 * W, (1 - (f * dot(y, d)) / depth) / 2 * H];
  };
}

// ---------- writing it small ----------
const num = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.');
const join = (ns) => ns.reduce((s, n, i) => s + (i && !n.startsWith('-') ? ' ' : '') + n, '');
// fewer points where a line is nearly straight (Ramer-Douglas-Peucker), staying within eps of it
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = pts[a], [bx, by] = pts[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let far = -1, dmax = eps;
    for (let i = a + 1; i < b; i++) {
      const dd = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
      if (dd > dmax) { dmax = dd; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((p, i) => keep[i]);
}
// one line, in relative steps between rounded positions (so the rounding never adds up), rounded to `step`
function pathData(pts, step) {
  const p = pts.map(([x, y]) => [Math.round(x / step) * step, Math.round(y / step) * step]), steps = [];
  for (let i = 1; i < p.length; i++) steps.push(num(p[i][0] - p[i - 1][0]), num(p[i][1] - p[i - 1][1]));
  return 'M' + join([num(p[0][0]), num(p[0][1])]) + 'l' + join(steps);
}

// ---------- the drawing ----------
const INK = '#0b0c0e';   // the scene's ink (#1b1d22) as its blending showed it
// line width and strength, matched to screenshots of the scene (2026-12-19: same amount of grey, lines as
// wide; laptop 1440x900, phone 390x844 at 2x). step: what the points are rounded to; eps: how far a point left
// out may be from the line (in drawing units: about one screen pixel on the wide drawing). Compared on a 2x
// laptop and a 3x phone with finer settings (0.1/0.35): no visible difference, and 54 KB instead of 87 KB
const LOOK = { wide: { width: 1.3, strength: 1.06, step: 1, eps: 0.6 }, tall: { width: 1.4, strength: 0.74, step: 0.25, eps: 0.4 } };
const WIND = 0.25;       // the scene's wind two seconds in, when the dunes had just faded in
// Both ends of every line fade out (beyond x = 11, gone at 17.5), squared like the rest. The fade's steps fall
// at the same places on every row, so all rows share this one gradient and give only where it starts and ends
// (a row's dunes shift those places by under 1% of its width: nothing to see)
const FADE = '<linearGradient id="f" gradientUnits="userSpaceOnUse">' + [-17.5, -15.9, -14.2, -12.6, -11, 11, 12.6, 14.2, 15.9, 17.5].map((x) => {
  const side = 1 - smoothstep(11, 17.5, Math.abs(x));
  return `<stop offset="${Math.round(((x + 17.5) / 35) * 1000) / 1000}" stop-color="${INK}" stop-opacity="${Math.round(side * side * 100) / 100}"/>`;
}).join('') + '</linearGradient>';

export function dunesSVG(tall) {
  const W = tall ? 800 : 2400, H = 1000, ROWS = tall ? 40 : 72, COLS = tall ? 120 : 240;
  const X0 = -18, X1 = 18, Z0 = -18, Z1 = 6;
  const view = camera(tall ? 58 : 42, W, H), look = LOOK[tall ? 'tall' : 'wide'];
  const inside = ([x, y]) => x > -W * 0.02 && x < W * 1.02 && y > -H * 0.04 && y < H * 1.04;
  const defs = [], lines = [];
  // one line per row of sand, back to front: faint at the far back, darker towards the middle, fading
  // out at the front edge and at both ends (the scene's fragment shader, nobody pointing or holding)
  for (let j = 0; j < ROWS; j++) {
    const z = Z0 + (Z1 - Z0) * (j / (ROWS - 1)), row = j / (ROWS - 1);
    const far = smoothstep(0, 0.55, row), near = 1 - smoothstep(0.86, 1, row);
    const alpha = (0.1 + 0.42 * far) * near * (0.55 + 0.45 * far), shown = Math.min(1, alpha * alpha * look.strength);
    if (shown < 0.002) continue;
    const pts = [];
    for (let i = 0; i < COLS; i++) { const x = X0 + (X1 - X0) * (i / (COLS - 1)); pts.push(view([x, dune(x, z, WIND), z])); }
    // only what shows, plus one point either side so a line runs off the edge
    const runs = [];
    let run = [];
    pts.forEach((p, i) => {
      if (inside(p) || (pts[i - 1] && inside(pts[i - 1])) || (pts[i + 1] && inside(pts[i + 1]))) run.push(p);
      else if (run.length) { runs.push(run); run = []; }
    });
    if (run.length) runs.push(run);
    const kept = runs.filter((rn) => rn.length > 1).map((rn) => simplify(rn, look.eps));
    if (!kept.length) continue;
    // the fading ends (FADE), from where x = -17.5 shows on this row to where x = 17.5 does
    const at = (x) => view([x, dune(x, z, WIND), z])[0];
    defs.push(`<linearGradient id="r${j}" xlink:href="#f" x1="${num(at(-17.5))}" x2="${num(at(17.5))}"/>`);
    lines.push(`<path stroke="url(#r${j})" stroke-opacity="${Math.round(shown * 1000) / 1000}" d="${kept.map((k) => pathData(k, look.step)).join('')}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`
    + `<defs>${FADE}${defs.join('')}</defs>`
    + `<g fill="none" stroke-width="${look.width}" stroke-linejoin="round">${lines.join('')}</g>`
    + '</svg>\n';
}
