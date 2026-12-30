#!/usr/bin/env python3
"""UI vines (лианы для интерфейса): still pictures drawn once, never animated.

    python3 scripts/ui-vines.py            # writes src/assets/ui/ui-vine-<place>.svg

A thin green liana as in the wild, not wire: it comes from behind the board, winds two or three
uneven turns round the frame's edge (each turn a loop over the face that goes round the edge and
behind the plank), then lies loosely along the frame and thins out to its tip. The stem is drawn
round (shadow, dark rim, its colour, a lit side, a gloss), thick at the base and thin at the
tip; leaves of different sizes grow in small clusters, a side shoot curls off. The family chose:
thin and green, no flowers, small leaves, a few turns, nothing hanging down.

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

PAD = 24
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'ui')

RIM, BASE, LIT, GLOSS = '#1c3a0b', '#3d7a22', '#69ab3c', '#c2e88a'
GREENS = ['#4a9530', '#5aa83a', '#3c8626', '#6cb646', '#579f34']
STEP = 0.7

# The frame's outer edge as a line (the frame lies on the right-hand side of the direction), the
# base of the vine (where it comes from behind the board), where the turns start and how many, and
# where the tip ends — all as distances along the edge.
PLACES = {
    'corner': dict(w=260, h=280, edge=[(260, 20), (26, 20), (26, 272)],
                   base=380, turns_at=300, turns=3, tip=46),
    'corner2': dict(w=170, h=180, edge=[(170, 20), (26, 20), (26, 170)],
                    base=270, turns_at=200, turns=2, tip=40),
    'board': dict(w=64, h=250, edge=[(40, 236), (40, 12)],
                  base=0, turns_at=26, turns=2, tip=205),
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


HEART = 'M0 0C2 -8 12 -12 19 -7C25 -2 23 7 16 9C10 11 4 6 0 0Z'
LONG = 'M0 0C6 -6 17 -7 25 0C17 7 6 6 0 0Z'


def leaf(x, y, ang, size, col, kind):
    shape = HEART if kind == 'heart' else LONG
    end = 18 if kind == 'heart' else 22
    return (f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)}) scale({f(size)})">'
            f'<path d="{shape}" fill="#000" fill-opacity="0.22" transform="translate(1.6 2.6)"/>'
            f'<path d="M-5 0L1 0" stroke="{BASE}" stroke-width="1.8" stroke-linecap="round"/>'
            f'<path d="{shape}" fill="{col}" stroke="#163509" stroke-width="1" stroke-opacity="0.65"/>'
            f'<path d="M3 -1C8 -6 14 -7 {end - 3} -3" stroke="#fff" stroke-opacity="0.28" '
            'stroke-width="2.4" fill="none" stroke-linecap="round"/>'
            f'<path d="M1 0Q{end / 2} 1.5 {end} 0" stroke="#1f4a12" stroke-width="0.9" '
            'stroke-opacity="0.55" fill="none"/></g>')


def draw(place, seed):
    P = PLACES[place]
    rnd = random.Random(seed)
    W, H = P['w'] + 2 * PAD, P['h'] + 2 * PAD
    edge = along([(x + PAD, y + PAD) for x, y in P['edge']])

    def at(s, u):
        i = max(0, min(len(edge) - 1, int(round(s / STEP))))
        x, y, (nx, ny) = edge[i]
        return x + nx * u, y + ny * u, (nx, ny)

    base, tip = P['base'], P['tip']
    way = 1 if tip > base else -1
    length = abs(tip - base)

    def thick(s):  # thick at the base, thin at the tip
        k = abs(s - base) / length
        return 5.2 - 3.0 * k

    # The vine as (s, u) runs; u = how far onto the frame's face, < 0 means round the edge.
    runs = []
    # From behind the board onto the face, then loosely along it to where the turns start.
    loose = []
    s = base
    while (s - P['turns_at']) * way < 0:
        k = abs(s - base) / max(1, abs(P['turns_at'] - base))
        u = -3 + min(1, k * 3) * (9 + 2.5 * math.sin(s / 13 + 1))
        loose.append((s, u))
        s += way * 1.5
    runs.append(loose)
    # Two or three uneven turns round the edge: a loop over the face, round the edge, behind.
    for t in range(P['turns']):
        span = rnd.uniform(22, 30)
        depth = rnd.uniform(11, 16)
        loop = []
        for k in range(int(span / 1.2) + 1):
            q = k / int(span / 1.2)
            # Skewed: it climbs onto the face fast and comes back slowly.
            loop.append((s + way * span * q, -3 + (depth + 3) * math.sin(math.pi * q ** 0.8)))
        runs.append(loop)
        s += way * (span + rnd.uniform(7, 11))  # the part behind the plank is not seen
    # Out again and loosely along the frame to the thin tip, wandering a little.
    trail = []
    wob = rnd.uniform(0, 6)
    start = s
    while (tip - s) * way > 0:
        k = abs(s - start) / max(1, abs(tip - start))
        u = -3 + min(1, k * 4) * (8 + 3 * math.sin(s / 17 + wob) + 1.5 * math.sin(s / 7.3))
        trail.append((s, u))
        s += way * 1.5
    runs.append(trail)

    # The round stem: every layer of every run together, so the runs join without seams.
    def layer(color, scale, dx, dy, opacity=1.0, extra=0.0):
        out = []
        for run in runs:
            for a, b in zip(run, run[1:]):
                x1, y1, _ = at(*a)
                x2, y2, _ = at(*b)
                w = thick(a[0]) * scale + extra
                out.append(f'<path d="M{f(x1 + dx)} {f(y1 + dy)}L{f(x2 + dx)} {f(y2 + dy)}" '
                           f'stroke-width="{f(w)}"/>')
        return (f'<g stroke="{color}" stroke-opacity="{opacity}" stroke-linecap="round" fill="none">'
                + ''.join(out) + '</g>')

    stem = [layer('#000', 1, 2, 3, 0.25, 1.5), layer(RIM, 1, 0, 0, 1, 1.8), layer(BASE, 1, 0, 0),
            layer(LIT, 0.55, -0.6, -0.8), layer(GLOSS, 0.2, -1.0, -1.3, 0.85)]
    # Where each turn goes round the edge: the stem's own side, darker.
    edges = []
    for run in runs[1:-1]:
        for s0, _ in (run[0], run[-1]):
            x1, y1, _ = at(s0, -3)
            x2, y2, _ = at(s0, -4.5)
            edges.append(f'<path d="M{f(x1)} {f(y1)}L{f(x2)} {f(y2)}" stroke="{RIM}" '
                         f'stroke-width="{f(thick(s0) + 1)}" stroke-linecap="round"/>')

    # Leaves: small clusters at uneven places, different sizes, leaning out and along.
    leaves = []
    s = base + way * rnd.uniform(18, 30)
    while (tip - s) * way > 8:
        x, y, (nx, ny) = at(s, 6)
        out_ang = math.degrees(math.atan2(-ny, -nx))
        grow = 0.75 + 0.35 * (1 - abs(s - base) / length)
        for _ in range(rnd.choice([1, 1, 2, 2, 3])):
            lean = rnd.uniform(-70, 70) + (30 * way if rnd.random() < 0.5 else 0)
            leaves.append(leaf(x + rnd.uniform(-2, 2), y + rnd.uniform(-2, 2), out_ang + lean,
                               rnd.uniform(0.42, 0.78) * grow, rnd.choice(GREENS),
                               rnd.choice(['heart', 'heart', 'long'])))
        s += way * rnd.uniform(16, 38)
    # A side shoot from the trail: a thin curl with a leaf.
    s = tip - way * length * rnd.uniform(0.25, 0.4)
    x, y, (nx, ny) = at(s, 7)
    out_ang = math.atan2(-ny, -nx) + way * 0.6
    pts, r, a = [], 13.0, 0.0
    while a < 2.4 * math.pi:
        pts.append((x + math.cos(out_ang) * (1 - math.cos(a)) * r * 0.5 - math.sin(out_ang) * math.sin(a) * r * 0.5,
                    y + math.sin(out_ang) * (1 - math.cos(a)) * r * 0.5 + math.cos(out_ang) * math.sin(a) * r * 0.5))
        a += 0.3
        r *= 0.9
    shoot = (f'<path d="{d_of(pts)}" stroke="{RIM}" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
             f'<path d="{d_of(pts)}" stroke="{LIT}" stroke-width="1.3" fill="none" stroke-linecap="round"/>')
    # The tip ends in a small curl.
    x, y, (nx, ny) = at(tip, 6)
    ang = math.atan2(0, way) if abs(nx) < 0.5 else math.atan2(way, 0)
    tp, r, a = [], 7.0, 0.0
    while a < 1.6 * 2 * math.pi:
        tp.append((x + math.cos(ang + a) * r, y + math.sin(ang + a) * r))
        a += 0.35
        r *= 0.9
    curl = f'<path d="{d_of([(x, y)] + tp)}" stroke="{BASE}" stroke-width="1.6" fill="none" stroke-linecap="round"/>'

    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
            + ''.join(edges + stem) + shoot + curl + ''.join(leaves) + '</svg>\n')


def main():
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if old.startswith('ui-vine-'):
            os.remove(os.path.join(OUT, old))
    for j, place in enumerate(PLACES):
        with open(os.path.join(OUT, f'ui-vine-{place}.svg'), 'w') as fh:
            fh.write(draw(place, seed=17 * j + 11))
    print('ui vines written to', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
