"""Dominaria's troops: knights, pikes and longbows. python3 troops_dominaria.py [name ...]"""
import math

from kit import run

S = (-1, 1)          # the two sides: right hand is -x


def biped(m, k=1.0, wide=1.0):
    """Bones of anything on two legs."""
    m.bone("pelvis", "root", (0, .98 * k, 0))
    m.bone("torso", "pelvis", (0, 1.06 * k, 0))
    m.bone("head", "torso", (0, 1.62 * k, .01))
    for s, n in zip(S, "RL"):
        m.bone("arm" + n, "torso", (s * .3 * wide, 1.5 * k, 0))
        m.bone("fore" + n, "arm" + n, (s * .37 * wide, 1.2 * k, -.01))
        m.bone("thigh" + n, "pelvis", (s * .14 * wide, .98 * k, 0))
        m.bone("shin" + n, "thigh" + n, (s * .15 * wide, .53 * k, .02))
    m.bone("weapon", "foreR", (-.4 * wide, .95 * k, .05))
    m.bone("off", "foreL", (.4 * wide, .95 * k, .05))


def legs(m, thigh, shin, boot, knee=None, r=1.0):
    for s, n in zip(S, "RL"):
        m.bone("thigh" + n)
        m.tube([(s * .13, 1.0, 0), (s * .145, .78, .015), (s * .15, .52, .02)], [.13 * r, .125 * r, .09 * r], thigh, 8)
        m.bone("shin" + n)
        m.tube([(s * .15, .55, .02), (s * .152, .38, -.005), (s * .155, .16, 0), (s * .155, .08, 0)], [.092 * r, .1 * r, .072 * r, .075 * r], shin, 8)
        m.loft([((s * .16, 0, .05), .085, .17), ((s * .16, .07, .045), .085, .165), ((s * .158, .13, .01), .075, .1), ((s * .155, .2, 0), .085, .09)], boot, 8, 2.6)
        if knee:
            m.ball((s * .15, .54, .06), (.085, .095, .07), knee, 8, 5)


def arm(m, n, sleeve, fore, hand="leather", r=1.0, x=1.0):
    s = -1 if n == "R" else 1
    m.bone("arm" + n)
    m.ball((s * .29 * x, 1.49, 0), (.105 * r, .11 * r, .105 * r), sleeve, 9, 6)
    m.tube([(s * .29 * x, 1.52, 0), (s * .33 * x, 1.42, 0), (s * .37 * x, 1.19, -.01)], [.095 * r, .1 * r, .075 * r], sleeve, 8)
    m.bone("fore" + n)
    m.tube([(s * .37 * x, 1.23, -.01), (s * .385 * x, 1.1, .015), (s * .4 * x, .98, .04)], [.075 * r, .082 * r, .058 * r], fore, 8)
    m.ball((s * .4 * x, .94, .05), (.062, .075, .072), hand, 8, 5)


def pauldron(m, n, mat, trim=None, k=1.0):
    s = -1 if n == "R" else 1
    m.bone("arm" + n)
    m.lathe((s * .33, 1.5, 0), [(.0, .13 * k), (.09 * k, .115 * k), (.15 * k, .05 * k), (.17 * k, -.04 * k), (.165 * k, -.08 * k)], mat, 12, rot=(0, 0, -s * 24))
    if trim:
        m.lathe((s * .33, 1.5, 0), [(.168 * k, -.035 * k), (.182 * k, -.05 * k), (.182 * k, -.085 * k), (.165 * k, -.09 * k)], trim, 12, rot=(0, 0, -s * 24))


def torso(m, mat, w=1.0, belly=1.0):
    m.bone("torso")
    m.loft([((0, 1.0, 0), .19 * w * belly, .14 * belly), ((0, 1.12, .005), .19 * w * belly, .145 * belly), ((0, 1.32, .02), .25 * w, .175), ((0, 1.46, .01), .265 * w, .165), ((0, 1.57, 0), .17 * w, .12), ((0, 1.63, 0), .08, .08)], mat, 14, 2.4)


def skirt(m, mat, bottom=.62, flare=1.3, trim=None):
    """Tabard or tunic below the belt, split at the sides so the legs can move."""
    for z in S:
        m.bone("pelvis")
        w0, w1 = .2, .2 * flare
        rows = []
        for y, w, d in ((1.08, w0, .15), (.9, (w0 + w1) / 2, .19), (bottom, w1, .23)):
            rows.append([(x * w, y - .015 * abs(x), z * (d - .07 * x * x)) for x in (-1, -.5, 0, .5, 1)])
        m.sheet(rows, mat, .025)
        if trim:
            m.sheet([[(x * w1 * 1.01, y, z * (.236 - .07 * x * x)) for x in (-1, -.5, 0, .5, 1)] for y in (bottom + .045, bottom - .005)], trim, .035)


def belt(m, mat="dleather", buckle="gold"):
    m.bone("torso")
    m.lathe((0, 1.06, 0), [(.2, -.04), (.218, -.03), (.218, .03), (.2, .04)], mat, 14, squash=(1, .76))
    if buckle:
        m.box((0, 1.06, .172), (.08, .075, .03), buckle, .012)


def face(m, hair="hair", beard=False):
    m.bone("head")
    m.tube([(0, 1.56, 0), (0, 1.68, .01)], [.07, .065], "skin", 8)
    m.loft([((0, 1.655, .035), .05, .06), ((0, 1.7, .025), .085, .1), ((0, 1.79, .012), .105, .122), ((0, 1.87, .005), .1, .115), ((0, 1.93, 0), .05, .06)], "skin", 10)
    m.box((0, 1.765, .14), (.025, .06, .04), "skin", .008)
    if hair:
        m.loft([((0, 1.72, -.04), .1, .095), ((0, 1.82, -.025), .122, .125), ((0, 1.9, -.01), .115, .125), ((0, 1.965, -.01), .055, .06)], hair, 10)
    if beard:
        m.loft([((0, 1.62, .06), .03, .03), ((0, 1.67, .06), .07, .07), ((0, 1.735, .06), .085, .085)], hair, 8)


def kettle_hat(m, mat="steel", band="team"):
    m.bone("head")
    m.lathe((0, 1.85, 0), [(.205, -.025), (.21, -.01), (.13, .035), (.125, .09), (.09, .145), (.0, .17)], mat, 14)
    m.lathe((0, 1.85, 0), [(.131, .03), (.139, .035), (.137, .07), (.128, .075)], band, 14)


def great_helm(m, mat="steel", trim="gold", plume="team", crest=True):
    m.bone("head")
    m.loft([((0, 1.62, .02), .13, .145), ((0, 1.7, .02), .128, .15), ((0, 1.8, .01), .13, .15), ((0, 1.89, 0), .12, .135), ((0, 1.96, -.01), .06, .07), ((0, 1.975, -.01), .01, .01)], mat, 12)
    m.box((0, 1.79, .14), (.2, .022, .05), "void", 0)
    m.box((0, 1.76, .155), (.022, .23, .03), trim, .006)
    m.box((0, 1.83, .14), (.23, .022, .05), trim, .006)
    if crest:
        m.poly([(-.14, 1.86), (-.2, 1.94), (-.18, 2.07), (-.06, 2.13), (.06, 2.09), (.1, 1.98), (.05, 1.95)], .04, plume, "x")


def cape(m, mat, bottom=.5, w=.3):
    m.bone("cape", "torso", (0, 1.52, -.14))
    m.sheet([[(x * a, y - .02 * abs(x), -d - .03 * math.cos(x * 6)) for x in (-1, -.6, -.2, .2, .6, 1)] for y, a, d in ((1.56, .2, .1), (1.36, w * .85, .2), (1.05, w, .24), (.78, w * 1.08, .27), (bottom, w * 1.12, .3))], mat, .02)


def sword(m, bone="weapon", at=(-.4, .95, .05), length=.85, blade="steel", hilt="gold", w=1.0):
    m.bone(bone)
    x, y, z = at
    m.tube([(x, y - .13, z), (x, y + .09, z)], .021, "dleather", 6)
    m.ball((x, y - .15, z), .034, hilt, 8, 5)
    m.box((x, y + .1, z), (.045, .035, .21 * w), hilt, .012)
    m.poly([(z - .037 * w, y + .11), (z - .032 * w, y + length * .85), (z, y + length + .06), (z + .032 * w, y + length * .85), (z + .037 * w, y + .11)], .016, blade, "x", (x, 0, 0), .007)
    m.box((x, y + .1 + length * .3, z), (.022, length * .6, .014), "dsteel", 0)


def heater(m, at=(.47, 1.03, .05), size=1.0, field="team", rim="gold", device="gold", out=1):
    """Shield on the left arm, facing outward (+x) at rest."""
    m.bone("off")
    x, y, z = at
    prof = [(-.27, .34), (0, .37), (.27, .34), (.27, .02), (.2, -.2), (0, -.42), (-.2, -.2), (-.27, .02)]
    for i, (k, t, mat) in enumerate(((1.0, .05, rim), (.88, .068, field))):
        m.poly([(a * k * size, b * k * size + (0 if not i else -.0)) for a, b in prof], t, mat, "x", (x, y, z), .012)
    if device:                                          # a rising sun over a tower: Benalia's own sort of badge
        m.lathe((x + .036, y + .06 * size, z), [(0, .02), (.075 * size, .012), (.08 * size, -.01)], device, 10, "x")
        for a in range(0, 360, 45):
            r = math.radians(a)
            m.box((x + .036, y + (.06 + .125 * math.sin(r)) * size, z + .125 * math.cos(r) * size), (.02, .022, .06 * size), device, .004, (-a, 0, 0))


def quiver(m):
    m.bone("torso")
    m.tube([(.1, 1.12, -.17), (-.12, 1.58, -.2)], [.055, .065], "leather", 8)
    for i in range(5):
        a = i * 1.3
        x, z = -.125 + .03 * math.cos(a), -.205 + .03 * math.sin(a)
        m.tube([(x, 1.55, z), (x - .035, 1.7, z - .006)], .008, "shaft", 4)
        m.box((x - .04, 1.72, z - .008), (.036, .08, .008), "white", 0, (0, a * 50, 14))


# --- the troops ---

def worker(m):
    biped(m)
    legs(m, "dcloth", "dcloth", "leather")
    torso(m, "cloth", .95, 1.05)
    skirt(m, "cloth", .7, 1.15)
    m.bone("torso")
    m.sheet([[(x * .16, y, .185 + z - .05 * x * x) for x in (-1, 0, 1)] for y, z in ((1.42, .012), (1.25, .005), (1.08, -.015))], "team", .02)          # apron bib and hood
    belt(m, "dleather", "iron")
    m.loft([((0, 1.5, -.02), .23, .19), ((0, 1.58, -.02), .19, .165), ((0, 1.66, -.03), .12, .12)], "team", 12)
    m.box((.2, .98, .06), (.09, .13, .12), "leather", .02)
    for n in "RL":
        arm(m, n, "cloth", "skin", "skin")
    face(m, "hair", True)
    m.bone("head")
    m.lathe((0, 1.87, 0), [(.225, -.03), (.23, -.015), (.135, .02), (.125, .1), (.07, .135), (0, .14)], "hay", 12)
    m.bone("weapon")
    m.tube([(-.4, .62, .05), (-.4, 1.52, .05)], .022, "shaft", 7)
    m.tube([(-.4, 1.4, -.27), (-.4, 1.47, -.13), (-.4, 1.485, .05), (-.4, 1.47, .22), (-.4, 1.4, .36)], [.008, .028, .036, .028, .006], "iron", 6)
    m.box((-.4, 1.485, .05), (.075, .085, .09), "iron", .012)
    m.bone("carry", "torso", (0, 1.4, -.18))             # shown while carrying something home
    m.loft([((0, 1.05, -.27), .15, .1), ((0, 1.15, -.3), .19, .14), ((0, 1.38, -.29), .185, .14), ((0, 1.5, -.27), .13, .1)], "sack", 10)
    m.lathe((0, 1.5, -.27), [(.1, -.02), (.075, .02), (.11, .06)], "sack", 10)


def infantry(m):
    biped(m)
    legs(m, "dsteel", "steel", "dsteel", "steel")
    torso(m, "steel", 1.05)
    m.bone("torso")
    m.sheet([[(x * w, y, z - .055 * x * x) for x in (-1, -.5, 0, .5, 1)] for y, w, z in ((1.5, .12, .165), (1.34, .15, .205), (1.08, .15, .175))], "team", .018)
    m.lathe((0, 1.33, .2), [(0, .018), (.05, .01), (.055, -.01)], "gold", 10, "z")
    skirt(m, "team", .62, 1.25, "gold")
    belt(m)
    for n in "RL":
        arm(m, n, "dsteel", "steel", "dsteel")
        pauldron(m, n, "steel", "gold")
    great_helm(m)
    sword(m, length=1.0, w=1.5)
    heater(m)


def spear(m):
    biped(m)
    legs(m, "dcloth", "leather", "leather", "dsteel")
    torso(m, "dsteel", 1.0)
    m.bone("torso")
    m.loft([((0, 1.1, .0), .2, .155), ((0, 1.3, .02), .262, .19), ((0, 1.44, .01), .272, .178), ((0, 1.52, 0), .2, .14)], "leather", 14, 2.4)
    for i in range(6):
        for y in (1.18, 1.3, 1.42):
            a = math.radians(35 + i * 22)
            m.ball((.25 * math.cos(a), y, .02 + .185 * math.sin(a)), .014, "steel", 5, 3)
    skirt(m, "team", .68, 1.3)
    belt(m)
    for n in "RL":
        arm(m, n, "white", "leather", "leather")
        pauldron(m, n, "dsteel", None, .85)
    face(m, "blond")
    m.bone("head")
    m.loft([((0, 1.58, .0), .13, .13), ((0, 1.68, -.01), .125, .125), ((0, 1.78, -.03), .13, .12)], "dsteel", 12)
    kettle_hat(m)
    m.bone("weapon")
    m.tube([(-.4, .1, .05), (-.4, 2.65, .05)], .021, "shaft", 7)
    m.poly([(-.045, 2.62), (-.06, 2.75), (0, 3.08), (.06, 2.75), (.045, 2.62)], .022, "steel", "x", (-.4, 0, .05), .008)
    m.lathe((-.4, 2.6, .05), [(.03, -.12), (.034, .04), (.02, .06)], "dsteel", 8)
    m.sheet([[(-.4, 2.52 - y, .05 - z) for y in (0, .1, .2)] for z in (.02, .18, .36)], "team", .012)
    m.bone("off")
    m.lathe((.47, 1.03, .05), [(0, .055), (.07, .05), (.075, .025), (.23, .01), (.25, -.012), (.245, -.03), (0, -.03)], "wood", 16, "x")
    m.lathe((.47, 1.03, .05), [(0, .07), (.055, .058), (.08, .02)], "steel", 10, "x")
    m.lathe((.47, 1.03, .05), [(.225, .015), (.255, .008), (.255, -.03), (.225, -.034)], "dsteel", 16, "x")


def archer(m):
    biped(m)
    legs(m, "dcloth", "dcloth", "leather")
    torso(m, "cloth", .92)
    m.bone("torso")
    m.loft([((0, 1.1, .0), .185, .145), ((0, 1.3, .02), .24, .178), ((0, 1.46, .01), .25, .165)], "leather", 14, 2.4)
    skirt(m, "team", .68, 1.22)
    belt(m)
    quiver(m)
    m.bone("torso")
    m.tube([(-.2, 1.52, .06), (0, 1.32, .2), (.19, 1.12, .1)], .02, "dleather", 5)
    for n in "RL":
        arm(m, n, "team", "leather", "leather", .92)
    face(m, "hair")
    m.bone("torso")
    m.loft([((0, 1.46, 0), .25, .18), ((0, 1.56, -.01), .2, .16), ((0, 1.64, -.02), .13, .13)], "team", 12)
    m.bone("head")
    m.lathe((0, 1.78, -.03), [(.12, -.14), (.142, -.02), (.135, .1), (.08, .175), (0, .2)], "team", 12, arc=250, start=145, thick=.02)
    m.tube([(0, 1.93, -.08), (0, 1.9, -.2), (0, 1.8, -.26)], [.08, .05, .01], "team", 8)
    m.bone("off")
    x, y, z = .4, .95, .05
    pts = [(x, y - .82, z - .24), (x, y - .7, z - .12), (x, y - .4, z + .0), (x, y - .1, z + .035), (x, y + .1, z + .035), (x, y + .4, z + 0), (x, y + .7, z - .12), (x, y + .82, z - .24)]
    m.tube(pts, [.01, .017, .023, .026, .026, .023, .017, .01], "wood", 7)
    m.tube([(x, y - .1, z + .035), (x, y + .1, z + .035)], .032, "leather", 7)
    m.tube([pts[0], (x, y, z - .235), pts[-1]], .006, "white", 4)


def horse(m, coat, mane, barding=None, k=1.0):
    """Horse with bones: body, neck, head, tail, four legs in two parts each."""
    m.bone("body", "root", (0, 1.15, 0))
    body = [((0, 1.18, -.66), .1, .12), ((0, 1.2, -.58), .22, .24), ((0, 1.17, -.38), .265, .29), ((0, 1.13, -.05), .25, .28), ((0, 1.15, .28), .25, .3), ((0, 1.2, .48), .2, .25), ((0, 1.24, .6), .1, .14)]
    rows = [[(c[0] + rx * math.cos(a), c[1] + rz * math.sin(a), c[2]) for a in (math.tau * i / 14 for i in range(15))] for c, rx, rz in body]
    m.sheet(rows, coat, .03)
    m.ball((0, 1.2, -.6), (.16, .19, .12), coat, 10, 6)
    m.ball((0, 1.22, .52), (.17, .22, .14), coat, 10, 6)
    m.bone("neck", "body", (0, 1.3, .45))
    m.tube([(0, 1.22, .42), (0, 1.45, .6), (0, 1.66, .72), (0, 1.8, .77)], [.23, .185, .135, .11], coat, 10, .72)
    for i in range(6):
        t = i / 5
        y, z = 1.42 + .44 * t, .44 + .24 * t
        m.box((0, y + .02, z), (.05, .16, .15), mane, .02, (-50, 0, (-1) ** i * 8))
    m.bone("head", "neck", (0, 1.8, .76))
    m.tube([(0, 1.86, .7), (0, 1.82, .84), (0, 1.7, 1.02), (0, 1.62, 1.13)], [.1, .125, .085, .068], coat, 9, .78)
    m.ball((0, 1.615, 1.13), (.058, .06, .05), "hoof", 8, 5)
    for s in S:
        m.lathe((s * .055, 1.93, .72), [(.035, 0), (.03, .05), (0, .12)], coat, 6, rot=(-10, 0, -s * 14))
        m.ball((s * .082, 1.82, .88), .017, "void", 6, 4)
    m.tube([(0, 1.93, .75), (0, 1.88, .87), (0, 1.8, .93)], [.05, .045, .01], mane, 6)
    m.bone("tail", "body", (0, 1.3, -.68))
    m.tube([(0, 1.32, -.66), (0, 1.3, -.78), (0, 1.05, -.88), (0, .72, -.86), (0, .55, -.82)], [.045, .07, .095, .075, .01], mane, 8)
    for f, z, n in ((1, .4, "f"), (-1, -.46, "b")):
        for s, q in zip(S, "RL"):
            x = s * .16
            m.bone(n + q, "body", (x, 1.05, z))
            kz = z + (.02 if f > 0 else .06)
            m.tube([(x, 1.16, z), (x, .9, z + (0 if f > 0 else .02)), (x, .62, kz if f > 0 else z - .06)], [.14 if f > 0 else .17, .105, .062], coat, 9)
            m.bone(n + q + "2", n + q, (x, .62, kz if f > 0 else z - .06))
            z2 = kz if f > 0 else z - .06
            m.tube([(x, .65, z2), (x, .4, z2 + (.0 if f > 0 else .03)), (x, .16, z2 + .02), (x, .1, z2 + .05)], [.064, .043, .045, .06], coat, 8)
            m.lathe((x, 0, z2 + .055), [(0, 0), (.078, 0), (.06, .11), (0, .11)], "hoof", 9)
    if barding:
        m.bone("body")
        for s in S:                                       # caparison, open at the front and back
            rows = []
            for y, o in ((1.44, .15), (1.3, .285), (1.1, .315), (.85, .33), (.68, .35)):
                rows.append([(s * o * (1 - .28 * abs(t) ** 3), y - (.05 if y < .8 and i % 2 else 0), t * .62 - .03) for i, t in enumerate((-1, -.66, -.33, 0, .33, .66, 1))])
            m.sheet(rows, barding, .025)
            m.sheet([[(s * o * (1 - .28 * abs(t) ** 3), y - (.05 if i % 2 else 0), t * .62 - .03) for i, t in enumerate((-1, -.66, -.33, 0, .33, .66, 1))] for y, o in ((.76, .345), (.68, .357))], "gold", .03)


def saddle(m, blanket="team"):
    m.bone("body")
    m.loft([((0, 1.36, -.1), .24, .3), ((0, 1.44, -.1), .2, .27), ((0, 1.48, -.1), .1, .2)], blanket, 12, 2.6)
    m.loft([((0, 1.42, -.1), .19, .22), ((0, 1.49, -.1), .15, .19)], "leather", 12)
    m.box((0, 1.56, -.29), (.26, .18, .05), "leather", .02, (14, 0, 0))
    m.box((0, 1.53, .1), (.14, .12, .05), "leather", .02, (-14, 0, 0))


def rider(m, y0, plate="steel", leg="steel", cloth="team"):
    """The rider's bones and body, seated; the legs move with the mount."""
    d = y0 - .98
    m.bone("body")
    for s in S:
        m.tube([(s * .1, y0 + .02, -.08), (s * .27, y0 - .04, .08), (s * .33, y0 - .17, .16)], [.13, .12, .09], leg, 8)
        m.tube([(s * .33, y0 - .14, .16), (s * .345, y0 - .38, .1), (s * .34, y0 - .55, .08)], [.09, .092, .068], leg, 8)
        m.loft([((s * .345, y0 - .67, .13), .06, .15), ((s * .345, y0 - .58, .1), .062, .12), ((s * .34, y0 - .5, .08), .07, .08)], "dsteel", 8, 2.6)
        m.ball((s * .335, y0 - .14, .2), (.08, .09, .07), plate, 8, 5)
    m.bone("rider", "body", (0, y0 + .08, -.08))
    m.bone("rhead", "rider", (0, y0 + .64, -.07))
    for s, n in zip(S, "RL"):
        m.bone("arm" + n, "rider", (s * .3, 1.5 + d, -.08))
        m.bone("fore" + n, "arm" + n, (s * .37, 1.2 + d, -.09))
    m.bone("weapon", "foreR", (-.4, .95 + d, -.03))
    m.bone("off", "foreL", (.4, .95 + d, -.03))
    # the foot soldier's parts, moved up onto the saddle
    keep = m.bone
    swap = {"torso": "rider", "pelvis": "rider", "head": "rhead"}
    m.bone = lambda name, parent=None, at=(0, 0, 0): keep(swap.get(name, name), swap.get(parent, parent), (at[0], at[1] + d, at[2] - .08))
    return m.at((0, d, -.08)), lambda: m.__dict__.pop("bone")


def cavalry(m):
    horse(m, "horse", "mane", "team")
    saddle(m)
    place, done = rider(m, 1.46)
    with place:
        torso(m, "steel", 1.05)
        m.bone("torso")
        m.sheet([[(x * w, y, z - .055 * x * x) for x in (-1, -.5, 0, .5, 1)] for y, w, z in ((1.5, .12, .165), (1.34, .15, .205), (1.08, .15, .175))], "team", .018)
        m.lathe((0, 1.33, .2), [(0, .018), (.05, .01), (.055, -.01)], "gold", 10, "z")
        belt(m)
        for n in "RL":
            arm(m, n, "dsteel", "steel", "dsteel")
            pauldron(m, n, "steel", "gold", 1.05)
        great_helm(m)
        cape(m, "team", .85)
        heater(m, size=.85)
        m.bone("weapon")
        m.tube([(-.4, .35, .05), (-.4, .85, .05), (-.4, 2.4, .05)], [.035, .042, .018], "white", 8)
        m.lathe((-.4, 1.06, .05), [(.03, .1), (.06, .05), (.11, -.02), (.1, -.025), (.03, .02)], "steel", 10)
        m.poly([(-.035, 2.36), (-.045, 2.44), (0, 2.68), (.045, 2.44), (.035, 2.36)], .02, "steel", "x", (-.4, 0, .05), .007)
        m.sheet([[(-.4, 2.3 - y, .05 - z) for y in (0, .1, .2)] for z in (.02, .2, .42)], "team", .012)
    done()
    m.bone("head")                                        # chamfron
    m.sheet([[(x * w, y, z - .5 * abs(x) * w) for x in (-1, 0, 1)] for y, z, w in ((1.95, .84, .06), (1.86, .95, .075), (1.74, 1.08, .055), (1.68, 1.15, .045))], "steel", .02)
    m.lathe((0, 1.9, .93), [(.025, 0), (0, .16)], "gold", 6, rot=(35, 0, 0))


def wing(m, s, n, parent, root, span=1.0, mat="feather", tip="team"):
    """Feathered wing in two parts, spread out to the side."""
    x0, y0, z0 = root
    m.bone("wing" + n, parent, root)
    X = lambda t: x0 + s * t * span
    m.tube([(X(0), y0, z0), (X(.35), y0 + .13, z0 + .06), (X(.75), y0 + .15, z0 + .05)], [.075, .06, .045], mat, 7)
    for i in range(6):
        t = .06 + i * .125
        L = .62 + .1 * i
        m.box((X(t), y0 + .09, z0 - L * .5 * span), (.17 * span, .018, L * span), mat, .006, (4 + i, -s * (4 + i * 2), s * 8), (1, 1))
        m.box((X(t + .03), y0 + .125, z0 - L * .27 * span), (.15 * span, .02, L * .52 * span), mat, .006, (6, -s * (4 + i * 2), s * 8))
    m.bone("wing" + n + "2", "wing" + n, (X(.75), y0 + .15, z0 + .05))
    m.tube([(X(.75), y0 + .15, z0 + .05), (X(1.15), y0 + .13, z0 - .02), (X(1.45), y0 + .08, z0 - .12)], [.045, .035, .015], mat, 6)
    for i in range(7):
        t = .8 + i * .105
        L = 1.1 - .035 * i
        a = 10 + i * 9.5
        r = math.radians(a)
        cx, cz = X(t) + s * math.sin(r) * L * .48 * span, z0 - math.cos(r) * L * .48 * span
        m.box((cx, y0 + .1 - i * .006, cz), (.14 * span, .016, L * span), tip if i > 4 else mat, .006, (3, -s * a, 0))
        if i < 6:
            m.box((X(t) + s * math.sin(r) * .28 * span, y0 + .135 - i * .006, z0 - math.cos(r) * .28 * span), (.13 * span, .018, .55 * span), mat, .006, (5, -s * a, 0))


def flyer(m):
    horse(m, "whorse", "wmane")
    saddle(m)
    m.bone("neck")
    m.tube([(-.13, 1.42, .55), (0, 1.33, .72), (.13, 1.42, .55)], .03, "gold", 6)
    for s, n in zip(S, "RL"):
        wing(m, s, n, "body", (s * .2, 1.36, .22), 1.35)
    place, done = rider(m, 1.46, "gold", "leather")
    with place:
        torso(m, "steel", .92)
        belt(m)
        skirt(m, "team", .8, 1.2)
        for n in "RL":
            arm(m, n, "team", "leather", "leather", .92)
            pauldron(m, n, "steel", "gold", .85)
        face(m, "blond")
        m.bone("head")
        m.lathe((0, 1.84, -.005), [(.128, -.05), (.135, 0), (.115, .08), (.06, .14), (0, .15)], "steel", 12)
        for s in S:
            m.poly([(-.02, 1.85), (-.18, 2.05), (-.14, 1.95), (-.17, 1.93), (-.1, 1.87)], .02, "gold", "x", (s * .135, 0, 0), .006)
        m.bone("weapon")
        m.tube([(-.4, .2, .05), (-.4, 1.75, .05)], .02, "shaft", 7)
        m.poly([(-.04, 1.72), (-.055, 1.82), (0, 2.1), (.055, 1.82), (.04, 1.72)], .02, "steel", "x", (-.4, 0, .05), .007)
    done()


def caster(m):
    biped(m)
    legs(m, "dcloth", "dcloth", "leather")
    torso(m, "team", .9)
    m.bone("pelvis")                                      # robe with an open front
    m.lathe((0, 0, 0), [(.33, .1), (.29, .4), (.22, .8), (.19, 1.08)], "team", 14, arc=310, start=115, squash=(1, .95), thick=.025)
    m.lathe((0, 0, 0), [(.342, .1), (.335, .17)], "gold", 14, arc=310, start=115, squash=(1, .95), thick=.03)
    m.sheet([[(x * w, y, .16 + z) for x in (-1, 0, 1)] for y, w, z in ((1.08, .1, .02), (.7, .13, .07), (.3, .15, .1))], "white", .02)
    belt(m, "gold", None)
    m.bone("torso")
    m.lathe((0, 1.5, 0), [(.3, -.12), (.27, -.03), (.17, .08), (.12, .1)], "white", 14, squash=(1, .75))
    m.lathe((0, 1.5, 0), [(.315, -.14), (.305, -.09)], "gold", 14, squash=(1, .75), thick=.02)
    m.ball((0, 1.42, .22), .04, "magic", 8, 5)
    for n, s in zip("RL", S):
        arm(m, n, "team", "team", "skin", .95)
        m.bone("fore" + n)
        m.tube([(s * .375, 1.2, -.01), (s * .4, 1.0, .02)], [.08, .13], "team", 9)
        m.tube([(s * .397, 1.03, .015), (s * .402, .99, .022)], [.128, .14], "gold", 9)
    face(m, "white", True)
    m.bone("head")
    m.lathe((0, 1.78, -.03), [(.13, -.16), (.15, -.02), (.14, .1), (.09, .18), (0, .21)], "team", 12, arc=250, start=145, thick=.02)
    m.bone("weapon")
    m.tube([(-.4, .05, .05), (-.4, 1.1, .05), (-.4, 1.85, .05)], [.02, .024, .022], "dwood", 7)
    m.lathe((-.4, 2.05, .05), [(.17, -.02), (.19, 0), (.17, .02), (.15, 0), (.17, -.02)], "gold", 16, "x")
    m.lathe((-.4, 1.86, .05), [(.03, -.06), (.045, 0), (.03, .05)], "gold", 8)
    m.ball((-.4, 2.05, .05), .085, "magic", 10, 6)
    m.points["muzzle"] = (-.4, 2.05, .05)
    m.bone("off")
    m.box((.42, .97, .1), (.05, .28, .22), "leather", .012)
    m.box((.42, .97, .108), (.036, .25, .2), "white", 0)


def champion(m):
    """The Angel: taller, winged, gold on white, a two-handed blade of light."""
    k = 1.0
    biped(m)
    legs(m, "white", "gold", "gold", "gold", .95)
    torso(m, "gold", .95)
    m.bone("torso")
    m.lathe((0, 1.33, .19), [(0, .02), (.055, .012), (.06, -.01)], "magic", 10, "z")
    m.bone("pelvis")
    for i in range(6):                                    # long skirt of separate panels
        a = math.radians(60 * i + 30)
        ca, sa = math.cos(a), math.sin(a)
        rows = [[(ca * r + -sa * w * x, y, sa * r * .85 + ca * w * x) for x in (-1, 0, 1)] for y, r, w in ((1.08, .17, .1), (.8, .25, .15), (.45, .31, .18), (.2, .35, .19))]
        m.sheet(rows, "white" if i % 2 else "team", .02)
    belt(m, "gold", "magic")
    for n in "RL":
        arm(m, n, "white", "gold", "gold", .95)
        pauldron(m, n, "gold", "team", 1.05)
    face(m, "blond")
    m.bone("head")
    m.tube([(.1, 1.86, -.04), (.12, 1.7, -.12), (.1, 1.45, -.16)], [.05, .06, .02], "blond", 7)
    m.tube([(-.1, 1.86, -.04), (-.12, 1.7, -.12), (-.1, 1.45, -.16)], [.05, .06, .02], "blond", 7)
    m.tube([(0, 1.86, -.07), (0, 1.66, -.14), (0, 1.38, -.17)], [.08, .09, .02], "blond", 7)
    m.lathe((0, 1.86, .0), [(.118, -.02), (.128, 0), (.12, .025)], "gold", 12, thick=.015)
    m.lathe((0, 2.02, -.08), [(.2, -.012), (.222, 0), (.2, .012), (.188, 0), (.2, -.012)], "window", 20, rot=(-15, 0, 0))
    for s, n in zip(S, "RL"):
        wing(m, s, n, "torso", (s * .09, 1.45, -.16), 1.0, "feather", "team")
    m.bone("weapon")
    x, y, z = -.4, .95, .05
    m.tube([(x, y - .2, z), (x, y + .14, z)], .024, "dleather", 7)
    m.ball((x, y - .22, z), .042, "gold", 8, 5)
    m.box((x, y + .15, z), (.05, .05, .32), "gold", .015)
    m.poly([(z - .055, y + .17), (z - .06, y + .9), (z, y + 1.25), (z + .06, y + .9), (z + .055, y + .17)], .02, "steel", "x", (x, 0, 0), .008)
    m.box((x, y + .6, z), (.028, .8, .03), "window", 0)


UNITS = {"worker": worker, "infantry": infantry, "spear": spear, "archer": archer, "cavalry": cavalry, "flyer": flyer, "caster": caster, "champion": champion}
if __name__ == "__main__":
    run({"dominaria_" + k: (lambda m, f=f: f(m) or {"ao": .45}) for k, f in UNITS.items()})
