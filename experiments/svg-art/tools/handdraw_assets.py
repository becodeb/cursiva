"""Clean geometry for the demo assets, redrawn as marker by handdraw.py.

Everything here returns ("path", d) specs made of absolute M/L/C/Z commands
or ("ellipse", cx, cy, rx, ry); handdraw.py adds the hand-drawn wobble.
The shapes that are hard to write by hand (tapered, curling tentacles; a
rounded star) are built by small helpers so their geometry stays clean.
"""
import math

INK = "#1a1a1a"
WHITE = "#fdfcf7"

# Pulpito, sampled from client/public/art/zoo-octopus-caretaker.png
ORANGE = "#f8602a"
ORANGE_SHADE = "#d9471a"
CREAM = "#f2d7a0"
CAP_GREEN = "#5f9449"
CHEEK = "#ff9c8c"
LENS = "#7cc6ee"
LENS_RIM = "#8b8f98"
HANDLE = "#4a4e57"

# lagoon
SKY = "#e4f1e8"
WATER = "#9ccac1"
FAR_BUSH = "#5e8d63"
MID_BUSH = "#79a86c"
BANK = "#a9cb8a"
SHORE = "#8dbd6d"
BLADE = "#6c9b55"
CATTAIL = "#8a5a36"
PAD = "#6fae6a"
PEBBLE = "#d6cdbc"
FLOWER = "#f6a9c0"


def path(pts, closed=True):
    d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)
    return ("path", d + (" Z" if closed else ""))


def centreline(x, y, heading, length, bend=0.0, curl=0.0, curl_from=0.5, n=70):
    """A curve that bends gently and then curls tighter toward its tip.

    heading, bend and curl are degrees (screen coordinates, y down, so a
    positive turn is clockwise). `bend` is spread evenly; `curl` ramps up
    linearly after `curl_from`, which is what makes a tentacle tip roll.
    """
    th = math.radians(heading)
    ds = length / n
    ramp = [max(0.0, (k / n - curl_from) / (1 - curl_from)) for k in range(n)]
    total = sum(ramp) or 1
    pts = [(x, y)]
    for k in range(n):
        th += math.radians(bend) / n + math.radians(curl) * ramp[k] / total
        x += math.cos(th) * ds
        y += math.sin(th) * ds
        pts.append((x, y))
    return pts


def tube(line, w0, w1, power=0.9):
    """Closed outline of a stroke along `line` tapering from w0 to w1, with
    a round cap at the tip (the root end is meant to hide inside a body)."""
    n = len(line)
    left, right = [], []
    for k, (x, y) in enumerate(line):
        a, b = line[max(k - 1, 0)], line[min(k + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy) or 1
        nx, ny = -dy / ln, dx / ln
        w = (w0 + (w1 - w0) * (k / (n - 1)) ** power) / 2
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    (x, y), (px, py) = line[-1], line[-2]
    base = math.atan2(y - py, x - px)
    r = w1 / 2
    # from the left edge (base + 90deg) round the front to the right edge
    cap = [(x + r * math.cos(base + math.pi / 2 - math.pi * k / 12),
            y + r * math.sin(base + math.pi / 2 - math.pi * k / 12)) for k in range(1, 12)]
    return path(left + cap + right[::-1])


def blade(x, y, heading, length, w0, bend=0.0):
    """A pointed leaf or reed blade: a tube tapering to a sharp tip."""
    line = centreline(x, y, heading, length, bend)
    return tube(line, w0, 1.5, power=1.1)


def rounded_poly(pts, radii):
    """Closed polygon whose corners are rounded with cubic curves."""
    n = len(pts)
    segs = []
    for k in range(n):
        p, v, q = pts[k - 1], pts[k], pts[(k + 1) % n]
        t = radii[k]
        a = (v[0] + (p[0] - v[0]) * t, v[1] + (p[1] - v[1]) * t)
        b = (v[0] + (q[0] - v[0]) * t, v[1] + (q[1] - v[1]) * t)
        c1 = (a[0] + (v[0] - a[0]) * 2 / 3, a[1] + (v[1] - a[1]) * 2 / 3)
        c2 = (b[0] + (v[0] - b[0]) * 2 / 3, b[1] + (v[1] - b[1]) * 2 / 3)
        segs.append((a, c1, c2, b))
    d = f"M{segs[0][0][0]:.1f} {segs[0][0][1]:.1f}"
    for k, (a, c1, c2, b) in enumerate(segs):
        if k:
            d += f" L{a[0]:.1f} {a[1]:.1f}"
        d += f" C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {b[0]:.1f} {b[1]:.1f}"
    return ("path", d + " Z")


def star_points(cx, cy, r_out, r_in, rot=-90):
    pts = []
    for k in range(10):
        r = r_out if k % 2 == 0 else r_in
        a = math.radians(rot + 36 * k)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def bush(cx, base, lobes):
    """A rounded bush: ellipses (dx, dy, r) sitting on a baseline."""
    return [("ellipse", cx + dx, base - dy, r, r * 0.86) for dx, dy, r in lobes]


def mirror(t, width):
    """Mirror a tentacle spec across the vertical centre line."""
    x, y, heading, length, bend, curl, w0, w1 = t
    return (width - x, y, 180 - heading, length, -bend, -curl, w0, w1)


# ------------------------------------------------------------------ Pulpito

def octopus_tentacles(specs):
    out = []
    for x, y, heading, length, bend, curl, w0, w1 in specs:
        out.append(tube(centreline(x, y, heading, length, bend, curl, 0.45), w0, w1))
    return out


def eye(cx, cy, look=(4, 5), scale=1.0):
    s = scale
    return [
        ("shape", ("ellipse", cx, cy, 31 * s, 37 * s), WHITE, None, 9 * s, {"wobble": 0.8}),
        ("blob", ("ellipse", cx + look[0] * s, cy + look[1] * s, 19 * s, 23 * s), INK),
        ("blob", ("ellipse", cx + (look[0] - 7) * s, cy + (look[1] - 9) * s, 7 * s, 7 * s), WHITE),
    ]


def caretaker():
    W, H = 470, 640
    left = [
        # x, y, heading, length, bend, curl, root width, tip width
        (175, 395, 118, 200, 10, 200, 50, 22),
        (200, 410, 100, 205, 0, 170, 48, 21),
        (145, 380, 145, 170, 10, 230, 46, 20),
    ]
    right = [mirror(t, W) for t in left]
    # the other two arms: one waves (left), one rests curled (right)
    wave = (120, 350, 196, 215, 78, 150, 48, 21)
    rest = (335, 360, 10, 150, 50, 170, 44, 20)
    tentacles = octopus_tentacles(left + right + [wave, rest])
    return {
        "size": (W, H),
        "seed": 11,
        "layers": [
            ("union", tentacles + [
                ("ellipse", 240, 255, 140, 136),
                ("ellipse", 235, 370, 118, 62),
            ], ORANGE, None, 17),
            # motion marks beside the waving arm
            ("line", ("path", "M58 120 L42 100"), 8),
            ("line", ("path", "M86 100 L84 76"), 8),
            ("line", ("path", "M42 150 L20 142"), 8),
            # apron: bib, straps and pocket
            ("shape", ("path", "M160 352 C200 344 270 344 310 352 L304 452 C300 470 290 478 272 478 "
                               "L198 478 C180 478 170 470 166 452 Z"), CREAM, None, 10),
            ("shape", ("path", "M204 398 L266 398 C272 398 274 402 274 408 L272 440 C272 448 266 452 258 452 "
                               "L212 452 C204 452 198 448 198 440 L196 408 C196 402 198 398 204 398 Z"),
             CAP_GREEN, None, 8),
            ("line", ("path", "M206 414 L264 414"), 5, {"ink": "#3f6e33"}),
            ("shape", ("ellipse", 180, 370, 8, 8), CAP_GREEN, None, 5, {"wobble": 0.3}),
            ("shape", ("ellipse", 290, 370, 8, 8), CAP_GREEN, None, 5, {"wobble": 0.3}),
            # face
            *eye(190, 262, (4, 6)),
            *eye(282, 262, (4, 6)),
            ("blob", ("ellipse", 150, 312, 20, 12), CHEEK, {"opacity": 0.75}),
            ("blob", ("ellipse", 322, 312, 20, 12), CHEEK, {"opacity": 0.75}),
            ("line", ("path", "M208 316 C220 334 250 334 262 316"), 9),
            # cap: crown, band, brim and a paw badge
            ("shape", ("path", "M104 196 C104 120 164 84 236 84 C308 84 368 120 368 196 "
                               "C300 184 172 184 104 196 Z"), CREAM, None, 13),
            ("shape", ("path", "M100 192 C172 178 300 178 372 192 L374 212 C300 200 172 200 98 214 Z"),
             CAP_GREEN, None, 11),
            ("shape", ("path", "M290 192 C336 184 396 194 428 214 C436 222 430 234 416 232 "
                               "C380 224 336 220 290 222 Z"), CAP_GREEN, None, 11),
            ("blob", ("ellipse", 236, 146, 17, 14), CAP_GREEN),
            ("blob", ("ellipse", 214, 124, 7, 8), CAP_GREEN),
            ("blob", ("ellipse", 230, 114, 7, 8), CAP_GREEN),
            ("blob", ("ellipse", 246, 114, 7, 8), CAP_GREEN),
            ("blob", ("ellipse", 260, 124, 7, 8), CAP_GREEN),
        ],
    }


def detective():
    W, H = 440, 410
    left = [
        (165, 285, 118, 125, 10, 210, 44, 19),
        (190, 298, 100, 115, 0, 180, 42, 18),
        (140, 270, 150, 125, 10, 230, 42, 18),
    ]
    right = [mirror(t, W) for t in left]
    arm_left = (118, 238, 190, 125, 60, 200, 40, 18)
    # the right arm reaches up to the magnifier handle
    arm_right = (300, 250, -30, 80, -50, 0, 42, 30)
    tentacles = octopus_tentacles(left + right + [arm_left, arm_right])
    return {
        "size": (W, H),
        "seed": 23,
        "layers": [
            ("union", tentacles + [
                ("ellipse", 205, 160, 132, 124),
                ("ellipse", 210, 262, 108, 56),
            ], ORANGE, None, 16),
            # magnifier: handle, rim, lens, shine
            ("shape", ("path", "M350 140 L372 144 L364 226 C362 236 346 236 344 226 Z"), HANDLE, None, 10),
            ("shape", ("ellipse", 370, 92, 54, 54), LENS_RIM, None, 13),
            ("shape", ("ellipse", 370, 92, 40, 40), LENS, None, 8, {"wobble": 0.8}),
            ("line", ("path", "M346 84 C348 72 356 64 366 60"), 9, {"ink": WHITE}),
            # the tentacle tip wraps round the handle
            ("shape", ("path", "M336 184 C344 176 372 176 380 184 C386 192 382 202 374 204 "
                               "C362 206 346 206 338 202 C330 198 330 190 336 184 Z"), ORANGE, None, 9),
            ("shape", ("path", "M334 206 C344 200 370 202 376 208 C380 216 374 222 366 222 "
                               "C354 222 342 222 336 218 C330 214 330 210 334 206 Z"), ORANGE, None, 9),
            # face, peering toward the lens
            *eye(160, 170, (8, -2), 0.95),
            *eye(250, 170, (8, -2), 0.95),
            ("line", ("path", "M132 118 C146 106 168 104 184 112"), 9),
            ("line", ("path", "M226 108 C242 98 266 100 280 110"), 9),
            ("blob", ("ellipse", 122, 214, 18, 11), CHEEK, {"opacity": 0.75}),
            ("blob", ("ellipse", 290, 214, 18, 11), CHEEK, {"opacity": 0.75}),
            ("line", ("path", "M188 222 C200 236 222 236 234 222"), 9),
        ],
    }


# ---------------------------------------------------------------- small UI

def footprint():
    # toes up; the demo rotates it so the toes point along the walk
    web = ("M60 116 C46 116 30 96 20 66 C18 58 24 52 32 56 C40 60 46 58 50 48 "
           "C52 40 52 30 60 26 C68 30 68 40 70 48 C74 58 80 60 88 56 "
           "C96 52 102 58 100 66 C90 96 74 116 60 116 Z")
    fill = "#57524c"
    return {
        "size": (120, 124),
        "seed": 31,
        "layers": [
            ("blob", ("path", web), fill, {"wobble": 0.6}),
            ("blob", ("ellipse", 23, 56, 14, 14), fill, {"wobble": 0.4}),
            ("blob", ("ellipse", 60, 22, 15, 15), fill, {"wobble": 0.4}),
            ("blob", ("ellipse", 97, 56, 14, 14), fill, {"wobble": 0.4}),
        ],
    }


def star():
    pts = star_points(100, 108, 92, 46)
    radii = [0.2 if k % 2 == 0 else 0.12 for k in range(10)]
    return {
        "size": (200, 200),
        "seed": 41,
        "layers": [
            ("shape", rounded_poly(pts, radii), "#ffc93c", None, 11, {"wobble": 1.2}),
            ("line", ("path", "M70 92 C76 84 84 80 92 78"), 8, {"ink": "#fff3c4"}),
        ],
    }


# ---------------------------------------------------------------- lagoon

def cattail(x, base, height, lean):
    """Stem blade, a brown head and the thin spike above it."""
    line = centreline(x, base, -90 + lean, height, lean * 0.4)
    tx, ty = line[int(len(line) * 0.8)]
    top = line[-1]
    ang = math.degrees(math.atan2(top[1] - ty, top[0] - tx))
    head = tube(centreline(tx - (top[0] - tx) * 0.1, ty - (top[1] - ty) * 0.1, ang,
                           math.hypot(top[0] - tx, top[1] - ty) * 1.15), 30, 24, power=1)
    spike = ("path", f"M{top[0]:.1f} {top[1]:.1f} L{top[0] + (top[0] - tx) * 0.35:.1f} "
                     f"{top[1] + (top[1] - ty) * 0.35:.1f}")
    return [
        ("shape", tube(line, 14, 11), BLADE, None, 4, {"wobble": 0.3}),
        ("shape", head, CATTAIL, None, 5, {"wobble": 0.6}),
        ("line", spike, 4),
    ]


def reeds(x, base, blades, colour=BLADE):
    """A tuft of pointed blades: (dx, height, heading, bend, width)."""
    return [("shape", blade(x + dx, base, hd, h, w, bend), colour, None, 4, {"wobble": 0.4})
            for dx, h, hd, bend, w in blades]


TUFT = [(-18, 70, -114, 24, 28), (16, 76, -68, -22, 28), (0, 100, -92, 8, 32)]
TUFT_TALL = [(-34, 90, -126, 26, 30), (34, 96, -58, -26, 30), (-16, 124, -104, 16, 32),
             (18, 132, -80, -14, 32), (0, 160, -92, 6, 34)]


def lily_pad(cx, cy, rx):
    ry = rx * 0.42
    notch = (f"M{cx:.1f} {cy:.1f} L{cx + rx * 0.2:.1f} {cy - ry:.1f} "
             f"C{cx + rx * 0.9:.1f} {cy - ry * 1.05:.1f} {cx + rx:.1f} {cy - ry * 0.3:.1f} {cx + rx:.1f} {cy:.1f} "
             f"C{cx + rx:.1f} {cy + ry * 0.6:.1f} {cx + rx * 0.5:.1f} {cy + ry:.1f} {cx:.1f} {cy + ry:.1f} "
             f"C{cx - rx * 0.6:.1f} {cy + ry:.1f} {cx - rx:.1f} {cy + ry * 0.6:.1f} {cx - rx:.1f} {cy:.1f} "
             f"C{cx - rx:.1f} {cy - ry * 0.6:.1f} {cx - rx * 0.6:.1f} {cy - ry:.1f} {cx - rx * 0.05:.1f} {cy - ry:.1f} Z")
    return ("shape", ("path", notch), PAD, None, 7, {"wobble": 1.0})


def lagoon():
    W, H = 1536, 1024
    L = [
        ("plain", ("path", f"M0 0 L{W} 0 L{W} {H} L0 {H} Z"), WATER),
        ("plain", ("path", f"M0 0 L{W} 0 L{W} 180 L0 180 Z"), SKY),
    ]
    # far shore: two rows of rounded bushes, then the grassy bank
    for cx, lobes in [
        (40, [(-40, 40, 56), (20, 70, 62), (80, 40, 50)]),
        (330, [(-50, 40, 50), (10, 76, 64), (70, 44, 52)]),
        (720, [(-60, 36, 46), (0, 64, 58), (60, 40, 48)]),
        (1060, [(-40, 44, 54), (30, 80, 66), (100, 40, 50)]),
        (1420, [(-50, 40, 50), (20, 72, 62), (90, 44, 56)]),
    ]:
        L.append(("union", bush(cx, 190, lobes), FAR_BUSH, None, 8))
    for cx, lobes in [
        (190, [(-30, 24, 38), (20, 42, 44), (64, 22, 34)]),
        (560, [(-36, 26, 40), (14, 44, 46), (60, 24, 34)]),
        (890, [(-30, 22, 36), (18, 38, 42)]),
        (1250, [(-36, 26, 40), (16, 46, 48), (66, 24, 36)]),
    ]:
        L.append(("union", bush(cx, 200, lobes), MID_BUSH, None, 8))
    L.append(("shape", ("path", "M-30 178 C60 160 150 158 240 172 C330 186 380 160 470 158 "
                                "C560 156 600 180 690 178 C780 176 830 150 930 156 C1030 162 1060 182 1160 180 "
                                "C1260 178 1300 156 1390 158 C1470 160 1520 176 1570 172 "
                                "L1570 214 C1400 226 1240 208 1060 222 "
                                "C880 234 700 212 520 224 C340 234 160 214 -30 226 Z"), BANK, None, 7))
    for x, h, lean in [(96, 150, -6), (128, 176, 3), (500, 140, 5), (1140, 168, -4), (1176, 140, 6), (1470, 150, -3)]:
        L += cattail(x, 214, h, lean)
    for x in (300, 820, 1330):
        L += reeds(x, 216, [(dx * 0.7, h * 0.55, hd, b, w * 0.7) for dx, h, hd, b, w in TUFT])

    # near shore: ripples, lily pads, the bank, pebbles, reeds and cattails
    for x0, y in [(640, 836), (1010, 858), (360, 872)]:
        L.append(("line", ("path", f"M{x0} {y} C{x0 + 20} {y - 6} {x0 + 50} {y - 6} {x0 + 70} {y}"), 5,
                  {"ink": WHITE, "opacity": 0.7}))
    L.append(lily_pad(720, 862, 58))
    L.append(lily_pad(840, 840, 40))
    for dx, dy in ((-12, 0), (12, 0), (0, -9), (-7, 8), (7, 8)):
        L.append(("shape", ("ellipse", 736 + dx, 846 + dy, 11, 9), FLOWER, None, 4, {"wobble": 0.3}))
    L.append(("blob", ("ellipse", 736, 848, 7, 6), "#ffd76a"))
    L.append(lily_pad(1030, 880, 46))
    L.append(("shape", ("path", "M-30 930 C120 916 300 926 460 918 C560 912 620 890 720 892 "
                                "C840 894 900 912 1000 920 C1160 930 1360 922 1570 926 "
                                "L1570 1060 L-30 1060 Z"), SHORE, None, 9))
    for cx, cy, rx in [(420, 960, 34), (470, 972, 22), (1180, 968, 30), (1480, 956, 26)]:
        L.append(("shape", ("ellipse", cx, cy, rx, rx * 0.62), PEBBLE, None, 7, {"wobble": 0.8}))
    L += reeds(40, 940, TUFT_TALL)
    L += reeds(620, 904, TUFT)
    L += reeds(920, 918, TUFT)
    for x, y in ((300, 960), (560, 990), (1000, 984), (1300, 972)):
        L += reeds(x, y, [(dx * 0.6, h * 0.45, hd, b, w * 0.7) for dx, h, hd, b, w in TUFT], "#7fae62")
    L += reeds(1500, 934, TUFT_TALL)
    for x, h, lean in [(58, 250, -5), (122, 196, 7), (1430, 240, -5), (1490, 196, 6)]:
        L += cattail(x, 940, h, lean)
    return {"size": (W, H), "seed": 5, "layers": L}


def build_assets():
    return {
        "octopus-caretaker": caretaker(),
        "octopus-detective": detective(),
        "footprint-webbed": footprint(),
        "star": star(),
        "lagoon-background": lagoon(),
    }
