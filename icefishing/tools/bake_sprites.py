"""Makes assets/baked/ out of assets/ and draws the sprites that have no picture.

The big pictures stay as they are. The game only loads the small ones: without
the purple rim, the black boxes and the lines between the frames.

    python3 tools/bake_sprites.py        (needs Pillow and numpy)
"""
import os
import random
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(HERE, 'assets'), os.path.join(HERE, 'assets', 'baked')
os.makedirs(OUT, exist_ok=True)


def save(img, name, colors=192):
    img.quantize(colors, method=Image.Quantize.FASTOCTREE, dither=0).save(os.path.join(OUT, name + '.png'), optimize=True)


# ---- pictures that exist

def clean(name, box=False, sheet=False):
    a = np.array(Image.open(os.path.join(SRC, name)).convert('RGBA')).astype(int)
    h, w = a.shape[:2]
    m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    if box == 'row':
        # What lies between the first and the last of the rim, on each row.
        rim = (m > 60) & (a[..., 0] > 100)
        for y in range(h):
            x = np.nonzero(rim[y])[0]
            if len(x) < 4: a[y, :, 3] = 0
            else: a[y, :x[0] + 1, 3] = a[y, x[-1]:, 3] = 0
    elif box == 'frame':
        # A frame with straight sides: all in it stays.
        rim = (m > 60) & (a[..., 0] > 100); xs, ys = np.nonzero(rim.sum(0) > 40)[0], np.nonzero(rim.sum(1) > 40)[0]
        a[:ys[0] + 6, :, 3] = a[ys[-1] - 5:, :, 3] = 0; a[:, :xs[0] + 6, 3] = a[:, xs[-1] - 5:, 3] = 0
    elif box:
        # From the edges in, up to the bright rim. The rim is made thicker for
        # this, or the fill would leak through its corners.
        def grow(x):
            y = x.copy()
            y[1:] |= x[:-1]; y[:-1] |= x[1:]; y[:, 1:] |= x[:, :-1]; y[:, :-1] |= x[:, 1:]
            return y
        rim = (m > 42) & (a[..., 0] > 80)
        for _ in range(4):
            rim = grow(rim)
        dark = a[..., :3].max(-1) < 105
        seen = np.zeros((h, w), bool)
        seen[0] = seen[-1] = True
        seen[:, 0] = seen[:, -1] = True
        while True:
            grown = seen | grow(seen) & ~rim & dark
            if (grown == seen).all():
                break
            seen = grown
        for _ in range(5):
            seen = grow(seen)
        a[seen, 3] = 0
    a[m > 28, 3] = 0
    a[a[..., 3] < 90, 3] = 0
    if sheet:
        # The lines lie at the edges of the frames.
        fw, fh = w / 3, h / 2
        for i in range(4):
            x = int(i * fw); a[:, max(0, x - 5):x + 6, 3] = 0
        for i in range(3):
            y = int(i * fh); a[max(0, y - 5):y + 6, :, 3] = 0
    a[a[..., 3] == 0] = 0
    return Image.fromarray(a.astype('uint8'))


def small(img, w, h):
    # Colours count as much as they are seen, or the edges turn dark.
    a = np.array(img).astype(float); a[..., :3] *= a[..., 3:] / 255
    chans = [Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS) for i in range(4)]
    b = np.stack([np.array(c) for c in chans], -1)
    al = np.clip(b[..., 3], 0, 255)
    b[..., :3] = np.where(al[..., None] > 0, b[..., :3] * 255 / np.maximum(al[..., None], 1), 0)
    b[..., 3] = np.where(al < 40, 0, al)
    return Image.fromarray(np.clip(b, 0, 255).astype('uint8'))


def recolor(img, f):
    a = np.array(img).astype(float)
    a[..., :3] = np.clip(f(a[..., 0], a[..., 1], a[..., 2]), 0, 255)
    return Image.fromarray(a.astype('uint8'))


def coat(tint, hat=None):
    def f(r, g, b):
        green = (g > r * 1.3) & (g > b * 1.3)
        orange = (r > 120) & (r > g * 1.45) & (b < 80) if hat else np.zeros_like(green)
        out = np.stack([r, g, b], -1)
        for where, c, v in ((green, tint, g / 200), (orange, hat, r / 210)):
            if c is not None:
                out[where] = (np.stack([v * c[0], v * c[1], v * c[2]], -1))[where]
        return out
    return f


ITEMS = ['item_axe', 'item_hammer', 'item_fishing_rod', 'item_ice_drill', 'item_scoop', 'item_flint_steel', 'item_tent', 'item_money', 'item_wood', 'item_raw_fish', 'item_cooked_fish', 'item_torch', 'item_torch_off', 'item_shovel', 'item_simple_bridge', 'pickaxe', 'item_rock', 'anvil', 'item_chest', 'shotgun', 'hide', 'chest', 'tombstone', 'campfire_on', 'campfire_off', 'campfire_blue_on', 'campfire_blue_off', 'elevator', 'fishing_hole']
BIG = {'tree': 320, 'rock': 256, 'shop': 448, 'repair_shop': 448, 'gate_open': 384, 'gate_closed': 384}
SHEETS = {'player_idle': 384, 'player_walk': 384, 'zombie': 384, 'polar_bear': 480, 'campfire_anim': 384, 'campfire_blue_anim': 384}


def old():
    for n in ITEMS:
        i = clean(n + '.png', box={'chest': 1, 'item_chest': 1, 'hide': 'frame', 'tombstone': 'row'}.get(n))
        save(small(i, 160, round(160 * i.height / i.width)), n)
    for n, w in BIG.items():
        i = clean(n + '.png'); save(small(i, w, round(w * i.height / i.width)), n)
    for n, w in SHEETS.items():
        i = small(clean(n + '.png', sheet=True), w, w); save(i, n)
        if n.startswith('player'):
            for k, (c, hat) in enumerate([((215, 60, 50), (70, 120, 200)), ((60, 120, 230), (235, 225, 210)), ((235, 180, 50), (150, 60, 150)), ((130, 90, 60), (90, 130, 80)), ((150, 80, 170), (220, 190, 90)), ((95, 110, 125), (190, 60, 60))]):
                save(recolor(i, coat(c, hat)), f'{n}_{k + 1}')
        if n == 'zombie':
            bone = lambda r, g, b: np.stack([(r + g + b) / 3 * 1.55 + 22, (r + g + b) / 3 * 1.5 + 18, (r + g + b) / 3 * 1.3 + 10], -1)
            save(recolor(i, bone), 'skeleton')
            king = recolor(i, lambda r, g, b: np.stack([(r + g + b) / 3 * .6, (r + g + b) / 3 * 1.05 + 10, (r + g + b) / 3 * 1.7 + 30], -1))
            d = ImageDraw.Draw(king)
            for f in range(6):
                fr = king.crop((f % 3 * 128, f // 3 * 192, f % 3 * 128 + 128, f // 3 * 192 + 192)); a = np.array(fr)[..., 3] > 100
                y = np.argmax(a.sum(1) > 6); xs = np.nonzero(a[y + 8])[0]; x0, x1 = xs.min() - 3 + f % 3 * 128, xs.max() + 3 + f % 3 * 128; y += f // 3 * 192 + 8; y = max(y, f // 3 * 192 + 22)
                m = (x0 + x1) / 2
                pts = [(x0, y), (x0 - 4, y - 18), (x0 + (m - x0) / 2, y - 8), (m, y - 22), (m + (x1 - m) / 2, y - 8), (x1 + 4, y - 18), (x1, y)]
                d.polygon(pts, fill=(150, 225, 255, 255), outline=(20, 40, 80, 255)); d.line([(x0, y), (x1, y)], fill=(235, 250, 255, 255), width=4)
            save(king, 'frost_king')
            # The other bosses: the same crown on bones, and a horned brute
            def tinted(f, gold):
                k = recolor(i, f); d = ImageDraw.Draw(k)
                for f in range(6):
                    ox, oy = f % 3 * 128, f // 3 * 192
                    a = np.array(k.crop((ox, oy, ox + 128, oy + 192)))[..., 3] > 100
                    y = np.argmax(a.sum(1) > 6); xs = np.nonzero(a[y + 8])[0]; x0, x1 = xs.min() - 2 + ox, xs.max() + 2 + ox; y = max(y + 8, 22) + oy; m = (x0 + x1) / 2
                    if gold:
                        d.polygon([(x0 - 2, y), (x0 - 5, y - 15), (x0 + 6, y - 6), (m, y - 20), (x1 - 6, y - 6), (x1 + 5, y - 15), (x1 + 2, y)], fill=(225, 175, 60, 255), outline=(70, 45, 15, 255))
                    else:
                        for s, x in ((-1, x0 + 3), (1, x1 - 3)): d.polygon([(x, y + 6), (x + s * 16, y - 2), (x + s * 19, y - 18), (x + s * 8, y - 7), (x - s * 5, y)], fill=(225, 210, 180, 255), outline=(60, 45, 35, 255))
                return k
            save(tinted(bone, True), 'bone_lord')
            save(tinted(lambda r, g, b: np.stack([(r + g + b) / 3 * 1.35 + 14, (r + g + b) / 3 * .62 + 4, (r + g + b) / 3 * .45], -1), False), 'pit_brute')


# ---- pictures drawn here: one dot is about one step in the world

INK = (24, 18, 22, 255)
GLYPH = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ!', ['010101111101101', '110101110101110', '011100100100011', '110101101101110', '111100110100111', '111100110100100', '011100101101011', '101101111101101', '111010010010111', '001001001101010', '101101110101101', '100100100100111', '101111111101101', '110101101101101', '010101101101010', '110101110100100', '010101101110011', '110101110101101', '011100010001110', '111010010010010', '101101101101111', '101101101101010', '101101111111101', '101101010101101', '101101010010010', '111001010100111', '010010010000010']))


def rgb(c, k=1.0):
    return tuple(int(max(0, min(255, v * k))) for v in c[:3]) + (255,)


class Pic:
    def __init__(self, w, h):
        self.i = Image.new('RGBA', (w, h)); self.d = ImageDraw.Draw(self.i); self.w, self.h = w, h

    def box(self, x, y, w, h, c, k=1.0):
        if w > 0 and h > 0: self.d.rectangle([x, y, x + w - 1, y + h - 1], fill=rgb(c, k))

    def poly(self, pts, c, k=1.0): self.d.polygon(pts, fill=rgb(c, k))
    def line(self, pts, c, width=1, k=1.0): self.d.line(pts, fill=rgb(c, k), width=width)
    def disc(self, x, y, r, c, k=1.0, ry=None): self.d.ellipse([x - r, y - (ry or r), x + r, y + (ry or r)], fill=rgb(c, k))

    def text(self, x, y, s, c):
        for ch in s:
            for i, v in enumerate(GLYPH.get(ch, '')):
                if v == '1': self.box(x + i % 3, y + i // 3, 1, 1, c)
            x += 4

    def outline(self, ink=INK):
        a = np.array(self.i); on = a[..., 3] > 0; near = np.zeros_like(on)
        near[1:] |= on[:-1]; near[:-1] |= on[1:]; near[:, 1:] |= on[:, :-1]; near[:, :-1] |= on[:, 1:]
        a[near & ~on] = ink
        self.i = Image.fromarray(a); self.d = ImageDraw.Draw(self.i)
        return self

    def grain(self, much=9, seed=1):
        # A little unevenness, as in the other pictures.
        r = np.random.RandomState(seed); a = np.array(self.i).astype(int); n = r.randint(-much, much + 1, a.shape[:2])
        a[..., :3] = np.clip(a[..., :3] + (n * (a[..., 3] > 0))[..., None], 0, 255)
        self.i = Image.fromarray(a.astype('uint8')); self.d = ImageDraw.Draw(self.i)
        return self

    def out(self, name, k=3): save(self.i.resize((self.i.width * k, self.i.height * k), Image.NEAREST), name, 128)


WOOD, DARK, STONE, SNOW, LIT, IRON, GOLD = (142, 88, 48), (92, 56, 32), (122, 118, 112), (236, 243, 250), (255, 205, 96), (120, 128, 140), (235, 190, 70)


def logs(p, x, y, w, h, c=WOOD):
    for r in range(0, h, 6):
        n = min(6, h - r)
        p.box(x, y + r, w, n, c); p.box(x, y + r, w, 1, c, 1.3); p.box(x, y + r + n - 1, w, 1, c, .5)
        for i in range(x + (r * 7) % 23, x + w - 6, 29): p.box(i, y + r + 3, 5, 1, c, .75)
        for e in (x - 2, x + w - 3): p.box(e, y + r, 5, n - 1, c, .82); p.box(e + 1, y + r + 1, 3, max(1, n - 3), c, 1.35)


def stones(p, x, y, w, h, c=STONE, seed=3):
    r = random.Random(seed); p.box(x, y, w, h, c, .55)
    for j, yy in enumerate(range(y, y + h, 6)):
        xx = x - (j % 2) * 4
        while xx < x + w:
            n = r.randint(7, 11); a, b = max(x, xx), min(x + w, xx + n - 1); k = r.uniform(.85, 1.15)
            if b > a: p.box(a, yy, b - a, min(5, y + h - yy), c, k); p.box(a, yy, b - a, 1, c, k * 1.2)
            xx += n


def roof(p, x0, x1, y0, y1, c=(74, 52, 44), snow=5, flat=.22):
    a, b = x0 + (x1 - x0) * flat, x1 - (x1 - x0) * flat
    p.poly([(x0, y1), (a, y0), (b, y0), (x1, y1)], c)
    for j, y in enumerate(range(y0 + 3, y1, 5)):
        t = (y - y0) / max(1, y1 - y0); l, r = a + (x0 - a) * t, b + (x1 - b) * t
        p.line([(l, y), (r, y)], c, 1, .6)
        for i in range(int(l) + 3 + j % 2 * 4, int(r) - 2, 8): p.line([(i, y), (i, min(y1, y + 4))], c, 1, .72)
    p.line([(x0, y1), (x1, y1)], c, 2, .5)
    p.box(int(a) - 3, y0 - snow + 1, int(b - a) + 7, snow, SNOW)
    rnd = random.Random(int(x1 + y1))
    for i in range(int(a) - 3, int(b) + 3, 3): p.box(i, y0, 3, rnd.randint(1, 6), SNOW, .94)
    for i in range(x0, x1, 4): p.box(i, y1 - 1, 4, rnd.randint(1, 4), SNOW)


def window(p, x, y, w=14, h=13, lit=True):
    p.box(x - 1, y - 1, w + 2, h + 2, DARK); p.box(x, y, w, h, LIT if lit else (58, 72, 92)); p.box(x + 2, y + h - 5, w - 4, 4, LIT if lit else (58, 72, 92), .85)
    p.box(x + w // 2, y, 1, h, DARK); p.box(x, y + h // 2, w, 1, DARK); p.box(x - 2, y + h + 1, w + 4, 2, SNOW)


def door(p, x, y, w=17, h=30):
    p.box(x - 2, y - 2, w + 4, h + 2, DARK, .8)
    for i in range(0, w, 4): p.box(x + i, y, min(4, w - i), h, WOOD, .8 + i % 8 * .03); p.box(x + i, y, 1, h, WOOD, .5)
    p.box(x, y + 5, w, 2, IRON, .6); p.box(x, y + h - 8, w, 2, IRON, .6); p.box(x + w - 4, y + h // 2, 2, 2, GOLD)


def sign(p, x, y, s, c=(222, 190, 130)):
    w = len(s) * 4 + 5
    p.box(x - 1, y - 1, w + 2, 11, DARK, .7); p.box(x, y, w, 9, c, .62); p.box(x, y, w, 1, c, .85); p.text(x + 3, y + 2, s, (255, 240, 205))


def chimney(p, x, y, h=16): stones(p, x, y, 11, h); p.box(x - 1, y, 13, 3, STONE, .8); p.box(x - 1, y - 2, 13, 2, SNOW)


def buildings():
    p = Pic(150, 136); chimney(p, 108, 22, 26)
    logs(p, 14, 56, 122, 78, (134, 84, 50)); p.box(12, 92, 126, 3, DARK); roof(p, 3, 147, 30, 60, (92, 48, 42))
    for x in (24, 48, 88, 112): window(p, x, 68)
    window(p, 22, 102, 20, 15); window(p, 106, 102, 20, 15); door(p, 66, 104); sign(p, 65, 84, 'INN'); p.outline().grain().out('inn')

    p = Pic(150, 112); logs(p, 10, 44, 130, 66, (120, 92, 66)); roof(p, 2, 148, 18, 48, (62, 66, 76), 5, .1)
    p.box(24, 60, 66, 50, DARK, .7)
    for y in range(62, 110, 8): p.box(26, y, 62, 6, IRON, .78); p.box(26, y, 62, 1, IRON, 1.05)
    window(p, 106, 66, 18, 14); sign(p, 40, 48, 'GARAGE'); p.box(118, 98, 12, 12, (170, 48, 40)); p.box(118, 102, 12, 2, (240, 220, 200)); p.box(104, 100, 12, 10, IRON, .6); p.outline().grain().out('garage')

    p = Pic(170, 172); stones(p, 12, 84, 146, 86); roof(p, 3, 167, 56, 88, (56, 70, 92), 5, .16)
    logs(p, 66, 26, 38, 34, (120, 78, 50)); p.poly([(60, 28), (85, 4), (110, 28)], (56, 70, 92)); p.line([(60, 28), (85, 4), (110, 28)], SNOW, 3); p.disc(85, 42, 10, (240, 234, 214)); p.line([(85, 42), (85, 35)], INK, 1); p.line([(85, 42), (90, 44)], INK, 1)
    for x in (26, 50, 108, 130): window(p, x, 112, 13, 20)
    door(p, 74, 128, 22, 42); sign(p, 64, 98, 'TOWN HALL'); p.box(83, -1, 3, 6, IRON); p.outline().grain().out('town_hall')

    p = Pic(136, 108); chimney(p, 26, 14, 20); logs(p, 12, 44, 112, 62, (150, 104, 62)); roof(p, 2, 134, 20, 48, (48, 84, 70), 5, .2)
    p.box(22, 60, 40, 28, DARK); p.box(24, 62, 36, 24, LIT, .8)
    p.poly([(30, 70), (36, 64), (42, 70), (42, 85), (30, 85)], (196, 62, 52)); p.poly([(45, 70), (50, 65), (56, 70), (56, 85), (45, 85)], (70, 110, 170)); p.box(20, 88, 44, 3, SNOW)
    door(p, 88, 74, 17, 32); sign(p, 70, 52, 'OUTFITTER'); p.outline().grain().out('outfitter')

    p = Pic(96, 104); chimney(p, 60, 4, 34); stones(p, 10, 50, 76, 52, (104, 92, 86)); roof(p, 2, 94, 28, 54, (70, 50, 40), 4, .25); door(p, 20, 70, 16, 32)
    p.box(48, 66, 28, 26, INK); [p.line([(50 + i * 8, 68), (50 + i * 8, 80)], (190, 120, 60), 3) for i in range(4)]; p.box(50, 86, 24, 5, (230, 110, 40)); p.outline().grain().out('smokehouse')

    for n, (c, r) in enumerate([((146, 92, 56), (110, 52, 44)), ((112, 100, 88), (58, 76, 96)), ((160, 116, 70), (64, 92, 66))]):
        p = Pic(110, 98); chimney(p, 74 if n % 2 else 24, 8, 22); logs(p, 12, 46, 86, 50, c); roof(p, 2, 108, 20, 50, r, 5, .24); window(p, 22, 60); window(p, 72, 60); door(p, 46, 66, 16, 30); p.outline().grain(9, n).out(f'house_{n}')

    p = Pic(70, 176)
    for x in (12, 52): p.box(x, 60, 6, 114, WOOD, .8); p.box(x, 60, 2, 114, WOOD, 1.1)
    for y in (76, 108, 140): p.line([(14, y), (56, y + 30)], WOOD, 3, .6); p.line([(56, y), (14, y + 30)], WOOD, 3, .7)
    logs(p, 6, 40, 58, 24); p.box(12, 24, 46, 16, INK); p.box(6, 24, 6, 20, WOOD, .7); p.box(58, 24, 6, 20, WOOD, .7); p.poly([(0, 26), (35, 4), (70, 26)], (92, 48, 42)); p.line([(0, 26), (35, 4), (70, 26)], SNOW, 3); p.outline().grain().out('watchtower')

    p = Pic(120, 92); stones(p, 10, 30, 22, 60, (110, 108, 112)); stones(p, 88, 30, 22, 60, (110, 108, 112), 5); p.box(30, 42, 60, 48, (20, 15, 14)); logs(p, 6, 22, 108, 12, (110, 70, 42)); p.box(2, 17, 116, 5, SNOW)
    for x in (36, 78): p.box(x, 34, 5, 56, WOOD, .6)
    p.box(56, 34, 2, 48, WOOD); p.box(66, 34, 2, 48, WOOD); [p.box(56, y, 12, 2, WOOD, 1.1) for y in range(40, 82, 7)]
    p.outline().grain().out('mine_entrance')

    p = Pic(120, 92); stones(p, 12, 24, 18, 66, (96, 112, 134), 7); stones(p, 90, 24, 18, 66, (96, 112, 134), 8); p.poly([(8, 28), (60, 2), (112, 28), (112, 34), (8, 34)], (96, 112, 134)); p.line([(8, 27), (60, 1), (112, 27)], SNOW, 4); p.box(30, 34, 60, 56, (12, 14, 24)); p.disc(60, 21, 6, (120, 220, 255)); p.disc(60, 21, 3, (230, 250, 255))
    for x in (30, 82): [p.poly([(x + i, 34), (x + i + 4, 34), (x + i + 2, 34 + 8 + i)], (170, 215, 240)) for i in (0, 4)]
    p.outline().grain().out('crypt_entrance')

    p = Pic(130, 110); logs(p, 14, 48, 102, 60, (128, 88, 60)); p.poly([(4, 52), (20, 26), (110, 26), (126, 52)], (170, 60, 50))
    for i in range(4, 126, 16): p.poly([(i, 52), (i + 8, 52), (i + 8 + (65 - i) * .12, 26), (i + (65 - i) * .12, 26)], (236, 226, 208))
    p.box(18, 22, 94, 5, SNOW); p.box(24, 62, 56, 24, INK); p.box(24, 80, 56, 6, WOOD, 1.2); p.disc(38, 76, 5, (70, 110, 90)); p.box(50, 70, 8, 10, (190, 60, 50)); p.box(64, 72, 10, 8, GOLD, .8); door(p, 92, 78, 16, 30); sign(p, 34, 52, 'TRADER'); p.outline().grain().out('trader')

    p = Pic(80, 190); stones(p, 14, 120, 52, 68, (112, 116, 126)); stones(p, 20, 60, 40, 60, (124, 128, 138), 6); stones(p, 24, 36, 32, 26, (112, 116, 126), 9); p.box(16, 30, 48, 7, STONE, .8); p.box(14, 26, 52, 4, SNOW); door(p, 31, 156, 18, 32)
    for y in (76, 98, 134): p.box(38, y, 5, 10, LIT)
    p.outline().grain().out('beacon')

    p = Pic(120, 70)
    for x in (6, 40, 76, 110): p.box(x, 10, 4, 58, WOOD, .9)
    for y in (18, 40): p.box(2, y, 116, 4, WOOD, 1.1); p.box(2, y - 2, 116, 2, SNOW)
    p.line([(8, 66), (42, 20)], WOOD, 2, .6); p.line([(78, 66), (112, 20)], WOOD, 2, .6); logs(p, 46, 56, 26, 12); p.outline().grain().out('scaffold')
    p = Pic(34, 40); p.box(15, 18, 4, 21, WOOD, .8); p.box(2, 4, 30, 16, WOOD); p.box(2, 4, 30, 2, SNOW); p.text(7, 10, 'PLOT!', (255, 240, 205)); p.outline().grain().out('plot')


def things():
    p = Pic(24, 62); [(p.poly([(x, 8), (x + 3, 2), (x + 6, 8)], WOOD, 1.1), p.box(x, 8, 7, 53, WOOD, .8 + i * .1), p.box(x, 8, 2, 53, WOOD, 1.25), p.box(x + 2, 3, 3, 3, SNOW)) for i, x in enumerate((1, 8, 15))]; p.box(0, 20, 23, 4, DARK); p.box(0, 46, 23, 4, DARK); p.outline().grain().out('wall_wood')
    p = Pic(26, 62); stones(p, 2, 6, 22, 55); p.box(1, 2, 24, 5, SNOW); p.outline().grain().out('wall_stone')
    p = Pic(26, 62); p.box(1, 2, 24, 59, DARK); door(p, 5, 6, 16, 55); p.box(0, 0, 26, 3, SNOW); p.outline().grain().out('door_closed')
    p = Pic(26, 62); p.box(1, 2, 4, 59, DARK); p.box(21, 2, 4, 59, DARK); p.box(1, 2, 24, 4, DARK); door(p, 1, 6, 5, 55); p.box(0, 0, 26, 3, SNOW); p.outline().grain().out('door_open')
    p = Pic(46, 18); [p.poly([(x, 17), (x + 4 + x % 3, 1), (x + 8, 17)], WOOD, .9 + x % 4 * .1) for x in range(2, 40, 8)]; p.box(1, 13, 43, 4, DARK); p.outline().grain().out('stakes')
    p = Pic(96, 80); chimney(p, 66, 6, 18); logs(p, 8, 36, 80, 42); roof(p, 1, 95, 14, 40, (92, 60, 44), 5, .26); window(p, 18, 50); door(p, 54, 50, 15, 28); p.outline().grain().out('cabin')
    p = Pic(76, 62); p.poly([(6, 61), (10, 20), (66, 20), (70, 61)], (178, 52, 44)); p.poly([(40, 61), (40, 20), (66, 20), (70, 61)], (146, 40, 36)); p.box(8, 14, 60, 6, SNOW); p.box(22, 34, 16, 27, DARK); p.box(24, 36, 12, 25, (92, 30, 28)); window(p, 48, 32, 12, 10); p.box(56, 2, 4, 14, IRON, .7); p.outline().grain().out('ice_hut')
    p = Pic(56, 44); [p.line([(x, 42), (x + 6, 4)], WOOD, 3) or p.line([(x + 12, 42), (x + 6, 4)], WOOD, 3, .8) for x in (2, 38)]; p.box(4, 6, 48, 3, WOOD, 1.1); p.outline().grain().out('rack')
    p = Pic(20, 70); p.box(8, 14, 4, 55, IRON, .55); p.box(5, 64, 10, 5, IRON, .5); p.box(4, 4, 12, 13, IRON, .5); p.box(6, 6, 8, 9, LIT); p.box(3, 1, 14, 3, SNOW); p.outline().grain(5).out('lamp')
    p = Pic(28, 20); p.box(4, 0, 3, 20, WOOD); p.box(21, 0, 3, 20, WOOD); p.box(4, 0, 1, 20, WOOD, 1.3); p.box(21, 0, 1, 20, WOOD, 1.3); [p.box(5, y, 18, 3, WOOD, .85) for y in (3, 13)]; [p.box(3, y, 5, 3, (190, 160, 110)) or p.box(20, y, 5, 3, (190, 160, 110)) for y in (3, 13)]; p.out('ladder')
    # in the dungeons
    p = Pic(18, 58); p.box(1, 0, 16, 58, IRON, .45); [p.box(x, 1, 3, 56, IRON, .9) for x in (2, 7, 12)]; [p.box(1, y, 16, 3, IRON, .65) for y in (8, 28, 48)]; p.box(5, 24, 8, 11, GOLD); p.box(8, 28, 2, 4, INK); p.out('iron_door')
    p = Pic(18, 58); p.box(1, 0, 16, 58, IRON, .3); [p.box(x, 1, 3, 56, IRON, .75) for x in (2, 7, 12)]; [p.box(1, y, 16, 3, IRON, .55) for y in (8, 28, 48)]; p.out('portcullis')
    for on in (0, 1): p = Pic(22, 26); stones(p, 4, 16, 14, 9); p.line([(11, 17), (18 if on else 4, 4)], WOOD, 3); p.disc(18 if on else 4, 4, 3, (90, 210, 110) if on else (210, 70, 60)); p.outline().out('lever_on' if on else 'lever_off')
    p = Pic(48, 20); [p.poly([(x, 19), (x + 3, 1 + x % 2 * 3), (x + 6, 19)], IRON, 1.15) or p.line([(x + 3, 2), (x + 1, 18)], SNOW, 1) for x in range(1, 44, 8)]; p.outline().out('trap_spikes')
    p = Pic(16, 34); p.poly([(1, 0), (14, 0), (8, 33)], (150, 205, 240)); p.poly([(4, 0), (8, 0), (8, 28)], (220, 243, 255)); p.outline((60, 100, 150, 255)).out('icicle')
    p = Pic(28, 32); p.disc(14, 16, 12, WOOD, 1, 14); p.box(4, 5, 20, 23, WOOD); [p.box(x, 4, 1, 25, WOOD, .55) for x in (8, 13, 18)]; p.box(3, 9, 22, 3, IRON, .7); p.box(3, 21, 22, 3, IRON, .7); p.box(5, 3, 18, 2, WOOD, 1.3); p.outline().grain().out('barrel')
    p = Pic(44, 34); [p.poly([(x, 33), (x + 4, y), (x + 9, 33)], (90, 190, 235), k) or p.line([(x + 4, y + 1), (x + 2, 32)], (225, 250, 255), 1) for x, y, k in ((2, 14, .8), (28, 10, .85), (14, 1, 1), (34, 20, .9))]; p.outline((30, 60, 110, 255)).out('crystals')
    p = Pic(40, 14); p.line([(4, 11), (18, 6)], (222, 214, 192), 3); p.line([(12, 12), (28, 10)], (206, 198, 176), 3); p.disc(32, 7, 5, (230, 222, 200)); p.box(30, 6, 2, 3, INK); p.box(34, 6, 2, 3, INK); p.outline().out('bones')


def vehicles():
    p = Pic(60, 40); p.line([(4, 37), (52, 37), (58, 32)], IRON, 2, 1.2); [p.line([(x, 36), (x + 2, 26)], WOOD, 2) for x in (18, 32, 44)]; p.box(14, 23, 36, 4, WOOD, 1.1); p.line([(16, 26), (8, 3)], WOOD, 3); p.line([(4, 3), (13, 3)], WOOD, 3, 1.3); p.box(28, 14, 18, 9, (180, 52, 44)); p.box(28, 17, 18, 1, GOLD); p.outline().grain().out('kicksled')
    p = Pic(88, 46)
    p.poly([(10, 36), (16, 28), (56, 28), (62, 36), (56, 44), (14, 44)], (44, 46, 54)); [p.disc(x, 38, 4, IRON, .8) for x in (18, 30, 42, 54)]; [p.box(x, 43, 4, 2, INK) for x in range(14, 58, 7)]
    p.line([(56, 42), (82, 42), (86, 37)], IRON, 3, 1.2); p.line([(72, 41), (66, 28)], IRON, 3)
    p.poly([(8, 28), (12, 18), (46, 18), (56, 14), (74, 20), (82, 30), (60, 33), (12, 31)], (206, 48, 42)); p.poly([(56, 15), (74, 21), (80, 28), (60, 27)], (206, 48, 42), 1.3); p.poly([(12, 14), (44, 14), (46, 19), (12, 20)], (48, 40, 44)); p.poly([(54, 14), (60, 3), (64, 4), (68, 18)], (150, 200, 230)); p.line([(50, 13), (56, 9)], INK, 3); p.box(74, 24, 5, 4, LIT); p.box(20, 25, 30, 2, SNOW); p.outline().grain(5).out('snowmobile')
    p = Pic(150, 80)
    p.poly([(4, 66), (14, 54), (134, 54), (146, 66), (136, 78), (12, 78)], (44, 46, 54)); [p.disc(x, 66, 8, IRON, .8) or p.disc(x, 66, 4, IRON, .45) for x in range(22, 134, 22)]; [p.box(x, 76, 6, 3, INK) for x in range(12, 138, 9)]
    p.box(8, 38, 132, 18, (228, 140, 40)); p.box(8, 52, 132, 4, (228, 140, 40), .65); p.poly([(56, 38), (60, 10), (112, 10), (122, 38)], (228, 140, 40), 1.08); p.poly([(64, 34), (67, 15), (84, 15), (84, 34)], (150, 200, 230)); p.poly([(89, 34), (89, 15), (108, 15), (115, 34)], (172, 216, 240)); p.box(10, 20, 44, 18, WOOD, .9); [p.box(10, y, 44, 1, WOOD, .5) for y in (25, 31)]; p.box(58, 6, 56, 4, SNOW); p.box(132, 42, 7, 7, LIT); p.box(48, 6, 4, 16, IRON, .7); p.box(20, 44, 24, 4, SNOW); p.outline().grain(5).out('snowcat')


def beasts():
    def sheet(name, w, h, draw):
        s = Pic(w * 3, h * 2)
        for f in range(6):
            p = Pic(w, h); draw(p, f); p.outline(); s.i.paste(p.i, (f % 3 * w, f // 3 * h))
        s.out(name)

    def bat(p, f):
        up = [0, 5, 10, 14, 9, 4][f]; c = (104, 78, 128); m = 20; y = 16
        for s in (-1, 1): p.poly([(m + s * 3, y), (m + s * 10, y - 9 + up), (m + s * 18, y - 10 + up * 1.3), (m + s * 15, y + up * .7), (m + s * 10, y + 2 + up * .4), (m + s * 5, y + 5)], c, .8); p.line([(m + s * 3, y), (m + s * 10, y - 9 + up), (m + s * 18, y - 10 + up * 1.3)], c, 1, 1.35)
        p.disc(m, y + 1, 6, c, 1, 7); p.poly([(m - 5, y - 4), (m - 4, y - 10), (m - 1, y - 5)], c); p.poly([(m + 5, y - 4), (m + 4, y - 10), (m + 1, y - 5)], c); p.box(m + 1, y - 2, 2, 2, (255, 70, 60)); p.box(m + 4, y - 2, 2, 2, (255, 70, 60)); p.box(m + 1, y + 3, 1, 2, SNOW); p.box(m + 4, y + 3, 1, 2, SNOW)
    sheet('zombie_bat', 42, 34, bat)

    def slime(p, f):
        q = [0, 2, 4, 2, -2, -4][f]; c = (96, 196, 226); w, h = 14 + q * .7, 12 - q * .7
        p.disc(20, 29 - h, w, c, .85, h); p.box(int(20 - w), int(29 - h), int(w * 2) + 1, int(h), c, .85); p.disc(20, 28 - h, w - 3, c, 1.1, h - 3); p.box(14, int(23 - h), 6, 2, SNOW); p.box(22, int(28 - h), 3, 4, INK); p.box(29, int(28 - h), 3, 4, INK); p.disc(15, 25, 2, (210, 245, 255))
    sheet('frost_slime', 40, 32, slime)

    def wolf(p, f):
        c = (126, 134, 148); a = [0, 4, 7, 4, 0, -4][f]
        for x, s, k in ((16, a, .6), (38, -a, .6), (20, -a, .9), (42, a, .9)): p.line([(x, 20), (x + s * .5, 27), (x + s, 34)], c, 4, k)
        p.poly([(12, 12), (40, 9), (48, 14), (46, 23), (30, 22), (14, 23)], c); p.poly([(12, 12), (40, 9), (46, 12), (14, 16)], c, .72); p.poly([(42, 12), (46, 3), (50, 7), (54, 3), (55, 9), (63, 13), (62, 17), (52, 18), (46, 20)], c, 1.05); p.poly([(13, 13), (2, 10 + a // 3), (1, 15 + a // 3), (13, 18)], c, .85); p.box(54, 10, 2, 2, (255, 200, 60)); p.box(61, 13, 3, 2, INK); p.box(16, 21, 26, 2, c, 1.35)
    sheet('wolf', 66, 37, wolf)


def items():
    def it(name, f): p = Pic(32, 32); f(p); p.outline().out(name, 4)
    it('bandage', lambda p: (p.disc(16, 17, 11, (236, 230, 214)), p.disc(16, 17, 5, (200, 190, 170)), p.disc(16, 17, 2, (120, 110, 100)), p.box(20, 22, 10, 6, (236, 230, 214), .92), p.box(6, 6, 3, 9, (208, 50, 48)), p.box(3, 9, 9, 3, (208, 50, 48))))
    it('fuel', lambda p: (p.box(6, 9, 20, 20, (196, 48, 40)), p.box(6, 9, 3, 20, (196, 48, 40), 1.35), p.box(9, 4, 10, 4, (196, 48, 40), .7), p.box(21, 4, 5, 6, IRON, .8), p.line([(10, 14), (22, 25)], (236, 220, 200), 2), p.line([(22, 14), (10, 25)], (236, 220, 200), 2)))
    it('key', lambda p: (p.disc(10, 10, 7, GOLD), p.disc(10, 10, 3, GOLD, .45), p.line([(14, 14), (27, 27)], GOLD, 4), p.line([(22, 27), (26, 23)], GOLD, 3), p.line([(8, 5), (12, 5)], (255, 240, 180), 1)))
    it('iron', lambda p: (p.poly([(4, 24), (9, 12), (27, 12), (29, 24)], IRON, 1.1), p.poly([(9, 12), (12, 8), (24, 8), (27, 12)], IRON, 1.5), p.box(8, 17, 16, 2, IRON, .8)))
    it('gem', lambda p: (p.poly([(16, 29), (3, 12), (9, 5), (23, 5), (29, 12)], (70, 190, 235)), p.poly([(9, 5), (23, 5), (20, 12), (12, 12)], (200, 245, 255)), p.poly([(12, 12), (20, 12), (16, 28)], (130, 220, 250))))
    it('sword', lambda p: (p.line([(10, 22), (27, 4)], (150, 215, 245), 5), p.line([(11, 20), (27, 4)], (235, 250, 255), 2), p.line([(5, 18), (14, 27)], GOLD, 3), p.line([(4, 28), (9, 23)], DARK, 4)))
    it('coat', lambda p: (p.poly([(10, 5), (22, 5), (30, 11), (27, 20), (23, 17), (23, 29), (9, 29), (9, 17), (5, 20), (2, 11)], (58, 92, 150)), p.box(15, 6, 2, 23, (58, 92, 150), .6), p.box(9, 4, 14, 4, (232, 226, 214)), p.box(9, 26, 14, 3, (232, 226, 214)), p.box(18, 14, 2, 2, GOLD), p.box(18, 20, 2, 2, GOLD)))
    it('relic', lambda p: (p.disc(16, 16, 12, GOLD, .8), p.disc(16, 16, 9, (50, 70, 110)), *[p.line([(16 - x, 16 - y), (16 + x, 16 + y)], (170, 235, 255), 2) for x, y in ((0, 8), (7, 4), (7, -4))], p.disc(16, 16, 2, SNOW)))
    it('bait', lambda p: (p.line([(5, 22), (9, 16), (14, 20), (19, 13), (25, 17), (27, 10)], (212, 130, 110), 5), p.line([(6, 20), (9, 15), (14, 18), (19, 12), (25, 15)], (244, 180, 160), 1)))
    save(recolor(small(clean('item_cooked_fish.png'), 160, 160), lambda r, g, b: np.stack([r * .72 + 20, g * .55 + 10, b * .5 + 8], -1)), 'smoked_fish')

    # What the stages bring: the same things in other colours
    from PIL import Image
    baked = lambda n: Image.open(os.path.join(OUT, n + '.png')).convert('RGBA')
    tint = lambda cr, cg, cb: lambda r, g, b: (lambda v: np.stack([v * cr, v * cg, v * cb], -1))((r + g + b) / 3)
    save(recolor(baked('gem'), tint(1.05, .8, 1.35)), 'moon_shard')
    save(recolor(baked('sword'), tint(1.0, .72, 1.3)), 'moon_blade')
    save(recolor(baked('coat'), lambda r, g, b: np.where((b > r * 1.3)[..., None], np.stack([b * .95, r * .4, g * .8], -1), np.stack([r, g, b], -1))), 'king_coat')
    save(recolor(baked('wall_stone'), tint(.55, .66, .82)), 'wall_iron')
    save(recolor(baked('lamp'), tint(.95, .7, 1.25)), 'moon_lamp')
    save(baked('watchtower'), 'post')


def weird():
    """Kinds of zombies for above, and what lives only below."""
    baked = lambda n: Image.open(os.path.join(OUT, n + '.png')).convert('RGBA')
    z = baked('zombie')

    # Frozen stiff: blue skin, rime on the head and shoulders, icicles on the arm
    f = recolor(z, lambda r, g, b: (lambda v: np.stack([v * .78 + 6, v * 1.12 + 18, v * 1.42 + 34], -1))((r + g + b) / 3)); d = ImageDraw.Draw(f)
    for k in range(6):
        ox, oy = k % 3 * 128, k // 3 * 192; a = np.array(f.crop((ox, oy, ox + 128, oy + 192)))[..., 3] > 100
        for x in range(128):
            ys = np.nonzero(a[:, x])[0]
            if len(ys) > 30 and ys[0] < 60: n = 4 + (x * 7) % 5; d.line([(x + ox, ys[0] + oy), (x + ox, ys[0] + n + oy)], fill=(240, 250, 255, 255))
            if len(ys) and x > 84 and x % 9 < 4 and ys[0] > 50: n = (4 - x % 9) * 5; d.line([(x + ox, ys[-1] + oy), (x + ox, ys[-1] + n + oy)], fill=(190, 230, 250, 255))
    save(f, 'frozen_zombie')

    # Once a miner: a helmet with a dead lamp, and a plate on the chest
    f = recolor(z, lambda r, g, b: (lambda v: np.stack([v * 1.06 + 6, v * .92 + 4, v * .74], -1))((r + g + b) / 3)); d = ImageDraw.Draw(f); edge = (26, 22, 24, 255)
    for k in range(6):
        ox, oy = k % 3 * 128, k // 3 * 192; a = np.array(f.crop((ox, oy, ox + 128, oy + 192)))[..., 3] > 100
        y = int(np.argmax(a.sum(1) > 6)); xs = np.nonzero(a[y + 14])[0]; x0, x1 = xs.min() + ox - 3, xs.max() + ox + 4; y += oy
        d.pieslice([x0, y - 7, x1, y + 37], 180, 360, fill=(108, 100, 98, 255), outline=edge, width=2); d.rectangle([x0 - 4, y + 13, x1 + 7, y + 18], fill=(84, 78, 78, 255), outline=edge)
        d.line([(x0 + 7, y + 3), (x0 + 15, y - 2)], fill=(168, 160, 154, 255), width=3); d.ellipse([x1 - 9, y + 1, x1 + 3, y + 13], fill=(150, 122, 60, 255), outline=edge, width=2)
        xs = np.nonzero(a[y - oy + 74])[0]; c = ox + int(xs.min()) + 27; t = y + 48
        d.polygon([(c - 21, t), (c + 19, t), (c + 21, t + 30), (c + 9, t + 46), (c - 14, t + 46), (c - 22, t + 28)], fill=(112, 104, 104, 255), outline=edge)
        d.polygon([(c - 17, t + 3), (c - 3, t + 3), (c - 5, t + 40), (c - 12, t + 40), (c - 18, t + 26)], fill=(142, 133, 130, 255))
        for px, py in ((-15, 5), (13, 5), (-13, 38), (8, 38)): d.rectangle([c + px, t + py, c + px + 3, t + py + 3], fill=(60, 54, 54, 255))
        d.line([(c + 4, t + 12), (c + 14, t + 24)], fill=(150, 84, 48, 255), width=3)
    save(f, 'ironclad')

    # One who never came up again
    for name in ('player_idle', 'player_walk'):
        f = recolor(baked(name), lambda r, g, b: (lambda v: np.stack([v * .8 + 58, v * .95 + 84, v * 1.0 + 104], -1))((r + g + b) / 3)); a = np.array(f).astype(float); h = a.shape[0] // 2
        fade = np.clip((h * .97 - np.arange(h)) / (h * .42), 0, 1) ** .8; a[..., 3] *= np.tile(fade, 2)[:, None] * .78
        f = Image.fromarray(a.astype('uint8'))
        if name == 'player_walk': save(f, 'lost_miner')

    # Fish, the head to the right: body, belly, fins, and what marks each kind
    def fish(name, w, h, back, belly, fin, mark, snout=.2, tail=.18, fat=.42):
        p = Pic(w, h); m = h / 2; x0, x1 = w * tail, w - 2; n = 24; top, low = [], []
        for i in range(n + 1):
            t = i / n; r = h * fat * np.sin(np.pi * min(1, t ** .8 * .88 + .12)) ** .7 * (1 if t < 1 - snout else 1 - .55 * (t - 1 + snout) / snout); top.append((x0 + (x1 - x0) * t, m - r)); low.append((x0 + (x1 - x0) * t, m + r * .9))
        p.poly([(x0 + 3, m), (1, m - h * .36), (w * tail * .45, m), (1, m + h * .36)], fin); mark(p, 'fins', w, h, m)
        p.poly(top + low[::-1], back); p.poly([(x, m + 1 + (y - m) * .25) for x, y in low] + low[::-1], belly); p.line(top[2:-2], back, 1, 1.35)
        mark(p, 'body', w, h, m); ex = int(w - 2 - (x1 - x0) * snout * .8); p.box(ex, int(m - h * .17), 2, 2, (250, 240, 200)); p.box(ex + 1, int(m - h * .17), 1, 2, INK); p.line([(ex - 4, m - h * .2), (ex - 5, m + h * .2)], back, 1, .6)
        p.outline().out(name, 3 if w < 60 else 2)
    def fins(p, w, h, m, c, *at):
        for x, up, l in at: p.poly([(w * x, m), (w * x - l * .6, m - up), (w * x + l, m - up * .3)], c)
    def perch(p, s, w, h, m):
        if s == 'fins': fins(p, w, h, m, (196, 84, 48), (.6, h * .5, 5), (.45, -h * .5, 4), (.65, -h * .5, 4))
        else: [p.line([(x, m - h * .33), (x - 1, m + 1)], (48, 66, 40), 2) for x in range(int(w * .32), int(w * .78), 5)]
    def pikes(c):
        def f(p, s, w, h, m):
            if s == 'fins': fins(p, w, h, m, c, (.3, h * .5, h * .5), (.3, -h * .5, h * .4), (.62, -h * .5, h * .35))
            else: [p.box(int(w * .24 + i * w * .065), int(m - h * .2 + (i * 5) % max(2, int(h * .3))), 2 + int(w > 60) * 2, 1 + int(w > 60), (206, 206, 140)) for i in range(9)]; p.line([(w - 3, m + 1), (w * .86, m + 1)], INK, 1)
        return f
    def white(p, s, w, h, m):
        if s == 'fins': fins(p, w, h, m, (120, 136, 150), (.58, h * .5, 4), (.42, -h * .45, 3), (.28, h * .4, 2))
        else: p.line([(w * .25, m), (w * .78, m)], (236, 244, 248), 1)
    def burb(p, s, w, h, m):
        if s == 'fins': p.poly([(w * .12, m), (w * .25, m - h * .42), (w * .62, m - h * .42), (w * .66, m)], (92, 74, 50)); p.poly([(w * .12, m), (w * .25, m + h * .42), (w * .55, m + h * .42), (w * .6, m)], (92, 74, 50))
        else: [p.disc(w * .28 + (i * 7) % int(w * .5), m - h * .2 + (i * 3) % int(h * .35), 1.6, (70, 54, 36)) for i in range(11)]; p.line([(w * .93, m + 3), (w * .92, m + 6)], (150, 120, 80), 1)
    def trout(p, s, w, h, m):
        if s == 'fins': fins(p, w, h, m, (176, 92, 70), (.56, h * .5, 6), (.4, -h * .48, 4), (.66, -h * .48, 5), (.28, h * .4, 3))
        else: [p.box(int(w * .26 + (i * 9) % int(w * .5)), int(m - h * .25 + (i * 4) % int(h * .42)), 2, 2, (232, 150, 120) if i % 2 else (244, 232, 200)) for i in range(12)]
    def moonf(p, s, w, h, m):
        if s == 'fins': p.poly([(w * .2, m), (w * .36, 0), (w * .72, m * .4)], (132, 120, 214)); p.poly([(w * .2, m), (w * .36, h - 1), (w * .72, m * 1.6)], (132, 120, 214))
        else: p.disc(w * .5, m, h * .2, (250, 248, 226)); p.disc(w * .56, m - 1, h * .16, (176, 190, 246)); [p.box(int(w * x), int(h * y), 1, 1, SNOW) for x, y in ((.34, .4), (.4, .68), (.7, .36), (.68, .66))]
    fish('fish_small_perch', 24, 13, (106, 128, 66), (222, 214, 160), (186, 92, 52), perch)
    fish('fish_pike', 46, 14, (84, 108, 62), (214, 214, 170), (150, 112, 66), pikes((150, 112, 66)), .3, .14, .34)
    fish('fish_whitefish', 26, 12, (142, 158, 172), (232, 238, 242), (110, 124, 138), white, .2, .18, .38)
    fish('fish_burbot', 42, 15, (128, 104, 68), (214, 196, 150), (92, 74, 50), burb, .22, .1, .34)
    fish('fish_trout', 38, 17, (88, 104, 106), (232, 196, 160), (150, 92, 76), trout)
    fish('fish_old_pike', 84, 25, (62, 82, 58), (190, 188, 148), (112, 84, 56), pikes((112, 84, 56)), .3, .14, .34)
    fish('fish_moonfish', 34, 28, (176, 190, 246), (228, 232, 255), (132, 120, 214), moonf, .25, .2, .4)
    i = Image.open(os.path.join(OUT, 'fish_moonfish.png')).convert('RGBA'); s = Image.new('RGBA', (128, 128)); s.alpha_composite(i.resize((120, 99), Image.NEAREST).rotate(30, Image.NEAREST, True).resize((124, 124), Image.NEAREST), (2, 2)); save(s, 'moonfish')

    def sheet(name, w, h, draw):
        s = Pic(w * 3, h * 2)
        for f in range(6):
            p = Pic(w, h); draw(p, f); p.outline(); s.i.paste(p.i, (f % 3 * w, f // 3 * h))
        s.grain(7, 4); s.out(name)

    def spider(p, f):
        c = (74, 58, 66)
        for i, (foot, k) in enumerate(((3, .7), (12, .8), (35, .8), (45, .7), (7, 1.15), (17, 1.25), (31, 1.25), (41, 1.15))):
            s = [0, 2, 3, 1, -2, -3][(f + i * 2) % 6]; root = 21 + (i % 4) * 2; knee = (foot + root) / 2 + (foot - root) * .22
            p.line([(root, 18), (knee, 7 + i % 2 * 2), (foot + s, 28 - (s > 1) * 2)], c, 2, k)
        p.disc(15, 15, 10, c, .95, 8); p.disc(13, 12, 5, c, 1.3, 3); p.poly([(11, 15), (15, 11), (19, 15), (15, 20)], (168, 60, 52)); p.disc(29, 18, 6, c, 1.1, 5)
        for x, y in ((31, 15), (34, 16), (32, 18), (35, 19)): p.box(x, y, 2, 1, (250, 190, 90))
        p.line([(33, 21), (35, 25)], (210, 200, 180), 1); p.line([(30, 22), (31, 26)], (210, 200, 180), 1)
    sheet('cave_spider', 48, 31, spider)

    def golem(p, f):
        c = (104, 98, 104); s = [0, 2, 3, 0, -2, -3][f]; b = [0, 1, 0, 0, 1, 0][f]; ore = (206, 140, 86); gem = (110, 210, 236)
        for x, t, k in ((27, -s, .62), (42, s, .85)): p.poly([(x - 8, 52), (x + 8, 52), (x + 9 + t, 75), (x - 9 + t, 75)], c, k); p.box(x - 9 + t, 72, 18, 3, c, k * .7)
        p.poly([(10, 24 + b), (1, 40 + b - s), (2, 60 + b - s), (13, 63 + b - s), (17, 42 + b)], c, .68)
        p.poly([(14, 20 + b), (26, 9 + b), (48, 11 + b), (60, 24 + b), (58, 44 + b), (48, 56 + b), (24, 56 + b), (13, 42 + b)], c)
        p.poly([(14, 20 + b), (26, 9 + b), (48, 11 + b), (40, 18 + b), (24, 24 + b)], c, 1.35); p.poly([(44, 30 + b), (58, 26 + b), (57, 44 + b), (48, 55 + b), (42, 46 + b)], c, .76)
        p.poly([(36, 3 + b), (50, 2 + b), (57, 9 + b), (55, 19 + b), (42, 21 + b), (34, 13 + b)], c, 1.12); p.poly([(36, 3 + b), (50, 2 + b), (53, 6 + b), (39, 9 + b)], c, 1.5)
        p.box(45, 11 + b, 3, 3, (255, 170, 60)); p.box(52, 11 + b, 3, 3, (255, 170, 60)); p.line([(20, 30 + b), (27, 38 + b), (24, 47 + b)], c, 1, .5); p.line([(34, 26 + b), (38, 34 + b)], c, 1, .5)
        for x, y, q in ((20, 34, ore), (30, 44, ore), (37, 28, ore), (51, 36, ore), (28, 17, ore)): p.poly([(x - 3, y + b), (x, y - 3 + b), (x + 4, y - 1 + b), (x + 2, y + 3 + b)], q); p.box(x - 1, y - 2 + b, 2, 1, q, 1.35)
        p.poly([(30, 36 + b), (33, 31 + b), (36, 36 + b), (33, 41 + b)], gem); p.box(32, 33 + b, 1, 4, SNOW)
        p.poly([(57, 24 + b), (67, 38 + b + s), (68, 58 + b + s), (57, 62 + b + s), (52, 44 + b)], c, 1.08); p.poly([(56, 52 + b + s), (68, 50 + b + s), (68, 60 + b + s), (57, 63 + b + s)], c, 1.3)
    sheet('ore_golem', 72, 78, golem)

    # The chest with teeth: the picture of the real one, cut at the lid
    c = small(Image.open(os.path.join(OUT, 'chest.png')).convert('RGBA'), 128, 88); a = np.array(c)[..., 3] > 60; ys = np.nonzero(a.any(1))[0]; cut = int(ys[0] + (ys[-1] - ys[0]) * .42); s = Image.new('RGBA', (160 * 3, 150 * 2))
    for k in range(6):
        up = [10, 22, 34, 26, 14, 6][k]; f = Image.new('RGBA', (160, 150)); d = ImageDraw.Draw(f); top, low = 62 - up, 62 + cut; x0, x1 = 22, 138
        d.rectangle([x0 + 4, low - up - 2, x1 - 4, low + 8], fill=(58, 12, 22, 255)); d.polygon([(70, low + 6), (88, low - up * .4), (126, low + 2), (152, low + 14 + up * .3), (140, low + 22 + up * .3), (112, low + 14)], fill=(196, 62, 84, 255), outline=(90, 20, 36, 255))
        f.alpha_composite(c.crop((0, cut, 128, 88)), (16, low)); f.alpha_composite(c.crop((0, 0, 128, cut)).rotate(-up * .28, Image.NEAREST, True), (16, top - 3))
        for x in range(x0 + 6, x1 - 6, 15): d.polygon([(x, low + 2), (x + 12, low + 2), (x + 6, low - 13)], fill=(238, 228, 204, 255), outline=(60, 44, 40, 255)); d.polygon([(x + 5, low - up - 4), (x + 15, low - up - 4), (x + 10, low - up + 9)], fill=(238, 228, 204, 255), outline=(60, 44, 40, 255))
        for x in (92, 116): d.ellipse([x - 7, low - up - 22, x + 7, low - up - 10], fill=(250, 214, 80, 255), outline=(50, 30, 20, 255)); d.rectangle([x + 1, low - up - 20, x + 3, low - up - 12], fill=(30, 12, 16, 255))
        s.paste(f, (k % 3 * 160, k // 3 * 150))
    save(s, 'mimic')


if __name__ == '__main__':
    old(); buildings(); things(); vehicles(); beasts(); weird(); items()
    fs = os.listdir(OUT); print(len(fs), 'pictures,', sum(os.path.getsize(os.path.join(OUT, f)) for f in fs) // 1024, 'kB')
