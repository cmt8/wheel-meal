"""Draws the two reviewer chibis in the same sticker style as Kara: thick ink outlines, flat candy fills, white sticker edge."""
INK = '#2B1B4A'
SW = 7

def el(tag, fill=None, stroke=INK, sw=SW, **a):
    attrs = ' '.join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
    f = f' fill="{fill}"' if fill is not None else ' fill="none"'
    s = f' stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"' if stroke else ''
    return f'<{tag} {attrs}{f}{s}/>'

def path(d, fill=None, **k): return el('path', fill, d=d, **k)
def ell(cx, cy, rx, ry, fill=None, **k): return el('ellipse', fill, cx=cx, cy=cy, rx=rx, ry=ry, **k)
def rect(x, y, w, h, rx, fill=None, **k): return el('rect', fill, x=x, y=y, width=w, height=h, rx=rx, **k)

def eye(cx, cy, iris):
    return ''.join([
        ell(cx, cy, 17, 22, INK, stroke=None),
        ell(cx, cy + 4, 12, 15, iris, stroke=None),
        ell(cx, cy + 6, 6, 8, INK, stroke=None),
        ell(cx - 6, cy - 9, 6.5, 6.5, '#fff', stroke=None),
        ell(cx + 6, cy + 10, 3, 3, '#fff', stroke=None),
    ])

def blush():
    return (ell(126, 214, 15, 8, '#FF7EB6', stroke=None, opacity=0.55) +
            ell(274, 214, 15, 8, '#FF7EB6', stroke=None, opacity=0.55))

def burger(x, y, s=1.0, rot=0):
    g = [
        path('M -30 6 Q -30 22 -18 22 L 18 22 Q 30 22 30 6 Z', '#F2B45A'),
        path('M -32 2 L 32 2 L 32 8 L -32 8 Z', '#7A4A2A'),
        path('M -35 -2 Q -26 6 -17 -2 Q -8 6 0 -2 Q 9 6 17 -2 Q 26 6 35 -2 L 33 -6 L -33 -6 Z', '#9BE8C4'),
        path('M -32 -6 Q -32 -34 0 -34 Q 32 -34 32 -6 Z', '#F2B45A'),
        ell(-10, -22, 2.4, 1.6, '#FFF6D8', stroke=None), ell(6, -26, 2.4, 1.6, '#FFF6D8', stroke=None), ell(16, -16, 2.4, 1.6, '#FFF6D8', stroke=None),
    ]
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({s})">' + ''.join(g) + '</g>'

def cup(x, y, s=1.0, rot=0):
    g = [
        path('M 4 -34 L 12 -62', None, sw=6),
        path('M 4 -34 L 12 -62', None, stroke='#FF7EB6', sw=3),
        path('M -20 -26 L 20 -26 L 15 30 L -15 30 Z', '#fff'),
        path('M -18.5 -8 L 18.5 -8 L 17 8 L -17 8 Z', '#FF7EB6', sw=0, stroke=None),
        path('M -20 -26 L 20 -26 L 15 30 L -15 30 Z', None),
        rect(-24, -36, 48, 11, 5, '#FFE66D'),
    ]
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({s})">' + ''.join(g) + '</g>'

def sparkle(x, y, s, fill='#FFE66D'):
    d = f'M {x} {y-14*s} Q {x+3*s} {y-3*s} {x+14*s} {y} Q {x+3*s} {y+3*s} {x} {y+14*s} Q {x-3*s} {y+3*s} {x-14*s} {y} Q {x-3*s} {y-3*s} {x} {y-14*s} Z'
    return path(d, fill, sw=5)

def wrap(title, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 450" width="200" height="225"><title>{title}</title>'
            '<defs><filter id="st" x="-10%" y="-10%" width="120%" height="120%">'
            '<feGaussianBlur in="SourceAlpha" stdDeviation="6"/>'
            '<feComponentTransfer><feFuncA type="linear" slope="40" intercept="-3"/></feComponentTransfer>'
            '<feFlood flood-color="#fff" result="w"/><feComposite in="w" in2="SourceGraphic" operator="in"/>'
            '</filter></defs>'
            '<g id="art-def" style="display:none"></g>'
            f'<g filter="url(#st2)">{""}</g>'
            f'<g>{body}</g></svg>')

def sticker(title, body):
    # White sticker edge: blurred alpha pushed to solid white, drawn under the art.
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 400 450" width="200" height="225"><title>{title}</title>'
            '<defs><filter id="edge" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">'
            '<feGaussianBlur in="SourceAlpha" stdDeviation="6" result="b"/>'
            '<feComponentTransfer in="b" result="a"><feFuncA type="linear" slope="40" intercept="-3"/></feComponentTransfer>'
            '<feFlood flood-color="#ffffff"/><feComposite in2="a" operator="in" result="white"/>'
            '<feMerge><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge>'
            '</filter></defs>'
            f'<g filter="url(#edge)">{body}</g></svg>')

def legs(trouser, shoe):
    return ''.join([
        rect(166, 348, 30, 58, 11, trouser), rect(204, 348, 30, 58, 11, trouser),
        path('M 160 404 Q 160 392 180 392 L 196 392 Q 200 392 200 404 Q 200 414 190 414 L 168 414 Q 160 414 160 404 Z', shoe),
        path('M 200 404 Q 200 392 204 392 L 220 392 Q 240 392 240 404 Q 240 414 232 414 L 210 414 Q 200 414 200 404 Z', shoe),
    ])

def head(skin):
    return ''.join([
        ell(94, 182, 16, 19, skin), ell(306, 182, 16, 19, skin),
        ell(200, 168, 108, 98, skin),
    ])

def blobs(circles, fill):
    """A fluffy mass: every blob outlined, then filled again so only the outer outline shows."""
    out = ''.join(ell(x, y, r, r, fill) for x, y, r in circles)
    out += ''.join(ell(x, y, r - SW / 2 + 0.5, r - SW / 2 + 0.5, fill, stroke=None) for x, y, r in circles)
    return out

def wrapped_sandwich(x, y, s=1.0, rot=0):
    g = [
        path('M -34 -14 Q -6 -34 30 -20 Q 44 -8 40 12 Q 10 30 -26 22 Q -44 10 -34 -14 Z', '#FFE9B0'),
        path('M -24 -8 Q -4 -20 20 -12', None, stroke='#F08A3C', sw=4),
        path('M -26 4 Q -2 -8 30 0', None, stroke='#F08A3C', sw=4),
        path('M -18 14 Q 6 4 30 12', None, stroke='#F08A3C', sw=4),
    ]
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({s})">' + ''.join(g) + '</g>'

def big_cup(x, y, s=1.0, rot=0):
    g = [
        path('M -22 -34 L 22 -34 L 16 40 L -16 40 Z', '#FFFDF4'),
        path('M -9 -6 Q 0 -18 9 -6 L 9 12 L -9 12 Z', '#E9E4F5', stroke=None),
        rect(-26, -44, 52, 12, 5, '#fff'),
    ]
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({s})">' + ''.join(g) + '</g>'

def burrito(x, y, s=1.0, rot=0):
    g = [
        path('M -40 -8 Q -40 -18 -28 -18 L 28 -18 Q 40 -18 40 -4 Q 40 14 28 14 L -28 14 Q -40 14 -40 -8 Z', '#FBEBC8'),
        path('M -22 -10 Q -14 -4 -20 4', None, stroke='#C98B4A', sw=4),
        path('M 2 -12 Q 10 -4 2 6', None, stroke='#C98B4A', sw=4),
        path('M 22 -8 Q 28 0 22 6', None, stroke='#C98B4A', sw=4),
    ]
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({s})">' + ''.join(g) + '</g>'

# ---------------- Reviewbrah ----------------
def reviewbrah():
    skin, hair, suit, suit_d = '#FFE6D6', '#33242B', '#3A3D6E', '#2B2D55'
    b = []
    b.append(legs(suit_d, '#2B1B4A'))
    # Dark jacket, a little too big for him.
    b.append(path('M 136 272 Q 200 250 264 272 L 274 360 Q 200 376 126 360 Z', suit))
    # Pale shirt and a grey patterned tie.
    b.append(path('M 176 262 L 224 262 L 200 324 Z', '#F4F2F8'))
    b.append(path('M 191 268 L 209 268 L 205 280 L 195 280 Z', '#9A96B4', sw=5))
    b.append(path('M 195 280 L 205 280 L 212 320 L 200 334 L 188 320 Z', '#9A96B4', sw=5))
    for dx, dy in [(0, 292), (-4, 304), (4, 306), (0, 318)]:
        b.append(ell(200 + dx, dy, 2.2, 2.2, '#F4F2F8', stroke=None))
    # Lapels.
    b.append(path('M 176 262 L 158 270 L 174 308 L 200 324 Z', suit_d, sw=6))
    b.append(path('M 224 262 L 242 270 L 226 308 L 200 324 Z', suit_d, sw=6))
    b.append(ell(200, 348, 4, 4, INK, stroke=None))
    # Left arm (viewer's left) holds a soda at his side.
    b.append(path('M 140 276 Q 110 296 106 334 Q 106 348 120 348 Q 132 348 134 334 Q 138 312 150 300 Z', suit))
    b.append(cup(110, 352, 0.82, -6))
    b.append(ell(119, 346, 12, 11, skin))
    # Head.
    b.append(head(skin))
    # Dark hair, slicked flat and parted, with a high hairline.
    b.append(path('M 92 178 Q 80 62 200 60 Q 320 62 308 178 Q 306 124 252 100 Q 210 86 180 96 Q 128 104 104 152 Q 96 162 92 178 Z', hair))
    b.append(path('M 180 96 Q 180 78 188 62', None, stroke='#FFE6D6', sw=3.5))
    b.append(path('M 160 92 Q 124 104 108 136', None, stroke='#5A4650', sw=4))
    b.append(path('M 216 80 Q 266 88 292 126', None, stroke='#5A4650', sw=4))
    b.append(path('M 236 74 Q 276 80 298 108', None, stroke='#5A4650', sw=3))
    # Face: calm, polite.
    b.append(eye(160, 186, '#8E9A86') + eye(240, 186, '#8E9A86'))
    b.append(path('M 138 154 Q 158 148 178 154', None, sw=4.5))
    b.append(path('M 222 154 Q 242 148 262 154', None, sw=4.5))
    b.append(blush())
    b.append(path('M 186 228 Q 200 237 214 228', None, sw=5))
    # Right arm (viewer's right) raised, presenting a wrapped sandwich. Drawn last so it sits in front of his cheek.
    b.append(path('M 256 282 Q 302 300 328 278 Q 338 266 328 256 Q 316 248 306 260 Q 292 272 264 266 Z', suit))
    b.append(wrapped_sandwich(338, 226, 0.95, -14))
    b.append(ell(324, 258, 12, 11, skin))
    b.append(sparkle(366, 150, 0.9))
    b.append(sparkle(60, 250, 0.6, '#FF7EB6'))
    return sticker('Reviewbrah, drawn as a chibi', ''.join(b))

# ---------------- Wayne ----------------
def wayne():
    skin, hair, tee, tee_d = '#F7D4B2', '#2E2238', '#34406E', '#283258'
    b = []
    b.append(legs('#5A5F9E', '#fff'))
    # Dark tee.
    b.append(path('M 138 274 Q 200 256 262 274 L 270 360 Q 200 376 130 360 Z', tee))
    b.append(path('M 180 264 Q 200 282 220 264', None, sw=5))
    # Seat belt across the chest: he reviews from the driver's seat.
    b.append(path('M 238 264 L 258 272 L 168 368 L 148 364 Z', '#8A86A6', sw=6))
    # Viewer's right arm holds a burrito in front of him.
    b.append(path('M 260 280 Q 290 300 278 328 Q 264 344 232 326 L 222 306 Q 244 312 248 298 Z', tee))
    b.append(path('M 250 296 L 262 318', None, stroke=skin, sw=0))
    b.append(burrito(216, 326, 0.95, -8))
    b.append(ell(246, 326, 13, 12, skin))
    # Head.
    b.append(head(skin))
    # Thick, messy hair with a wavy fringe down to the brows.
    b.append(path('M 90 184 Q 76 152 90 128 Q 80 98 108 86 Q 112 58 146 60 Q 162 34 194 48 Q 216 28 242 48 '
                  'Q 274 40 286 72 Q 316 80 310 114 Q 328 144 310 186 '
                  'Q 304 162 290 150 Q 282 168 264 154 Q 254 170 238 152 Q 222 170 206 154 Q 190 172 174 154 '
                  'Q 158 170 142 154 Q 126 168 112 152 Q 100 164 90 184 Z', hair))
    for d in ['M 130 92 Q 146 76 168 82', 'M 190 62 Q 212 54 232 66', 'M 252 78 Q 276 84 286 106',
              'M 106 124 Q 112 108 126 104', 'M 160 118 Q 178 104 200 114', 'M 222 112 Q 244 104 262 120',
              'M 282 128 Q 294 138 296 152']:
        b.append(path(d, None, stroke='#5E4C72', sw=4))
    # Face: wide eyes and a big open mouth, mid-review.
    b.append(eye(160, 190, '#5A3A22') + eye(240, 190, '#5A3A22'))
    b.append(blush())
    b.append(path('M 176 224 Q 200 220 224 224 Q 222 252 200 252 Q 178 252 176 224 Z', '#C4405E', sw=5))
    b.append(path('M 182 226 L 218 226 L 216 233 L 184 233 Z', '#fff', stroke=None))
    # Viewer's left arm lifts his drink up to the camera. Drawn last so it sits in front.
    b.append(path('M 142 280 Q 104 290 90 262 Q 84 248 94 240 Q 106 234 114 248 Q 122 262 150 264 Z', tee))
    b.append(big_cup(78, 204, 0.95, -8))
    b.append(ell(92, 240, 13, 12, skin))
    b.append(sparkle(346, 250, 0.8))
    b.append(sparkle(40, 136, 0.6, '#9BE8C4'))
    return sticker('Wayne Dang, drawn as a chibi', ''.join(b))

open('chibi_reviewbrah.svg', 'w').write(reviewbrah())
open('chibi_wayne.svg', 'w').write(wayne())
