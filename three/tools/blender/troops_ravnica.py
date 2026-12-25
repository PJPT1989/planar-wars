"""Ravnica's troops: the guilds' legionaries, halberds, crossbows and machines. python3 troops_ravnica.py [name ...]"""
import math

from kit import run
from troops_dominaria import S, arm, belt, biped, cape, face, legs, pauldron, rider, saddle, skirt, torso, wing


def coat(m, mat="rcoat", trim="bronze", bottom=.42, flare=1.35):
    """Long city coat, open at the front."""
    m.bone("pelvis")
    m.lathe((0, 0, 0), [(.21 * flare, bottom), (.24, .8), (.205, 1.08)], mat, 14, arc=290, start=125, squash=(1, .85), thick=.022)
    m.lathe((0, 0, 0), [(.216 * flare, bottom), (.212 * flare, bottom + .05)], trim, 14, arc=290, start=125, squash=(1, .85), thick=.03)


def cog_badge(m, x, y, z, r=.06, mat="bronze", core="zap"):
    """A little cogwheel facing forward."""
    m.lathe((x, y, z), [(0, .015), (r * .8, .012), (r * .85, -.012)], mat, 10, "z")
    for a in range(0, 360, 60):
        q = math.radians(a)
        m.box((x + math.cos(q) * r, y + math.sin(q) * r, z), (r * .4, r * .4, .024), mat, 0, (0, 0, a))
    if core:
        m.ball((x, y, z + .016), r * .36, core, 6, 4)


def legion_helm(m, plume=True):
    """Bronze helmet with cheek guards and a crest across the head."""
    m.bone("head")
    m.lathe((0, 1.82, -.005), [(.15, -.07), (.142, -.04), (.13, .03), (.11, .1), (.06, .15), (0, .165)], "bronze", 13)
    m.lathe((0, 1.82, -.005), [(.135, -.025), (.152, -.015), (.15, .015), (.13, .025)], "dbronze", 13)
    m.sheet([[(x * .15, 1.77 - y, -.1 - z + .06 * x * x) for x in (-1, -.5, 0, .5, 1)] for y, z in ((0, 0), (.08, .05), (.13, .1))], "bronze", .02)
    for s in S:
        m.poly([(.01, 1.8), (.12, 1.78), (.12, 1.68), (.07, 1.63), (.0, 1.7)], .022, "bronze", "x", (s * .122, 0, 0), .006)
    if plume:
        m.tube([(-.17, 1.93, -.02), (-.1, 2.06, -.02), (0, 2.1, -.02), (.1, 2.06, -.02), (.17, 1.93, -.02)], [.03, .055, .06, .055, .03], "team", 8, 1.0)


def crossbow(m, x, y, z, k=1.0, spark=False):
    """Pointing up (+y) at rest; the hand holds the grip at (x, y, z)."""
    m.box((x, y - .2 * k, z), (.05 * k, .22 * k, .1 * k), "dwood", .014, taper=(1, .7))
    m.box((x, y + .2 * k, z), (.055 * k, .62 * k, .07 * k), "wood", .014)
    m.box((x, y + .2 * k, z + .04 * k), (.02 * k, .56 * k, .02 * k), "dbronze", 0)
    m.box((x, y - .02 * k, z - .06 * k), (.02 * k, .1 * k, .06 * k), "iron", .004)
    pts = [(x - .36 * k, y + .3 * k, z + .02), (x - .2 * k, y + .43 * k, z + .02), (x, y + .48 * k, z + .02), (x + .2 * k, y + .43 * k, z + .02), (x + .36 * k, y + .3 * k, z + .02)]
    m.tube(pts, [.012 * k, .024 * k, .03 * k, .024 * k, .012 * k], "bronze", 6)
    for a in (pts[0], pts[-1]):
        m.tube([a, (x, y + .16 * k, z + .05 * k)], .006 * k, "white", 4)
    m.tube([(x, y + .15 * k, z + .055 * k), (x, y + .62 * k, z + .055 * k)], .01 * k, "steel", 5)
    if spark:
        m.ball((x, y + .02 * k, z + .07 * k), .04 * k, "zap", 7, 5)


def worker(m):
    biped(m)
    legs(m, "rdark", "rleather", "dleather")
    torso(m, "rcoat", .97, 1.03)
    skirt(m, "rcoat", .7, 1.15)
    m.bone("torso")
    m.loft([((0, 1.1, 0), .205, .155), ((0, 1.3, .02), .262, .187), ((0, 1.44, .01), .27, .178)], "team", 14, 2.4)      # union vest
    for s in S:
        m.box((s * .1, 1.3, .19), (.05, .36, .02), "bronze", .005, (3, 0, 0))
    cog_badge(m, .13, 1.4, .195, .035, "bronze", None)
    belt(m, "dleather", "bronze")
    m.box((-.2, .98, .07), (.09, .14, .13), "leather", .02)
    for n in "RL":
        arm(m, n, "rcoat", "skin", "rleather")
    face(m, "hair")
    m.bone("head")                                        # flat cap and goggles
    m.loft([((0, 1.86, .0), .13, .135), ((0, 1.91, .01), .17, .175), ((0, 1.955, 0), .15, .155), ((0, 1.97, 0), .05, .05)], "rdark", 12)
    m.box((0, 1.875, .155), (.18, .02, .1), "rdark", .008, (12, 0, 0))
    for s in S:
        m.lathe((s * .05, 1.885, .15), [(0, .02), (.032, .02), (.038, -.01)], "bronze", 8, "z")
        m.lathe((s * .05, 1.885, .155), [(0, .02), (.024, .018)], "zap", 8, "z")
    m.bone("weapon")                                      # a mason's hammer
    m.tube([(-.4, .7, .05), (-.4, 1.42, .05)], .021, "shaft", 7)
    m.box((-.4, 1.42, .05), (.1, .11, .3), "iron", .02)
    m.box((-.4, 1.42, .22), (.12, .13, .06), "bronze", .012)
    m.bone("carry", "torso", (0, 1.4, -.18))             # crate frame on the back
    m.box((0, 1.3, -.3), (.36, .42, .22), "wood", .02)
    for y in (1.14, 1.46):
        m.box((0, y, -.3), (.39, .05, .25), "bronze", .008)
    m.ball((0, 1.53, -.3), (.15, .07, .09), "sack", 8, 5)


def infantry(m):
    biped(m)
    legs(m, "rdark", "bronze", "dleather", "bronze")
    torso(m, "rcoat", 1.05)
    m.bone("torso")                                       # banded cuirass
    for i in range(5):
        y = 1.12 + i * .085
        w = .215 + .012 * i + (.02 if 1 < i < 4 else 0)
        m.lathe((0, y, .012), [(w, -.045), (w + .02, -.035), (w + .012, .045), (w - .01, .05)], "bronze" if i % 2 else "dbronze", 14, squash=(1.02, .77))
    cog_badge(m, 0, 1.36, .215, .055)
    m.bone("pelvis")
    for i in range(9):                                    # strips of leather below the belt
        a = math.radians(-160 + 40 * i)
        m.box((.225 * math.sin(a), .9, .185 * math.cos(a)), (.11, .3, .022), "rleather" if i % 2 else "team", .006, (-7, math.degrees(a), 0))
        m.ball((.24 * math.sin(a), .8, .2 * math.cos(a)), .016, "bronze", 5, 3)
    belt(m, "dleather", "bronze")
    for n in "RL":
        arm(m, n, "rcoat", "bronze", "rleather")
        pauldron(m, n, "bronze", "team", 1.1)
    face(m, "hair")
    legion_helm(m)
    cape(m, "team", .62, .27)
    m.bone("weapon")                                      # flanged mace
    m.tube([(-.4, .8, .05), (-.4, 1.52, .05)], .022, "dleather", 7)
    m.lathe((-.4, 1.52, .05), [(.02, -.06), (.05, 0), (.055, .1), (.03, .18), (0, .22)], "bronze", 9)
    for a in range(0, 360, 60):
        with m.at((-.4, 1.57, .05), (0, a, 0)):
            m.poly([(.03, -.07), (.12, 0), (.1, .06), (.03, .1)], .014, "bronze", "z", bevel=.004)
    m.ball((-.4, .78, .05), .032, "bronze", 7, 5)
    m.bone("off")                                         # tall curved shield
    with m.at((.47, 1.0, .05)):
        rows = lambda o, k: [[(o - .09 * abs(t) ** 2 * k, y, t * .27 * k) for t in (-1, -.6, -.2, .2, .6, 1)] for y in (.45 * k, .15 * k, -.15 * k, -.45 * k)]
        m.sheet(rows(0, 1), "bronze", .035)
        m.sheet(rows(.02, .9), "team", .025)
        m.lathe((.03, 0, 0), [(0, .06), (.06, .05), (.09, .015), (.1, 0)], "bronze", 10, "x")
        for q in S:
            m.box((.025, q * .22, 0), (.025, .2, .035), "bronze", .006)
            m.box((.012, 0, q * .15), (.03, .035, .12), "bronze", .006)


def spear(m):
    biped(m)
    legs(m, "rdark", "rleather", "dleather", "dbronze")
    torso(m, "rcoat", 1.0)
    m.bone("torso")
    m.loft([((0, 1.1, 0), .205, .158), ((0, 1.3, .02), .263, .19), ((0, 1.45, .01), .27, .178)], "rleather", 14, 2.4)
    m.sheet([[(x * w, y, z - .055 * x * x) for x in (-1, -.5, 0, .5, 1)] for y, w, z in ((1.5, .1, .165), (1.34, .12, .212), (1.08, .12, .182))], "team", .018)
    cog_badge(m, 0, 1.33, .225, .045)
    coat(m, "rcoat", "bronze", .5, 1.25)
    skirt(m, "team", .62, 1.0, "bronze")
    belt(m, "dleather", "bronze")
    for n in "RL":
        arm(m, n, "rcoat", "rleather", "rleather")
        pauldron(m, n, "dbronze", "bronze", .95)
    face(m, "hair", True)
    m.bone("head")                                        # tall watchman's helm
    m.lathe((0, 1.85, 0), [(.19, -.03), (.195, -.015), (.135, .03), (.13, .14), (.09, .2), (.02, .24), (.015, .33), (0, .34)], "dbronze", 13)
    m.lathe((0, 1.85, 0), [(.137, .03), (.146, .035), (.143, .07), (.133, .075)], "team", 13)
    m.bone("weapon")
    x, z = -.4, .05
    m.tube([(x, .1, z), (x, 2.7, z)], .022, "dwood", 7)
    m.poly([(-.03, 2.66), (-.045, 2.8), (0, 3.08), (.045, 2.8), (.03, 2.66)], .02, "steel", "x", (x, 0, z), .007)
    m.poly([(.03, 2.3), (.1, 2.28), (.24, 2.18), (.3, 2.36), (.31, 2.5), (.26, 2.68), (.1, 2.58), (.03, 2.56)], .022, "steel", "x", (x, 0, z), .008)
    m.poly([(-.03, 2.36), (-.18, 2.42), (-.24, 2.36), (-.16, 2.5), (-.03, 2.5)], .022, "steel", "x", (x, 0, z), .008)
    for y in (2.26, 2.62):
        m.lathe((x, y, z), [(.03, -.04), (.036, 0), (.03, .04)], "bronze", 8)
    m.sheet([[(x, 2.2 - y, z - q) for y in (0, .12, .24)] for q in (.02, .12, .24)], "team", .012)
    m.bone("off")                                         # small round buckler with a lamp
    m.lathe((.47, 1.03, .05), [(0, .06), (.06, .05), (.07, .025), (.19, .008), (.205, -.012), (.2, -.03), (0, -.03)], "bronze", 14, "x")
    m.lathe((.47, 1.03, .05), [(0, .075), (.04, .064)], "zap", 9, "x")


def archer(m):
    """Rooftop Crossbowman: long coat, broad hat, a heavy crossbow."""
    biped(m)
    legs(m, "rdark", "rleather", "dleather")
    torso(m, "rcoat", .95)
    coat(m, "rcoat", "team", .38, 1.4)
    m.bone("torso")
    m.sheet([[(x * w, y, z - .05 * x * x) for x in (-1, 0, 1)] for y, w, z in ((1.52, .07, .15), (1.34, .1, .205), (1.08, .11, .172))], "white", .016)
    m.loft([((0, 1.42, 0), .285, .2), ((0, 1.52, -.01), .22, .17), ((0, 1.6, -.02), .13, .12)], "team", 12)       # shoulder cape
    belt(m, "dleather", "bronze")
    m.tube([(-.2, 1.46, .1), (0, 1.28, .215), (.2, 1.1, .1)], .024, "rleather", 6)
    for i in range(5):                                    # bolts on the strap
        t = i / 4
        m.tube([(-.13 + .26 * t, 1.42 - .24 * t, .205), (-.11 + .26 * t, 1.31 - .24 * t, .215)], .012, "bronze", 5)
    for n in "RL":
        arm(m, n, "rcoat", "rleather", "rleather", .95)
    face(m, "hair")
    m.bone("head")
    m.lathe((0, 1.88, -.01), [(.25, -.035), (.26, -.015), (.15, .0), (.135, .02), (.125, .13), (.1, .15), (0, .14)], "rdark", 14, squash=(1, .95))
    m.lathe((0, 1.88, -.01), [(.137, .01), (.145, .015), (.14, .05), (.13, .055)], "team", 14, squash=(1, .95))
    m.tube([(.12, 1.92, -.04), (.17, 2.05, -.12), (.15, 2.12, -.24)], [.012, .03, .004], "white", 5, .4)
    m.loft([((0, 1.62, .03), .1, .11), ((0, 1.7, .035), .108, .125), ((0, 1.735, .035), .1, .12)], "team", 10)      # scarf over the chin
    m.bone("weapon")
    crossbow(m, -.4, .95, .05, 1.15, True)


def griffin(m):
    """Lion behind, eagle in front."""
    m.bone("body", "root", (0, 1.15, 0))
    body = [((0, 1.18, -.68), .1, .12), ((0, 1.18, -.58), .2, .23), ((0, 1.14, -.36), .23, .26), ((0, 1.13, -.05), .245, .28), ((0, 1.17, .28), .285, .33), ((0, 1.22, .48), .23, .28), ((0, 1.26, .62), .1, .14)]
    rows = [[(c[0] + rx * math.cos(a), c[1] + rz * math.sin(a), c[2]) for a in (math.tau * i / 14 for i in range(15))] for c, rx, rz in body]
    m.sheet(rows[:4], "gfur", .03)
    m.sheet(rows[3:], "gfeather", .03)
    m.ball((0, 1.2, -.58), (.17, .2, .13), "gfur", 10, 6)
    m.bone("neck", "body", (0, 1.3, .45))
    m.tube([(0, 1.24, .42), (0, 1.46, .62), (0, 1.66, .72), (0, 1.8, .77)], [.27, .22, .165, .12], "gfeather", 11, .85)
    for i in range(16):                                   # ruff of feathers
        a, t = i * 2.4, i / 16
        y, z = 1.34 + .42 * t, .54 + .2 * t
        r = .25 - .1 * t
        m.box((r * math.cos(a), y, z + r * .8 * math.sin(a)), (.11, .2, .02), "gfeather" if i % 3 else "gdark", .006, (-24, 90 - math.degrees(a), 0), (.4, 1))
    m.bone("head", "neck", (0, 1.8, .76))
    m.loft([((0, 1.72, .74), .1, .11), ((0, 1.82, .79), .125, .15), ((0, 1.92, .79), .1, .13), ((0, 1.97, .76), .03, .05)], "gfeather", 11)
    m.tube([(0, 1.85, .88), (0, 1.86, 1.0), (0, 1.82, 1.1), (0, 1.72, 1.13)], [.075, .07, .045, .006], "beak", 8, .75)
    m.bone("jaw", "head", (0, 1.8, .88))
    m.tube([(0, 1.79, .88), (0, 1.77, .98), (0, 1.76, 1.05)], [.05, .036, .008], "beak", 7, .8)
    m.bone("head")
    for s in S:
        m.ball((s * .098, 1.86, .87), .022, "ember", 6, 4)
        m.box((s * .09, 1.9, .87), (.05, .02, .1), "gfeather", .006, (18, 0, -s * 20))
        m.lathe((s * .07, 1.95, .74), [(.04, 0), (.03, .08), (0, .2)], "gdark", 6, rot=(-34, 0, -s * 20))
    m.bone("tail", "body", (0, 1.25, -.68))
    m.tube([(0, 1.24, -.66), (0, 1.18, -.9), (0, 1.0, -1.15), (0, .95, -1.38)], [.05, .036, .03, .026], "gfur", 7)
    m.ball((0, .96, -1.46), (.06, .07, .13), "gdark", 7, 5)
    for f, z, n in ((1, .4, "f"), (-1, -.46, "b")):
        for s, q in zip(S, "RL"):
            x = s * .17
            coatm = "gfeather" if f > 0 else "gfur"
            kz = z + (.03 if f > 0 else -.06)
            m.bone(n + q, "body", (x, 1.05, z))
            m.tube([(x, 1.16, z), (x, .9, z + .01), (x, .62, kz)], [.135 if f > 0 else .18, .1, .06], coatm, 9)
            m.bone(n + q + "2", n + q, (x, .62, kz))
            m.tube([(x, .65, kz), (x, .38, kz + .02), (x, .1, kz + .04)], [.062, .038, .042], "beak" if f > 0 else coatm, 8)
            if f > 0:
                for a in (-28, 0, 28, 180):
                    r = math.radians(a)
                    L = .2 if a != 180 else .11
                    m.tube([(x, .1, kz + .04), (x + math.sin(r) * L * .6, .09, kz + .04 + math.cos(r) * L * .6), (x + math.sin(r) * L, 0, kz + .04 + math.cos(r) * L)], [.034, .028, .004], "beak", 5)
            else:
                m.ball((x, .06, kz + .1), (.075, .06, .12), coatm, 8, 5)


def flyer(m):
    """Skyknight: a guild rider with a crossbow on a griffin."""
    griffin(m)
    saddle(m)
    for s, n in zip(S, "RL"):
        wing(m, s, n, "body", (s * .2, 1.38, .22), 1.3, "gfeather", "team")
        m.bone("wing" + n)
        m.tube([(s * .2, 1.42, .24), (s * .65, 1.58, .3), (s * 1.0, 1.58, .27)], [.1, .075, .02], "gfeather", 7)
    place, done = rider(m, 1.46, "bronze", "rdark")
    with place:
        torso(m, "bronze", .96)
        cog_badge(m, 0, 1.36, .19, .05)
        belt(m, "dleather", "bronze")
        skirt(m, "team", .8, 1.2)
        for n in "RL":
            arm(m, n, "rcoat", "bronze", "rleather", .95)
            pauldron(m, n, "bronze", "team", .95)
        face(m, "hair")
        legion_helm(m, False)
        m.bone("head")
        for s in S:
            m.poly([(.02, 1.84), (-.1, 2.02), (-.24, 2.08), (-.16, 1.95), (-.2, 1.92), (-.1, 1.86)], .02, "white", "x", (s * .14, 0, 0), .006)
        cape(m, "team", .95, .24)
        m.bone("weapon")
        crossbow(m, -.4, .95, .05, 1.0, True)
        m.points["muzzle"] = (-.3, 2.1, .7)
    done()


def siege(m):
    """Spark Cannon: a coil on wheels, with its engineer sitting behind."""
    m.bone("body", "root", (0, .5, 0))
    m.box((0, .62, -.15), (.62, .2, 1.9), "dwood", .03)
    m.box((0, .74, -.15), (.68, .06, 1.7), "dbronze", .012)
    for z, r in ((.45, .5), (-.75, .38)):
        m.bone("body")
        m.tube([(-.6, r, z), (.6, r, z)], .05, "iron", 7)
        m.bone("wheelF" if z > 0 else "wheelB", "body", (0, r, z))
        for s in S:
            m.lathe((s * .52, r, z), [(r * .8, -.05), (r, -.055), (r, .055), (r * .8, .05), (r * .8, -.05)], "bronze", 16, "x")
            m.lathe((s * .52, r, z), [(0, -.09), (.1, -.08), (.1, .08), (0, .09)], "dbronze", 9, "x")
            for a in range(0, 180, 45):
                m.box((s * .52, r, z), (.045, r * 1.75, .06), "wood", .008, (a, 0, 0))
    m.bone("barrel", "body", (0, 1.05, -.1))
    m.box((0, .95, -.1), (.5, .34, .5), "dbronze", .04, taper=(.8, .7))
    m.tube([(0, 1.12, -.55), (0, 1.22, .1), (0, 1.36, 1.02)], [.16, .15, .1], "dbronze", 12)
    for i in range(7):                                    # the coil
        t = i / 6
        c = (0, 1.17 + .17 * t, -.2 + 1.05 * t)
        m.lathe(c, [(.17, -.03), (.27 - .06 * t, -.028), (.27 - .06 * t, .028), (.17, .03), (.17, -.03)], "bronze" if i % 2 else "coppr", 16, "z", rot=(-9.5, 0, 0))
    m.ball((0, 1.41, 1.2), .155, "zap", 11, 7)
    for a in range(0, 360, 90):
        r = math.radians(a + 45)
        m.tube([(.08 * math.cos(r), 1.36 + .08 * math.sin(r), 1.0), (.22 * math.cos(r), 1.4 + .22 * math.sin(r), 1.14), (.17 * math.cos(r), 1.43 + .17 * math.sin(r), 1.33)], [.024, .026, .008], "bronze", 6)
    m.points["muzzle"] = (0, 1.44, 1.3)
    for s in S:                                           # glass jars full of lightning
        m.lathe((s * .25, 1.0, -.78), [(.0, 0), (.12, 0), (.125, .3), (.08, .4), (0, .42)], "crystal", 10)
        m.lathe((s * .25, 1.0, -.78), [(.13, .0), (.14, .02), (.13, .05)], "bronze", 10)
        m.lathe((s * .25, 1.0, -.78), [(.08, .38), (.09, .42), (.04, .48), (0, .5)], "bronze", 9)
        m.tube([(s * .25, 1.48, -.78), (s * .24, 1.58, -.55), (s * .1, 1.36, -.3)], .02, "coppr", 6)
    m.bone("body")
    m.box((0, .9, -.8), (.7, .3, .42), "wood", .025)
    for s in S:                                           # team shield plates
        m.sheet([[(s * (.37 + .03 * math.cos(q * 1.5)), .78 + .42 * y, q * .42) for q in (-1, -.3, .3, 1)] for y in (0, .5, 1)], "teamp", .035)
        m.lathe((s * .41, .99, 0), [(0, .02), (.1, .014), (.105, -.01)], "bronze", 10, "x")
        m.tube([(s * .25, .62, -1.05), (s * .2, .5, -1.5), (s * .14, .42, -1.72)], [.05, .045, .04], "dwood", 7)
    with m.at((0, -.1, -1.12), (0, 0, 0), .92):            # the engineer
        m.bone("rider", "body", (0, 1.0, -1.05))
        m.loft([((0, .82, 0), .2, .16), ((0, 1.0, 0), .2, .15), ((0, 1.25, .02), .25, .175), ((0, 1.4, .01), .25, .16), ((0, 1.5, 0), .12, .1)], "rcoat", 12, 2.4)
        m.loft([((0, 1.3, 0), .28, .19), ((0, 1.42, 0), .22, .16), ((0, 1.5, 0), .12, .11)], "team", 12)
        for s in S:
            m.tube([(s * .27, 1.38, 0), (s * .33, 1.18, .12), (s * .2, 1.12, .36)], [.09, .075, .055], "rcoat", 8)
            m.ball((s * .19, 1.12, .4), .06, "rleather", 7, 5)
        m.loft([((0, 1.54, .02), .085, .095), ((0, 1.66, .01), .11, .125), ((0, 1.77, 0), .1, .11), ((0, 1.83, 0), .04, .04)], "skin", 10)
        m.loft([((0, 1.68, -.02), .125, .125), ((0, 1.78, -.01), .115, .12), ((0, 1.86, 0), .05, .05)], "rleather", 10)
        for s in S:
            m.lathe((s * .05, 1.69, .12), [(0, .03), (.034, .028), (.04, -.01)], "bronze", 8, "z")
            m.lathe((s * .05, 1.69, .127), [(0, .03), (.026, .027)], "zap", 8, "z")


def caster(m):
    """Guild Mage: layered robe, tall collar, a spark between the hands."""
    biped(m)
    legs(m, "rdark", "rdark", "dleather")
    torso(m, "rcoat", .92)
    m.bone("pelvis")
    m.lathe((0, 0, 0), [(.36, .08), (.3, .4), (.225, .8), (.195, 1.08)], "rcoat", 14, arc=310, start=115, squash=(1, .95), thick=.025)
    m.lathe((0, 0, 0), [(.372, .08), (.36, .16)], "bronze", 14, arc=310, start=115, squash=(1, .95), thick=.03)
    m.sheet([[(x * w, y, .165 + z) for x in (-1, 0, 1)] for y, w, z in ((1.08, .1, .02), (.7, .125, .07), (.25, .15, .115))], "team", .02)
    for i in range(4):
        m.ball((0, .9 - i * .17, .21 + i * .017), .022, "zap", 6, 4)
    belt(m, "bronze", "zap")
    m.box((.21, .93, .04), (.07, .22, .17), "silk", .012)   # a tome on the belt
    m.box((.215, .93, .045), (.05, .2, .172), "white", 0)
    m.bone("torso")
    m.lathe((0, 1.5, 0), [(.34, -.16), (.3, -.04), (.18, .08), (.13, .1)], "team", 14, squash=(1, .74))
    m.lathe((0, 1.5, 0), [(.352, -.18), (.342, -.12)], "bronze", 14, squash=(1, .74), thick=.02)
    m.lathe((0, 1.56, -.02), [(.13, 0), (.17, .1), (.21, .24)], "rcoat", 14, arc=250, start=145, thick=.025)          # collar
    m.lathe((0, 1.56, -.02), [(.212, .22), (.22, .255)], "bronze", 14, arc=250, start=145, thick=.03)
    cog_badge(m, 0, 1.4, .235, .055)
    for n, s in zip("RL", S):
        arm(m, n, "rcoat", "rcoat", "skin", .95)
        m.bone("fore" + n)
        m.tube([(s * .375, 1.2, -.01), (s * .4, 1.0, .02)], [.08, .135], "rcoat", 9)
        m.tube([(s * .397, 1.03, .015), (s * .402, .985, .022)], [.132, .146], "bronze", 9)
    face(m, "white")
    m.bone("head")
    m.lathe((0, 1.87, 0), [(.12, -.02), (.135, 0), (.125, .035), (.06, .06), (0, .06)], "bronze", 12)
    m.lathe((0, 1.9, .13), [(0, .02), (.03, .012), (.034, -.01)], "zap", 8, "z")
    m.bone("weapon")
    m.tube([(-.4, .05, .05), (-.4, 1.1, .05), (-.4, 1.8, .05)], [.02, .024, .026], "dwood", 7)
    m.lathe((-.4, 1.82, .05), [(.03, -.1), (.055, -.03), (.05, .04), (.02, .07)], "bronze", 9)
    for a in (0, 120, 240):
        r = math.radians(a)
        m.tube([(-.4 + .04 * math.cos(r), 1.84, .05 + .04 * math.sin(r)), (-.4 + .16 * math.cos(r), 1.98, .05 + .16 * math.sin(r)), (-.4 + .11 * math.cos(r), 2.17, .05 + .11 * math.sin(r))], [.02, .02, .005], "bronze", 6)
    m.ball((-.4, 2.03, .05), .088, "zap", 10, 6)
    m.points["muzzle"] = (-.4, 2.03, .05)


def champion(m):
    """Guardian Golem: carved from the city's own walls."""
    biped(m, 1.0, 1.42)
    m.bone("pelvis")
    m.box((0, 1.0, 0), (.62, .3, .42), "golemd", .06)
    m.sheet([[(x * .16, y, z) for x in (-1, 0, 1)] for y, z in ((1.12, .25), (.85, .27), (.55, .3))], "team", .03)
    m.lathe((0, .62, .3), [(0, .02), (.05, .012), (.055, -.01)], "bronze", 9, "z")
    for s, n in zip(S, "RL"):
        m.bone("thigh" + n)
        m.box((s * .21, .78, 0), (.27, .46, .31), "golem", .055)
        m.bone("shin" + n)
        m.box((s * .22, .36, .0), (.33, .5, .36), "golemd", .06, taper=.8)
        m.box((s * .22, .1, .05), (.38, .2, .5), "golem", .05, taper=.85)
        m.box((s * .22, .5, .17), (.14, .16, .06), "bronze", .02)
        m.box((s * .22, .33, .185), (.045, .2, .03), "zap", 0)
    m.bone("torso")
    m.box((0, 1.22, 0), (.6, .3, .42), "golemd", .05, taper=(1.15, 1.1))
    m.box((0, 1.52, .01), (.86, .5, .56), "golem", .08, taper=(1.05, .92))
    m.box((0, 1.8, -.04), (.6, .14, .42), "golemd", .04, taper=.8)
    for x in S:                                           # carved arches and runes
        m.box((x * .23, 1.5, .285), (.2, .32, .04), "golemd", .015)
        m.box((x * .23, 1.5, .31), (.05, .2, .02), "zap", 0)
    m.lathe((0, 1.52, .29), [(0, .06), (.09, .05), (.13, .0)], "bronze", 12, "z")
    m.ball((0, 1.52, .335), .06, "zap", 9, 6)
    for x in (-.28, 0, .28):                              # battlements on its back
        m.box((x, 1.95, -.16), (.17, .22, .16), "rstone", .025)
    m.box((0, 1.5, -.33), (.5, .5, .14), "rdstone", .03)
    m.bone("head")
    m.box((0, 1.98, .1), (.3, .34, .32), "golem", .05, taper=(.9, .85))
    m.box((0, 2.0, .255), (.22, .05, .04), "zap", 0)
    m.box((0, 2.07, .25), (.32, .06, .1), "golemd", .015)
    m.box((0, 1.88, .25), (.2, .1, .08), "golemd", .02)
    m.box((0, 2.2, .06), (.09, .2, .3), "teamp", .02)
    for s, n in zip(S, "RL"):
        X = s * .42
        m.bone("arm" + n)
        m.box((X * 1.1, 1.62, 0), (.34, .34, .42), "golem", .07, (0, 0, -s * 8), .86)
        m.box((X * 1.12, 1.82, 0), (.38, .08, .46), "bronze", .02, (0, 0, -s * 8))
        m.box((s * .5, 1.35, 0), (.22, .34, .26), "golemd", .05)
        m.bone("fore" + n)
        m.box((s * .54, 1.12, .02), (.3, .34, .34), "golem", .06, taper=.82)
        m.box((s * .54, 1.12, .2), (.05, .2, .03), "zap", 0)
        m.box((s * .56, .9, .05), (.3, .2, .32), "golemd", .05)
    m.bone("weapon")                                      # a pillar with a stone head for a hammer
    x, y, z = -.57, .9, .05
    m.tube([(x, y - .4, z), (x, y + 1.05, z)], [.05, .055], "bronze", 9)
    m.box((x, y + 1.15, z), (.32, .34, .62), "rstone", .04)
    for q in S:
        m.box((x, y + 1.15, z + q * .3), (.37, .39, .1), "bronze", .025)
        m.box((x + q * .165, y + 1.15, z), (.02, .16, .2), "zap", 0)


UNITS = {"worker": worker, "infantry": infantry, "spear": spear, "archer": archer, "siege": siege, "flyer": flyer, "caster": caster, "champion": champion}
if __name__ == "__main__":
    run({"ravnica_" + k: (lambda m, f=f: f(m) or {"ao": .45}) for k, f in UNITS.items()})
