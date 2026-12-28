// node test.js — 물리와 모의 대국 확인
require('./sim.js'); const P = globalThis.Pan, assert = require('assert');
const R = P.rng(7), pct = (a, b) => (100 * a / b).toFixed(0) + '%';
// 1. 힘에 따라 넘어가는 비율: 너무 약하면 안 넘어가고, 가운데 힘이 가장 좋다
const rate = (book, power, gap, bend = 0) => { let f = 0, o = 0; for (let i = 0; i < 200; i++) { const r = P.run([P.makeCoin(100, 0, 0)], book, { x: -(P.CFG.handX + gap), z: 0, power, bend }, R)[0]; if (r.off) o++; else if (P.isBack(r)) f++; } return [f / 200, o / 200]; };
for (const b of P.BOOKS) for (const gap of [0.5, 3]) console.log(b.name, '틈', gap, [.2,.3,.4,.5,.6,.7,.8,.9,1].map(p => { const [f, o] = rate(b, p, gap); return p * 100 + ':' + pct(f, 1) + '/' + pct(o, 1); }).join('  '));
assert(rate(P.BOOKS[0], .2, .5)[0] < .05, '약한 힘으로 넘어가면 안 됨');
assert(Math.max(...[.4,.5,.6,.7].map(p => rate(P.BOOKS[0], p, .5)[0])) > .6, '알맞은 힘이면 넘어가야 함');
// 2. 손에 눌린 동전은 그대로
const held = P.run([P.makeCoin(100, 0, 0)], P.BOOKS[0], { x: 1, z: 1, power: 1, bend: 0 }, R)[0]; assert(!P.isBack(held) && held.p[0] === 0);
// 3. 모의 대국: 끝나는지, 실력 차이가 나는지
function match(book, rule, n, slaps, lv, first) {
  let cs = P.layout(100, n * 2, R), who = first, got = [0, 0];
  for (let turn = 1; turn < 200; turn++) {
    for (let s = 0; s < slaps; s++) {
      const out = P.run(cs, book, P.think(cs, book, rule, lv[who], R), R), j = P.judge(cs, out, rule);
      for (const c of out) assert(c.p.concat(c.q).every(Number.isFinite), 'NaN');
      if (j.sweep) return { who, turn };
      got[who] += j.won.length;
      cs = out.filter((c, i) => !j.won.includes(i)).map(c => { if (!c.off && !(j.foul && rule === 'take' && P.isBack(c))) return c; const [x, z] = c.off ? P.freeSpot(out, c.r, R) : [c.p[0], c.p[2]]; return P.makeCoin(c.val, x, z); });
      if (!cs.length) return { who: got[0] === got[1] ? -1 : got[0] > got[1] ? 0 : 1, turn };
      if (j.foul) break;
    }
    who = 1 - who;
  }
  return { who: -1, turn: 200 };
}
for (const rule of ['sweep', 'take']) for (const n of [1, 2, 3]) for (const slaps of [1, 2]) {
  const row = [[0, 1], [1, 2], [0, 2]].map(lv => { let w = 0, t = 0, mx = 0; const N = 40; for (let i = 0; i < N; i++) { const r = match(P.BOOKS[i % 4], rule, n, slaps, lv, i >> 2 & 1); if (r.who === 1) w++; t += r.turn; mx = Math.max(mx, r.turn); } assert(mx < 200, '끝나지 않는 판'); return `${lv.join('대')} 고수승 ${pct(w, N)} 평균 ${(t / N).toFixed(1)}차례 최대 ${mx}`; });
  console.log(rule, '각', n, '개', slaps, '방 |', row.join(' | '));
}
console.log('통과');
