# 건너편에 앉는 친구들과 국어 표지 그림을 만든다: python3 scripts/people.py <minoffia 저장소 폴더>
# 원본은 소유자의 미노피아 캐릭터 그림(src/assets/office/characters). 책상에 가려질 아래쪽은 자른다. 필요: pip install pillow numpy
import sys
import numpy as np
from PIL import Image, ImageFilter
D = sys.argv[1] + '/src/assets/office/characters/'
def head(name, cut):
    m = Image.open(D + name + '-stand.png').convert('RGBA'); return m.crop((0, 0, m.width, cut))
def grow(m, k):
    a = np.asarray(m).astype(float); a[..., :3] *= a[..., 3:] / 255  # 테두리에 흰 때가 안 끼게
    b = np.asarray(Image.fromarray(a.astype('uint8')).resize((m.width * k, m.height * k), Image.LANCZOS)).astype(float)
    b[..., :3] = np.clip(b[..., :3] / np.maximum(b[..., 3:], 1) * 255, 0, 255); return Image.fromarray(b.astype('uint8'))
for i, (name, cut) in enumerate([('mina', 82), ('claude', 90), ('codex', 88), ('ci', 80)]):  # 짝꿍, 반장, 뒷자리 고수, 친구
    m = grow(head(name, cut), 5); o = Image.new('RGBA', (480, 480)); o.paste(m, ((480 - m.width) // 2, 480 - m.height)); o.save(f'img/seat-{i}.webp', quality=88)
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
r = np.roll(red, (3, -4), (0, 1)) > 0; out[r] = (208, 62, 40, 255); out[ink > 0] = (34, 38, 46, 255)
Image.fromarray(out).filter(ImageFilter.GaussianBlur(.7)).resize((600, 507), Image.LANCZOS).save('img/art-kor.webp', quality=86)
