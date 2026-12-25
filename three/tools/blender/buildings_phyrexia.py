"""Phyrexia's buildings: porcelain shells, black ribs, sinew and glowing oil. python3 buildings_phyrexia.py [name ...]

Footprints: hall 8 m, barracks, forge, stable, workshop, sanctum 6 m, house, depot, tower 4 m; fronts face +z.
"""
import math

from kit import run
from troops_phyrexia import S, spike

TAU = math.tau


def polar(r, a, y=0.0):
    """Point at angle a (degrees, 0 = front) round the middle."""
    a = math.radians(a)
    return (r * math.sin(a), y, r * math.cos(a))


def base(m, r, mat="black", h=.3, n=18, teeth=0):
    """Round foot of ribbed metal with a rim, growing into the ground."""
    m.lathe((0, 0, 0), [(r, 0), (r * .985, h * .5), (r * .93, h), (r * .86, h), (r * .84, h * .75), (0, h * .75)], mat, n)
    m.lathe((0, 0, 0), [(r * .86, h * .9), (r * .9, h * 1.25), (r * .94, h * .95)], "porcd", n)
    for i in range(teeth):
        a = 360 * (i + .5) / teeth
        p, q = polar(r * .95, a, h * .3), polar(r * 1.12, a, h * 2.2)
        spike(m, p, q, .12, "bone", polar(r * 1.13, a, h * .8))


def rib(m, pts, r, plate="porc", core="black", spikes=2, side=1):
    """A curved strut: black core, porcelain shell on its outer side, thorns along it."""
    m.tube(pts, r, core, 8)
    n = len(pts)
    rr = r if isinstance(r, (list, tuple)) else [r] * n
    for i in range(n - 1):
        a, b = pts[i], pts[i + 1]
        o = [(a[k] + b[k]) / 2 for k in range(3)]
        l = math.hypot(o[0], o[2]) or 1
        off = (o[0] / l * rr[i] * .45 * side, rr[i] * .25, o[2] / l * rr[i] * .45 * side)
        mix = lambda t: tuple(a[k] * (1 - t) + b[k] * t + off[k] for k in range(3))
        m.tube([mix(.06), mix(.45), mix(.92)], [rr[i] * .82, rr[i] * 1.12, rr[i + 1] * .8], plate if i % 3 != 1 else "pteam", 9)
        if i < spikes:
            q = mix(.8)
            spike(m, q, (q[0] + off[0] * 4.5, q[1] + .1 + rr[i] * 2, q[2] + off[2] * 4.5), rr[i] * .4, "bone")


def pipe(m, pts, r=.1, mat="gun", rings=True):
    m.tube(pts, r, mat, 8)
    if rings:
        for p in pts[1:-1]:
            m.ball(p, r * 1.35, "porcd", 8, 5)


def pool(m, r, y, glow="ichor", c=(0, 0), rim="porc"):
    m.lathe((c[0], y, c[1]), [(r, 0), (0, .02)], glow, 18)
    m.lathe((c[0], y, c[1]), [(r * .98, -.12), (r * 1.02, .1), (r * 1.16, .14), (r * 1.22, 0), (r * 1.2, -.2)], rim, 18)


def vertebrae(m, pts, w, mat="porc", thorn=.4):
    """A column of vertebrae along a path."""
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        c = [(a[k] + b[k]) / 2 for k in range(3)]
        q = w[i] if isinstance(w, (list, tuple)) else w
        L = math.dist(a, b)
        lean = (math.degrees(math.atan2(b[2] - a[2], b[1] - a[1])), 0, -math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])))
        m.lathe(c, [(q * .55, -L * .5), (q * .95, -L * .36), (q * 1.05, -L * .05), (q * .8, L * .22), (q * .55, L * .5)], mat if i % 4 != 2 else "pteam", 12, rot=lean)
        for s in S:
            spike(m, (c[0] + s * q * .8, c[1], c[2]), (c[0] + s * (q + thorn), c[1] + thorn * .55, c[2] - thorn * .3), q * .26, "bone")
        spike(m, (c[0], c[1], c[2] - q * .8), (c[0], c[1] + thorn * .6, c[2] - q - thorn), q * .26, "bone")


def maw(m, p, yaw=0, w=1.2, h=1.7, glow="ichor"):
    """A gate like a mouth: arch of porcelain, teeth, light behind."""
    with m.at(p, (0, yaw, 0)):
        m.lathe((0, h * .5, 0), [(0, .02), (w * .5, 0)], "void", 14, "z", squash=(1, h / w))
        m.lathe((0, h * .5, 0), [(0, .05), (w * .3, .03)], glow, 12, "z", squash=(1, h / w))
        m.lathe((0, h * .5, 0), [(w * .5, -.2), (w * .5, .12), (w * .62, .2), (w * .7, .06), (w * .68, -.2)], "porc", 16, "z", squash=(1, h / w))
        for i in range(9):
            a = math.radians(-20 + i * 27.5)
            c, s = math.cos(a), math.sin(a)
            if s * h * .5 + h * .5 > .15:
                spike(m, (c * w * .54, h * .5 + s * h * .54, .1), (c * w * .27, h * .5 + s * h * .3, .16), .07, "bone")


# --- the buildings ---

def hall(m):
    """The Furnace Core: a beating furnace held by curved ribs."""
    base(m, 3.75, h=.4, n=24, teeth=12)
    m.lathe((0, 0, 0), [(2.9, .3), (2.7, 1.0), (2.2, 1.5), (1.7, 1.7), (0, 1.7)], "black", 20)
    for i in range(10):
        a = 36 * i + 18
        m.lathe(polar(2.62, a, .75), [(0, .5), (.35, .42), (.55, .1), (.5, -.35)], "porc" if i % 2 else "porcd", 9, rot=(38, a, 0))
    m.bone("heart", "root", (0, 3.1, 0))
    m.ball((0, 3.1, 0), (1.45, 1.55, 1.45), "vat", 20, 14)
    m.ball((0, 3.1, 0), (.8, .9, .8), "ichor", 12, 8)
    m.bone("root")
    for q, y in ((1.32, 2.2), (1.52, 3.1), (1.2, 4.0)):
        m.lathe((0, y, 0), [(q, -.08), (q + .1, -.05), (q + .1, .05), (q, .08)], "black", 20)
    for i in range(8):                                    # eight great ribs, lower at the front
        a = 45 * i + 22.5
        k = 1.0 if i in (0, 7) else 1.22 if i in (3, 4) else 1.1
        rib(m, [polar(3.05, a, .3), polar(3.0, a, 1.7 * k), polar(2.35, a, 3.3 * k), polar(1.35, a, 4.6 * k), polar(.62, a, 5.7 * k)], [.4, .36, .32, .25, .12], spikes=3)
    m.lathe((0, 4.5, 0), [(1.0, -.2), (.95, .3), (.6, .8), (.45, 1.6), (.62, 1.8), (.5, 2.1), (.3, 1.9), (0, 1.75)], "gun", 14)
    m.lathe((0, 6.35, 0), [(.42, 0), (0, .04)], "ichor", 12)
    for a in range(0, 360, 60):
        spike(m, polar(.5, a, 6.2), polar(1.0, a, 7.5), .13, "bone", polar(1.0, a, 6.6))
    m.points["smoke"] = (0, 6.6, 0)
    maw(m, (0, .35, 2.95), 0, 1.6, 2.1)
    for s in S:
        for yaw in (72, 128):
            pipe(m, [polar(1.7, s * yaw, 2.0), polar(2.7, s * yaw, 2.3), polar(3.35, s * yaw, 1.3), polar(3.5, s * yaw, .1)], .16)
        spike(m, (s * 1.35, .3, 3.3), (s * 1.5, 2.6, 3.7), .2, "porc", (s * 1.75, 1.3, 3.75), 8)
        m.sheet([[(s * 1.15 + x * .28, y, 3.42 + .05 * y) for x in (-1, 0, 1)] for y in (2.0, 1.4, .8)], "team", .03)
    return {"ao": 1.5}


def house(m):
    """An Incubation Vat with something in it."""
    base(m, 1.72, h=.3, teeth=7)
    m.lathe((0, 0, 0), [(1.3, .22), (1.2, .6), (1.0, .75), (0, .75)], "gun", 16)
    m.lathe((0, 0, 0), [(.95, .75), (1.08, 1.2), (1.05, 2.2), (.8, 2.8), (.35, 3.1), (0, 3.15)], "vat", 18)
    m.tube([(0, .8, 0), (.12, 1.3, .1), (-.05, 1.8, .05), (.05, 2.3, .15)], [.12, .3, .26, .13], "dsinew", 9)      # the sleeper
    m.ball((.05, 2.42, .22), (.17, .2, .19), "bone", 9, 6)
    for i in range(4):
        a = 90 * i + 45
        rib(m, [polar(1.4, a, .2), polar(1.36, a, 1.3), polar(1.2, a, 2.4), polar(.6, a, 3.2)], [.2, .18, .16, .09], spikes=2)
    m.lathe((0, 2.95, 0), [(.62, -.12), (.66, .1), (.4, .3), (.22, .55), (.3, .7), (0, .72)], "porc", 14)
    for a in (0, 120, 240):
        spike(m, polar(.35, a, 3.4), polar(.62, a, 4.1), .08, "bone")
    for y in (1.0, 2.0):
        m.lathe((0, y, 0), [(1.06, -.07), (1.16, -.04), (1.16, .04), (1.06, .07)], "black", 18)
    pipe(m, [(.3, 3.3, -.2), (1.0, 3.3, -.9), (1.45, 2.0, -1.0), (1.5, .1, -1.05)], .09)
    pipe(m, [(-.3, 3.3, -.2), (-1.1, 3.0, -.85), (-1.4, 1.6, -1.0), (-1.5, .1, -1.0)], .07, "sinew")
    m.ball((1.35, .35, .95), (.3, .36, .3), "vat", 9, 6)
    m.lathe((1.35, .1, .95), [(.34, 0), (.36, .12), (.3, .2)], "porcd", 10)
    m.ball((-1.4, .3, .9), (.24, .3, .24), "vat", 9, 6)
    m.lathe((-1.4, .1, .9), [(.28, 0), (.3, .1), (.24, .16)], "porcd", 10)
    return {"ao": 1.0}


def depot(m):
    """The Ichor Sump: a basin, a claw over it, and heaps of what the drones bring."""
    base(m, 1.8, h=.3, n=20)
    pool(m, 1.15, .42)
    for i in range(9):
        a = 40 * i + 20
        m.lathe(polar(1.42, a, .36), [(0, .3), (.2, .24), (.3, .02), (.28, -.15)], "porc" if i % 3 else "pteam", 8, rot=(24, a, 0))
    m.tube([(0, .2, -1.35), (0, 1.4, -1.6), (0, 2.5, -1.15)], [.22, .17, .15], "black", 8)
    vertebrae(m, [(0, .5, -1.45), (0, .95, -1.55), (0, 1.4, -1.6), (0, 1.85, -1.5), (0, 2.25, -1.3)], .22, thorn=.25)
    m.bone("claw", "root", (0, 2.5, -1.15))
    m.ball((0, 2.5, -1.15), .24, "gun", 9, 6)
    m.tube([(0, 2.5, -1.15), (0, 2.9, -.5), (0, 2.75, .1)], [.15, .13, .1], "black", 8)
    m.tube([(0, 2.55, -1.1), (0, 2.68, -.5), (0, 2.6, .05)], .05, "sinew", 6)
    m.ball((0, 2.7, .12), .16, "gun", 8, 5)
    m.tube([(0, 2.7, .12), (0, 1.75, .12)], .025, "claw", 5)
    m.ball((0, 1.7, .12), .13, "porc", 8, 5)
    for a in (0, 120, 240):
        x, _, z = polar(1, a)
        spike(m, (0, 1.68, .12), (x * .1, 1.12, .12 + z * .1), .05, "blade", (x * .34, 1.42, .12 + z * .34))
    m.bone("root")
    for i in range(15):
        a = i * 2.4
        m.rock((-1.25 + .28 * math.cos(a) * (i / 15) ** .5, .42 + .04 * (15 - i) / 5, 1.05 + .28 * math.sin(a) * (i / 15) ** .5), .11, "vein", .3, 1)
    for i in range(5):
        a = i * 1.257
        m.lathe((1.25 + .17 * math.cos(a), .32, 1.05 + .17 * math.sin(a)), [(.08, 0), (.095, .28), (0, .46)], "crystalg", 5, rot=(14 * math.sin(a), 0, -16 * math.cos(a)))
    pipe(m, [(1.2, .3, -.7), (1.65, .75, -.75), (1.75, .1, -.7)], .11)
    pipe(m, [(-1.2, .3, -.6), (-1.65, .8, -.7), (-1.72, .1, -.6)], .11)
    return {"ao": .9}


def barracks(m):
    """The Compleation Pit: a glowing pit ringed by arches and working arms."""
    base(m, 2.8, h=.42, n=24, teeth=8)
    pool(m, 1.45, .5)
    m.lathe((0, 0, 0), [(2.35, .3), (2.2, .75), (1.8, .8), (1.75, .4)], "gun", 24)
    for i in range(8):                                    # arches meet over the pit
        a = 45 * i + 22.5
        if i in (0, 7):
            continue
        rib(m, [polar(2.35, a, .3), polar(2.55, a, 1.5), polar(2.2, a, 2.8), polar(1.2, a, 3.8)], [.28, .26, .22, .12], spikes=3)
    m.lathe((0, 3.65, 0), [(1.12, -.14), (1.3, 0), (1.12, .16), (.98, 0), (1.12, -.14)], "porc", 20)
    m.lathe((0, 3.65, 0), [(.98, -.06), (.9, 0), (.98, .06)], "tglow", 20)
    for i, (a, n) in enumerate(((100, "claw"), (260, "claw2"), (180, "nod"))):     # surgeon arms
        x, _, z = polar(1.15, a)
        m.bone(n, "root", (x, 3.6, z))
        X = lambda r, y: polar(r, a, y)
        m.ball(X(1.12, 3.6), .2, "gun", 8, 5)
        m.tube([X(1.12, 3.6), X(1.0, 2.8), X(.45, 2.3)], [.11, .09, .07], "black", 7)
        m.ball(X(.98, 2.8), .13, "porc", 8, 5)
        spike(m, X(.45, 2.3), X(.15, 1.5), .06, "blade", X(.2, 2.0))
        spike(m, X(.45, 2.3), X(.42, 1.6), .045, "blade", X(.52, 1.95))
    m.bone("root")
    m.tube([(0, .4, 0), (.08, .95, .05), (0, 1.35, .1)], [.2, .24, .12], "dsinew", 8)       # half-made
    m.ball((0, 1.5, .14), (.14, .18, .15), "porc", 9, 6)
    for s in S:
        m.tube([(s * .15, 1.2, .08), (s * .5, 1.35, .2), (s * .62, .9, .3)], [.08, .07, .03], "sinew", 6)
    for s in S:                                          # the way out
        rib(m, [(s * .85, .3, 2.5), (s * 1.0, 1.3, 2.75), (s * .5, 2.2, 2.6)], [.2, .19, .08], spikes=2)
        m.sheet([[(s * 1.75 + x * .26, y, 2.2 - .06 * s * x) for x in (-1, 0, 1)] for y in (2.35, 1.7, 1.0)], "team", .03)
        m.tube([(s * 1.45, 2.38, 2.2), (s * 2.05, 2.38, 2.15)], .05, "bone", 6)
        m.tube([(s * 1.75, .3, 2.12), (s * 1.75, 2.4, 2.16)], [.09, .05], "black", 6)
    m.box((0, .32, 2.6), (1.3, .2, .8), "black", .04)
    pipe(m, [polar(1.9, 140, .7), polar(2.5, 140, 1.0), polar(2.75, 140, .1)], .13)
    pipe(m, [polar(1.9, 220, .7), polar(2.5, 220, 1.0), polar(2.75, 220, .1)], .13)
    return {"ao": 1.2}


def forge(m):
    """The Flesh Forge: a red furnace, vertebra chimneys and a hammer arm."""
    base(m, 2.7, "slag", .36, 20, 6)
    m.lathe((-.5, 0, -.6), [(1.7, .25), (1.75, 1.0), (1.45, 2.0), (.9, 2.7), (.5, 2.9), (0, 2.9)], "black", 18)
    m.lathe((-.5, 0, -.6), [(1.5, 2.0), (1.2, 2.55), (.75, 2.95), (.45, 3.1), (0, 3.12)], "porc", 18)
    for i in range(7):
        a = 51 * i + 30
        p = [polar(q, a, y) for q, y in ((1.8, .3), (1.86, 1.1), (1.5, 2.15), (.8, 2.95))]
        m.tube([(x - .5, y, z - .6) for x, y, z in p], [.13, .13, .11, .06], "pteam" if i % 3 == 1 else "porcd", 7)
    maw(m, (-.5, .35, 1.12), 0, 1.35, 1.5, "redglow")
    vertebrae(m, [(-1.3, 2.3, -1.3), (-1.4, 2.8, -1.4), (-1.45, 3.35, -1.45), (-1.42, 3.9, -1.45), (-1.35, 4.4, -1.4), (-1.3, 4.8, -1.35)], [.42, .4, .37, .34, .32], thorn=.3)
    vertebrae(m, [(.35, 2.4, -1.4), (.45, 2.8, -1.5), (.5, 3.25, -1.55), (.48, 3.7, -1.55)], [.34, .32, .3], thorn=.25)
    m.lathe((-1.3, 4.75, -1.35), [(.22, 0), (.36, .2), (.26, .22), (.0, .12)], "redglow", 10)
    m.points["smoke"] = (-1.3, 5.1, -1.35)
    with m.at((1.55, .3, 1.2)):                           # anvil of bone and the arm that strikes it
        m.lathe((0, 0, 0), [(.42, 0), (.28, .25), (.3, .5), (.5, .62), (.5, .78), (0, .78)], "gun", 12)
        m.box((0, .84, 0), (.52, .06, .1), "redglow", 0, (0, 25, 0))
    m.tube([(2.0, .3, -.4), (2.2, 1.6, -.5)], [.26, .18], "black", 8)
    m.lathe((2.1, .9, -.45), [(0, .4), (.24, .3), (.34, 0), (.3, -.25)], "porc", 10)
    m.bone("nod", "root", (2.2, 1.7, -.5))
    m.ball((2.2, 1.7, -.5), .25, "gun", 9, 6)
    m.tube([(2.2, 1.7, -.5), (2.0, 2.5, .1), (1.62, 2.35, .95)], [.17, .15, .12], "sinew", 8)
    m.lathe((2.04, 2.35, .0), [(0, .3), (.2, .2), (.27, 0), (.22, -.2)], "pteam", 9, rot=(40, 0, 20))
    m.box((1.58, 2.0, 1.08), (.42, .7, .42), "gun", .05, (0, 0, 4))
    m.box((1.58, 1.62, 1.08), (.5, .12, .5), "blade", .03, (0, 0, 4))
    m.bone("root")
    for i in range(4):                                    # finished blades on hooks
        x = -2.15 + i * .3
        m.poly([(-.05, 0), (.05, 0), (.08, -.6), (0, -.95), (-.06, -.6)], .03, "blade", "z", (x, 1.55, 1.75), .008)
    m.tube([(-2.4, 1.6, 1.75), (-1.1, 1.6, 1.75)], .045, "bone", 6)
    for x in (-2.35, -1.15):
        spike(m, (x, .2, 1.75), (x, 1.85, 1.75), .09, "black")
    pool(m, .5, .4, "redglow", (.55, 1.9), "gun")
    return {"ao": 1.2}


def tower(m):
    """The Spine Tower: a column of vertebrae with an eye that spits acid."""
    base(m, 1.6, h=.4, teeth=8)
    m.lathe((0, 0, 0), [(1.25, .3), (.95, .8), (.7, 1.3), (0, 1.3)], "black", 14)
    for i in range(5):
        a = 72 * i
        rib(m, [polar(1.35, a, .3), polar(1.2, a, 1.1), polar(.6, a, 2.0)], [.22, .19, .08], spikes=1)
    pts = [(.0 + .22 * math.sin(i * .5), 1.1 + i * .56, .24 * math.cos(i * .55) - .24) for i in range(11)]
    m.tube(pts, .26, "sinew", 8)
    vertebrae(m, pts, [.62, .6, .58, .56, .54, .52, .5, .5, .52, .56], thorn=.42)
    x, y, z = pts[-1]
    m.lathe((x, y, z), [(.4, -.1), (.85, .15), (.95, .4), (.6, .42), (0, .3)], "gun", 14)
    m.ball((x, y + .85, z), (.56, .56, .56), "vat", 14, 9)
    m.ball((x, y + .85, z), .34, "ichor", 10, 7)
    for i in range(6):
        a = 60 * i + 30
        p = lambda r, h: (x + polar(r, a)[0], y + h, z + polar(r, a)[2])
        rib(m, [p(.8, .3), p(.98, .85), p(.62, 1.6)], [.14, .13, .04], spikes=0)
        spike(m, p(.6, 1.55), p(.42, 2.15), .06, "bone")
    m.points["muzzle"] = (x, y + .9, z)
    for s in S:
        m.sheet([[(s * .78 + q * .25, h, .62) for q in (-1, 0, 1)] for h in (3.6, 2.9, 2.2)], "team", .03)
        m.tube([(s * .45, 3.62, .4), (s * 1.1, 3.62, .64)], .05, "bone", 6)
    return {"ao": 1.0}


def stable(m):
    """The Hound Kennels: three cages of ribs round a feeding pit."""
    base(m, 2.8, "slag", .3, 20)
    pool(m, .8, .32, "redglow", (0, .75), "porcd")
    for (x, z, yaw, k) in ((-1.35, -.95, 30, 1.0), (1.35, -.95, -30, 1.0), (0, -1.65, 0, 1.15)):
        with m.at((x, .22, z), (0, yaw, 0), k):
            m.lathe((0, 0, 0), [(1.05, 0), (1.05, .16), (0, .16)], "black", 14)
            for i in range(9):
                a = 60 + 30 * i
                m.tube([polar(1.0, a, .1), polar(1.08, a, .8), polar(.8, a, 1.5), polar(.25, a, 1.85)], [.075, .08, .07, .04], "bone", 6)
            m.lathe((0, 1.45, 0), [(.88, -.1), (.7, .25), (.4, .45), (0, .5)], "porc", 14)
            m.lathe((0, 1.45, 0), [(.9, -.12), (.95, -.02), (.86, .08)], "pteam", 14)
            for s in S:
                spike(m, (s * .62, .1, .85), (s * .3, 2.1, .7), .12, "porc", (s * .85, 1.2, 1.0), 7)
            m.box((0, .5, -.1), (.7, .5, 1.0), "void", .1)
            for s in S:
                m.ball((s * .13, .72, .42), (.05, .03, .03), "redglow", 6, 4)
            spike(m, (0, 1.9, 0), (0, 2.7, -.35), .1, "bone")
    for i, (x, z) in enumerate(((-1.7, 1.45), (1.7, 1.45))):    # hitching posts with chains
        spike(m, (x, .2, z), (x * 1.05, 1.9, z + .1), .15, "black", (x * 1.15, 1.0, z + .15), 7)
        m.sheet([[(x * 1.05 + q * .24, h, z + .14) for q in (-1, 0, 1)] for h in (1.55, 1.1, .7)], "team", .03)
        m.tube([(x, 1.0, z), (x * .75, .5, z - .1), (x * .5, .4, z - .4)], .03, "claw", 5)
    for i in range(12):
        a = i * 2.4
        m.tube([(1.0 * math.cos(a), .3, 1.75 + .5 * math.sin(a)), (1.0 * math.cos(a) + .25 * math.cos(i), .34, 1.75 + .5 * math.sin(a) + .25 * math.sin(i))], [.05, .035], "bone", 5)
    return {"ao": 1.0}


def workshop(m):
    """The Engine Foundry: a ribbed hall, a turning gear and a crane."""
    m.box((0, .16, 0), (5.6, .32, 5.6), "slag", .1)
    with m.at((-.55, .2, -.5)):
        for i in range(7):                                # barrel vault of alternating ribs and plates
            z = -1.9 + i * .62
            m.lathe((0, 0, z), [(1.75, -.31), (1.8, 0), (1.75, .31)], "black" if i % 2 else "porc", 14, "z", arc=180, squash=(1, 1.35), thick=.16)
            if not i % 2:
                m.lathe((0, 0, z), [(1.84, -.12), (1.95, 0), (1.84, .12)], "pteam" if i == 2 else "porcd", 14, "z", arc=180, squash=(1, 1.35), thick=.1)
                for a in (45, 90, 135):
                    r = math.radians(a)
                    spike(m, (1.85 * math.cos(r), 2.5 * math.sin(r), z), (2.25 * math.cos(r), 3.15 * math.sin(r), z - .3), .11, "bone")
        m.poly([(1.7 * math.cos(math.radians(a)), 2.32 * math.sin(math.radians(a))) for a in range(0, 181, 15)], .12, "gun", "z", (0, 0, -2.1))
        m.box((0, .5, 1.5), (2.9, .9, .1), "ichor", 0)
        maw(m, (0, .05, 2.0), 0, 1.9, 2.0)
    m.points["smoke"] = (-1.5, 4.3, -2.0)
    for x in (-1.5, .35):
        m.lathe((x, 1.9, -2.0), [(.38, 0), (.3, .8), (.26, 1.9), (.38, 2.15), (.38, 2.35), (.24, 2.35), (.2, 1.9)], "gun", 11)
    m.bone("spinz_2", "root", (1.95, 1.55, 1.2))
    m.lathe((1.95, 1.55, 1.2), [(.55, -.13), (.95, -.13), (.95, .13), (.55, .13), (.55, -.13)], "gun", 20, "z")
    for i in range(12):
        a = math.radians(30 * i)
        m.box((1.95 + 1.03 * math.cos(a), 1.55 + 1.03 * math.sin(a), 1.2), (.24, .2, .22), "gun", .03, (0, 0, 30 * i))
    for i in range(3):
        m.box((1.95, 1.55, 1.2), (1.3, .14, .16), "porc", .03, (0, 0, 60 * i))
    m.lathe((1.95, 1.55, 1.2), [(.26, -.22), (.26, .22), (0, .22)], "porc", 10, "z")
    m.bone("root")
    for s in S:
        m.box((1.95, .9, 1.2 + s * .3), (.28, 1.6, .12), "black", .03, taper=(.6, 1))
    m.tube([(2.15, .2, -1.3), (2.35, 2.2, -1.5), (2.2, 3.4, -1.2)], [.28, .22, .18], "black", 8)
    m.bone("claw", "root", (2.2, 3.4, -1.2))
    m.ball((2.2, 3.4, -1.2), .28, "porc", 9, 6)
    m.tube([(2.2, 3.4, -1.2), (2.1, 3.9, .0), (1.9, 3.6, .9)], [.17, .15, .1], "black", 8)
    m.tube([(1.9, 3.6, .9), (1.9, 2.95, .9)], .035, "claw", 5)
    for a in (0, 120, 240):
        x, _, z = polar(1, a)
        spike(m, (1.9, 2.95, .9), (1.9 + x * .08, 2.4, .9 + z * .08), .06, "blade", (1.9 + x * .34, 2.7, .9 + z * .34))
    m.bone("root")
    for s in S:
        m.sheet([[(-.55 + s * 1.75 + q * .26, h, 1.75) for q in (-1, 0, 1)] for h in (2.6, 1.9, 1.2)], "team", .03)
        m.tube([(-.55 + s * 1.4, 2.62, 1.72), (-.55 + s * 2.1, 2.62, 1.75)], .05, "bone", 6)
    for i in range(8):
        m.rock((-1.9 + .35 * math.cos(i * 2.4), .4, 2.2 + .3 * math.sin(i * 2.4)), .2, "slag" if i % 2 else "gun", .4, 1)
    return {"ao": 1.3}


def sanctum(m):
    """The Oil Cathedral: spires of porcelain over a window of green light."""
    m.box((0, .2, 0), (5.5, .4, 5.5), "black", .1)
    m.box((0, .5, 0), (4.9, .25, 4.9), "gun", .06)
    m.box((0, 2.1, -.3), (2.6, 3.2, 3.8), "black", .08, taper=(.86, .95))
    with m.at((0, 3.6, -.3)):
        for s in S:
            m.box((s * .62, .75, 0), (1.95, .16, 3.9), "porc", .03, (0, 0, -s * 57))
        for i in range(6):
            z = -1.7 + i * .68
            spike(m, (0, 1.5, z), (0, 2.35 if i % 2 else 2.05, z - .1), .1, "bone")
    for s in S:
        for i in range(4):                                # flying buttresses
            z = -1.9 + i * 1.05
            m.tube([(s * 2.25, .5, z), (s * 2.15, 2.0, z), (s * 1.15, 3.4, z)], [.2, .16, .1], "porc" if i % 2 else "porcd", 8)
            spike(m, (s * 2.2, 1.9, z), (s * 2.3, 3.4, z), .14, "bone")
            m.box((s * 1.24, 2.1, z + .5), (.1, 1.5, .4), "ichor", 0, (0, 0, s * 3.2))
        m.lathe((s * 1.45, .5, 1.75), [(.62, 0), (.55, .6), (.48, 3.2), (.58, 3.5), (.5, 3.8), (.32, 5.0), (.1, 6.6), (0, 7.1)], "porc", 12)
        for y, r in ((1.6, .56), (3.5, .62), (4.6, .42)):
            m.lathe((s * 1.45, y, 1.75), [(r, -.08), (r + .08, 0), (r, .08)], "pteam" if y == 3.5 else "gun", 12)
        for a in range(0, 360, 60):
            x, _, z = polar(1, a)
            spike(m, (s * 1.45 + x * .5, 3.75, 1.75 + z * .5), (s * 1.45 + x * .72, 4.9, 1.75 + z * .72), .09, "bone", (s * 1.45 + x * .75, 4.2, 1.75 + z * .75))
        m.box((s * 1.45, 2.6, 2.27), (.2, 1.1, .06), "ichor", 0)
    m.box((0, 2.3, 1.72), (1.8, 3.4, .4), "gun", .05)
    m.poly([(-1.0, 0), (0, 1.7), (1.0, 0)], .4, "porc", "z", (0, 3.95, 1.72), .05)
    m.lathe((0, 3.35, 1.95), [(0, .02), (.62, .0)], "ichor", 18, "z")
    m.lathe((0, 3.35, 1.95), [(.6, -.05), (.78, -.02), (.78, .1), (.6, .1), (.6, -.05)], "porc", 18, "z")
    for i in range(8):
        a = math.radians(45 * i)
        m.tube([(0, 3.35, 2.0), (.64 * math.cos(a), 3.35 + .64 * math.sin(a), 2.0)], .035, "black", 5)
    maw(m, (0, .55, 2.0), 0, 1.15, 1.7)
    m.bone("bob", "root", (0, 6.4, -.3))
    m.ball((0, 6.9, -.3), .34, "ichor", 12, 8)
    m.bone("spin", "bob", (0, 6.9, -.3))
    for i in range(3):
        a = 120 * i
        x, _, z = polar(.62, a)
        m.lathe((x, 6.9, z - .3), [(0, .45), (.1, .2), (.12, 0), (.08, -.25), (0, -.5)], "porc", 8)
    m.bone("root")
    for a in range(0, 360, 90):
        x, _, z = polar(.45, a + 45)
        spike(m, (x, 5.0, z - .3), (x * .9, 6.5, z * .9 - .3), .11, "porc", (x * 1.6, 5.8, z * 1.6 - .3), 7)
    for i in range(3):
        m.box((0, .12 + .1 * i, 2.95 - .2 * i), (1.7, .2, .5), "gun", .03)
    for s in S:
        m.sheet([[(s * 2.35, h, 2.0 + q * .3) for q in (-1, 0, 1)] for h in (2.8, 2.0, 1.3)], "team", .03)
        m.tube([(s * 2.3, .4, 2.0), (s * 2.35, 2.95, 2.0)], [.12, .06], "bone", 6)
        pool(m, .32, .52, "ichor", (s * 1.45, 2.65 - .1), "porcd")
    m.points["muzzle"] = (0, 6.9, -.3)
    return {"ao": 1.2}


BUILDINGS = {"hall": hall, "house": house, "depot": depot, "barracks": barracks, "forge": forge, "tower": tower, "stable": stable, "workshop": workshop, "sanctum": sanctum}
if __name__ == "__main__":
    run({"phyrexia_" + k: f for k, f in BUILDINGS.items()}, fine=.95)
