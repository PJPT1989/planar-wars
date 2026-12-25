"""Makes public/assets/audio/ from the Sonniss GameAudioGDC 2026 bundle (royalty free for use in
games, but not to be passed on as raw recordings, so the originals stay out of this repository).

    pip install numpy scipy soundfile        (and ffmpeg)
    python3 tools/gen_audio.py "<folder with the unpacked bundle>" [names...]

Every sound is cut, layered and levelled from the recordings named in SRC. Loops are written with
PAD seconds of themselves before and after: MP3 decoders shift the start by a few milliseconds, and
with the extra sound around it the loop points (PAD .. PAD + length) fit whatever the shift.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 44100
PAD = 0.12
HERE = Path(__file__).resolve().parent.parent
OUT = HERE / 'public/assets/audio'

# short name -> the recording it comes from (a file name pattern, unique in the bundle)
SRC = {
    'cuts': 'WEAPSwrd_Sword Slide*', 'metalhit': 'METLImpt_METAL SWING*', 'scrape': 'METLFric_SWING*', 'slice': 'DSGNStngr_Action*',
    'sticks': 'WEAPBlnt_*', 'thuds': 'SWSH_SWING IMPACTS*', 'squelch': 'WOODImpt_Hit Blood*', 'gore': 'GORESplt_*', 'whip': 'WEAPWhip_*',
    'arrow': 'Arrow Hit*', 'rush': 'WINDDsgn_Wind, Rush*', 'liquid': 'WATRMisc_Water, Liquid*', 'gurgle': 'CREAAqua_*',
    'holy': 'MAGAngl_*', 'spark': 'GAMEMisc_Magic Creation*', 'orc': 'CREAHmn_Designed Orc*', 'seabeast': 'CREAMnstr_*',
    'dying_f': 'VOXReac_British*', 'dying_m': 'VOXReac_Construction*', 'raptor': 'ANMLRept_Raptor*', 'trex': 'ANMLRept_T Rex*',
    'herbivore': 'ANMLRept_Large*', 'werewolf': 'CREABeast_*', 'insect': 'CREAInsc_*', 'yell': 'VOXMale_Male Adventurer*',
    'debris': 'Woosh Debris*', 'boom': 'EffectiveTrailer_Booms_Vol2_075*', 'blast': 'EXPLDsgn_*', 'rubble': 'ice, block of ice crushed*',
    'tap': 'METLImpt_Metal Old*', 'pipe': 'GOREMisc_Concrete*', 'glass': 'GLASMvmt_*', 'books': 'PAPRMisc_Pile*', 'lowmetal': 'DSGNImpt_Metal*',
    'snap': 'Interface Percussion*', 'deny': 'Interface Deny*', 'coins': 'Ting Coins*', 'latch': 'MECHLtch_*', 'click': 'UIClick_*',
    'piece': 'GAMEBoard_Game Play*', 'horn_low': 'DSGNBram*Huge-32*', 'horn': 'DSGNBram*Huge-67*', 'shimmer': 'DSGNStngr_Power*',
    'braam': 'Transition Braam*', 'chord': 'Impact Hit Rapid*', 'fire': 'FIREBurn_*', 'firewhoosh': 'FIREWhsh_*', 'cheer': 'CRWDCheer_*',
    'arc': 'ELECArc_ArcDesign*', 'arcs': 'ELECArc_ArcPower*', 'electric': 'ELECMisc_*', 'robot': 'ROBTMvmt_*', 'counter': 'MACHMech_*', 'spring': 'MECHMisc_*',
    'salvo': '13 Fireworks*', 'bike': 'VEHMoto_Kawa*', 'clock': 'CLOCKTick_You*', 'aether': 'magic, energy flow, ast*', 'street': 'AMBTown_*', 'wind': 'WINDInt_Loop*',
    'bells': '25 Church Bells*', 'meadow': 'AMBSwmp_*', 'factory': 'AMBRoom_Factory*',
}


def find(name):
    hit = sorted(ROOT.rglob(SRC[name]))
    if not hit:
        raise SystemExit(f'{SRC[name]} not found under {ROOT}')
    return hit[0]


def read(name, a=0.0, b=None, mono=True):
    """Seconds a..b of a recording at SR, shape (n,) or (n, 2)."""
    cut = ['-ss', str(a)] + ([] if b is None else ['-t', str(b - a)])
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:      # by ffmpeg: it accepts every file of the bundle
        subprocess.run(['ffmpeg', '-v', 'error', '-y', *cut, '-i', find(name), '-c:a', 'pcm_f32le', t.name], check=True)
        x, rate = sf.read(t.name, always_2d=True)
    x = x.mean(1) if mono else (x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1))
    g = np.gcd(SR, rate)
    return resample_poly(x, SR // g, rate // g, axis=0)


def band(x, lo=None, hi=None, order=2):
    if lo: x = sosfiltfilt(butter(order, lo, 'high', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfiltfilt(butter(order, hi, 'low', fs=SR, output='sos'), x, axis=0)
    return x


def fade(x, a=0.003, b=0.06):
    x = x.copy()
    n, m = min(int(a * SR), len(x)), min(int(b * SR), len(x))
    r = (lambda v: v[:, None]) if x.ndim > 1 else (lambda v: v)
    if n: x[:n] *= r(np.linspace(0, 1, n))
    if m: x[-m:] *= r(np.cos(np.linspace(0, np.pi / 2, m)) ** 2)
    return x


def pitch(x, k):
    """Plays x k times faster (and higher)."""
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)


def unit(x): return x / (np.abs(x).max() + 1e-9)


def mix(*parts):
    """Adds (sound, start seconds, gain) together; every sound counts at full level first."""
    out = np.zeros(max(int(s * SR) + len(x) for x, s, _ in parts))
    for x, s, g in parts: out[int(s * SR):int(s * SR) + len(x)] += unit(x) * g
    return out


def hit(name, at, length=0.5, before=0.01, k=1.0, lo=None, hi=None, tail=None):
    """One blow out of a recording: starts just before the loudest moment near `at`."""
    x = read(name, max(0, at - 0.05), at + length * k + 0.3)
    e = np.abs(x)[:int(0.35 * SR)]
    s = int(np.argmax(e > e.max() * 0.35))
    x = x[max(0, s - int(before * SR)):][:int(length * k * SR)]
    if k != 1: x = pitch(x, k)
    return fade(band(x, lo, hi), 0.002, tail or min(0.12, length * 0.4))


def loop(x, cross):
    """Cuts x into a loop: its last `cross` seconds fade into its first."""
    n = int(cross * SR)
    t = np.linspace(0, np.pi / 2, n)
    a, b = np.sin(t), np.cos(t)
    if x.ndim > 1: a, b = a[:, None], b[:, None]
    out = x[:-n].copy()
    out[:n] = x[:n] * a + x[-n:] * b
    return out


def part(name, a, b, k=1.0, fa=0.01, fb=0.15, lo=None, hi=None):
    x = band(read(name, a, b), lo, hi)
    return fade(pitch(x, k) if k != 1 else x, fa, fb)


# name -> (level dB of the loudest 50 ms, function). Loops return stereo and are listed in LOOPS.
S = {}


def sound(name, db):
    def deco(f):
        S[name] = (db, f)
        return f
    return deco


def one(name, db, f): S[name] = (db, f)


# --- battle ---
for i, at in enumerate([0.15, 4.34, 8.48]):
    one(f'sword{i + 1}', -12, lambda at=at, i=i: mix((hit('cuts', at, 0.35, k=1 + i * 0.05), 0, 0.8), (hit('metalhit', 0.09, 0.42, k=1.12 + 0.13 * i, lo=300), 0.03, 0.75)))
for i, at in enumerate([0.65, 1.99, 5.05]):
    one(f'spear{i + 1}', -13, lambda at=at, i=i: mix((hit('sticks', at, 0.25), 0, 0.9), (hit('squelch', 0.0, 0.22, k=1.1), 0.02, 0.4)))
for i, at in enumerate([3.07, 9.12, 15.12]):
    one(f'heavy{i + 1}', -9, lambda at=at, i=i: mix((part('thuds', at - 0.05, at + 0.9, 0.9), 0, 1), (hit('lowmetal', 0.03, 0.7, lo=60), 0.1, 0.5)))
one('claw1', -12, lambda: mix((hit('squelch', 0, 0.3), 0, 0.9), (part('scrape', 0, 0.35, 1.3, lo=600), 0, 0.35)))
one('claw2', -12, lambda: mix((hit('gore', 0.08, 0.35, k=1.15), 0, 0.9), (part('rush', 0.05, 0.4), 0, 0.3)))
for i, k in enumerate([1.25, 1.45]):
    one(f'bow{i + 1}', -16, lambda k=k: mix((hit('whip', 0.46, 0.16, k=k, lo=200), 0, 0.6), (part('rush', 0.02, 0.38, k, lo=500), 0.02, 0.9)))
one('arrowhit', -16, lambda: hit('arrow', 0.32, 0.35, k=1.1))
one('spit', -13, lambda: mix((part('gurgle', 0.5, 0.85, 1.1), 0, 0.7), (part('rush', 0.02, 0.4, 0.8, hi=3000), 0.03, 0.6)))
one('splat', -13, lambda: mix((part('liquid', 0.1, 0.75, 0.95), 0, 0.8), (hit('squelch', 0, 0.25, k=0.8), 0, 0.6)))
one('cast', -15, lambda: part('spark', 0.2, 1.05, 1.15, 0.02, 0.4))
one('magichit', -14, lambda: mix((part('glass', 1.3, 1.9, 1.2, 0.02, 0.3), 0, 0.6), (part('spark', 1.08, 1.7, 0.9, 0.005, 0.3), 0, 0.8)))
one('heal', -18, lambda: part('holy', 0.1, 1.7, 1.3, 0.1, 0.9))
one('fling', -11, lambda: mix((part('firewhoosh', 0.1, 1.3, 1.1, 0.02, 0.5), 0, 0.9), (part('gurgle', 1.6, 2.4, 0.6), 0, 0.5)))
one('boom', -8, lambda: mix((part('blast', 0, 1.2, 0.8, 0.002, 0.5), 0, 0.9), (part('boom', 0.2, 1.7, 1, 0.002, 0.9, hi=900), 0, 0.8), (part('liquid', 0.1, 1.0, 0.7), 0.04, 0.4)))
one('holyblade', -10, lambda: mix((part('slice', 0.15, 1.2, 1.0, 0.01, 0.5), 0, 0.9), (part('holy', 0.1, 1.0, 1.5, 0.03, 0.5), 0.05, 0.3)))
one('roar', -10, lambda: mix((part('orc', 0.0, 1.0, 0.85, 0.02, 0.35), 0, 0.8), (part('thuds', 6.05, 6.9, 0.8), 0.2, 0.7)))
# Ravnica: crossbows with a spark, stone fists, the Spark Cannon
for i, k in enumerate([1.0, 1.15]):
    one(f'xbow{i + 1}', -15, lambda k=k: mix((hit('latch', 0, 0.2, k=0.9 * k), 0, 0.7), (hit('whip', 0.46, 0.14, k=1.1 * k, lo=200), 0.01, 0.6), (part('arc', 0.1, 0.45, 1.4 * k, 0.01, 0.2, lo=900), 0.02, 0.35)))
one('zaphit', -16, lambda: mix((part('arc', 0.3, 0.9, 1.25, 0.002, 0.25), 0, 0.8), (hit('arrow', 0.32, 0.25, k=1.2), 0, 0.5)))
one('sparkgun', -9, lambda: mix((part('arcs', 4.5, 6.0, 1.1, 0.02, 0.5), 0, 0.9), (part('electric', 0, 1.2, 1.2, 0.002, 0.6), 0.12, 0.7)))
one('sparkboom', -8, lambda: mix((part('electric', 0, 2.0, 0.9, 0.002, 1.0), 0, 0.9), (part('blast', 0, 1.0, 1.0, 0.002, 0.5), 0, 0.7), (part('arcs', 0.1, 1.3, 0.8, 0.002, 0.8), 0.05, 0.6)))
for i, at in enumerate([3.07, 15.12]):
    one(f'stone{i + 1}', -8, lambda at=at, i=i: mix((part('thuds', at - 0.05, at + 0.8, 0.75), 0, 1), (hit('rubble', 1.39, 0.6, k=0.7 + 0.1 * i), 0.09, 0.7), (part('boom', 0.2, 1.0, 1, 0.002, 0.6, hi=400), 0.09, 0.5)))
# Avishkar: aether rifles, brass and engines
for i, at in enumerate([2.35, 5.2]):
    one(f'rifle{i + 1}', -14, lambda at=at, i=i: mix((hit('salvo', at, 0.3, k=1.7 + 0.2 * i, lo=250), 0, 0.8), (part('arc', 0.0, 0.4, 1.7, 0.002, 0.2, lo=1200), 0, 0.5)))
one('cannon', -8, lambda: mix((hit('salvo', 20.3, 1.1, k=0.85), 0, 0.9), (part('blast', 0, 1.0, 0.9, 0.002, 0.5), 0, 0.6), (part('firewhoosh', 0.1, 1.0, 1.3, 0.02, 0.5), 0.05, 0.4)))
one('shell', -8, lambda: mix((part('blast', 0, 1.2, 0.75, 0.002, 0.6), 0, 0.9), (part('boom', 0.2, 1.7, 1, 0.002, 0.9, hi=900), 0, 0.8), (part('debris', 0.35, 1.2, 1.0, 0.01, 0.5), 0.05, 0.5), (part('glass', 1.3, 1.9, 0.8, 0.02, 0.3), 0.08, 0.25)))
for i, at in enumerate([3.07, 9.12]):
    one(f'brass{i + 1}', -9, lambda at=at, i=i: mix((part('thuds', at - 0.05, at + 0.7, 1.0), 0, 0.8), (hit('lowmetal', 0.03, 0.8, k=1.3 + 0.15 * i, lo=80), 0.08, 0.7), (part('robot', 0.05, 0.6, 1.2), 0, 0.35)))
one('rev', -13, lambda: part('bike', 2.6, 3.9, 1.0, 0.08, 0.5))
one('die_a1', -13, lambda: mix((part('robot', 0.05, 0.9, 0.8, 0.005, 0.3), 0, 0.7), (part('arcs', 0, 0.9, 1.1, 0.01, 0.5), 0.1, 0.45), (hit('metalhit', 0.09, 0.6, k=0.8), 0.15, 0.5)))
one('die_a2', -13, lambda: mix((part('spring', 1.2, 2.0, 0.8, 0.01, 0.2), 0, 0.6), (part('debris', 0.35, 1.2, 1.3, 0.01, 0.5), 0.15, 0.6), (hit('lowmetal', 0.03, 0.6, k=1.5), 0.3, 0.5)))
# --- the fallen ---
one('die_m1', -14, lambda: part('dying_m', 0.0, 0.7, 1.05, 0.01, 0.3))
one('die_m2', -14, lambda: part('dying_m', 1.9, 2.55, 0.95, 0.01, 0.3))
one('die_f', -15, lambda: part('dying_f', 0.0, 0.42, 1.0, 0.005, 0.15))
one('die_p1', -14, lambda: mix((part('seabeast', 0.1, 1.0, 1.35, 0.02, 0.4), 0, 0.8), (part('dying_m', 2.5, 3.2, 0.7, 0.01, 0.3), 0, 0.5)))
one('die_p2', -14, lambda: mix((part('insect', 0.55, 1.4, 0.8, 0.01, 0.4), 0, 0.8), (part('gore', 0.0, 0.5, 0.9), 0.05, 0.5)))
one('die_beast', -12, lambda: part('seabeast', 2.4, 4.2, 1.1, 0.05, 0.7))
one('body', -16, lambda: hit('books', 0.88, 0.45, k=0.85, hi=2500))
one('collapse', -6, lambda: mix((part('debris', 0.35, 1.5, 0.75, 0.01, 0.6), 0, 0.9), (part('boom', 0.2, 3.0, 1, 0.005, 1.5, hi=500), 0.05, 0.9), (part('rubble', 0.2, 2.0, 0.55, 0.05, 1.2), 0.25, 0.8), (part('books', 0.8, 2.0, 0.6), 0.6, 0.6)))
one('crumble', -12, lambda: mix((part('rubble', 1.0, 2.2, 0.7, 0.02, 0.6), 0, 0.9), (part('books', 1.6, 2.2, 0.7), 0.1, 0.6)))
# --- work ---
for i, at in enumerate([0.13, 0.29]):
    one(f'pick{i + 1}', -18, lambda at=at, i=i: mix((hit('tap', at, 0.22, k=1 + i * 0.12), 0, 0.7), (hit('pipe', 0.04, 0.3, k=1.1 - 0.2 * i), 0, 0.6)))
one('pick3', -18, lambda: mix((hit('rubble', 1.39, 0.3, k=1.2), 0, 0.6), (hit('tap', 0.13, 0.2, k=0.85), 0, 0.7)))
for i, at in enumerate([0.9, 1.5]):
    one(f'crystal{i + 1}', -19, lambda at=at, i=i: mix((part('glass', at, at + 0.45, 1.1 + 0.15 * i, 0.005, 0.25), 0, 0.9), (hit('tap', 0.29, 0.12, k=1.5), 0, 0.3)))
for i, at in enumerate([1.32, 3.46, 7.07]):
    one(f'hammer{i + 1}', -16, lambda at=at, i=i: mix((hit('sticks', at, 0.2, k=0.75 + 0.06 * i, hi=3500), 0, 0.9), (hit('latch', 0.0, 0.12), 0.0, 0.4)))
for i, k in enumerate([0.8, 0.95]):
    one(f'graft{i + 1}', -16, lambda k=k: mix((hit('pipe', 0.04, 0.4, k=k), 0, 0.7), (hit('squelch', 0, 0.25, k=k), 0.04, 0.7)))
for i, k in enumerate([1.0, 1.2]):
    one(f'wrench{i + 1}', -18, lambda k=k: mix((part('counter', 0, 0.25, k, 0.002, 0.08), 0, 0.8), (part('spring', 1.35, 1.75, 1.2 * k, 0.01, 0.1), 0.05, 0.35), (hit('tap', 0.13, 0.2, k=1.1 * k), 0.02, 0.5)))
one('coins', -20, lambda: hit('coins', 0.1, 0.6, k=1.0, tail=0.3))
# --- interface ---
one('click', -20, lambda: hit('click', 0.0, 0.1))
one('tick', -22, lambda: hit('piece', 0.0, 0.12, k=0.9))
one('order', -20, lambda: hit('snap', 0.03, 0.14, k=1.1))
one('error', -18, lambda: part('deny', 0, 0.4, 1.0, 0.003, 0.1))
one('place', -14, lambda: mix((hit('latch', 0, 0.3, k=0.7), 0, 0.7), (hit('books', 1.66, 0.5, k=0.8), 0.02, 0.7), (hit('sticks', 2.57, 0.2, k=0.7), 0.18, 0.4)))
one('built', -14, lambda: mix((part('shimmer', 0.0, 1.4, 1.0, 0.005, 0.6), 0, 0.7), (hit('latch', 0, 0.3, k=0.8), 0, 0.6)))
one('trained', -18, lambda: mix((hit('metalhit', 0.09, 0.5, k=1.5, lo=600), 0, 0.5), (hit('snap', 0.03, 0.3), 0, 0.5)))
one('research', -13, lambda: mix((part('chord', 0.1, 3.0, 1.0, 0.05, 1.2), 0, 0.8), (part('shimmer', 0, 1.4, 1.2, 0.005, 0.6), 0.85, 0.5)))
one('age', -9, lambda: mix((part('horn', 0.1, 6.5, 1.0, 0.03, 3.0), 0, 1), (part('cheer', 0.0, 3.5, 1.0, 0.4, 2.0), 1.0, 0.35), (part('chord', 0.7, 3.0, 1.0, 0.01, 1.2), 0.0, 0.4)))
one('alarm_dominaria', -12, lambda: mix((part('horn', 0.1, 1.5, 1.33, 0.03, 0.4, hi=4000), 0, 0.9), (part('horn', 0.1, 2.2, 1.78, 0.03, 0.9, hi=5000), 0.75, 0.8)))
one('alarm_phyrexia', -11, lambda: mix((part('horn_low', 0.1, 2.6, 1.25, 0.03, 1.2), 0, 0.9), (part('werewolf', 0.2, 2.0, 0.7, 0.1, 0.9), 0.1, 0.5)))
one('alarm_ravnica', -12, lambda: mix(*[(part('bells', 12.4, 14.6, 2.0, 0.005, 0.8, lo=150), 0.42 * i, 0.9 - 0.12 * i) for i in range(3)], (part('horn', 0.1, 1.8, 1.2, 0.03, 0.6, hi=3500), 0, 0.5)))
one('alarm_avishkar', -12, lambda: mix((part('horn', 0.1, 1.5, 1.5, 0.03, 0.4, hi=5000), 0, 0.8), (part('horn', 0.1, 2.2, 2.0, 0.03, 0.9, hi=6000), 0.6, 0.7), (part('arcs', 4.4, 6.0, 1.0, 0.1, 0.6), 0.1, 0.3)))
one('win', -8, lambda: mix((part('horn', 0.1, 7.5, 1.12, 0.03, 3.5), 0, 0.9), (part('cheer', 0.0, 9.0, 1.0, 0.3, 4.0), 0.6, 0.7), (part('chord', 0.1, 3.1, 1.0, 0.05, 1.2), 0, 0.5)))
one('lose', -10, lambda: mix((part('braam', 0.1, 4.2, 0.8, 0.05, 1.0), 0, 0.9), (part('horn_low', 4.3, 9.0, 0.8, 0.1, 2.5), 1.4, 0.6)))
one('bell', -17, lambda: part('bells', 12.4, 17.5, 1.0, 0.05, 2.0, lo=150))
# --- the voices of beasts and engines ---
B = {
    'cavalry': {'select': ('werewolf', 0.15, 1.0, 1.1), 'select2': ('werewolf', 1.6, 2.4, 1.2), 'move': ('raptor', 0.0, 0.55, 0.8), 'attack': ('werewolf', 0.2, 1.3, 1.35), 'ready': ('werewolf', 0.1, 2.0, 1.0)},
    'siege': {'select': ('herbivore', 2.7, 4.0, 0.75), 'select2': ('trex', 0.1, 1.3, 0.75), 'move': ('trex', 3.0, 4.4, 0.8), 'attack': ('trex', 3.6, 5.4, 0.9), 'ready': ('herbivore', 6.0, 8.4, 0.75)},
    'flyer': {'select': ('raptor', 0.0, 0.6, 1.25), 'select2': ('raptor', 1.25, 1.75, 1.2), 'move': ('raptor', 0.3, 0.9, 1.4), 'attack': ('seabeast', 0.1, 1.2, 1.5), 'ready': ('raptor', 0.0, 1.7, 1.1)},
}
for role, ev in B.items():
    for e, (src, a, b, k) in ev.items():
        one(f'beast_{role}_{e}', -13, lambda src=src, a=a, b=b, k=k, role=role: mix((part(src, a, b, k, 0.01, 0.25), 0, 1), *([(part('factory', 3, 4.2, 1.2, 0.05, 0.5), 0, 0.4)] if role == 'siege' else [(part('insect', 0.0, 0.5, 0.7), 0.02, 0.2)])))
# --- loops ---
LOOPS = {
    'amb_meadow': (-24, lambda: loop(read('meadow', 20, 47, mono=False), 3)),
    'amb_phyrexia': (-20, lambda: loop(band(read('factory', 0, 22, mono=False), 40, 2500), 3)),
    'amb_canals': (-24, lambda: loop(band(read('street', 95, 121, mono=False), 160, 5000), 3)),
    'amb_canyon': (-25, lambda: loop(np.stack([pitch(c, 0.62) for c in band(read('wind', 0.1, 7.4, mono=False), 120, 2600).T], 1), 2)),
    'fire': (-18, lambda: loop(read('fire', 0.2, 11.5, mono=False), 1.2)),
}


def level(x, db):
    m = x if x.ndim == 1 else x.mean(1)
    w = int(0.05 * SR)
    r = np.sqrt(np.convolve(m ** 2, np.ones(w) / w, 'valid').max() if len(m) > w else (m ** 2).mean())
    x = x * 10 ** (db / 20) / (r + 1e-9)
    return np.where(np.abs(x) < 0.8, x, np.sign(x) * (0.8 + 0.18 * np.tanh((np.abs(x) - 0.8) / 0.18)))


def write(name, x, rate):
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:
        sf.write(t.name, x, SR, subtype='FLOAT')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-b:a', rate, OUT / f'{name}.mp3'], check=True)


if __name__ == '__main__':
    ROOT = Path(sys.argv[1])
    only = sys.argv[2:]
    OUT.mkdir(parents=True, exist_ok=True)
    j = HERE / 'src/sounds.json'
    meta = json.loads(j.read_text()) if j.exists() else {}
    meta['pad'] = PAD
    for n, (db, f) in S.items():
        if only and n not in only: continue
        x = level(f(), db)
        write(n, x, '96k')
        meta[n] = {'len': round(len(x) / SR, 3)}
        print(n, meta[n], 'peak %.2f' % np.abs(x).max())
    for n, (db, f) in LOOPS.items():
        if only and n not in only: continue
        x = level(f(), db)
        p = int(PAD * SR)
        write(n, np.concatenate([x[-p:], x, x[:p]]), '80k')
        meta[n] = {'loop': round(len(x) / SR, 5)}
        print(n, meta[n], 'peak %.2f' % np.abs(x).max())
    j.write_text(json.dumps(meta, indent=1) + '\n')
