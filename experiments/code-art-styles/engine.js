// Puppet engine: every character is code. One drawing, three render treatments.
// No url(#), <mask>, <pattern>, <filter> or gradients (docs/09 §3: they rendered
// blank sheets on real devices). Everything is plain paths and transforms.
const NS = 'http://www.w3.org/2000/svg';
const el = (name, attrs = {}) => {
  const node = document.createElementNS(NS, name);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  return node;
};
const f = (n) => n.toFixed(1);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rad = (deg) => (deg * Math.PI) / 180;

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ell = (cx, cy, rx, ry = rx) =>
  `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`;

const probe = el('path');
// Walks M/L/C segments so every authored anchor survives: tips stay sharp.
function sampleAnchored(d, step) {
  const tokens = d.match(/[MLCZ]|-?[\d.]+/g);
  const pts = [];
  let i = 0, cur = null, start = null, cmd = null;
  const num = () => parseFloat(tokens[i++]);
  const walk = (at) => {
    let length = 0, prev = at(0);
    for (let k = 1; k <= 12; k++) {
      const q = at(k / 12);
      length += Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      prev = q;
    }
    const n = Math.max(1, Math.round(length / step));
    for (let k = 0; k < n; k++) pts.push(at(k / n));
  };
  while (i < tokens.length) {
    if (/[MLCZ]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'M') {
      cur = start = [num(), num()];
      cmd = 'L';
    } else if (cmd === 'L') {
      const a = cur, b = [num(), num()];
      walk((t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
      cur = b;
    } else if (cmd === 'C') {
      const a = cur, c1 = [num(), num()], c2 = [num(), num()], b = [num(), num()];
      walk((t) => {
        const u = 1 - t;
        return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * b[k]);
      });
      cur = b;
    } else if (cmd === 'Z') {
      if (Math.hypot(cur[0] - start[0], cur[1] - start[1]) > 0.5) {
        const a = cur, b = start;
        walk((t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
      }
      cur = start;
    }
  }
  if (!/Z\s*$/.test(d)) pts.push(cur);
  return pts;
}
function samplePath(d, step) {
  if (!/[^MLCZ\d\s.,-]/.test(d)) return sampleAnchored(d, step);
  probe.setAttribute('d', d);
  const length = probe.getTotalLength();
  const n = Math.max(10, Math.round(length / step));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p = probe.getPointAtLength((length * i) / n);
    pts.push([p.x, p.y]);
  }
  return pts;
}
function smoothClosed(p) {
  const n = p.length;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + 'Z';
}
function smoothOpen(p) {
  const n = p.length;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], e = p[Math.min(i + 2, n - 1)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
}
const polyline = (p, closed) =>
  'M' + p.map((q) => `${f(q[0])} ${f(q[1])}`).join('L') + (closed ? 'Z' : '');

// Periodic low-frequency noise: closed outlines stay closed without a seam.
function wobble(pts, amp, seed, closed) {
  const rand = seeded(seed);
  const n = pts.length;
  const waves = [2, 3, 5].map((h) => [h, rand() * 6.28, (rand() - 0.5) * 2, (rand() - 0.5) * 2]);
  return pts.map((p, i) => {
    let dx = 0, dy = 0;
    const u = closed ? i / n : i / Math.max(1, n - 1);
    for (const [h, ph, wx, wy] of waves) {
      const s = Math.sin(6.283 * h * u + ph) / (h * 0.55);
      dx += s * wx;
      dy += s * wy;
    }
    return [p[0] + dx * amp, p[1] + dy * amp];
  });
}

// A tapered tube along a spine, the shape behind tentacles, necks and the dolphin.
function spine({ x, y, a, L, n = 18, bend = 0, curl = 0, tipCurl = 0, sway = 0, t = 0, ph = 0 }) {
  const pts = [[x, y]];
  let px = x, py = y;
  for (let i = 1; i <= n; i++) {
    const s = i / n;
    const tip = Math.max(0, (s - 0.3) / 0.7);
    const th = a + bend * s + curl * s * s * s + tipCurl * Math.pow(tip, 1.35) + sway * Math.sin(t + ph + s * 3.2) * s;
    px += (Math.cos(th) * L) / n;
    py += (Math.sin(th) * L) / n;
    pts.push([px, py]);
  }
  return pts;
}
function tangentAt(pts, i) {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}
function tubeEdges(pts, widthAt) {
  const left = [], right = [];
  pts.forEach((p, i) => {
    const th = tangentAt(pts, i);
    const w = widthAt(i / (pts.length - 1));
    const nx = Math.sin(th), ny = -Math.cos(th);
    left.push([p[0] + nx * w, p[1] + ny * w]);
    right.push([p[0] - nx * w, p[1] - ny * w]);
  });
  return { left, right };
}

// One drawing API, three treatments.
class Puppet {
  constructor(style, parent, palette, seed = 7) {
    this.style = style;
    this.root = el('g');
    parent.append(this.root);
    this.parts = new Map();
    this.dynamic = new Map();
    this.boil = [];
    this.eyes = [];
    this.seed = seed;
    this.palette = palette;
    for (const k in palette) this.root.style.setProperty('--' + k, palette[k]);
    const mode = STYLES[style];
    this.sw = mode.outline;
    this.mis = mode.misregister;
  }
  color(key) {
    return key[0] === '#' || key.startsWith('rgb') ? key : `var(--${key})`;
  }
  mount(node, part) {
    let parent = this.into || this.root;
    if (part) {
      let path = '';
      for (const piece of part.split('/')) {
        path = path ? `${path}/${piece}` : piece;
        const wrap = el('g');
        if (!this.parts.has(piece)) this.parts.set(piece, []);
        this.parts.get(piece).push(wrap);
        parent.append(wrap);
        parent = wrap;
      }
    }
    parent.append(node);
    return node;
  }
  shape(d, { part, closed = true, attrs = {}, css = {}, amp, step, fixed } = {}) {
    const node = el('path', attrs);
    for (const k in css) node.style[k] = css[k];
    if (typeof d === 'function') {
      if (!this.dynamic.has(d)) this.dynamic.set(d, []);
      this.dynamic.get(d).push(node);
    } else if (fixed) {
      node.setAttribute('d', d);
    } else if (this.style === 'papel') {
      const pts = wobble(samplePath(d, step || 9), 0.55, this.seed++, closed);
      node.setAttribute('d', polyline(pts, closed));
    } else if (this.style === 'trazo') {
      const base = samplePath(d, step || 11);
      const frames = [0, 1, 2].map(() => {
        const pts = wobble(base, amp ?? 1.5, this.seed++, closed);
        return closed ? smoothClosed(pts) : smoothOpen(pts);
      });
      node.setAttribute('d', frames[0]);
      this.boil.push({ node, frames });
    } else {
      node.setAttribute('d', d);
    }
    return this.mount(node, part);
  }
  // Shapes in one cluster share a single merged outline.
  cluster(shapes) {
    const list = shapes.filter(Boolean);
    if (this.style === 'gomita') {
      for (const s of list) this.shape(s.d, { part: s.part, css: { fill: 'var(--ink)', stroke: 'var(--ink)', strokeWidth: s.sw || this.sw, strokeLinejoin: 'round', strokeLinecap: 'round' } });
      for (const s of list) this.shape(s.d, { part: s.part, css: { fill: this.color(s.c) } });
    } else if (this.style === 'papel') {
      for (const s of list) this.shape(s.d, { part: s.part, attrs: { transform: 'translate(3 6)' }, css: { fill: 'rgba(16,28,24,.3)' } });
      for (const s of list) this.shape(s.d, { part: s.part, css: { fill: this.color(s.c) } });
    } else {
      for (const s of list) this.shape(s.d, { part: s.part, css: { fill: 'none', stroke: 'var(--ink)', strokeWidth: s.sw || this.sw, strokeLinejoin: 'round', strokeLinecap: 'round' } });
      for (const s of list) this.shape(s.d, { part: s.part, css: { fill: 'var(--paper)' } });
      // One blend group, so overlapping shapes of a cluster never darken each other.
      const ink = el('g', { transform: `translate(${this.mis})` });
      ink.style.mixBlendMode = 'multiply';
      this.root.append(ink);
      this.into = ink;
      for (const s of list) this.shape(s.d, { part: s.part, amp: 2.4, css: { fill: this.color(s.c) } });
      this.into = null;
    }
  }
  flat(d, c, { part, solid, step, fixed } = {}) {
    const css = { fill: this.color(c) };
    const attrs = {};
    if (this.style === 'trazo' && !solid) {
      css.mixBlendMode = 'multiply';
      attrs.transform = 'translate(3 2)';
    }
    return this.shape(d, { part, css, attrs, step: step || (this.style === 'papel' ? 9 : 7), amp: 0.8, fixed });
  }
  line(d, { part, w = 8, c = 'ink', closed = false } = {}) {
    const width = this.style === 'trazo' ? w * 0.62 : this.style === 'papel' ? w * 0.85 : w;
    return this.shape(d, {
      part, closed, amp: 0.9, step: 8,
      css: { fill: 'none', stroke: this.color(c), strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' },
    });
  }
  // Lines that change every frame, such as mouths: fill and stroke share one colour.
  mouth(fn, { part, c = 'ink', w = 8 } = {}) {
    const width = this.style === 'trazo' ? w * 0.62 : w * 0.85;
    return this.shape(fn, { part, css: { fill: this.color(c), stroke: this.color(c), strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' } });
  }
  eye(name, cx, cy, r, { part, ry = r } = {}) {
    const lid = part ? `${part}/${name}` : name;
    const pupil = `${lid}/${name}P`;
    if (this.style === 'gomita') {
      this.cluster([{ d: ell(cx, cy, r, ry), c: '#ffffff', part: lid, sw: Math.max(8, r * 0.5) }]);
      this.flat(ell(cx, cy, r * 0.62), 'ink', { part: pupil, solid: true });
      this.flat(ell(cx - r * 0.2, cy - r * 0.26, r * 0.2), '#ffffff', { part: pupil, solid: true });
    } else if (this.style === 'papel') {
      this.flat(ell(cx, cy, r, ry), '#ffffff', { part: lid, solid: true, step: 5 });
      this.flat(ell(cx, cy, r * 0.74, ry * 0.76), 'ink', { part: pupil, solid: true, step: 4 });
      this.flat(ell(cx + r * 0.24, cy - ry * 0.3, r * 0.24), '#ffffff', { part: pupil, solid: true, step: 3 });
    } else {
      this.shape(ell(cx, cy, r, ry), { part: lid, amp: 0.6, step: 6, css: { fill: '#ffffff', stroke: 'var(--ink)', strokeWidth: 4.5 } });
      this.flat(ell(cx, cy, r * 0.5), 'ink', { part: pupil, solid: true, step: 5 });
    }
    this.eyes.push({ lid: name, pupil: `${name}P`, cx, cy, r });
  }
  set(part, { x = 0, y = 0, r = 0, sx = 1, sy = 1, ox = 0, oy = 0 } = {}) {
    const list = this.parts.get(part);
    if (!list) return;
    const value = `translate(${f(x + ox)} ${f(y + oy)})rotate(${f(r)})scale(${sx.toFixed(3)} ${sy.toFixed(3)})translate(${f(-ox)} ${f(-oy)})`;
    for (const g of list) g.setAttribute('transform', value);
  }
  visible(part, on) {
    for (const g of this.parts.get(part) || []) g.style.display = on ? '' : 'none';
  }
  opacity(part, v) {
    for (const g of this.parts.get(part) || []) g.style.opacity = v;
  }
  // A tube returned as a path, drawn in the current treatment.
  tubePath(pts, widthAt, tick = 0) {
    const { left, right } = tubeEdges(pts, widthAt);
    const last = pts[pts.length - 1];
    const th = tangentAt(pts, pts.length - 1);
    const tipW = widthAt(1);
    const cap = [-1.1, -0.55, 0, 0.55, 1.1].map((da) => [last[0] + Math.cos(th + da) * tipW, last[1] + Math.sin(th + da) * tipW]);
    const loop = [...left, ...cap, ...right.reverse()];
    if (this.style === 'papel') return polyline(loop, true);
    if (this.style === 'trazo') {
      return smoothClosed(loop.map((p, i) => [p[0] + Math.sin(i * 2.1 + tick * 1.7) * 0.8, p[1] + Math.cos(i * 1.3 + tick * 2.3) * 0.8]));
    }
    return smoothClosed(loop);
  }
}

// Shared motion: one set of moods drives every character.
const ACTIONS = { wave: 2.4, cheer: 2.2, scare: 1.3, sad: 2.6, sleep: 3.2 };
class Actor {
  constructor(svgParent, name, style, { seed = 7, palette } = {}) {
    this.name = name;
    this.style = style;
    this.holder = el('g');
    svgParent.append(this.holder);
    const pal = { ink: STYLES[style].ink, paper: STYLES[style].paper, ...PALETTES[style][name], ...palette };
    this.puppet = new Puppet(style, this.holder, pal, seed);
    this.update = CHARACTERS[name](this.puppet, this);
    this.acts = { wave: 0, cheer: 0, scare: 0, sad: 0, sleep: 0 };
    this.until = {};
    this.lookAt = [0, 0];
    this.look = [0, 0];
    this.nextBlink = Math.random() * 3;
    this.blink = 0;
    this.boilAt = 0;
    this.boilFrame = 0;
    this.last = 0;
    this.phase = Math.random() * 6;
    this.t = this.phase;
    this.visible = true;
  }
  act(name, seconds) {
    this.until[name] = this.t + (seconds ?? ACTIONS[name]);
  }
  hold(name, on) {
    this.until[name] = on ? Infinity : 0;
  }
  tick(now, calm) {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    this.last = now;
    this.t += calm ? 0 : dt;
    const t = this.t;
    const ease = 1 - Math.exp(-dt * 9);
    for (const k in this.acts) {
      const goal = t < (this.until[k] || 0) ? 1 : 0;
      this.acts[k] += (goal - this.acts[k]) * (calm ? 1 : ease);
    }
    const a = this.acts;
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.blinkAt = t;
      this.nextBlink = 1.8 + Math.random() * 3;
    }
    const sinceBlink = this.blinkAt == null ? 9 : t - this.blinkAt;
    const blink = sinceBlink < 0.14 && !calm ? 1 : 0;
    this.look[0] += (this.lookAt[0] - this.look[0]) * (1 - Math.exp(-dt * 12));
    this.look[1] += (this.lookAt[1] - this.look[1]) * (1 - Math.exp(-dt * 12));

    const hop = Math.abs(Math.sin(t * 7.5));
    const pose = {
      t, a, look: this.look,
      breath: calm ? 0 : Math.sin(t * 2),
      smile: 1 + a.cheer * 0.25 - a.sad * 1.9 - a.scare * 0.9 - a.sleep * 0.6,
      open: clamp(a.cheer * 0.95 + a.wave * 0.5 + a.scare * 0.55, 0, 1),
      brow: a.sad * 1 + a.scare * 0.7,
      hop,
    };
    const p = this.puppet;
    const lid = clamp(1 - blink - a.sleep * 0.92 - a.sad * 0.25, 0.08, 1) * (1 + a.scare * 0.18);
    const wide = 1 + a.scare * 0.14;
    for (const e of p.eyes) {
      p.set(e.lid, { ox: e.cx, oy: e.cy, sx: wide, sy: lid });
      const reach = e.r * 0.34 * (1 - a.scare * 0.3);
      p.set(e.pupil, { x: this.look[0] * reach, y: this.look[1] * reach + a.sad * e.r * 0.15, ox: e.cx, oy: e.cy, sx: 1 - a.scare * 0.3, sy: 1 - a.scare * 0.3 });
    }
    this.update(pose);

    const jump = -hop * 34 * a.cheer;
    const shake = Math.sin(t * 46) * 2.6 * a.scare;
    const stretch = 1 + 0.018 * pose.breath + (hop - 0.5) * 0.09 * a.cheer + a.scare * 0.05 - a.sad * 0.05 - a.sleep * 0.05;
    const squeeze = 1 / stretch;
    p.root.setAttribute('transform', `translate(${f(200 + shake)} ${f(380 + jump + a.sad * 4)})rotate(${f(Math.sin(t * 7.5) * 4 * a.cheer + a.sleep * 3)})scale(${squeeze.toFixed(3)} ${stretch.toFixed(3)})translate(-200 -380)`);

    for (const [fn, nodes] of p.dynamic) {
      const d = fn(pose);
      for (const n of nodes) n.setAttribute('d', d);
    }
    if (now - this.boilAt > 140) {
      this.boilAt = now;
      this.boilFrame = (this.boilFrame + 1) % 3;
      if (!calm) for (const b of p.boil) b.node.setAttribute('d', b.frames[this.boilFrame]);
    }
  }
}
