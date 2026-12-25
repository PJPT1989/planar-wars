"""Ravnica's buildings: tall Gothic city blocks, copper domes, coils of lightning. python3 buildings_ravnica.py [name ...]

Footprints as in buildings_dominaria.py; fronts face +z.
"""
import math

from buildings_dominaria import S, barrel, crate, door, flag, frame, gable, sack, slit, window
from kit import run


def spire(m, c, r, h, mat="slate", sides=8, tip="bronze", flare=1.25):
    """Steep pointed roof with a finial."""
    x, y, z = c
    m.lathe((x, y, z), [(r * flare, -.06), (r * flare, .02), (r * .86, h * .18), (r * .45, h * .55), (0, h)], mat, sides, start=180 / sides)
    m.lathe((x, y + h, z), [(.06, -.22), (.075, -.12), (.03, -.04), (.055, .06), (.02, .12), (0, .5)], tip, 7)


def pinnacle(m, x, y, z, k=1.0, mat="rtrim"):
    m.box((x, y + .18 * k, z), (.2 * k, .36 * k, .2 * k), mat, .02)
    m.box((x, y + .39 * k, z), (.27 * k, .07 * k, .27 * k), mat, .012)
    m.box((x, y + .66 * k, z), (.19 * k, .5 * k, .19 * k), mat, .012, taper=.08)


def buttress(m, x, z, h, yaw=0, d=.7, mat="rdstone"):
    """Stepped pier leaning on a wall that faces `yaw`; topped by a pinnacle."""
    with m.at((x, 0, z), (0, yaw, 0)):
        m.box((0, h * .3, d * .5), (.36, h * .6, d), mat, .03)
        m.box((0, h * .62, d * .36), (.32, .2, d * .72), "rtrim", .02, (24, 0, 0))
        m.box((0, h * .72, d * .25), (.3, h * .44, d * .5), mat, .03)
        pinnacle(m, 0, h * .92, d * .25, .9)


def lancet(m, p, yaw=0, w=.4, h=1.2, mull=True, lit=True):
    """Pointed window."""
    with m.at(p, (0, yaw, 0)):
        out = lambda k, q: [(-w / 2 - k, -h / 2 - k), (w / 2 + k, -h / 2 - k), (w / 2 + k, h * .22), (w * .3 + k * .8, h * .42 + q * .6), (0, h * .58 + q), (-w * .3 - k * .8, h * .42 + q * .6), (-w / 2 - k, h * .22)]
        m.poly(out(.1, .16), .12, "rtrim", "z", (0, 0, .0), .015)
        m.poly(out(0, 0), .06, "window" if lit else "void", "z", (0, 0, .05))
        if mull:
            m.box((0, 0, .09), (.045, h * .98, .04), "rdstone", 0)
            m.box((0, h * .06, .09), (w, .045, .04), "rdstone", 0)


def arch_door(m, p, yaw=0, w=1.1, h=2.0, steps=0):
    """Pointed doorway in three receding rings."""
    with m.at(p, (0, yaw, 0)):
        out = lambda k: [(-w / 2 - k, 0), (w / 2 + k, 0), (w / 2 + k, h * .55), (w * .32 + k * .85, h * .8 + k * .5), (0, h + k * 1.2), (-w * .32 - k * .85, h * .8 + k * .5), (-w / 2 - k, h * .55)]
        m.poly(out(.3), .16, "rtrim", "z", (0, 0, .0), .02)
        m.poly(out(.16), .16, "rdstone", "z", (0, 0, .06), .02)
        m.poly(out(0), .12, "dwood", "z", (0, 0, .12))
        for s in S:
            for q in (.2, .52):
                m.box((s * w * .24, h * q, .2), (w * .42, .08, .03), "bronze", .008)
            m.ball((s * .1, h * .36, .21), .04, "bronze", 6, 4)
        for i in range(steps):
            m.box((0, -.08 * (steps - i) + .04, .3 + .17 * i), (w + .9 + .1 * i, .09 * (steps - i), .5), "rtrim", .02)


def guild_banner(m, p, yaw=0, w=.6, h=1.7):
    """Long pennon with a cogwheel."""
    with m.at(p, (0, yaw, 0)):
        m.tube([(-w * .62, 0, .1), (w * .62, 0, .1)], .035, "bronze", 6)
        m.sheet([[(x * w / 2, -y - (.32 * (1 - abs(x)) if y >= h else 0), .11 + .03 * math.sin(y * 3 + x)) for x in (-1, -.5, 0, .5, 1)] for y in (0, h * .33, h * .66, h)], "team", .03)
        m.lathe((0, -h * .4, .15), [(w * .12, .02), (w * .24, .02), (w * .24, -.01), (w * .12, -.01), (w * .12, .02)], "bronze", 12, "z")
        for a in range(0, 360, 60):
            r = math.radians(a)
            m.box((math.cos(r) * w * .27, -h * .4 + math.sin(r) * w * .27, .15), (w * .1, w * .1, .03), "bronze", 0, (0, 0, a))


def lamp(m, x, z, h=1.7, y=0):
    m.lathe((x, y, z), [(.13, 0), (.1, .12), (.04, .2), (.035, h), (.09, h + .04), (0, h + .06)], "iron", 7)
    m.box((x, y + h + .2, z), (.17, .26, .17), "window", .02, taper=1.25)
    m.box((x, y + h + .4, z), (.29, .14, .29), "iron", .01, taper=.15)


def dome(m, c, r, mat="verdi", ribs=8, k=1.0):
    x, y, z = c
    m.lathe((x, y, z), [(r * 1.08, -.05), (r * 1.08, .06), (r, .1), (r * .97, r * .4 * k), (r * .74, r * .82 * k), (r * .35, r * 1.08 * k), (r * .16, r * 1.16 * k), (0, r * 1.18 * k)], mat, 18)
    for i in range(ribs):
        a = math.tau * i / ribs
        m.tube([(x + q * r * 1.01 * math.cos(a), y + h * r * k, z + q * r * 1.01 * math.sin(a)) for q, h in ((1, .1 / r), (.97, .4), (.74, .82), (.35, 1.08))], .035, "bronze", 5)
    m.lathe((x, y + r * 1.15 * k, z), [(.16, 0), (.17, .05), (.09, .1), (.08, .3), (.13, .34), (.05, .5), (0, .95)], "bronze", 8)


def coil(m, c, r, h, turns=6, ball=.2, mat="coppr"):
    """Lightning coil: rings round a post with a glowing ball."""
    x, y, z = c
    m.lathe((x, y, z), [(r * .7, 0), (r * .55, h)], "dbronze", 10)
    for i in range(turns):
        t = i / max(1, turns - 1)
        q = r * (1.1 - .35 * t)
        m.lathe((x, y + h * (.08 + .84 * t), z), [(q * .7, -h * .05), (q, -h * .045), (q, h * .045), (q * .7, h * .05), (q * .7, -h * .05)], mat if i % 2 else "bronze", 14)
    m.ball((x, y + h + ball * .8, z), ball, "zap", 11, 7)


def pavement(m, w, d, h=.16):
    m.box((0, h / 2, 0), (w, h, d), "rdstone", .04)


# --- the buildings ---

def hall(m):
    """The Guildhall: a cathedral of the city, twin towers in front and a dome behind."""
    pavement(m, 7.8, 7.8, .24)
    m.box((0, .4, -.1), (7.1, .4, 7.0), "rdstone", .06, taper=.98)
    m.box((0, 2.3, -.35), (4.0, 3.6, 5.9), "rstone", .05)                          # nave
    gable(m, (0, 4.1, -.35), 4.0, 5.9, 2.5, "slate", .22, wall="rstone", beam="rtrim")
    for s in S:
        m.box((s * 2.6, 1.55, -.5), (1.5, 2.1, 5.3), "rstone", .05)                # side aisles
        m.box((s * 2.68, 2.75, -.5), (1.75, .12, 5.6), "slate", .02, (0, 0, -s * 24))
        for i in range(4):
            z = -2.65 + i * 1.42
            buttress(m, s * 3.33, z, 3.3, 90 * s, .62)
            m.tube([(s * 3.5, 2.95, z), (s * 2.9, 3.75, z), (s * 2.05, 3.95, z)], [.09, .1, .1], "rtrim", 6)             # flying arches
            if i < 3:
                lancet(m, (s * 3.36, 1.7, z + .71), 90 * s, .42, 1.2)
                lancet(m, (s * 2.02, 3.55, z + .71), 90 * s, .3, .6, False)
        x = s * 2.15                                                                 # front towers
        m.box((x, 2.9, 2.75), (1.5, 5.0, 1.5), "rstone", .05, taper=.96)
        m.box((x, 1.9, 2.75), (1.62, .14, 1.62), "rtrim", .03)
        m.box((x, 5.45, 2.75), (1.68, .2, 1.68), "rtrim", .04)
        m.box((x, 6.25, 2.75), (1.2, 1.5, 1.2), "rstone", .04)
        for a in range(4):
            r = math.radians(90 * a)
            lancet(m, (x + .6 * math.sin(r), 6.2, 2.75 + .6 * math.cos(r)), 90 * a, .36, .95, False)
            if a != 2:
                lancet(m, (x + .74 * math.sin(r), 4.1, 2.75 + .74 * math.cos(r)), 90 * a, .4, 1.4)
        for q in S:
            for w in S:
                pinnacle(m, x + q * .72, 5.55, 2.75 + w * .72, .95)
        spire(m, (x, 7.05, 2.75), .72, 2.7)
        guild_banner(m, (x, 3.25, 3.5), 0, .62, 1.7)
        lamp(m, s * 1.35, 3.72, 1.5, .24)
    arch_door(m, (0, .55, 3.02), 0, 1.35, 2.2, 4)
    m.box((0, 2.2, 2.6), (2.9, 3.4, .8), "rstone", .04)
    m.lathe((0, 4.35, 2.95), [(0, .06), (.62, .06), (.62, -.05)], "window", 16, "z")   # rose window
    m.lathe((0, 4.35, 2.95), [(.6, -.05), (.8, -.05), (.8, .12), (.6, .12), (.6, -.05)], "rtrim", 16, "z")
    for a in range(0, 180, 30):
        m.box((0, 4.35, 3.03), (1.25, .05, .05), "rtrim", 0, (0, 0, a))
    m.lathe((0, 4.35, 3.05), [(.0, .06), (.16, .05), (.18, 0)], "bronze", 10, "z")
    m.lathe((0, 5.2, -1.7), [(1.25, 0), (1.25, 1.35), (1.4, 1.42), (1.4, 1.56), (0, 1.56)], "rstone", 12, start=15)    # crossing
    for a in range(0, 360, 60):
        r = math.radians(a)
        lancet(m, (1.22 * math.sin(r), 5.95, -1.7 + 1.22 * math.cos(r)), a, .34, .85, False)
    dome(m, (0, 6.75, -1.7), 1.2, "teamp", 8, 1.05)
    flag(m, 0, 8.6, -1.7, 1.2, 1.0)
    return {"ao": 1.4, "grime": .45}


def house(m):
    """A tenement: narrow, tall, leaning over the street."""
    pavement(m, 3.5, 3.4)
    m.box((-.3, 1.05, -.2), (2.2, 1.9, 2.1), "rbrick", .04)
    m.box((-.3, 2.05, -.12), (2.4, .14, 2.4), "dwood", .02)
    m.box((-.3, 2.85, -.12), (2.32, 1.5, 2.3), "plaster", .03)
    frame(m, 2.36, 1.45, 2.34, (-.3, 2.13, -.12), 4, True)
    m.box((-.3, 3.68, -.08), (2.52, .14, 2.52), "dwood", .02)
    gable(m, (-.3, 3.72, -.12), 2.4, 2.3, 1.9, "slate", .2, wall="plaster")
    window(m, (-.3, 4.4, 1.12), 0, .42, .6)
    for x in (-.95, .35):
        window(m, (x, 2.95, 1.07), 0, .4, .65)
        window(m, (x + .02, 1.2, .87), 0, .4, .6, "rtrim", True) if x < 0 else None
    door(m, (.35, .16, .88), 0, .62, 1.45, "rtrim")
    for s in S:
        window(m, (-.3 + s * 1.2, 2.95, -.1), 90 * s, .4, .65)
        window(m, (-.3 + s * 1.12, 1.25, -.1), 90 * s, .4, .6)
    m.box((1.15, 2.2, -.65), (.72, 4.2, .95), "rbrick", .04)                         # stair turret
    m.box((1.15, 4.35, -.65), (.84, .12, 1.07), "rtrim", .02)
    m.box((1.15, 5.0, -.65), (.86, 1.25, 1.08), "slate", .02, taper=.08)
    slit(m, (1.15, 3.3, -.16), 0, .6)
    slit(m, (1.52, 2.2, -.65), 90, .6)
    m.box((-1.05, 4.9, -.75), (.4, 1.9, .4), "rbrick", .03)                          # chimney pots
    for q in S:
        m.lathe((-1.05 + q * .1, 5.85, -.75), [(.09, 0), (.07, .28), (.05, .28), (.05, .1)], "coppr", 7)
    m.points["smoke"] = (-1.05, 6.2, -.75)
    m.tube([(-1.5, 2.6, 1.35), (0, 2.45, 1.5), (1.3, 2.75, .2)], .012, "shaft", 4)      # washing line
    for i, c in enumerate(("white", "team", "sack")):
        m.box((-.95 + i * .55, 2.33 - .02 * i, 1.42 + .02 * i), (.36, .4, .02), c, 0, (5, 8, 3 * (-1) ** i))
    lamp(m, 1.35, 1.35, 1.35, .14)
    barrel(m, -1.5, 1.2, .14, .8)
    crate(m, 1.4, .45, .14, .42, 12)
    return {"ao": 1.0, "grime": .5}


def depot(m):
    """The Counting House: a strong little bank with a loading bay."""
    pavement(m, 3.8, 3.8)
    m.box((0, 1.15, -.45), (3.2, 2.1, 2.4), "rstone", .05)
    m.box((0, 2.28, -.45), (3.45, .18, 2.65), "rtrim", .035)
    for x in (-1.5, -.6, .6, 1.5):
        m.box((x, 1.2, .8), (.2, 2.0, .14), "rtrim", .02)
        pinnacle(m, x, 2.36, .78, .7)
        pinnacle(m, x, 2.36, -1.66, .7)
    dome(m, (0, 2.4, -.45), .95, "verdi", 8, .95)
    arch_door(m, (0, .18, .78), 0, .8, 1.65)
    for s in S:
        lancet(m, (s * 1.05, 1.3, .78), 0, .36, .9)
        for z in (-1.05, .1):
            lancet(m, (s * 1.62, 1.3, z), 90 * s, .36, .9)
        guild_banner(m, (s * 1.05, 2.25, .92), 0, .34, .6) if s > 0 else None
    for i, (x, z) in enumerate(((-1.35, 1.35), (-.8, 1.5))):                         # iron-bound chests
        with m.at((x, .16, z), (0, 14 - 30 * i, 0)):
            m.box((0, .15, 0), (.5, .3, .34), "wood", .02)
            m.lathe((0, .3, 0), [(0, -.25), (.17, -.25), (.17, .25), (0, .25)], "wood", 10, "x", arc=180)
            for q in (-.18, .18):
                m.box((q, .2, 0), (.05, .42, .37), "bronze", .01)
    for i in range(14):
        a = i * 2.4
        m.lathe((-1.07 + .33 * math.cos(a) * (i / 14) ** .5, .17 + .02 * (14 - i) / 3, 1.72 + .1 * math.sin(a)), [(0, 0), (.055, 0), (.055, .02), (0, .02)], "gold", 7)
    for i, (x, z, h) in enumerate(((1.0, 1.4, .5), (1.4, 1.25, .62), (1.3, 1.65, .4))):  # jars of aether
        m.lathe((x, .16, z), [(0, 0), (.14, 0), (.15, h * .7), (.09, h), (0, h)], "crystal", 9)
        m.lathe((x, .16 + h, z), [(.1, -.03), (.11, .03), (.05, .08), (0, .08)], "bronze", 8)
    m.tube([(1.75, .16, -.9), (1.75, 2.9, -.9), (1.75, 3.05, -.2)], .06, "dwood", 6)      # crane
    m.tube([(1.75, 3.0, -.2), (1.75, 1.5, -.2)], .015, "shaft", 4)
    m.box((1.75, 1.3, -.2), (.36, .4, .36), "wood", .02)
    return {"ao": 1.0, "grime": .4}


def barracks(m):
    """The Legion Precinct: a gatehouse with a drill yard."""
    pavement(m, 5.8, 5.8)
    m.box((0, 1.7, -1.55), (5.3, 3.1, 2.4), "rbrick", .05)
    m.box((0, .45, -1.55), (5.45, .6, 2.55), "rdstone", .04)
    m.box((0, 2.0, -1.55), (5.4, .12, 2.5), "rtrim", .025)
    gable(m, (0, 3.25, -1.55), 5.3, 2.4, 1.7, "slate", .2, "x", wall="rbrick", beam="rtrim")
    for x in (-2.0, -1.1, 1.1, 2.0):
        lancet(m, (x, 2.65, -.33), 0, .34, .8)
        lancet(m, (x, 1.2, -.33), 0, .34, .8)
    for x in (-2.62, -1.55, 1.55, 2.62):
        buttress(m, x, -.36, 3.2, 0, .5)
    m.box((0, 2.5, -.6), (1.7, 4.7, 1.3), "rstone", .05)                             # gate tower
    m.box((0, 4.95, -.6), (1.95, .2, 1.55), "rtrim", .035)
    arch_door(m, (0, .16, .06), 0, .95, 1.9)
    m.lathe((0, 3.9, .07), [(0, .05), (.4, .05), (.42, -.03)], "white", 16, "z")        # clock
    m.lathe((0, 3.9, .07), [(.38, -.03), (.5, -.03), (.5, .09), (.38, .09), (.38, -.03)], "bronze", 16, "z")
    m.box((0, 4.02, .13), (.035, .27, .02), "void", 0)
    m.box((.08, 3.9, .13), (.19, .035, .02), "void", 0)
    for q in S:
        for w in S:
            pinnacle(m, q * .85, 5.02, -.6 + w * .65, .85)
        guild_banner(m, (q * .62, 3.2, .06), 0, .3, 1.0)
    spire(m, (0, 5.05, -.6), .82, 2.2)
    for i, (x, z) in enumerate(((-1.9, 1.25), (-1.0, 1.9), (1.7, 1.5))):                # iron practice dummies
        m.lathe((x, .16, z), [(.24, 0), (.2, .08), (.05, .14), (.045, .7)], "iron", 9)
        m.loft([((x, .75, z), .14, .1), ((x, 1.05, z), .2, .14), ((x, 1.35, z), .19, .12), ((x, 1.42, z), .08, .07)], "rleather" if i != 1 else "sack", 9)
        m.ball((x, 1.56, z), .12, "dbronze", 8, 5)
        m.tube([(x - .42, 1.22, z), (x + .42, 1.22, z)], .035, "dwood", 6)
    with m.at((2.45, .16, .7), (0, -90, 0)):                                         # halberd rack
        m.box((0, .75, 0), (1.3, .07, .08), "dwood", .01)
        m.box((0, .12, .1), (1.3, .1, .2), "dwood", .01)
        for i in range(5):
            m.tube([(-.5 + i * .25, .1, .12), (-.5 + i * .25, 1.7, -.02)], .018, "dwood", 5)
            m.poly([(0, 0), (.13, -.06), (.13, .16), (0, .1), (0, .3), (-.03, 0)], .02, "steel", "z", (-.5 + i * .25, 1.55, 0))
    for x0, x1 in ((-2.75, -.8), (.8, 2.75)):                                           # railings
        n = round((x1 - x0) / .28)
        for i in range(n + 1):
            m.box((x0 + (x1 - x0) * i / n, .5, 2.7), (.045, .75, .045), "iron", 0)
            m.box((x0 + (x1 - x0) * i / n, .92, 2.7), (.08, .13, .08), "bronze", 0, taper=.1)
        m.box(((x0 + x1) / 2, .78, 2.7), (x1 - x0, .05, .06), "iron", 0)
    for s in S:
        lamp(m, s * .8, 2.65, 1.5, .14)
    flag(m, -2.55, .16, 2.35, 2.5, .9)
    return {"ao": 1.2, "grime": .45}


def forge(m):
    """The Armory: a foundry hall under two chimneys."""
    pavement(m, 5.7, 5.7)
    m.box((-.5, 1.5, -1.1), (4.0, 2.7, 3.0), "rbrick", .05)
    m.box((-.5, .4, -1.1), (4.15, .5, 3.15), "rdstone", .04)
    for i in range(3):                                                                # saw-tooth roof with skylights
        z = -2.1 + i * 1.0
        m.box((-.5, 3.2, z), (4.2, .1, 1.18), "slate", .02, (30, 0, 0))
        m.box((-.5, 3.12, z + .47), (4.0, .5, .06), "window", 0)
        for x in range(6):
            m.box((-2.4 + x * .76, 3.12, z + .5), (.07, .54, .06), "dbronze", 0)
        for s in S:
            m.poly([(z - .5, 2.8), (z + .5, 2.8), (z + .5, 3.38)], .1, "rbrick", "x", (-.5 + s * 1.95, 0, 0))
    lancet(m, (-1.75, 1.6, .43), 0, .45, 1.1)
    arch_door(m, (-.55, .16, .42), 0, .95, 1.85)
    for z in (-1.9, -.4):
        lancet(m, (-2.52, 1.6, z), -90, .4, 1.1)
    for x, h in ((1.95, 5.6), (2.35, 4.7)):                                           # chimneys
        z = -1.9 if x < 2 else -.95
        m.lathe((x, 0, z), [(.55, 0), (.52, .6), (.38, .8), (.3, h - .4), (.4, h - .2), (.4, h), (.26, h), (.25, h - .5)], "rbrick", 11)
        for y in (h * .4, h * .66):
            m.lathe((x, y, z), [(.37, -.05), (.41, 0), (.36, .05)], "bronze", 11)
    m.points["smoke"] = (1.95, 5.8, -1.9)
    with m.at((1.7, .16, .9)):                                                        # open furnace and hammer
        m.box((0, .6, -.6), (1.4, 1.2, .8), "rdstone", .04)
        m.lathe((0, .62, -.2), [(0, .03), (.42, .03), (.42, -.05)], "ember", 14, "z")
        m.lathe((0, .62, -.2), [(.4, -.05), (.56, -.05), (.56, .1), (.4, .1), (.4, -.05)], "dbronze", 14, "z")
        m.box((0, .2, .55), (.75, .4, .55), "iron", .04)
        m.box((0, .43, .55), (.5, .06, .16), "ember", 0)
        for s in S:
            m.box((s * .5, .95, .55), (.13, 1.9, .16), "dbronze", .02)
        m.box((0, 1.9, .55), (1.2, .18, .26), "dbronze", .03)
        m.bone("bob_1", "root", (0, 1.2, .55))
        m.box((0, .82, .55), (.44, .42, .36), "iron", .04)
        m.tube([(0, 1.0, .55), (0, 1.95, .55)], .07, "steel", 8)
        m.bone("root")
    with m.at((-2.0, .16, 1.75)):                                                      # great gearwheel
        for s in S:
            m.box((s * .22, .4, 0), (.08, .8, .34), "dwood", .012, taper=(1, .4))
        m.bone("spinx_2", "root", (-2.0, .96, 1.75))
        m.lathe((0, .8, 0), [(.3, -.06), (.56, -.06), (.56, .06), (.3, .06), (.3, -.06)], "bronze", 18, "x")
        for a in range(0, 360, 30):
            r = math.radians(a)
            m.box((0, .8 + .6 * math.sin(r), .6 * math.cos(r)), (.11, .13, .12), "bronze", .01, (-a, 0, 0))
        for a in (0, 60, 120):
            m.box((0, .8, 0), (.07, .1, .9), "dbronze", 0, (a, 0, 0))
        m.tube([(-.26, .8, 0), (.26, .8, 0)], .06, "iron", 7)
        m.bone("root")
    guild_banner(m, (.75, 2.6, .43), 0, .5, 1.2)
    for i in range(3):                                                                # finished shields
        m.poly([(-.17, .3), (.17, .3), (.17, -.3), (-.17, -.3)], .04, "teamp" if i % 2 else "bronze", "z", (-.9 + i * .42, .5, 2.3), .012, (-14, 0, 0))
    crate(m, .6, 2.2, .16, .5, 20)
    barrel(m, 2.45, 2.3, .16, .95)
    lamp(m, -2.6, 2.6, 1.5, .14)
    return {"ao": 1.2, "grime": .55}


def tower(m):
    """Bell Tower."""
    pavement(m, 3.4, 3.4, .22)
    m.box((0, .7, 0), (2.5, 1.0, 2.5), "rdstone", .05, taper=.9)
    m.box((0, 3.2, 0), (2.0, 4.4, 2.0), "rstone", .05, taper=.95)
    m.box((0, 5.45, 0), (2.3, .2, 2.3), "rtrim", .035)
    for a in range(4):
        with m.at((0, 0, 0), (0, 90 * a, 0)):
            for x in S:
                m.box((x * .92, 2.9, .95), (.3, 4.6, .3), "rdstone", .03, taper=.8) if a % 2 == 0 else None
                m.box((x * .9, 6.2, .9), (.24, 1.4, .24), "rtrim", .03) if a % 2 == 0 else None
                pinnacle(m, x * 1.02, 6.95, 1.02, 1.0) if a % 2 == 0 else None
            lancet(m, (0, 3.6, .98), 0, .4, 1.4)
            m.poly([(-.8, .0), (-.62, .0), (-.5, .35), (0, .62), (.5, .35), (.62, 0), (.8, 0), (.8, .75), (-.8, .75)], .16, "rstone", "z", (0, 6.15, .92))
            m.box((0, 5.72, .95), (1.6, .3, .1), "rtrim", .015)
    m.box((0, 6.98, 0), (2.3, .16, 2.3), "rtrim", .03)
    m.bone("nod", "root", (0, 6.75, 0))
    m.lathe((0, 5.85, 0), [(.42, 0), (.4, .06), (.3, .25), (.24, .55), (.1, .68), (0, .7)], "bronze", 13)
    m.ball((0, 5.85, 0), .09, "iron", 7, 5)
    m.bone("root")
    m.box((0, 6.7, 0), (1.7, .12, .14), "dwood", .015)
    spire(m, (0, 7.1, 0), .98, 3.1, "slate", 8)
    arch_door(m, (0, .24, 1.2), 0, .65, 1.35)
    for s in S:
        guild_banner(m, (s * 1.0, 5.1, 0), 90 * s, .6, 1.9)
    guild_banner(m, (0, 2.65, 1.02), 0, .45, 1.0)
    lamp(m, 1.35, 1.35, 1.3, .2)
    m.points["muzzle"] = (0, 6.4, 0)
    return {"ao": 1.2, "grime": .45}


def workshop(m):
    """The Spark Foundry: coils, a boiler and a half-built cannon."""
    pavement(m, 5.8, 5.8)
    m.box((0, 1.4, -1.5), (5.2, 2.5, 2.3), "rstone", .05)
    m.box((0, .4, -1.5), (5.35, .5, 2.45), "rdstone", .04)
    m.lathe((0, 2.6, -1.5), [(0, -2.6), (1.15, -2.6), (1.15, 2.6), (0, 2.6)], "slate", 20, "x", arc=180, start=0)        # barrel roof
    for x in (-2.6, -1.3, 0, 1.3, 2.6):
        m.lathe((x, 2.6, -1.5), [(1.1, -.07), (1.24, -.07), (1.24, .07), (1.1, .07), (1.1, -.07)], "bronze", 20, "x", arc=180, start=0)
    m.box((0, 1.25, -.3), (2.2, 2.1, .12), "void", 0)                                   # wide gate
    for s in S:
        m.box((s * 1.2, 1.3, -.25), (.26, 2.3, .3), "rtrim", .03)
        lancet(m, (s * 1.95, 1.6, -.33), 0, .4, 1.1)
        lancet(m, (s * 2.62, 1.7, -1.5), 90 * s, .5, 1.2)
    m.box((0, 2.45, -.25), (2.9, .26, .34), "rtrim", .03)
    m.box((0, 1.0, -.28), (1.8, .06, .02), "ember", 0)
    coil(m, (-1.75, 3.6, -1.5), .42, 1.7, 7, .3)
    coil(m, (1.75, 3.6, -1.5), .42, 1.7, 7, .3)
    m.points["muzzle"] = (0, 4.8, -1.5)
    m.lathe((2.1, .16, .95), [(0, 0), (.62, 0), (.62, 1.3), (.5, 1.65), (.2, 1.8), (0, 1.8)], "coppr", 14)                 # boiler
    for y in (.35, 1.2):
        m.lathe((2.1, .16 + y, .95), [(.63, -.05), (.67, 0), (.63, .05)], "dbronze", 14)
    m.lathe((2.1, .75, 1.56), [(0, .06), (.2, .05), (.22, 0)], "ember", 10, "z")
    m.tube([(2.1, 1.9, .95), (2.1, 2.6, .8), (2.2, 2.9, -.3), (2.2, 2.9, -.7)], .12, "bronze", 8)
    m.lathe((1.6, 1.4, .95), [(.1, 0), (.09, 2.2), (.14, 2.25), (.14, 2.4), (.08, 2.4), (.07, 2.0)], "iron", 8)
    m.points["smoke"] = (1.6, 3.9, .95)
    with m.at((-1.0, .16, 1.35), (0, 24, 0)):                                            # cannon on trestles
        for z in (-.45, .5):
            m.box((0, .35, z), (.7, .1, .12), "dwood", .015)
            for s in S:
                m.box((s * .28, .18, z), (.09, .4, .1), "dwood", .012, (0, 0, s * 14))
        m.tube([(0, .58, -.8), (0, .6, .2), (0, .62, 1.0)], [.17, .15, .1], "dbronze", 11)
        for i in range(5):
            m.lathe((0, .59, -.35 + i * .24), [(.15, -.035), (.26 - .015 * i, -.03), (.26 - .015 * i, .03), (.15, .035), (.15, -.035)], "coppr" if i % 2 else "bronze", 14, "z")
    for i, s in enumerate(S):
        m.lathe((-2.35 + i * .25, .6, 1.4 + i * .9), [(.33, -.05), (.43, -.05), (.43, .05), (.33, .05), (.33, -.05)], "bronze", 14, "x", rot=(0, 20 * i, 0))
        for a in (0, 60, 120):
            m.box((-2.35 + i * .25, .6, 1.4 + i * .9), (.04, .05, .75), "wood", 0, (a, 20 * i, 0))
    m.bone("spinz_2", "root", (0, 2.95, -.2))
    for a in range(0, 360, 45):
        r = math.radians(a)
        m.box((.42 * math.cos(r), 2.95 + .42 * math.sin(r), -.15), (.12, .12, .1), "bronze", .01, (0, 0, a))
    m.lathe((0, 2.95, -.15), [(.2, -.045), (.39, -.045), (.39, .045), (.2, .045), (.2, -.045)], "bronze", 18, "z")
    for a in (0, 60, 120):
        m.box((0, 2.95, -.15), (.6, .07, .06), "dbronze", 0, (0, 0, a))
    m.bone("root")
    guild_banner(m, (-1.95, 2.55, -.3), 0, .0 + .45, .6)
    crate(m, 1.0, 2.4, .16, .55, 12)
    sack(m, .4, 2.5, .16, .9)
    lamp(m, -2.65, 2.65, 1.5, .14)
    flag(m, 2.6, .16, 2.55, 2.4, .85)
    return {"ao": 1.2, "grime": .5}


def sanctum(m):
    """The Guild Spire: a thin tower that gathers lightning."""
    m.lathe((0, 0, 0), [(2.85, 0), (2.85, .18), (2.55, .2), (2.55, .4), (0, .4)], "rdstone", 8, start=22.5)
    m.lathe((0, .4, 0), [(1.75, 0), (1.7, .4), (1.55, .5), (1.5, 2.8), (0, 2.8)], "rstone", 8, start=22.5)
    m.lathe((0, 3.2, 0), [(1.55, -.12), (1.75, 0), (1.75, .16), (1.5, .22)], "rtrim", 8, start=22.5)
    m.lathe((0, 3.3, 0), [(1.2, 0), (1.1, 2.6), (0, 2.6)], "rstone", 8, start=22.5)
    m.lathe((0, 5.9, 0), [(1.12, -.1), (1.35, .05), (1.35, .22), (1.0, .28)], "rtrim", 8, start=22.5)
    m.lathe((0, 6.1, 0), [(.8, 0), (.74, 1.1), (0, 1.1)], "rstone", 8, start=22.5)
    for a in range(0, 360, 45):
        r = math.radians(a)
        q = math.radians(a + 22.5)
        sr, cr = math.sin(r), math.cos(r)
        if a:
            lancet(m, (1.42 * sr, 1.95, 1.42 * cr), a, .42, 1.4)
        lancet(m, (1.06 * sr, 4.6, 1.06 * cr), a, .36, 1.5)
        lancet(m, (.7 * sr, 6.6, .7 * cr), a, .24, .6, False)
        x, z = 1.95 * math.sin(q), 1.95 * math.cos(q)
        m.box((x, 1.5, z), (.34, 2.3, .4), "rdstone", .03, (0, a + 22.5, 0), taper=(1, .7))
        pinnacle(m, x, 2.6, z, 1.15)
        m.tube([(x * .98, 2.75, z * .98), (x * .8, 3.6, z * .8), (x * .58, 4.0, z * .58)], [.08, .09, .08], "rtrim", 6)
        pinnacle(m, 1.25 * math.sin(q), 6.1, 1.25 * math.cos(q), .85)
    spire(m, (0, 7.2, 0), .82, 1.7, "teamp", 8, "bronze", 1.3)
    for a in range(0, 360, 120):                                                       # prongs round the spark
        r = math.radians(a)
        m.tube([(.1 * math.cos(r), 8.75, .1 * math.sin(r)), (.5 * math.cos(r), 9.15, .5 * math.sin(r)), (.42 * math.cos(r), 9.8, .42 * math.sin(r)), (.18 * math.cos(r), 10.1, .18 * math.sin(r))], [.05, .06, .045, .01], "bronze", 6)
    m.bone("bob", "root", (0, 9.5, 0))
    m.ball((0, 9.5, 0), .3, "zap", 12, 8)
    m.bone("spin_3", "root", (0, 9.5, 0))
    m.lathe((0, 9.5, 0), [(.62, -.025), (.67, 0), (.62, .025), (.58, 0), (.62, -.025)], "bronze", 22, rot=(20, 0, 14))
    m.bone("root")
    m.box((0, 1.4, 1.75), (1.5, 2.1, .8), "rstone", .04)
    gable(m, (0, 2.45, 1.72), 1.5, .9, 1.1, "slate", .14, wall="rstone", beam="rtrim")
    arch_door(m, (0, .42, 2.16), 0, .8, 1.6, 3)
    for s in S:
        guild_banner(m, (s * 1.2, 5.6, .55), s * 60, .5, 1.7)
        lamp(m, s * 1.25, 2.45, 1.5, .2)
        m.lathe((s * 2.2, .2, -2.0 + .3), [(.2, 0), (.16, .4), (.12, .5), (0, .5)], "rtrim", 8)
        m.ball((s * 2.2, .95, -1.7), .2, "zap", 9, 6)
    m.points["muzzle"] = (0, 9.5, 0)
    return {"ao": 1.2, "grime": .4}


BUILDINGS = {"hall": hall, "house": house, "depot": depot, "barracks": barracks, "forge": forge, "tower": tower, "workshop": workshop, "sanctum": sanctum}
if __name__ == "__main__":
    run({"ravnica_" + k: f for k, f in BUILDINGS.items()}, fine=.95)
