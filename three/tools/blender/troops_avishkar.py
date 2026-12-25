"""Avishkar's troops: inventors, aether weapons and brass machines. python3 troops_avishkar.py [name ...]"""
import math

from kit import run
from troops_dominaria import S, arm, belt, biped, legs, pauldron, rider, skirt, torso


def swirl(m, c, r, mat="brass", turns=1.6, w=.018, axis="z", way=1):
    """The curling filigree that decorates everything on Avishkar."""
    pts = []
    for i in range(15):
        t = i / 14
        a = way * t * turns * math.tau
        q = r * (1 - .85 * t)
        u, v = q * math.cos(a), q * math.sin(a)
        pts.append({"z": (c[0] + u, c[1] + v, c[2]), "x": (c[0], c[1] + v, c[2] + u), "y": (c[0] + u, c[1], c[2] + v)}[axis])
    m.tube(pts, [w * (1 - .5 * i / 14) for i in range(15)], mat, 5)


def ring(m, c, r, t, mat="brass", axis="y", segs=16, rot=(0, 0, 0)):
    m.lathe(c, [(r - t, -t), (r, -t), (r, t), (r - t, t), (r - t, -t)], mat, segs, axis, rot=rot)


def tank(m, c, r, h, mat="aglass", cap="brass", rot=(0, 0, 0)):
    """Glass bottle of aether between two brass caps."""
    with m.at(c, rot):
        m.lathe((0, 0, 0), [(0, 0), (r, 0), (r, h), (0, h)], mat, 10)
        m.lathe((0, 0, 0), [(r * .35, .02), (r * .4, h * .5), (r * .35, h - .02)], "aglow", 7)
        for y in (0, h):
            m.lathe((0, y, 0), [(0, -r * .35), (r * .8, -r * .3), (r * 1.15, -r * .12), (r * 1.15, r * .12), (r * .8, r * .3), (0, r * .35)], cap, 10)


def head(m, hair="bhair", beard=False):
    m.bone("head")
    m.tube([(0, 1.56, 0), (0, 1.68, .01)], [.07, .065], "tan", 8)
    m.loft([((0, 1.655, .035), .05, .06), ((0, 1.7, .025), .085, .1), ((0, 1.79, .012), .105, .122), ((0, 1.87, .005), .1, .115), ((0, 1.93, 0), .05, .06)], "tan", 10)
    m.box((0, 1.765, .14), (.025, .06, .04), "tan", .008)
    if hair:
        m.loft([((0, 1.72, -.04), .1, .095), ((0, 1.82, -.025), .122, .125), ((0, 1.9, -.01), .115, .125), ((0, 1.965, -.01), .055, .06)], hair, 10)
    if beard:
        m.loft([((0, 1.62, .06), .03, .03), ((0, 1.67, .06), .07, .07), ((0, 1.735, .06), .085, .085)], hair or "bhair", 8)


def turban(m, mat="team"):
    m.bone("head")
    m.loft([((0, 1.83, -.005), .125, .13), ((0, 1.87, -.01), .165, .17), ((0, 1.95, -.015), .17, .175), ((0, 2.02, -.02), .12, .13), ((0, 2.05, -.02), .04, .05)], mat, 12)
    for s in S:
        m.tube([(s * .15, 1.86, .06), (s * .06, 1.93, .16), (-s * .06, 2.0, .12), (-s * .12, 2.03, -.02)], [.03, .036, .034, .02], mat, 6)
    m.lathe((0, 1.93, .165), [(0, .02), (.03, .012), (.034, -.01)], "aglow", 8, "z")
    ring(m, (0, 1.93, .16), .046, .01, "brass", "z", 10)


def sash(m, mat="team"):
    """Cloth over the shoulder and round the waist."""
    m.bone("torso")
    m.sheet([[(x + q * .5, y + q, z) for q in (-.06, .06)] for x, y, z in ((-.2, 1.52, .09), (-.12, 1.4, .205), (0, 1.27, .22), (.13, 1.13, .185), (.19, 1.06, .1))], mat, .022)
    m.sheet([[(x + q * .5, y + q, z) for q in (-.06, .06)] for x, y, z in ((-.2, 1.52, .05), (-.12, 1.42, -.18), (0, 1.28, -.19), (.13, 1.13, -.16), (.19, 1.06, -.06))], mat, .022)


def worker(m):
    """Servo: a brass egg with one eye, on two bird legs."""
    m.bone("pelvis", "root", (0, .72, 0))
    m.bone("torso", "pelvis", (0, .8, 0))
    m.bone("head", "torso", (0, 1.3, .05))
    for s, n in zip(S, "RL"):
        m.bone("arm" + n, "torso", (s * .34, 1.1, 0))
        m.bone("fore" + n, "arm" + n, (s * .42, .86, 0))
        m.bone("thigh" + n, "pelvis", (s * .17, .72, 0))
        m.bone("shin" + n, "thigh" + n, (s * .19, .42, .03))
    m.bone("weapon", "foreR", (-.45, .62, .03))
    m.bone("torso")
    m.lathe((0, 1.0, 0), [(0, -.32), (.16, -.3), (.27, -.16), (.31, 0), (.28, .17), (.17, .29), (0, .32)], "brass", 15)
    m.lathe((0, 1.0, 0), [(.3, -.05), (.332, -.045), (.332, .045), (.3, .05)], "teamp", 15)
    ring(m, (0, 1.19, 0), .275, .02, "dbrass")
    m.lathe((0, .95, .27), [(.0, .07), (.085, .06), (.1, .02), (.1, -.03)], "dbrass", 11, "z")
    m.lathe((0, .95, .285), [(0, .07), (.065, .055)], "aglow", 10, "z")
    for s in S:
        swirl(m, (s * .2, 1.14, .235), .07, "coppr", 1.3, .012, "z", s)
    m.bone("head")                                        # the eye on its stalk
    m.tube([(0, 1.24, 0), (0, 1.38, .02)], [.07, .05], "dbrass", 8)
    m.ball((0, 1.48, .05), (.15, .14, .15), "brass", 11, 7)
    m.lathe((0, 1.48, .17), [(.07, -.03), (.1, -.02), (.1, .04), (.075, .05)], "dbrass", 11, "z")
    m.lathe((0, 1.48, .18), [(0, .035), (.045, .03), (.078, .0)], "aglow", 11, "z")
    m.sheet([[(x * .11, 1.6 - .03 * abs(x), z) for x in (-1, 0, 1)] for z in (.05, .16, .24)], "teamp", .02)
    for s in S:
        m.tube([(s * .1, 1.56, 0), (s * .17, 1.7, -.05), (s * .15, 1.82, -.1)], [.016, .012, .008], "coppr", 5)
        m.ball((s * .15, 1.83, -.1), .025, "aglow", 6, 4)
    for s, n in zip(S, "RL"):
        m.bone("arm" + n)
        m.ball((s * .34, 1.1, 0), .085, "dbrass", 8, 6)
        m.tube([(s * .35, 1.1, 0), (s * .42, .86, 0)], [.045, .036], "brass", 7)
        m.bone("fore" + n)
        m.ball((s * .42, .86, 0), .06, "coppr", 7, 5)
        m.tube([(s * .42, .86, 0), (s * .45, .66, .02)], [.04, .05], "brass", 7)
        if n == "L":
            for a in (-1, 0, 1):
                m.tube([(.45, .66, .02), (.45 + a * .06, .58, .05), (.45 + a * .03, .5, .05)], [.025, .022, .008], "dbrass", 5)
        m.bone("thigh" + n)
        m.ball((s * .17, .74, 0), .09, "dbrass", 8, 6)
        m.tube([(s * .17, .72, 0), (s * .19, .42, .03)], [.06, .042], "brass", 7)
        m.bone("shin" + n)
        m.ball((s * .19, .42, .03), .06, "coppr", 7, 5)
        m.tube([(s * .19, .42, .03), (s * .195, .1, -.02)], [.038, .05], "brass", 7)
        m.loft([((s * .2, 0, .04), .09, .16), ((s * .2, .06, .03), .085, .14), ((s * .2, .12, -.01), .05, .06)], "dbrass", 8, 2.6)
    m.bone("weapon")                                      # hammer hand
    m.tube([(-.45, .5, .03), (-.45, 1.1, .03)], .024, "dbrass", 7)
    m.lathe((-.45, 1.1, .03), [(0, -.17), (.065, -.16), (.05, -.08), (.05, .08), (.075, .1), (.075, .17), (0, .17)], "iron", 9, "z")
    m.bone("carry", "torso", (0, 1.1, -.25))
    tank(m, (0, .86, -.38), .11, .42)
    ring(m, (0, 1.0, -.38), .15, .02, "dbrass")


def spear(m):
    """Brass Lancer: enamelled breastplate, crested helm, a lance with an aether tip."""
    biped(m)
    legs(m, "linen", "brass", "dleather", "brass", 1.05)
    torso(m, "linen", 1.0)
    m.bone("torso")
    m.loft([((0, 1.1, 0), .205, .16), ((0, 1.24, .015), .235, .185), ((0, 1.38, .02), .275, .2), ((0, 1.48, .01), .24, .16), ((0, 1.54, 0), .14, .11)], "enamel", 14, 2.4)
    for s in S:
        swirl(m, (s * .11, 1.38, .215), .075, "brass", 1.5, .014, "z", s)
    m.box((0, 1.28, .2), (.03, .32, .03), "brass", .008)
    m.lathe((0, 1.54, 0), [(.15, -.03), (.165, 0), (.12, .05)], "brass", 12, squash=(1, .85))
    skirt(m, "team", .5, 1.35, "brass")
    belt(m, "silk", "brass")
    for n in "RL":
        arm(m, n, "linen", "brass", "leather")
        pauldron(m, n, "brass", "team", 1.12)
    head(m, "bhair", True)
    m.lathe((0, 1.85, -.005), [(.145, -.08), (.14, -.02), (.13, .04), (.1, .11), (.045, .17), (.02, .22), (.03, .25), (0, .29)], "brass", 13)
    m.lathe((0, 1.85, -.005), [(.142, -.03), (.156, -.02), (.154, .01), (.135, .02)], "coppr", 13)
    m.sheet([[(x * .14, 1.8 - y, -.1 - z + .06 * x * x) for x in (-1, 0, 1)] for y, z in ((0, .02), (.12, .05), (.24, .03))], "team", .018)
    m.tube([(0, 2.0, .1), (0, 2.14, .06), (0, 2.18, -.08), (0, 2.08, -.22), (0, 1.94, -.28)], [.012, .035, .045, .04, .01], "team", 7, .5)
    m.bone("weapon")
    x, z = -.4, .05
    m.tube([(x, .1, z), (x, 2.45, z)], .022, "awood", 7)
    m.lathe((x, 2.42, z), [(.028, -.12), (.05, -.05), (.06, 0), (.03, .06)], "brass", 9)
    m.poly([(-.03, 2.46), (-.075, 2.62), (0, 2.98), (.075, 2.62), (.03, 2.46)], .024, "brass", "x", (x, 0, z), .008)
    m.poly([(-.012, 2.52), (-.036, 2.63), (0, 2.84), (.036, 2.63), (.012, 2.52)], .034, "aglow", "x", (x, 0, z))
    for q in S:
        swirl(m, (x, 2.36, z + q * .09), .07, "brass", 1.2, .014, "x", -q)
    ring(m, (x, 1.35, z), .036, .02, "brass")
    ring(m, (x, .5, z), .036, .02, "brass")
    m.bone("off")                                         # round gear shield
    m.lathe((.47, 1.05, .05), [(0, .07), (.08, .06), (.1, .03), (.27, .005), (.3, -.02), (.29, -.04), (0, -.03)], "enamel", 18, "x")
    ring(m, (.47, 1.05, .05), .32, .025, "brass", "x", 18)
    for a in range(0, 360, 45):
        r = math.radians(a)
        m.box((.475, 1.05 + .33 * math.sin(r), .05 + .33 * math.cos(r)), (.045, .06, .07), "brass", .01, (-a, 0, 0))
        m.tube([(.525, 1.05 + .1 * math.sin(r), .05 + .1 * math.cos(r)), (.485, 1.05 + .28 * math.sin(r), .05 + .28 * math.cos(r))], .012, "brass", 5)
    m.lathe((.5, 1.05, .05), [(0, .05), (.045, .042), (.06, .02)], "aglow", 9, "x")


def rifle(m, x, y, z, k=1.0):
    """Aether rifle pointing up (+y); the hand holds the grip at (x, y, z)."""
    m.box((x, y - .22 * k, z - .02), (.045 * k, .3 * k, .11 * k), "awood", .015, taper=(1, .6))
    m.box((x, y + .08 * k, z), (.06 * k, .34 * k, .09 * k), "brass", .016)
    m.tube([(x, y + .2 * k, z + .01), (x, y + .95 * k, z + .01)], [.026 * k, .02 * k], "dbrass", 8)
    m.lathe((x, y + .95 * k, z + .01), [(.02 * k, -.05 * k), (.04 * k, 0), (.05 * k, .07 * k), (.03 * k, .07 * k), (.02 * k, 0)], "brass", 9)
    tank(m, (x, y + .12 * k, z + .085 * k), .035 * k, .2 * k)
    for i in range(4):
        ring(m, (x, y + (.42 + i * .11) * k, z + .01), .042 * k, .012 * k, "coppr", segs=9)
    m.box((x, y - .01 * k, z - .07 * k), (.02 * k, .1 * k, .06 * k), "iron", .004)


def goggles(m, y=1.8):
    m.bone("head")
    m.lathe((0, y, 0), [(.122, -.018), (.128, 0), (.122, .018)], "rleather", 12, squash=(1, 1.05))
    for s in S:
        m.lathe((s * .05, y, .12), [(.02, .03), (.038, .03), (.044, -.01)], "brass", 9, "z")
        m.lathe((s * .05, y, .124), [(0, .026), (.032, .024)], "aglow", 9, "z")


def archer(m):
    """Aether Rifleman."""
    biped(m)
    legs(m, "linen", "rleather", "dleather")
    torso(m, "linen", .96)
    skirt(m, "linen", .55, 1.35, "brass")
    m.bone("torso")
    m.loft([((0, 1.1, 0), .2, .156), ((0, 1.3, .02), .256, .186), ((0, 1.46, .01), .262, .172)], "denamel", 14, 2.4)
    sash(m)
    belt(m, "silk", "brass")
    for i in range(3):                                    # spare charges
        tank(m, (-.12 + .1 * i, .93, .19), .028, .1)
    tank(m, (.12, 1.14, -.25), .06, .3)
    tank(m, (-.04, 1.14, -.25), .06, .3)
    for n in "RL":
        arm(m, n, "linen", "rleather", "leather", .96)
    pauldron(m, "L", "brass", "team", 1.0)
    head(m, "bhair")
    m.loft([((0, 1.85, -.005), .12, .13), ((0, 1.9, -.01), .135, .145), ((0, 1.97, -.015), .115, .125), ((0, 2.01, -.02), .04, .05)], "team", 12)
    m.lathe((0, 1.87, -.005), [(.13, -.02), (.148, -.012), (.148, .012), (.13, .02)], "brass", 12)
    goggles(m, 1.8)
    m.bone("weapon")
    rifle(m, -.4, .95, .05, 1.08)


def cavalry(m):
    """Aethercycle Rider: two great wheels, an engine and handlebars."""
    m.bone("body", "root", (0, .6, 0))
    for z, r, n in ((.95, .52, "wheelF"), (-.85, .56, "wheelB")):
        m.bone(n, "body", (0, r, z))
        w = .1 if n == "wheelF" else .15
        m.lathe((0, r, z), [(r * .8, -w), (r * .95, -w), (r, -w * .5), (r, w * .5), (r * .95, w), (r * .8, w), (r * .8, -w)], "tire", 20, "x")
        ring(m, (0, r, z), r * .82, .035, "brass", "x", 20)
        m.lathe((0, r, z), [(0, -w * 1.3), (.13, -w * 1.2), (.13, w * 1.2), (0, w * 1.3)], "dbrass", 10, "x")
        for a in range(0, 360, 60):
            q = math.radians(a)
            m.tube([(0, r + .1 * math.sin(q), z + .1 * math.cos(q)), (0, r + .28 * r / .5 * math.sin(q + .5), z + .28 * r / .5 * math.cos(q + .5)), (0, r + r * .8 * math.sin(q + .55), z + r * .8 * math.cos(q + .55))], .024, "brass", 5)
        for s in S:
            m.lathe((s * w * 1.3, r, z), [(0, s * .02), (.06, 0)], "aglow", 9, "x")
    m.bone("body")
    m.loft([((0, .5, -.05), .16, .5), ((0, .66, -.05), .2, .56), ((0, .82, -.05), .17, .5), ((0, .9, -.05), .1, .4)], "dbrass", 12, 2.8)      # engine
    for s in S:
        for i in range(3):
            m.lathe((s * .2, .62, -.3 + i * .24), [(0, .1), (.08, .09), (.1, 0), (.1, -.05)], "coppr", 9, "x", rot=(0, 0 if s > 0 else 180, 0))
        m.tube([(s * .2, .5, .2), (s * .26, .36, -.1), (s * .28, .38, -.7), (s * .3, .52, -1.35)], [.045, .055, .055, .07], "brass", 8)       # exhausts
        m.lathe((s * .3, .53, -1.37), [(0, 0), (.055, 0)], "aglow", 8, "z")
        m.tube([(s * .16, .52, .95), (s * .17, .95, .72), (s * .13, 1.2, .55)], [.04, .045, .04], "brass", 7)                                # fork
        m.tube([(s * .19, .56, -.85), (s * .2, .75, -.5), (s * .17, .8, .1)], [.05, .05, .045], "brass", 7)
        m.sheet([[(s * (.17 + .06 * math.sin(math.pi * u)), .8 + .34 * v * (1 - .3 * u), .6 - 1.0 * u) for v in (0, .5, 1)] for u in (0, .3, .6, 1)], "teamp", .03)
        swirl(m, (s * .245, .97, .22), .1, "brass", 1.5, .016, "x", s)
    m.loft([((0, .88, .12), .19, .42), ((0, 1.06, .16), .17, .34), ((0, 1.16, .2), .08, .2)], "teamp", 12)
    m.lathe((0, 1.17, .22), [(.07, -.02), (.07, .03), (.03, .06), (0, .06)], "brass", 9)
    m.loft([((0, .93, -.42), .17, .32), ((0, 1.02, -.42), .19, .33), ((0, 1.05, -.42), .12, .24)], "rleather", 12)
    for z0, r, mat in ((.95, .6, "teamp"), (-.85, .65, "teamp")):                  # mudguards
        y0 = .52 if z0 > 0 else .56
        m.sheet([[(x * .15, y0 + r * math.sin(a), z0 + r * math.cos(a)) for x in (-1, 0, 1)] for a in (math.radians(q) for q in ((60, 90, 120, 150) if z0 > 0 else (40, 75, 110, 145)))], mat, .03)
    m.lathe((0, 1.06, .78), [(.02, -.12), (.1, -.06), (.12, .04), (.1, .06)], "brass", 11, "z")
    m.lathe((0, 1.06, .8), [(0, .06), (.1, .035)], "aglow", 11, "z")
    m.tube([(-.42, 1.32, .3), (-.24, 1.3, .46), (0, 1.22, .54), (.24, 1.3, .46), (.42, 1.32, .3)], .026, "dbrass", 7)
    for s in S:
        m.tube([(s * .34, 1.315, .37), (s * .45, 1.325, .27)], .036, "rleather", 7)
    tank(m, (0, .98, -.98), .1, .34, rot=(-30, 0, 0))
    place, done = rider(m, 1.12, "brass", "linen")
    with place:
        torso(m, "linen", .98)
        m.bone("torso")
        m.loft([((0, 1.1, 0), .205, .16), ((0, 1.3, .015), .262, .192), ((0, 1.47, .01), .25, .165)], "denamel", 14, 2.4)
        sash(m)
        belt(m, "silk", "brass")
        for n in "RL":
            arm(m, n, "linen", "rleather", "leather", .95)
        pauldron(m, "L", "brass", "team", 1.0)
        head(m, "bhair")
        m.lathe((0, 1.85, -.005), [(.14, -.07), (.138, -.02), (.125, .05), (.08, .12), (0, .14)], "brass", 13)
        m.box((0, 1.97, -.03), (.035, .08, .24), "team", .014)
        goggles(m, 1.8)
        m.sheet([[(x * a, y, z) for x in (-1, 0, 1)] for y, z, a in ((1.62, -.1, .1), (1.6, -.32, .12), (1.52, -.58, .13), (1.5, -.85, .1))], "team", .02)                                 # scarf in the wind
        m.bone("weapon")                                  # a short glaive
        m.tube([(-.4, .55, .05), (-.4, 1.65, .05)], .022, "awood", 7)
        m.poly([(-.03, 1.62), (-.07, 1.75), (-.05, 2.0), (.08, 2.25), (.06, 1.95), (.045, 1.62)], .022, "brass", "x", (-.4, 0, .05), .008)
        m.poly([(.03, 1.7), (.045, 1.95), (.07, 2.2), (.062, 1.92), (.05, 1.7)], .03, "aglow", "x", (-.4, 0, .05))
    done()


def siege(m):
    """Aether Cannon: a big-bellied brass gun on a filigree carriage."""
    m.bone("body", "root", (0, .5, 0))
    m.box((0, .6, -.2), (.5, .16, 1.9), "awood", .03)
    for s in S:
        m.box((s * .27, .74, -.1), (.07, .34, 1.5), "enamel", .02, taper=(1, .7))
        swirl(m, (s * .32, .78, .28), .15, "brass", 1.6, .022, "x", s)
        swirl(m, (s * .32, .76, -.38), .13, "brass", 1.6, .022, "x", -s)
        m.box((s * .27, .93, -.1), (.1, .05, 1.1), "brass", .012)
    for z, r in ((.35, .54), (-.85, .36)):
        m.bone("body")
        m.tube([(-.55, r, z), (.55, r, z)], .05, "iron", 7)
        m.bone("wheelF" if z > 0 else "wheelB", "body", (0, r, z))
        for s in S:
            x = s * .5
            m.lathe((x, r, z), [(r * .84, -.055), (r, -.055), (r, .055), (r * .84, .055), (r * .84, -.055)], "brass", 18, "x")
            m.lathe((x, r, z), [(0, -.09), (.1, -.08), (.1, .08), (0, .09)], "coppr", 9, "x")
            for a in range(0, 360, 60):
                q = math.radians(a)
                m.tube([(x, r + .08 * math.sin(q), z + .08 * math.cos(q)), (x, r + r * .5 * math.sin(q + .45), z + r * .5 * math.cos(q + .45)), (x, r + r * .87 * math.sin(q + .5), z + r * .87 * math.cos(q + .5))], .03, "dbrass", 5)
            m.lathe((x + s * .09, r, z), [(0, s * .015), (.05, 0)], "aglow", 8, "x")
    m.bone("barrel", "body", (0, 1.05, -.1))
    with m.at((0, 1.12, -.1), (-11, 0, 0)):
        m.lathe((0, 0, 0), [(0, -.66), (.13, -.62), (.26, -.46), (.32, -.22), (.3, .02), (.21, .22), (.165, .5), (.15, .95), (.2, 1.08), (.25, 1.22), (.24, 1.26), (.15, 1.24), (.12, 1.0)], "brass", 18, "z")
        m.lathe((0, 0, 0), [(0, 1.02), (.13, 1.02)], "aglow", 12, "z")
        for z, r in ((-.42, .3), (-.08, .335), (.24, .22), (.62, .175), (.92, .17)):
            m.lathe((0, 0, z), [(r - .04, -.04), (r, -.03), (r, .03), (r - .04, .04)], "coppr", 18, "z")
        for a in range(0, 360, 60):                       # windows on the aether chamber
            q = math.radians(a)
            m.ball((.31 * math.cos(q), .31 * math.sin(q), -.25), (.05, .05, .1), "aglow", 7, 5, (0, 0, 0))
        m.lathe((0, 0, -.7), [(0, -.08), (.06, -.05), (.05, .05)], "coppr", 8, "z")
        tank(m, (0, .3, -.32), .1, .26, rot=(0, 0, 0))
        m.tube([(0, .6, -.32), (0, .62, -.05), (0, .3, .28)], .028, "coppr", 6)
    m.points["muzzle"] = (0, 1.4, 1.2)
    m.bone("body")
    for s in S:
        m.sheet([[(s * (.36 + .02 * math.cos(q)), .72 + .4 * y * (1 - .25 * q * q), .12 + q * .36) for q in (-1, -.4, .4, 1)] for y in (0, .5, 1)], "teamp", .03)
        m.tube([(s * .22, .6, -1.05), (s * .2, .5, -1.45), (s * .24, .56, -1.7)], [.05, .045, .035], "awood", 7)
    with m.at((0, -.1, -1.2), (0, 0, 0), .92):              # gunner
        m.bone("rider", "body", (0, 1.0, -1.12))
        m.loft([((0, .82, 0), .2, .17), ((0, 1.0, 0), .19, .15), ((0, 1.25, .02), .245, .17), ((0, 1.42, .01), .25, .155), ((0, 1.52, 0), .11, .1)], "linen", 12, 2.4)
        m.loft([((0, 1.02, 0), .2, .16), ((0, 1.25, .02), .255, .18), ((0, 1.4, .01), .24, .16)], "denamel", 12, 2.4)
        for s in S:
            m.tube([(s * .27, 1.4, 0), (s * .33, 1.2, .12), (s * .2, 1.12, .38)], [.09, .075, .055], "linen", 8)
            m.ball((s * .19, 1.12, .42), .06, "tan", 7, 5)
        with m.at((0, 0, 0)):
            keep = m.bone
            m.bone = lambda *a, **k: None
            head(m, "bhair", True)
            turban(m)
            m.bone = keep


def flyer(m):
    """Thopter: a brass dragonfly with four beating wings."""
    m.bone("body", "root", (0, 1.15, 0))
    m.loft([((0, .92, .1), .1, .34), ((0, 1.04, .08), .25, .58), ((0, 1.2, .05), .3, .66), ((0, 1.36, .02), .24, .56), ((0, 1.46, 0), .1, .3)], "brass", 14)
    m.lathe((0, 1.2, .05), [(.3, -.05), (.33, -.03), (.33, .03), (.3, .05)], "teamp", 18, squash=(1, 2.2))
    m.lathe((0, .98, .12), [(0, -.16), (.1, -.14), (.17, -.02), (.18, .06)], "aglow", 11)
    ring(m, (0, 1.02, .12), .21, .025, "dbrass")
    m.loft([((0, 1.34, .25), .17, .26), ((0, 1.48, .2), .13, .2), ((0, 1.55, .16), .05, .09)], "aglass", 11)     # canopy
    m.tube([(0, 1.35, .53), (0, 1.52, .32), (0, 1.56, .1), (0, 1.5, -.12)], .022, "dbrass", 6)
    m.bone("neck", "body", (0, 1.2, .62))
    m.tube([(0, 1.2, .55), (0, 1.18, .74)], [.17, .12], "dbrass", 9)
    m.bone("head", "neck", (0, 1.18, .78))
    m.ball((0, 1.16, .86), (.17, .15, .19), "brass", 11, 7)
    for s in S:
        m.lathe((s * .12, 1.2, .95), [(.05, -.05), (.085, -.02), (.085, .02)], "dbrass", 9, "z", rot=(0, s * 35, 0))
        m.ball((s * .13, 1.2, .97), .07, "aglow", 8, 6)
        m.tube([(s * .05, 1.05, .98), (s * .07, .95, 1.08), (s * .02, .92, 1.16)], [.03, .024, .006], "coppr", 6)
        m.tube([(s * .06, 1.28, .92), (s * .16, 1.45, 1.1), (s * .24, 1.44, 1.26)], [.014, .01, .006], "coppr", 5)
    m.bone("tail", "body", (0, 1.22, -.5))
    for i in range(6):
        t = i / 5
        m.lathe((0, 1.24 + .1 * t, -.6 - .2 * i), [(0, -.12), (.13 - .07 * t, -.1), (.15 - .075 * t, 0), (.12 - .06 * t, .1), (0, .12)], "brass" if i % 2 else "coppr", 10, "z")
    for s in S:
        m.sheet([[(s * (.02 + u * .42), 1.34 + .07 * u, -1.55 - .32 * v - .16 * u) for v in (0, 1)] for u in (0, .5, 1)], "team", .02)
        m.tube([(0, 1.34, -1.55), (s * .45, 1.42, -1.72)], .016, "dbrass", 5)
    m.sheet([[(0, 1.34 + u * .4, -1.5 - .3 * v - .2 * u) for v in (0, 1)] for u in (0, .5, 1)], "team", .02)
    for f, n in ((1, "f"), (-1, "b")):                    # thin landing legs
        for s, q in zip(S, "RL"):
            z = .3 if f > 0 else -.3
            m.bone(n + q, "body", (s * .18, 1.0, z))
            m.tube([(s * .18, 1.02, z), (s * .34, .72, z + .05)], [.04, .028], "dbrass", 6)
            m.bone(n + q + "2", n + q, (s * .34, .72, z + .05))
            m.tube([(s * .34, .72, z + .05), (s * .36, .4, z + .1), (s * .36, .32, z + .18)], [.03, .022, .01], "coppr", 6)
    for s, n in zip(S, "RL"):
        for q, bone in ((0, "wing" + n), (1, "wing" + n + "2")):
            z = .22 - .42 * q
            m.bone(bone, "body", (s * .26, 1.38, z))
            L = 1.9 - .35 * q
            lead = [(s * (.26 + t * L), 1.38 + .12 * math.sin(t * 2.4), z + (.26 if q == 0 else -.1) * t + .1 * math.sin(t * 3)) for t in (0, .33, .66, 1)]
            m.tube(lead, [.045, .035, .026, .01], "brass", 6)
            wid = (.16, .46, .5, .16)
            m.sheet([[(p[0], p[1] - .02 * k, p[2] - w * k) for k in (0, .5, 1)] for p, w in zip(lead, wid)], "team" if q == 0 else "linen", .014)
            for i in range(1, 4):                         # ribs
                t = i / 4
                a = [lead[int(t * 3)][k] + (lead[min(3, int(t * 3) + 1)][k] - lead[int(t * 3)][k]) * (t * 3 % 1) for k in range(3)]
                m.tube([(s * .3, 1.385, z), (a[0] - s * .1, a[1] + .004, a[2] - .24), (a[0], a[1] - .01, a[2] - .42)], .011, "dbrass", 5)
            m.ball((s * .28, 1.38, z), .07, "dbrass", 8, 5)
    m.points["muzzle"] = (0, .95, 1.1)


def caster(m):
    """Inventor: turban, long coat and a rack of aether on the back."""
    biped(m)
    legs(m, "linen", "linen", "dleather")
    torso(m, "linen", .94)
    m.bone("pelvis")
    m.lathe((0, 0, 0), [(.315, .3), (.255, .75), (.205, 1.08)], "team", 14, arc=290, start=125, squash=(1, .9), thick=.024)
    m.lathe((0, 0, 0), [(.328, .3), (.318, .37)], "brass", 14, arc=290, start=125, squash=(1, .9), thick=.03)
    m.sheet([[(x * w, y, z) for x in (-1, 0, 1)] for y, w, z in ((1.05, .09, .18), (.75, .1, .21), (.5, .1, .235))], "silk", .02)
    m.bone("torso")
    m.loft([((0, 1.1, 0), .2, .152), ((0, 1.3, .015), .26, .186), ((0, 1.46, .005), .27, .17), ((0, 1.55, -.01), .16, .12)], "team", 14, 2.4)
    m.sheet([[(x * w, y, z - .05 * x * x) for x in (-1, 0, 1)] for y, w, z in ((1.53, .08, .13), (1.34, .1, .21), (1.08, .09, .18))], "linen", .016)
    for i in range(4):
        m.ball((0, 1.44 - .1 * i, .215 - .008 * i), .016, "brass", 6, 4)
    belt(m, "silk", "brass")
    m.box((.2, .98, .08), (.08, .13, .12), "leather", .02)
    for x, h in ((-.13, .5), (.13, .5), (0, .66)):          # aether tanks
        tank(m, (x, 1.12, -.27 - (.05 if x == 0 else 0)), .068, h)
    ring(m, (0, 1.22, -.28), .24, .022, "dbrass")
    m.lathe((0, 1.85, -.32), [(.03, 0), (.05, .06), (0, .1)], "coppr", 7)
    m.tube([(.13, 1.72, -.27), (.26, 1.74, -.14), (.3, 1.6, -.08)], .02, "coppr", 6)
    for n, s in zip("RL", S):
        arm(m, n, "team", "linen", "tan", .95)
        m.bone("fore" + n)
        m.lathe((s * .39, 1.06, .02), [(.075, -.05), (.092, -.04), (.092, .04), (.075, .05)], "brass", 9)
    m.bone("foreL")                                       # mechanical glove
    m.ball((.4, .94, .05), (.08, .09, .085), "brass", 8, 6)
    m.lathe((.4, .94, .13), [(0, .02), (.035, .014), (.04, -.01)], "aglow", 8, "z")
    head(m, "bhair", True)
    turban(m, "linen")
    goggles(m, 1.8)
    m.bone("weapon")
    x, z = -.4, .05
    m.tube([(x, .1, z), (x, 1.75, z)], .022, "awood", 7)
    m.lathe((x, 1.76, z), [(.026, -.1), (.05, -.03), (.04, .05)], "brass", 9)
    swirl(m, (x, 1.98, z), .2, "brass", 1.35, .026, "x")
    ring(m, (x, 1.98, z), .22, .018, "coppr", "x", 18)
    m.ball((x, 1.98, z), .085, "aglow", 10, 6)
    m.points["muzzle"] = (x, 1.98, z)


def champion(m):
    """Gearsmith Colossus: a brass giant with an aether heart, driven from its shoulders."""
    biped(m, 1.0, 1.42)
    m.bone("pelvis")
    m.lathe((0, .98, 0), [(.0, -.16), (.24, -.13), (.3, 0), (.24, .13), (0, .15)], "dbrass", 14, squash=(1, .8))
    m.sheet([[(x * .15, y, z) for x in (-1, 0, 1)] for y, z in ((1.08, .24), (.82, .27), (.55, .29))], "team", .03)
    for s, n in zip(S, "RL"):
        m.bone("thigh" + n)
        m.ball((s * .2, .98, 0), .16, "coppr", 10, 7)
        m.lathe((s * .21, .74, .01), [(.09, -.2), (.13, -.12), (.15, .06), (.1, .18)], "brass", 11)
        m.bone("shin" + n)
        m.ball((s * .215, .53, .04), .125, "dbrass", 10, 7)
        m.lathe((s * .215, .53, .13), [(0, .05), (.06, .04), (.08, 0)], "teamp", 9, "z")
        m.lathe((s * .22, .28, 0), [(.12, -.2), (.17, -.1), (.16, .06), (.09, .2)], "brass", 12)
        m.loft([((s * .22, 0, .06), .17, .27), ((s * .22, .1, .05), .165, .25), ((s * .22, .2, 0), .11, .14)], "dbrass", 10, 2.8)
        swirl(m, (s * .22, .29, .175), .085, "coppr", 1.4, .016, "z", s)
    m.bone("torso")
    m.tube([(0, 1.02, 0), (0, 1.28, 0)], [.17, .2], "dbrass", 11)
    for i in range(3):
        ring(m, (0, 1.12 + i * .07, 0), .23 + .01 * i, .022, "coppr")
    m.lathe((0, 1.55, 0), [(.16, -.3), (.36, -.2), (.45, 0), (.42, .17), (.27, .3), (.12, .34), (0, .34)], "brass", 18, squash=(1, .8))
    m.lathe((0, 1.52, 0), [(.45, -.05), (.475, -.03), (.475, .03), (.45, .05)], "teamp", 18, squash=(1, .8))
    m.lathe((0, 1.52, .33), [(.13, -.04), (.2, -.03), (.2, .05), (.15, .075), (.13, .04)], "dbrass", 14, "z")           # heart
    m.lathe((0, 1.52, .345), [(0, .08), (.09, .06), (.14, .0)], "aglow", 12, "z")
    for a in range(0, 360, 45):
        q = math.radians(a)
        m.box((.215 * math.cos(q), 1.52 + .215 * math.sin(q), .35), (.055, .055, .06), "brass", .01, (0, 0, a))
    for s in S:
        swirl(m, (s * .27, 1.68, .245), .08, "coppr", 1.4, .016, "z", s)
        tank(m, (s * .18, 1.42, -.42), .1, .46, rot=(-6, 0, -s * 5))
        m.tube([(s * .18, 1.95, -.45), (s * .25, 2.08, -.5), (s * .27, 2.24, -.56)], [.05, .05, .065], "coppr", 8)
    m.bone("head")
    m.tube([(0, 1.82, .04), (0, 1.94, .08)], [.12, .1], "dbrass", 9)
    m.loft([((0, 1.9, .1), .11, .13), ((0, 1.99, .1), .165, .18), ((0, 2.1, .08), .16, .18), ((0, 2.19, .05), .08, .1)], "brass", 12)
    m.box((0, 2.04, .26), (.2, .035, .05), "aglow", .01)
    m.box((0, 1.95, .24), (.1, .07, .06), "coppr", .015)
    m.poly([(.2, 2.12), (.05, 2.36), (-.2, 2.4), (-.28, 2.2), (-.08, 2.14)], .045, "teamp", "x", bevel=.01)
    for s in S:
        m.lathe((s * .165, 2.04, .08), [(0, .04), (.05, .035), (.065, 0)], "coppr", 9, "x", rot=(0, 0 if s > 0 else 180, 0))
    for s, n in zip(S, "RL"):
        m.bone("arm" + n)
        m.lathe((s * .5, 1.66, 0), [(0, .24), (.14, .21), (.24, .1), (.27, -.03), (.25, -.08), (0, -.06)], "brass", 14, rot=(0, 0, -s * 22))
        m.lathe((s * .5, 1.66, 0), [(.265, -.07), (.29, -.05), (.285, .0), (.262, .03)], "teamp", 14, rot=(0, 0, -s * 22))
        m.tube([(s * .47, 1.56, 0), (s * .52, 1.26, 0)], [.11, .085], "dbrass", 9)
        m.bone("fore" + n)
        m.ball((s * .52, 1.22, 0), .115, "coppr", 9, 6)
        m.lathe((s * .55, 1.03, .02), [(.09, -.17), (.155, -.1), (.15, .06), (.08, .16)], "brass", 12)
        ring(m, (s * .55, .95, .02), .165, .02, "coppr")
        m.ball((s * .57, .86, .05), (.12, .11, .12), "dbrass", 9, 6)
    m.bone("weapon")                                      # a gearwheel on a pole
    x, z = -.57, .05
    m.tube([(x, .5, z), (x, 2.05, z)], .045, "awood", 9)
    for y in (.62, 1.1, 1.55):
        ring(m, (x, y, z), .06, .025, "brass", segs=9)
    m.lathe((x, 2.08, z), [(.2, -.07), (.33, -.07), (.33, .07), (.2, .07), (.2, -.07)], "brass", 20, "x")
    for a in range(0, 360, 36):
        q = math.radians(a)
        m.box((x, 2.08 + .37 * math.sin(q), z + .37 * math.cos(q)), (.13, .1, .11), "coppr", .015, (-a, 0, 0), .8)
    for a in (0, 60, 120):
        m.box((x, 2.08, z), (.07, .06, .5), "dbrass", .01, (a, 0, 0))
    m.lathe((x, 2.08, z), [(0, -.1), (.075, -.08), (.075, .08), (0, .1)], "aglow", 10, "x")


UNITS = {"worker": worker, "spear": spear, "archer": archer, "cavalry": cavalry, "siege": siege, "flyer": flyer, "caster": caster, "champion": champion}
if __name__ == "__main__":
    run({"avishkar_" + k: (lambda m, f=f: f(m) or {"ao": .45}) for k, f in UNITS.items()})
