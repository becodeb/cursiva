#!/usr/bin/env python3
"""Turn clean vector shapes into a hand-drawn marker SVG.

Each asset is described as clean geometry (absolute M/L/C/Z paths, circles
and ellipses). This script re-draws it the way a person with a marker would:

- Outlines are variable-width filled polygons: the width breathes along the
  line (pen pressure) and tapers at both ends; a closed outline starts at a
  random point and overshoots its start a little, drifting off the line
  instead of closing perfectly.
- Fills wobble independently of their outline, so the colour misses the line
  in places, as marker colouring does.
- Large fills get a few translucent streaks in a darker tone of the same
  colour, the texture that marker colouring leaves.

Everything is plain <path> geometry: no filters, masks, patterns or url(#…)
references (docs/09 §3).

usage: python3 handdraw.py <asset-name>... | all   (writes ../assets/<asset-name>.svg)
"""
import math
import random
import re
import sys
from pathlib import Path

INK = "#1a1a1a"


# ---------------------------------------------------------------- geometry

def parse_path(d):
    """Absolute M/L/C/Z only -> list of subpaths, each (points, closed)."""
    tokens = re.findall(r"[MLCZ]|-?\d*\.?\d+", d)
    subpaths, pts, cur, start, i, cmd = [], [], None, None, 0, None
    while i < len(tokens):
        t = tokens[i]
        if t in "MLCZ":
            cmd = t
            i += 1
            if cmd == "Z":
                pts.append(start)
                subpaths.append((pts, True))
                pts, cur = [], start
            continue
        if cmd == "M":
            if pts:
                subpaths.append((pts, False))
            cur = start = (float(tokens[i]), float(tokens[i + 1]))
            pts = [cur]
            i += 2
            cmd = "L"
        elif cmd == "L":
            cur = (float(tokens[i]), float(tokens[i + 1]))
            pts.append(cur)
            i += 2
        elif cmd == "C":
            c1 = (float(tokens[i]), float(tokens[i + 1]))
            c2 = (float(tokens[i + 2]), float(tokens[i + 3]))
            end = (float(tokens[i + 4]), float(tokens[i + 5]))
            for k in range(1, 25):
                u = k / 24
                a, b, c, e = (1 - u) ** 3, 3 * (1 - u) ** 2 * u, 3 * (1 - u) * u ** 2, u ** 3
                pts.append((a * cur[0] + b * c1[0] + c * c2[0] + e * end[0],
                            a * cur[1] + b * c1[1] + c * c2[1] + e * end[1]))
            cur = end
            i += 6
    if pts and len(pts) > 1:
        subpaths.append((pts, False))
    return subpaths


def ellipse(cx, cy, rx, ry):
    n = 96
    pts = [(cx + rx * math.cos(2 * math.pi * k / n), cy + ry * math.sin(2 * math.pi * k / n)) for k in range(n)]
    return [(pts + [pts[0]], True)]


def resample(pts, step=2.5):
    """Even spacing by arc length, so the wobble does not bunch up."""
    out = [pts[0]]
    carry = 0.0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        seg = math.hypot(x1 - x0, y1 - y0)
        if seg == 0:
            continue
        pos = step - carry
        while pos <= seg:
            u = pos / seg
            out.append((x0 + (x1 - x0) * u, y0 + (y1 - y0) * u))
            pos += step
        carry = seg - (pos - step)
    if math.hypot(out[-1][0] - pts[-1][0], out[-1][1] - pts[-1][1]) > 0.5:
        out.append(pts[-1])
    return out


def normals(pts, closed):
    n = len(pts)
    res = []
    for k in range(n):
        if closed:
            a, b = pts[(k - 1) % n], pts[(k + 1) % n]
        else:
            a, b = pts[max(k - 1, 0)], pts[min(k + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dy) or 1
        res.append((-dy / length, dx / length))
    return res


class Wobble:
    """Smooth periodic noise: a few low-frequency sines with random phase."""

    def __init__(self, rng, amp, freqs=(2, 3, 5)):
        self.terms = [(amp * w, f, rng.uniform(0, 2 * math.pi)) for w, f in zip((1.0, 0.55, 0.3), freqs)]

    def __call__(self, t):
        return sum(a * math.sin(2 * math.pi * f * t + p) for a, f, p in self.terms)


def fmt(pts):
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + " Z"


# ------------------------------------------------------------------ marker

def marker_stroke(rng, pts, closed, width, wobble=1.6, drift_max=3.5):
    """One pen stroke along `pts` as a variable-width polygon."""
    if closed:
        ring = resample(pts)[:-1]
        n = len(ring)
        start = rng.randrange(n)
        extra = int(n * rng.uniform(0.04, 0.08))  # overshoot past the start
        line = [ring[(start + k) % n] for k in range(n + extra)]
    else:
        line = resample(pts)
    m = len(line)
    nrm = normals(line, False)
    pos_noise = Wobble(rng, wobble * min(1.0, m * 2.5 / 260))
    width_noise = Wobble(rng, 0.16, (3, 7, 11))
    drift = rng.uniform(drift_max * 0.4, drift_max) * rng.choice((-1, 1))
    left, right = [], []
    for k, ((x, y), (nx, ny)) in enumerate(zip(line, nrm)):
        t = k / max(m - 1, 1)
        edge = min(t, 1 - t)
        taper = 0.45 + 0.55 * min(edge / 0.07, 1.0) ** 0.6
        w = width * (1 + width_noise(t)) * taper / 2
        off = pos_noise(t) + (drift * t if closed else 0)
        cx, cy = x + nx * off, y + ny * off
        left.append((cx + nx * w, cy + ny * w))
        right.append((cx - nx * w, cy - ny * w))
    return fmt(left + right[::-1])


def marker_fill(rng, pts, wobble=2.2):
    ring = resample(pts)[:-1]
    nrm = normals(ring, True)
    noise = Wobble(rng, wobble, (3, 4, 7))
    n = len(ring)
    return fmt([(x + nx * noise(k / n), y + ny * noise(k / n)) for k, ((x, y), (nx, ny)) in enumerate(zip(ring, nrm))])


def inside(poly, x, y):
    hit = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) * (x1 - x0) / (y1 - y0):
            hit = not hit
    return hit


def streaks(rng, pts, colour, width=20, gap=38, angle=-0.45, margin=14):
    """Parallel marker passes clipped (by sampling) to stay inside the shape."""
    poly = resample(pts, 4)[:-1]
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    span = math.hypot(max(xs) - min(xs), max(ys) - min(ys))
    dx, dy = math.cos(angle), math.sin(angle)
    px, py = -dy, dx
    out = []

    def ok(x, y):
        return all(inside(poly, x + ox, y + oy) for ox, oy in ((margin, 0), (-margin, 0), (0, margin), (0, -margin)))

    off = -span / 2 + rng.uniform(0, gap)
    while off < span / 2:
        run = []
        s = -span / 2
        while s <= span / 2:
            x = cx + px * off + dx * s
            y = cy + py * off + dy * s + rng.uniform(-0.6, 0.6)
            if ok(x, y):
                run.append((x, y))
            elif len(run) > 3:
                out.append(run)
                run = []
            else:
                run = []
            s += 4
        if len(run) > 3:
            out.append(run)
        off += gap * rng.uniform(0.8, 1.25)
    return "".join(
        f'<path d="{marker_stroke(rng, r, False, width, 0.8)}" fill="{colour}" opacity="0.13"/>' for r in out
    )


# ------------------------------------------------------------------ assets

def shapes(spec):
    if spec[0] == "path":
        return parse_path(spec[1])
    if spec[0] == "ellipse":
        return ellipse(*spec[1:])
    raise ValueError(spec[0])


DUCK = {
    "size": (368, 420),
    "seed": 7,
    # (geometry, fill, shade-for-streaks or None, outline width or None)
    "layers": [
        ("shape", ("path", "M137 330 L155 330 L155 372 L137 372 Z"), "#ff8a1f", None, 9),
        ("shape", ("path", "M217 330 L235 330 L235 372 L217 372 Z"), "#ff8a1f", None, 9),
        ("shape", ("path", "M130 374 C150 368 178 368 192 374 C198 378 196 384 190 384 C192 390 184 392 180 388 C176 394 168 394 166 388 L136 388 C126 388 124 378 130 374 Z"), "#ff8a1f", None, 9),
        ("shape", ("path", "M210 374 C230 368 258 368 272 374 C278 378 276 384 270 384 C272 390 264 392 260 388 C256 394 248 394 246 388 L216 388 C206 388 204 378 210 374 Z"), "#ff8a1f", None, 9),
        ("shape", ("path", "M262 112 C290 96 326 96 346 106 C360 114 360 132 350 140 C334 156 296 160 262 154 Z"), "#ff8a1f", None, 9),
        # the silhouette: outlines of every part first, then the fills over
        # them, so head and body read as one outlined shape
        ("union", [
            ("path", "M204 60 C200 40 210 26 226 20 C222 32 226 44 234 50 C236 36 248 28 262 28 C254 40 254 52 258 62 Z"),
            ("path", "M190 186 C152 206 112 212 80 204 C60 199 40 186 18 172 C12 204 18 244 36 274 C58 318 110 342 182 342 C258 342 304 308 304 262 C304 226 282 200 254 188 Z"),
            ("ellipse", 226, 120, 78, 78),
        ], "#ffd21f", "#e0a800", 20),
        ("line", ("path", "M304 131 C322 134 340 131 355 124"), 7),
        ("blob", ("ellipse", 250, 110, 14, 19), INK),
        ("blob", ("ellipse", 245, 102, 5, 5), "#ffffff"),
        ("shape", ("path", "M216 282 C216 250 172 238 132 248 C106 254 88 262 64 254 C76 292 112 320 162 322 C198 324 216 306 216 282 Z"), "#ffd21f", "#e0a800", 9),
        ("line", ("path", "M112 288 C134 296 158 296 182 286"), 7),
    ],
}

from handdraw_assets import build_assets  # noqa: E402

ASSETS = {"duck": DUCK, **build_assets()}


def split_opts(layer):
    """A layer may end with an options dict: opacity (of the fills), ink
    (outline colour), wobble (fill wobble), width (outline width override)."""
    if isinstance(layer[-1], dict):
        return layer[:-1], layer[-1]
    return layer, {}


def render(asset):
    rng = random.Random(asset["seed"])
    w, h = asset["size"]
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">',
           "  <!-- Generated by experiments/svg-art/tools/handdraw.py; edit the geometry there. -->"]
    for layer in asset["layers"]:
        layer, opts = split_opts(layer)
        kind = layer[0]
        ink = opts.get("ink", INK)
        op = f' opacity="{opts["opacity"]}"' if "opacity" in opts else ""
        if kind == "shape":
            _, geo, fill, shade, ow = layer
            for pts, closed in shapes(geo):
                out.append(f'  <path d="{marker_fill(rng, pts, opts.get("wobble", 2.2))}" fill="{fill}"{op}/>')
                if shade:
                    out.append("  " + streaks(rng, pts, shade))
                if ow:
                    out.append(f'  <path d="{marker_stroke(rng, pts, closed, ow)}" fill="{ink}"/>')
        elif kind == "union":
            _, geos, fill, shade, ow = layer
            parts = [sp for g in geos for sp in shapes(g)]
            for pts, closed in parts:
                out.append(f'  <path d="{marker_stroke(rng, pts, closed, ow, 1.0, drift_max=1.2)}" fill="{ink}"/>')
            for pts, _ in parts:
                out.append(f'  <path d="{marker_fill(rng, pts, opts.get("wobble", 0.6))}" fill="{fill}"{op}/>')
            if shade:
                for pts, _ in parts:
                    out.append("  " + streaks(rng, pts, shade))
        elif kind == "line":
            _, geo, ow = layer
            for pts, _ in shapes(geo):
                out.append(f'  <path d="{marker_stroke(rng, pts, False, ow, 0.8)}" fill="{ink}"{op}/>')
        elif kind == "blob":
            _, geo, fill = layer
            for pts, _ in shapes(geo):
                out.append(f'  <path d="{marker_fill(rng, pts, opts.get("wobble", 0.8))}" fill="{fill}"{op}/>')
        elif kind == "plain":
            # exact geometry, no wobble: the flat ground of a background
            _, geo, fill = layer
            for pts, _ in shapes(geo):
                out.append(f'  <path d="{fmt(pts[:-1])}" fill="{fill}"{op}/>')
    out.append("</svg>")
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    names = sys.argv[1:] or ["duck"]
    if names == ["all"]:
        names = list(ASSETS)
    for name in names:
        dest = Path(__file__).resolve().parent.parent / "assets" / f"{name}.svg"
        dest.write_text(render(ASSETS[name]))
        print(dest)
