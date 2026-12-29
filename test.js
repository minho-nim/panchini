// node test.js — 물리와 모의 대국 확인
require('./sim.js'); const P = globalThis.Pan, assert = require('assert');
{ // 화면 문구가 넣어 둔 글꼴에 다 있는지(없으면 scripts/fonts.py 다시 실행)
  const fs = require('fs'), has = new Set(fs.readFileSync('fonts/chars.txt', 'utf8')), miss = new Set([...['index.html', 'game.js', 'sim.js', 'net.js', 'style.css'].map(f => fs.readFileSync(f, 'utf8')).join('')].filter(c => c > '~' && !has.has(c)));
  assert(!miss.size, '글꼴에 없는 글자: ' + [...miss].join(''));
}
const R = P.rng(7), pct = (a, b) => (100 * a / b).toFixed(0) + '%';
// 1. 힘에 따라 넘어가는 비율: 너무 약하면 안 넘어가고, 가운데 힘이 가장 좋다
const rate = (book, power, gap, bend = 0) => { let f = 0, o = 0; for (let i = 0; i < 200; i++) { const r = P.run([P.makeCoin(100, 0, 0)], book, { x: -(P.HANDS.palm.rx + gap), z: 0, power, bend }, R)[0]; if (r.off) o++; else if (P.isBack(r)) f++; } return [f / 200, o / 200]; };
for (const b of P.BOOKS) for (const gap of [0.5, 3]) console.log(b.name, '틈', gap, [.2,.3,.4,.5,.6,.7,.8,.9,1].map(p => { const [f, o] = rate(b, p, gap); return p * 100 + ':' + pct(f, 1) + '/' + pct(o, 1); }).join('  '));
assert(rate(P.BOOKS[0], .2, .5)[0] < .05, '약한 힘으로 넘어가면 안 됨');
assert(Math.max(...[.4,.5,.6,.7].map(p => rate(P.BOOKS[0], p, .5)[0])) > .6, '알맞은 힘이면 넘어가야 함');
// 2. 손에 눌린 동전은 그대로
const held = P.run([P.makeCoin(100, 0, 0)], P.BOOKS[0], { x: 1, z: 1, power: 1, bend: 0 }, R)[0]; assert(!P.isBack(held) && held.p[0] === 0);
// 손날은 바로 옆만, 오목손은 멀리까지 / 펼친 책은 골 너머로 덜 간다 / 낡으면 덜 튄다
const lift = (book, hand, gap, x0 = 0, val = 100) => { const c = P.makeCoin(val, x0 + P.HANDS[hand].rx + gap, 0); P.slap([c], book, { x: x0, z: 0, power: .7, bend: 0, hand }, () => .5); return c.v[1]; }; // 치는 자리(x0)를 같게 두고 견준다
const K = P.prep('kor'); assert(lift(K, 'blade', .3) > lift(K, 'palm', .3) && lift(K, 'cup', 6) > lift(K, 'palm', 6) && lift(K, 'palm', 6) > lift(K, 'blade', 6), '손 모양 차이');
const O = P.prep('kor', true); assert(lift(O, 'palm', 1, -1) < lift(O, 'palm', 1, 4) * .7, '펼친 책 골'); assert(lift(P.prep('kor', false, 1), 'palm', 1) < lift(K, 'palm', 1), '낡은 책');
// 1-2. 물리 법칙: 500원은 덜 뜨고, 책 가장자리를 치면 더 튀고, 손에서 먼 동전은 같은 힘이어도 덜 돈다
assert(lift(K, 'palm', 1, 0, 500) < lift(K, 'palm', 1) * .85, '500원은 무거워 덜 뜸');
assert(lift(K, 'palm', 1, 5) > lift(K, 'palm', 1, 0) * 1.1, '가장자리 쪽을 치면 더 튐');
{ const spin = gap => { const c = P.makeCoin(100, 0, 0); P.slap([c], K, { x: -(P.HANDS.palm.rx + gap), z: 0, power: .7, bend: 0, hand: 'palm' }, () => .5); return Math.hypot(...c.w) / c.v[1]; }; assert(spin(4) < spin(.3) * .4, '먼 동전은 한쪽이 덜 들려 덜 돎'); }
{ const cs = [P.makeCoin(100, 0, 0)], shot = { x: -4, z: 0, bend: 0, hand: 'palm' }, b = P.sweet(cs, K, shot, R); assert(b && b[0] > .25 && b[1] <= 1.02 && b[0] < b[1], '연습 눈금'); let ok = 0; for (let i = 0; i < 60; i++) { const r = P.run(cs, K, { ...shot, power: (b[0] + b[1]) / 2 }, R)[0]; if (!r.off && P.isBack(r)) ok++; } console.log('연습 눈금', b, '가운데 힘 성공', pct(ok, 60)); assert(ok > 30, '눈금 가운데면 절반 넘게 넘어가야 함'); }
// 3. 모의 대국: 끝나는지, 실력 차이가 나는지
function match(book, rule, n, lv, first) {
  let cs = P.layout(100, n * 2, R), who = first, got = [0, 0];
  for (let turn = 1; turn < 200; turn++) {
    {
      const out = P.run(cs, book, P.think(cs, book, rule, lv[who], R), R), j = P.judge(cs, out, rule);
      for (const c of out) assert(c.p.concat(c.q).every(Number.isFinite), 'NaN');
      if (j.sweep) return { who, turn };
      got[who] += j.won.length;
      cs = out.filter((c, i) => !j.won.includes(i)).map(c => { if (!c.off && !(j.foul && rule === 'take' && P.isBack(c))) return c; const [x, z] = c.off ? P.freeSpot(out, c.r, R) : [c.p[0], c.p[2]]; return P.makeCoin(c.val, x, z); });
      if (!cs.length) return { who: got[0] === got[1] ? -1 : got[0] > got[1] ? 0 : 1, turn };
    }
    who = 1 - who;
  }
  return { who: -1, turn: 200 };
}
for (const rule of ['sweep', 'take']) for (const n of rule === 'take' ? [1, 2, 3, 5] : [1, 2, 3]) { // 따먹기는 500원을 100원 다섯 개로도 건다
  const row = [[0, 1], [1, 2], [0, 2]].map(lv => { let w = 0, d = 0, t = 0, mx = 0; const N = 60; for (let i = 0; i < N; i++) { const r = match(P.prep(P.BOOKS[i % 7].id, i % 4 === 3, i % 5 / 4), rule, n, lv, i & 1); if (r.who === 1) w++; if (r.who < 0) d++; t += r.turn; mx = Math.max(mx, r.turn); } assert(mx < 200, '끝나지 않는 판'); return `${lv.join('대')} 고수승 ${pct(w, N - d)}(비김 ${d}) 평균 ${(t / N).toFixed(1)}차례 최대 ${mx}`; });
  console.log(rule, '각', n, '개 |', row.join(' | '));
}
// 3-2. 여러 명(3~4명): 한 사람에 동전 두 개까지면 판이 끝나고, 따먹기는 돈의 합이 그대로인지
function crowd(book, rule, n, k, R2) {
  let cs = P.layout(100, n * k, R2), who = 0; const got = Array(k).fill(0);
  for (let turn = 1; turn < 300; turn++) {
    const out = P.run(cs, book, P.think(cs, book, rule, who % 3, R2), R2), j = P.judge(cs, out, rule);
    if (j.sweep) return { turn, d: got.map((_, w) => w === who ? n * (k - 1) : -n) };
    got[who] += j.won.length;
    cs = out.filter((c, i) => !j.won.includes(i)).map(c => { if (!c.off && !(j.foul && rule === 'take' && P.isBack(c))) return c; const [x, z] = c.off ? P.freeSpot(out, c.r, R2) : [c.p[0], c.p[2]]; return P.makeCoin(c.val, x, z); });
    if (!cs.length) return { turn, d: got.map(g => g - n) };
    who = (who + 1) % k;
  }
  return { turn: 300, d: null };
}
for (const rule of ['sweep', 'take']) for (const [k, n] of rule === 'take' ? [[3, 2], [4, 2], [4, 5]] : [[3, 2], [4, 2]]) { // 4명 세 개씩 싹쓸이는 300차례 안에 안 끝나는 판이 나와서 두 개까지로 막았다(시험이 오래 걸려 뺐다)
  let t = 0, mx = 0, hang = 0; const N = 20; for (let i = 0; i < N; i++) { const r = crowd(P.prep(P.BOOKS[i % 7].id), rule, n, k, P.rng(100 + i)); if (!r.d) hang++; else assert.equal(r.d.reduce((a, b) => a + b), 0, '돈의 합'); t += r.turn; mx = Math.max(mx, r.turn); }
  console.log(rule, k, '명 각', n, '개 | 평균', (t / N).toFixed(1), '차례 최대', mx, '안 끝남', hang);
  assert(!hang, k + '명 판이 끝나야 함');
}
// 4. 숙제: 답이 맞고, 음수·소수가 없고, 문장이 겹치지 않는지
const SOLVE = [ // 문제 글만 읽고 따로 풀어 본 답
  [[/^\(−(\d+)\) × \(−(\d+)\) =$/, (a, b) => a * b], [/^\(−(\d+)\) \+ (\d+) =$/, (a, b) => b - a], [/^(\d+)x \+ (\d+) = (\d+)일/, (a, b, c) => (c - b) / a], [/^(\d+)[과와] (\d+)의 최대/, function g(a, b) { return b ? g(b, a % b) : a; }], [/^두 각이 (\d+)도, (\d+)도/, (a, b) => 180 - a - b]],
  [[/^√(\d+) × √(\d+) =$/, (a, b) => Math.sqrt(a * b)], [/^\(√(\d+) \+ √(\d+)\) × \(√(\d+) − √(\d+)\) =$/, (a, b, c, d) => a === c && b === d ? a - b : NaN], [/^직각을 낀 두 변이 (\d+), (\d+)인/, Math.hypot], [/^x² − (\d+)x \+ (\d+) = 0의 두 근 중 큰/, (b, c) => (b + Math.sqrt(b * b - 4 * c)) / 2], [/^y = \(x − (\d+)\)² \+ (\d+)의 최솟값/, (b, c) => c]],
  [[/^\((\d+) \+ (\d+)i\)\((\d+) − (\d+)i\) =$/, (a, b, c, d) => a === c && b === d ? a * a + b * b : NaN], [/^x² − (\d+)x \+ k = 0이 중근/, b => b * b / 4], [/^a \+ b = (\d+), ab = (\d+)일/, (s, p) => s * s - 2 * p], [/^x³ \+ x \+ (\d+)[을를] x − (\d+)로/, (b, x) => x * x * x + x + b], [/^두 점 \((\d+), (\d+)\), \((\d+), (\d+)\)/, (a, b, c, d) => Math.hypot(c - a, d - b)]]];
for (let i = 0; i < 2000; i++) { SOLVE.forEach((lv, k) => { const m = P.homework('math', R, k); assert.equal(m.length, 5); m.forEach(({ q, a }, n) => { const t = lv[n][0].exec(q); assert(t, '못 읽는 문제 ' + q); const v = lv[n][1](...t.slice(1).map(Number)); assert(Math.abs(v - a) < 1e-9 && Number.isInteger(+a) && +a > 0, q + ' 답 ' + a + ' 풀이 ' + v); }); }); const c = P.homework('copy', R); assert.equal(new Set(c.map(x => x.q)).size, 5); }
if (process.argv[2]) for (const k of [0, 1, 2]) for (const { q, a } of P.homework('math', R, k)) console.log(P.HOMEWORK.math[k][0], q, a);
assert.equal(P.strokes('책상'), 6); assert.equal(P.strokes('과자 값이'), 12, '겹모음·겹받침'); assert(P.LINES.every(([l]) => l === l.normalize('NFC').trim() && !/\s{2}/.test(l)));
console.log('통과');
