"""What stands on the canal, canyon and Mirrex maps. python3 scenery.py [name ...]"""
import math

from buildings_dominaria import S
from buildings_ravnica import lancet, pinnacle
from kit import run
from troops_avishkar import ring, tank


# --- Ravnica: broken blocks, quays, bridges and the city beyond ---

def heap(m, mats, n, r, k):
    for i in range(n):
        a = i * 2.4
        q = r * ((i + .5) / n) ** .5
        s = k * m.rnd.uniform(.6, 1.2)
        if i % 3 == 0:
            m.box((q * math.cos(a), s * .3, q * math.sin(a)), (s * 1.3, s * .7, s), mats[0], .03, (m.rnd.uniform(-20, 20), m.rnd.uniform(0, 180), m.rnd.uniform(-20, 20)))
        else:
            m.rock((q * math.cos(a), s * .25, q * math.sin(a)), s * .6, mats[1], .3, 1, (1, .7, 1))


def ivy(m, x, y, z, w, h, axis="x"):
    for i in range(11):
        u, v = m.rnd.uniform(-.5, .5) * w, m.rnd.uniform(-.5, .5) * h
        m.rock((x + (u if axis == "x" else 0), y + v, z + (0 if axis == "x" else u)), m.rnd.uniform(.1, .2), "ivy", .6, 1, (1, 1, 1))


def ruin1(m):
    """Corner of a house: two walls stepping down, an empty window."""
    for i, h in enumerate((2.9, 2.3, 1.5, .8)):
        m.box((-.75 + i * .5, h / 2, -.8), (.52, h, .34), "ruinst", .04)
        if i:
            m.box((-.8, h / 2 + .1, -.8 + i * .5), (.34, h + .2, .52), "ruinst", .04)
    lancet(m, (-.25, 1.35, -.62), 0, .4, 1.0, True, False)
    m.box((-.2, .1, -.1), (1.8, .2, 1.7), "rdstone", .04)
    m.box((-.78, 3.0, -.8), (.7, .16, .46), "ruintr", .03, (0, 0, 6))
    heap(m, ("ruinst", "boulder"), 12, .85, .34)
    ivy(m, -.4, 1.0, -.6, 1.1, 1.5)
    return {"ao": .9, "grime": .4}


def ruin2(m):
    """Three columns of an arcade, one fallen."""
    m.box((0, .14, 0), (1.9, .28, 1.9), "rdstone", .05)
    for x, z, h in ((-.6, -.6, 2.6), (.6, -.6, 2.6), (-.6, .6, 1.2)):
        m.lathe((x, .28, z), [(.28, 0), (.28, .12), (.2, .2), (.18, h - .2), (.27, h - .06), (.27, h), (0, h)], "ruintr", 10)
    m.lathe((0, 2.75, -.6), [(.45, -.16), (.75, -.16), (.75, .16), (.45, .16), (.45, -.16)], "ruinst", 14, "z", arc=180, start=0)
    m.box((0, 3.55, -.6), (1.7, .22, .4), "ruintr", .04, (0, 0, -3))
    m.tube([(.75, .42, .8), (-.1, .4, .35)], .18, "ruintr", 10)
    heap(m, ("ruinst", "boulder"), 9, .8, .3)
    ivy(m, .6, 1.4, -.45, .4, 1.8)
    return {"ao": .9, "grime": .4}


def ruin3(m):
    """Stump of a tower with a light still burning inside."""
    m.box((0, 1.0, 0), (1.75, 2.0, 1.75), "ruinst", .06)
    m.box((0, 2.05, 0), (1.9, .16, 1.9), "ruintr", .03)
    for x, z, h in ((-.65, -.65, 1.5), (.65, -.65, .9), (-.65, .65, .55), (-.05, -.68, 1.1)):
        m.box((x, 2.1 + h / 2, z), (.46, h, .4), "ruinst", .04)
    for a in (0, 90, 180, 270):
        r = math.radians(a)
        lancet(m, (.86 * math.sin(r), 1.1, .86 * math.cos(r)), a, .42, 1.1, True, a in (0, 270))
    for x in S:
        for z in S:
            m.box((x * .85, .5, z * .85), (.32, 1.0, .32), "rdstone", .04, taper=.7)
    heap(m, ("ruinst", "boulder"), 8, 1.0, .26)
    ivy(m, .3, 1.4, .92, .8, 1.0)
    return {"ao": .9, "grime": .4}


def ruin4(m):
    """Statue of a forgotten guildmaster."""
    m.box((0, .25, 0), (1.7, .5, 1.7), "rdstone", .06)
    m.box((0, .9, 0), (1.05, .9, 1.05), "ruinst", .05)
    m.box((0, 1.4, 0), (1.25, .14, 1.25), "ruintr", .03)
    m.loft([((0, 1.45, 0), .34, .32), ((0, 1.9, 0), .3, .28), ((0, 2.5, .02), .26, .2), ((0, 2.95, .02), .34, .21), ((0, 3.12, 0), .12, .11)], "verdi", 12)
    m.ball((0, 3.3, .02), .16, "verdi", 9, 6)
    m.tube([(-.3, 2.95, .05), (-.42, 2.6, .2), (-.36, 2.4, .42)], [.1, .085, .07], "verdi", 7)
    m.tube([(.32, 2.95, .05), (.5, 3.25, .1), (.46, 3.62, .16)], [.1, .085, .06], "verdi", 7)
    m.tube([(-.36, 1.5, .44), (-.36, 3.3, .44)], .035, "verdi", 6)
    heap(m, ("ruintr", "boulder"), 7, 1.0, .22)
    ivy(m, 0, .7, .56, 1.0, .7)
    return {"ao": .8, "grime": .4}


def quay(m):
    """Two metres of canal wall; the water is on the +z side, the edge at z = 0."""
    m.box((0, -.75, -.12), (2.02, 1.55, .5), "rdstone", .03)
    m.box((0, .05, -.1), (2.03, .16, .62), "ruintr", .03)
    m.box((0, -.42, .16), (2.02, .1, .1), "rdstone", .02)
    m.lathe((.0, -.2, .15), [(.07, -.025), (.1, 0), (.07, .025)], "iron", 9, "z")
    return {"ao": .5, "ground": False}


def bridge(m):
    """Two metres of bridge side: balustrade above, dark arch below. The water is on the +z side."""
    m.box((0, -.55, -.1), (2.02, 1.2, .46), "ruinst", .03)
    m.lathe((0, -1.05, .1), [(.0, .06), (.78, .06), (.78, 0)], "void", 16, "z", arc=180, start=0)
    m.lathe((0, -1.05, .1), [(.76, 0), (.96, 0), (.96, .12), (.76, .12), (.76, 0)], "ruintr", 16, "z", arc=180, start=0)
    m.box((0, .06, -.08), (2.03, .16, .58), "ruintr", .03)
    for i in range(4):
        m.lathe((-.75 + i * .5, .14, -.02), [(.1, 0), (.06, .08), (.1, .22), (.05, .4), (.09, .48)], "ruintr", 8)
    m.box((0, .68, -.02), (2.03, .13, .26), "ruintr", .03)
    return {"ao": .5, "ground": False}


def lamppost(m):
    m.lathe((0, 0, 0), [(.22, 0), (.18, .2), (.07, .32), (.055, 2.3), (.13, 2.36), (0, 2.4)], "iron", 9)
    m.box((0, 2.6, 0), (.26, .4, .26), "window", .03, taper=1.3)
    m.box((0, 2.9, 0), (.46, .2, .46), "iron", .02, taper=.15)
    for s in S:
        m.tube([(0, 2.05, 0), (s * .2, 2.12, 0), (s * .25, 2.3, 0)], .02, "iron", 5)
    return {"ao": .5}


def city(m, w, h, roof, seed):
    """One of the endless houses behind the map's edge; front to +z."""
    d = 3.6
    m.box((0, h / 2 - .5, 0), (w, h + 1, d), "cbrick" if seed % 2 else "ruinst", .06)
    for y in (h * .34, h * .68, h):
        m.box((0, y, 0), (w + .3, .2, d + .3), "ruintr", .03)
    n = max(2, round(w / 1.3))
    for f in range(3):
        for i in range(n):
            x = -w / 2 + w * (i + .5) / n
            lit = m.rnd.random() < .6
            lancet(m, (x, h * (.17 + f * .335), d / 2 + .02), 0, .5, h * .2, False, lit)
            if lit:
                m.box((x, h * (.17 + f * .335), d / 2 + .09), (.06, h * .2, .04), "rdstone", 0)
    if roof == "gable":
        for s in S:
            m.box((s * w * .26, h + w * .27, 0), (w * .8, .2, d + .5), "bslate", .03, (0, 0, -s * 47))
        m.poly([(-w / 2, 0), (0, w * .54), (w / 2, 0)], d - .2, "cbrick" if seed % 2 else "ruinst", "z", (0, h, 0))
        lancet(m, (0, h + w * .18, d / 2 - .05), 0, .5, .9, True, True)
    elif roof == "spire":
        m.lathe((0, h, 0), [(w * .62, 0), (w * .56, .3), (w * .3, h * .35), (0, h * .8)], "bslate", 4, start=45)
        for x in S:
            for z in S:
                pinnacle(m, x * w * .45, h, z * d * .42, 1.8)
    else:
        m.lathe((0, h, 0), [(w * .42, 0), (w * .42, 1.0), (w * .47, 1.1), (w * .45, 1.3), (w * .36, 2.2), (w * .16, 2.9), (0, 3.0)], "verdi", 14)
        m.lathe((0, h + 2.95, 0), [(.12, 0), (.16, .2), (0, 1.4)], "bronze", 7)
    for x in (-w * .36, w * .38):
        m.box((x, h + 1.2, -d * .3), (.5, 2.4, .5), "cbrick", .04)
    return {"ao": 1.5, "ground": False, "lod": .5}


# --- Avishkar: canyon rock, aether pipes ---

def redrock(m):
    m.rock((0, .5, 0), 1.0, "redrock", .3, 3, (1.1, .95, 1))
    m.rock((.75, .2, .45), .5, "redrockl", .3, 2, (1, .8, 1.1))
    m.rock((-.65, .12, .55), .38, "redrock", .3, 2, (1, .75, 1))
    return {"ao": .7}


def redpebbles(m):
    for i in range(7):
        a = i * 2.4
        m.rock((.55 * math.cos(a) * (i / 7) ** .5, .05, .5 * math.sin(a) * (i / 7) ** .5), m.rnd.uniform(.09, .24), "redrockl" if i % 2 else "redrock", .3, 1, (1.1, .7, 1))
    return {"ao": .3}


def drybush(m):
    for i in range(16):
        a = i * 2.4
        q = .2 + .35 * m.rnd.random()
        h = m.rnd.uniform(.3, .7)
        m.tube([(0, 0, 0), (q * .5 * math.cos(a), h * .6, q * .5 * math.sin(a)), (q * math.cos(a), h, q * math.sin(a))], [.03, .022, .006], "drybush", 4)
    return {"ao": .3}


def cactus(m):
    m.tube([(0, -.1, 0), (0, .9, 0), (.03, 1.9, 0), (.03, 2.15, 0)], [.22, .25, .2, .06], "cactus", 9)
    m.tube([(.15, .8, 0), (.5, .9, .05), (.58, 1.2, .05), (.56, 1.55, .05)], [.12, .14, .13, .04], "cactus", 8)
    m.tube([(-.15, 1.1, 0), (-.42, 1.2, -.05), (-.48, 1.45, -.05), (-.46, 1.7, -.05)], [.1, .12, .11, .03], "cactus", 8)
    m.ball((.03, 2.2, 0), .09, "flower", 7, 4)
    m.rock((.4, .05, .3), .22, "redrock", .3, 1)
    return {"ao": .4}


def pipe1(m):
    """Aether vent: a brass chimney among rocks."""
    m.lathe((0, 0, 0), [(.62, 0), (.6, .3), (.42, .45), (.36, 2.3), (.5, 2.5), (.5, 2.7), (.34, 2.75), (.32, 2.2)], "brass", 14)
    for y in (.9, 1.7):
        ring(m, (0, y, 0), .44, .07, "coppr", segs=14)
    m.lathe((0, 2.45, 0), [(0, .06), (.33, 0)], "aglow", 12)
    m.tube([(.36, 1.2, 0), (.75, 1.2, .1), (.8, .5, .15), (.85, -.1, .15)], .11, "coppr", 8)
    m.rock((-.6, .15, .5), .4, "redrock", .3, 2)
    m.rock((.5, .1, -.65), .32, "redrockl", .3, 1)
    return {"ao": .8}


def pipe2(m):
    """Bent mains with a valve wheel and a gauge."""
    m.tube([(-.9, -.2, -.4), (-.85, .9, -.35), (-.5, 1.45, -.2), (.4, 1.5, .1), (.85, 1.1, .3), (.9, -.2, .35)], .24, "brass", 11)
    for p, ax in (((-.86, .5, -.36), "y"), ((-.05, 1.48, -.05), "x"), ((.88, .5, .33), "y")):
        ring(m, p, .32, .07, "dbrass", ax, 13)
    m.tube([(-.05, 1.7, -.05), (-.05, 2.05, -.05)], .06, "iron", 7)
    ring(m, (-.05, 2.05, -.05), .28, .035, "coppr", "y", 14)
    for a in (0, 90):
        m.box((-.05, 2.05, -.05), (.5, .04, .05), "coppr", 0, (0, a, 0))
    tank(m, (.1, .0, .55), .2, .9)
    m.rock((-.2, .15, -.6), .42, "redrock", .3, 2)
    m.rock((.55, .08, .7), .28, "redrockl", .3, 1)
    return {"ao": .8}


def pipe3(m):
    """Red rock pierced by a glowing crystal vein."""
    m.rock((0, .8, 0), 1.05, "redrock", .3, 3, (.95, 1.35, .9))
    m.rock((.6, .3, .5), .55, "redrockl", .3, 2)
    m.rock((-.6, .25, .4), .45, "redrock", .3, 2)
    for x, y, z, rz in ((.2, 1.5, .5, -20), (.42, 1.1, .62, -42), (-.3, 1.2, .6, 25)):
        m.lathe((x, y, z), [(.08, -.2), (.11, .1), (0, .55)], "crystalg", 6, rot=(38, 0, rz))
    return {"ao": .8, "deg": 25}


def mesa(m, h, r):
    """Banded tower of rock standing beyond the map."""
    y, q = -1.0, r
    i = 0
    while y < h:
        t = m.rnd.uniform(.9, 1.9)
        m.rock((m.rnd.uniform(-.2, .2), y + t / 2, m.rnd.uniform(-.2, .2)), 1, "redrockl" if i % 3 == 1 else "redrock", .15, 3, (q * m.rnd.uniform(.92, 1.06), t * .85, q * m.rnd.uniform(.88, 1.02)))
        y += t * .8
        q *= .93 if y < h * .7 else .8
        i += 1
    return {"ao": 1.5, "ground": False, "lod": .35}


# --- New Phyrexia: metal thorns ---

def thorn(m, x, z, h, r, mat, lean, a, segs=7):
    c, s = math.cos(a), math.sin(a)
    m.tube([(x, -.2, z), (x + c * lean * .15, h * .3, z + s * lean * .15), (x + c * lean * .5, h * .68, z + s * lean * .5), (x + c * lean, h, z + s * lean)], [r, r * .8, r * .42, .01], mat, segs)


def spire1(m):
    thorn(m, 0, 0, 4.4, .38, "chrome", .7, .5, 8)
    for i in range(6):
        a = i * 1.05
        thorn(m, .4 * math.cos(a), .4 * math.sin(a), m.rnd.uniform(1.3, 2.6), .17, ("dchrome", "porcd", "chrome")[i % 3], .6, a)
    for y in (.7, 1.3, 1.9):
        m.lathe((.06 * y, y, .03 * y), [(.33 - y * .06, -.06), (.4 - y * .06, 0), (.33 - y * .06, .06)], "flesh", 10)
    return {"ao": .8}


def spire2(m):
    """Ribs of porcelain round a lump of raw meat."""
    m.ball((0, .35, 0), (.62, .55, .6), "flesh", 12, 8)
    for i in range(7):
        a = i * math.tau / 7
        c, s = math.cos(a), math.sin(a)
        m.tube([(.75 * c, -.15, .75 * s), (.95 * c, .8, .95 * s), (.7 * c, 1.7, .7 * s), (.2 * c, 2.3 + .2 * (i % 2), .2 * s)], [.15, .14, .1, .01], "porcd" if i % 2 else "dchrome", 7)
    m.lathe((0, .85, 0), [(.12, -.05), (.1, .1), (0, .16)], "redglow", 8)
    return {"ao": .8}


def spire3(m):
    """A sheaf of blades."""
    for i in range(9):
        a = i * 2.4
        q = .75 * (i / 9) ** .5
        h = 3.3 - i * .24
        with m.at((q * math.cos(a), 0, q * math.sin(a)), (0, -math.degrees(a), -12 - 10 * q)):
            m.poly([(-.16, -.2), (.16, -.2), (.2, h * .4), (0, h), (-.12, h * .5)], .09, ("chrome", "dchrome", "black")[i % 3], "z", bevel=.03)
    m.rock((.5, .05, .5), .3, "slag", .4, 1)
    return {"ao": .8}


def shards(m):
    for i in range(6):
        a = i * 2.4
        thorn(m, .3 * math.cos(a) * (i / 6), .3 * math.sin(a) * (i / 6), m.rnd.uniform(.25, .7), .07, "dchrome" if i % 2 else "chrome", .22, a, 5)
    return {"ao": .3}


def scrap(m):
    for i in range(7):
        a = i * 2.4
        m.rock((.5 * math.cos(a) * (i / 7) ** .5, .05, .5 * math.sin(a) * (i / 7) ** .5), m.rnd.uniform(.09, .24), "dchrome" if i % 2 else "slag", .4, 1, (1.1, .7, 1))
    return {"ao": .3, "deg": 20}


def crag(m):
    m.rock((0, .5, 0), 1.0, "slag", .4, 2, (1.1, .95, 1))
    m.rock((.6, .3, .4), .55, "dchrome", .4, 1, (1, 1.1, 1))
    thorn(m, -.4, .3, 1.8, .2, "chrome", .4, 2.0)
    return {"ao": .7, "deg": 25}


def bigspire(m):
    """The horizon of New Phyrexia."""
    thorn(m, 0, 0, 13, 1.5, "dchrome", 1.5, .8, 10)
    for i in range(7):
        a = i * .9
        thorn(m, 1.5 * math.cos(a), 1.5 * math.sin(a), m.rnd.uniform(4, 9), .6, ("chrome", "porcd", "dchrome")[i % 3], 1.6, a, 8)
    for i in range(5):
        y = 1.5 + i * 1.3
        m.lathe((.05 * y, y, .06 * y), [(1.4 - y * .1, -.15), (1.62 - y * .1, 0), (1.4 - y * .1, .15)], "flesh", 14)
    for i in range(4):
        m.ball((.9 * math.cos(i * 1.6) * (1 - i * .1), 3 + i * 1.2, .9 * math.sin(i * 1.6) * (1 - i * .1)), .2, "redglow", 7, 5)
    return {"ao": 1.4, "ground": False, "lod": .4}


if __name__ == "__main__":
    run({"ruin1": ruin1, "ruin2": ruin2, "ruin3": ruin3, "ruin4": ruin4, "quay": quay, "bridge": bridge, "lamppost": lamppost,
         "city1": lambda m: city(m, 4.2, 6.5, "gable", 1), "city2": lambda m: city(m, 3.4, 9.0, "spire", 2), "city3": lambda m: city(m, 5.4, 7.2, "dome", 4), "city4": lambda m: city(m, 3.6, 5.2, "gable", 6),
         "redrock": redrock, "redpebbles": redpebbles, "drybush": drybush, "cactus": cactus, "pipe1": pipe1, "pipe2": pipe2, "pipe3": pipe3, "mesa1": lambda m: mesa(m, 9, 4.0), "mesa2": lambda m: mesa(m, 6, 5.0),
         "spire1": spire1, "spire2": spire2, "spire3": spire3, "shards": shards, "scrap": scrap, "crag": crag, "bigspire": bigspire})
