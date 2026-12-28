# 게임에 쓰인 글자만 남긴 글꼴을 만든다. 문구를 바꾸면 다시 실행: python3 scripts/fonts.py <원본 woff2 폴더>
# 원본: npm의 @fontsource/{do-hyeon,nanum-pen-script,gowun-dodum} (모두 SIL OFL 1.1). 필요: pip install fonttools brotli
import glob, sys, subprocess
used = set(''.join(open(f, encoding='utf-8').read() for f in ('index.html', 'game.js', 'sim.js', 'net.js', 'style.css')))
text = ''.join(sorted(c for c in used if ord(c) > 126 and c.isprintable())) + ''.join(map(chr, range(32, 127)))
open('fonts/chars.txt', 'w', encoding='utf-8').write(text)
for name, out in (('do-hyeon', 'dohyeon'), ('nanum-pen-script', 'nanumpen'), ('gowun-dodum', 'gowundodum')):
    from fontTools import merge, subset
    from fontTools.ttLib import TTFont
    parts = []
    for lang in ('korean', 'latin'):
        src = glob.glob(f'{sys.argv[1]}/**/{name}-{lang}-400-normal.woff2', recursive=True)[0]
        f = TTFont(src); o = subset.Options(); o.layout_features = []; o.hinting = False; s = subset.Subsetter(o); s.populate(text=text); s.subset(f); f.flavor = None
        p = f'/tmp/{out}-{lang}.ttf'; f.save(p); parts.append(p)
    f = merge.Merger().merge(parts); f.flavor = 'woff2'; f.save(f'fonts/{out}.woff2')
    miss = [c for c in text if ord(c) not in f.getBestCmap()]; print(out, '빠진 글자', ''.join(miss))
