# 건너편에 앉는 친구들과 국어 표지 그림을 만든다: python3 scripts/people.py <minoffia 저장소 폴더>
# 원본은 소유자의 미노피아 캐릭터 그림(src/assets/office/characters). 책상에 가려질 아래쪽은 자른다. 필요: pip install pillow numpy
import sys
import numpy as np
from PIL import Image, ImageFilter
D = sys.argv[1] + '/src/assets/office/characters/'
NEAR = [(y, x) for y in (-1, 0, 1) for x in (-1, 0, 1) if y or x]
def roll(a, d): return np.roll(np.pad(a, [(1, 1), (1, 1)] + [(0, 0)] * (a.ndim - 2)), d, (0, 1))[1:-1, 1:-1]
def spread(on, n):  # n칸 넓히기
    for _ in range(n): on = on | np.any([roll(on, d) for d in NEAR], 0)
    return on
POCKET = {'mina': 66, 'claude': 66}  # 머리카락 사이에 흰 배경이 갇힌 그림과, 옷이 시작되기 전 높이
def head(name, cut):  # 원본 테두리에 남은 흰 점을 없앤다
    a = np.pad(np.asarray(Image.open(D + name + '-stand.png').convert('RGBA')).astype(int), ((2, 2), (2, 2), (0, 0))); on = a[..., 3] > 127; rgb = a[..., :3]
    if name in POCKET:
        lo, ch = rgb.min(2), rgb.max(2) - rgb.min(2); seed = on & (lo > 175) & (ch < 26) & spread(~on, 6); seed[POCKET[name]:] = False; seed[:, 16:-18] = False  # 얼굴은 건드리지 않게 양옆만
        on &= ~(seed | (spread(seed, 1) & (lo > 105) & (ch < 40)))
    lum = rgb @ [.3, .59, .11]
    for depth in (1, 2):  # 바깥 두 줄: 둘레보다 밝으면 가장 어두운 이웃 색으로
        rim = on & spread(~on, depth); best, col = lum.copy(), rgb.copy()
        for d in NEAR: l = np.where(roll(on, d), roll(lum, d), 999); m = l < best; best[m] = l[m]; col[m] = roll(rgb, d)[m]
        fix = rim & (lum > best + (18 if depth == 1 else 70)) & (np.ones_like(on) if depth == 1 else rgb.max(2) - rgb.min(2) < 40); rgb = np.where(fix[..., None], col, rgb); lum = rgb @ [.3, .59, .11]
    known = on.copy()  # 투명한 곳에도 테두리 색을 번지게 해 둔다. 늘일 때 때가 안 낀다
    for _ in range(8):
        w = np.sum([roll(known, d) for d in NEAR], 0); c = np.sum([roll(rgb * known[..., None], d) for d in NEAR], 0); m = ~known & (w > 0); rgb = rgb.copy(); rgb[m] = c[m] // w[m][:, None]; known |= m
    return Image.fromarray(np.dstack([rgb, on * 255]).astype('uint8')).crop((0, 0, a.shape[1], cut + 2))
def grow(m, k):
    size = (m.width * k, m.height * k); c = m.convert('RGB').resize(size, Image.LANCZOS); a = np.asarray(m.getchannel('A').resize(size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(k * .75))).astype(float)
    c.putalpha(Image.fromarray((np.clip((a / 255 - .5) * 3.2 + .35, 0, 1) * 255).astype('uint8'))); return c  # 계단진 가장자리를 다듬고 살짝 안쪽에서 자른다
for i, (name, cut) in enumerate([('mina', 82), ('claude', 90), ('codex', 88), ('ci', 80)]):  # 짝꿍, 반장, 뒷자리 고수, 친구
    m = grow(head(name, cut), 5); o = Image.new('RGBA', (480, 480), m.getpixel((m.width // 2, 12))[:3] + (0,)); o.paste(m, ((480 - m.width) // 2, 480 - m.height)); o.save(f'img/seat-{i}.webp', quality=90, exact=True)
# 표지: 먹 한 판, 빨강 한 판, 중간 톤은 망점으로. 판이 살짝 어긋나게 찍는다
W, H = 900, 760; ink = np.zeros((H, W)); red = np.zeros((H, W)); body = np.zeros((H, W)); yy, xx = np.mgrid[0:H, 0:W]
def dots(v, p, ang, s):  # v: 0~1 진하기
    c, n, X, Y = np.cos(ang), np.sin(ang), xx[s], yy[s]; u, w = (X * c + Y * n) / p % 1 - .5, (-X * n + Y * c) / p % 1 - .5; return np.hypot(u, w) < np.sqrt(np.clip(v, 0, 1)) * .72
for name, cut, x, y, k in (('mina', 87, 420, 150, 7), ('ci', 82, -20, 200, 7)):
    m = np.asarray(grow(head(name, cut), k)).astype(float) / 255; h, w = m.shape[:2]; X0, Y0 = max(0, x), y; sx = X0 - x; w2, h2 = min(w - sx, W - X0), min(h, H - Y0); m = m[:h2, sx:sx + w2]
    s = (slice(Y0, Y0 + h2), slice(X0, X0 + w2)); a = m[..., 3] > .5; L = m[..., :3] @ [.3, .59, .11]; R = np.clip(m[..., 0] - m[..., 1:3].max(2), 0, 1)
    for t in (ink, red): t[s][a] = 0
    body[s][a] = 1; ink[s][a] = np.maximum(L < .3, dots(np.clip(.62 - L, 0, 1), 9, .78, s) * (L < .55))[a]; red[s][a] = np.maximum(R > .28, dots(R * 1.8, 9, .26, s))[a]
out = np.zeros((H, W, 4), 'uint8'); out[body > 0] = (247, 238, 215, 255)
r = np.roll(red, (3, -4), (0, 1)) > 0; r[:4] = False; r[:, -5:] = red[:, -5:] > 0; out[r] = (208, 62, 40, 255); out[ink > 0] = (34, 38, 46, 255)
Image.fromarray(out).filter(ImageFilter.GaussianBlur(.7)).resize((600, 507), Image.LANCZOS).save('img/art-kor.webp', quality=86)
