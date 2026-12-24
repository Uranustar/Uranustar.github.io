// Every picture on the page is the same set of stones in another order.
// A shape is a list of [x, y, z, size, kind]. Kinds: 0 green glazed stone, 1 roof clay, 2 lamplight, 3 cream limestone. The house comes first and decides how many stones there are.
export const U = 0.42;
const rnd = (seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646)(20261224);

/** The house. flag: 0 stone, 1 roof, 2 lamplight in a window */
export function house() {
  const out = [], W = 9, D = 7, H = 10; // half width, half depth, wall height, in stones
  const put = (x, y, z, f = 0, s = 1) => out.push([x * U, (y - 9) * U, z * U, U * s, f]);
  const hole = (a, y) => (y >= 4 && y <= 7 && ((a >= -7 && a <= -4) || (a >= 4 && a <= 7)));
  const door = (x, y) => x >= -2 && x <= 2 && (y < 6 || (y === 6 && Math.abs(x) < 2));
  for (let y = 0; y < H + W; y++) {
    const half = y < H ? W : W - (y - H) - 1;
    for (let x = -half; x <= half; x++) for (const z of [-D, D]) {
      const round = y >= H + 1 && Math.hypot(x, y - H - 3) < 1.9;
      if (z === D && door(x, y)) { if (Math.abs(x) < 2 && y < 6) put(x, y, z - 1.2, 2, 0.94); continue; }
      if (hole(x, y) || round) { put(x, y, z * 0.93, 2, 0.94); continue; }
      put(x, y, z);
    }
    if (y < H) for (let z = -D + 1; z < D; z++) for (const x of [-W, W]) {
      if (y >= 4 && y <= 7 && ((z >= -4 && z <= -2) || (z >= 2 && z <= 4))) put(x * 0.95, y, z, 2, 0.94); else put(x, y, z);
    }
  }
  for (let k = 0; k <= W + 1; k++) for (let z = -D - 1; z <= D + 1; z++) for (const sx of k === W + 1 ? [0] : [-1, 1]) {
    put(sx * (W + 1 - k), H + k - 0.2, z, 1, 1.02);
    if (k <= W) put(sx * (W + 0.45 - k), H + k - 0.75, z, 1, 0.9);
  }
  for (let y = 0; y < 5; y++) for (let x = 0; x < 2; x++) for (let z = 0; z < 2; z++) put(4.4 + x, H + W - 4 + y, -3 + z);
  for (let i = 0; i < 26; i++) put((i % 2 ? 1 : -1) * rnd() * 1.6, -0.55, D + 1.6 + i * 0.36, 0, 0.72); // the path to the door
  // small stones that wait inside, and are seen only once the house opens
  while (out.length < 2700) out.push([(rnd() - 0.5) * 5.4, -3 + rnd() * 3.6, (rnd() - 0.5) * 4.6, 0.14 + rnd() * 0.1, rnd() < 0.45 ? 2 : 0, 1]);
  return out;
}

const box = (out, x0, x1, y0, y1, z, s, k = 0) => { for (let x = x0; x <= x1 + 1e-6; x += s) for (let y = y0; y <= y1 + 1e-6; y += s) out.push([x, y, z, s * 0.93, k]); };

/** The house comes apart, and the small stones that waited inside turn out to be its heart. */
export function boom(h, wide) {
  const inner = h.filter((p) => p[5]).length; let n = 0;
  return h.map(([x, y, z, s, f, heart]) => {
    if (heart) { // a heart: a flat curve given some depth
      const i = n++, t = i * 2.39996, r = Math.sqrt((i + 0.5) / inner), k = 0.092 * (wide ? 1 : 0.85);
      return [16 * Math.sin(t) ** 3 * r * k, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r * k + 0.15, (rnd() - 0.5) * 1.5 * (1 - r * 0.8), 0.15, rnd() < 0.7 ? 2 : 1];
    }
    const l = Math.hypot(x, y, z) || 1, a = Math.atan2(y, x) + (rnd() - 0.5) * 0.9, r = 4.6 + rnd() * 9;
    let px = Math.cos(a) * r, py = Math.sin(a) * r * 0.8;
    if (!wide) py = Math.abs(py) * 0.9 + 0.4; // on a phone the words are below
    else if (px > 0 && Math.abs(py) < 3.4) py = (py < 0 ? -1 : 1) * (3.4 + Math.abs(py) * 0.8); // the words stand on this side
    return [px, py, z * 1.9 + (rnd() - 0.5) * 15, s * (0.7 + rnd() * 0.7), f];
  });
}

export function rings() {
  const out = [];
  [[4.7, 0.5, 0.2, 960], [3.5, -0.75, 0.9, 720], [2.4, 1.2, -0.5, 500]].forEach(([R, tx, tz, n]) => {
    for (let i = 0; i < n; i++) {
      const a = (Math.floor(i / 5) / (n / 5)) * Math.PI * 2, k = i % 5;
      let x = Math.cos(a) * (R + (k % 2) * 0.24), y = (k - 2) * 0.2, z = Math.sin(a) * (R + (k % 2) * 0.24);
      [y, z] = [y * Math.cos(tx) - z * Math.sin(tx), y * Math.sin(tx) + z * Math.cos(tx)];
      [x, y] = [x * Math.cos(tz) - y * Math.sin(tz), x * Math.sin(tz) + y * Math.cos(tz)];
      out.push([x, y, z, 0.165, k === 2 ? (i % 35 === 2 ? 2 : 1) : 3]);
    }
  });
  for (let i = 0; i < 260; i++) { const y = 1 - (2 * (i + 0.5)) / 260, r = Math.sqrt(1 - y * y), a = i * 2.39996; out.push([Math.cos(a) * r * 1.15, y * 1.15, Math.sin(a) * r * 1.15, 0.17, 2]); }
  return out;
}

/** Letters: the word is drawn on a small hidden canvas, and every dark spot gets a stone. */
export function word(text, max, wide = 8.6, kind = 3, family = '"IBM Plex Sans Hebrew",Arial,sans-serif') {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  const words = text.trim().split(/\s+/), lines = [];
  // two lines at most, as even as possible
  let best = [text.trim()], score = text.length;
  for (let i = 1; i < words.length; i++) { const two = [words.slice(0, i).join(" "), words.slice(i).join(" ")], m = Math.max(...two.map((t) => t.length)) + 2.5; if (m < score) { score = m; best = two; } }
  lines.push(...best);
  const heb = /[א-ת]/.test(text), font = (n) => (g.font = `700 ${n}px ${family}`);
  font(200); const across = Math.max(...lines.map((l) => g.measureText(l).width)), size = Math.min(560, (200 * 860) / Math.max(1, across));
  c.width = 900; c.height = Math.ceil(size * (1.04 * lines.length + 0.2));
  g.textAlign = "center"; g.textBaseline = "middle"; g.direction = heb ? "rtl" : "ltr"; font(size);
  lines.forEach((l, i) => g.fillText(l, 450, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.04));
  const px = g.getImageData(0, 0, c.width, c.height).data, at = (x, y) => px[(Math.min(c.height - 1, y | 0) * c.width + Math.min(899, x | 0)) * 4 + 3] > 110;
  // the finest grid that still has a stone for every spot, two stones deep
  for (let step = 7; step < 70; step += 1) {
    const spots = [];
    for (let y = step / 2; y < c.height; y += step) for (let x = step / 2; x < 900; x += step) if (at(x, y)) spots.push([x, y]);
    const k = Math.min(wide / 900, 5.4 / c.height), s = step * k, out = [];
    if (spots.length * 2 <= max && s >= 0.125) {
      for (const [x, y] of spots) for (const z of [0.5, -0.5]) out.push([(x - 450) * k, (c.height / 2 - y) * k, z * s, s * 0.96, z < 0 ? 1 : rnd() < 0.05 ? 2 : kind]);
      return out;
    }
  }
  return [];
}

/** A sign over the door: one line, one stone deep, as fine as the number of stones allows. */
export function sign(text, max, kind) {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), font = (n) => (g.font = `700 ${n}px "IBM Plex Sans Hebrew",Arial,sans-serif`);
  font(200); const size = Math.min(215, (200 * 1160) / Math.max(1, g.measureText(text).width));
  c.width = 1200; c.height = Math.ceil(size * 1.25); g.textAlign = "center"; g.textBaseline = "middle"; g.direction = /[א-ת]/.test(text) ? "rtl" : "ltr"; font(size); g.fillText(text, 600, c.height / 2);
  const px = g.getImageData(0, 0, 1200, c.height).data, k = 6.7 / 1200;
  for (let step = 12; step < 60; step++) {
    const out = [], s = step * k;
    for (let y = step / 2; y < c.height; y += step) for (let x = step / 2; x < 1200; x += step) if (px[((y | 0) * 1200 + (x | 0)) * 4 + 3] > 120) out.push([(x - 600) * k, (c.height / 2 - y) * k + 0.14, 7 * U + 0.23 + s / 2, s * 0.96, kind]);
    if (out.length <= max) return out;
  }
  return [];
}

export function site() {
  const out = [];
  [[0, 0, 1.6, 0], [-3.4, 0.5, -0.6, 0.55], [3.4, 0.5, -0.6, -0.55]].forEach(([cx, cy, cz, r]) => {
    const o = [], s = 0.26;
    box(o, -1.55, 1.55, -2.5, 2.5, 0, s, 3); box(o, -1.3, 1.3, 1.9, 2.2, 0.28, s); box(o, -1.3, 1.3, 0.1, 1.2, 0.28, s, 1); box(o, 0.4, 1.3, -2.1, -2.1, 0.28, s, 2); box(o, 0, 1.3, -0.7, -0.7, 0.26, s); box(o, -0.5, 1.3, -1.3, -1.3, 0.26, s);
    for (const [x, y, z, q, f] of o) out.push([x * Math.cos(r) + z * Math.sin(r) + cx, y + cy, z * Math.cos(r) - x * Math.sin(r) + cz, q, f]);
  });
  return out;
}

/** The desk of the team: three piles, and every message is a slab of stones that moves from pile to pile. state: 0 new, 1 in work, 2 done. A slab always keeps the same stones. */
export function dash(state = [0, 0, 1, 2]) {
  const out = [], s = 0.27, kinds = [1, 3, 0], high = [0, 0, 0], at = (n) => (1 - n) * 3.1;
  for (let x = -18; x <= 18; x++) for (let z = -6; z <= 6; z++) out.push([x * s, -3.3, z * s, s * 0.94, 3]);
  for (const n of [0, 1, 2]) for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) out.push([at(n) + (x - 3.5) * s, -3.3 + s, (z - 3.5) * s, s * 0.94, kinds[n]]);
  for (const n of state) {
    const y0 = -3.3 + s * 2.15 + high[n]++ * s * 4.4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) for (let z = 0; z < 7; z++) out.push([at(n) + (x - 3) * s, y0 + y * s, (z - 3) * s, s * 0.94, z === 6 && y === 2 && x > 0 && x < 6 ? 2 : kinds[n]]);
  }
  return out;
}

/** The key of the house, for whoever will live in it. Its head is a small house. */
export function key() {
  const out = [], s = 0.135, c = Math.cos(-0.62), n = Math.sin(-0.62);
  const home = (x, y, t) => (Math.abs(x) < 1.55 - t && y > 0.5 + t && y <= 2.4) || (y > 2.4 && y < 4.4 - t * 1.35 && Math.abs(x) < (4.4 - t * 1.35 - y) * 0.95 + (t ? 0 : 0.05));
  const there = (x, y) => (home(x, y, 0) && !home(x, y, 0.52)) || (Math.abs(x) < 0.27 && y > -4.3 && y <= 0.6) || (x > 0 && ((x < 1.25 && y > -4.1 && y < -3.55) || (x < 0.95 && y > -3.1 && y < -2.55)));
  for (let x = -2.2; x <= 2.2; x += s) for (let y = -4.4; y <= 4.5; y += s) if (there(x, y)) for (let z = -1.5; z <= 1.5; z++) out.push([(x * c - y * n) * 0.92, (x * n + y * c) * 0.92, z * s, s * 0.9, y > 2.4 ? 1 : 2]);
  return out;
}

export function net() {
  const out = [], P = [[0, 0, 0, 1.25], [-3.9, 2.1, 0.6, 0.72], [3.7, 2.4, -0.7, 0.8], [-3.3, -2.5, -0.8, 0.8], [3.8, -2, 1, 0.72], [0.4, 3.7, -1, 0.55], [-0.5, -3.8, 0.8, 0.6]];
  P.forEach(([cx, cy, cz, r]) => { const n = Math.round(r * r * 240); for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996; out.push([cx + Math.cos(a) * q * r, cy + y * r, cz + Math.sin(a) * q * r, 0.2, r > 1 ? 2 : i % 9 ? 0 : 1]); } });
  const link = (a, b, bend) => { for (let i = 0; i < 46; i++) { const t = i / 45, m = Math.sin(t * Math.PI) * bend; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + m, a[2] + (b[2] - a[2]) * t + m * 0.6, 0.11, i % 5 ? 1 : 2]); } };
  P.slice(1).forEach((p, i) => link(P[0], p, i % 2 ? 0.7 : -0.6)); link(P[1], P[5], 0.6); link(P[5], P[2], 0.6); link(P[3], P[6], -0.5); link(P[6], P[4], -0.5);
  return out;
}

/** A thick stone window; the work itself is a picture hung in the middle of it. */
export function portal(w = 7.6, h = 4.22) {
  const out = [], s = 0.3;
  for (let ring = 0; ring < 3; ring++) for (let d = 0; d < 3 - (ring === 2 ? 1 : 0); d++) {
    const a = w / 2 + 0.2 + ring * s, b = h / 2 + 0.2 + ring * s, z = 0.5 - d * s - ring * 0.12;
    for (let x = -a; x <= a + 0.01; x += s) out.push([x, b, z, s * 0.94], [x, -b, z, s * 0.94]);
    for (let y = -b + s; y < b - 0.01; y += s) out.push([-a, y, z, s * 0.94], [a, y, z, s * 0.94]);
  }
  return out;
}

export function stairs() {
  const out = [], s = 0.4;
  for (let k = 0; k < 4; k++) for (let y = 0; y <= k * 3 + 2; y++) for (let x = 0; x < 5; x++) for (let z = 0; z < 7; z++) {
    const shell = y === k * 3 + 2 || x === 0 || x === 4 || z === 0 || z === 6;
    if (shell) out.push([(3.5 - k * 5 + 5 - x) * s, -2.9 + y * s, (z - 3) * s, s * 0.95, y === k * 3 + 2 ? (z === 6 ? 2 : 1) : 0]);
  }
  return out;
}
