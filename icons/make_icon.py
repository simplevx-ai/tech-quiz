"""하루 기술 퀴즈 아이콘 — 남색 바탕 + 민트 번개 + 흰 체크 배지(단디 색). 사용: python make_icon.py"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
NAVY1, NAVY2 = (31, 42, 68), (44, 62, 102)
MINT = (52, 211, 176)
WHITE = (255, 255, 255)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def draw(S, maskable):
    g = Image.new('RGB', (64, 64))
    px = g.load()
    for y in range(64):
        for x in range(64):
            px[x, y] = lerp(NAVY1, NAVY2, (x + y) / 126)
    im = g.resize((S, S), Image.BICUBIC).convert('RGBA')
    d = ImageDraw.Draw(im)
    k = 0.70 if maskable else 1.0
    u = S * k / 100
    o = (S - S * k) / 2
    X = lambda v: o + v * u
    # 민트 번개(전기)
    bolt = [(56, 12), (26, 54), (46, 54), (38, 88), (74, 40), (53, 40), (62, 12)]
    d.polygon([(X(a), X(b)) for a, b in bolt], fill=MINT)
    # 오른쪽 아래 흰 원 + 남색 체크(정답)
    d.ellipse([X(62), X(62), X(92), X(92)], fill=WHITE)
    w = max(2, int(5 * u))
    d.line([(X(69), X(77)), (X(75), X(84)), (X(86), X(70))], fill=NAVY1, width=w, joint='curve')
    return im


for name, S, m in [('icon-192.png', 192, False), ('icon-512.png', 512, False), ('icon-maskable-512.png', 512, True)]:
    draw(S, m).save(os.path.join(HERE, name))
print('ok')
