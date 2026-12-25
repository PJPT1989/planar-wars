"""Trees, rocks and deposits. python3 nature.py [name ...]

An oak's leaves are added by the game (src/world.js): the model lists where its clumps sit.
"""
import math

from kit import run


def oak(m, height, spread, clumps, lean=.0):
    """Trunk and boughs; every bough ends in a clump of leaves."""
    r = m.rnd
    top = height * .42
    m.tube([(0, -.2, 0), (0, .15, 0), (lean * .3, top * .5, 0), (lean, top, .05)], [.62, .36, .26, .24], "bark", 9)
    for i in range(6):                                    # roots
        a = i * 1.047 + r.uniform(-.2, .2)
        m.tube([(.15 * math.cos(a), .35, .15 * math.sin(a)), (.45 * math.cos(a), .1, .45 * math.sin(a)), (.85 * math.cos(a), -.08, .85 * math.sin(a))], [.14, .11, .03], "bark", 6)
    n = 0
    for i in range(clumps):
        a = i * 2.4 + r.uniform(-.25, .25)
        k = i / clumps
        q = spread * (1 - k ** 1.6 * .85) * r.uniform(.72, 1)
        y = top + (height - top) * (.28 + .66 * k) + r.uniform(-.2, .2)
        p = (lean + q * math.cos(a), y, q * math.sin(a))
        m.tube([(lean * .95, top * .92 + (height - top) * k * .35, .03), (lean + q * .45 * math.cos(a), (top + y) / 2 + .15, q * .45 * math.sin(a)), p], [.15 * (1 - k * .4), .1, .035], "bark", 6)
        m.points["leaf%d" % n] = (*p, r.uniform(.95, 1.35) * spread * .52)
        n += 1
    return {"ao": 1.0, "ground": False, "lod": .4}


def boulder(m):
    r = m.rnd
    m.rock((0, .35, 0), .85, "boulder", .3, 3, (1.15, .8, 1))
    m.rock((.7, .15, .4), .45, "boulder", .3, 2, (1, .8, 1.1))
    m.rock((-.6, .1, .5), .33, "boulder", .3, 2, (1, .75, 1))
    return {"ao": .7}


def pebbles(m):
    for i in range(7):
        a = i * 2.4
        m.rock((.55 * math.cos(a) * (i / 7) ** .5, .05, .5 * math.sin(a) * (i / 7) ** .5), m.rnd.uniform(.09, .24), "boulder", .3, 1, (1.1, .7, 1))
    return {"ao": .3}


def gold(m):
    """Rock split by veins, nuggets round its foot."""
    r = m.rnd
    for x, z, k in ((0, 0, .85), (.45, .35, .55), (-.5, .3, .5), (.25, -.5, .5), (-.35, -.45, .42)):
        m.rock((x, k * .45, z), k, "boulder", .3, 2, (1, .95, 1))
    for i in range(16):
        a = i * 2.4
        q = .32 + .5 * (i / 16)
        y = .95 - .85 * (i / 16) ** 1.1
        m.rock((q * math.cos(a), y, q * math.sin(a)), r.uniform(.13, .23), "vein", .5, 1, (1, .85, 1))
    for i in range(5):
        a = i * 1.257
        m.tube([(.15 * math.cos(a), 1.12, .15 * math.sin(a)), (.55 * math.cos(a + .2), .8, .55 * math.sin(a + .2)), (.86 * math.cos(a), .25, .86 * math.sin(a))], [.05, .085, .04], "vein", 5)
    return {"ao": .6}


def aether(m):
    """A cluster of crystals growing out of broken rock."""
    r = m.rnd
    for i in range(6):
        a = i * 1.05
        m.rock((.55 * math.cos(a), .1, .55 * math.sin(a)), r.uniform(.25, .4), "boulder", .3, 2, (1, .7, 1))
    for i in range(11):
        a = i * 2.4
        q = .62 * (i / 11) ** .6
        h = 1.95 * (1 - .62 * i / 11) * r.uniform(.85, 1.1)
        w = .2 * (1 - .4 * i / 11)
        tilt = 42 * q
        m.lathe((q * math.cos(a), .02, q * math.sin(a)), [(w * .75, 0), (w, h * .25), (w * .85, h * .75), (0, h)], "crystal" if i % 3 else "crystalg", 6, rot=(tilt * math.sin(a), 0, -tilt * math.cos(a)), start=i * 20)
    return {"ao": .6, "deg": 15}


def stump(m):
    m.lathe((0, 0, 0), [(.42, -.1), (.3, .12), (.27, .42), (.0, .44)], "bark", 10)
    m.lathe((0, .425, 0), [(.24, 0), (0, .02)], "shaft", 10)
    return {"ao": .5}


def rubble(m):
    """What is left of a building for a while."""
    r = m.rnd
    for i in range(26):
        a = i * 2.4
        q = 1.5 * (i / 26) ** .5
        k = r.uniform(.2, .5) * (1.25 - q * .4)
        if i % 3:
            m.rock((q * math.cos(a), k * .3, q * math.sin(a)), k, "slag", .3, 1, (1, .8, 1))
        else:
            m.box((q * math.cos(a), k * .4 + .1, q * math.sin(a)), (k * 1.3, k * .8, k), "slag", .04, (r.uniform(-35, 35), r.uniform(0, 180), r.uniform(-35, 35)))
    for i in range(6):
        a = i * 1.1
        m.box((.8 * math.cos(a), .45, .8 * math.sin(a)), (.13, 1.6, .13), "void", .02, (r.uniform(40, 80), r.uniform(0, 360), 0))
    return {"ao": .6}


def scaffold(m):
    """Poles and planks round a 2 m cell of a building site; the game scales it to the site."""
    for x in (-1, 1):
        for z in (-1, 1):
            m.box((x, 1.5, z), (.07, 3.2, .07), "shaft", .01, (0, 0, x * 1))
    for y in (1.0, 2.05):
        for s in (-1, 1):
            m.box((0, y, s), (2.15, .06, .06), "shaft", .01)
            m.box((s, y, 0), (.06, .06, 2.15), "shaft", .01)
        m.box((0, y + .05, 1.06), (2.1, .035, .24), "wood", .006)
        m.box((1.06, y + .05, 0), (.24, .035, 2.1), "wood", .006)
    m.box((0, .95, -1.02), (.05, 2.6, .05), "shaft", 0, (0, 0, 45))
    m.box((-1.02, .95, 0), (.05, 2.6, .05), "shaft", 0, (45, 0, 0))
    return {"ao": .5}


if __name__ == "__main__":
    run({"oak1": lambda m: oak(m, 5.0, 1.75, 9), "oak2": lambda m: oak(m, 6.0, 1.6, 10, .3), "oak3": lambda m: oak(m, 4.0, 1.6, 7, -.25),
         "boulder": boulder, "pebbles": pebbles, "gold": gold, "aether": aether, "stump": stump, "rubble": rubble, "scaffold": scaffold})
