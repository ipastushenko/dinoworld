#!/usr/bin/env python3
"""UI vines (лианы для интерфейса): still pictures drawn once, never animated.

    python3 scripts/ui-vines.py            # writes src/assets/ui/ui-vine-<place>.svg

A thin green liana wound round the wooden frame, not hanging down from it: along an edge it
goes round and round the frame's bar, so from the front each turn is a slanted band across the
edge that disappears behind the wood at the inner side and comes back over the outer edge.
Two strands, the second half a turn behind. Small leaves grow out over the outer edge, here and
there a curl (the family chose: thin and green, no flowers, small leaves, wound round, not
sliding down).

Places (CSS pixels without the PAD margin all round; CSS places the picture so that the frame's
outer corner is at CORNER):
- corner: round the top edge of a window and down its left edge, from its top left corner;
- corner2: a shorter one for the top right corner (mirrored by CSS);
- board: up the right edge of the resource board from its bottom right corner.
Nothing goes on the minimap's ring: its edge is for the far places' signs.
"""

import math
import os
import random

PAD = 24
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'ui')

STEM = ('#3f6a1f', '#6fa83a', '#a8d46a')  # back, front, light
GREENS = ['#4f9a30', '#62ad3c', '#3f8526', '#71b845']
PITCH = 34.0  # pixels along the edge per turn
BAR = 14.0  # how far over the frame (inwards) a turn reaches
WIDTH = 3.0

# Each place: the frame's outer edge as a line (the inside of the frame on the right-hand side
# of the direction of travel), and the picture's size.
PLACES = {
    'corner': dict(w=250, h=270, edge=[(250, 20), (26, 20), (26, 262)]),
    'corner2': dict(w=160, h=170, edge=[(160, 20), (26, 20), (26, 160)]),
    'board': dict(w=64, h=250, edge=[(40, 236), (40, 12)]),
}


def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def d_of(pts):
    return 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in pts)


def along(edge, step=0.7, round_r=9.0):
    """Points along the edge with rounded corners: (x, y, inward normal)."""
    pts = []
    for i in range(len(edge) - 1):
        a, b = edge[i], edge[i + 1]
        ln = math.dist(a, b)
        n = int(ln / step)
        for k in range(n):
            t = k / n
            pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    pts.append(edge[-1])
    # Smooth the corners a little (a moving average over about round_r pixels).
    win = int(round_r / step)
    sm = []
    for i in range(len(pts)):
        lo, hi = max(0, i - win), min(len(pts), i + win + 1)
        sm.append((sum(p[0] for p in pts[lo:hi]) / (hi - lo), sum(p[1] for p in pts[lo:hi]) / (hi - lo)))
    out = []
    for i, (x, y) in enumerate(sm):
        a, b = sm[max(0, i - 2)], sm[min(len(sm) - 1, i + 2)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy) or 1
        # Inward: the right-hand side of the direction (y grows downwards).
        out.append((x, y, (dy / ln, -dx / ln)))
    return out


HEART = 'M0 0C2 -8 12 -12 19 -7C25 -2 23 7 16 9C10 11 4 6 0 0Z'
LONG = 'M0 0C6 -6 17 -7 25 0C17 7 6 6 0 0Z'


def leaf(x, y, ang, size, col, kind):
    shape = HEART if kind == 'heart' else LONG
    end = 18 if kind == 'heart' else 22
    return (f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)}) scale({f(size)})">'
            f'<path d="M-4 0L1 0" stroke="{STEM[0]}" stroke-width="1.6" stroke-linecap="round"/>'
            f'<path d="{shape}" fill="{col}" stroke="#173a0c" stroke-width="1" stroke-opacity="0.6"/>'
            f'<path d="M2 -1C8 -6 14 -7 {end - 3} -3" stroke="#fff" stroke-opacity="0.25" stroke-width="2" '
            'fill="none" stroke-linecap="round"/>'
            f'<path d="M1 0Q{end / 2} 1 {end} 0" stroke="#1f4a12" stroke-width="0.9" stroke-opacity="0.6" '
            'fill="none"/></g>')


def coil(x, y, ang, size, col, width=1.3, turns=1.5):
    pts = []
    r, a = 8 * size, 0.0
    while a < turns * 2 * math.pi:
        pts.append((math.cos(a) * r, math.sin(a) * r))
        a += 0.35
        r *= 0.92
    pts = [(-8 * size, 0)] + [(px, py) for px, py in pts]
    return (f'<path d="{d_of(pts)}" transform="translate({f(x)} {f(y)}) rotate({f(ang)})" '
            f'stroke="{col}" stroke-width="{f(width)}" fill="none" stroke-linecap="round"/>')


def draw(place, seed):
    P = PLACES[place]
    rnd = random.Random(seed)
    W, H = P['w'] + 2 * PAD, P['h'] + 2 * PAD
    edge = along([(x + PAD, y + PAD) for x, y in P['edge']])
    acc = [0.0]
    for a, b in zip(edge, edge[1:]):
        acc.append(acc[-1] + math.dist(a[:2], b[:2]))
    total = acc[-1]
    back, front, light = STEM

    shadows, bands, tucks, outs = [], [], [], []
    for k, (phase, width) in enumerate(((0.0, WIDTH), (math.pi * 0.9, WIDTH * 0.7))):
        # Across the bar: from just over the outer edge (-2) to BAR inside, and back behind it.
        run, runs = [], []
        for i, (x, y, (nx, ny)) in enumerate(edge):
            ph = 2 * math.pi * (acc[i] / PITCH + 0.18 * math.sin(acc[i] / 53)) + phase
            u = -2 + (BAR + 2) * (1 - math.cos(ph)) / 2
            # The front pass runs from the outer edge in; the way back is behind the wood.
            seen = math.sin(ph) > -0.05
            p = (x + nx * u, y + ny * u)
            if seen:
                run.append(p)
            elif run:
                runs.append(run)
                run = []
        if run:
            runs.append(run)
        for r in runs:
            if len(r) < 2:
                continue
            d = d_of(r)
            shadows.append(f'<path d="{d}" stroke="#000" stroke-opacity="0.28" stroke-width="{f(width + 2)}" '
                           'fill="none" stroke-linecap="round" transform="translate(1.5 2.5)"/>')
            bands.append(f'<path d="{d}" stroke="#1d3a0c" stroke-width="{f(width + 1.6)}" fill="none" '
                         'stroke-linecap="round"/>'
                         f'<path d="{d}" stroke="{front if k == 0 else back}" stroke-width="{f(width)}" '
                         'fill="none" stroke-linecap="round"/>'
                         f'<path d="{d}" stroke="{light}" stroke-width="{f(max(0.8, width * 0.3))}" '
                         'fill="none" stroke-linecap="round" transform="translate(-0.4 -0.6)"/>')
            # Where it goes behind the wood: a darker end, as if in the shade of the plank.
            tx, ty = r[-1]
            tucks.append(f'<circle cx="{f(tx)}" cy="{f(ty)}" r="{f(width * 0.55)}" fill="#1d3a0c" '
                         'fill-opacity="0.7"/>')
            # Over the outer edge: the bend round the bar, a lit dot.
            ox, oy = r[0]
            outs.append(f'<circle cx="{f(ox)}" cy="{f(oy)}" r="{f(width * 0.4)}" fill="{light}" '
                        'fill-opacity="0.8"/>')

    # Small leaves growing out over the outer edge, now and then a curl.
    leaves, curls = [], []
    s = rnd.uniform(4, 12)
    while s < total - 6:
        i = min(range(len(acc)), key=lambda j: abs(acc[j] - s))
        x, y, (nx, ny) = edge[i]
        out_ang = math.degrees(math.atan2(-ny, -nx))  # pointing away from the frame
        for _ in range(rnd.randint(1, 2)):
            leaves.append(leaf(x - nx * 1.5, y - ny * 1.5, out_ang + rnd.uniform(-55, 55),
                               rnd.uniform(0.48, 0.62), rnd.choice(GREENS), rnd.choice(['heart', 'heart', 'long'])))
        if rnd.random() < 0.18:
            curls.append(coil(x - nx * 3, y - ny * 3, out_ang + rnd.choice([-40, 40]), 0.7, front))
        s += PITCH * rnd.uniform(1.1, 2.0)
    # Both ends finish in a curl.
    for i in (0, len(edge) - 1):
        x, y, (nx, ny) = edge[i]
        curls.append(coil(x - nx * 2, y - ny * 2, math.degrees(math.atan2(-ny, -nx)) + 30, 0.8, front, 1.6))

    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
            + ''.join(shadows + bands + tucks + outs + curls + leaves) + '</svg>\n')


def main():
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if old.startswith('ui-vine-'):
            os.remove(os.path.join(OUT, old))
    for j, place in enumerate(PLACES):
        with open(os.path.join(OUT, f'ui-vine-{place}.svg'), 'w') as fh:
            fh.write(draw(place, seed=17 * j + 5))
    print('ui vines written to', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
