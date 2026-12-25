"""Phyrexia's troops: porcelain over sinew and black metal. python3 troops_phyrexia.py [name ...]"""
import math

from kit import run
from troops_dominaria import S, biped


def limb(m, pts, r, plate=None, flesh="sinew"):
    """A stringy limb; `plate` puts a porcelain shell over its front."""
    m.tube(pts, r, flesh, 7)
    if plate:
        n = len(pts) - 1
        q = [tuple(a + d for a, d in zip(p, (0, 0, .018))) for p in pts]
        m.tube([tuple(q[0][k] * .85 + q[1][k] * .15 for k in range(3)), q[max(1, n // 2)] if n > 1 else tuple((q[0][k] + q[1][k]) / 2 for k in range(3)), tuple(q[-1][k] * .85 + q[-2][k] * .15 for k in range(3))],
               [r[0] * 1.02, max(r) * 1.12, r[-1] * 1.0], plate, 8, .92)


def spike(m, a, b, r, mat="claw", bend=None, segs=6):
    """A tapering thorn from a to b, bent through an optional middle point."""
    if bend:
        m.tube([a, bend, b], [r, r * .7, .003], mat, segs)
    else:
        m.tube([a, b], [r, .003], mat, segs)


def legs(m, plate="porc", r=1.0, claws=True):
    for s, n in zip(S, "RL"):
        m.bone("thigh" + n)
        limb(m, [(s * .13, 1.0, 0), (s * .16, .78, .03), (s * .15, .53, .02)], [.105 * r, .105 * r, .065 * r], plate)
        m.bone("shin" + n)
        m.ball((s * .15, .53, .045), (.075 * r, .085 * r, .07 * r), "gun", 8, 5)
        limb(m, [(s * .15, .52, .02), (s * .155, .3, -.05), (s * .16, .1, -.01)], [.06 * r, .07 * r, .042 * r], plate)
        spike(m, (s * .155, .34, -.08), (s * .16, .52, -.22), .03 * r)
        m.ball((s * .16, .07, .0), (.06, .06, .07), "gun", 7, 4)
        for a in (-.55, 0, .55) if claws else ():
            spike(m, (s * .16, .06, .02), (s * .16 + math.sin(a) * .2, .0, .03 + math.cos(a) * .2), .034, "claw", (s * .16 + math.sin(a) * .1, .085, .02 + math.cos(a) * .11))
        spike(m, (s * .16, .06, -.02), (s * .16, 0, -.15), .03)


def ribcage(m, plate="porc", w=1.0, glow="ichor"):
    """Open chest: black core that glows, sinew waist, porcelain breastplates and a spine."""
    m.bone("torso")
    m.loft([((0, .98, 0), .13 * w, .11), ((0, 1.1, 0), .105 * w, .09), ((0, 1.25, .01), .17 * w, .13), ((0, 1.42, 0), .22 * w, .14), ((0, 1.55, -.01), .14 * w, .1), ((0, 1.62, -.01), .07, .07)], "sinew", 12)
    for s in S:
        m.loft([((s * .115 * w, 1.2, .075), .05, .05), ((s * .125 * w, 1.3, .09), .115 * w, .085), ((s * .13 * w, 1.42, .075), .13 * w, .095), ((s * .13 * w, 1.53, .03), .1 * w, .08)], plate, 9, 2.5)
        for i in range(3):
            y = 1.2 - i * .065
            m.tube([(s * .03, y + .02, .135 - i * .012), (s * .13 * w, y + .02, .08), (s * .15 * w, y + .06, -.04)], [.012, .018, .012], "bone", 5)
    m.ball((0, 1.36, .135), (.036, .1, .03), glow, 7, 5)
    for i in range(7):
        y = 1.02 + i * .09
        m.box((0, y, -.12 - .035 * math.sin(i * .5)), (.07, .055, .07), "gun", .015)
        spike(m, (0, y + .01, -.15 - .035 * math.sin(i * .5)), (0, y + .07, -.25 - .05 * math.sin(i * .5)), .022, "bone")
    m.bone("pelvis")
    m.loft([((0, .88, 0), .1, .09), ((0, .96, 0), .19, .13), ((0, 1.05, 0), .15, .115)], "black", 10)
    m.poly([(-.1, 1.04), (-.13, .92), (0, .7), (.13, .92), (.1, 1.04)], .03, plate, "z", (0, 0, .13), .01, (-6, 0, 0))


def arm(m, n, plate="porc", r=1.0, hand=True):
    s = -1 if n == "R" else 1
    m.bone("arm" + n)
    m.ball((s * .3, 1.5, 0), (.1 * r, .1 * r, .1 * r), "gun", 8, 5)
    limb(m, [(s * .3, 1.5, 0), (s * .34, 1.36, 0), (s * .37, 1.2, -.01)], [.07 * r, .075 * r, .05 * r], None)
    m.bone("fore" + n)
    m.ball((s * .37, 1.2, -.01), .06 * r, "gun", 7, 4)
    limb(m, [(s * .37, 1.2, -.01), (s * .385, 1.08, .015), (s * .4, .97, .04)], [.05 * r, .066 * r, .04 * r], plate)
    spike(m, (s * .38, 1.16, -.05), (s * .4, 1.22, -.24), .026, "bone")
    if hand:
        m.ball((s * .4, .94, .05), (.05, .06, .06), "black", 7, 4)


def shoulder(m, n, mat="porc", k=1.0, team=True):
    s = -1 if n == "R" else 1
    m.bone("arm" + n)
    for i, (q, c) in enumerate(((1.0, mat), (.84, "pteam" if team else mat))):
        m.lathe((s * (.33 + .02 * i), 1.5 + .05 * i, 0), [(0, .13 * k * q), (.08 * k * q, .11 * k * q), (.15 * k * q, .02 * k * q), (.155 * k * q, -.07 * k * q)], c, 10, rot=(0, 0, -s * 30))
    spike(m, (s * .4, 1.62, 0), (s * .56, 1.86, -.06), .04 * k, "bone", (s * .5, 1.7, -.02))


def mask(m, mat="porc", eyes="redglow", y=0.0, horns=True, long=0.0):
    """A blank porcelain face over a black skull; no mouth to speak of."""
    m.bone("head")
    m.tube([(0, 1.56, -.01), (0, 1.7, .01)], [.055, .05], "sinew", 7)
    m.loft([((0, 1.68, -.02), .06, .07), ((0, 1.78, -.02), .1, .12), ((0, 1.9, -.03), .09, .11), ((0, 1.97, -.04), .04, .05)], "black", 10)
    m.loft([((0, 1.62 - long, .11 + long * .3), .02, .02), ((0, 1.7, .075), .065, .06), ((0, 1.8, .065), .092, .075), ((0, 1.9, .03), .082, .07), ((0, 1.98, -.02), .035, .035)], mat, 11)
    for s in S:
        m.ball((s * .04, 1.8, .132), (.024, .012, .014), eyes, 6, 4, (0, 0, s * 18))
        if horns:
            spike(m, (s * .07, 1.92, -.03), (s * .16, 2.14, -.2), .034, "bone", (s * .15, 2.0, -.08))


def worker(m):
    """Vat Drone: hunched, long claws, a green sac on its back."""
    biped(m)
    legs(m, "porcd", .85)
    ribcage(m, "porcd", .9)
    m.bone("torso")
    m.ball((0, 1.42, -.2), (.2, .22, .17), "vat", 11, 7)
    m.lathe((0, 1.42, -.2), [(.205, -.03), (.225, -.015), (.225, .015), (.205, .03)], "gun", 12, squash=(1, .86))
    m.tube([(.12, 1.56, -.16), (.2, 1.66, -.02), (.12, 1.6, .06)], .022, "black", 6)
    m.tube([(-.12, 1.56, -.16), (-.2, 1.66, -.02), (-.12, 1.6, .06)], .022, "black", 6)
    for n, s in zip("RL", S):
        arm(m, n, "porcd", .9)
        m.bone("arm" + n)
        m.lathe((s * .33, 1.52, 0), [(0, .1), (.08, .08), (.12, 0), (.12, -.05)], "pteam", 9, rot=(0, 0, -s * 30))
        m.bone("weapon" if n == "R" else "foreL")
        for a in (-.05, 0, .05):
            spike(m, (s * .4, .95, .05 + a), (s * .4, .66 if n == "L" else 1.42, .05 + a * 1.6 + .08), .026, "blade", (s * .42, .8 if n == "L" else 1.2, .05 + a * 1.5))
    mask(m, "porcd", "ichor", horns=False)
    m.bone("carry", "torso", (0, 1.5, -.28))
    m.ball((0, 1.62, -.3), (.24, .2, .2), "dsinew", 10, 6)
    m.ball((.05, 1.72, -.34), (.12, .1, .1), "vein", 8, 5)
    return {"ao": .4}


def infantry(m):
    """Compleated Legionary: full plates, a jagged sword, a shield of fused ribs."""
    biped(m)
    legs(m)
    ribcage(m, "porc", 1.05)
    for n in "RL":
        arm(m, n)
        shoulder(m, n)
    mask(m)
    m.bone("weapon")
    x, y, z = -.4, .95, .05
    m.tube([(x, y - .14, z), (x, y + .12, z)], .024, "black", 6)
    m.poly([(z - .08, y + .1), (z - .06, y + .4), (z - .13, y + .44), (z - .06, y + .55), (z - .04, y + .8), (z - .1, y + .85), (z, y + 1.12), (z + .06, y + .8), (z + .09, y + .4), (z + .11, y + .1)], .024, "blade", "x", (x, 0, 0), .008)
    m.poly([(z - .02, y + .12), (z + .0, y + .9), (z + .04, y + .8), (z + .05, y + .12)], .034, "dsinew", "x", (x, 0, 0), 0)
    m.box((x, y + .1, z), (.05, .05, .24), "gun", .012)
    m.bone("off")
    m.poly([(-.24, .38), (0, .5), (.24, .38), (.29, .05), (.16, -.35), (0, -.56), (-.16, -.35), (-.29, .05)], .05, "black", "x", (.46, 1.03, .05), .012)
    for i in range(4):
        y = .32 - i * .21
        w = (.25, .27, .2, .12)[i]
        m.sheet([[(.5 + .035 * (1 - (k / 2) ** 2), 1.03 + y + dy - .05 * abs(k) / 2, .05 + w * k / 2) for k in (-2, -1, 0, 1, 2)] for dy in (.085, -.085)], "pteam" if i == 1 else "porc", .022)
    m.ball((.535, 1.1, .05), (.03, .05, .05), "tglow", 8, 5)
    return {"ao": .4}


def spear(m):
    """Impaler Husk: thin, a barbed lance grown into its arm."""
    biped(m)
    legs(m, "porc", .85)
    ribcage(m, "porc", .92, "redglow")
    for n in "RL":
        arm(m, n, "porc", .92)
        shoulder(m, n, "porc", .85)
    mask(m, long=.12)
    m.bone("head")
    m.poly([(-.05, 1.92), (-.3, 2.2), (-.16, 2.02), (-.24, 1.96), (-.08, 1.84)], .03, "pteam", "x", (0, 0, 0), .008)
    m.bone("weapon")
    x, z = -.4, .05
    m.tube([(x, .25, z), (x, .95, z), (x, 1.9, z), (x, 2.35, z)], [.018, .036, .03, .022], "black", 7)
    m.tube([(x - .03, 1.0, z), (x - .02, 1.5, z + .035), (x + .02, 1.9, z - .02), (x, 2.3, z)], .014, "sinew", 5)
    m.poly([(-.07, 2.28), (-.1, 2.4), (-.045, 2.55), (0, 3.02), (.045, 2.55), (.1, 2.4), (.07, 2.28), (0, 2.34)], .026, "blade", "x", (x, 0, z), .008)
    for i, y in enumerate((2.02, 2.14, 2.26)):
        for q in S:
            spike(m, (x, y, z), (x, y - .1, z + q * .16), .02, "bone")
    m.bone("off")
    m.lathe((.46, 1.03, .05), [(0, .06), (.12, .045), (.2, 0), (.21, -.03), (0, -.03)], "porc", 9, "x")
    m.lathe((.47, 1.03, .05), [(0, .075), (.05, .06), (.07, .03)], "tglow", 8, "x")
    for i in range(5):
        a = i * 1.257 + .3
        spike(m, (.46, 1.03 + .17 * math.sin(a), .05 + .17 * math.cos(a)), (.5, 1.03 + .36 * math.sin(a), .05 + .36 * math.cos(a)), .03, "bone")
    return {"ao": .4}


def archer(m):
    """Oil Spitter: swollen throat, a barrel for a mouth."""
    biped(m)
    legs(m, "porcd", .95)
    ribcage(m, "porc", 1.0)
    m.bone("torso")
    m.ball((0, 1.36, -.22), (.21, .3, .19), "vat", 12, 8)
    for y in (1.22, 1.36, 1.5):
        m.lathe((0, y, -.22), [(.2, -.02), (.225, -.01), (.225, .01), (.2, .02)], "porc", 12, squash=(1, .92))
    for s in S:
        m.tube([(s * .12, 1.6, -.2), (s * .17, 1.78, -.08), (s * .08, 1.78, .06)], .03, "black", 6)
    for n in "RL":
        arm(m, n, "porcd", .9)
        shoulder(m, n, "porc", .8)
        s = -1 if n == "R" else 1
        m.bone("fore" + n)
        for a in (-.04, .04):
            spike(m, (s * .4, .92, .05 + a), (s * .42, .72, .1 + a * 2), .024, "claw")
    m.bone("head")
    m.tube([(0, 1.56, -.01), (0, 1.74, .02)], [.075, .07], "sinew", 8)
    m.loft([((0, 1.66, -.02), .07, .08), ((0, 1.78, -.02), .12, .14), ((0, 1.9, -.04), .1, .12), ((0, 1.98, -.05), .04, .05)], "porc", 11)
    m.lathe((0, 1.77, .06), [(.085, 0), (.09, .06), (.06, .12), (.055, .3), (.085, .38), (.06, .385), (.04, .3)], "gun", 10, "z")
    m.ball((0, 1.77, .39), (.045, .045, .05), "ichor", 8, 5)
    for s in S:
        m.ball((s * .09, 1.84, .075), (.02, .02, .02), "redglow", 6, 4)
        spike(m, (s * .08, 1.92, -.06), (s * .2, 2.06, -.26), .032, "bone")
    m.points["muzzle"] = (0, 1.77, .45)
    m.bone("weapon")
    m.bone("off")
    return {"ao": .4}


def beast(m, legs_at, hip_y, knee, foot, r, plate="porc", flesh="sinew", claws=.2):
    """Four legs ending in claws. legs_at: {bone: (x, z)}."""
    for n, (x, z) in legs_at.items():
        f = 1 if n[0] == "f" else -1
        m.bone(n, "body", (x, hip_y, z))
        kz = z + f * knee[1]
        kx = x * 1.18
        limb(m, [(x * .8, hip_y + .05, z), (x * 1.12, (hip_y + knee[0]) / 2 + .04, (z + kz) / 2), (kx, knee[0], kz)], [r * 1.35, r * 1.2, r * .7], plate, flesh)
        m.bone(n + "2", n, (kx, knee[0], kz))
        m.ball((kx, knee[0], kz), r * .85, "gun", 8, 5)
        fz = z + f * foot
        limb(m, [(kx, knee[0], kz), (kx * 1.02, knee[0] * .5, (kz + fz) / 2 - .02), (kx, .08, fz)], [r * .65, r * .7, r * .42], plate, flesh)
        spike(m, (kx, knee[0] + .02, kz - .02), (kx * 1.1, knee[0] + r * 1.8, kz - f * r * 1.8), r * .42, "bone")
        for a in (-.6, 0, .6):
            spike(m, (kx, .07, fz), (kx + math.sin(a) * claws, 0, fz + math.cos(a) * claws), r * .4, "claw", (kx + math.sin(a) * claws * .5, .1, fz + math.cos(a) * claws * .55))


def spine(m, pts, r, plates="porc", spikes=.2):
    """Back plates along a line of points, each with a thorn."""
    for i, (y, z, w) in enumerate(pts):
        m.lathe((0, y - w * .62, z), [(0, w * .78), (w * .55, w * .62), (w * .95, w * .1), (w * .9, -.1 * w)], plates if i % 3 != 1 else "pteam", 10, rot=(-14, 0, 0), squash=(1, 1.05 * r))
        if spikes:
            spike(m, (0, y + .02, z - .02), (0, y + spikes, z - spikes * .9), .035, "bone", (0, y + spikes * .55, z - spikes * .3))


def cavalry(m):
    """Ravager Hound: no eyes, all jaw."""
    m.bone("body", "root", (0, .85, 0))
    m.tube([(0, .92, -.72), (0, .95, -.45), (0, .9, -.05), (0, .97, .35), (0, 1.0, .6)], [.12, .19, .17, .26, .17], "sinew", 11)
    for i in range(5):
        z = .42 - i * .13
        for s in S:
            m.tube([(s * .04, 1.16, z), (s * .27, 1.0, z + .02), (s * .22, .76, z + .06), (s * .05, .68, z + .08)], [.02, .028, .024, .012], "bone", 5)
    m.ball((0, .88, .2), (.13, .14, .22), "ichor", 9, 6)
    spine(m, [(1.2, .5, .24), (1.2, .27, .23), (1.12, .04, .2), (1.1, -.18, .2), (1.12, -.4, .21), (1.06, -.6, .17)], .8)
    m.bone("neck", "body", (0, 1.02, .55))
    m.tube([(0, 1.0, .5), (0, 1.14, .74), (0, 1.2, .92)], [.18, .14, .12], "sinew", 9)
    m.bone("head", "neck", (0, 1.2, .9))
    m.loft([((0, 1.16, .92), .13, .12), ((0, 1.22, .95), .155, .16), ((0, 1.31, .93), .12, .13), ((0, 1.36, .88), .05, .06)], "porc", 10)
    m.poly([(.86, 1.3), (1.1, 1.3), (1.42, 1.17), (1.46, 1.12), (1.0, 1.12), (.86, 1.16)], .2, "porc", "x", (0, 0, 0), .05)
    for s in S:
        m.poly([(.8, 1.22), (.92, 1.34), (.62, 1.56), (.7, 1.38)], .04, "pteam", "x", (s * .12, 0, 0), .012)
        for i in range(5):
            spike(m, (s * .08, 1.13, 1.08 + i * .08), (s * .085, 1.02, 1.1 + i * .08), .017, "bone", None, 5)
        m.ball((s * .1, 1.24, 1.14), (.014, .014, .045), "redglow", 6, 4)
    m.bone("jaw", "head", (0, 1.12, .92))
    m.poly([(.9, 1.1), (1.38, 1.06), (1.42, 1.02), (1.3, .97), (.94, 1.0)], .15, "gun", "x", (0, 0, 0), .03)
    for s in S:
        for i in range(4):
            spike(m, (s * .06, 1.05, 1.12 + i * .08), (s * .065, 1.14, 1.14 + i * .08), .014, "bone", None, 5)
    m.bone("tail", "body", (0, .95, -.7))
    m.tube([(0, .95, -.68), (0, 1.02, -.95), (0, 1.0, -1.2), (0, 1.12, -1.42)], [.09, .06, .045, .02], "sinew", 7)
    m.poly([(-1.36, 1.05), (-1.42, 1.2), (-1.7, 1.34), (-1.52, 1.12)], .025, "blade", "x", (0, 0, 0), .008)
    beast(m, {"fR": (-.24, .42), "fL": (.24, .42), "bR": (-.22, -.5), "bL": (.22, -.5)}, .9, (.5, -.1), .04, .1)
    return {"ao": .5}


def siege(m):
    """Gorger Engine: a furnace on legs that hurls what it swallows."""
    m.bone("body", "root", (0, 1.25, 0))
    m.loft([((0, .75, 0), .3, .5), ((0, 1.0, .02), .55, .85), ((0, 1.35, .02), .66, 1.0), ((0, 1.65, -.02), .55, .85), ((0, 1.8, -.05), .3, .5)], "black", 16, 2.3)
    for s in S:
        for i in range(4):
            z = .62 - i * .4
            m.lathe((s * .5, 1.36, z), [(0, .17), (.13, .13), (.24, 0), (.24, -.05)], "porc" if i != 1 else "pteam", 9, rot=(0, 0, -s * 72))
        m.tube([(s * .35, 1.7, .5), (s * .62, 1.75, 0), (s * .4, 1.72, -.6)], .05, "sinew", 6)
        m.lathe((s * .3, 1.6, -.75), [(.1, 0), (.12, .3), (.09, .5), (.13, .62), (.1, .62), (.06, .4)], "gun", 9, rot=(-24, 0, -s * 8))
    m.points["smoke"] = (0, 2.2, -1.0)
    m.lathe((0, 1.72, -.1), [(.44, 0), (.46, .1), (.36, .13), (.34, .02), (0, .0)], "gun", 14)
    m.lathe((0, 1.74, -.1), [(.34, .03), (0, .05)], "ichor", 12)
    m.bone("head", "body", (0, 1.3, .9))
    m.lathe((0, 1.3, .8), [(.5, 0), (.52, .15), (.42, .3), (.36, .3), (.34, .1), (0, .05)], "porc", 14, "z", squash=(1, .85))
    m.lathe((0, 1.3, .84), [(.33, .08), (0, .06)], "ichor", 12, "z", squash=(1, .85))
    for i in range(10):
        a = i * .628
        c, q = math.cos(a), math.sin(a) * .85
        spike(m, (c * .4, 1.3 + q * .4, 1.08), (c * .2, 1.3 + q * .2, 1.24), .05, "bone")
    m.bone("jaw", "head", (0, 1.0, .85))
    m.sheet([[(x * w, y, z - .15 * x * x) for x in (-1, -.5, 0, .5, 1)] for y, z, w in ((1.02, 1.1, .36), (.86, 1.2, .3), (.76, 1.12, .2))], "porc", .05)
    for x in (-.24, -.08, .08, .24):
        spike(m, (x, .96, 1.14), (x * .9, 1.16, 1.2), .035, "bone")
    m.bone("arm", "body", (0, 1.75, -.55))                # the throwing arm, folded back over the body
    m.lathe((0, 1.75, -.55), [(.16, -.3), (.16, .3), (0, .3)], "gun", 10, "x")
    m.tube([(0, 1.78, -.55), (0, 2.2, -.95), (0, 2.55, -1.2)], [.12, .1, .08], "sinew", 8)
    for i in range(4):
        t = i / 3
        m.box((0, 1.95 + .55 * t, -.72 - .42 * t), (.26 - .05 * t, .13, .2), "porc" if i % 2 else "pteam", .03, (-45, 0, 0))
    m.lathe((0, 2.62, -1.2), [(0, -.12), (.2, -.06), (.3, .12), (.26, .13), (.16, .0), (0, -.04)], "gun", 12)
    m.ball((0, 2.68, -1.2), (.2, .17, .2), "ichor", 9, 6)
    for i in range(6):
        a = i * 1.047
        spike(m, (.27 * math.cos(a), 2.7, -1.2 + .27 * math.sin(a)), (.24 * math.cos(a), 2.98, -1.2 + .24 * math.sin(a)), .04, "bone")
    m.points["muzzle"] = (0, 2.9, .6)
    beast(m, {"fR": (-.58, .55), "fL": (.58, .55), "bR": (-.55, -.6), "bL": (.55, -.6)}, 1.15, (.95, .3), .42, .16, claws=.32)
    return {"ao": .8}


def flyer(m):
    """Porcelain Drake: a long neck, ragged wings of sinew on black struts."""
    m.bone("body", "root", (0, 1.3, 0))
    m.tube([(0, 1.3, -.7), (0, 1.32, -.3), (0, 1.3, .1), (0, 1.38, .5)], [.12, .22, .26, .16], "sinew", 11)
    m.ball((0, 1.2, .1), (.14, .13, .26), "ichor", 9, 6)
    spine(m, [(1.6, .36, .23), (1.58, .12, .25), (1.55, -.12, .24), (1.52, -.36, .21), (1.45, -.58, .17)], .9, spikes=.24)
    m.bone("neck", "body", (0, 1.4, .45))
    m.tube([(0, 1.38, .42), (0, 1.62, .75), (0, 1.92, .92), (0, 2.08, 1.08)], [.15, .11, .09, .09], "sinew", 9)
    for i in range(5):
        t = i / 4
        m.lathe((0, 1.45 + .56 * t, .5 + .5 * t), [(0, .13), (.08, .1), (.13, 0), (.12, -.04)], "porc", 9, rot=(-50 + 20 * t, 0, 0))
    m.bone("head", "neck", (0, 2.08, 1.05))
    m.poly([(.96, 2.24), (1.2, 2.22), (1.62, 2.06), (1.66, 1.99), (1.1, 2.0), (.96, 2.06)], .17, "porc", "x", (0, 0, 0), .045)
    for s in S:
        spike(m, (s * .06, 2.2, 1.02), (s * .2, 2.42, .6), .045, "bone", (s * .15, 2.3, .82))
        m.ball((s * .09, 2.14, 1.22), (.014, .02, .035), "redglow", 6, 4)
        for i in range(4):
            spike(m, (s * .05, 2.01, 1.3 + i * .09), (s * .05, 1.92, 1.32 + i * .09), .016, "bone", None, 5)
    m.points["muzzle"] = (0, 2.0, 1.7)
    m.bone("jaw", "head", (0, 2.0, 1.08))
    m.poly([(1.06, 1.98), (1.56, 1.96), (1.6, 1.92), (1.4, 1.88), (1.08, 1.9)], .12, "gun", "x", (0, 0, 0), .025)
    m.bone("tail", "body", (0, 1.3, -.65))
    m.tube([(0, 1.3, -.62), (0, 1.26, -1.0), (0, 1.22, -1.4), (0, 1.3, -1.8)], [.12, .08, .055, .02], "sinew", 7)
    for i in range(4):
        spike(m, (0, 1.32 - .02 * i, -.8 - .24 * i), (0, 1.54 - .03 * i, -.98 - .24 * i), .03, "bone")
    m.poly([(-1.75, 1.22), (-1.85, 1.42), (-2.2, 1.34), (-1.88, 1.2)], .025, "blade", "x", (0, 0, 0), .008)
    for s, n in zip(S, "RL"):
        X = lambda t: s * (.16 + t)
        m.bone("wing" + n, "body", (s * .16, 1.48, .22))
        elbow = (X(.95), 1.72, .42)
        m.tube([(X(0), 1.48, .22), (X(.5), 1.66, .34), elbow], [.085, .06, .055], "black", 7)
        m.lathe((X(.12), 1.52, .24), [(0, .15), (.1, .12), (.17, 0), (.16, -.05)], "pteam", 9, rot=(0, 0, -s * 30))
        m.sheet([[(X(0), 1.46, .2), (X(.5), 1.64, .33), elbow], [(X(.02), 1.38, -.2), (X(.5), 1.52, -.15), (X(1.0), 1.62, -.12)], [(X(.05), 1.34, -.52), (X(.42), 1.44, -.62), (X(1.05), 1.55, -.75)]], "sinew", .02)
        m.bone("wing" + n + "2", "wing" + n, elbow)
        tips = [(X(2.45), 1.55, .0), (X(2.15), 1.5, -.6), (X(1.6), 1.5, -.95), (X(1.05), 1.55, -.78)]
        spike(m, elbow, (elbow[0] + s * .05, 1.95, .7), .045, "bone")
        for t in tips[:3]:
            m.tube([elbow, tuple(a * .5 + b * .5 + (.06 if k == 1 else 0) for k, (a, b) in enumerate(zip(elbow, t))), t], [.045, .03, .008], "black", 5)
        for a, b in zip(tips, tips[1:]):
            q = tuple(.3 * e + .35 * (u + v) for e, u, v in zip(elbow, a, b))
            m.sheet([[elbow, elbow], [tuple(.5 * (e + u) for e, u in zip(elbow, a)), tuple(.5 * (e + u) for e, u in zip(elbow, b))], [a, b]], "sinew", .016)
    for n, x, z in (("fR", -.18, .3), ("fL", .18, .3), ("bR", -.16, -.4), ("bL", .16, -.4)):
        m.bone(n, "body", (x, 1.2, z))
        limb(m, [(x, 1.22, z), (x * 1.3, 1.0, z - .02), (x * 1.3, .82, z + .04)], [.1, .09, .05], "porc")
        m.bone(n + "2", n, (x * 1.3, .82, z + .04))
        limb(m, [(x * 1.3, .82, z + .04), (x * 1.3, .55, z)], [.05, .035])
        for a in (-.6, 0, .6):
            spike(m, (x * 1.3, .55, z), (x * 1.3 + math.sin(a) * .15, .4, z + math.cos(a) * .15), .028, "claw", (x * 1.3 + math.sin(a) * .1, .55, z + math.cos(a) * .1))
    return {"ao": .5}


def champion(m):
    """Praetor's Chosen: a head taller, a crown of horns, a cleaver as long as a man."""
    biped(m)
    legs(m, "porc", 1.2)
    ribcage(m, "porc", 1.2, "redglow")
    m.bone("torso")
    m.lathe((0, 1.55, -.02), [(.2, -.05), (.25, .06), (.32, .18), (.29, .19), (.2, .08)], "porc", 14, arc=250, start=145, squash=(1, .8), thick=.02)
    for n, s in zip("RL", S):
        arm(m, n, "porc", 1.25)
        shoulder(m, n, "porc", 1.35)
        m.bone("arm" + n)
        spike(m, (s * .42, 1.58, -.05), (s * .66, 1.72, -.2), .05, "bone")
    mask(m)
    m.bone("head")
    for a in (-60, -30, 0, 30, 60):
        r = math.radians(a)
        spike(m, (.08 * math.sin(r), 1.93, -.04), (.3 * math.sin(r), 1.95 + .36 * math.cos(r), -.18), .032, "bone", (.17 * math.sin(r), 1.95 + .16 * math.cos(r), -.06))
    m.bone("cape", "torso", (0, 1.52, -.14))
    for i, x in enumerate((-.22, -.08, .08, .22)):
        m.sheet([[(x + q * w, y, z) for q in (-1, 1)] for y, z, w in ((1.5, -.17, .07), (1.1, -.3, .085), (.7, -.36, .08), (.3 + .1 * (i % 2), -.42, .03))], "team" if i % 2 else "dsinew", .016)
    m.bone("weapon")
    x, y, z = -.4, .95, .05
    m.tube([(x, y - .45, z), (x, y + .5, z)], .032, "black", 7)
    m.poly([(z - .06, y + .3), (z - .1, y + 1.45), (z + .1, y + 1.6), (z + .36, y + 1.42), (z + .24, y + 1.25), (z + .36, y + 1.02), (z + .2, y + .85), (z + .28, y + .6), (z + .06, y + .3)], .036, "blade", "x", (x, 0, 0), .012)
    m.poly([(z - .08, y + .34), (z - .13, y + 1.4), (z - .02, y + 1.42), (z + .03, y + .34)], .056, "porc", "x", (x, 0, 0), .012)
    m.ball((x, y + .95, z - .02), (.045, .1, .04), "redglow", 7, 5)
    m.bone("off")
    for a in (-.06, 0, .06):
        spike(m, (.4, .95, .05 + a), (.42, .6, .1 + a * 1.8), .03, "blade", (.44, .78, .06 + a * 1.6))
    return {"ao": .45}


UNITS = {"worker": worker, "infantry": infantry, "spear": spear, "archer": archer, "cavalry": cavalry, "siege": siege, "flyer": flyer, "champion": champion}
if __name__ == "__main__":
    run({"phyrexia_" + k: f for k, f in UNITS.items()})
