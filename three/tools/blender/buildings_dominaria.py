"""Dominaria's buildings: stone, timber and coloured roofs. python3 buildings_dominaria.py [name ...]

Footprints: hall 8 m, barracks, forge, stable, sanctum 6 m, house, depot, tower 4 m; fronts face +z.
"""
import math

from kit import run

S = (-1, 1)


def gable(m, c, w, d, h, mat="roof", over=.3, axis="z", thick=.12, wall=None, beam="dwood"):
    """Pitched roof over a w x d plan with its ridge along `axis`; `wall` fills the gable ends."""
    x, y, z = c
    with m.at((x, y, z), (0, 90 if axis == "x" else 0, 0)):
        if axis == "x":
            w, d = d, w
        ang = math.degrees(math.atan2(h, w / 2))
        L = math.hypot(h, w / 2) + over
        for s in S:
            cx, cy = s * (w / 2 + over * math.cos(math.radians(ang))) / 2, (h - over * math.sin(math.radians(ang))) / 2
            m.box((cx, cy + thick * .5, 0), (L, thick, d + over * 2), mat, .025, (0, 0, -s * ang))
            for q in S:                                   # barge boards
                m.box((cx, cy + thick * .35, q * (d / 2 + over)), (L, thick * 1.7, .09), beam, .015, (0, 0, -s * ang))
        m.tube([(0, h + thick * .9, -d / 2 - over * 1.1), (0, h + thick * .9, d / 2 + over * 1.1)], .1, beam, 7)
        if wall:
            for q in S:
                m.poly([(-w / 2, 0), (0, h), (w / 2, 0)], .12, wall, "z", (0, 0, q * (d / 2 - .06)))


def crenels(m, c, w, d, mat="stone", size=.42, h=.4, t=.24):
    """Battlements round a flat roof."""
    x, y, z = c
    m.box((x, y - .1, z), (w + .28, .2, d + .28), "trimstone", .03)
    for axis, L, W in ((0, w, d), (1, d, w)):
        n = max(2, round(L / (size * 1.75)))
        for s in S:
            for i in range(n + 1):
                a, b = -L / 2 + L * i / n, s * (W / 2 + .02)
                p = (x + a, y + h / 2, z + b) if axis == 0 else (x + b, y + h / 2, z + a)
                m.box(p, (size, h, t) if axis == 0 else (t, h, size), mat, .025)


def turret(m, x, z, r, h, y0=0.0, roof=1.7, mat="stone", flag=False):
    m.lathe((x, y0, z), [(r * 1.18, 0), (r * 1.14, .3), (r, .5), (r * .97, h - .5), (r * 1.2, h - .22), (r * 1.2, h), (0, h)], mat, 14)
    m.lathe((x, y0, z), [(r * 1.215, h - .24), (r * 1.25, h - .2), (r * 1.25, h - .06), (r * 1.2, h)], "trimstone", 14)
    m.lathe((x, y0 + h, z), [(r * 1.42, -.05), (r * 1.4, .02), (r * .75, roof * .52), (0, roof)], "roof", 14)
    m.lathe((x, y0 + h + roof, z), [(.05, -.12), (.07, 0), (.03, .1), (0, .3)], "gold", 7)
    for a in (30, 150, 270):
        slit(m, (x + math.sin(math.radians(a)) * r * .98, y0 + h * .62, z + math.cos(math.radians(a)) * r * .98), a)


def slit(m, p, yaw=0, h=.5, w=.16, lit=True):
    with m.at(p, (0, yaw, 0)):
        m.box((0, 0, 0), (w + .14, h + .16, .1), "trimstone", .02)
        m.box((0, 0, .03), (w, h, .08), "window" if lit else "void", 0)


def window(m, p, yaw=0, w=.5, h=.7, frame="dwood", arch=False, lit=True):
    with m.at(p, (0, yaw, 0)):
        m.box((0, 0, .02), (w + .16, h + .16, .1), frame, .02)
        m.box((0, 0, .05), (w, h, .08), "window" if lit else "void", 0)
        m.box((0, 0, .1), (.045, h, .03), frame, 0)
        m.box((0, .03, .1), (w, .045, .03), frame, 0)
        m.box((0, -h / 2 - .1, .07), (w + .26, .07, .18), frame, .015)
        if arch:
            m.lathe((0, h / 2 + .03, .02), [(w * .42, -.05), (w * .66, -.05), (w * .66, .08), (w * .42, .08), (w * .42, -.05)], frame, 10, "z", arc=180)


def door(m, p, yaw=0, w=1.0, h=1.7, stone="trimstone", arch=True):
    with m.at(p, (0, yaw, 0)):
        m.box((0, h * .4, .03), (w, h * .8, .1), "wood", .01)
        if arch:
            m.lathe((0, h * .8, .03), [(0, .05), (w / 2, .05), (w / 2, -.05)], "wood", 14, "z", arc=180)
            m.lathe((0, h * .8, .03), [(w / 2, -.1), (w / 2 + .17, -.1), (w / 2 + .17, .12), (w / 2, .12), (w / 2, -.1)], stone, 14, "z", arc=180)
        else:
            m.box((0, h * .84, .05), (w + .36, .18, .2), stone, .02)
        for s in S:
            m.box((s * (w / 2 + .085), h * .4, .04), (.17, h * .8, .22), stone, .02)
            m.box((s * w * .23, h * .42, .09), (w * .42, .07, .03), "iron", .008)
            m.box((s * w * .23, h * .7, .09), (w * .42, .07, .03), "iron", .008)
        m.ball((w * .06, h * .45, .11), .04, "iron", 6, 4)
        m.box((0, .06, .22), (w + .5, .12, .4), stone, .03)


def banner(m, p, yaw=0, w=.6, h=1.6, bone=True):
    """Cloth hanging from a bar on a wall, with a gold sun."""
    if bone:
        m.bone("root")
    with m.at(p, (0, yaw, 0)):
        m.tube([(-w * .62, 0, .1), (w * .62, 0, .1)], .035, "gold", 6)
        m.sheet([[(x * w / 2, -y - (.0 if abs(x) < .5 or y < h else -.22), .11 + .03 * math.sin(y * 3 + x)) for x in (-1, -.5, 0, .5, 1)] for y in (0, h * .33, h * .66, h)], "team", .03)
        m.lathe((0, -h * .42, .15), [(0, .03), (w * .16, .02), (w * .17, -.01)], "gold", 9, "z")
        for a in range(0, 360, 45):
            r = math.radians(a)
            m.box((math.cos(r) * w * .28, -h * .42 + math.sin(r) * w * .28, .15), (w * .14, .035, .03), "gold", 0, (0, 0, a))


def flag(m, x, y, z, h=1.5, k=1.0):
    m.bone("root")
    m.tube([(x, y, z), (x, y + h, z)], .04, "dwood", 6)
    m.ball((x, y + h, z), .07, "gold", 7, 5)
    n = "sway"
    if any(b[0] == n for b in m.bones):
        n = "sway_%d" % (sum(b[0].startswith("sway") for b in m.bones) + 1)
    m.bone(n, "root", (x, y + h * .8, z))
    m.sheet([[(x + .03 + t * 1.15 * k, y + h * .95 - v * .62 * k + (.12 * k * v - .06 * k) * t * 2 + .02 * math.sin(t * 6), z + .07 * math.sin(t * 6.5) * t) for t in (0, .2, .4, .6, .8, 1)] for v in (0, .5, 1)], "team", .025)
    m.bone("root")


def frame(m, w, h, d, c, posts=3, braces=True, mat="dwood", t=.13):
    """Timber framing laid over plastered walls."""
    x, y, z = c
    for s in S:
        for i in range(posts):
            a = -w / 2 + w * i / (posts - 1)
            m.box((x + a, y + h / 2, z + s * d / 2), (t, h, t), mat, .015)
        for q in (0, .5, 1):
            m.box((x, y + h * q, z + s * d / 2), (w + t, t, t * .9), mat, .015)
            m.box((x + s * w / 2, y + h * q, z), (t * .9, t, d + t), mat, .015)
        m.box((x + s * w / 2, y + h / 2, z), (t, h, t), mat, .015)
        if braces:
            for i in range(posts - 1):
                a = -w / 2 + w * (i + .5) / (posts - 1)
                L = math.hypot(w / (posts - 1), h / 2)
                an = math.degrees(math.atan2(h / 2, w / (posts - 1)))
                m.box((x + a, y + h * .25, z + s * d / 2), (L, t * .75, t * .7), mat, .012, (0, 0, an * (1 if i % 2 else -1)))


def barrel(m, x, z, y=0, k=1.0):
    m.lathe((x, y, z), [(0, 0), (.2 * k, 0), (.26 * k, .3 * k), (.2 * k, .6 * k), (0, .58 * k)], "wood", 10)
    for q in (.12, .48):
        m.lathe((x, y, z), [(.235 * k, (q - .03) * k), (.252 * k, q * k), (.235 * k, (q + .03) * k)], "iron", 10)


def crate(m, x, z, y=0, s=.5, yaw=0):
    with m.at((x, y, z), (0, yaw, 0)):
        m.box((0, s / 2, 0), (s, s, s), "wood", .02)
        for q in S:
            m.box((0, s / 2, q * s / 2), (s * 1.04, s * .12, .04), "dwood", .008, (0, 0, 40))
            for r in (.07, .93):
                m.box((0, s * r, q * s / 2), (s * 1.06, s * .13, .05), "dwood", .008)
                m.box((q * s / 2, s * r, 0), (.05, s * .13, s * 1.06), "dwood", .008)


def sack(m, x, z, y=0, k=1.0):
    m.loft([((x, y, z), .2 * k, .17 * k), ((x, y + .16 * k, z), .25 * k, .21 * k), ((x, y + .38 * k, z), .17 * k, .15 * k), ((x + .02, y + .48 * k, z), .06 * k, .06 * k), ((x + .03, y + .56 * k, z), .1 * k, .09 * k)], "sack", 9)


def chimney(m, x, z, y0, y1, w=.55, mat="rubble"):
    m.box((x, (y0 + y1) / 2, z), (w, y1 - y0, w), mat, .03, taper=.88)
    m.box((x, y1, z), (w + .1, .14, w + .1), "trimstone", .025)
    m.lathe((x, y1 + .05, z), [(w * .24, 0), (w * .2, .28), (w * .13, .28), (w * .13, .05)], "dstone", 8)
    m.points["smoke"] = (x, y1 + .35, z)


def fence(m, pts, h=.62):
    for a, b in zip(pts, pts[1:]):
        n = max(1, round(math.dist(a, b) / .9))
        for i in range(n + 1):
            x, z = a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n
            m.box((x, h / 2, z), (.09, h, .09), "dwood", .015, (0, i * 23, (-1) ** i * 2))
        yaw = math.degrees(math.atan2(-(b[1] - a[1]), b[0] - a[0]))
        for y in (.28, .52):
            m.box(((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), (math.dist(a, b) + .1, .07, .045), "wood", .012, (0, yaw, .8))


def bush(m, x, z, r=.3, bloom=False):
    m.rock((x, r * .6, z), r, "leafy", .5, 2, (1.1, .8, 1.1))
    if bloom:
        for i in range(7):
            a = i * .9
            m.ball((x + math.cos(a) * r * .85, r * (.8 + .4 * math.sin(i * 2)), z + math.sin(a) * r * .85), .05, "flower", 5, 3)


def plinth(m, w, d, h=.22, mat="rubble"):
    m.box((0, h / 2, 0), (w, h, d), mat, .06)


# --- the buildings ---

def hall(m):
    """The Keep: a great square tower inside four round ones."""
    plinth(m, 7.7, 7.7, .3)
    m.box((0, .5, 0), (6.9, .5, 6.9), "dstone", .08, taper=.98)
    m.box((0, 2.0, 0), (6.1, 3.2, 6.1), "stone", .06)
    crenels(m, (0, 3.62, 0), 6.1, 6.1)
    m.box((0, 4.9, -.35), (3.9, 3.4, 3.7), "stone", .06, taper=.97)
    crenels(m, (0, 6.65, -.35), 3.8, 3.6, size=.4)
    m.box((0, 7.1, -.35), (2.5, 1.2, 2.3), "stone", .04)
    gable(m, (0, 7.7, -.35), 2.5, 2.3, 1.6, wall="stone", over=.22)
    for x in S:
        for z in S:
            turret(m, x * 3.05, z * 3.05, .82, 4.7 if z > 0 else 5.4)
    for s in S:                                          # buttresses and tall windows
        for q in (-1.3, 0, 1.3):
            m.box((s * 3.12, 1.55, q), (.4, 2.5, .42), "dstone", .04, taper=(.4, 1))
            if q:
                slit(m, (s * 3.06, 2.4, q * .5), 90 * s, .8, .2)
        for q in S:
            window(m, (q * .85, 5.2, -.35 + s * 1.84), 0 if s > 0 else 180, .42, 1.0, "trimstone", True)
        window(m, (s * 1.94, 5.2, -.35), 90 * s, .42, 1.0, "trimstone", True)
    # the gatehouse
    m.box((0, 1.75, 3.35), (2.5, 3.1, 1.0), "stone", .05)
    crenels(m, (0, 3.4, 3.35), 2.5, 1.0, size=.34, h=.34)
    door(m, (0, .28, 3.86), 0, 1.4, 2.1)
    for i in range(3):
        m.box((0, .07 + .07 * i, 4.25 - .13 * i), (2.3 - .2 * i, .14 + .14 * i, .5), "trimstone", .03)
    for s in S:
        banner(m, (s * .98, 3.0, 3.86), 0, .42, 1.5)
        banner(m, (s * 1.98, 3.15, 3.08), 0, .7, 2.0)
        m.box((s * 1.0, 1.05, 3.98), (.09, .4, .09), "iron", .01)
        m.ball((s * 1.0, 1.33, 3.98), (.1, .16, .1), "ember", 7, 5)
    m.lathe((0, 7.95, .86), [(0, .03), (.33, .03), (.33, -.05)], "window", 14, "z")     # rose window
    m.lathe((0, 7.95, .86), [(.32, -.05), (.44, -.05), (.44, .07), (.32, .07), (.32, -.05)], "trimstone", 14, "z")
    for a in range(0, 180, 45):
        m.box((0, 7.95, .9), (.66, .05, .04), "trimstone", 0, (0, 0, a))
    flag(m, 0, 9.35, -.35, 1.7, 1.2)
    barrel(m, 2.35, 3.75, .28)
    barrel(m, 2.85, 3.95 - .1, .0, .9)
    crate(m, -2.35, 3.72, .28, .5, 14)
    return {"ao": 1.6, "grime": .5}


def house(m):
    m.box((0, .12, 0), (3.5, .24, 3.2), "rubble", .06)
    with m.at((0, 0, -.12)):
        m.box((0, .6, 0), (2.7, .9, 2.3), "rubble", .05)
        m.box((0, 1.55, 0), (2.6, 1.1, 2.2), "plaster", .02)
        frame(m, 2.66, 1.05, 2.26, (0, 1.03, 0), 4)
        gable(m, (0, 2.08, 0), 2.66, 2.26, 1.45, over=.32, axis="x", wall="plaster")
        for s in S:
            m.box((s * 1.34, 2.55, 0), (.1, .95, .1), "dwood", .01)
            window(m, (s * 1.35, 2.42, 0), 90 * s, .34, .4)
        window(m, (-.72, 1.55, 1.12), 0, .5, .55)
        window(m, (.05, 1.55, 1.12), 0, .34, .55)
        door(m, (.82, .22, 1.15), 0, .66, 1.5, "dwood", False)
        chimney(m, -1.0, -.62, .1, 4.0, .6)
        with m.at((.82, 1.78, 1.36), (22, 0, 0)):        # porch roof
            m.box((0, 0, 0), (1.15, .08, .7), "roof", .02)
        for s in S:
            m.box((.82 + s * .5, .98, 1.62), (.08, 1.5, .08), "dwood", .012)
        m.box((-.72, 1.14, 1.27), (.62, .14, .2), "wood", .02)
        for i in range(5):
            m.ball((-.96 + i * .12, 1.26, 1.29), .055, "flower" if i % 2 else "leafy", 5, 4)
    for i in range(9):                                   # firewood
        r, c = divmod(i, 4)
        m.tube([(1.5, .12 + .15 * r, -.9 + .17 * c + .08 * (r % 2)), (1.82, .12 + .15 * r, -.9 + .17 * c + .08 * (r % 2))], .08, "shaft", 7)
    fence(m, [(-1.7, .6), (-1.7, 1.65), (.2, 1.65)])
    bush(m, -1.3, 1.25, .26, True)
    bush(m, -.7, 1.3, .22, True)
    barrel(m, 1.5, 1.05, .1, .85)
    return {"ao": 1.0, "grime": .45}


def depot(m):
    """The Storehouse: an open timber barn full of goods."""
    m.box((0, .1, 0), (3.7, .2, 3.6), "wood", .03)
    for x in S:
        for z in (-1.45, 0, 1.45):
            m.box((x * 1.55, 1.1, z), (.18, 1.9, .18), "dwood", .025)
            m.box((x * 1.25, 1.75, z), (.1, .8, .1), "dwood", .012, (0, 0, x * 42))
    m.box((0, 1.0, -1.5), (3.1, 1.6, .1), "wood", .01)
    for s in S:
        m.box((s * 1.55, .55, -.75), (.08, .8, 1.4), "wood", .01)
        m.box((s * 1.55, 2.05, 0), (.2, .2, 3.3), "dwood", .025)
    gable(m, (0, 2.1, 0), 3.2, 3.0, 1.3, over=.3, wall=None)
    for z in (-1.45, 0, 1.45):
        m.box((0, 2.12, z), (3.2, .14, .14), "dwood", .02)
        m.box((0, 2.7, z), (.12, 1.1, .12), "dwood", .02)
    crate(m, -1.0, -1.0, .2, .6, 4)
    crate(m, -.4, -1.05, .2, .55, -8)
    crate(m, -.75, -1.0, .8, .5, 20)
    sack(m, .5, -1.0, .2)
    sack(m, 1.0, -.9, .2, 1.1)
    sack(m, .75, -.55, .2, .95)
    barrel(m, 1.1, .1, .2)
    barrel(m, 1.15, .65, .2, .9)
    m.box((-.85, .38, .5), (.9, .36, .7), "wood", .02)   # chest of gold, basket of crystals
    for i in range(16):
        a = i * 2.4
        m.rock((-.85 + .3 * math.cos(a) * (i / 16) ** .5, .6 + .05 * (16 - i) / 8, .5 + .22 * math.sin(a) * (i / 16) ** .5), .1, "vein", .3, 1)
    m.lathe((.2, .2, .75), [(0, 0), (.25, 0), (.34, .32), (.3, .32), (.24, .1)], "shaft", 10)
    for i in range(6):
        a = i * 1.05
        m.lathe((.2 + .14 * math.cos(a), .42, .75 + .14 * math.sin(a)), [(.06, 0), (.075, .22), (0, .36)], "crystalg", 5, rot=(12 * math.sin(a), 0, -14 * math.cos(a)))
    m.box((1.3, .55, 1.62), (.5, .06, 1.1), "wood", .01, (12, 0, 0))    # a handcart
    for s in S:
        m.lathe((1.3 + s * .32, .32, 1.5), [(.24, -.03), (.3, -.03), (.3, .03), (.24, .03), (.24, -.03)], "dwood", 12, "x")
        m.box((1.3 + s * .32, .32, 1.5), (.04, .5, .05), "wood", 0)
        m.box((1.3 + s * .32, .32, 1.5), (.04, .05, .5), "wood", 0)
    banner(m, (0, 2.95, 1.75), 0, .6, .8)
    return {"ao": 1.0, "grime": .3}


def barracks(m):
    m.box((0, .1, 0), (5.7, .2, 5.7), "dirt", .05)
    with m.at((0, 0, -1.35)):
        m.box((0, .25, 0), (5.4, .5, 2.8), "dstone", .06)
        m.box((0, 1.4, 0), (5.1, 2.0, 2.5), "stone", .05)
        gable(m, (0, 2.4, 0), 5.1, 2.5, 1.5, over=.3, axis="x", wall="stone")
        for x in (-1.75, -.75, 1.75):
            window(m, (x, 1.55, 1.26), 0, .4, .75, "trimstone", True)
        door(m, (.55, .3, 1.28), 0, .95, 1.6)
        for x in (-2.5, -1.25, 0 - .1, 1.25, 2.5):
            m.box((x, 1.05, 1.34), (.26, 1.7, .22), "dstone", .03, taper=(1, .3))
        for s in S:
            slit(m, (s * 2.56, 2.9, 0), 90 * s, .6)
        chimney(m, -1.7, -.6, 2.3, 4.6, .55, "dstone")
    turret(m, 2.35, .35, .72, 4.3, roof=1.6)
    with m.at((-1.9, 0, .55)):                            # weapon rack under a lean-to
        for s in S:
            m.box((s * .7, .9, .2), (.1, 1.6, .1), "dwood", .015)
        m.box((0, 1.72, -.1), (1.8, .08, 1.0), "roof", .02, (20, 0, 0))
        m.box((0, .75, .15), (1.4, .08, .08), "dwood", .01)
        for i in range(5):
            m.tube([(-.5 + i * .25, .2, .3), (-.5 + i * .25, 1.55, .1)], .018, "shaft", 5)
            m.poly([(-.04, 0), (0, .22), (.04, 0)], .02, "steel", "z", (-.5 + i * .25, 1.55, .1))
    for i, (x, z) in enumerate(((-.7, 1.7), (.75, 1.55))):    # training dummies
        m.tube([(x, 0, z), (x, 1.5, z)], .05, "dwood", 6)
        m.tube([(x - .45, 1.15, z), (x + .45, 1.15, z)], .04, "dwood", 6)
        m.loft([((x, .6, z), .13, .11), ((x, .95, z), .2, .15), ((x, 1.25, z), .17, .12)], "hay", 9)
        m.ball((x, 1.45, z), .14, "sack", 8, 6)
        m.lathe((x, 1.0, z + .15), [(0, .03), (.07, .02), (.12, 0)], "flower" if i else "team", 10, "z")
    for i in range(3):                                   # shields on the yard's fence
        m.poly([(-.18, .2), (0, .24), (.18, .2), (.17, -.05), (0, -.28), (-.17, -.05)], .05, "teamp" if i != 1 else "steel", "z", (-2.2 + i * .6, .45, 2.72), .012)
    fence(m, [(-2.7, .9), (-2.7, 2.65), (-.6, 2.65)])
    fence(m, [(1.1, 2.65), (2.7, 2.65), (2.7, 1.3)])
    banner(m, (1.55, 2.15, -.02), 0, .5, 1.35)
    flag(m, -2.55, .1, 2.55, 2.6, .9)
    return {"ao": 1.2, "grime": .45}


def forge(m):
    m.box((0, .1, 0), (5.6, .2, 5.5), "dirt", .05)
    with m.at((-.7, 0, -.9)):
        m.box((0, .25, 0), (3.8, .5, 3.2), "dstone", .06)
        m.box((0, 1.35, 0), (3.5, 1.9, 2.9), "rubble", .05)
        gable(m, (0, 2.3, 0), 3.5, 2.9, 1.5, over=.3, axis="x", wall="plaster")
        window(m, (-1.0, 1.45, 1.46), 0, .5, .6)
        door(m, (.4, .3, 1.47), 0, .9, 1.6)
        slit(m, (-1.76, 1.6, 0), -90, .6)
    m.lathe((1.75, 0, -1.4), [(1.05, 0), (1.0, .8), (.7, 2.2), (.52, 4.6), (.6, 4.75), (.6, 5.0), (.42, 5.0), (.4, 4.4)], "dstone", 12)     # the great chimney
    m.lathe((1.75, 0, -1.4), [(.62, 3.3), (.68, 3.36), (.66, 3.5), (.58, 3.54)], "iron", 12)
    m.points["smoke"] = (1.75, 5.1, -1.4)
    with m.at((1.55, 0, .25)):                            # furnace mouth and shed
        m.box((0, .7, -.55), (1.7, 1.4, .9), "dstone", .05)
        m.box((0, .75, -.08), (.95, .8, .1), "ember", 0)
        m.lathe((0, 1.12, -.1), [(.44, -.08), (.62, -.08), (.62, .1), (.44, .1), (.44, -.08)], "trimstone", 12, "z", arc=180)
        for s in S:
            m.box((s * .55, .7, -.05), (.18, .9, .18), "trimstone", .02)
            m.box((s * 1.0, 1.05, 1.5), (.14, 2.0, .14), "dwood", .02)
        m.box((0, 2.15, .55), (2.5, .1, 2.4), "roof", .025, (13, 0, 0))
        for s in S:
            m.box((s * 1.0, 2.05, .6), (.12, .12, 2.3), "dwood", .015, (13, 0, 0))
    with m.at((1.3, .2, 1.55)):                           # anvil on a stump
        m.lathe((0, 0, 0), [(.27, 0), (.24, .4), (0, .4)], "bark", 10)
        m.box((0, .47, 0), (.3, .12, .24), "iron", .02)
        m.box((0, .62, 0), (.62, .16, .22), "iron", .03)
        m.lathe((.31, .63, 0), [(.075, 0), (0, .26)], "iron", 8, "x")
        m.box((-.05, .72, 0), (.4, .04, .05), "ember", 0, (0, 20, 0))
    m.lathe((2.35, .2, 1.4), [(0, .02), (.24, 0), (.3, .5), (.25, .5), (.22, .4), (0, .4)], "wood", 11)
    with m.at((-1.9, .2, 1.7)):                           # a grindstone that turns
        for s in S:
            m.box((s * .2, .32, 0), (.08, .64, .3), "dwood", .012, taper=(1, .4))
        m.bone("spinx_4", "root", (-1.9, .82, 1.7))
        m.lathe((0, .62, 0), [(0, -.08), (.36, -.08), (.36, .08), (0, .08)], "trimstone", 14, "x")
        m.box((0, .62, 0), (.5, .06, .06), "iron", 0)
        m.bone("root")
    for i in range(3):
        m.tube([(-.9 + i * .22, .15, 2.35), (-.95 + i * .22, 1.2, 2.05)], .02, "steel", 5)
    m.box((-.68, .6, 2.2), (.9, .08, .08), "dwood", .01)
    for s in S:
        m.box((-.68 + s * .42, .4, 2.2), (.08, .8, .08), "dwood", .01)
    m.box((-.25, 2.2, 1.2), (.08, .08, 1.1), "iron", .01)    # sign: an anvil
    m.poly([(-.3, .12), (.3, .12), (.18, .0), (.1, -.05), (.14, -.18), (-.14, -.18), (-.1, -.05), (-.16, 0)], .06, "gold", "x", (-.25, 1.85, 1.45), .01)
    banner(m, (-1.55, 3.35, .62), 0, .5, .9)
    crate(m, -2.35, -.0 + 2.35, .2, .45, 30)
    for i in range(12):
        m.rock((2.4 + .3 * math.cos(i * 2.4), .25 + .08 * (i % 3), 2.2 + .25 * math.sin(i * 2.4)), .13, "iron", .3, 1)
    return {"ao": 1.2, "grime": .5}


def tower(m):
    m.box((0, .2, 0), (3.3, .4, 3.3), "rubble", .07)
    m.box((0, .75, 0), (2.8, .9, 2.8), "dstone", .06, taper=.86)
    m.box((0, 3.3, 0), (2.3, 4.7, 2.3), "stone", .05, taper=.92)
    for y in (2.3, 4.2):
        m.box((0, y, 0), (2.36 - .03 * y, .14, 2.36 - .03 * y), "trimstone", .03)
    m.box((0, 5.75, 0), (2.9, .2, 2.9), "dwood", .03)
    for a in range(4):
        with m.at((0, 0, 0), (0, 90 * a, 0)):
            for x in (-.85, 0, .85):
                m.box((x, 5.4, 1.2), (.14, .75, .14), "dwood", .02, (38, 0, 0))
            m.box((0, 6.2, 1.38), (2.86, .8, .12), "wood", .015)
            m.box((0, 6.62, 1.38), (2.95, .1, .2), "dwood", .015)
            for x in (-1.36, 0, 1.36):
                m.box((x, 6.75, 1.38), (.14, 1.9, .14), "dwood", .02)
            slit(m, (0, 3.3, 1.12), 0, .7)
            if a % 2:
                slit(m, (0, 4.75, 1.1), 0, .5)
    m.box((0, 7.72, 0), (3.0, .14, 3.0), "dwood", .02)
    m.box((0, 8.5, 0), (3.5, 1.7, 3.5), "roof", .02, taper=.06)
    m.lathe((0, 9.3, 0), [(.12, 0), (.1, .15), (.0, .5)], "gold", 8)
    door(m, (0, .38, 1.28), 0, .7, 1.4)
    for s in S:
        banner(m, (s * 1.13, 5.0, 0), 90 * s, .7, 2.0)
    m.ball((0, 6.75, 0), .16, "ember", 8, 6)
    m.lathe((0, 5.85, 0), [(.1, 0), (.06, .6), (.22, .8), (.24, .92), (.0, .85)], "iron", 9)
    flag(m, 0, 9.4, 0, 1.3, .85)
    m.points["muzzle"] = (0, 7.0, 0)
    return {"ao": 1.2, "grime": .5}


def stable(m):
    m.box((0, .08, 0), (5.7, .16, 5.7), "dirt", .05)
    with m.at((0, 0, -1.45)):
        m.box((0, .25, 0), (5.4, .5, 2.5), "rubble", .05)
        m.box((0, 1.15, -.15), (5.2, 1.8, 2.1), "wood", .02)
        gable(m, (0, 2.1, 0), 5.2, 2.5, 1.4, over=.35, axis="x", wall="wood")
        for i in range(4):
            x = -1.95 + i * 1.3
            m.box((x, .95, .93), (.95, 1.35, .06), "void", 0)
            m.box((x, .72, 1.02), (1.0, .8, .08), "dwood", .012)
            m.box((x, .72, 1.07), (1.15, .08, .04), "wood", .008, (0, 0, 38))
            m.box((x + .65, 1.2, 1.05), (.16, 1.9, .16), "dwood", .02)
        m.box((-2.6, 1.2, 1.05), (.16, 1.9, .16), "dwood", .02)
        # a horse looks out
        m.bone("nod", "root", (-.65, 1.35, -.6))
        with m.at((-.65, 0, .1)):
            m.tube([(0, 1.0, .6), (0, 1.38, .95), (0, 1.55, 1.08)], [.2, .15, .12], "horse", 9, .75)
            m.tube([(0, 1.62, 1.0), (0, 1.56, 1.14), (0, 1.4, 1.35), (0, 1.34, 1.43)], [.09, .115, .08, .065], "horse", 9, .8)
            for s in S:
                m.lathe((s * .055, 1.68, 1.04), [(.03, 0), (0, .13)], "horse", 5, rot=(-10, 0, -s * 14))
            m.tube([(0, 1.7, 1.05), (0, 1.5, .9), (0, 1.25, .72)], [.05, .06, .03], "mane", 6)
        m.bone("root")
    fence(m, [(-2.7, -.1), (-2.7, 2.7), (-.5, 2.7)])
    fence(m, [(.8, 2.7), (2.7, 2.7), (2.7, -.1)])
    for i, (x, z, k) in enumerate(((2.0, .6, 1), (2.05, 1.3, .9), (1.45, .5, .85))):
        m.lathe((x, .42 * k, z), [(0, -.4 * k), (.4 * k, -.38 * k), (.42 * k, .38 * k), (0, .4 * k)], "hay", 12, "x" if i % 2 else "z")
    m.lathe((2.0, 1.15, .95), [(0, -.36), (.36, -.35), (.38, .35), (0, .36)], "hay", 12, "z")
    m.box((-1.8, .34, 1.9), (1.3, .4, .5), "dwood", .03)      # trough
    m.box((-1.8, .5, 1.9), (1.14, .1, .36), "crystal", 0)
    m.lathe((0, 3.95, -1.45), [(.28, -.5), (.28, .3), (.0, .3)], "wood", 8)
    m.lathe((0, 4.2, -1.45), [(.42, 0), (0, .55)], "roof", 8)
    flag(m, -.5, .1, 2.7, 2.3, .8)
    for s in S:
        banner(m, (s * 2.58, 2.0, -.33), 0, .3, .9)
    return {"ao": 1.2, "grime": .35}


def sanctum(m):
    """The Tolarian Academy: a domed observatory with turning rings."""
    m.lathe((0, 0, 0), [(2.85, 0), (2.85, .22), (2.6, .24), (2.6, .46), (2.4, .48), (0, .48)], "trimstone", 20)
    m.lathe((0, 0, 0), [(2.15, .48), (2.1, .8), (1.95, .9), (1.92, 3.6), (0, 3.6)], "stone", 20)
    m.lathe((0, 0, 0), [(1.96, 3.35), (2.2, 3.55), (2.2, 3.8), (1.95, 3.85), (1.95, 3.35)], "trimstone", 20)
    for i in range(10):
        a = 36 * i
        r = math.radians(a)
        if i:
            m.lathe((2.25 * math.sin(r), .48, 2.25 * math.cos(r)), [(.17, 0), (.17, .12), (.115, .18), (.1, 2.75), (.17, 2.9), (.18, 3.05)], "trimstone", 9)
        with m.at((0, 0, 0), (0, a + 18, 0)):
            window(m, (0, 2.2, 1.9), 0, .42, 1.3, "trimstone", True)
    m.lathe((0, 3.8, 0), [(2.0, 0), (1.95, .5), (1.65, 1.15), (1.1, 1.65), (.45, 1.9), (0, 1.95)], "teamp", 22)
    for i in range(10):
        r = math.radians(36 * i)
        pts = [(q * math.sin(r), 3.8 + y + .03, q * math.cos(r)) for q, y in ((2.0, 0), (1.95, .5), (1.65, 1.15), (1.1, 1.65), (.45, 1.9))]
        m.tube(pts, .045, "gold", 5)
    m.lathe((0, 5.7, 0), [(.5, 0), (.5, .2), (.28, .3), (.2, .7), (.3, .78), (0, .8)], "gold", 12)
    m.ball((0, 7.35, 0), .34, "magic", 12, 8)
    for name, rr, rot in (("spin_2", .95, (70, 0, 20)), ("back_3", .72, (25, 0, 60))):
        m.bone(name, "root", (0, 7.35, 0))
        m.lathe((0, 7.35, 0), [(rr, -.03), (rr + .06, 0), (rr, .03), (rr - .05, 0), (rr, -.03)], "gold", 24, rot=rot)
        with m.at((0, 7.35, 0), rot):
            m.ball((rr, 0, 0), .1, "copper", 8, 5)
    m.bone("root")
    m.box((0, 1.5, 2.15), (1.7, 2.1, .7), "stone", .04)
    gable(m, (0, 2.55, 2.1), 1.7, .8, .75, over=.16, wall="trimstone")
    door(m, (0, .48, 2.52), 0, .9, 1.7)
    for i in range(3):
        m.box((0, .08 + .08 * i, 2.95 - .16 * i), (1.7 - .1 * i, .16 + .16 * i, .4), "trimstone", .03)
    for s in S:
        banner(m, (s * 1.2, 3.3, 2.0 - .2), s * 28, .5, 1.7)
        m.lathe((s * 2.35, 0, 2.35), [(.24, 0), (.2, .2), (.1, .3), (.09, 1.3), (.16, 1.4), (.0, 1.42)], "trimstone", 9)
        m.ball((s * 2.35, 1.6, 2.35), .17, "magic", 9, 6)
        bush(m, s * 2.45, -2.2, .4, True)
    m.points["muzzle"] = (0, 7.35, 0)
    return {"ao": 1.2, "grime": .35}


BUILDINGS = {"hall": hall, "house": house, "depot": depot, "barracks": barracks, "forge": forge, "tower": tower, "stable": stable, "sanctum": sanctum}
if __name__ == "__main__":
    run({"dominaria_" + k: f for k, f in BUILDINGS.items()}, fine=.95)
