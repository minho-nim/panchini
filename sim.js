// 판치기 물리·규칙 숫자. 화면과 상대(AI)가 같은 계산을 쓴다. 길이 cm, 시간 초.
(function (root) {
  // 숫자는 모두 추정값이며 test.js 모의 대국으로 맞췄다.
  const CFG = {
    g: 500,          // 실제(981)보다 느리게: 도는 동전을 눈으로 볼 수 있게
    slap: 150,       // 힘 100%일 때 손 바로 옆 동전이 튀는 속도
    spin: 0.14,      // 튀는 속도 → 회전 속도. 힘 60%에서 반 바퀴
    push: 0.13,      // 바깥으로 밀리는 비율
    noise: 0.05,     // 같은 힘이어도 생기는 차이
    bounce: 0.3, rub: 0.4
  };
  const BOOKS = [
    { id: 'kor', name: '국어', w: 18.8, d: 25.7, h: 1.7, el: 1.0, fall: 9, price: 0, prank: '북어', tip: '무난해요. 처음이라면 이 책' },
    { id: 'math', name: '수학', w: 18.8, d: 25.7, h: 2.9, el: 0.9, fall: 5.5, price: 1200, prank: '잠학', tip: '두꺼워서 손 옆 동전만 튀어요' },
    { id: 'atlas', name: '사회과부도', w: 22, d: 29, h: 1.1, el: 0.92, fall: 15, price: 3000, prank: '사회과분노', tip: '넓고 멀리까지 울려요' },
    { id: 'music', name: '음악', w: 18.2, d: 23, h: 0.9, el: 1.2, fall: 9, price: 800, prank: '으악', tip: '얇아서 잘 튀고, 잘 떨어져요' },
    { id: 'pe', name: '체육', w: 18.8, d: 25.7, h: 1.2, el: 1.08, fall: 12, price: 2000, prank: '제육볶음', tip: '잘 튀고 멀리 울려요. 여러 개를 한 번에' },
    { id: 'dict', name: '영어사전', w: 15, d: 21, h: 4.4, el: 0.85, fall: 4.5, price: 2500, prank: '졸음사전', tip: '작고 두꺼운 고수용. 떨어뜨리기 쉬워요' },
    { id: 'sat', name: '수능 문제지', w: 21, d: 29, h: 0.5, el: 0.86, fall: 14, price: 1500, plain: true, prank: '찍신강림', tip: '넓고 얇은 종이 뭉치. 약하지만 멀리 울려요' }
  ];
  // 손 모양: rx·rz 덮는 넓이, pow 세기, fall 울리는 넓이
  const HANDS = {
    palm: { name: '손바닥', rx: 2.9, rz: 4.5, pow: 1, fall: 1 },
    cup: { name: '오목손', rx: 2.5, rz: 3.9, pow: 0.9, fall: 1.6 },
    blade: { name: '손날', rx: 1.15, rz: 4.6, pow: 1.08, fall: 0.5 }
  };
  // 펼친 책: 넓고 낮고 덜 튄다. 가운데 골 너머로는 힘이 절반만 간다
  const OPEN = { w: 1.55, h: 0.6, el: 0.9, fall: 1.25, gutter: 0.55 };
  const WEAR = { hit: 0.012, loss: 0.25, fix: 200 }; // 세게 칠수록 낡고, 다 낡으면 25% 덜 튄다
  function prep(id, open, wear) {
    const b = { ...BOOKS.find(k => k.id === id), open: !!open, gutter: 1 };
    if (open) { b.w *= OPEN.w; b.h *= OPEN.h; b.el *= OPEN.el; b.fall *= OPEN.fall; b.gutter = OPEN.gutter; }
    b.el *= 1 - WEAR.loss * (wear || 0); return b;
  }
  const COINS = {
    100: { r: 1.2, m: 5.4 }, 500: { r: 1.325, m: 7.7 }
  };
  const T = 0.18; // 동전 두께

  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function axis(q, i) { // 회전한 축 i(0 x, 1 y, 2 z)
    const [x, y, z, w] = q;
    if (i === 0) return [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)];
    if (i === 1) return [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
    return [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
  }
  function turn(q, wx, wy, wz, dt) {
    const [x, y, z, w] = q, h = dt / 2;
    q[0] += h * (wx * w + wy * z - wz * y); q[1] += h * (wy * w + wz * x - wx * z);
    q[2] += h * (wz * w + wx * y - wy * x); q[3] += h * (-wx * x - wy * y - wz * z);
    const l = Math.hypot(q[0], q[1], q[2], q[3]); for (let i = 0; i < 4; i++) q[i] /= l;
  }
  function makeCoin(val, x, z, yaw = 0) {
    return { val, r: COINS[val].r, m: COINS[val].m, p: [x, T / 2, z], v: [0, 0, 0], w: [0, 0, 0], q: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], rest: true, off: false, still: 0, held: false };
  }
  const isBack = c => axis(c.q, 1)[1] < 0;
  const clone = c => ({ ...c, p: [...c.p], v: [...c.v], w: [...c.w], q: [...c.q] });

  // shot: {x, z, power 0~1, bend -1(오목)~1(볼록), hand}
  function slap(coins, book, shot, rand) {
    const H = HANDS[shot.hand] || HANDS.palm, up = Math.max(shot.bend, 0), dn = Math.max(-shot.bend, 0);
    for (const c of coins) {
      const dx = c.p[0] - shot.x, dz = c.p[2] - shot.z, d = Math.hypot(dx, dz) || 0.01;
      const e = Math.hypot(dx / H.rx, dz / H.rz);
      c.held = e < 1; c.turns = 0;
      if (c.held) continue;
      const gap = d * (1 - 1 / e), ux = dx / d, uz = dz / d;
      const n = CFG.noise * (1 + up), j = () => 1 + (rand() * 2 - 1) * n;
      const vy = CFG.slap * H.pow * (c.p[0] * shot.x < 0 ? book.gutter || 1 : 1) * shot.power * book.el * (1 + 0.28 * up - 0.12 * dn) * Math.exp(-gap / (book.fall * H.fall)) * Math.pow(5.4 / c.m, 0.08) * j();
      if (vy < 12) continue;
      c.turns = vy * vy * 2 * CFG.spin / (CFG.g * 6.283); // 공중에서 도는 바퀴 수(예상)
      const w = vy * CFG.spin * j(), a = (rand() - 0.5) * 0.3 * (1 + up);
      const ax = ux * Math.cos(a) - uz * Math.sin(a), az = ux * Math.sin(a) + uz * Math.cos(a);
      c.v = [ax * vy * CFG.push + Math.sign(c.p[0]) * up * 9 - c.p[0] * dn * 2.6, vy, az * vy * CFG.push - c.p[2] * dn * 0.8];
      c.w = [az * w, (rand() - 0.5) * 3, -ax * w];
      c.rest = false; c.still = 0;
    }
  }

  function step(coins, book, dt, onHit) {
    const hw = book.w / 2, hd = book.d / 2;
    for (const c of coins) {
      if (c.rest) continue;
      c.age = (c.age || 0) + dt;
      c.v[1] -= CFG.g * dt;
      for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt;
      turn(c.q, c.w[0], c.w[1], c.w[2], dt);
      if (!c.off && (Math.abs(c.p[0]) > hw || Math.abs(c.p[2]) > hd) && c.p[1] < 0.6) c.off = true;
      if (c.off) { // 책 옆면을 뚫지 않게 바깥으로 민다
        const ox = Math.abs(c.p[0]) - hw, oz = Math.abs(c.p[2]) - hd, i = ox > oz ? 0 : 2;
        if (Math.max(ox, oz) < c.r + 0.1) c.p[i] += Math.sign(c.p[i]) * 25 * dt;
      }
      const ground = c.off ? -book.h : 0;
      if (c.p[1] - c.r - T > ground) continue;
      const X = axis(c.q, 0), N = axis(c.q, 1), Z = axis(c.q, 2);
      const Id = 1 / (0.25 * c.r * c.r), Ia = 1 / (0.5 * c.r * c.r); // 질량 1 기준
      let deep = 0, hit = 0;
      for (let k = 0; k < 20; k++) {
        const th = (k >> 1) * Math.PI / 5, s = k & 1 ? T / 2 : -T / 2, cs = Math.cos(th) * c.r, sn = Math.sin(th) * c.r;
        const rx = X[0] * cs + Z[0] * sn + N[0] * s, ry = X[1] * cs + Z[1] * sn + N[1] * s, rz = X[2] * cs + Z[2] * sn + N[2] * s;
        const pen = ground - (c.p[1] + ry);
        if (pen <= 0) continue;
        if (!c.off && (Math.abs(c.p[0] + rx) > hw || Math.abs(c.p[2] + rz) > hd)) continue;
        if (pen > deep) deep = pen;
        const vx = c.v[0] + c.w[1] * rz - c.w[2] * ry, vy = c.v[1] + c.w[2] * rx - c.w[0] * rz, vz = c.v[2] + c.w[0] * ry - c.w[1] * rx;
        if (vy >= 0) continue;
        const push = (jx, jy, jz) => {
          c.v[0] += jx; c.v[1] += jy; c.v[2] += jz;
          const tx = ry * jz - rz * jy, ty = rz * jx - rx * jz, tz = rx * jy - ry * jx, dn = (tx * N[0] + ty * N[1] + tz * N[2]) * (Ia - Id);
          c.w[0] += tx * Id + N[0] * dn; c.w[1] += ty * Id + N[1] * dn; c.w[2] += tz * Id + N[2] * dn;
        };
        const kin = (a, b, d) => { const t0 = ry * d - rz * b, t1 = rz * a - rx * d, t2 = rx * b - ry * a, tn = t0 * N[0] + t1 * N[1] + t2 * N[2]; return 1 + (t0 * t0 + t1 * t1 + t2 * t2) * Id + tn * tn * (Ia - Id); };
        const jn = -vy * (1 + (vy < -14 ? CFG.bounce : 0)) / kin(0, 1, 0);
        push(0, jn, 0); hit = Math.max(hit, -vy);
        const vt = Math.hypot(vx, vz);
        if (vt > 0.01) { const a = -vx / vt, b = -vz / vt, jt = Math.min(CFG.rub * jn, vt / kin(a, 0, b)); push(a * jt, 0, b * jt); }
      }
      if (deep) {
        c.p[1] += deep * 0.6;
        const k = Math.exp(-5 * dt); for (let i = 0; i < 3; i++) { c.w[i] *= k; c.v[i] *= k; }
        if (hit > 18 && onHit) onHit(c, hit);
      }
      const flat = Math.abs(N[1]), slow = Math.hypot(...c.v) < 7 && Math.hypot(...c.w) < 5;
      if (flat < 0.5 && c.age > 1.6) c.w[0] += 30 * dt; // 모서리로 선 동전은 넘어뜨린다
      c.still = flat > 0.96 && slow && c.p[1] < ground + T * 2 ? c.still + dt : 0;
      if (c.still > 0.06 || c.age > 5) settle(c, ground);
    }
    // 겹친 동전은 옆으로 밀어낸다
    // shortcut: 동전이 포개지지 않고 미끄러짐, 포개기 기술을 넣을 때 고침
    for (let i = 0; i < coins.length; i++) for (let j = i + 1; j < coins.length; j++) {
      const a = coins[i], b = coins[j], dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2], d = Math.hypot(dx, dz) || 0.01, over = a.r + b.r + 0.02 - d;
      if (over <= 0 || Math.abs(a.p[1] - b.p[1]) > T * 1.4 || a.off !== b.off) continue;
      const s = Math.min(over, 22 * dt) / 2, ux = dx / d, uz = dz / d;
      a.p[0] -= ux * s; a.p[2] -= uz * s; b.p[0] += ux * s; b.p[2] += uz * s;
      for (const c of [a, b]) if (c.rest && !c.off && (Math.abs(c.p[0]) > hw || Math.abs(c.p[2]) > hd)) { c.rest = false; c.still = 0; c.age = 0; }
    }
  }
  function settle(c, ground) {
    const up = axis(c.q, 1)[1] >= 0, X = axis(c.q, 0), yaw = Math.atan2(-X[2], X[0]), s = Math.sin(yaw / 2), k = Math.cos(yaw / 2);
    c.q = up ? [0, s, 0, k] : [k, 0, -s, 0]; // 뒷면은 x축으로 반 바퀴 더
    c.p[1] = ground + T / 2; c.v = [0, 0, 0]; c.w = [0, 0, 0]; c.rest = true; c.age = 0;
  }
  function busy(coins) {
    if (coins.some(c => !c.rest)) return true;
    for (let i = 0; i < coins.length; i++) for (let j = i + 1; j < coins.length; j++) {
      const a = coins[i], b = coins[j];
      if (a.off === b.off && Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) < a.r + b.r) return true;
    }
    return false;
  }
  function run(coins, book, shot, rand, dt = 1 / 240) {
    const cs = coins.map(clone); slap(cs, book, shot, rand);
    for (let t = 0; t < 6 && busy(cs); t += dt) step(cs, book, dt);
    return cs;
  }
  // 이 자리에서 한 동전이 잘 넘어가는 힘의 범위(연습 눈금)
  function sweet(coins, book, shot, rand) {
    const t = coins.filter(c => !isBack(c)).sort((a, b) => Math.hypot(a.p[0] - shot.x, a.p[2] - shot.z) - Math.hypot(b.p[0] - shot.x, b.p[2] - shot.z)), H = HANDS[shot.hand] || HANDS.palm;
    const c = t.find(k => Math.hypot((k.p[0] - shot.x) / H.rx, (k.p[2] - shot.z) / H.rz) >= 1); if (!c) return null;
    let best = null, from = null;
    for (let p = 30; p <= 105; p += 5) {
      let ok = 0; if (p <= 100) for (let k = 0; k < 5; k++) { const r = run([c], book, { ...shot, power: p / 100 }, rand, 1 / 160)[0]; if (!r.off && isBack(r)) ok++; }
      if (ok >= 3) { if (from === null) from = p; } else if (from !== null) { if (!best || p - from > best[1] - best[0]) best = [from, p]; from = null; }
    }
    return best && [(best[0] - 2) / 100, (best[1] - 3) / 100];
  }
  function freeSpot(coins, r, rand) {
    let best = [0, 0], bd = -1;
    for (let i = 0; i < 30; i++) {
      const x = (rand() - 0.5) * 9, z = (rand() - 0.5) * 11;
      const m = Math.min(9, ...coins.filter(c => !c.off).map(c => Math.hypot(c.p[0] - x, c.p[2] - z) - c.r - r));
      if (m > bd) { bd = m; best = [x, z]; if (m > 0.8 && i > 3) break; }
    }
    return best;
  }
  function layout(val, n, rand) {
    const out = [], ring = n < 3 ? 1.7 : 1.5 + n * 0.32, a0 = rand() * 6.28;
    for (let i = 0; i < n; i++) { const a = a0 + i * 2 * Math.PI / n; out.push(makeCoin(val, Math.cos(a) * ring, Math.sin(a) * ring, (rand() - 0.5) * 0.8)); }
    return out;
  }
  // 친 뒤 결과. sweep: 모두 숫자 면이면 판돈 전부, take: 넘긴 동전만 가져감
  function judge(before, after, rule) {
    const foul = after.some(c => c.off), won = [];
    after.forEach((c, i) => { if (!foul && rule === 'take' && isBack(c) && !isBack(before[i])) won.push(i); });
    return { foul, won, sweep: !foul && rule === 'sweep' && after.every(isBack) };
  }
  const RIVALS = [ // purse: 처음 주머니 돈(추정). 다 털면 다시 채워 온다
    { id: 'jjak', name: '짝꿍', say: '한 판만 하자!', tries: 5, pw: 0.17, aim: 1.7, purse: 2000 },
    { id: 'ban', name: '반장', say: '쉬는 시간 5분 남았어.', tries: 16, pw: 0.1, aim: 1.0, purse: 6000 },
    { id: 'jjang', name: '뒷자리 고수', say: '…동전 꺼내.', tries: 50, pw: 0.045, aim: 0.45, purse: 10000 }
  ];
  function score(coins, book, shot, rule, rand) {
    const out = run(coins, book, shot, rand, 1 / 160), r = judge(coins, out, rule);
    return (r.foul ? -8 : 0) + (r.sweep ? 50 : 0) + r.won.length * 5 + (rule === 'sweep' ? out.filter(isBack).length * 2 : 0) + rand() * 0.5;
  }
  function think(coins, book, rule, lv, rand) {
    const cand = [];
    const L = RIVALS[lv];
    for (let i = 0; i < L.tries; i++) {
      const t = coins[Math.floor(rand() * coins.length)], a = rand() * 6.28, k = 1.1 + rand() * 0.8, hand = lv ? ['palm', 'cup', 'blade'][Math.floor(rand() * 3)] : 'palm', H = HANDS[hand];
      const shot = { hand, x: clamp(t.p[0] + Math.cos(a) * H.rx * k, book.w / 2 - 1), z: clamp(t.p[2] + Math.sin(a) * H.rz * k, book.d / 2 - 1), power: 0.35 + rand() * 0.6, bend: rand() < 0.5 ? 0 : rand() * 1.6 - 0.8 };
      cand.push({ shot, s: score(coins, book, shot, rule, rand) });
    }
    // 운 좋게 한 번 잘된 수를 믿지 않도록 상위 후보는 다시 쳐 보고 평균을 낸다
    const top = cand.sort((p, q) => q.s - p.s).slice(0, lv ? 2 + lv * 3 : 1);
    for (const c of top) if (lv) { let t = 0; for (let k = 0; k < 4; k++) t += score(coins, book, { ...c.shot, power: c.shot.power + (rand() - 0.5) * L.pw }, rule, rand); c.s = t / 4; }
    const best = top.sort((p, q) => q.s - p.s)[0].shot;
    const e = () => rand() + rand() - 1;
    return { hand: best.hand, x: clamp(best.x + e() * L.aim, book.w / 2 - 1), z: clamp(best.z + e() * L.aim, book.d / 2 - 1), power: Math.min(1, Math.max(0.15, best.power + e() * L.pw)), bend: best.bend };
  }
  // 숙제: 돈이 다 떨어졌을 때 상대 숙제를 대신 해 주고 번다. 다섯 문제, 맞힌 문제마다 돈
  const HOMEWORK = { n: 5, pay: 100 };
  const LINES = ['쉬는 시간 종이 울리자 모두 책상 앞으로 모였다.', '국어책은 두꺼워서 동전이 잘 넘어간다.', '선생님 발소리가 들리면 책부터 덮는다.', '나는 어제 딴 돈으로 떡볶이를 샀다.', '손바닥이 빨개졌지만 하나도 안 아프다.', '창가 자리는 햇볕이 들어서 졸리다.', '짝꿍이 지우개를 반으로 잘라 주었다.', '급식에 돈가스가 나오는 날은 다 같이 뛴다.', '칠판 당번은 우유도 가지러 가야 한다.', '비가 와서 체육 시간에 교실에 남았다.', '반장은 떠든 사람 이름을 칠판에 적었다.', '집에 가는 길에 문방구에 들렀다.', '오늘 배운 노래를 하루 종일 흥얼거렸다.', '숙제를 안 해 왔더니 배가 아픈 것 같다.', '고수는 뒷자리에서 말없이 동전을 닦는다.'];
  function homework(kind, rand) {
    const r = (a, b) => a + Math.floor(rand() * (b - a + 1));
    if (kind === 'copy') { const l = [...LINES]; return Array.from({ length: HOMEWORK.n }, () => { const q = l.splice(r(0, l.length - 1), 1)[0]; return { q, a: q }; }); }
    const a = r(24, 68), b = r(13, 29), c = r(52, 96), d = r(17, 48), e = r(6, 9), f = r(4, 9), g = r(12, 19), h = r(3, 6), i = r(3, 9), j = r(4, 9), k = r(5, 20); // 쉬운 것부터 5학년쯤까지
    return [[`${a} + ${b}`, a + b], [`${c} - ${d}`, c - d], [`${e} × ${f}`, e * f], [`${g} × ${h}`, g * h], [`${i * j} ÷ ${i} + ${k}`, j + k]].map(([q, v]) => ({ q, a: String(v) }));
  }
  const strokes = t => [...t].reduce((n, ch) => { const s = ch.charCodeAt(0) - 0xac00; if (s < 0 || s > 11171) return n + 1; const v = (s / 28 | 0) % 21, z = s % 28; return n + 2 + [9, 10, 11, 14, 15, 16, 19].includes(v) + (z ? 1 : 0) + [3, 5, 6, 9, 10, 11, 12, 13, 14, 15, 18].includes(z); }, 0); // 자판을 누르는 횟수
  const clamp = (v, m) => Math.max(-m, Math.min(m, v));
  root.Pan = { CFG, HANDS, WEAR, prep, BOOKS, COINS, RIVALS, T, rng, axis, clone, slap, step, busy, run, sweet, layout, freeSpot, makeCoin, isBack, judge, think, clamp, HOMEWORK, LINES, homework, strokes };
})(typeof window === 'undefined' ? globalThis : window);
