# 동전 돋을새김 만들기: python3 scripts/coins.py  (필요: pip install pillow numpy fonttools brotli)
# 미노피아 원본 픽셀 그림(scripts/coin-src)을 높낮이로 바꿔 입체 표면(-n), 금속 색(-c), 점수판용 그림(.webp)을 img/에 만든다
import numpy as np, io
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
N = 1024; C = N / 2; INNER = .905  # INNER: 테 안쪽 비율. game.js의 coinMesh와 같아야 한다
_f = TTFont('scripts/coin-src/dohyeon.woff2'); _f.flavor = None; _b = io.BytesIO(); _f.save(_b)
font = lambda s: ImageFont.truetype(io.BytesIO(_b.getvalue()), s)
yy, xx = np.mgrid[0:N, 0:N]; R = np.hypot(xx - C + .5, yy - C + .5) / C
def blur(a, s):
    k = np.exp(-np.arange(-int(3 * s) - 1, int(3 * s) + 2) ** 2 / (2 * s * s)); k /= k.sum(); p = len(k) // 2
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, p, 'edge'), k, 'valid'), ax, a)
    return a
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def scale2x(a):  # 픽셀 계단을 매끈한 선으로
    p = np.pad(a, ((1, 1), (1, 1), (0, 0)), 'edge'); e = p[1:-1, 1:-1]; b, h, d, f = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    q = lambda m, n: (np.abs(m.astype(int) - n).sum(2) < 60)[..., None]; o = np.zeros((a.shape[0] * 2, a.shape[1] * 2, 4), a.dtype); ok = ~q(b, h) & ~q(d, f)
    o[::2, ::2] = np.where(ok & q(d, b), d, e); o[::2, 1::2] = np.where(ok & q(b, f), f, e); o[1::2, ::2] = np.where(ok & q(d, h), d, e); o[1::2, 1::2] = np.where(ok & q(h, f), f, e); return o
def text(items):  # (글, 크기, 각도 또는 None, 반지름/높이, 간격, 아래쪽이면 True)
    m = Image.new('L', (N, N))
    for t, s, ang, r, gap, low in items:
        if ang is None: ImageDraw.Draw(m).text((C, C + r * C), t, 255, font(s), 'mm'); continue
        for i, ch in enumerate(t):
            a = ang + (i - (len(t) - 1) / 2) * gap * (-1 if low else 1); g = Image.new('L', (N, N)); ImageDraw.Draw(g).text((C, C + (r if low else -r) * C), ch, 255, font(s), 'mm')
            m = Image.fromarray(np.maximum(np.array(m), np.array(g.rotate(-(a - 180 if low else a), Image.BICUBIC))))
    return blur(np.array(m) / 255., 2.2)
def coin(val, back, src, cx, name):
    h = np.zeros((N, N)); pat = np.ones((N, N))
    if back:
        t = text([(str(val), 480, None, -.02, 0, False), ('미노피아', 92, 0, .74, 17, False), ('2026', 84, 180, .74, 11, True)]); h += 11 * t; pat *= 1 - .5 * t  # 숫자는 살짝 어둡게 해 작아도 읽힌다
    else:
        a = np.array(Image.open(f'scripts/coin-src/{src}.png').convert('RGBA'))
        a[a[..., 3] < 128] = 0
        for _ in range(3): a = scale2x(a)
        k = 9.2 / 8; im = Image.fromarray(a).resize((int(a.shape[1] * k), int(a.shape[0] * k)), Image.LANCZOS); cv = Image.new('RGBA', (N, N)); cv.paste(im, (int(C - cx * 9.2), 104)); a = np.array(cv) / 255.
        clip = (1 - step(.85, .86, R)) * (yy < C * 1.55); al = a[..., 3] * clip; L = (a[..., :3] @ [.35, .5, .15]) * al; al = blur(al, 1.5)
        w = blur(al, 34) + 1e-3; mu = blur(L, 34) / w; sd = np.sqrt(np.maximum(blur(L * L, 34) / w - mu * mu, 0)) + .05
        d = np.clip((L - mu) / sd, -1.8, 1.8) * al  # 둘레보다 밝으면 솟고 어두우면 파인다
        dome = np.clip(blur(al, 26) * 2 - 1, 0, 1) ** .6 * al
        h += 5 * al + 13 * dome + 4.2 * blur(d, 1.8); pat = 1 - al * (.5 * (1 - np.clip(L * 1.25, 0, 1)) + .1 * np.clip(-d, 0, 1.8))
        t = text([(name, 124, None, .68, 0, False)]); h += 9 * t; pat *= 1 - .45 * t; h += 6 * np.exp(-((yy - C * 1.55) / 4.) ** 2) * (R < .85)  # 이름과 바닥 줄
    ang = np.arctan2(yy - C, xx - C); bead = np.exp(-(((ang / (2 * np.pi) * 90) % 1 - .5) ** 2 / .05 + ((R - .872) / .012) ** 2)); h += 5 * bead
    h += 16 * step(.895, .915, R) * (1 - step(.975, 1, R))
    noise = blur(np.random.default_rng(val + back).normal(size=(N, N)), 1.2); h += .14 * noise
    cav = np.clip(blur(h, 7) - h, 0, 6) / 6  # 파인 곳에 낀 때
    gy, gx = np.gradient(h); n = np.dstack([-gx, gy, np.full_like(h, 1.15)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    tone = np.array([.93, .94, .95] if val == 100 else [.96, .93, .87]); col = tone * (np.clip(pat * (1 - .55 * cav), 0, 1))[..., None]
    name = f"coin-{val}-{'back' if back else 'front'}"; q = int(C * (1 - INNER)); box = (q, q, N - q, N - q)
    Image.fromarray((col * 255).astype('uint8')).crop(box).resize((512, 512), Image.LANCZOS).save(f'img/{name}-c.jpg', quality=88)
    Image.fromarray(((n * .5 + .5) * 255).astype('uint8')).crop(box).resize((512, 512), Image.LANCZOS).save(f'img/{name}-n.jpg', quality=92, subsampling=0)
    # 점수판용: 왼쪽 위 창가 빛
    l = np.array([-.5, .6, .62]); l = l / np.linalg.norm(l); dif = np.clip(n @ l, 0, 1); hv = l + [0, 0, 1]; hv /= np.linalg.norm(hv); sp = np.clip(n @ hv, 0, 1) ** 26; sweep = .1 * np.cos((xx * .8 + yy) / N * 7)
    lit = np.clip(col * (.3 + .95 * dif + sweep)[..., None] + .42 * sp[..., None], 0, 1); A = np.clip((1 - R) * C, 0, 1)
    Image.fromarray((np.dstack([lit, A]) * 255).astype('uint8')).resize((256, 256), Image.LANCZOS).save(f'img/{name}.webp', quality=90)
if __name__ == '__main__':
    for v, s, cx, nm in ((100, 'mino', 43, '미노'), (500, 'minieong', 41, '미니엉')):
        for b in (False, True): coin(v, b, s, cx, nm)
