#!/usr/bin/env python3
"""UI vines (лианы для интерфейса): still pictures drawn once, never animated.

    python3 scripts/ui-vines.py               # the game's pieces -> src/assets/ui/ui-vine-<piece>.svg
    python3 scripts/ui-vines.py --all DIR     # every look -> DIR/v<NN>-<place>.svg (to choose)
    python3 scripts/ui-vines.py --formats DIR N   # look N in every way on a window -> DIR/f<NN>.svg

A liana as in the wild, not wire: it comes from behind the board, may wind a few uneven turns
round the frame's edge (each turn a loop over the face that goes round the edge and behind the
plank), then lies loosely along the frame and thins out to its tip. The stem is drawn round
(shadow, dark rim, its colour, a lit side, a gloss); leaves grow in small clusters, side shoots
curl off. The family chose so far: green, no flowers, small leaves, nothing hanging down, thin.

Places (CSS pixels without the PAD margin all round; CSS places the picture so that the frame's
outer corner lands where the edge line turns):
- corner: round a window's top left corner (along the top edge and down the left one);
- corner2: a shorter one for the top right corner (mirrored by CSS);
- board: up the right edge of the resource board from its bottom right corner.
Nothing goes on the minimap's ring: its edge is for the far places' signs.
"""

import math
import os
import random
import sys

PAD = 24
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'ui')
STEP = 0.7

FRESH = ('#1c3a0b', '#3d7a22', '#69ab3c', '#c2e88a')
DARK = ('#10260a', '#2c5a1a', '#4b8430', '#94c46a')
OLIVE = ('#2a3210', '#5a6a26', '#879a44', '#cad98e')
YELLOW = ('#2a420c', '#5f9a26', '#8cc43e', '#dcf59a')
WOODY = ('#2a1808', '#6a4a26', '#957048', '#d6b98c')
G_FRESH = ['#4a9530', '#5aa83a', '#3c8626', '#6cb646', '#579f34']
G_DARK = ['#2f6f22', '#3a7d2a', '#25601c', '#468a32']
G_OLIVE = ['#6b8a34', '#7c9a3e', '#5d7a2c', '#8aa84a']
G_YELLOW = ['#78b83a', '#8cc84a', '#6aaa30', '#a2d45c']
G_MIX = ['#4a9530', '#6cb646', '#2f6f22', '#8cc84a', '#5d7a2c']

# The looks to choose from. w: stem thickness at the base and the tip; turns round the edge;
# wave: how much it wanders; gap: pixels between leaf clusters; size: leaf size; cluster: how
# many leaves in one; kinds: leaf shapes; shoots: curling side shoots; pair: a second thin stem
# twisting round the first; roots: thin aerial roots.
BASE = dict(w=(2.6, 1.2), turns=2, wave=1.0, gap=(16, 34), size=(0.4, 0.62), cluster=[1, 1, 2, 2, 3],
            kinds=['heart', 'heart', 'long'], stem=FRESH, greens=G_FRESH, shoots=1, pair=False, roots=0)
VARIANTS = [
    dict(),
    dict(w=(2.0, 1.0)),
    dict(w=(2.2, 1.0), turns=3),
    dict(w=(1.8, 0.9), turns=0, wave=1.6),
    dict(w=(2.4, 1.1), gap=(10, 20), size=(0.32, 0.5)),
    dict(w=(2.2, 1.0), gap=(26, 48), size=(0.45, 0.66), cluster=[2, 3]),
    dict(w=(2.0, 1.0), kinds=['ivy']),
    dict(w=(2.2, 1.0), kinds=['long'], size=(0.42, 0.6)),
    dict(w=(2.0, 0.9), kinds=['round'], gap=(12, 24), size=(0.35, 0.55)),
    dict(w=(2.4, 1.1), stem=DARK, greens=G_DARK),
    dict(w=(2.2, 1.0), stem=OLIVE, greens=G_OLIVE),
    dict(w=(2.2, 1.0), stem=YELLOW, greens=G_YELLOW),
    dict(w=(2.6, 1.2), stem=WOODY, greens=G_FRESH),
    dict(w=(1.8, 0.9), pair=True),
    dict(w=(2.0, 1.0), pair=True, turns=3, stem=DARK, greens=G_DARK),
    dict(w=(2.2, 1.0), shoots=3, gap=(20, 40)),
    dict(w=(2.2, 1.0), roots=3, stem=WOODY, greens=G_DARK),
    dict(w=(2.0, 1.0), greens=G_MIX, kinds=['heart', 'long', 'ivy', 'round']),
    dict(w=(1.6, 0.8), turns=1, gap=(22, 40), size=(0.38, 0.55), cluster=[1, 2]),
    dict(w=(2.4, 1.0), turns=3, kinds=['ivy', 'heart'], shoots=2, greens=G_MIX, wave=1.4),
]
CHOSEN = 0

PLACES = {
    'corner': dict(w=260, h=280, edge=[(260, 20), (26, 20), (26, 272)],
                   base=380, turns_at=300, tip=46),
    'corner2': dict(w=170, h=180, edge=[(170, 20), (26, 20), (26, 170)],
                    base=270, turns_at=200, tip=40),
    'board': dict(w=64, h=250, edge=[(40, 236), (40, 12)],
                  base=0, turns_at=26, tip=205),
}


def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def d_of(pts):
    return 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in pts)


def along(edge, round_r=10.0):
    """Points every STEP pixels along the edge, corners rounded: (x, y, inward normal)."""
    pts = []
    for a, b in zip(edge, edge[1:]):
        n = int(math.dist(a, b) / STEP)
        pts += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    pts.append(edge[-1])
    win = int(round_r / STEP)
    sm = []
    for i in range(len(pts)):
        lo, hi = max(0, i - win), min(len(pts), i + win + 1)
        sm.append((sum(p[0] for p in pts[lo:hi]) / (hi - lo), sum(p[1] for p in pts[lo:hi]) / (hi - lo)))
    out = []
    for i, (x, y) in enumerate(sm):
        a, b = sm[max(0, i - 2)], sm[min(len(sm) - 1, i + 2)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy) or 1
        out.append((x, y, (dy / ln, -dx / ln)))
    return out


SHAPES = {
    'heart': ('M0 0C2 -8 12 -12 19 -7C25 -2 23 7 16 9C10 11 4 6 0 0Z', 18),
    'long': ('M0 0C6 -6 17 -7 25 0C17 7 6 6 0 0Z', 22),
    'round': ('M0 0C1 -7 9 -10 15 -7C20 -3 19 5 14 8C9 10 3 6 0 0Z', 14),
    # Ivy: three pointed lobes.
    'ivy': ('M0 0L5 -6L9 -13L12 -6L20 -7L16 0L20 7L12 6L9 13L5 6Z', 17),
}


def leaf(x, y, ang, size, col, kind, rim):
    shape, end = SHAPES[kind]
    return (f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)}) scale({f(size)})">'
            f'<path d="{shape}" fill="#000" fill-opacity="0.22" transform="translate(1.6 2.6)"/>'
            f'<path d="M-5 0L1 0" stroke="{rim}" stroke-width="1.8" stroke-linecap="round"/>'
            f'<path d="{shape}" fill="{col}" stroke="#163509" stroke-width="1" stroke-opacity="0.65" '
            'stroke-linejoin="round"/>'
            f'<path d="M3 -1C7 -5 {f(end * 0.6)} -6 {f(end - 3)} -3" stroke="#fff" stroke-opacity="0.28" '
            'stroke-width="2.2" fill="none" stroke-linecap="round"/>'
            f'<path d="M1 0Q{f(end / 2)} 1.5 {end} 0" stroke="#1f4a12" stroke-width="0.9" '
            'stroke-opacity="0.55" fill="none"/></g>')


def spiral(x, y, ang, r, turns=1.4):
    pts, a = [], 0.0
    while a < turns * 2 * math.pi:
        pts.append((x + math.cos(ang) * (1 - math.cos(a)) * r * 0.5 - math.sin(ang) * math.sin(a) * r * 0.5,
                    y + math.sin(ang) * (1 - math.cos(a)) * r * 0.5 + math.cos(ang) * math.sin(a) * r * 0.5))
        a += 0.3
        r *= 0.9
    return pts


def svg(W, H, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">{body}</svg>\n'


def draw(place, seed, V):
    P = PLACES[place]
    return svg(P['w'] + 2 * PAD, P['h'] + 2 * PAD, vine(P, random.Random(seed), V, PAD))


def vine(P, rnd, V, pad):
    """One vine along P['edge'] (shifted by pad): its stem, leaves and curls."""
    V = {**V, **{k: P[k] for k in ('turns', 'sag', 'enter', 'lie', 'wave') if k in P}}
    edge = along([(x + pad, y + pad) for x, y in P['edge']])
    rim, base_col, lit, gloss = V['stem']

    def at(s, u):
        i = max(0, min(len(edge) - 1, int(round(s / STEP))))
        x, y, (nx, ny) = edge[i]
        return x + nx * u, y + ny * u, (nx, ny)

    base, tip = P['base'], P['tip']
    way = 1 if tip > base else -1
    length = abs(tip - base)
    w0, w1 = V['w']

    def thick(s):  # thick at the base, thin at the tip
        return w0 - (w0 - w1) * abs(s - base) / length

    wave = V['wave']
    runs = []
    # From behind the board onto the face, then loosely along it.
    loose, s = [], base
    turns_at = P['turns_at'] if V['turns'] else base + way * 1.5
    while (s - turns_at) * way < 0:
        k = abs(s - base) / max(1, abs(turns_at - base))
        enter = V.get('enter', -3)
        loose.append((s, enter + min(1, k * 3) * (9 - enter + 2.5 * wave * math.sin(s / 13 + 1))))
        s += way * 1.5
    if loose:
        runs.append(loose)
    for _ in range(V['turns']):
        span, depth = rnd.uniform(22, 30), rnd.uniform(11, 16)
        n = int(span / 1.2)
        runs.append([(s + way * span * k / n, -3 + (depth + 3) * math.sin(math.pi * (k / n) ** 0.8))
                     for k in range(n + 1)])
        s += way * (span + rnd.uniform(7, 11))  # the part behind the plank is not seen
    trail, start, wob = [], s, rnd.uniform(0, 6)
    while (tip - s) * way > 0:
        k = abs(s - start) / max(1, abs(tip - start))
        u = V.get('lie', 8) + wave * (3 * math.sin(s / 17 + wob) + 1.5 * math.sin(s / 7.3))
        u += V.get('sag', 0) * math.sin(math.pi * k)
        trail.append((s, -3 + min(1, k * 4) * (u + 3) if V['turns'] else u))
        s += way * 1.5
    runs.append(trail)

    def layer(rs, width, color, scale, dx, dy, opacity=1.0, extra=0.0):
        out = []
        for run in rs:
            for a, b in zip(run, run[1:]):
                x1, y1, _ = at(*a)
                x2, y2, _ = at(*b)
                out.append(f'<path d="M{f(x1 + dx)} {f(y1 + dy)}L{f(x2 + dx)} {f(y2 + dy)}" '
                           f'stroke-width="{f(width(a[0]) * scale + extra)}"/>')
        return (f'<g stroke="{color}" stroke-opacity="{opacity}" stroke-linecap="round" fill="none">'
                + ''.join(out) + '</g>')

    def round_stem(rs, width):
        return [layer(rs, width, '#000', 1, 1.6, 2.6, 0.25, 1.2), layer(rs, width, rim, 1, 0, 0, 1, 1.5),
                layer(rs, width, base_col, 1, 0, 0), layer(rs, width, lit, 0.55, -0.4, -0.6),
                layer(rs, width, gloss, 0.22, -0.7, -0.9, 0.85)]

    stem = round_stem(runs, thick)
    if V['pair']:
        # A second, thinner stem twisting round the first one, crossing it every half turn.
        pair = [[(s0, u0 + math.sin(s0 / 8) * (thick(s0) + 2.4)) for s0, u0 in run] for run in runs]
        stem += round_stem(pair, lambda s0: thick(s0) * 0.65)
    edges = []
    for run in runs[1 if V['turns'] else len(runs):-1]:
        for s0, _ in (run[0], run[-1]):
            x1, y1, _ = at(s0, -3)
            x2, y2, _ = at(s0, -4.5)
            edges.append(f'<path d="M{f(x1)} {f(y1)}L{f(x2)} {f(y2)}" stroke="{rim}" '
                         f'stroke-width="{f(thick(s0) + 1)}" stroke-linecap="round"/>')

    leaves = []
    s = base + way * rnd.uniform(14, 26)
    while (tip - s) * way > 8:
        x, y, (nx, ny) = at(s, 6)
        out_ang = math.degrees(math.atan2(-ny, -nx))
        grow = 0.8 + 0.3 * (1 - abs(s - base) / length)
        for _ in range(rnd.choice(V['cluster'])):
            lean = rnd.uniform(-70, 70) + (30 * way if rnd.random() < 0.5 else 0)
            leaves.append(leaf(x + rnd.uniform(-2, 2), y + rnd.uniform(-2, 2), out_ang + lean,
                               rnd.uniform(*V['size']) * grow, rnd.choice(V['greens']),
                               rnd.choice(V['kinds']), rim))
        s += way * rnd.uniform(*V['gap'])
    extras = []
    for k in range(V['shoots']):
        s0 = tip - way * length * rnd.uniform(0.15, 0.7)
        x, y, (nx, ny) = at(s0, 7)
        pts = spiral(x, y, math.atan2(-ny, -nx) + way * rnd.uniform(0.3, 0.9), rnd.uniform(10, 15))
        extras.append(f'<path d="{d_of(pts)}" stroke="{rim}" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
                      f'<path d="{d_of(pts)}" stroke="{lit}" stroke-width="1.1" fill="none" stroke-linecap="round"/>')
    for _ in range(V['roots']):
        s0 = base + way * length * rnd.uniform(0.1, 0.6)
        x, y, (nx, ny) = at(s0, 4)
        ln, sway = rnd.uniform(10, 18), rnd.uniform(-3, 3)
        extras.append(f'<path d="M{f(x)} {f(y)}q{f(-nx * ln / 2 + sway)} {f(-ny * ln / 2 + sway)} '
                      f'{f(-nx * ln)} {f(-ny * ln)}" stroke="{rim}" stroke-width="1" fill="none" '
                      'stroke-linecap="round"/>')
    x, y, (nx, ny) = at(tip, trail[-1][1] if trail else 6)
    tp = spiral(x, y, math.atan2(-ny, -nx) + way * 1.2, 9, 1.6)
    extras.append(f'<path d="{d_of([(x, y)] + tp)}" stroke="{base_col}" stroke-width="1.4" fill="none" '
                  'stroke-linecap="round"/>')

    return ''.join(edges + stem + extras + leaves)


# Ways to put the vines on a window (its outer rectangle 0..262 x 0..300; the edge always goes
# with the window on its right-hand side: leftwards along the top, down the left, rightwards
# along the bottom, up the right).
WIN = (262, 300)
FORMATS = [
    ('one corner', [dict(edge=[(200, 0), (0, 0), (0, 180)], base=370, turns_at=290, tip=40)]),
    ('two top corners', [dict(edge=[(130, 0), (0, 0), (0, 150)], base=270, turns_at=200, tip=30),
                         dict(edge=[(262, 150), (262, 0), (132, 0)], base=0, turns_at=70, tip=270)]),
    ('garland over the top', [dict(edge=[(262, 90), (262, 0), (0, 0), (0, 90)], base=0, turns_at=40, tip=425,
                                   sag=22)]),
    ('opposite corners', [dict(edge=[(160, 0), (0, 0), (0, 160)], base=310, turns_at=240, tip=30),
                          dict(edge=[(100, 300), (262, 300), (262, 140)], base=0, turns_at=100, tip=310)]),
    ('all round the frame', [dict(edge=[(262, 0), (0, 0), (0, 300), (262, 300), (262, 0)], base=0,
                                  turns_at=220, tip=1090)]),
    ('wound down one side', [dict(edge=[(70, 0), (0, 0), (0, 300)], base=360, turns_at=280, turns=3, tip=40)]),
    ('a bandage in the middle', [dict(edge=[(205, 0), (57, 0)], base=0, turns_at=30, turns=3, tip=145)]),
    ('four little sprigs', [dict(edge=[(60, 0), (0, 0), (0, 60)], base=118, turns_at=80, turns=1, tip=8),
                            dict(edge=[(262, 60), (262, 0), (202, 0)], base=0, turns_at=38, turns=1, tip=110),
                            dict(edge=[(0, 240), (0, 300), (60, 300)], base=0, turns_at=38, turns=1, tip=110),
                            dict(edge=[(202, 300), (262, 300), (262, 240)], base=118, turns_at=80, turns=1, tip=8)]),
    ('growing in from outside', [dict(edge=[(210, 0), (0, 0), (0, 210)], base=400, turns_at=250, tip=60,
                                      enter=-30)]),
    ('growing up from the bottom', [dict(edge=[(0, 160), (0, 300), (262, 300), (262, 160)], base=0,
                                         turns_at=100, tip=530)]),
    # One liana across the corner, cutting it off; from its ends one goes down the side and one
    # along the top (11) or up above the window (12).
    ('across the corner, down and along the top', [
        dict(edge=[(54, -2), (-2, 54)], base=0, turns_at=0, turns=0, tip=79, lie=0, wave=0.4),
        dict(edge=[(0, 50), (0, 300)], base=0, turns_at=2, turns=2, tip=210),
        dict(edge=[(262, 0), (50, 0)], base=212, turns_at=210, turns=2, tip=30)]),
    ('across the corner, down and up', [
        dict(edge=[(54, -2), (-2, 54)], base=0, turns_at=0, turns=0, tip=79, lie=0, wave=0.4),
        dict(edge=[(0, 50), (0, 300)], base=0, turns_at=2, turns=2, tip=210),
        dict(edge=[(52, 0), (60, -50), (50, -110)], base=0, turns_at=0, turns=0, tip=108, lie=0, wave=1.2)]),
    # Three different green twining lianas crossing at the corner, each end seen past the
    # crossing: two strands twist round each other in every one, with curling tendrils.
    ('three crossing at the corner', [
        dict(edge=[(262, 0), (14, 0)], base=10, turns_at=96, turns=2, tip=246, look=9, kinds=['ivy', 'heart'],
             pair=True, shoots=2),
        dict(edge=[(0, 14), (0, 300)], base=250, turns_at=170, turns=2, tip=0, look=11, pair=True, shoots=2),
        # Not a straight line: it bows round the corner and wanders, as a growing stem does.
        dict(edge=[(84, -20), (66, -6), (50, 2), (38, 6), (28, 14), (18, 26), (10, 40), (4, 56), (-4, 70),
                   (-20, 84)],
             base=0, turns_at=0, turns=0, tip=150, lie=0, wave=1.2,
             look=0, w=(3.0, 1.8), pair=True, shoots=2, gap=(12, 22))]),
]


def draw_format(n, V, pad=140):
    _, vines = FORMATS[n]
    body = ''.join(vine(P, random.Random(31 * n + 7 * i + 3), {**(look(P['look']) if 'look' in P else V),
                                                               **{k: P[k] for k in ('kinds', 'w', 'pair', 'shoots', 'gap') if k in P}}, pad)
                   for i, P in enumerate(vines))
    return svg(WIN[0] + 2 * pad, WIN[1] + 2 * pad, body)


CORNER_PAD = 44
# The pieces the game uses: three green twining lianas crossing at a corner (the family's
# choice), full size for windows (two different ones for the two top corners) and small for the
# boards and signs. The frame's outer corner is at (CORNER_PAD, CORNER_PAD) in the picture.
PIECES = {'corner': (1.0, 0), 'corner-2': (1.0, 1), 'small': (0.55, 2)}


def corner_piece(k, seed):
    _, vines = FORMATS[12]
    W, H = WIN[0] * k + 2 * CORNER_PAD, WIN[1] * k + 2 * CORNER_PAD
    body = []
    for i, P in enumerate(vines):
        Q = {**P, 'edge': [(x * k, y * k) for x, y in P['edge']],
             'base': P['base'] * k, 'turns_at': P['turns_at'] * k, 'tip': P['tip'] * k}
        if k < 0.8:
            Q['turns'] = min(1, P['turns'])
        V = {**look(P['look']), **{key: P[key] for key in ('kinds', 'w', 'pair', 'shoots', 'gap') if key in P}}
        V['w'] = (V['w'][0] * (0.5 + 0.5 * k), V['w'][1] * (0.6 + 0.4 * k))
        V['size'] = (V['size'][0] * (0.6 + 0.4 * k), V['size'][1] * (0.6 + 0.4 * k))
        V['gap'] = (V['gap'][0] * (0.6 + 0.4 * k), V['gap'][1] * (0.6 + 0.4 * k))
        V['shoots'] = V['shoots'] if k >= 0.8 else 1
        body.append(vine(Q, random.Random(97 * seed + 13 * i + 5), V, CORNER_PAD))
    return svg(round(W), round(H), ''.join(body))


def look(n):
    return {**BASE, **VARIANTS[n]}


def main():
    if len(sys.argv) > 3 and sys.argv[1] == '--formats':
        out = sys.argv[2]
        os.makedirs(out, exist_ok=True)
        for n in range(len(FORMATS)):
            with open(os.path.join(out, f'f{n + 1:02d}.svg'), 'w') as fh:
                fh.write(draw_format(n, look(int(sys.argv[3]) - 1)))
        print(len(FORMATS), 'formats written to', out)
        return
    if len(sys.argv) > 2 and sys.argv[1] == '--all':
        out = sys.argv[2]
        os.makedirs(out, exist_ok=True)
        for n in range(len(VARIANTS)):
            for j, place in enumerate(PLACES):
                with open(os.path.join(out, f'v{n + 1:02d}-{place}.svg'), 'w') as fh:
                    fh.write(draw(place, 17 * j + 11 + n, look(n)))
        print(len(VARIANTS), 'looks written to', out)
        return
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if old.startswith('ui-vine-'):
            os.remove(os.path.join(OUT, old))
    for name, (k, seed) in PIECES.items():
        with open(os.path.join(OUT, f'ui-vine-{name}.svg'), 'w') as fh:
            fh.write(corner_piece(k, seed))
    print('ui vines written to', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
