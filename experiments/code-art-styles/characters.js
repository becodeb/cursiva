// The characters: geometry and rig only. The look comes from Puppet's treatment.
const STYLES = {
  gomita: { label: 'Gomita', outline: 17, misregister: '0 0', ink: '#1a1a1a', paper: '#ffffff' },
  papel: { label: 'Papel recortado', outline: 0, misregister: '0 0', ink: '#1a2226', paper: '#ffffff' },
  trazo: { label: 'Trazo vivo', outline: 8, misregister: '7 6', ink: '#1a1a1a', paper: '#fffdf8' },
};

const PALETTES = {
  gomita: {
    pulpo: { body: '#ff6a2b', shade: '#e04d12', cream: '#fbe4b0', creamD: '#e0c78e', goldD: '#d9951c', green: '#58a862', greenD: '#2d6f40', blue: '#9adcf5', gold: '#f8b92f', pink: '#ffa48e' },
    pato: { body: '#ffd21f', shade: '#f5ac00', light: '#ffe25e', beak: '#ff8a1e', beakD: '#ea6f12', mouthIn: '#a8341c', pink: '#ffae8c' },
    oveja: { wool: '#ffffff', woolD: '#d9dee3', face: '#2c2c30', light: '#eadfd0', pink: '#e98d94' },
    delfin: { body: '#6f8fb5', shade: '#50709a', belly: '#e8f1f7', pink: '#f4a9a8' },
    erizo: { body: '#a77045', shade: '#7c4f2c', face: '#f6d2a6', pink: '#f29b86', feet: '#c78e5f' },
  },
  papel: {
    pulpo: { body: '#f7682c', shade: '#d04a17', cream: '#f8e8bf', creamD: '#e3cd97', goldD: '#d9951c', green: '#3e9a7f', greenD: '#14534b', blue: '#a7e0da', gold: '#f4b638', pink: '#ffa68c' },
    pato: { body: '#fbcd2f', shade: '#f2a91f', light: '#fde27a', beak: '#f47a2a', beakD: '#d85c1b', mouthIn: '#8d2c17', pink: '#f9a98a' },
    oveja: { wool: '#fbf5e8', woolD: '#dfd4bd', face: '#22282c', light: '#f4e6cd', pink: '#e88d7f' },
    delfin: { body: '#86b3d9', shade: '#5a8bbb', belly: '#f3f4e6', pink: '#f4a491' },
    erizo: { body: '#99592e', shade: '#6f3d1c', face: '#f7d6a6', pink: '#ef8f73', feet: '#c88a55' },
  },
  trazo: {
    pulpo: { body: '#ff7a59', shade: '#ef5a3c', cream: '#ffe9a8', creamD: '#e8cf8a', goldD: '#f0b52e', green: '#67c28f', greenD: '#3f9c6d', blue: '#a5dcf7', gold: '#ffd24d', pink: '#ffb3a6' },
    pato: { body: '#ffdd47', shade: '#ffbf2e', light: '#fff0a0', beak: '#ff8a4c', beakD: '#f4703a', mouthIn: '#c8432a', pink: '#ffb3a6' },
    oveja: { wool: '#f4efe6', woolD: '#d7d7e8', face: '#7f7a94', light: '#ffffff', pink: '#ffb3a6' },
    delfin: { body: '#7fb7e8', shade: '#5a97d6', belly: '#fffdf8', pink: '#ffb3a6' },
    erizo: { body: '#d89a63', shade: '#b47842', face: '#ffe2b8', pink: '#ffb3a6', feet: '#e8b585' },
  },
};

// Same mouth for everyone: smile can go negative, open grows the lower lip.
const mouthPath = (cx, cy, w) => (pose) => {
  // Sampled edges instead of two curves, so a smile can morph into a shaky line.
  const fear = pose.a.scare;
  const width = w * (1 + fear * 0.2);
  const open = pose.open * (1 - fear);
  const steps = 8;
  const top = [], low = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const arc = 4 * u * (1 - u) * 0.5;
    const shake = fear * Math.sin(u * 12.57 + pose.t * 16) * w * 0.26 * Math.sin(u * Math.PI);
    const y = cy + pose.smile * (1 - fear) * w * 0.55 * arc + shake;
    const x = cx - width + 2 * width * u;
    top.push([x, y]);
    low.push([x, y + open * w * 1.15 * arc]);
  }
  return smoothClosed([...top, ...low.slice(1, -1).reverse()]);
};
const browPath = (x1, y1, x2, y2, side) => (pose) => {
  // x2/y2 is the inner end: it only ever rises, a lowered inner end reads as anger.
  const dy = pose.brow * 11 * side;
  const lift = pose.a.scare * 10;
  const ax = x1, ay = y1 + dy - lift, bx = x2, by = y2 - dy - lift;
  // The arch relaxes to a straight line with fear; same commands, so it morphs smoothly.
  const midY = (ay + by) / 2 - 9 * (1 - pose.a.scare);
  return `M${f(ax)} ${f(ay)}Q${f((ax + bx) / 2)} ${f(midY)} ${f(bx)} ${f(by)}`;
};

const CHARACTERS = {
  pulpo(p) {
    const width = (s) => lerp(21, 8.5, Math.pow(s, 0.85));
    let tick = 0;
    // Drawn back to front: [base x, base y, heading, length, tip curl, phase, colour]
    const pairs = [
      [222, 268, 56, 172, 3.3, 3.6, 'shade'],
      [228, 250, 30, 146, 3.9, 2.0, 'body'],
      [209, 280, 84, 134, 2.8, 0.9, 'body'],
    ];
    const armFn = ([x, y, heading, L, curl, ph], sign) => (pose) =>
      p.tubePath(
        spine({
          x: sign < 0 ? x : 400 - x, y, a: rad((sign < 0 ? heading : 180 - heading) + sign * pose.a.cheer * 24),
          L, n: 30, tipCurl: sign * curl, sway: 0.16, t: pose.t * 1.5, ph: ph + (sign < 0 ? 0 : 1.3),
        }),
        width, tick
      );
    // The top pair carries the gestures: the left one greets, the right one holds things.
    let lensTip = [320, 150];
    const armHolding = (pose) => {
      const raise = Math.max(pose.a.cheer, 0);
      const pts = spine({
        x: 234, y: 206, a: rad(2 - raise * 34), L: 136, n: 30, tipCurl: -3.7,
        sway: 0.14 + raise * 0.3, t: pose.t * (1.4 + raise * 4), ph: 0.6,
      });
      lensTip = pts[20];
      return p.tubePath(pts, width, tick);
    };
    const armGreeting = (pose) => {
      const wave = pose.a.wave, raise = Math.max(wave, pose.a.cheer);
      return p.tubePath(
        spine({
          x: 166, y: 206, a: rad(166 + raise * 12), L: 196, n: 30, bend: 0.75, tipCurl: 2.9,
          sway: 0.14 + wave * 0.55, t: pose.t * (1.4 + wave * 6.4), ph: 2.4,
        }),
        width, tick
      );
    };
    const arms = pairs.flatMap((def) => [
      { d: armFn(def, -1), c: def[6] },
      { d: armFn(def, 1), c: def[6] },
    ]);
    arms.splice(4, 0, { d: armHolding, c: 'body' }, { d: armGreeting, c: 'body' });
    const belly = { d: ell(200, 238, 50, 46), c: 'body' };
    const head = { d: 'M200 26C252 26 284 66 284 112C284 156 248 200 200 200C152 200 116 156 116 112C116 66 148 26 200 26Z', c: 'body', part: 'head' };

    // Every arm is its own piece; only paper also lifts the head off the body.
    const stacked = p.style === 'papel';
    arms.forEach((arm) => p.cluster([arm]));
    if (stacked) p.cluster([belly]);
    else p.cluster([belly, head]);

    p.cluster([
      stacked && { d: 'M164 206L178 206L176 176L160 180Z', c: 'green', part: 'apron', sw: 11 },
      stacked && { d: 'M236 206L222 206L224 176L240 180Z', c: 'green', part: 'apron', sw: 11 },
      { d: 'M160 204L240 204C242 230 250 262 260 290C226 300 174 300 140 290C150 262 158 230 160 204Z', c: 'cream', part: 'apron' },
    ]);
    const pocket = 'M174 236L226 236C230 236 232 238 232 242L229 264C227 272 173 272 171 264L168 242C168 238 170 236 174 236Z';
    if (stacked) p.flat(pocket, 'green', { part: 'apron' });
    else p.cluster([{ d: pocket, c: 'green', part: 'apron', sw: 11 }]);
    p.line('M176 246C190 249 210 249 224 246', { part: 'apron', w: 4, c: 'greenD' });
    p.flat(ell(170, 216, 6), 'gold', { part: 'apron', solid: true });
    p.flat(ell(230, 216, 6), 'gold', { part: 'apron', solid: true });

    if (stacked) p.cluster([head]);
    p.flat(ell(146, 154, 14, 9), 'pink', { part: 'head' });
    p.flat(ell(254, 154, 14, 9), 'pink', { part: 'head' });
    p.eye('eyeL', 166, 124, 23, { part: 'head', ry: 25 });
    p.eye('eyeR', 234, 124, 23, { part: 'head', ry: 25 });
    p.line(browPath(144, 98, 180, 94, 1), { part: 'head/brows', w: 8 });
    p.line(browPath(256, 98, 220, 94, 1), { part: 'head/brows', w: 8 });
    p.mouth(mouthPath(200, 162, 15), { part: 'head' });

    // Accessories are ordinary parts, switched on or off.
    p.cluster([
      { d: 'M126 78C118 -8 282 -8 274 78C240 66 160 66 126 78Z', c: 'cream', part: 'head/cap' },
      { d: ell(200, 13, 8, 6), c: 'green', part: 'head/cap' },
    ]);
    p.line('M186 21C166 30 152 48 148 68', { part: 'head/cap', w: 5, c: 'creamD' });
    p.line('M214 21C234 30 248 48 252 68', { part: 'head/cap', w: 5, c: 'creamD' });
    p.flat(ell(200, 50, 10, 8.5), 'greenD', { part: 'head/cap' });
    for (const [x, y] of [[184, 41], [194, 33], [206, 33], [216, 41]]) p.flat(ell(x, y, 4.2, 5), 'greenD', { part: 'head/cap' });
    p.cluster([{ d: 'M112 72C150 52 250 52 288 72C300 80 296 96 282 92C240 78 160 78 118 92C104 96 100 80 112 72Z', c: 'green', part: 'head/cap' }]);

    p.cluster([
      { d: 'M-8 12L8 12L10 74C10 84 -10 84 -10 74Z', c: 'gold', part: 'lens' },
      { d: ell(0, -22, 42), c: 'gold', part: 'lens' },
    ]);
    p.cluster([{ d: ell(0, -22, 29), c: 'blue', part: 'lens', sw: 9 }]);
    p.line('M-15 -32Q-11 -41 -2 -41', { part: 'lens', w: 7, c: '#ffffff' });

    p.cluster([
      { d: 'M200 202L160 182C152 178 146 184 146 192L146 218C146 226 154 228 162 224Z', c: 'gold', part: 'bow' },
      { d: 'M200 202L240 182C248 178 254 184 254 192L254 218C254 226 246 228 238 224Z', c: 'gold', part: 'bow' },
      { d: ell(200, 202, 13, 12), c: 'goldD', part: 'bow' },
    ]);
    p.visible('bow', false);
    p.visible('lens', false);

    return (pose) => {
      tick = Math.floor(pose.t * 7) % 3;
      p.set('head', {
        ox: 200, oy: 196,
        r: pose.look[0] * 3.5 + Math.sin(pose.t * 7.5) * 3 * pose.a.cheer,
        y: pose.a.sad * 8 + pose.a.sleep * 7 + pose.breath * 1.5,
      });
      p.set('cap', { ox: 200, oy: 80, y: -pose.hop * 12 * pose.a.cheer - pose.a.scare * 16, r: pose.a.sad * -6 });
      p.set('apron', { ox: 200, oy: 206, r: Math.sin(pose.t * 2.3) * 1.2 });
      p.set('lens', { x: lensTip[0], y: lensTip[1] - 40, ox: 0, oy: 40, r: 24 });
    };
  },

  pato(p) {
    const foot = (x) => `M${x - 10} 360C${x - 22} 370 ${x - 30} 382 ${x - 28} 390C${x - 24} 396 ${x - 16} 392 ${x - 10} 388C${x - 4} 396 ${x + 8} 398 ${x + 14} 392C${x + 20} 398 ${x + 34} 400 ${x + 42} 394C${x + 48} 388 ${x + 40} 380 ${x + 30} 376C${x + 20} 370 ${x + 10} 364 ${x + 10} 360Z`;
    const leg = (x) => `M${x - 10} 322L${x + 10} 322L${x + 10} 366L${x - 10} 366Z`;
    p.cluster([{ d: leg(142), c: 'beakD', part: 'footL' }, { d: foot(142), c: 'beakD', part: 'footL' }]);
    p.cluster([{ d: leg(206), c: 'beak', part: 'footR' }, { d: foot(206), c: 'beak', part: 'footR' }]);

    // The bill grows out of the head: it is drawn behind, the face covers its base.
    p.flat('M292 120C318 134 346 128 358 116L342 148L300 152Z', 'mouthIn', { part: 'head', solid: true });
    p.cluster([{ d: 'M288 124C312 134 338 132 352 124C358 140 334 158 308 154C296 150 286 138 288 124Z', c: 'beakD', part: 'head/beakLow' }]);
    p.cluster([{ d: 'M294 84C316 80 332 96 354 94C376 90 388 102 378 116C356 134 318 134 288 128Z', c: 'beak', part: 'head/beakUp' }]);

    const body = { d: 'M186 150C186 170 192 184 200 190C172 196 140 206 116 212C98 214 86 192 68 168C58 182 56 200 64 218C52 216 42 220 34 228C42 240 52 248 66 254C74 294 118 336 184 338C252 340 306 302 306 248C306 216 282 186 258 168L258 150Z', c: 'body', part: 'tail' };
    const skull = [
      { d: 'M200 38C188 28 186 18 190 8C200 14 210 22 218 30Z', c: 'body', part: 'head' },
      { d: 'M214 30C206 14 212 2 224 -4C224 8 230 16 238 24Z', c: 'body', part: 'head' },
      { d: 'M232 26C232 10 242 2 256 0C252 12 252 20 252 28Z', c: 'body', part: 'head' },
      { d: ell(236, 100, 80, 76), c: 'body', part: 'head' },
    ];
    // Paper is stacked pieces, so the head casts a shadow; the other looks share one outline.
    const stacked = p.style === 'papel';
    if (stacked) p.cluster([body]);
    else p.cluster([body, ...skull]);
    p.flat('M306 248C306 302 252 340 184 338C150 337 122 326 100 306C150 322 230 316 268 276C284 258 296 240 300 222C304 230 306 240 306 248Z', 'light', { part: 'tail' });
    if (stacked) p.cluster(skull);
    p.flat(ell(216, 132, 15, 10), 'pink', { part: 'head' });
    p.eye('eye', 266, 84, 21, { part: 'head', ry: 26 });
    p.line((pose) => `M244 46Q260 ${f(lerp(32, 44, pose.a.scare))} 280 42`, { part: 'head/brow', w: 7 });
    p.cluster([{ d: 'M238 214C200 204 150 206 102 222C82 232 92 254 124 246C100 262 108 284 140 270C124 290 142 306 170 288C210 290 244 266 248 232C249 222 246 216 238 214Z', c: 'shade', part: 'wing' }]);

    return (pose) => {
      const stepping = pose.a.wave;
      p.set('head', {
        ox: 236, oy: 165,
        r: pose.look[0] * 3 + Math.sin(pose.t * 2) * 1.5 - pose.a.cheer * 6 + pose.a.sad * 12 + pose.a.sleep * 14,
        y: pose.a.sad * 6,
      });
      p.set('brow', { y: -pose.a.scare * 10 - pose.a.cheer * 5 + pose.a.sad * 3 + pose.a.sleep * 6, ox: 262, oy: 42, r: -pose.a.sad * 16 });
      p.set('beakUp', { ox: 298, oy: 108, r: -pose.open * 10 });
      p.set('beakLow', { ox: 298, oy: 128, r: 9 + pose.open * 20 - pose.a.sad * 9 });
      const flap = Math.sin(pose.t * (2 + pose.a.cheer * 22 + stepping * 16));
      p.set('wing', { ox: 236, oy: 224, r: flap * (1.5 + pose.a.cheer * 30 + stepping * 12) + pose.a.sad * -5 });
      p.set('tail', { ox: 190, oy: 300, r: Math.sin(pose.t * (2.5 + stepping * 6)) * (0.8 + stepping * 1.6) });
      const walk = Math.sin(pose.t * 11) * stepping;
      p.set('footL', { ox: 142, oy: 322, r: walk * 18 });
      p.set('footR', { ox: 206, oy: 322, r: -walk * 18 });
    };
  },

  oveja(p) {
    for (const x of [108, 158, 242, 292]) {
      p.cluster([{ d: `M${x - 17} 300L${x + 17} 300L${x + 16} 366C${x + 16} 382 ${x - 16} 382 ${x - 16} 366Z`, c: 'face', part: `leg${x}` }]);
    }
    const wool = [];
    const lobes = 11;
    for (let i = 0; i < lobes; i++) {
      const a = (i / lobes) * Math.PI * 2 - Math.PI / 2;
      wool.push({ d: ell(200 + Math.cos(a) * 118, 192 + Math.sin(a) * 94, 56 + (i % 2) * 7), c: 'wool', part: 'woolly' });
    }
    wool.push({ d: ell(200, 192, 130, 110), c: 'wool', part: 'woolly' });
    p.cluster(wool);
    p.line('M92 170Q106 150 126 158', { part: 'woolly', w: 7, c: 'woolD' });
    p.line('M286 250Q306 246 312 224', { part: 'woolly', w: 7, c: 'woolD' });
    p.line('M84 236Q96 256 118 254', { part: 'woolly', w: 7, c: 'woolD' });

    p.cluster([
      { d: 'M130 182C110 170 76 172 66 190C72 208 110 214 134 202Z', c: 'face', part: 'head/earL' },
      { d: 'M270 182C290 170 324 172 334 190C328 208 290 214 266 202Z', c: 'face', part: 'head/earR' },
    ]);
    p.flat('M84 190C96 184 110 186 122 192C110 198 96 198 84 190Z', 'pink', { part: 'head/earL' });
    p.flat('M316 190C304 184 290 186 278 192C290 198 304 198 316 190Z', 'pink', { part: 'head/earR' });
    p.cluster([{ d: 'M200 138C252 138 272 180 268 222C264 266 234 292 200 292C166 292 136 266 132 222C128 180 148 138 200 138Z', c: 'face', part: 'head' }]);
    p.cluster([
      ...[[160, 138, 30], [200, 124, 36], [242, 138, 30], [178, 152, 22], [224, 152, 22]].map(([x, y, r]) => ({ d: ell(x, y, r), c: 'wool', part: 'head' })),
    ]);
    p.eye('eyeL', 172, 204, 20, { part: 'head' });
    p.eye('eyeR', 228, 204, 20, { part: 'head' });
    p.mouth(mouthPath(200, 256, 15), { part: 'head', c: 'light', w: 6 });
    p.flat('M190 238L210 238L200 248Z', 'light', { part: 'head', solid: true });

    return (pose) => {
      const puff = 1 + pose.a.scare * 0.09 + pose.breath * 0.012 + pose.a.cheer * pose.hop * 0.03;
      p.set('woolly', { ox: 200, oy: 300, sx: puff, sy: puff });
      p.set('head', {
        ox: 200, oy: 270,
        r: pose.look[0] * 4 + Math.sin(pose.t * 7) * 3 * pose.a.cheer,
        y: pose.a.sad * 16 + pose.a.sleep * 12 + pose.breath * 1.5,
      });
      const flick = Math.sin(pose.t * 1.3) > 0.97 ? 12 : 0;
      p.set('earL', { ox: 132, oy: 190, r: -pose.a.sad * -22 - pose.a.scare * 26 + pose.a.cheer * Math.sin(pose.t * 14) * 18 + flick });
      p.set('earR', { ox: 268, oy: 190, r: pose.a.sad * -22 + pose.a.scare * 26 - pose.a.cheer * Math.sin(pose.t * 14) * 18 });
      const walk = Math.sin(pose.t * 10) * pose.a.wave;
      [108, 242].forEach((x) => p.set(`leg${x}`, { ox: x, oy: 300, r: walk * 14 }));
      [158, 292].forEach((x) => p.set(`leg${x}`, { ox: x, oy: 300, r: -walk * 14 }));
    };
  },

  delfin(p) {
    // A single spine; the width profile carves melon, beak and tail stock.
    const stops = [[0, 8], [0.14, 20], [0.42, 58], [0.66, 72], [0.82, 64], [0.895, 44], [0.93, 22], [1, 15]];
    const widthAt = (s) => {
      for (let i = 1; i < stops.length; i++) {
        if (s <= stops[i][0]) {
          const u = (s - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
          const e = u * u * (3 - 2 * u);
          return lerp(stops[i - 1][1], stops[i][1], e);
        }
      }
      return 14;
    };
    let pts = [], tick = 0;
    const build = (pose) => {
      const wave = 0.1 + pose.a.wave * 0.28 + pose.a.cheer * 0.2;
      pts = spine({ x: 58, y: 322, a: rad(-88), L: 440, n: 34, bend: 2.55, sway: wave, t: pose.t * (2 + pose.a.wave * 6 + pose.a.cheer * 7) });
    };
    const at = (s) => pts[Math.round(s * (pts.length - 1))];
    const body = (pose) => {
      build(pose);
      return p.tubePath(pts, widthAt, tick);
    };
    const belly = () => {
      const from = Math.round(0.2 * 34), to = Math.round(0.975 * 34);
      const outer = [], inner = [];
      for (let i = from; i <= to; i++) {
        const th = tangentAt(pts, i);
        const s = i / 34;
        const w = widthAt(s);
        const u = (i - from) / (to - from);
        const k = 1 - 0.92 * Math.sin(Math.PI * Math.min(1, u * 1.05));
        outer.push([pts[i][0] - Math.sin(th) * w, pts[i][1] + Math.cos(th) * w]);
        inner.push([pts[i][0] - Math.sin(th) * w * k * 0.9, pts[i][1] + Math.cos(th) * w * k * 0.9]);
      }
      return p.style === 'papel' ? polyline([...outer, ...inner.reverse()], true) : smoothClosed([...outer, ...inner.reverse()]);
    };
    const mouthLine = (pose) => {
      const smile = 1 + pose.a.cheer * 0.6 - pose.a.sad * 1.5;
      const a = at(1), b = at(0.92), c = at(0.84);
      const th = tangentAt(pts, 31);
      const drop = (q, k) => [q[0] - Math.sin(th) * k, q[1] + Math.cos(th) * k];
      const m1 = drop(a, 2), m2 = drop(b, 12 + pose.open * 10), m3 = drop(c, 18 - smile * 12);
      return smoothOpen([m1, m2, m3]);
    };
    p.cluster([
      { d: 'M8 0C-12 -8 -42 -42 -72 -50C-74 -22 -46 8 -4 10Z', c: 'shade', part: 'flukes' },
      { d: 'M8 0C-12 8 -42 42 -72 50C-74 22 -46 -8 -4 -10Z', c: 'shade', part: 'flukes' },
      { d: 'M30 8C14 -18 -14 -44 -48 -54C-40 -26 -30 -8 -24 10Z', c: 'shade', part: 'dorsal' },
    ]);
    p.cluster([{ d: body, c: 'body' }]);
    p.flat(belly, 'belly', { solid: p.style !== 'trazo' });
    p.cluster([{ d: 'M28 -8C30 20 6 50 -34 66C-30 48 -36 20 -22 -8Z', c: 'shade', part: 'pectoral' }]);
    p.line(mouthLine, { w: 7 });
    p.flat(ell(0, 0, 13, 8), 'pink', { part: 'cheekD' });
    p.eye('eye', 0, 0, 19, { part: 'eyeSpot' });

    const place = (part, s, side, extra = 0, off = 1) => {
      const i = Math.round(s * 34);
      const th = tangentAt(pts, i);
      const w = widthAt(s) * off * side;
      const px = pts[i][0] + Math.sin(th) * w, py = pts[i][1] - Math.cos(th) * w;
      p.set(part, { x: px, y: py, r: (th * 180) / Math.PI + extra });
    };
    return (pose) => {
      tick = Math.floor(pose.t * 7) % 3;
      if (!pts.length) build(pose);
      place('dorsal', 0.5, 1, 0, 0.82);
      place('pectoral', 0.66, -1, 0, 0.72);
      place('eyeSpot', 0.8, 1, 0, 0.26);
      place('cheekD', 0.86, -1, 0, 0.2);
      const th0 = tangentAt(pts, 0);
      p.set('flukes', { x: pts[0][0], y: pts[0][1], r: (th0 * 180) / Math.PI + Math.sin(pose.t * (2 + pose.a.wave * 6)) * 10 });
    };
  },

  erizo(p) {
    const cx = 226, cy = 214, rx = 158, ry = 132;
    const spikes = 25;
    const back = (pose) => {
      const extra = 16 + pose.a.scare * 24 + pose.a.cheer * pose.hop * 7 + Math.sin(pose.t * 2) * 1;
      const pts = [];
      const from = rad(195), to = rad(395);
      for (let i = 0; i <= spikes * 2; i++) {
        const u = i / (spikes * 2);
        const a = from + (to - from) * u;
        const wiggle = i % 2 ? Math.sin(pose.t * 2 + i) * 1.2 : 0;
        const out = i % 2 ? extra + wiggle : -6;
        pts.push([cx + Math.cos(a) * (rx + out), cy + Math.sin(a) * (ry + out)]);
      }
      for (const deg of [50, 62, 75, 90, 105, 120, 140]) pts.push([cx + Math.cos(rad(deg)) * rx * 0.98, cy + Math.sin(rad(deg)) * ry * 0.96]);
      return polyline(pts, true);
    };
    for (const [x, part] of [[290, 'fB1'], [336, 'fB2']]) {
      p.cluster([{ d: `M${x - 24} 310L${x + 24} 310L${x + 24} 348C${x + 34} 366 ${x - 30} 370 ${x - 30} 354Z`, c: 'feet', part }]);
    }
    p.cluster([{ d: back, c: 'body' }]);
    for (const [x, y, r] of [[220, 150, -8], [290, 170, 24], [160, 174, -34], [252, 226, 12], [326, 236, 42], [204, 250, -6], [286, 292, 26]]) {
      p.line(`M${x} ${y}L${x + Math.sin(rad(r)) * 24} ${y - Math.cos(rad(r)) * 24}`, { w: 8, c: 'shade', part: 'quills' });
    }
    for (const [x, part] of [[132, 'fF1'], [176, 'fF2']]) {
      p.cluster([{ d: `M${x - 24} 316L${x + 24} 316L${x + 24} 350C${x + 18} 372 ${x - 40} 372 ${x - 36} 354Z`, c: 'feet', part }]);
    }
    p.cluster([
      { d: 'M184 142C142 136 112 186 70 214C36 236 38 278 74 298C118 326 178 346 232 334C204 278 218 200 184 142Z', c: 'face', part: 'head' },
      { d: ell(190, 138, 30, 32), c: 'face', part: 'head/earE' },
    ]);
    p.flat(ell(190, 138, 15, 18), 'pink', { part: 'head/earE' });
    p.flat(ell(116, 278, 22, 13), 'pink', { part: 'head' });
    p.eye('eye', 132, 224, 19, { part: 'head' });
    p.cluster([{ d: ell(52, 248, 23, 20), c: 'ink', part: 'head/nose', sw: 4 }]);
    p.mouth(mouthPath(82, 294, 21), { part: 'head' });
    return (pose) => {
      p.set('head', {
        ox: 190, oy: 300,
        r: pose.look[0] * 2.5 + pose.a.sad * -12 + pose.a.sleep * -14 + pose.a.scare * 8 + Math.sin(pose.t * 7) * 3 * pose.a.cheer,
        x: pose.a.scare * 18, y: pose.a.sad * 6,
      });
      p.set('nose', { ox: 52, oy: 248, y: Math.sin(pose.t * 4.4) * 2, sx: 1 + Math.sin(pose.t * 8.8) * 0.05 });
      const walk = Math.sin(pose.t * 11) * pose.a.wave;
      p.set('fB1', { y: Math.max(0, walk) * -11, x: walk * 7 });
      p.set('fF2', { y: Math.max(0, walk) * -11, x: walk * 7 });
      p.set('fB2', { y: Math.max(0, -walk) * -11, x: -walk * 7 });
      p.set('fF1', { y: Math.max(0, -walk) * -11, x: -walk * 7 });
    };
  },
};
