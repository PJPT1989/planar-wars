"""Avishkar's buildings: marble, brass filigree, teal domes and blue aether. python3 buildings_avishkar.py [name ...]

Footprints as in buildings_dominaria.py; fronts face +z.
"""
import math

from buildings_dominaria import S, barrel, crate, flag, sack
from kit import run
from troops_avishkar import ring, swirl, tank


def base(m, w, d, h=.18, mat="sandst"):
    m.box((0, h / 2, 0), (w, h, d), mat, .04)
    m.box((0, h + .01, 0), (w - .3, .04, d - .3), "marble", .01)


def onion(m, c, r, h=None, mat="teamp", ribs=8, tip=1.0):
    """Swelling dome with brass ribs and a finial."""
    x, y, z = c
    h = h or r * 1.75
    prof = [(1.0, -.02), (1.0, .03), (.93, .06), (1.05, .2), (1.08, .34), (.98, .5), (.72, .66), (.38, .8), (.14, .91), (.05, 1.0)]
    m.lathe((x, y, z), [(r * a, h * b) for a, b in prof] + [(0, h * 1.0)], mat, 18)
    m.lathe((x, y, z), [(r * .98, -.06), (r * 1.13, -.03), (r * 1.13, .06), (r * .98, .1)], "brass", 18)
    for i in range(ribs):
        a = math.tau * i / ribs
        m.tube([(x + r * p * 1.015 * math.cos(a), y + h * q, z + r * p * 1.015 * math.sin(a)) for p, q in prof[2:]], .022 + .012 * r, "brass", 5)
    m.lathe((x, y + h, z), [(.05, -.08), (.1 * tip, .02), (.04, .1), (.08 * tip, .2), (.03, .28), (0, .62 * tip)], "brass", 9)


def arch(m, p, yaw=0, w=.6, h=1.2, fill="window", frame="brass", deep=.12):
    """Ogee window or doorway; p is the middle of its foot."""
    with m.at(p, (0, yaw, 0)):
        def out(k):
            a = w / 2 + k
            return [(-a, -k * .5), (a, -k * .5), (a, h * .55), (a * .92, h * .72), (a * .55, h * .88 + k * .4), (.0, h + k * 1.6), (-a * .55, h * .88 + k * .4), (-a * .92, h * .72), (-a, h * .55)]
        m.poly(out(.1), deep, frame, "z", (0, 0, 0), .015)
        m.poly(out(0), .06, fill, "z", (0, 0, deep * .5))


def lattice(m, p, yaw=0, w=.6, h=1.2):
    """Window behind a brass grille."""
    arch(m, p, yaw, w, h)
    with m.at(p, (0, yaw, 0)):
        for i in (-1, 0, 1):
            m.tube([(i * w * .26, .03, .11), (i * w * .26, h * (.82 if i else .95), .11)], .016, "dbrass", 4)
        swirl(m, (0, h * .5, .12), w * .3, "brass", 1.2, .02, "z")


def column(m, x, y, z, h, r=.13, mat="marble"):
    m.lathe((x, y, z), [(r * 1.5, 0), (r * 1.5, .07), (r * 1.05, .13), (r, .16), (r * .88, h - .16), (r * 1.3, h - .08), (r * 1.55, h - .05), (r * 1.55, h), (0, h)], mat, 10)
    for q in (.17, h - .19):
        ring(m, (x, y + q, z), r * 1.12, .025, "brass", segs=10)


def pipe(m, pts, r=.09, mat="coppr", joints=True):
    m.tube(pts, r, mat, 8)
    if joints:
        for p in pts[1:-1]:
            m.ball(p, r * 1.35, "brass", 8, 6)


def pennant(m, x, y, z, w=.5, h=1.1, yaw=0):
    with m.at((x, y, z), (0, yaw, 0)):
        m.tube([(-w * .6, 0, .08), (w * .6, 0, .08)], .03, "brass", 6)
        m.sheet([[(q * w / 2, -t * h - .1 * abs(math.sin(q * 3)) * (t == 1), .09 + .03 * math.sin(t * 5)) for q in (-1, -.5, 0, .5, 1)] for t in (0, .35, .7, 1)], "team", .025)
        ring(m, (0, -h * .42, .13), w * .26, .02, "brass", "z", 14)
        swirl(m, (0, -h * .42, .13), w * .2, "brass", 1.3, .018, "z")


def gear(m, c, r, axis="z", mat="brass", t=.1, teeth=12, hub="dbrass"):
    x, y, z = c
    m.lathe(c, [(r * .74, -t / 2), (r, -t / 2), (r, t / 2), (r * .74, t / 2), (r * .74, -t / 2)], mat, 20, axis)
    for i in range(teeth):
        a = math.tau * i / teeth
        u, v = r * 1.06 * math.cos(a), r * 1.06 * math.sin(a)
        d = math.degrees(a)
        s = r * .2
        if axis == "z":
            m.box((x + u, y + v, z), (s, s, t * .9), mat, .01, (0, 0, d))
        elif axis == "x":
            m.box((x, y + v, z + u), (t * .9, s, s), mat, .01, (-d, 0, 0))
        else:
            m.box((x + u, y, z + v), (s, t * .9, s), mat, .01, (0, -d, 0))
    for a in (0, 60, 120):
        rot = {"z": (0, 0, a), "x": (a, 0, 0), "y": (0, a, 0)}[axis]
        size = {"z": (r * 1.6, r * .13, t * .7), "x": (t * .7, r * .13, r * 1.6), "y": (r * 1.6, t * .7, r * .13)}[axis]
        m.box(c, size, hub, .01, rot)
    m.lathe(c, [(0, -t * .8), (r * .2, -t * .7), (r * .2, t * .7), (0, t * .8)], hub, 10, axis)


def lamp(m, x, z, h=1.5, y=.18):
    m.tube([(x, y, z), (x, y + h * .75, z), (x + .06, y + h, z), (x + .22, y + h + .06, z)], .035, "brass", 6)
    m.ball((x + .26, y + h - .06, z), .1, "aglow", 8, 6)
    m.lathe((x, y, z), [(.13, 0), (.1, .1), (.04, .16)], "dbrass", 8)


# --- the buildings ---

def hall(m):
    """The Consulate: a great dome over colonnades, four slender towers."""
    base(m, 7.8, 7.8, .26)
    m.box((0, .42, -.1), (6.9, .32, 6.8), "marble", .05)
    m.box((0, 1.75, -.4), (5.2, 2.5, 5.0), "marble", .05)
    m.box((0, 3.08, -.4), (5.6, .22, 5.4), "sandst", .04)
    m.box((0, 3.23, -.4), (5.4, .1, 5.2), "brass", .02)
    for i in range(5):
        x = -2.4 + i * 1.2
        if i != 2:
            column(m, x, .56, 2.62, 2.45)
        for s in S:
            z = -2.6 + i * 1.12
            column(m, s * 2.98, .56, z, 2.45)
            if i < 4:
                lattice(m, (s * 2.6, 1.0, z + .56), 90 * s, .52, 1.6)
    for x in (-1.8, 1.8):
        lattice(m, (x, 1.0, 2.1), 0, .6, 1.65)
    m.box((0, 1.9, 2.35), (2.0, 2.9, 1.0), "marble", .05)                             # porch
    arch(m, (0, .56, 2.86), 0, 1.25, 2.35, "awood", "brass", .18)
    for s in S:
        m.box((s * .3, 1.55, 2.99), (.5, .07, .03), "brass", .01)
        swirl(m, (s * .3, 1.05, 2.99), .17, "brass", 1.4, .026, "z", s)
        pennant(m, s * 2.4, 3.0, 2.72, .5, 1.3)
        tank(m, (s * 1.35, .56, 3.0), .16, .75)
    m.box((0, 3.45, 2.35), (2.2, .2, 1.2), "brass", .03)
    m.lathe((0, 3.5, 2.75), [(0, .06), (.55, .06), (.6, 0), (.6, -.1)], "teamp", 18, "z", arc=180)
    swirl(m, (0, 3.75, 2.84), .2, "brass", 1.5, .03, "z")
    for i in range(3):
        m.box((0, .44 - i * .13, 3.2 + i * .2), (2.2 + i * .25, .14, .55), "marble", .02)
    m.lathe((0, 3.28, -.4), [(2.0, 0), (2.0, .75), (2.12, .8), (2.12, .95), (0, .95)], "marble", 20)
    for a in range(0, 360, 36):
        r = math.radians(a)
        arch(m, (1.98 * math.sin(r), 3.36, -.4 + 1.98 * math.cos(r)), a, .42, .6, "aglow")
    onion(m, (0, 4.25, -.4), 1.8, 2.9, "teamp", 12, 1.5)
    for sx in S:
        for sz in S:
            x, z = sx * 3.15, sz * 3.0 - .1
            m.lathe((x, .26, z), [(.52, 0), (.5, .3), (.4, .4), (.36, 4.0), (.5, 4.1), (.5, 4.3), (0, 4.3)], "marble", 12)
            for y in (1.5, 2.8):
                ring(m, (x, y, z), .43, .06, "brass", segs=12)
            m.lathe((x, 4.56, z), [(.3, 0), (.3, .55), (0, .55)], "aglow", 8)
            for a in range(0, 360, 90):
                r = math.radians(a + 45)
                m.tube([(x + .36 * math.cos(r), 4.55, z + .36 * math.sin(r)), (x + .36 * math.cos(r), 5.12, z + .36 * math.sin(r))], .045, "brass", 6)
            onion(m, (x, 5.15, z), .42, .85, "tile", 6, .8)
    m.bone("spin_1", "root", (0, 7.55, -.4))                                            # orrery over the dome
    ring(m, (0, 7.55, -.4), .62, .03, "brass", segs=24, rot=(18, 0, 0))
    ring(m, (0, 7.55, -.4), .5, .025, "coppr", segs=24, rot=(-25, 0, 30))
    m.ball((.6, 7.6, -.4), .09, "aglow", 8, 6)
    m.ball((-.42, 7.42, -.65), .07, "aglow", 7, 5)
    m.bone("root")
    return {"ao": 1.3, "grime": .3}


def house(m):
    """Dwelling: whitewashed blocks, a roof garden, awnings."""
    base(m, 3.5, 3.5, .16)
    m.box((-.25, 1.0, -.3), (2.5, 1.7, 2.3), "marble", .06)
    m.box((-.25, 1.9, -.3), (2.65, .14, 2.45), "sandst", .03)
    m.box((-.65, 2.65, -.6), (1.6, 1.4, 1.6), "marble", .06)
    m.box((-.65, 3.4, -.6), (1.75, .13, 1.75), "brass", .025)
    onion(m, (-.65, 3.45, -.6), .66, 1.15, "teamp", 8, .8)
    arch(m, (.3, .18, .87), 0, .62, 1.35, "awood")
    lattice(m, (-.85, .65, .87), 0, .5, .9)
    lattice(m, (-.65, 2.15, .21), 0, .5, .95)
    lattice(m, (-1.46, 2.15, -.6), -90, .45, .9)
    lattice(m, (1.02, .7, -.4), 90, .5, .9)
    for i in range(4):                                    # striped awning
        m.sheet([[(-1.3 + (i + q) * .23, 1.72 - .3 * t, .9 + .55 * t) for q in (0, 1)] for t in (0, .5, 1)], "team" if i % 2 else "linen", .025)
    for x in (-1.28, -.4):
        m.tube([(x, .16, 1.42), (x, 1.42, 1.42)], .025, "awood", 5)
    for i, (x, z) in enumerate(((.75, .45), (.75, -.1), (.55, -1.15), (.8, -.7))):   # pots on the terrace
        m.lathe((x, 1.97, z), [(.09, 0), (.14, .16), (.11, .2), (0, .2)], "coppr", 8)
        m.rock((x, 2.33, z), .2, "leafy", .5, 1)
        if i % 2 == 0:
            m.ball((x + .08, 2.47, z + .06), .05, "flower", 6, 4)
    for s in (-1, 1):
        m.tube([(.95, 1.97, -.3 + s * 1.05), (.95, 2.3, -.3 + s * 1.05)], .03, "brass", 5)
    m.tube([(.95, 2.3, -1.35), (.95, 2.3, .75)], .03, "brass", 5)
    tank(m, (1.3, .16, -1.2), .2, .95)
    pipe(m, [(1.3, 1.25, -1.2), (1.3, 1.6, -1.2), (.98, 1.6, -1.2)], .05)
    m.lathe((1.2, .16, 1.15), [(.0, 0), (.2, 0), (.24, .3), (.15, .5), (.18, .56), (0, .5)], "coppr", 10)
    lamp(m, 1.45, .7, 1.2, .16)
    m.points["smoke"] = (.9, 2.6, -1.2)
    return {"ao": 1.0, "grime": .35}


def depot(m):
    """Aether Depot: a round glass gasholder in a brass cage."""
    base(m, 3.8, 3.8)
    m.lathe((0, .18, -.35), [(1.45, 0), (1.45, .3), (1.32, .4), (0, .4)], "marble", 18)
    m.lathe((0, .58, -.35), [(1.2, 0), (1.2, 1.5), (0, 1.5)], "aglass", 20)
    m.lathe((0, .6, -.35), [(.45, 0), (.62, .7), (.42, 1.42), (0, 1.42)], "aglow", 12)
    for a in range(0, 360, 45):
        r = math.radians(a + 22.5)
        x, z = 1.26 * math.cos(r), -.35 + 1.26 * math.sin(r)
        m.box((x, 1.33, z), (.1, 1.5, .1), "brass", .015, (0, -a - 22.5, 0))
    for y in (.6, 1.32, 2.06):
        ring(m, (0, y, -.35), 1.33, .06, "brass", segs=22)
    m.lathe((0, 2.1, -.35), [(1.34, 0), (1.3, .1), (.95, .42), (.4, .62), (.2, .66), (0, .66)], "teamp", 20)
    m.lathe((0, 2.72, -.35), [(.22, 0), (.26, .06), (.12, .14), (.12, .4), (.2, .45), (0, .6)], "brass", 10)
    pipe(m, [(1.15, .9, .1), (1.6, .9, .4), (1.6, .3, .7), (1.6, .3, 1.3)], .09)
    pipe(m, [(.12, 3.05, -.35), (.75, 3.0, -.9), (1.5, 2.2, -1.4), (1.5, .3, -1.4)], .07)
    with m.at((1.58, .95, .42), (0, 0, 0)):
        gear(m, (0, .02, .14), .16, "z", "coppr", .05, 8)
    for i, (x, z) in enumerate(((-1.35, 1.2), (-.95, 1.45), (-1.45, 1.6))):
        tank(m, (x, .24, z), .14, .5 + .1 * (i % 2))
    crate(m, .55, 1.45, .2, .5, 14)
    crate(m, .95, 1.15, .2, .42, -8)
    for i in range(6):
        m.lathe((-.2 + .13 * (i % 3), .24 + .045 * (i // 3), 1.5 + .05 * (i % 2)), [(0, 0), (.07, 0), (.07, .04), (0, .04)], "gold", 8)
    lamp(m, -1.65, .2, 1.4)
    return {"ao": 1.0, "grime": .3}


def barracks(m):
    """Guard Post: a horseshoe gate between two round towers, a drill court."""
    base(m, 5.8, 5.8, .2)
    m.box((0, 1.6, -1.5), (4.4, 2.8, 2.2), "sandst", .05)
    m.box((0, 3.05, -1.5), (4.65, .18, 2.45), "brass", .03)
    for i in range(9):                                    # pointed merlons
        x = -2.0 + i * .5
        for z in (-.4, -2.6):
            m.poly([(-.17, 0), (.17, 0), (.17, .22), (0, .46), (-.17, .22)], .14, "marble", "z", (x, 3.12, z), .02)
    for x in (-1.45, 1.45):
        lattice(m, (x, 1.1, -.38), 0, .5, 1.3)
    m.box((0, 1.95, -.6), (1.9, 3.5, 1.0), "marble", .05)
    m.box((0, 3.75, -.6), (2.1, .16, 1.2), "brass", .03)
    onion(m, (0, 3.85, -.75), .7, 1.25, "teamp", 8, 1.0)
    arch(m, (0, .22, -.08), 0, 1.1, 2.1, "awood", "brass", .18)
    swirl(m, (0, 2.95, -.07), .22, "brass", 1.6, .034, "z")
    for s in S:
        swirl(m, (s * .28, 1.1, .05), .15, "brass", 1.4, .024, "z", s)
        x = s * 2.3
        m.lathe((x, .2, -1.3), [(.82, 0), (.78, .4), (.68, .55), (.64, 3.5), (.82, 3.65), (.82, 3.9), (0, 3.9)], "marble", 15)
        ring(m, (x, 2.1, -1.3), .72, .07, "brass", segs=16)
        ring(m, (x, 4.02, -1.3), .86, .07, "brass", segs=16)
        for a in (0, 90 * s):
            r = math.radians(a)
            arch(m, (x + .66 * math.sin(r), 2.4, -1.3 + .66 * math.cos(r)), a, .3, .8)
        onion(m, (x, 4.12, -1.3), .72, 1.3, "tile", 8, .9)
        pennant(m, s * .8, 3.35, -.12, .34, 1.1)
    for i, (x, z) in enumerate(((-1.75, 1.2), (-.7, 1.75), (.5, 1.5))):              # clockwork sparring figures
        m.lathe((x, .22, z), [(.24, 0), (.2, .07), (.05, .14), (.045, .6)], "dbrass", 9)
        m.lathe((x, .85, z), [(0, -.1), (.15, -.05), (.21, .2), (.19, .4), (.06, .5), (0, .5)], "enamel" if i % 2 else "coppr", 10)
        m.ball((x, 1.47, z), .12, "brass", 8, 6)
        m.box((x, 1.47, z + .1), (.12, .03, .05), "aglow", 0)
        m.tube([(x - .42, 1.18, z), (x + .42, 1.18, z)], .032, "dbrass", 6)
    with m.at((2.35, .22, 1.1), (0, -90, 0)):              # lances in a rack
        m.box((0, .8, 0), (1.4, .07, .08), "awood", .01)
        m.box((0, .12, .1), (1.4, .1, .2), "awood", .01)
        for i in range(5):
            m.tube([(-.54 + i * .27, .1, .12), (-.54 + i * .27, 1.6, -.02)], .018, "awood", 5)
            m.lathe((-.54 + i * .27, 1.6, -.02), [(.05, 0), (0, .3)], "aglow" if i % 2 else "brass", 5)
    for s in S:
        for i in range(3):
            column(m, s * (1.05 + i * .8), .2, 2.65, .75, .07)
        m.box((s * 1.85, 1.0, 2.65), (1.9, .08, .14), "brass", .015)
    lamp(m, -2.65, 2.2, 1.6, .2)
    flag(m, 2.65, .2, 2.3, 2.4, .9)
    return {"ao": 1.2, "grime": .35}


def forge(m):
    """Gearworks: great wheels turning on the wall of a workshop."""
    base(m, 5.7, 5.7, .2)
    m.box((-.4, 1.45, -1.2), (4.3, 2.5, 2.7), "sandst", .05)
    m.box((-.4, 2.78, -1.2), (4.55, .18, 2.95), "brass", .03)
    m.lathe((-.4, 2.8, -1.2), [(0, -2.1), (1.3, -2.1), (1.3, 2.1), (0, 2.1)], "tile", 20, "x", arc=180, start=0, squash=(.8, 1))
    for x in (-2.5, -1.45, -.4, .65, 1.7):
        m.lathe((x, 2.8, -1.2), [(1.25, -.06), (1.38, -.06), (1.38, .06), (1.25, .06), (1.25, -.06)], "brass", 20, "x", arc=180, start=0, squash=(.8, 1))
    arch(m, (-1.55, .22, .17), 0, 1.0, 1.95, "awood", "brass", .18)
    lattice(m, (-2.57, .9, -1.2), -90, .8, 1.4)
    m.bone("spinz_2", "root", (.35, 1.75, .3))
    gear(m, (.35, 1.75, .3), .78, "z", "brass", .14, 16)
    m.bone("spinz_-4", "root", (1.42, 1.2, .3))
    gear(m, (1.42, 1.2, .3), .4, "z", "coppr", .12, 8)
    m.bone("spinz_-3", "root", (1.36, 2.42, .3))
    gear(m, (1.36, 2.42, .3), .48, "z", "dbrass", .1, 10, "brass")
    m.bone("root")
    for x, y in ((.35, 1.75), (1.42, 1.2), (1.36, 2.42)):
        m.tube([(x, y, .05), (x, y, .45)], .06, "iron", 7)
    m.lathe((2.2, .2, -1.6), [(.6, 0), (.56, .5), (.36, .8), (.3, 3.9), (.44, 4.1), (.44, 4.3), (.28, 4.3), (.26, 3.8)], "coppr", 13)   # chimney
    for y in (1.4, 2.4, 3.4):
        ring(m, (2.2, .2 + y, -1.6), .4, .06, "brass", segs=13)
    m.points["smoke"] = (2.2, 4.7, -1.6)
    with m.at((1.5, .2, 1.55)):                           # crucible under a hammer
        m.lathe((0, 0, 0), [(.0, 0), (.5, 0), (.58, .3), (.5, .55), (.4, .55), (.36, .42), (0, .42)], "dbrass", 14)
        m.lathe((0, .44, 0), [(0, .03), (.38, .0)], "ember", 14)
        for s in S:
            m.tube([(s * .68, 0, 0), (s * .68, 1.5, 0), (0, 1.85, 0)], .06, "brass", 7)
        m.bone("bob_1", "root", (1.5, 1.4, 1.55))
        m.lathe((0, 1.05, 0), [(0, -.22), (.2, -.2), (.2, .08), (.07, .16), (.05, .78), (0, .78)], "iron", 10)
        m.bone("root")
    with m.at((-.35, .2, 1.95), (0, 15, 0)):              # workbench
        m.box((0, .62, 0), (1.3, .08, .6), "awood", .015)
        for x in S:
            for z in S:
                m.box((x * .56, .3, z * .22), (.08, .6, .08), "awood", .01)
        gear(m, (-.35, .7, .05), .18, "y", "brass", .06, 8)
        gear(m, (.05, .7, -.08), .13, "y", "coppr", .06, 8)
        m.poly([(-.15, -.18), (.15, -.18), (.17, .1), (0, .22), (-.17, .1)], .05, "teamp", "y", (.42, .69, 0), .01)
    tank(m, (-2.35, .22, 1.1), .24, 1.1)
    tank(m, (-2.35, .22, 1.75), .2, .8)
    pipe(m, [(-2.35, 1.5, 1.1), (-2.35, 2.2, 1.1), (-2.35, 2.2, .25)], .07)
    pennant(m, -.55, 2.5, .2, .4, .9)
    crate(m, -1.6, 2.35, .2, .5, 20)
    lamp(m, 2.55, 2.45, 1.5, .2)
    return {"ao": 1.2, "grime": .4}


def tower(m):
    """Aether Spire: a filigree needle holding a glowing sphere."""
    base(m, 3.3, 3.3, .22)
    m.lathe((0, .22, 0), [(1.25, 0), (1.2, .5), (1.0, .7), (.78, 1.6), (.62, 3.4), (.55, 4.8), (.78, 5.1), (.78, 5.3), (0, 5.3)], "marble", 16)
    for y, r in ((.95, 1.02), (2.2, .78), (3.6, .66), (5.45, .86)):
        ring(m, (0, y, 0), r + .04, .07, "brass", segs=18)
    m.lathe((0, 2.75, 0), [(.735, -.32), (.745, 0), (.71, .4), (.69, .4)], "teamp", 16)
    for a in range(4):                                    # brass vines
        r0 = math.tau * a / 4
        m.tube([((1.28 - .1 * t) * (1 - .055 * t) * math.cos(r0 + t * .5), .3 + t * .7, (1.28 - .1 * t) * (1 - .055 * t) * math.sin(r0 + t * .5)) for t in range(8)], [.075, .07, .065, .06, .055, .05, .045, .03], "brass", 6)
        arch(m, (.84 * math.sin(r0), 1.55, .84 * math.cos(r0)), math.degrees(r0), .32, .8) if a else None
        q = r0 + .78
        m.tube([(.75 * math.cos(q), 5.45, .75 * math.sin(q)), (1.05 * math.cos(q), 5.95, 1.05 * math.sin(q)), (.95 * math.cos(q), 6.6, .95 * math.sin(q)), (.5 * math.cos(q), 7.15, .5 * math.sin(q)), (.12 * math.cos(q), 7.4, .12 * math.sin(q))], [.075, .085, .07, .05, .03], "brass", 7)
    m.lathe((0, 7.4, 0), [(.16, -.06), (.2, .02), (.08, .12), (.1, .2), (0, .8)], "brass", 9)
    m.lathe((0, 5.5, 0), [(.45, 0), (.3, .12), (.12, .3), (0, .3)], "coppr", 12)
    m.bone("bob", "root", (0, 6.35, 0))
    m.ball((0, 6.35, 0), .46, "aglow", 14, 9)
    m.bone("spin_2", "root", (0, 6.35, 0))
    ring(m, (0, 6.35, 0), .72, .035, "coppr", segs=24, rot=(22, 0, 10))
    m.bone("root")
    arch(m, (0, .24, 1.22), 0, .65, 1.35, "awood")
    for s in S:
        pennant(m, s * .62, 4.9, 0, .5, 1.5, 90 * s)
        tank(m, (s * 1.3, .24, 1.3), .13, .6)
    m.points["muzzle"] = (0, 6.35, 0)
    return {"ao": 1.2, "grime": .3}


def stable(m):
    """Racing Garage: an open arcade with cycles, a finish arch and a fuel pump."""
    base(m, 5.8, 5.8, .18)
    m.box((0, 1.4, -2.2), (5.2, 2.4, .5), "marble", .04)
    for s in S:
        m.box((s * 2.45, 1.4, -1.2), (.4, 2.4, 2.4), "marble", .04)
    for i in range(4):
        column(m, -2.4 + i * 1.6, .2, .05, 2.2, .14)
    for i in range(3):
        x = -1.6 + i * 1.6
        m.lathe((x, 1.95, .05), [(.66, -.1), (.86, -.1), (.86, .1), (.66, .1), (.66, -.1)], "brass", 16, "z", arc=180, start=0)
        m.box((x, 1.45, -1.9), (1.2, 1.9, .06), "denamel", 0)
        ring(m, (x, 1.6, -1.86), .35, .04, "brass", "z")
        swirl(m, (x, 1.6, -1.86), .28, "brass", 1.5, .03, "z")
    for i in range(3):                                    # vaulted roof
        x = -1.6 + i * 1.6
        m.lathe((x, 2.65, -1.05), [(0, -1.45), (.82, -1.45), (.82, 1.25), (0, 1.25)], "tile", 16, "z", arc=180, start=0)
        for z in (-2.5, -1.15, .2):
            m.lathe((x, 2.65, z), [(.78, -.06), (.9, -.06), (.9, .06), (.78, .06), (.78, -.06)], "brass", 16, "z", arc=180, start=0)
        m.lathe((x, 2.65, .22), [(0, .02), (.78, .02), (.78, -.02)], "aglow" if i == 1 else "teamp", 16, "z", arc=180, start=0)
    m.box((0, 2.62, -1.1), (5.4, .14, 2.9), "brass", .02)
    for x, z, yaw, col in ((-1.6, -.75, 0, "teamp"), (0, -.65, 0, "enamel"), (1.55, 1.75, 35, "teamp")):                       # cycles
        with m.at((x, .2, z), (0, yaw, 0), .8):
            for q in (-.62, .68):
                m.lathe((0, .42, q), [(.32, -.08), (.42, -.06), (.42, .06), (.32, .08), (.32, -.08)], "tire", 16, "x")
                ring(m, (0, .42, q), .34, .03, "brass", "x", 16)
                for a in (0, 60, 120):
                    m.box((0, .42, q), (.03, .04, .6), "brass", 0, (a, 0, 0))
            m.loft([((0, .48, 0), .13, .4), ((0, .66, .02), .18, .5), ((0, .84, .1), .13, .34), ((0, .92, .14), .05, .16)], col, 11)
            m.box((0, .84, -.34), (.24, .08, .4), "rleather", .03)
            for s in S:
                m.tube([(s * .1, .44, .68), (s * .1, 1.05, .42)], .03, "brass", 6)
                m.tube([(0, 1.02, .42), (s * .3, 1.12, .26)], .024, "dbrass", 6)
                m.tube([(s * .16, .4, .1), (s * .2, .34, -.8)], .045, "coppr", 7)
            m.lathe((0, .92, .56), [(0, .05), (.08, .03), (.08, -.05)], "aglow", 9, "z")
    for s in S:                                           # finish arch
        m.tube([(s * 1.0 - 1.4, .18, 2.45), (s * 1.0 - 1.4, 2.0, 2.45)], .07, "brass", 8)
        m.ball((s * 1.0 - 1.4, 2.12, 2.45), .13, "aglow", 8, 6)
    for i in range(8):
        for j in range(2):
            m.box((-2.275 + i * .25, 1.62 + j * .22, 2.45), (.25, .22, .04), "team" if (i + j) % 2 else "linen", 0)
    m.lathe((2.35, .2, .75), [(0, 0), (.28, 0), (.26, .15), (.2, .2), (.2, .5)], "dbrass", 11)                              # pump
    tank(m, (2.35, .75, .75), .2, .65)
    m.tube([(2.2, .8, .85), (2.0, .4, 1.05), (1.9, .6, 1.25)], .03, "tire", 6)
    for i in range(3):
        m.lathe((-2.5, .3 + i * .2, 1.0), [(.2, -.09), (.34, -.08), (.34, .08), (.2, .09), (.2, -.09)], "tire", 14)
    lamp(m, 2.6, 2.6, 1.6)
    return {"ao": 1.2, "grime": .35}


def workshop(m):
    """Cannon Works: a dome-roofed foundry with a gantry and a gun being built."""
    base(m, 5.8, 5.8, .2)
    m.box((0, 1.4, -1.55), (5.1, 2.4, 2.2), "marble", .05)
    m.box((0, 2.7, -1.55), (5.35, .2, 2.45), "brass", .03)
    for s in S:
        m.lathe((s * 1.75, 2.8, -1.55), [(.85, 0), (.85, .3), (0, .3)], "sandst", 16)
        onion(m, (s * 1.75, 3.15, -1.55), .78, 1.2, "tile", 8, .9)
        lattice(m, (s * 1.9, .9, -.43), 0, .6, 1.4)
        lattice(m, (s * 2.57, .9, -1.55), 90 * s, .7, 1.4)
        m.box((s * 1.2, 1.4, -.35), (.24, 2.4, .3), "sandst", .03)
    m.box((0, 1.3, -.42), (2.2, 2.2, .1), "void", 0)
    m.box((0, 1.0, -.36), (1.9, .05, .03), "aglow", 0)
    m.box((0, 2.52, -.3), (2.8, .24, .4), "brass", .03)
    m.lathe((0, 2.8, -1.55), [(.7, 0), (.62, 1.3), (.8, 1.45), (.8, 1.6), (0, 1.6)], "marble", 14)                           # aether furnace
    m.lathe((0, 4.4, -1.55), [(.6, 0), (.6, .8), (0, .8)], "aglass", 14)
    m.lathe((0, 4.42, -1.55), [(.25, 0), (.36, .4), (.2, .75), (0, .75)], "aglow", 9)
    for a in range(0, 360, 60):
        r = math.radians(a)
        m.tube([(.64 * math.cos(r), 4.4, -1.55 + .64 * math.sin(r)), (.64 * math.cos(r), 5.2, -1.55 + .64 * math.sin(r))], .045, "brass", 6)
    onion(m, (0, 5.22, -1.55), .62, .95, "teamp", 8, .9)
    m.points["smoke"] = (.95, 4.3, -1.9)
    m.lathe((.95, 2.8, -1.95), [(.14, 0), (.12, 1.3), (.18, 1.35), (.18, 1.5), (.1, 1.5)], "coppr", 9)
    for s in S:                                           # gantry
        for z in (.35, 2.45):
            m.tube([(s * 1.35, .2, z), (s * 1.2, 2.3, z)], .07, "brass", 7)
        m.tube([(s * 1.2, 2.3, .2), (s * 1.2, 2.3, 2.6)], .08, "brass", 7)
    m.box((0, 2.42, 1.35), (2.7, .14, .22), "dbrass", .02)
    m.bone("sway", "root", (0, 2.4, 1.35))
    m.tube([(0, 2.4, 1.35), (0, 1.75, 1.35)], .02, "iron", 5)
    ring(m, (0, 1.62, 1.35), .13, .025, "iron", "x", 12)
    m.bone("root")
    with m.at((0, .2, 1.4), (0, 0, 0)):                    # the unfinished gun
        for z in (-.5, .5):
            m.box((0, .3, z), (.8, .12, .16), "awood", .02)
            for s in S:
                m.box((s * .32, .14, z), (.1, .32, .12), "awood", .015)
        m.lathe((0, .68, 0), [(0, -.85), (.16, -.82), (.34, -.6), (.36, -.25), (.24, .1), (.19, .7), (.26, 1.0), (.17, 1.0), (.14, .7)], "brass", 16, "z")
        for z, r in ((-.45, .37), (0, .29), (.4, .23)):
            m.lathe((0, .68, z), [(r - .04, -.04), (r, -.03), (r, .03), (r - .04, .04)], "coppr", 16, "z")
    for i, x in enumerate((-2.3, -2.05)):
        m.lathe((x, .72, 1.2 + i * .3), [(.4, -.05), (.5, -.05), (.5, .05), (.4, .05), (.4, -.05)], "brass", 16, "x", rot=(0, 14 * i, 0))
        for a in (0, 60, 120):
            m.box((x, .72, 1.2 + i * .3), (.05, .06, .85), "awood", 0, (a, 14 * i, 0))
    for i in range(6):                                    # shells
        a, b = i % 3, i // 3
        m.lathe((2.1 + a * .25, .22, 1.3 + b * .3), [(0, 0), (.1, 0), (.1, .32), (.05, .5), (0, .55)], "coppr" if (a + b) % 2 else "enamel", 9)
    tank(m, (2.4, .22, .5), .22, .95)
    pipe(m, [(2.4, 1.35, .5), (2.4, 1.9, .5), (2.4, 1.9, -.4)], .07)
    pennant(m, -1.9, 2.55, -.42, .4, .5)
    crate(m, 2.25, 2.3, .2, .5, 10)
    lamp(m, -2.65, 2.55, 1.5, .2)
    return {"ao": 1.2, "grime": .35}


def sanctum(m):
    """The Inventors' Fair: a round pavilion under a glass dome with an orrery."""
    m.lathe((0, 0, 0), [(2.85, 0), (2.85, .16), (2.6, .18), (2.6, .34), (2.35, .36), (2.35, .52), (0, .52)], "marble", 24)
    m.lathe((0, .17, 0), [(2.84, -.02), (2.88, 0), (2.84, .03)], "brass", 24)
    for i in range(10):
        a = math.tau * (i + .5) / 10
        column(m, 2.1 * math.sin(a), .52, 2.1 * math.cos(a), 2.3, .13)
        if i not in (0, 9):
            b = math.tau * i / 10
            m.sheet([[(2.02 * math.sin(b + q * .27), 2.75 - .25 * (1 - q * q) * t - .3 * t, 2.02 * math.cos(b + q * .27)) for q in (-1, -.5, 0, .5, 1)] for t in (0, 1)], "team" if i % 2 else "linen", .025)
    m.lathe((0, 2.82, 0), [(1.9, 0), (2.35, 0), (2.42, .12), (2.35, .3), (1.9, .34), (1.9, 0)], "marble", 24)
    m.lathe((0, 3.0, 0), [(2.4, -.05), (2.46, 0), (2.4, .05)], "brass", 24)
    prof = [(1.95, 0), (1.92, .5), (1.65, 1.1), (1.15, 1.6), (.5, 1.9)]
    m.lathe((0, 3.16, 0), prof, "aglass", 24)
    for i in range(12):
        a = math.tau * i / 12
        m.tube([(1.01 * r * math.cos(a), 3.16 + h, 1.01 * r * math.sin(a)) for r, h in prof], .045, "brass", 6)
    for r, h in (prof[1], prof[2], prof[3]):
        ring(m, (0, 3.16 + h, 0), r + .05, .035, "brass", segs=24)
    m.lathe((0, 5.05, 0), [(.6, -.05), (.62, .05), (.5, .12), (.5, .5), (0, .5)], "marble", 14)
    onion(m, (0, 5.6, 0), .55, .95, "teamp", 8, 1.3)
    m.lathe((0, .52, 0), [(.7, 0), (.62, .2), (.25, .32), (.18, 1.1), (.3, 1.2), (0, 1.2)], "brass", 14)                     # orrery inside
    m.ball((0, 2.15, 0), .42, "aglow", 13, 8)
    m.bone("spin_2", "root", (0, 2.15, 0))
    ring(m, (0, 2.15, 0), 1.05, .035, "brass", segs=26, rot=(12, 0, 0))
    m.ball((1.02, 2.15, 0), .15, "coppr", 9, 6)
    m.bone("back_1", "root", (0, 2.15, 0))
    ring(m, (0, 2.15, 0), 1.4, .03, "coppr", segs=26, rot=(-8, 0, 8))
    m.ball((-1.36, 1.96, 0), .19, "enamel", 9, 6)
    m.bone("root")
    for i in range(3):
        m.box((0, .44 - i * .15, 2.5 + i * .2), (1.4, .14, .5), "marble", .02)
    for s in S:
        lamp(m, s * 1.0, 2.62, 1.7, .2)
        x = s * 2.35
        m.lathe((x, .18, 1.35), [(.3, 0), (.26, .5), (.34, .58), (0, .58)], "sandst", 10)                                      # small machines on show
        if s > 0:
            gear(m, (x, 1.05, 1.35), .25, "z", "brass", .08, 10)
        else:
            m.lathe((x, .78, 1.35), [(0, 0), (.12, .02), (.2, .2), (.1, .38), (0, .4)], "coppr", 10)
            for q in S:
                m.sheet([[(x + q * (.12 + u * .4), 1.05 + .15 * u, 1.35 - v * .22) for v in (0, 1)] for u in (0, 1)], "team", .015)
    m.points["muzzle"] = (0, 6.9, 0)
    return {"ao": 1.2, "grime": .25}


BUILDINGS = {"hall": hall, "house": house, "depot": depot, "barracks": barracks, "forge": forge, "tower": tower, "stable": stable, "workshop": workshop, "sanctum": sanctum}
if __name__ == "__main__":
    run({"avishkar_" + k: f for k, f in BUILDINGS.items()}, fine=.95)
