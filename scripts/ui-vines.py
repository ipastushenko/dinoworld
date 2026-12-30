#!/usr/bin/env python3
"""UI vines (лианы для интерфейса): still pictures drawn once, never animated.

    python3 scripts/ui-vines.py            # writes src/assets/ui/ui-vine-<look>-<place>.svg

Looks: light (thin, few leaves), jungle (thick, monstera, a few flowers), bloom (many flowers,
lighter greens). Places (sizes in CSS pixels without the PAD margin all round; CSS places them):
- corner: winds along a window's top edge and round its top left corner, then hangs down;
- corner2: a shorter one for the top right corner (mirrored by CSS);
- board: hangs from the bottom right corner of the resource board;
- ring: winds down the left side of the minimap's wooden ring (radius 144) and hangs below.
"""

import math
import os
import random

PAD = 24
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'ui')

LOOKS = {
    'light': dict(stem=3.0, leaf_every=26, leaf_size=0.8, monstera=0.0, flowers=0.06, buds=0.05,
                  tendrils=3, greens=['#6aa83a', '#7cbc48', '#5b9a30'], stem_col=('#3f6c22', '#86b850'),
                  petals=['#ffd9ec', '#fff3b0']),
    'jungle': dict(stem=5.0, leaf_every=15, leaf_size=1.05, monstera=0.28, flowers=0.08, buds=0.06,
                   tendrils=4, greens=['#3f8a2a', '#4f9c31', '#2f7424', '#5aa83a'],
                   stem_col=('#3a5a1c', '#7d9e42'), petals=['#ff7aa8', '#ffd24a']),
    'bloom': dict(stem=4.0, leaf_every=19, leaf_size=0.92, monstera=0.08, flowers=0.38, buds=0.18,
                  tendrils=3, greens=['#7cc04a', '#93cf5e', '#6ab23d'], stem_col=('#4d7a28', '#a2c866'),
                  petals=['#ff9ccb', '#ffe27a', '#ffffff', '#c9a7ff']),
}


def ring_path():
    """Down the left of a circle of radius 144 whose centre is at (170, 150), then hanging."""
    cx, cy, r = 170.0, 150.0, 141.0
    pts = []
    for deg in range(118, 246, 12):
        a = math.radians(deg)
        pts.append((cx + r * math.cos(a), cy - r * math.sin(a)))
    x, y = pts[-1]
    pts += [(x + 6, y + 34), (x + 2, y + 70), (x + 8, y + 104)]
    return pts


PLACES = {
    'corner': dict(w=230, h=270, pts=[(230, 24), (170, 18), (110, 27), (58, 18), (24, 30), (30, 74),
                                      (20, 120), (31, 170), (24, 215), (30, 258)]),
    'corner2': dict(w=150, h=160, pts=[(150, 22), (104, 17), (60, 26), (26, 22), (28, 62), (20, 104),
                                       (28, 148)]),
    'board': dict(w=64, h=190, pts=[(14, 0), (22, 30), (14, 66), (26, 102), (18, 140), (28, 180)]),
    'ring': dict(w=110, h=400, pts=ring_path()),
}


def catmull(pts, step=3.0):
    """A smooth curve through the points, as dense points about `step` pixels apart."""
    out = []
    ext = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        n = max(2, int(math.dist(p1, p2) / step))
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t +
                                    (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 +
                                    (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in range(2)))
    out.append(pts[-1])
    return out


def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def path_d(pts):
    return 'M' + ' '.join(f'{f(x)} {f(y)}' for x, y in pts)


# Leaf shapes along +x from the stem (0,0), about 24 long.
HEART = 'M0 0C3 -9 14 -13 21 -8C27 -3 25 6 18 9C12 12 5 7 0 0Z'
LONG = 'M0 0C6 -7 18 -8 27 0C18 8 6 7 0 0Z'
ROUND = 'M0 0C2 -10 17 -12 21 -3C24 5 13 12 6 8C3 6 1 3 0 0Z'


def monstera():
    """A split monstera leaf: a heart with three notches on each side."""
    return ('M0 0C2 -6 7 -12 13 -13L14 -8L17 -14C21 -14 25 -12 27 -9L23 -6L28 -5C30 -2 30 2 28 5'
            'L23 5L27 9C25 12 21 14 17 14L14 8L13 13C7 12 2 6 0 0Z')


def leaf(x, y, ang, size, col, kind, rnd):
    hi = '#ffffff'
    shape = {'heart': HEART, 'long': LONG, 'round': ROUND, 'monstera': monstera()}[kind]
    s = size * (1.25 if kind == 'monstera' else 1.0)
    vein_end = 22 if kind != 'heart' else 18
    g = [f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)}) scale({f(s)})">',
         # A short stalk, the leaf with a dark rim, a lit half and the vein.
         f'<path d="{shape}" fill="{col}" stroke="#1f4410" stroke-width="0.9" stroke-opacity="0.55"/>',
         f'<path d="{shape}" fill="{hi}" fill-opacity="0.16" clip-path="inset(0 0 50% 0)"/>',
         f'<path d="M1 0Q{vein_end / 2} {f(rnd.uniform(-1.5, 1.5))} {vein_end} 0" stroke="#24501a" '
         f'stroke-width="1" fill="none" stroke-opacity="0.7"/>']
    if kind != 'long':
        for t in (0.35, 0.6):
            vx = vein_end * t
            g.append(f'<path d="M{f(vx)} 0l4 -4M{f(vx)} 0l4 4" stroke="#24501a" stroke-width="0.7" '
                     'stroke-opacity="0.5" fill="none"/>')
    g.append('</g>')
    return ''.join(g)


def flower(x, y, size, col, rnd):
    r = 4.2 * size
    rot = rnd.uniform(0, 72)
    parts = [f'<g transform="translate({f(x)} {f(y)}) rotate({f(rot)})">']
    for k in range(5):
        a = math.radians(k * 72)
        px, py = math.cos(a) * r * 0.9, math.sin(a) * r * 0.9
        parts.append(f'<ellipse cx="{f(px)}" cy="{f(py)}" rx="{f(r * 0.75)}" ry="{f(r * 0.5)}" '
                     f'transform="rotate({f(k * 72)} {f(px)} {f(py)})" fill="{col}" stroke="#8a3d5a" '
                     'stroke-width="0.5" stroke-opacity="0.5"/>')
    parts.append(f'<circle r="{f(r * 0.45)}" fill="#ffc93a" stroke="#b5741a" stroke-width="0.6"/></g>')
    return ''.join(parts)


def bud(x, y, ang, col):
    return (f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)})"><path d="M0 0L6 0" '
            f'stroke="#3f6c22" stroke-width="1.2"/><ellipse cx="9" cy="0" rx="4" ry="2.8" fill="{col}" '
            'stroke="#8a3d5a" stroke-width="0.5" stroke-opacity="0.6"/></g>')


def tendril(x, y, ang, size, col):
    """A curling tendril: a spiral of shrinking quarter turns."""
    pts = []
    r, a = 9 * size, 0.0
    for _ in range(26):
        pts.append((math.cos(a) * r, math.sin(a) * r - 9 * size))
        a += 0.42
        r *= 0.92
    return (f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)})"><path d="M0 0{"".join(f"L{f(px)} {f(py)}" for px, py in pts)}" '
            f'stroke="{col}" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>')


def draw(look, place, seed):
    L, P = LOOKS[look], PLACES[place]
    rnd = random.Random(seed)
    # A margin all round, so leaves and flowers are never cut at the picture's edge (CSS places
    # the picture PAD pixels further up and left).
    curve = catmull([(x + PAD, y + PAD) for x, y in P['pts']])
    W, H = P['w'] + 2 * PAD, P['h'] + 2 * PAD
    # Along the curve: length, direction.
    acc = [0.0]
    for a, b in zip(curve, curve[1:]):
        acc.append(acc[-1] + math.dist(a, b))
    total = acc[-1]

    def at(s):
        for i in range(1, len(acc)):
            if acc[i] >= s:
                a, b = curve[i - 1], curve[i]
                k = (s - acc[i - 1]) / max(1e-6, acc[i] - acc[i - 1])
                ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
                return a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, ang
        x, y = curve[-1]
        return x, y, 90.0

    dark, light = L['stem_col']
    body = []
    # A soft shadow on the wood (no blur: an offset copy, see-through).
    body.append(f'<path d="{path_d(curve)}" stroke="#000" stroke-opacity="0.22" stroke-width="{f(L["stem"] + 1)}" '
                'fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(2 3)"/>')
    # The stem thins towards its end: three pieces, each thinner.
    n = len(curve)
    for k, part in enumerate((curve[: n // 2 + 1], curve[n // 2: n * 4 // 5 + 1], curve[n * 4 // 5:])):
        w = L['stem'] * (1.0, 0.8, 0.6)[k]
        body.append(f'<path d="{path_d(part)}" stroke="{dark}" stroke-width="{f(w)}" fill="none" '
                    'stroke-linecap="round" stroke-linejoin="round"/>')
        body.append(f'<path d="{path_d(part)}" stroke="{light}" stroke-width="{f(max(0.8, w * 0.3))}" '
                    'fill="none" stroke-linecap="round" transform="translate(-0.6 -0.6)" stroke-opacity="0.9"/>')
    # A second, thinner stem winding round the first one (for the thicker looks).
    if L['stem'] >= 4:
        wind = []
        for i, (x, y) in enumerate(curve):
            s = acc[i]
            _, _, ang = at(s)
            nx, ny = -math.sin(math.radians(ang)), math.cos(math.radians(ang))
            o = math.sin(s / 11) * L['stem'] * 0.9
            wind.append((x + nx * o, y + ny * o))
        body.append(f'<path d="{path_d(wind[: int(len(wind) * 0.7)])}" stroke="{dark}" stroke-width="1.6" '
                    'fill="none" stroke-linecap="round" stroke-opacity="0.85"/>')

    leaves, blooms = [], []
    s = rnd.uniform(4, 10)
    side = 1
    while s < total - 4:
        x, y, ang = at(s)
        side = -side
        grow = 1.0 - 0.35 * (s / total)  # smaller towards the end
        r = rnd.random()
        if r < L['flowers']:
            blooms.append(flower(x + side * 5, y, rnd.uniform(0.9, 1.25) * grow,
                                 rnd.choice(L['petals']), rnd))
        elif r < L['flowers'] + L['buds']:
            blooms.append(bud(x, y, ang + side * rnd.uniform(50, 80), rnd.choice(L['petals'])))
        else:
            kind = 'monstera' if rnd.random() < L['monstera'] else rnd.choice(['heart', 'long', 'round', 'heart'])
            leaves.append(leaf(x, y, ang + side * rnd.uniform(35, 75), L['leaf_size'] * rnd.uniform(0.8, 1.15) * grow,
                               rnd.choice(L['greens']), kind, rnd))
        s += L['leaf_every'] * rnd.uniform(0.75, 1.25)
    tendrils = []
    for k in range(L['tendrils']):
        x, y, ang = at(total * (0.2 + 0.7 * (k + rnd.random() * 0.5) / L['tendrils']))
        tendrils.append(tendril(x, y, ang + rnd.choice([-1, 1]) * 70, rnd.uniform(0.7, 1.0), light))
    # The end of the vine: a curl and a last young leaf.
    x, y, ang = at(total)
    tendrils.append(tendril(x, y, ang, 0.8, light))

    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
           f'viewBox="0 0 {W} {H}">' + ''.join(body + tendrils + leaves + blooms) + '</svg>\n')
    return svg


def main():
    os.makedirs(OUT, exist_ok=True)
    for i, look in enumerate(LOOKS):
        for j, place in enumerate(PLACES):
            name = os.path.join(OUT, f'ui-vine-{look}-{place}.svg')
            with open(name, 'w') as fh:
                fh.write(draw(look, place, seed=1000 * i + 17 * j + 5))
    print('ui vines written to', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
