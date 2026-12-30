#!/usr/bin/env python3
"""UI vines (лианы для интерфейса): still pictures drawn once, never animated.

    python3 scripts/ui-vines.py            # writes src/assets/ui/ui-vine-<look>-<place>.svg

A liana, not a twig: two or three woody strands twist round each other (each piece of a strand
is drawn in depth order, so they really go over and under), the vine is wrapped round the
frame at a few points and sags in loops between them, leaves grow in clusters at the knots,
thin aerial roots hang down, and the end curls.

Looks: twist (two thin green-brown strands), woody (three thick brown strands, big leaves),
bloom (two strands with flower clusters). Places (CSS pixels without the PAD margin all round;
CSS places the picture):
- corner: wrapped along a window's top edge, round its top left corner, then hanging down;
- corner2: a shorter one for the top right corner (mirrored by CSS);
- board: wrapped round the bottom right corner of the resource board, hanging down.
Nothing goes on the minimap's ring: its edge is for the far places' signs.
"""

import math
import os
import random

PAD = 24
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'ui')

LOOKS = {
    'twist': dict(strands=2, width=3.0, twist=78, bark=('#4b5a26', '#7f9446', '#a9bd6a'),
                  knot=46, leaves=(2, 3), leaf=0.95, flowers=0.0, roots=2,
                  greens=['#4f9a30', '#62ad3c', '#3f8526']),
    'woody': dict(strands=3, width=3.8, twist=92, bark=('#4a3018', '#7a5530', '#a98458'),
                  knot=52, leaves=(2, 4), leaf=1.2, flowers=0.0, roots=3,
                  greens=['#3d8a2a', '#4f9c31', '#2f7424', '#5aa83a']),
    'bloom': dict(strands=2, width=3.2, twist=80, bark=('#4d4a22', '#86894a', '#b3b878'),
                  knot=40, leaves=(1, 3), leaf=0.95, flowers=0.6, roots=1,
                  greens=['#5aa83a', '#6db847', '#4b962f'],
                  petals=['#ff8fc0', '#ffd24a', '#ffffff', '#c9a7ff']),
}

# Each place: the attach points (where the vine is wrapped round the frame) and how far the vine
# sags between them; after the last one, the free hanging part.
PLACES = {
    'corner': dict(w=240, h=280, wraps=[(240, 22), (172, 22), (100, 22), (30, 26), (26, 92)],
                   sag=13, hang=[(32, 140), (22, 190), (30, 236), (26, 272)]),
    'corner2': dict(w=150, h=170, wraps=[(150, 22), (84, 22), (26, 26)],
                    sag=11, hang=[(30, 74), (22, 118), (28, 162)]),
    'board': dict(w=70, h=200, wraps=[(16, 4)], sag=0,
                  hang=[(24, 44), (14, 86), (24, 128), (16, 168), (22, 196)]),
}


def catmull(pts, step=2.0):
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


def d_of(pts):
    return 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in pts)


HEART = 'M0 0C2 -8 12 -12 19 -7C25 -2 23 7 16 9C10 11 4 6 0 0Z'
LONG = 'M0 0C6 -6 17 -7 25 0C17 7 6 6 0 0Z'


def leaf(x, y, ang, size, col, kind):
    shape = HEART if kind == 'heart' else LONG
    end = 18 if kind == 'heart' else 22
    return (f'<g transform="translate({f(x)} {f(y)}) rotate({f(ang)}) scale({f(size)})">'
            f'<path d="M-5 0L1 0" stroke="#3a4a1a" stroke-width="1.4" stroke-linecap="round"/>'
            f'<path d="{shape}" fill="{col}" stroke="#173a0c" stroke-width="0.9" stroke-opacity="0.6"/>'
            f'<path d="M2 -1C8 -6 14 -7 {end - 3} -3" stroke="#fff" stroke-opacity="0.22" stroke-width="2" '
            'fill="none" stroke-linecap="round"/>'
            f'<path d="M1 0Q{end / 2} 1 {end} 0M{f(end * 0.35)} 0l4 -4M{f(end * 0.35)} 0l4 4'
            f'M{f(end * 0.62)} 0l3 -3M{f(end * 0.62)} 0l3 3" stroke="#1f4a12" stroke-width="0.8" '
            'stroke-opacity="0.6" fill="none"/></g>')


def flower(x, y, size, col, rnd):
    r = 4.4 * size
    rot = rnd.uniform(0, 72)
    out = [f'<g transform="translate({f(x)} {f(y)}) rotate({f(rot)})">']
    for k in range(5):
        out.append(f'<ellipse cx="{f(r)}" cy="0" rx="{f(r * 0.8)}" ry="{f(r * 0.55)}" '
                   f'transform="rotate({k * 72})" fill="{col}" stroke="#7a3550" stroke-width="0.5" '
                   'stroke-opacity="0.45"/>')
    out.append(f'<circle r="{f(r * 0.5)}" fill="#ffc93a" stroke="#b5741a" stroke-width="0.6"/></g>')
    return ''.join(out)


def coil(x, y, ang, size, col, width=1.4, turns=1.6):
    """A tendril curling in on itself."""
    pts = []
    r, a = 10 * size, 0.0
    while a < turns * 2 * math.pi:
        pts.append((math.cos(a) * r - 10 * size, math.sin(a) * r))
        a += 0.35
        r *= 0.93
    pts = [(0, 0)] + [(px + 10 * size, py) for px, py in pts]
    return (f'<path d="{d_of(pts)}" transform="translate({f(x)} {f(y)}) rotate({f(ang)})" '
            f'stroke="{col}" stroke-width="{f(width)}" fill="none" stroke-linecap="round" '
            'stroke-linejoin="round"/>')


def draw(look, place, seed):
    L, P = LOOKS[look], PLACES[place]
    rnd = random.Random(seed)
    W, H = P['w'] + 2 * PAD, P['h'] + 2 * PAD

    def sh(p):
        return p[0] + PAD, p[1] + PAD

    # The vine's middle line: sagging loops between the wraps, then hanging free.
    wraps = [sh(p) for p in P['wraps']]
    guide = []
    for a, b in zip(wraps, wraps[1:]):
        guide.append(a)
        if abs(b[0] - a[0]) > abs(b[1] - a[1]):
            guide.append(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + P['sag'] * rnd.uniform(0.8, 1.2)))
        else:
            guide.append(((a[0] + b[0]) / 2 + P['sag'] * 0.6, (a[1] + b[1]) / 2))
    guide.append(wraps[-1])
    guide += [sh(p) for p in P['hang']]
    line = catmull(guide)
    acc = [0.0]
    for a, b in zip(line, line[1:]):
        acc.append(acc[-1] + math.dist(a, b))
    total = acc[-1]

    def frame(i):
        a = line[max(0, i - 1)]
        b = line[min(len(line) - 1, i + 1)]
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        return ang, (-math.sin(ang), math.cos(ang))

    dark, mid, light = L['bark']
    K, wid = L['strands'], L['width']
    spread = wid * (1.25 if K == 2 else 1.35)
    # The strands. Each is cut where it passes from behind the others to in front of them: all
    # the stretches behind are drawn first, then those in front, so they cross over and under.
    back, front = [], []
    for k in range(K):
        run, side = [], None
        for i, (x, y) in enumerate(line):
            s = acc[i]
            ph = 2 * math.pi * s / L['twist'] + 2 * math.pi * k / K
            thin = 1.0 - 0.45 * (s / total)  # thinner towards the end
            _, (nx, ny) = frame(i)
            o = math.sin(ph) * spread * thin
            p = (x + nx * o, y + ny * o)
            now = math.cos(ph) > 0
            if side is not None and now != side:
                run.append(p)
                (front if side else back).append((run, thin))
                run = [run[-2]] if len(run) > 1 else []
            run.append(p)
            side = now
        if len(run) > 1:
            (front if side else back).append((run, thin))
    body = []
    # The shadow on the wood: the whole vine once, offset and see-through (no blur).
    body.append(f'<path d="{d_of(line)}" stroke="#000" stroke-opacity="0.25" stroke-width="{f(wid * 2.6)}" '
                'fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(2 3)"/>')
    for runs, col, lit in ((back, dark, False), (front, mid, True)):
        for pts, thin in runs:
            w = wid * thin
            d = d_of(pts)
            body.append(f'<path d="{d}" stroke="#2a1a08" stroke-width="{f(w + 1.8)}" fill="none" '
                        'stroke-linecap="round" stroke-linejoin="round"/>')
            body.append(f'<path d="{d}" stroke="{col}" stroke-width="{f(w)}" fill="none" '
                        'stroke-linecap="round" stroke-linejoin="round"/>')
            if lit:
                body.append(f'<path d="{d}" stroke="{light}" stroke-width="{f(max(0.8, w * 0.3))}" '
                            'fill="none" stroke-linecap="round" transform="translate(-0.5 -0.7)"/>')

    # Wrapped round the frame: turns crossing the frame's edge.
    wraps_svg = []
    for wx, wy in (wraps[1:-1] if len(wraps) > 2 else wraps[:1]):
        for t in range(K):
            off = (t - (K - 1) / 2) * wid * 1.5
            band = (f'M{f(wx + off - 3)} {f(wy - wid * 1.6)}Q{f(wx + off + 2)} {f(wy - wid * 0.2)} '
                    f'{f(wx + off + 3)} {f(wy + wid * 1.6)}')
            wraps_svg.append(f'<path d="{band}" stroke="#2a1a08" stroke-width="{f(wid + 1.6)}" fill="none" '
                             'stroke-linecap="round"/>'
                             f'<path d="{band}" stroke="{mid}" stroke-width="{f(wid)}" fill="none" '
                             'stroke-linecap="round"/>'
                             f'<path d="{band}" stroke="{light}" stroke-width="1" fill="none" '
                             'stroke-linecap="round" transform="translate(-0.6 -0.4)"/>')

    def at(s):
        for i in range(1, len(acc)):
            if acc[i] >= s:
                ang, _ = frame(i)
                return line[i][0], line[i][1], math.degrees(ang)
        ang, _ = frame(len(line) - 1)
        return line[-1][0], line[-1][1], math.degrees(ang)

    leaves, extras, roots = [], [], []
    # Knots along the vine: a cluster of leaves hanging down (and flowers for "bloom").
    s = rnd.uniform(10, 22)
    while s < total - 10:
        x, y, _ = at(s)
        grow = 1.0 - 0.3 * (s / total)
        n = rnd.randint(*L['leaves'])
        for j in range(n):
            # Leaves droop: their direction leans towards straight down (90°).
            down = 90 + (j - (n - 1) / 2) * 38 + rnd.uniform(-12, 12)
            leaves.append(leaf(x + rnd.uniform(-2, 2), y + rnd.uniform(-1, 3), down,
                               L['leaf'] * rnd.uniform(0.8, 1.1) * grow, rnd.choice(L['greens']),
                               rnd.choice(['heart', 'heart', 'long'])))
        if rnd.random() < L['flowers']:
            for _ in range(rnd.randint(1, 3)):
                extras.append(flower(x + rnd.uniform(-7, 7), y + rnd.uniform(2, 12),
                                     rnd.uniform(0.85, 1.15) * grow, rnd.choice(L['petals']), rnd))
        elif rnd.random() < 0.35:
            extras.append(coil(x, y, rnd.choice([-60, 60, 200, -200]), rnd.uniform(0.6, 0.9), light, 1.3))
        s += L['knot'] * rnd.uniform(0.7, 1.3)
    # Aerial roots: thin strands hanging straight down from the loops.
    for _ in range(L['roots']):
        x, y, _ = at(total * rnd.uniform(0.12, 0.6))
        ln = rnd.uniform(18, 38)
        sway = rnd.uniform(-4, 4)
        roots.append(f'<path d="M{f(x)} {f(y)}q{f(sway)} {f(ln / 2)} {f(sway * 0.4)} {f(ln)}" stroke="{dark}" '
                     'stroke-width="1.3" fill="none" stroke-linecap="round" stroke-opacity="0.9"/>')
    # The end of the vine curls.
    x, y, ang = at(total)
    extras.append(coil(x, y, ang, 0.9, mid, wid * 0.5, 1.8))

    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
            + ''.join(roots + body + wraps_svg + leaves + extras) + '</svg>\n')


def main():
    os.makedirs(OUT, exist_ok=True)
    for old in os.listdir(OUT):
        if old.startswith('ui-vine-'):
            os.remove(os.path.join(OUT, old))
    for i, look in enumerate(LOOKS):
        for j, place in enumerate(PLACES):
            with open(os.path.join(OUT, f'ui-vine-{look}-{place}.svg'), 'w') as fh:
                fh.write(draw(look, place, seed=1000 * i + 17 * j + 5))
    print('ui vines written to', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
