// 판치니 화면·조작·소리·차례. 물리와 숫자는 sim.js
{
const NAME = '판치니'; // 게임 이름은 여기와 index.html의 title
const P = window.Pan, $ = id => document.getElementById(id), rand = P.rng(Date.now());
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const won = n => n.toLocaleString('ko-KR') + '원';

const SERVER = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'ws://localhost:8787' : /\.workers\.dev$/.test(location.hostname) ? 'wss://' + location.host : ''; // 방 서버는 게임과 같은 주소에 있다. github.io에는 서버가 없어 '준비 중'. shortcut: 내 도메인은 아직 모름, 도메인을 붙이면 여기에 더한다
const N = { on: false, busy: false, peer: false, host: false, code: '', money: 0, tip: '', mid: 0, known: false, hw: false, offer: null, ask: null, last: null, queue: null, play: null, wait: 0 }, net = window.PanNet(SERVER, m => onNet(m)); // 방 상태

/* ---------- 저장 ---------- */
const KEY = 'panohmino-v1'; // 옛 이름 그대로 둔다. 바꾸면 하던 기록이 사라진다
const save = { wallet: 2000, book: 'kor', rival: 0, rule: 'sweep', open: 0, hand: 'palm', own: ['kor'], wear: {}, fixed: {}, wins: {}, coin: 100, n: 2, mute: false, calm: false, guide: true, played: 0, mode: 'solo', way: 'duo', fw: 2000, fw2: 2000, rw: P.RIVALS.map(r => r.purse) }; // fw·fw2: 친구랑 할 때 쓰는 내 돈·친구 돈, rw: 상대마다 남은 돈
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* 저장 없이도 된다 */ }
if (save.rival === P.RIVALS.length) { save.rival = 0; save.mode = 'duo'; } // 예전 저장: 상대 번호 3 = 친구
if (!['solo', 'duo', 'net'].includes(save.mode)) save.mode = 'solo'; if (save.way !== 'net') save.way = 'duo';
if (!Array.isArray(save.rw) || save.rw.length !== P.RIVALS.length || !save.rw.every(Number.isFinite)) save.rw = P.RIVALS.map(r => r.purse);
for (const k of ['fw', 'fw2']) if (!Number.isFinite(save[k])) save[k] = 2000;
const solo = () => save.mode === 'solo', duo = () => save.mode === 'duo', isNet = () => save.mode === 'net'; // 혼자, 한 폰으로 둘이, 방 코드로 각자
let G = save; // 이번 판의 책·규칙·판돈. 방 대결은 서로 약속한 값
// 주머니 돈: 혼자 할 때와 친구랑 할 때를 따로 둔다. shortcut: 돈은 각자 기기에만 있어 고칠 수 있음, 순위표를 만들면 서버에 두기
function purse(w, add = 0) { if (w && isNet()) return N.money = Math.max(0, N.money + add); if (w && solo()) return save.rw[save.rival] = Math.max(0, save.rw[save.rival] + add); const k = solo() ? 'wallet' : w ? 'fw2' : 'fw'; return save[k] = Math.max(0, save[k] + add); }
if (!Array.isArray(save.own) || !save.own.includes('kor')) save.own = ['kor'];
for (const k of ['wear', 'fixed', 'wins']) if (!save[k] || typeof save[k] !== 'object') save[k] = {};
if (!save.own.includes(save.book) || !P.BOOKS.some(b => b.id === save.book)) save.book = 'kor';
if (!P.HANDS[save.hand]) save.hand = 'palm';
const rivalName = () => solo() ? P.RIVALS[save.rival].name : '친구';
const foeShort = () => rivalName().split(' ').pop(), broke = () => purse(0) < 100 ? 0 : (duo() || (isNet() && N.peer && N.known)) && purse(1) < 100 ? 1 : -1, poor = () => broke() >= 0; // 빈털터리가 누구인지. 0 나, 1 친구, -1 없음
const HWGO = () => { const k = broke(); return solo() ? `${foeShort()} 숙제 해 주기` : k ? (duo() ? '친구가 내 숙제 해 주기' : '친구에게 숙제 시키기') : '친구 숙제 해 주기'; };
const human = w => w === 0 || duo();
if (!P.COINS[save.coin]) save.coin = 100;
if (!P.RIVALS[save.rival]) save.rival = 0;
if (!Number.isFinite(save.wallet)) save.wallet = 2000;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } };

/* ---------- 그림(캔버스로 직접 그림) ---------- */
function cv(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
const F = '"Gothic A1","Apple SD Gothic Neo","Malgun Gothic",sans-serif', FM = '"Nanum Myeongjo","AppleMyungjo",Batang,serif', FP = '"Nanum Pen Script",' + F;
const pic = u => { const i = new Image(); i.src = u; return i; }, kids = [0, 1, 2, 3].map(i => pic(`img/seat-${i}.webp`)); // 표지 삽화: 건너편 친구들과 같은 미노피아 그림(scripts/people.py)
// 요즘 교과서처럼: 밝은 바탕, 큰 과목명, 학년 동그라미, 둥근 삽화 칸, 이름 칸, 출판사. 출판사는 지어낸 이름이다. 실제 출판사·기관 로고는 쓰지 않는다
const BOOKLOOK = { // 바탕, 강조 색, 펼친 쪽 삽화 칸 색, 펼친 쪽 친구, 단원. 2017~2026년 고등학교 교과서(2015·2022 개정) 표지를 보고 맞췄다
  kor: ['#f4efe4', '#1f7a72', '#d6ebe7', [3, 0], '3. 문학의 갈래'],
  math: ['#1f3c6e', '#f2a41c', '#d6e0f0', [1], '2. 방정식과 부등식'],
  atlas: ['#eef1ea', '#2e8b57', '#d9ecdf', [3], '2. 우리나라의 지형'],
  music: ['#f6dde3', '#c8365f', '#f9d2e1', [2], '1. 음악의 요소'],
  pe: ['#f3ede2', '#d9572b', '#fddccf', [0], '4. 경쟁 활동'],
  dict: ['#3b1f2b', '#d8b56a', '#e2dcfa', [1], 'A부터 Z까지'],
  sat: ['#3a3a40', '#3a3a40', '#e2e0d8', [2], '동전 영역']
};
const round = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const kid = (g, i, x, y, s) => { const k = kids[i]; if (!k.naturalWidth) return; const c = k.naturalHeight * .79; g.drawImage(k, 0, 0, k.naturalWidth, c, x - s / 2, y - s * .79, s, s * .79); }; // 아래쪽 들고 있는 기기는 잘라 낸다
const PROP = { // 삽화 칸 안의 과목 소품. x, y, w, h는 칸
  kor(g, x, y, w, h, c) { // 원고지
    g.strokeStyle = c + '66'; g.lineWidth = 2; const s = 40; for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) g.strokeRect(x + 22 + q * s, y + 26 + r * (s + 8), s, s);
    g.fillStyle = '#2b3f8c'; g.font = `34px ${FP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...'판치기는'].forEach((t, q) => g.fillText(t, x + 22 + s / 2 + q * s, y + 26 + s / 2 + 2)); [...'재밌다'].forEach((t, q) => g.fillText(t, x + 22 + s / 2 + q * s, y + 26 + s * 1.5 + 10)); g.textAlign = 'left';
  },
  math(g, x, y, w, h, c) { // 모눈종이, 자, 직각삼각형
    g.strokeStyle = c + '33'; g.lineWidth = 1.5; for (let u = x; u < x + w; u += 22) { g.beginPath(); g.moveTo(u, y); g.lineTo(u, y + h); g.stroke(); } for (let v = y; v < y + h; v += 22) { g.beginPath(); g.moveTo(x, v); g.lineTo(x + w, v); g.stroke(); }
    g.save(); g.translate(x + 30, y + 40); g.rotate(-.18); g.fillStyle = '#fdfdf7'; g.fillRect(0, 0, 250, 42); g.strokeStyle = '#555'; g.lineWidth = 1.5; g.strokeRect(0, 0, 250, 42); g.fillStyle = '#333'; g.font = `15px ${F}`;
    for (let i = 0; i <= 24; i++) { g.fillRect(8 + i * 10, 0, 1.5, i % 5 ? 8 : 15); if (!(i % 10)) g.fillText(i / 10, 4 + i * 10, 30); } g.restore();
    g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 40, y + h - 30); g.lineTo(x + 40, y + h - 160); g.lineTo(x + 170, y + h - 30); g.closePath(); g.stroke(); g.lineWidth = 2.5; g.strokeRect(x + 40, y + h - 52, 22, 22);
    g.fillStyle = '#2b3f8c'; g.font = `40px ${FP}`; g.fillText('3 : 4', x + 80, y + h - 120);
  },
  atlas(g, x, y, w, h, c) { // 동네 지도: 강, 길, 학교 표시, 방위표
    g.fillStyle = '#f7f3e3'; g.fillRect(x, y, w, h); g.strokeStyle = '#8cc6e8'; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 10, y + h * .25); g.bezierCurveTo(x + w * .3, y + h * .1, x + w * .35, y + h * .7, x + w + 10, y + h * .55); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 10; for (const [a, b, d, e] of [[.05, .82, .95, .78], [.22, 0, .3, 1], [.62, 0, .7, 1]]) { g.beginPath(); g.moveTo(x + w * a, y + h * b); g.lineTo(x + w * d, y + h * e); g.stroke(); }
    g.strokeStyle = '#d9cfae'; g.lineWidth = 2; for (const [a, b, d, e] of [[.05, .82, .95, .78], [.22, 0, .3, 1], [.62, 0, .7, 1]]) { g.beginPath(); g.moveTo(x + w * a, y + h * b); g.lineTo(x + w * d, y + h * e); g.stroke(); }
    g.lineCap = 'butt'; g.fillStyle = c; g.fillRect(x + w * .36, y + h * .78 - 34, 30, 24); g.beginPath(); g.moveTo(x + w * .36 - 4, y + h * .78 - 34); g.lineTo(x + w * .36 + 15, y + h * .78 - 50); g.lineTo(x + w * .36 + 34, y + h * .78 - 34); g.fill();
    g.fillStyle = '#333'; g.font = `18px ${F}`; g.fillText('학교', x + w * .36 - 2, y + h * .78 + 2);
    const cx = x + 46, cy = y + 50; g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 24, 0, 7); g.stroke(); g.fillStyle = '#c62f22'; g.beginPath(); g.moveTo(cx, cy - 22); g.lineTo(cx - 7, cy); g.lineTo(cx + 7, cy); g.fill(); g.fillStyle = '#333'; g.beginPath(); g.moveTo(cx, cy + 22); g.lineTo(cx - 7, cy); g.lineTo(cx + 7, cy); g.fill(); g.font = `16px ${F}`; g.textAlign = 'center'; g.fillText('북', cx, cy - 30); g.textAlign = 'left';
  },
  music(g, x, y, w, h, c) { // 오선과 리코더
    g.strokeStyle = '#3d2531'; g.fillStyle = '#3d2531'; g.lineWidth = 2; const s = i => y + 40 + i * 13; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x, s(i)); g.lineTo(x + w, s(i)); g.stroke(); }
    for (const [u, i] of [[40, 3], [80, 2], [120, 2.5], [160, 1], [200, 1.5]]) { g.beginPath(); g.ellipse(x + u, s(i), 8, 6, -.35, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + u + 7, s(i) - 2); g.lineTo(x + u + 7, s(i) - 40); g.stroke(); }
    g.save(); g.translate(x + 60, y + h - 40); g.rotate(-.95); g.fillStyle = '#f5ecd8'; round(g, 0, -11, 230, 22, 10); g.fill(); g.strokeStyle = '#a88f6a'; g.stroke(); g.fillStyle = '#5a4430'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(70 + i * 20, 0, 4, 0, 7); g.fill(); } g.fillStyle = '#e9dfc8'; round(g, 200, -15, 44, 30, 8); g.fill(); g.restore();
  },
  pe(g, x, y, w, h, c) { // 곧은 달리기 길과 줄넘기
    g.fillStyle = '#e07a4f'; g.fillRect(x, y + h * .58, w, h * .42); g.strokeStyle = '#fff'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { const v = y + h * .58 + i * h * .42 / 4; g.beginPath(); g.moveTo(x, v); g.lineTo(x + w, v); g.stroke(); }
    g.fillStyle = '#fff'; g.font = `20px ${F}`; for (let i = 0; i < 4; i++) g.fillText(i + 1, x + 14, y + h * .58 + i * h * .42 / 4 + 26); g.fillRect(x + 48, y + h * .58, 5, h * .42);
    g.strokeStyle = '#2b5fd0'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 40, y + h * .45); g.bezierCurveTo(x + 40, y - 10, x + 230, y - 10, x + 230, y + h * .45); g.stroke(); g.fillStyle = '#c62f22'; for (const u of [40, 230]) { round(g, x + u - 7, y + h * .45, 14, 40, 6); g.fill(); }
  },
  dict(g, x, y, w, h, c) { // 글자 블록
    const B = [['A', 30, 40, -.12], ['B', 96, 70, .1], ['C', 40, 120, .06], ['가', 110, 150, -.08], ['Z', 60, 200, .14]];
    for (const [t, u, v, a] of B) { g.save(); g.translate(x + u + 28, y + v + 28); g.rotate(a); g.fillStyle = '#fff'; round(g, -28, -28, 56, 56, 8); g.fill(); g.strokeStyle = c; g.lineWidth = 3; g.stroke(); g.fillStyle = c; g.font = `700 34px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 2); g.restore(); }
  }
};
const cover = b => cv(512, Math.round(512 * b.d / b.w), (g, w, h) => {
  const [bg, ink] = BOOKLOOK[b.id];
  if (b.plain) { COVER_SAT(g, w, h); } else {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); // 고등학교 교과서(2015·2022 개정): 바탕 한 색, 아래쪽을 채우는 큰 그림, 왼쪽 위 작은 '고등학교'와 과목명, 지은이 줄, 아래 작은 출판사
    SCENE[b.id](g, w, h, ink);
    const dark = b.id === 'math' || b.id === 'dict', fg = dark ? '#f6efe0' : '#1f1d1b', sub = dark ? '#f6efe0aa' : '#1f1d1b99';
    g.textBaseline = 'alphabetic'; g.fillStyle = sub; g.font = `700 18px ${F}`; g.fillText(b.id === 'dict' ? 'ENGLISH-KOREAN' : '고등학교', 40, 58);
    const n = b.name.length, z = n > 4 ? 62 : n > 3 ? 72 : 88; g.fillStyle = b.id === 'dict' ? '#d8b56a' : fg; g.font = `${b.id === 'kor' || b.id === 'dict' ? `800 ${z}px ${FM}` : `700 ${z}px ${F}`}`; g.fillText(b.name, 36, 58 + z);
    g.fillStyle = sub; g.font = `700 14px ${F}`; ['지은이  미노 · 미니엉', '외 3인'].forEach((t, i) => g.fillText(t, 40, 92 + z + i * 20)); g.fillRect(40, 72 + z, 26, 2);
    g.fillStyle = dark ? '#f6efe0' : ink; round(g, 40, h - 46, 20, 20, 4); g.fill(); g.fillStyle = dark ? bg : '#fff'; g.textAlign = 'center'; g.font = `700 13px ${F}`; g.fillText('판', 50, h - 31); g.textAlign = 'left'; g.fillStyle = fg; g.font = `700 15px ${F}`; g.fillText('판치니출판', 66, h - 30);
    if (b.id !== 'dict') { g.fillStyle = dark ? '#f6efe0' : '#1b1b1f'; g.font = `44px ${FP}`; g.save(); g.translate(w - 150, 54); g.rotate(-.05); g.fillText('2-3 미노', 0, 0); g.restore(); } // 네임펜으로 쓴 반과 이름(사전엔 안 씀)
  }
  g.fillStyle = '#0002'; g.fillRect(0, 0, 13, h); g.fillStyle = '#ffffff40'; g.fillRect(13, 0, 3, h); // 책등 쪽 접힌 자리
  used(g, w, h, b.id);
  if ((save.wins[b.id] || 0) >= 3) { // 세 번 이기면 표지에 낙서
    g.save(); g.textBaseline = 'top'; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#c62f22'; g.lineWidth = 9; g.beginPath(); g.moveTo(34, 120); g.lineTo(w * .62, 112); g.stroke(); g.translate(w * .42, 150); g.rotate(-.1); g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineJoin = 'round'; g.font = `76px ${FP}`; g.strokeText(b.prank, 0, 0); g.fillText(b.prank, 0, 0); g.restore();
  }
});
const SCENE = { // 표지 아래쪽 큰 그림. 판치기 소품(책·동전·손)으로 과목을 그린다
  kor(g, w, h, c) { // 펼친 책에서 자음이 새처럼 날아오른다
    const y = h * .7; g.fillStyle = '#e8dcc0'; g.beginPath(); g.moveTo(60, y); g.quadraticCurveTo(w / 2, y - 60, w / 2, y - 20); g.quadraticCurveTo(w / 2, y - 60, w - 40, y); g.lineTo(w - 40, y + 30); g.quadraticCurveTo(w / 2, y - 20, w / 2, y + 16); g.quadraticCurveTo(w / 2, y - 20, 60, y + 30); g.closePath(); g.fill();
    g.strokeStyle = '#b8a888'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(90, y + 4 + i * 5 - 20 + i * 2); g.quadraticCurveTo(170, y - 36 + i * 6, w / 2 - 14, y - 8 + i * 5); g.stroke(); }
    g.fillStyle = c; g.font = `800 34px ${FM}`; g.textAlign = 'center'; const L = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊ']; L.forEach((t, i) => { const a = i / L.length; g.save(); g.translate(w / 2 + Math.sin(a * 9) * 120 * a, y - 50 - a * 230); g.rotate(Math.sin(i) * .4); g.globalAlpha = 1 - a * .5; g.fillText(t, 0, 0); g.restore(); }); g.globalAlpha = 1; g.textAlign = 'left';
    g.fillStyle = '#c9c4b8'; g.beginPath(); g.ellipse(w / 2 + 60, y + 4, 16, 5, 0, 0, 7); g.fill(); g.fillStyle = '#e4e2dc'; g.beginPath(); g.ellipse(w / 2 + 60, y, 16, 5, 0, 0, 7); g.fill(); // 책 위 동전 하나
  },
  math(g, w, h, c) { // 좌표축 위로 그려지는 곡선과 접선
    const ox = 70, oy = h * .86; g.strokeStyle = '#f6efe055'; g.lineWidth = 1; for (let x = ox; x < w; x += 28) { g.beginPath(); g.moveTo(x, h * .34); g.lineTo(x, h); g.stroke(); } for (let y = oy; y > h * .34; y -= 28) { g.beginPath(); g.moveTo(16, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#f6efe0'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(ox, h * .34); g.lineTo(ox, h); g.moveTo(16, oy); g.lineTo(w, oy); g.stroke();
    g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= w - ox; x += 4) { const t = x / (w - ox); g.lineTo(ox + x, oy - (Math.sin(t * 6.2 - 1) * .5 + .5) * h * .4 - t * 30); } g.stroke();
    const tx = ox + (w - ox) * .42, t = .42, ty = oy - (Math.sin(t * 6.2 - 1) * .5 + .5) * h * .4 - t * 30; g.strokeStyle = '#f6efe0'; g.lineWidth = 2; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(tx - 130, ty + 120); g.lineTo(tx + 130, ty - 120); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#e4e2dc'; g.beginPath(); g.arc(tx, ty, 12, 0, 7); g.fill(); g.strokeStyle = '#9a978f'; g.lineWidth = 2; g.stroke(); // 접점에 놓인 동전
    g.fillStyle = '#f6efe0'; g.font = `700 22px ${F}`; g.fillText('y = f(x)', w - 140, h * .4);
  },
  atlas(g, w, h, c) { // 등고선 없이 길과 강, 학교가 있는 동네 지도
    const y0 = h * .38; g.fillStyle = '#f2ecd9'; g.fillRect(16, y0, w, h - y0); g.fillStyle = '#d7e7c4'; for (const [x, y, a, b] of [[40, y0 + 40, 160, 120], [300, y0 + 200, 180, 140], [60, y0 + 260, 120, 90]]) { round(g, x, y, a, b, 14); g.fill(); }
    g.strokeStyle = '#7fbfe0'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, y0 + 160); g.bezierCurveTo(w * .3, y0 + 110, w * .5, y0 + 300, w, y0 + 250); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 12; for (const [a, b, d, e] of [[0, y0 + 60, w, y0 + 90], [w * .3, y0, w * .38, h], [w * .7, y0, w * .64, h]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); } g.lineCap = 'butt';
    g.fillStyle = c; g.fillRect(w * .44, y0 + 150, 38, 26); g.beginPath(); g.moveTo(w * .44 - 4, y0 + 150); g.lineTo(w * .44 + 19, y0 + 132); g.lineTo(w * .44 + 42, y0 + 150); g.fill(); g.fillStyle = '#333'; g.font = `700 16px ${F}`; g.fillText('판치니고', w * .44 - 8, y0 + 196);
    const cx = w - 70, cy = y0 + 50; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 28, 0, 7); g.fill(); g.fillStyle = '#c62f22'; g.beginPath(); g.moveTo(cx, cy - 24); g.lineTo(cx - 8, cy); g.lineTo(cx + 8, cy); g.fill(); g.fillStyle = '#333'; g.beginPath(); g.moveTo(cx, cy + 24); g.lineTo(cx - 8, cy); g.lineTo(cx + 8, cy); g.fill();
  },
  music(g, w, h, c) { // 오선이 리본처럼 휘어 지나간다
    g.strokeStyle = '#3d2531'; g.lineWidth = 2.2; const f = (x, k) => h * .62 + Math.sin(x / 90 + 1) * 70 + k * 13; for (let k = 0; k < 5; k++) { g.beginPath(); for (let x = 0; x <= w; x += 6) g.lineTo(x, f(x, k)); g.stroke(); }
    g.fillStyle = '#3d2531'; for (const [x, k] of [[90, 1], [150, 2.5], [210, 3], [290, .5], [350, 2], [420, 3.5]]) { const y = f(x, k); g.beginPath(); g.ellipse(x, y, 10, 7, -.4, 0, 7); g.fill(); g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 9, y - 2); g.lineTo(x + 9, y - 46); g.stroke(); }
    g.fillStyle = c; g.globalAlpha = .9; g.beginPath(); g.arc(w * .72, h * .86, 70, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(w * .72, h * .86, 16, 0, 7); g.fill(); // 레코드판
  },
  pe(g, w, h, c) { // 곧은 달리기 길을 위에서 내려다본다
    const y0 = h * .42; g.fillStyle = c; g.fillRect(16, y0, w, h - y0); g.strokeStyle = '#fff'; g.lineWidth = 3; for (let i = 0; i <= 5; i++) { const y = y0 + 20 + i * (h - y0 - 20) / 5; g.beginPath(); g.moveTo(16, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#fff'; g.font = `700 26px ${F}`; for (let i = 0; i < 5; i++) g.fillText(i + 1, w - 50, y0 + 20 + (i + .7) * (h - y0 - 20) / 5); g.fillRect(w - 80, y0 + 20, 6, h - y0 - 20);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(130, y0 - 30, 30, 0, 7); g.fill(); g.strokeStyle = '#1f1d1b'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(100, y0 - 30); g.quadraticCurveTo(130, y0 - 10, 160, y0 - 30); g.moveTo(130, y0 - 60); g.quadraticCurveTo(115, y0 - 30, 130, y0); g.stroke(); // 공
  },
  dict(g, w, h, c) { // 천 표지에 금박 테두리
    g.strokeStyle = '#d8b56a'; g.lineWidth = 3; g.strokeRect(30, 26, w - 56, h - 52); g.lineWidth = 1.5; g.strokeRect(38, 34, w - 72, h - 68);
    g.fillStyle = '#d8b56a'; g.font = `800 120px ${FM}`; g.textAlign = 'center'; g.fillText('A–Z', w / 2 + 8, h * .72); g.textAlign = 'left';
  }
};
function COVER_SAT(g, w, h) { // 시험지 느낌만 빌린 패러디. 실제 기관 표지·로고는 쓰지 않는다
  g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#1b1b1f'; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = w / 2 + 8;
  g.font = `25px ${F}`; g.fillText('2026학년도 대한판치기능력시험 문제지', m, 62); g.lineWidth = 3; g.strokeRect(56, 96, 98, 40); g.font = `23px ${F}`; g.fillText('쉬는시간', 105, 117);
  g.font = `800 86px ${FM}`; g.fillText('동전 영역', m, 200); g.beginPath(); g.arc(w - 74, 118, 30, 0, 7); g.stroke(); g.font = `20px ${F}`; g.fillText('앞면형', w - 74, 119);
  g.lineWidth = 2.5; g.strokeRect(56, 266, w - 96, 58); g.beginPath(); for (const x of [136, 262, 352]) { g.moveTo(x, 266); g.lineTo(x, 324); } g.stroke(); g.font = `22px ${F}`; g.fillText('성명', 96, 296); g.fillText('번호', 307, 296); g.font = `40px ${FP}`; g.fillStyle = '#2456a6'; g.fillText('미노', 199, 296); g.fillText('100500', 412, 296);
  g.fillStyle = '#1b1b1f'; g.textAlign = 'left'; g.font = `21px ${F}`; ['책을 치기 전에 동전 수를 확인하시오.', '동전에 손을 대면 낙으로 처리합니다.', '필적 확인란에 다음 문구를 쓰시오.'].forEach((t, i) => { g.beginPath(); g.arc(68, 372 + i * 44, 5, 0, 7); g.fill(); g.fillText(t, 86, 372 + i * 44); });
  g.strokeRect(86, 488, w - 126, 60); g.textAlign = 'center'; g.font = `34px ${FP}`; g.fillStyle = '#2456a6'; g.fillText('오늘도 나는 한 방을 믿는다', m + 14, 519);
  g.fillStyle = '#1b1b1f'; g.font = `20px ${F}`; g.fillText('선생님이 오시기 전까지 책장을 넘기지 마시오', m, h - 60); g.textAlign = 'left';
}
// 닳은 자국과 테이프
function used(g, w, h, id) {
  const n = save.wear[id] || 0, r = P.rng(id.length * 7 + id.charCodeAt(0));
  for (let i = 0; i < n * 70; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = 10 + r() * 50; g.strokeStyle = `rgba(255,250,238,${.25 + r() * .5})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  if (n > .15) { g.fillStyle = '#efe6d2'; for (const [x, y, s, t] of [[w, 0, -1, 1], [w, h, -1, -1], [0, h, 1, -1]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 90 * n, y); g.lineTo(x, y + t * 80 * n); g.fill(); } }
  for (let i = 0; i < Math.min(4, save.fixed[id] || 0); i++) { g.save(); g.translate(w * (.25 + r() * .5), h * (.3 + r() * .5)); g.rotate(r() * 3); g.fillStyle = '#f5ecc4b0'; g.fillRect(-90, -20, 180, 40); g.restore(); }
}
// 펼친 쪽: 단원 머리, 본문, 삽화, 활동 칸에 볼펜 낙서
const PAGE = ['판치기는 책을 손바닥으로 쳐서', '동전을 뒤집는 놀이입니다.', '동전 바로 옆을 쳐야 동전이', '잘 넘어갑니다. 너무 세게 치면', '한 바퀴 돌아 제자리로 옵니다.'];
const spread = b => cv(1024, Math.round(1024 * b.d / (b.w * 1.55)), (g, w, h) => {
  const [, ink, pane, who, unit] = BOOKLOOK[b.id], L = 44, R = w / 2 + 60, W = w / 2 - 104;
  g.fillStyle = '#fdfbf4'; g.fillRect(0, 0, w, h); g.textBaseline = 'alphabetic';
  g.fillStyle = ink; round(g, L, 34, 250, 44, 22); g.fill(); g.fillStyle = '#fff'; g.font = `700 24px ${F}`; g.fillText(unit, L + 20, 64);
  g.fillStyle = '#2a2622'; g.font = `700 25px ${F}`; PAGE.forEach((t, i) => g.fillText(t, L, 132 + i * 40));
  const py = 132 + PAGE.length * 40 + 10, ph = h - py - 90; g.save(); round(g, L, py, W, ph, 22); g.fillStyle = pane; g.fill(); g.clip(); who.forEach((i, k) => kid(g, i, L + W / 2 + (who.length > 1 ? (k ? 105 : -105) : 0), py + ph, who.length > 1 ? 400 : 540)); g.restore();
  g.fillStyle = ink; round(g, R, 34, 210, 44, 22); g.fill(); g.fillStyle = '#fff'; g.font = `700 24px ${F}`; g.fillText('탐구 활동', R + 20, 64);
  g.fillStyle = '#2a2622'; g.font = `700 25px ${F}`; const Q = ['1. 동전이 넘어가는 까닭을 써 봅시다.', '2. 선생님이 오시면 어떻게 할까요?'];
  Q.forEach((t, i) => { const y = 132 + i * (h * .36); g.fillText(t, R, y); g.strokeStyle = '#c9c2b0'; g.lineWidth = 2; g.setLineDash([6, 6]); for (let k = 1; k <= 3; k++) { g.beginPath(); g.moveTo(R, y + k * 52); g.lineTo(w - 50, y + k * 52); g.stroke(); } g.setLineDash([]); });
  g.fillStyle = '#2456a6'; g.font = `52px ${FP}`; g.fillText('배고프다', R + 20, 132 + 44); g.fillText('종 언제 쳐', R + 20, 132 + h * .36 + 44); // 답 대신 쓴 낙서
  g.strokeStyle = '#d3202f'; g.lineWidth = 4; g.beginPath(); g.moveTo(L, 132 + 8); g.lineTo(L + 330, 132 + 5); g.stroke(); // 공부한 척한 밑줄
  g.fillStyle = '#8a8478'; g.font = `700 22px ${F}`; g.fillText('72', L, h - 40); g.textAlign = 'right'; g.fillText('73', w - 44, h - 40); g.textAlign = 'left';
  const G = g.createLinearGradient(w / 2 - 70, 0, w / 2 + 70, 0); G.addColorStop(0, '#6b4a2000'); G.addColorStop(.5, '#6b4a2088'); G.addColorStop(1, '#6b4a2000'); g.fillStyle = G; g.fillRect(w / 2 - 70, 0, 140, h); used(g, w, h, b.id);
});
const desk = () => cv(1024, 1024, (g) => { // 니스 칠한 합판: 가는 결과 긁힌 자국
  g.fillStyle = '#c69a66'; g.fillRect(0, 0, 1024, 1024); const r = P.rng(4);
  for (let i = 0; i < 1500; i++) { const y = r() * 1024, x = r() * 1024, l = 120 + r() * 700, a = r() * 5; g.strokeStyle = r() < .55 ? `rgba(94,58,28,${.03 + r() * .12})` : `rgba(246,220,176,${r() * .13})`; g.lineWidth = .6 + r() * 1.5; g.beginPath(); for (let u = 0; u <= l; u += 40) g.lineTo(x + u, y + Math.sin((x + u) / 170 + y / 90) * a); g.stroke(); }
  for (let i = 0; i < 90; i++) { const x = r() * 1024, y = r() * 1024, a = r() * 6.28, l = 8 + r() * 60; g.strokeStyle = r() < .5 ? '#5e3a1c55' : '#f3dcb455'; g.lineWidth = .8 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
});
const floorArt = () => cv(512, 512, (g) => { // 골마루 바닥
  const r = P.rng(8); g.fillStyle = '#3a2a22'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,210,160'},${r() * .1})`; g.fillRect(i * 64, 0, 64, 512); g.fillStyle = '#1b120d'; g.fillRect(i * 64, 0, 3, 512); g.fillRect(i * 64, r() * 512, 64, 3); }
});
const doodle = () => cv(512, 512, (g) => { // 볼펜으로 둔 오목과 낙서
  g.strokeStyle = g.fillStyle = '#34457fbb'; g.lineWidth = 2.5; const r = P.rng(3); for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(40 + r() * 6, 60 + i * 36); g.lineTo(296 + r() * 8, 58 + i * 36 + r() * 5); g.stroke(); g.beginPath(); g.moveTo(44 + i * 36, 54 + r() * 6); g.lineTo(43 + i * 36 + r() * 5, 316 + r() * 6); g.stroke(); }
  for (const [x, y, k] of [[2, 2, 1], [3, 3, 1], [4, 4, 1], [5, 5, 1], [3, 2, 0], [4, 3, 0], [2, 4, 0], [6, 6, 0], [5, 3, 1], [3, 5, 0]]) { g.beginPath(); g.arc(44 + x * 36, 60 + y * 36, 12, 0, 7); k ? g.fill() : g.stroke(); }
  g.font = `58px ${FP}`; g.fillText('미노 3승', 60, 386); g.save(); g.translate(60, 456); g.rotate(-.06); g.fillText('선 넘으면 100원', 0, 0); g.restore();
});

/* ---------- 3D ---------- */
const T3 = window.THREE; let ren;
// 그림자 가장자리: 한 점마다 17번 읽던 것을 4번만 읽어 이어 준다(그리는 시간의 절반이 여기서 나갔다)
T3.ShaderChunk.shadowmap_pars_fragment = T3.ShaderChunk.shadowmap_pars_fragment.replace(/(#if defined\( SHADOWMAP_TYPE_PCF \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))/, `$1
  vec2 sp = shadowCoord.xy * shadowMapSize - .5, sf = fract( sp ), sa = ( floor( sp ) + .5 ) / shadowMapSize, sb = sa + 1. / shadowMapSize;
  shadow = mix( mix( texture2DCompare( shadowMap, sa, shadowCoord.z ), texture2DCompare( shadowMap, vec2( sb.x, sa.y ), shadowCoord.z ), sf.x ), mix( texture2DCompare( shadowMap, vec2( sa.x, sb.y ), shadowCoord.z ), texture2DCompare( shadowMap, sb, shadowCoord.z ), sf.x ), sf.y );
  $2`);
try { ren = new T3.WebGLRenderer({ canvas: $('view'), antialias: true }); } catch (e) { $('fail').hidden = false; $('setup').hidden = true; throw e; }
ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T3.PCFShadowMap; ren.shadowMap.autoUpdate = false; ren.outputEncoding = T3.sRGBEncoding;
const scene = new T3.Scene(); scene.background = new T3.Color('#1d140f');
const cam = new T3.PerspectiveCamera(36, 1, 1, 300);
scene.add(new T3.HemisphereLight('#fff4e4', '#a98663', .62));
const sun = new T3.DirectionalLight('#fff0d8', .6); sun.position.set(-22, 42, -14); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 100 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .07; scene.add(sun);
const tex = c => { const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; return t; };
const mat = (color, o) => new T3.MeshStandardMaterial({ color: new T3.Color(color).convertSRGBToLinear(), roughness: .8, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0, par = scene) => { const o = new T3.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
const deskTex = tex(desk()); deskTex.wrapS = deskTex.wrapT = T3.MirroredRepeatWrapping; deskTex.repeat.set(3, 3);
const table = mesh(new T3.PlaneGeometry(170, 170), new T3.MeshLambertMaterial({ map: deskTex })); table.rotation.x = -Math.PI / 2; table.castShadow = false;
const lip = mesh(new T3.CylinderGeometry(.35, .35, 170, 10), mat('#8d6238')); lip.rotation.z = Math.PI / 2; lip.castShadow = false; // 책상 끝의 둥근 모서리
{ const f = tex(floorArt()); f.wrapS = f.wrapT = T3.RepeatWrapping; f.repeat.set(5, 5); const m = new T3.Mesh(new T3.PlaneGeometry(400, 400), new T3.MeshBasicMaterial({ map: f })); m.rotation.x = -Math.PI / 2; m.position.set(0, -50, -120); scene.add(m); }
const scrawl = new T3.Mesh(new T3.PlaneGeometry(13, 13), new T3.MeshBasicMaterial({ transparent: true, depthWrite: false })); scrawl.rotation.set(-Math.PI / 2, 0, .2); scrawl.position.set(-19.5, .03, 2); scene.add(scrawl);
// 건너편에 앉은 사람. 0~2 상대, 3 친구. 책상 끝 너머에 세워 두면 아래쪽은 책상이 가린다
const LOOK = new T3.Vector3(0, .82, .57), EDGE = () => -(book.d / 2 + book.h * .7 + (mode === 'setup' && solo() ? (innerHeight < 450 ? 9.5 : innerHeight < 720 ? 7.5 : 5.2) : 3.6)), SW = 8.8;
const seats = [0, 1, 2, 3].map(i => { const t = new T3.TextureLoader().load(`img/seat-${i}.webp`); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; const g = new T3.PlaneGeometry(SW, SW); g.translate(0, SW / 2 - 1.5, 0); const m = new T3.Mesh(g, new T3.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .1 })); m.rotation.x = -Math.atan2(LOOK.y, LOOK.z); m.userData = { x: 0, up: 0, mood: 0 }; m.visible = false; scene.add(m); return m; });
const SLEEVE = ['#d8c6a4', '#2a3354', '#23293a', '#a3a3a0']; // 상대 옷소매. 내 소매는 글씨가 비쳐 보이게 밝은 셔츠
const foeSeat = () => solo() ? save.rival : 3;
function seating() { hands[1].userData.sl.color.set(SLEEVE[foeSeat()]).convertSRGBToLinear(); // 고를 때는 셋이 나란히, 경기 때는 상대만
  const pick = mode === 'setup' && solo(); seats.forEach((m, i) => { const u = m.userData; m.visible = pick ? i < 3 : i === foeSeat() && (!isNet() || N.peer || mode !== 'setup'); u.x = pick ? (i - 1) * 9.2 : 0; u.on = !pick || i === save.rival; if (!u.set) { u.set = 1; m.position.x = u.x; } });
}
{ // 연필과 지우개
  const p = new T3.Group(); scene.add(p); p.position.set(17.5, .45, -5); p.rotation.y = .25; p.rotation.x = Math.PI / 2;
  mesh(new T3.CylinderGeometry(.42, .42, 13, 6), mat('#c9a227'), 0, 0, 0, p); mesh(new T3.ConeGeometry(.42, 1.5, 6), mat('#efc995'), 0, 7.25, 0, p); mesh(new T3.ConeGeometry(.14, .5, 6), mat('#222'), 0, 7.8, 0, p);
  const e = mesh(new T3.BoxGeometry(2.4, 1.2, 4.6), mat('#f4f1ea'), 22, .6, -9); e.rotation.y = .4; mesh(new T3.BoxGeometry(2.5, 1.3, 3), mat('#2456a6'), 0, 0, .8, e);
}
let book, bookMesh, topY = 0, bendNow = 0, wob = null;
const covers = {};
const bendH = (x, z) => { // 구부러진 책의 높이(윗면 기준)
  const u = 2 * x / book.w, h = bendNow > 0 ? bendNow * 1.9 * (1 - u * u) : -bendNow * 1.9 * u * u, page = book.open ? .75 * (1 - Math.exp(-Math.abs(x) / 1.6)) * (1 - .55 * u * u) : 0;
  return h + page - (wob ? wob.a * Math.exp(-((x - wob.x) ** 2 + (z - wob.z) ** 2) / 50) : 0);
};
function setBook(id) {
  book = P.prep(id, G.open, G.wear[id]); topY = book.h;
  if (bookMesh) { scene.remove(bookMesh); bookMesh.geometry.dispose(); }
  const g = new T3.BoxGeometry(book.w, book.h, book.d, 40, 1, 20); g.translate(0, book.h / 2, 0);
  const pages = tex(cv(64, 64, (c) => { c.fillStyle = '#f3ead6'; c.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 4) { c.fillStyle = '#cbbd9f'; c.fillRect(0, i, 64, 1); } }));
  const side = new T3.MeshLambertMaterial({ map: pages }), spine = mat({ kor: '#b98528', math: '#1a3563', atlas: '#b9c0a6', pe: '#9c3820', dict: '#38141b', sat: '#d8d5ca', music: '#c98389' }[id]);
  const top = new T3.MeshLambertMaterial({ map: tex(book.open ? spread(P.BOOKS.find(b => b.id === id)) : covers[id]) });
  bookMesh = mesh(g, [side, book.open ? side : spine, top, spine, side, side]); bookMesh.userData.base = Float32Array.from(g.attributes.position.array);
}
function shapeBook() {
  const a = bookMesh.geometry.attributes.position, b = bookMesh.userData.base;
  for (let i = 0; i < a.count; i++) a.array[i * 3 + 1] = b[i * 3 + 1] + bendH(b[i * 3], b[i * 3 + 2]) * (b[i * 3 + 1] > 0.01 || (!book.open && Math.abs(bendNow) > .02) ? 1 : 0);
  a.needsUpdate = true; bookMesh.geometry.computeVertexNormals();
}
// 동전: 100원 미노, 500원 미니엉. 돋을새김 그림은 scripts/coins.py가 미노피아 원본으로 만든다
const coinPic = (v, back) => `img/coin-${v}-${back ? 'back' : 'front'}.webp`;
const shineMap = (() => { // 금속에 비칠 교실: 왼쪽 창문 두 칸, 천장, 나무 책상
  const t = tex(cv(512, 256, (g) => {
    const G = g.createLinearGradient(0, 0, 0, 256); G.addColorStop(0, '#f3f0ea'); G.addColorStop(.42, '#a9a7a5'); G.addColorStop(.55, '#6b5542'); G.addColorStop(1, '#a9713f'); g.fillStyle = G; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#fff'; for (const x of [40, 118, 300]) g.fillRect(x, 26, 62, 74); g.fillStyle = '#4d4a4a'; for (const x of [210, 400]) g.fillRect(x, 20, 46, 96);
  })); t.mapping = T3.EquirectangularReflectionMapping;
  const p = new T3.PMREMGenerator(ren), e = p.fromEquirectangular(t).texture; p.dispose(); t.dispose(); return e;
})();
const coinKit = {}, loadTex = (u, color) => { const t = new T3.TextureLoader().load(u); if (color) t.encoding = T3.sRGBEncoding; t.anisotropy = 8; t.center.set(.5, .5); t.rotation = Math.PI / 2; return t; };
function coinMesh(c) {
  const h = P.T / 2, r = c.r, metal = o => new T3.MeshStandardMaterial({ metalness: .96, roughness: .27, envMap: shineMap, envMapIntensity: 1.02, ...o });
  const k = coinKit[c.val] = coinKit[c.val] || (() => {
    const tone = new T3.Color(c.val === 100 ? '#dfe2e5' : '#e6dfd0').convertSRGBToLinear(), side = f => metal({ map: loadTex(`img/coin-${c.val}-${f}-c.jpg`, true), normalMap: loadTex(`img/coin-${c.val}-${f}-n.jpg`), normalScale: new T3.Vector2(1.3, 1.3) });
    const teeth = new T3.CanvasTexture(cv(1024, 4, (g) => { for (let i = 0; i < 1024; i += 8) { const G = g.createLinearGradient(i, 0, i + 8, 0); G.addColorStop(0, '#444'); G.addColorStop(.5, '#fff'); G.addColorStop(1, '#444'); g.fillStyle = G; g.fillRect(i, 0, 8, 4); } }));
    const V = (x, y) => new T3.Vector2(x * r, y), up = [V(.9, h - .03), V(.915, h + .018), V(.93, h + .026), V(.965, h + .024), V(.99, h + .006), V(1, h - .025)]; // 도톰하게 솟은 테
    return { cap: new T3.CylinderGeometry(r * .905, r * .905, P.T - .02, 48), rim: new T3.LatheGeometry([...up, ...up.map(v => new T3.Vector2(v.x, -v.y)).reverse()].reverse(), 64), ring: new T3.RingGeometry(r * 1.03, r * 1.3, 40).rotateX(Math.PI / 2), ink: new T3.RingGeometry(r * 1.3, r * 1.37, 40).rotateX(Math.PI / 2),
      face: [metal(), side('front'), side('back')], edge: metal({ color: tone, map: teeth, side: T3.DoubleSide }), glow: new T3.MeshBasicMaterial({ color: new T3.Color('#ffd84d').convertSRGBToLinear(), transparent: true, opacity: .92, depthWrite: false, side: T3.DoubleSide }), dark: new T3.MeshBasicMaterial({ color: new T3.Color('#1d2a4a').convertSRGBToLinear(), side: T3.DoubleSide }) }; // dark: 노란 표지 위에서도 보이게 두른 연필 선
  })();
  const m = mesh(k.cap, k.face); mesh(k.rim, k.edge, 0, 0, 0, m); const g = mesh(k.ring, k.glow, 0, h - .03, 0, m); g.castShadow = g.receiveShadow = false; g.visible = false; const o = mesh(k.ink, k.dark, 0, 0, 0, g); o.castShadow = o.receiveShadow = false; m.userData.ring = g; return m; // ring: 넘어간 동전에 두르는 노란 형광펜
}
// 손: 길이 약 10cm, 손끝이 -z, 손등이 +y. 뼈대에 살을 붙인 한 덩어리를 만들고(부드러운 거리 함수 → 그물망), 관절에서 굽힌다
const BONE = (() => { // 손가락 넷: 뿌리, 둘째 마디, 첫째 마디, 끝 [x, y, z, 굵기]
  const L = [[-1.62, .98, -.25, 3.15, -.13, .53], [-.56, 1.08, -.62, 3.5, -.03, .55], [.5, 1, -.4, 3.2, .06, .52], [1.42, .84, .25, 2.5, .2, .45]];
  return L.map(([x, y, z, len, a, r]) => [[0, 0, r], [.47, .02, r * .98], [.76, -.16, r * .87], [1, -.36, r * .74]].map(([t, d, q]) => [x + Math.sin(a) * len * t, y + d, z - Math.cos(a) * len * t, q]));
})();
const handGeo = (() => {
  const cone = (x, y, z, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - a[3] - (b[3] - a[3]) * t; };
  const mix = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  const palm = BONE.map((f, i) => [[(i - 1.4) * .5, .85, 4.3, .72], [f[0][0], f[0][1] - .1, f[0][2], f[0][3] * 1.02]]);
  palm.push([[-.5, .82, 4, .82], [-.45, .9, 8, .84]], [[.5, .82, 4, .82], [.45, .9, 8, .84]], [[1.35, .66, 3.1, .74], [1.35, .66, 1.1, .7]], [[-.6, .62, 2.2, .72], [.5, .62, 1.6, .72]]); // 손목, 새끼 쪽 살, 손바닥
  const thumb = [[-1, .7, 3.5, .84], [-2.35, .62, 2.1, .7], [-3.2, .62, .85, .54], [-3.62, .56, -.35, .42]];
  const finger = (f, x, y, z) => { let d = 9; for (let i = 0; i < 3; i++) d = mix(d, cone(x, y, z, f[i], f[i + 1]), .12); return d; };
  const sdf = (x, y, z) => { let d = 9; for (const [a, b] of palm) d = mix(d, cone(x, y, z, a, b), .55); let t = 9; for (let i = 0; i < 3; i++) t = mix(t, cone(x, y, z, thumb[i], thumb[i + 1]), .3); d = mix(d, t, .75); if (z < 1.6) { let q = 9; for (const f of BONE) q = mix(q, finger(f, x, y, z), .1); d = mix(d, q, .42); } return d; };
  const s = .17, o = [-4.4, -.5, -4.8], n = [42, 17, 71], id = (i, j, k) => i + n[0] * (j + n[1] * k), val = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[id(i, j, k)] = sdf(o[0] + i * s, o[1] + j * s, o[2] + k * s);
  const pos = [], nor = [], col = [], tri = [], bone = [], cell = new Int32Array(val.length).fill(-1), g = new T3.Vector3();
  const put = (x, y, z, c) => { const e = .04; g.set(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize(); let f = -1, m = .5; BONE.forEach((b, i) => { const d = finger(b, x, y, z); if (d < m) { m = d; f = i; } }); bone.push(f); pos.push(x, y, z); nor.push(g.x, g.y, g.z);
    if (!c) { let red = 0, crease = 0; for (const b of BONE) for (let q = 0; q < 4; q++) { const d = Math.hypot(x - b[q][0], z - b[q][2]); red = Math.max(red, Math.exp(-d * d * (q === 3 ? 3 : 5)) * (q === 3 ? .9 : .6)); if (q === 1 || q === 2) for (const w of [-.1, .1]) crease = Math.max(crease, Math.exp(-(((z - b[q][2] - w) / .05) ** 2)) * (Math.abs(x - b[q][0]) < .4 && y > b[q][1] ? .16 : 0)); }
      const td = Math.hypot(x - thumb[3][0], z - thumb[3][2]); red = Math.max(red, Math.exp(-td * td * 3) * .9); const ao = .62 + .38 * Math.max(0, Math.min(1, sdf(x + g.x * .45, y + g.y * .45, z + g.z * .45) / .42)), v = ao * (1 - crease); c = [v, v * (1 - red * .17), v * (1 - red * .2) * (.9 + ao * .1)]; } col.push(...c); return bone.length - 1; };
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { // 표면이 지나는 칸마다 점 하나
    let x = 0, y = 0, z = 0, m = 0; for (let e = 0; e < 12; e++) { const ax = e >> 2, u = e & 1, w = e >> 1 & 1, A = [0, 0, 0]; A[(ax + 1) % 3] = u; A[(ax + 2) % 3] = w; const B = [...A]; B[ax] = 1; const a = val[id(i + A[0], j + A[1], k + A[2])], b = val[id(i + B[0], j + B[1], k + B[2])]; if (a < 0 === b < 0) continue; const t = a / (a - b); x += A[0] + (ax === 0 ? t : 0); y += A[1] + (ax === 1 ? t : 0); z += A[2] + (ax === 2 ? t : 0); m++; }
    if (m) cell[id(i, j, k)] = put(o[0] + (i + x / m) * s, o[1] + (j + y / m) * s, o[2] + (k + z / m) * s);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let ax = 0; ax < 3; ax++) { const p = [i, j, k], q = [i, j, k]; q[ax]++; const a = val[id(...p)] < 0, b = val[id(...q)] < 0; if (a === b) continue; const U = [0, 0, 0], V = [0, 0, 0]; U[(ax + 1) % 3] = 1; V[(ax + 2) % 3] = 1; const at = (u, v) => cell[id(i - U[0] * u - V[0] * v, j - U[1] * u - V[1] * v, k - U[2] * u - V[2] * v)], Q = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]; if (Q.includes(-1)) continue; const [A, B, C, D] = a ? Q : [Q[0], Q[3], Q[2], Q[1]]; tri.push(A, B, C, A, C, D); }
  // 손톱: 손끝 위에 얹은 납작한 조각
  const nail = (b, a, f) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, sp = new T3.SphereGeometry(1, 12, 8), P0 = sp.attributes.position, base = bone.length, w = b[3]; for (let i = 0; i < P0.count; i++) { const sx = P0.getX(i) * w * .66, sy = P0.getY(i) * .1, sz = P0.getZ(i) * w * .95, t = .02 * l; pos.push(b[0] - uz * sx + ux * (sz - t), b[1] + w * .9 + sy - sx * sx * .75 - (sz > 0 ? sz * sz * .8 : 0) - sz * .12, b[2] + ux * sx + uz * (sz - t)); nor.push(P0.getX(i) * .4, .9, P0.getZ(i) * .3); const rim = sz < -w * .55 ? .1 : 0; col.push(1.1 - rim, .98 - rim, .97 - rim); bone.push(f); } for (const v of sp.index.array) tri.push(base + v); };
  BONE.forEach((f, i) => nail(f[3], f[2], i)); nail(thumb[3], thumb[2], -1);
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), col: Float32Array.from(col), tri, bone };
})();
// 손가락 굽히기: 끝 마디부터 차례로 돌린다. c: 0 쫙 편 손, 1 오목하게 쥔 손
function curl(out, nout, c) {
  const { pos, nor, bone } = handGeo; for (let v = 0; v < bone.length; v++) { let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], ny = nor[v * 3 + 1], nz = nor[v * 3 + 2]; const f = bone[v]; if (f >= 0) { const z0 = z; for (let q = 2; q >= 0; q--) { const J = BONE[f][q], w = P.clamp((J[2] - z0 + .22) / .44, 1), a = -c * [.5, .62, .42][q] * Math.max(0, w); if (!a) continue; const s = Math.sin(a), k = Math.cos(a), dy = y - J[1], dz = z - J[2]; y = J[1] + dy * k - dz * s; z = J[2] + dy * s + dz * k; const m = ny * k - nz * s; nz = ny * s + nz * k; ny = m; } } out[v * 3] = x; out[v * 3 + 1] = y; out[v * 3 + 2] = z; nout[v * 3] = nor[v * 3]; nout[v * 3 + 1] = ny; nout[v * 3 + 2] = nz; }
}
function makeHand(skin, sleeve) {
  const h = new T3.Group(), g = new T3.BufferGeometry(); for (const k of ['pos', 'nor', 'col']) g.setAttribute({ pos: 'position', nor: 'normal', col: 'color' }[k], new T3.BufferAttribute(handGeo[k].slice(), 3)); g.setIndex(handGeo.tri);
  mesh(g, mat(skin, { roughness: .62, vertexColors: true }), 0, 0, 0, h).frustumCulled = false;
  const V = (x, y) => new T3.Vector2(x, y), cloth = mat(sleeve, { roughness: .95, side: T3.DoubleSide }), sl = mesh(new T3.LatheGeometry([V(1.55, 6.3), V(1.72, 6.05), V(1.86, 6.1), V(1.9, 6.4), V(1.86, 7.5), V(1.8, 7.62), V(2.02, 7.8), V(2.12, 9), V(2.04, 10.2), V(2.3, 12), V(2.24, 14), V(2.6, 18), V(2.9, 30)], 28), cloth, 0, 1, 0, h); sl.rotation.x = Math.PI / 2; sl.scale.z = .82; // 단추 단과 주름진 소매
  h.userData = { c: 0, sl: cloth, g }; scene.add(h); return h;
}
const hands = [makeHand('#e6ab8a', '#e6dcc6'), makeHand('#dc9b70', '#8c2331')];
// 칠 자리 표시(책 모양을 따라 눕힌 손자국)
const shape = kind => cv(256, 384, (g) => { // 위에서 본 진짜 손 그림자. 손날은 옆에서 본 모양
  const a = new Float32Array(handGeo.pos.length), t = handGeo.tri, side = kind === 'blade'; curl(a, new Float32Array(a.length), kind === 'cup' ? 1 : 0); const X = i => side ? 128 + (a[i * 3 + 1] - .8) * 70 : 144 + a[i * 3] * 32, Y = i => 200 + a[i * 3 + 2] * 40;
  g.fillStyle = '#c62f22'; for (let i = 0; i < t.length; i += 3) { if (a[t[i] * 3 + 2] > 4.1) continue; g.beginPath(); for (let k = 0; k < 3; k++) g.lineTo(X(t[i + k]), Y(t[i + k])); g.fill(); } // 한꺼번에 칠하면 1초가 걸린다
  const red = cv(256, 384, k => { for (const d of [0, .7, -.7]) k.drawImage(g.canvas, d, d); }), white = cv(256, 384, k => { k.drawImage(red, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, 256, 384); });
  g.clearRect(0, 0, 256, 384); for (let i = 0; i < 16; i++) g.drawImage(white, Math.cos(i * .3927) * 6, Math.sin(i * .3927) * 6); g.drawImage(red, 0, 0);
});
const shapes = {}; for (const k in P.HANDS) shapes[k] = shape(k);
const mark = (() => {
  const g = new T3.PlaneGeometry(2, 2, 8, 8); g.rotateX(-Math.PI / 2); const maps = {}; for (const k in shapes) maps[k] = tex(shapes[k]);
  const m = new T3.Mesh(g, new T3.MeshBasicMaterial({ map: maps.palm, transparent: true, opacity: .6, depthWrite: false })); m.userData = { base: Float32Array.from(g.attributes.position.array), maps }; scene.add(m); return m;
})();
function drape() { mark.material.map = mark.userData.maps[hand]; const H = P.HANDS[hand], a = mark.geometry.attributes.position, b = mark.userData.base; for (let i = 0; i < a.count; i++) { const x = P.clamp(b[i * 3] * H.rx + aim.x, book.w / 2), z = P.clamp(b[i * 3 + 2] * H.rz + aim.z, book.d / 2); a.array[i * 3] = x; a.array[i * 3 + 1] = topY + bendH(x, z) + .07; a.array[i * 3 + 2] = z; } a.needsUpdate = true; mark.geometry.computeBoundingSphere(); }
// 먼지
const dust = []; const dustGeo = new T3.SphereGeometry(.16, 6, 5);
function puff(x, z) { if (quiet()) return; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, d = new T3.Mesh(dustGeo, new T3.MeshBasicMaterial({ color: '#fff4dc', transparent: true })); d.position.set(x + Math.cos(a) * 3, topY + .3, z + Math.sin(a) * 4.2); d.userData = { v: [Math.cos(a) * (9 + Math.random() * 8), 5 + Math.random() * 9, Math.sin(a) * (9 + Math.random() * 8)], t: 0 }; scene.add(d); dust.push(d); } }

/* ---------- 소리 ---------- */
let ac;
const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } };
function tone(f, t, vol, type = 'sine', to = f, at = 0) { if (!ac || save.mute) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + t); g.gain.setValueAtTime(vol, n); g.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + t); }
function bang(p) { if (!ac || save.mute) return; const n = ac.sampleRate * .16 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 9); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = 900 + p * 3200; g.gain.value = .25 + p * .6; s.connect(f).connect(g).connect(ac.destination); s.start(); tone(150 - book.h * 18, .2, .3 + p * .4, 'sine', 45); }
let lastClink = 0;
function clink(c, v) { const t = performance.now(); if (t - lastClink < 28) return; lastClink = t; const f = 5200 - c.r * 1500 + Math.random() * 300, a = Math.min(.09, v / 900); tone(f, .16, a); tone(f * 1.53, .1, a * .6); }

/* ---------- 경기 ---------- */
let mode = 'setup', coins = [], meshes = [], who = 0, teach = null, taught = false, took = [0, 0], turns = 0, first = 0, before = null, token = 0;
const aim = { x: 4.6, z: 1.5 }; let hand = save.hand, bend = 0, power = 0, charge0 = 0, swing = null, acc = 0, slow = 0, shake = 0;
let paused = false, timers = [], aimed = false, band = null, bandJob = 0; const quiet = () => calm || save.calm;
const later = (ms, fn) => timers.push({ t: ms / 1000, token, fn }); // 멈추면 같이 멈추는 타이머
// 동전 위로 떠오르는 짧은 말
function float(text, x, z, cls = '') { const v = new T3.Vector3(x, topY + 1, z).project(cam), e = document.createElement('span'); e.className = 'fl ' + cls; e.textContent = text; e.style.left = P.clamp(v.x, .82) * 50 + 50 + '%'; e.style.top = 50 - v.y * 50 + '%'; document.body.append(e); setTimeout(() => e.remove(), 1300); }
function showBand() { // 연습 눈금: 자리·구부리기·손을 바꾼 뒤 잠깐 있다 계산
  clearTimeout(bandJob); $('band').hidden = true; if (mode !== 'aim' || !save.guide || !aimed) return;
  bandJob = setTimeout(() => { if (mode !== 'aim') return; band = P.sweet(coins, book, { x: aim.x, z: aim.z, bend, hand }, P.rng(1)); $('band').hidden = !band; if (band) { $('band').style.left = band[0] * 100 + '%'; $('band').style.width = (band[1] - band[0]) * 100 + '%'; } coach(); }, 140);
}
function coach() { // 지금 할 일 한 줄
  if (save.played >= 3 || mode !== 'aim') return; const near = coins.some(c => !P.isBack(c) && Math.hypot((c.p[0] - aim.x) / P.HANDS[hand].rx, (c.p[2] - aim.z) / P.HANDS[hand].rz) < 1);
  $('hint').textContent = !aimed ? '책에서 동전 바로 옆을 눌러요' : near && !band ? '손에 눌린 동전은 안 넘어가요. 조금 비켜요' : !band && save.guide ? '동전에 더 가까이 대 봐요' : save.guide ? '버튼을 꾹 누르고 노란 칸에서 놓아요' : '버튼을 꾹 눌렀다 놓아요';
}
function deal(list) { for (const m of meshes) scene.remove(m); coins = list; meshes = coins.map(coinMesh); }
function shout(t) { const e = $('shout'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
function chips() {
  const b = coins.filter(P.isBack).length;
  $('chips').className = coins.length > 6 ? 'many lots' : coins.length > 4 ? 'many' : ''; $('chips').innerHTML = coins.map(c => `<i${P.isBack(c) ? ' class="up"' : ''} style="background-image:url(${coinPic(c.val, P.isBack(c))})"></i>`).join(''); $('chips').setAttribute('aria-label', `동전 ${coins.length}개 중 ${b}개 넘어감`);
  $('pot').textContent = won(coins.length * G.coin); const over = mode === 'over'; [0, 1].forEach(w => $('m' + w).textContent = won(purse(w) - (over ? 0 : G.coin * (G.n - took[w])))); $('k1').textContent = rivalName().split(' ').pop();
}
function hud() {
  const mine = who === 0, s = G.rule === 'take' ? ` ${took[0]} : ${took[1]}` : '';
  $('turn').textContent = (mine ? '내 차례' : rivalName().split(' ').pop() + ' 차례') + s; $('hud').classList.toggle('foe', !mine);
  const on = mode === 'aim' || mode === 'charge'; $('hit').disabled = $('bend').disabled = !on; for (const i of document.querySelectorAll('[name=hand]')) { i.disabled = !on; i.checked = i.value === hand; } document.querySelector('.ctl').classList.toggle('off', !human(who));
  $('hitt').textContent = !human(who) ? rivalName() + (isNet() ? ' 차례' : ' 생각 중') : mode === 'charge' ? '지금 놓기!' : '꾹 눌렀다 놓기'; chips(); if (mine) talk('');
}
function newMatch(s) { // s: 방 대결에서 약속한 값(cfg, seed, first)
  G = s ? s.cfg : save; token++; wake(); $('setup').hidden = $('over').hidden = true; $('hud').hidden = false; $('hud').classList.remove('end'); talk(''); for (const m of seats) m.userData.mood = 0; mode = 'wait'; took = [0, 0]; turns = 0; taught = false; $('hide').hidden = true; teach = null; swing = null; paint(); hands[1].rotation.y = duo() ? 0 : Math.PI; if (s) who = s.first; else { who = first; first = 1 - first; }
  deal(P.layout(G.coin, G.n * 2, s ? P.rng(s.seed) : rand)); setBend(0); $('last').hidden = true; seating(); resize(); begin();
}
function setBend(v) { bend = v; $('bend').value = Math.round(v * 100); $('bendv').textContent = v > .04 ? `볼록 ${Math.round(v * 100)}` : v < -.04 ? `오목 ${Math.round(-v * 100)}` : '책 구부리기'; }
function begin() {
  turns++; setBend(0); power = 0; if (human(who)) hand = save.hand;
  if (human(who)) { mode = 'aim'; if (solo() && !taught && turns > 1 && rand() < .16) later(900 + rand() * 1500, teacher); aimed = turns > 2 && !duo(); band = null; $('hint').textContent = ''; hud(); coach(); showBand(); return; }
  if (isNet()) { mode = 'ai'; $('hint').textContent = N.peer ? '' : WAIT; hud(); if (N.queue && N.queue.k === turns) playShot(N.queue); return; }
  mode = 'ai'; $('hint').textContent = ''; hud(); talk(turns < 3 ? P.RIVALS[save.rival].say : '');
  later(500, () => { const s = P.think(coins, book, G.rule, save.rival, rand); hand = s.hand; aim.x = s.x; aim.z = s.z; setBend(s.bend); later(800, () => { power = s.power; strike(); }); });
}
// 선생님: 한 판에 한 번까지. 제때 숨기지 못하면 건 돈을 압수
const TEACH = 3.5;
function teacher() {
  if (mode !== 'aim' && mode !== 'charge') return;
  mode = 'teacher'; taught = true; teach = TEACH; drag = false; $('hint').textContent = '드르륵… 복도에서 발소리가 들려요'; hud(); $('hide').hidden = false; $('hide').focus(); [0, .35, .7, 1.05, 1.4].forEach(t => tone(130, .12, .35, 'square', 60, t));
}
$('hide').onclick = () => { if (mode !== 'teacher') return; teach = null; mode = 'hidden'; $('hide').hidden = true; $('hint').textContent = '열심히 공부하는 척…'; bang(.2); later(1500, () => { shout('휴, 갔다'); mode = 'aim'; $('hint').textContent = ''; hud(); }); };
function caught() { teach = null; mode = 'wait'; $('hide').hidden = true; $('hint').textContent = ''; shout('압수!'); tone(220, .6, .25, 'sawtooth', 70); later(1200, () => finish(-1, left(0), '선생님께 들켰다', true)); }
const left = w => Math.max(0, G.n - took[w]) * G.coin; // 아직 판에 남은 내 몫
function strike() {
  if (isNet() && who === 0) { const seed = rand() * 2 ** 31 | 0, shot = { x: aim.x, z: aim.z, power, bend, hand }; N.play = { seed, res: P.run(coins, book, shot, P.rng(seed), 1 / 480).map(c => [...c.p, ...c.q, c.off ? 1 : 0]) }; net.send(N.last = { t: 'shot', k: turns, ...shot, ...N.play }); }
  mode = 'swing'; swing = { t: 0 }; $('hint').textContent = ''; hud(); }
function impact() {
  before = coins.map(P.clone); P.slap(coins, book, { x: aim.x, z: aim.z, power, bend, hand }, isNet() ? P.rng(N.play.seed) : rand); bang(power);
  G.wear[G.book] = Math.min(1, (G.wear[G.book] || 0) + P.WEAR.hit * power * power); book.el = P.prep(G.book, G.open, G.wear[G.book]).el; puff(aim.x, aim.z);
  if (navigator.vibrate && human(who) && !quiet()) navigator.vibrate(20 + power * 40);
  shake = quiet() ? 0 : power * power * 1.3; wob = { x: aim.x, z: aim.z, a: Math.min(topY * .6, .3 + power * .7) }; bend = 0; mode = 'sim'; acc = 0; slow = quiet() ? 0 : .03 + power * .07;
}
function resolve() {
  mode = 'wait'; if (isNet()) coins.forEach((c, i) => { const r = N.play.res[i]; c.p = r.slice(0, 3); c.q = r.slice(3, 7); c.off = !!r[7]; c.v = [0, 0, 0]; c.w = [0, 0, 0]; c.rest = true; }); // 두 폰의 결과를 친 사람 것으로 맞춘다
  const dice = isNet() ? P.rng(N.play.seed + 1) : rand, j = P.judge(before, coins, G.rule); setBend(0); chips();
  coins.forEach((c, i) => { if (c.off) float('툭', P.clamp(c.p[0], book.w / 2), P.clamp(c.p[2], book.d / 2), 'bad'); else if (P.isBack(c) && !P.isBack(before[i])) float(G.rule === 'take' && !j.foul ? '+' + won(c.val) : '넘어감!', c.p[0], c.p[2]); else if (!P.isBack(c) && P.isBack(before[i])) float('도로 앞', c.p[0], c.p[2], 'bad'); });
  if (j.sweep) { shout(turns === 1 ? '한 방에!' : '싹쓸이!'); later(1300, () => finish(who === 0 ? 1 : -1, G.coin * G.n)); return; }
  if (j.foul) {
    shout('낙!'); tone(180, .4, .2, 'triangle', 80);
    later(1000, () => { const list = coins.map(c => { if (c.off) { const [x, z] = P.freeSpot(coins, c.r, dice); return P.makeCoin(c.val, x, z); } return G.rule === 'take' && P.isBack(c) ? P.makeCoin(c.val, c.p[0], c.p[2]) : c; }); deal(list); pass(); }); return;
  }
  if (j.won.length) {
    took[who] += j.won.length; chips(); shout(j.won.length > 1 ? `${j.won.length}개 땄다!` : '땄다!'); [0, .08, .16].forEach((a, i) => tone(1200 + i * 400, .18, .1, 'triangle', 1200 + i * 400, a));
    later(900, () => { deal(coins.filter((c, i) => !j.won.includes(i))); if (!coins.length) { const d = took[0] - G.n; finish(Math.sign(d), Math.abs(d) * G.coin); } else pass(); }); return;
  }
  const f = coins.filter(P.isBack).length - before.filter(P.isBack).length; if (human(who) && f <= 0) { // 왜 안 넘어갔는지
    const k = coins.filter(c => !c.held && !P.isBack(c)), m = Math.max(0, ...k.map(c => c.turns || 0));
    $('hint').textContent = !k.length ? '동전이 다 손에 눌렸어요' : m < .3 ? '살짝 들썩였어요. 더 가까이, 더 세게' : m > .7 ? '너무 세서 한 바퀴 돌았어요' : '아깝다! 거의 넘어갈 뻔했어요';
    later(1300, pass); return;
  }
  later(f > 0 ? 800 : 350, pass);
}
const TALK = [['앗싸, 내 거!', '아 뭐야아'], ['계산대로야.', '한 판 더. 빨리.'], ['…잘 먹을게.', '…제법인데.'], ['', '']]; // 땄을 때, 잃었을 때
function talk(t) { $('talk').textContent = t; $('talk').hidden = !t; }
const pass = () => { who = 1 - who; begin(); };
function count(id, a, b) { // 돈이 오르내리는 게 보이게
  const e = $(id), t0 = performance.now(); if (quiet() || a === b) { e.textContent = won(b); return; }
  const go = t => { if (mode !== 'over') return; const k = Math.min(1, (t - t0) / 900); e.textContent = won(Math.round((a + (b - a) * (1 - (1 - k) ** 3)) / 100) * 100); if (k < 1) requestAnimationFrame(go); }; go(t0);
}
function finish(r, amt, why, seized) { // seized: 선생님이 가져가서 상대가 못 땀
  const a = purse(0), b = purse(1), foe = rivalName().split(' ').pop(); purse(0, r * amt); if (!seized) purse(1, -r * amt); mode = 'over'; N.offer = null; $('hide').hidden = true; chips();
  if (solo()) { save.played++; if (r > 0) save.wins[save.book] = (save.wins[save.book] || 0) + 1; } store();
  $('loot').innerHTML = r > 0 ? `<i style="background-image:url(${coinPic(G.coin, false)})"></i>`.repeat(Math.round(amt / G.coin)) : ''; // 딴 동전
  const bust = purse(1) < 100, broke = purse(0) < 100;
  $('ot').textContent = r > 0 ? (why || (bust ? '다 털었다!' : duo() ? '내가 이겼다!' : `${won(amt)} 땄다!`)) : r < 0 ? why || (broke ? '빈털터리다' : duo() ? '친구가 이겼다!' : `${won(amt)} 잃었다`) : why || '비겼다';
  $('k2').textContent = foe; count('p0', a, purse(0)); count('p1', b, purse(1));
  const t = []; if (r > 0 && bust) t.push(`${foe} 주머니가 텅 비었어요`); if (solo() && r > 0 && save.wins[save.book] === 3) t.push('표지에 낙서가 생겼어요'); if (!r) t.push(isNet() && why ? '건 돈은 그대로 돌려받았어요' : '건 돈은 각자 가져가요');
  const nb = solo() && P.BOOKS.filter(b => !save.own.includes(b.id)).sort((a, b) => a.price - b.price)[0]; if (nb) t.push(save.wallet >= nb.price ? `${nb.name} 책을 살 수 있어요` : `${nb.name} 책까지 ${won(nb.price - save.wallet)}`);
  $('om').textContent = t.join('. '); if (r > 0) [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, .12, 'triangle', f, i * .1));
  seats[foeSeat()].userData.mood = seized ? 0 : -r; talk(seized ? '…쉿, 모른 척해.' : r ? TALK[foeSeat()][r > 0 ? 1 : 0] : ''); $('hint').textContent = ''; againText(); $('over').hidden = false; $('hud').classList.add('end'); resize(); $($('again').disabled ? 'back' : 'again').focus();
}
function againText() { const s = G.coin * G.n, none = poor(), low = s > purse(0) || s > purse(1), wait = isNet() && (N.offer || !N.peer); $('again').disabled = low || !!wait || (isNet() && N.hw); $('again').hidden = low; $('back').className = low ? 'go' : ''; $('back').textContent = none && !N.hw ? HWGO() : low ? '판돈 다시 정하기' : '다시 고르기'; $('again').textContent = !wait ? '한 판 더' : N.offer ? '친구 대답 기다리는 중' : '친구가 없어요'; }
function toSetup() { token++; mode = 'setup'; for (const m of seats) m.userData.mood = 0; G = save; teach = null; $('hide').hidden = true; paint(); $('over').hidden = $('hud').hidden = true; $('setup').hidden = false; wob = null; swing = null; setBend(0); deal(P.layout(save.coin, save.n * 2, P.rng(3))); menu(); resize(); }

/* ---------- 고르기 화면 ---------- */
const OPT = { with: [['solo', '혼자'], ['pal', '친구랑']], way: [['duo', '한 폰으로 같이'], ['net', '각자 폰으로']], rival: P.RIVALS.map((r, i) => [i, r.name]) };
const STAKE = [[100, 1], [100, 2], [100, 3], [500, 1], [500, 2], [500, 3]]; // 거는 동전과 개수
function menu() {
  let tip = ''; if (solo()) { save.rw = save.rw.map((v, i) => v < 100 ? P.RIVALS[i].purse : v); } // 다 털린 상대는 돈을 채워 온다
  const lim = Math.min(purse(0), isNet() && !(N.peer && N.money >= 100) ? Infinity : purse(1)); while (save.coin * save.n > lim && (save.n > 1 || save.coin > 100)) { if (save.n > 1) save.n--; else save.coin = 100; } store(); const s = won(save.coin * save.n);
  $('walletk').textContent = duo() ? '나 ' : '내 돈 '; $('wallet').textContent = won(purse(0)) + (duo() ? `, 친구 ${won(save.fw2)}` : '');
  for (const k in OPT) for (const i of document.querySelectorAll(`[name=${k}]`)) { i.checked = i.value === String(k === 'with' ? (solo() ? 'solo' : 'pal') : save[k]); if (k === 'rival') i.nextElementSibling.lastElementChild.textContent = won(save.rw[i.value]); }
  $('f-rival').hidden = !solo(); $('f-way').hidden = solo(); $('f-room').hidden = !isNet(); roomView(); seating(); $('setup').classList.toggle('pal', !solo());
  const at = STAKE.findIndex(v => v[0] === save.coin && v[1] === save.n); $('less').disabled = at < 1; $('more').disabled = at > 4 || STAKE[at + 1][0] * STAKE[at + 1][1] > lim;
  $('stake').textContent = s; $('stack').innerHTML = `<i style="background-image:url(${coinPic(save.coin, false)})"></i>`.repeat(save.n);
  const b = P.BOOKS.find(k => k.id === look), has = save.own.includes(look), w = Math.round((save.wear[look] || 0) * 100);
  $('booktip').textContent = has ? b.tip : `${b.name}. ${b.tip}`; $('price').hidden = has; $('price').textContent = won(b.price);
  $('bet').hidden = $('rules').hidden = poor(); if (poor()) $('booktip').textContent = broke() ? '친구 돈이 다 떨어졌어요. 숙제를 하면 벌 수 있어요' : '돈이 다 떨어졌어요. 숙제를 해 주면 벌 수 있어요';
  $('fix').hidden = !solo() || !has || w < 10; $('fix').disabled = save.wallet < P.WEAR.fix; $('fix').textContent = `낡았다. 테이프 ${won(P.WEAR.fix)}`;
  $('rule').textContent = save.rule === 'sweep' ? '싹쓸이' : '따먹기'; $('open').textContent = save.open ? '책 펴고' : '책 덮고'; $('ruletip').textContent = tip || (save.rule === 'sweep' ? '다 뒤집은 사람이 전부 가져감' : '내가 뒤집은 건 내 것');
  if (isNet() && N.hw) { $('start').textContent = '친구가 숙제하는 중'; $('start').disabled = true; } else if (poor()) { $('start').textContent = HWGO(); $('start').disabled = false; } else if (!solo() && !has) { $('start').textContent = '혼자 할 때 살 수 있어요'; $('start').disabled = true; } else if (isNet()) { $('start').disabled = !N.peer || N.money < 100 || !!N.offer; $('start').textContent = !N.on ? '방에 들어가면 시작해요' : !N.peer ? '친구를 기다리는 중' : N.offer ? '친구 대답 기다리는 중' : `${s} 걸자고 하기`; }
  else { $('start').textContent = has ? `${s} 걸고 한 판` : save.wallet >= b.price ? `${b.name} 사기 ${won(b.price)}` : `${won(b.price - save.wallet)} 모자라요`; $('start').disabled = !has && save.wallet < b.price; }
}
$('title').textContent = NAME;
document.querySelector('.hands').innerHTML = Object.entries(P.HANDS).map(([k, h]) => `<label><input type="radio" name="hand" value="${k}"><span><i style="-webkit-mask-image:url(${shapes[k].toDataURL()});mask-image:url(${shapes[k].toDataURL()})"></i>${h.name}</span></label>`).join('');
document.querySelector('.hands').addEventListener('change', e => { hand = save.hand = e.target.value; store(); showBand(); });
let look = save.book; // 구경 중인 책(아직 안 산 책일 수 있음)
for (const k in OPT) $('f-' + k).innerHTML = OPT[k].map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}"><span>${k === 'rival' ? `<b>${t}</b><small></small>` : t}</span></label>`).join('');
function paint() { for (const b of P.BOOKS) covers[b.id] = cover(b); setBook(mode === 'setup' ? look : G.book); }
function redo(k) { if (k === 'book' || k === 'open') setBook(look); store(); menu(); deal(P.layout(save.coin, save.n * 2, P.rng(3))); resize(); }
$('setup').addEventListener('change', e => { const k = e.target.name, v = e.target.value; if (k === 'with') save.mode = v === 'solo' ? 'solo' : save.way; else if (k === 'way') save.mode = save.way = v; else if (k === 'rival') save.rival = +v; else return; redo(k); });
function flip(d) { const n = P.BOOKS.length; look = P.BOOKS[(P.BOOKS.findIndex(b => b.id === look) + d + n) % n].id; if (save.own.includes(look)) save.book = look; wake(); tone(900, .05, .05, 'triangle', 300); redo('book'); if (!quiet()) wob = { x: d * 6, z: 0, a: .5 }; }
$('prev').onclick = () => flip(-1); $('next').onclick = () => flip(1);
function stake(d) { const at = STAKE.findIndex(v => v[0] === save.coin && v[1] === save.n) + d; if (!STAKE[at]) return; [save.coin, save.n] = STAKE[at]; wake(); tone(d > 0 ? 4200 : 3400, .14, .06); redo('coin'); }
$('less').onclick = () => stake(-1); $('more').onclick = () => stake(1);
$('rule').onclick = () => { save.rule = save.rule === 'sweep' ? 'take' : 'sweep'; redo('rule'); }; $('open').onclick = () => { save.open = 1 - save.open; redo('open'); };
$('start').onclick = () => {
  if (poor()) return openHomework(); if (isNet() && N.hw) return;
  if (save.own.includes(look)) return isNet() ? offer({ book: save.book, open: save.open, rule: save.rule, coin: save.coin, n: save.n, wear: save.wear[save.book] || 0 }) : newMatch();
  const b = P.BOOKS.find(k => k.id === look); if (save.wallet < b.price) return;
  wake(); save.wallet -= b.price; save.own.push(look); save.book = look; store(); shout('새 책!'); tone(1200, .2, .1, 'triangle'); paint(); menu();
};
$('fix').onclick = () => { if (save.wallet < P.WEAR.fix) return; save.wallet -= P.WEAR.fix; save.wear[look] = 0; save.fixed[look] = (save.fixed[look] || 0) + 1; store(); paint(); menu(); };
$('again').onclick = () => isNet() ? offer({ book: G.book, open: G.open, rule: G.rule, coin: G.coin, n: G.n, wear: G.wear[G.book] }) : newMatch(); $('back').onclick = () => { const p = poor() && !(isNet() && N.hw); toSetup(); if (p) openHomework(); };
let quitArm = false;
function openMenu() { if ($('menu').open || mode === 'over' || mode === 'setup') return; if (mode === 'charge') cancel(); paused = true; quitArm = false; $('quit').textContent = '기권하기'; $('o-sound').checked = !save.mute; $('o-shake').checked = !save.calm; $('o-guide').checked = save.guide; $('menu').showModal(); }
$('pause').onclick = openMenu; $('resume').onclick = () => $('menu').close(); $('menu').addEventListener('close', () => { paused = false; showBand(); });
$('quit').onclick = () => { if (!quitArm) { quitArm = true; $('quit').textContent = '정말 기권할까요? 건 돈을 잃어요'; return; } $('menu').close(); token++; swing = null; teach = null; $('hide').hidden = true; if (isNet()) { if (!N.peer) return finish(0, 0, '판을 접었다'); net.send({ t: 'quit' }); } const w = duo() ? who : 0; finish(w ? 1 : -1, left(w), w ? '친구가 기권했다' : '기권했다'); };

/* ---------- 숙제: 돈이 떨어지면 상대 숙제를 대신 해 준다 ---------- */
const HW = { list: [], pay: 0, at: 0, got: 0, kind: '', shown: false, t0: 0, ms: 0, keys: 0 }, plain = t => t.normalize('NFC').trim().replace(/\s+/g, ' ');
const THANKS = ['고마워! 선생님한테는 비밀이다?', '글씨는 내 글씨처럼 썼지?', '…고맙다.'];
function hwView(v) { for (const k of ['hwpick', 'hwform', 'hwend']) $(k).hidden = k !== v; $('hwquit').hidden = v === 'hwend'; $('hwquit').textContent = v === 'hwpick' ? '나중에 할래' : HW.got ? '여기까지만 하기' : '그만하기'; }
function openHomework() { // 누가 하고 누가 고르는지. 혼자면 상대 숙제, 친구랑이면 진 사람이 이긴 사람 숙제를 한다
  wake(); const w = HW.who = Math.max(0, broke()), M = P.HOMEWORK.math, far = isNet() && N.peer && N.known, wait = far && !w, all = !solo() && !wait; HW.at = HW.got = 0; HW.on = false; $('marks').innerHTML = '';
  $('hwt').textContent = solo() ? `${foeShort()} 숙제` : w ? '내 숙제' : '친구 숙제';
  $('hwwhat').textContent = solo() ? '다섯 문제예요. 맞힌 문제마다 돈을 줘요.' : wait ? '친구가 숙제를 고르고 있어요. 기다리기 싫으면 이것부터 해요.' : far ? '친구에게 어떤 숙제를 시킬까요?' : duo() ? (w ? '내가 숙제를 고르고, 친구가 풀어요.' : '이긴 친구가 숙제를 골라 주세요. 내가 풀어요.') : '다섯 문제예요. 맞힌 문제마다 돈을 벌어요.';
  const b = (k, lv, t, pay) => `<button class="go" data-hw="${k}" data-lv="${lv}">${t}<small>${won(pay)}씩</small></button>`;
  $('hwlist').innerHTML = b('copy', 0, '국어 문장 따라 쓰기', P.HOMEWORK.copy) + (solo() ? b('math', save.rival, `${M[save.rival][0]} 수학 풀기`, M[save.rival][1]) : all ? `<div>${M.map((m, i) => b('math', i, `${m[0]} 수학`, m[1])).join('')}</div>` : '');
  $('hwgift').hidden = !(duo() || (far && w)) || purse(1 - w) < 600; hwView('hwpick'); if (!$('hw').open) $('hw').showModal();
}
const tell = o => { if (isNet() && N.peer) net.send(o); };
$('hwlist').onclick = e => { const b = e.target.closest('[data-hw]'); if (!b) return; const kind = b.dataset.hw, lv = +b.dataset.lv; if (isNet() && HW.who) { tell({ t: 'hw', kind, lv }); N.hw = true; $('hw').close(); return say('친구에게 숙제를 줬어요'); } startHomework(kind, lv); };
$('hwgift').onclick = () => { const w = HW.who; purse(1 - w, -500); purse(w, 500); store(); tell({ t: 'gift' }); $('hw').close(); if (isNet()) say('친구에게 500원을 줬어요'); }; // 봐주기: 이긴 사람 돈에서 500원
function startHomework(kind, lv) { Object.assign(HW, { kind, on: true, pay: kind === 'math' ? P.HOMEWORK.math[lv][1] : P.HOMEWORK.copy, list: P.homework(kind, Math.random, lv), at: 0, got: 0, ms: 0, keys: 0 }); $('marks').innerHTML = HW.list.map((_, i) => `<li>${i + 1}</li>`).join(''); $('hw').classList.toggle('math', kind === 'math'); hwView('hwform'); question(); }
function hwOver() { if (HW.on) { HW.on = false; tell({ t: 'hwend', money: save.fw }); } }
function question() {
  tell({ t: 'hwat', n: HW.at + 1, money: save.fw }); HW.shown = false; HW.t0 = 0; const { q, by } = HW.list[HW.at], old = $('hwa'), a = old.cloneNode(); a.readOnly = false; a.value = ''; old.replaceWith(a); // 새 칸으로 갈아 끼워야 한글 마지막 글자가 다음 문제에 따라오지 않는다
  a.setAttribute('inputmode', HW.kind === 'math' ? 'numeric' : 'text'); a.setAttribute('aria-label', HW.kind === 'math' ? '답' : '따라 쓰기'); a.setAttribute('enterkeyhint', 'done'); a.placeholder = HW.kind === 'math' ? '답' : '여기에 똑같이 써요';
  a.oninput = () => { HW.t0 = HW.t0 || performance.now(); $('hwtip').textContent = ''; if (HW.kind === 'copy') trace(a.value); }; a.onpaste = a.ondrop = e => e.preventDefault();
  $('hwby').textContent = by || ''; $('hwby').hidden = !by; $('hwtip').textContent = ''; $('hwgo').textContent = HW.kind === 'math' ? '답 쓰기' : '다 썼다'; if (HW.kind === 'math') $('hwq').textContent = q.replace(/ ([+−]) /g, '\u00a0$1\u00a0'); else trace(''); a.focus();
}
function trace(v) { // 쓴 만큼 진하게, 틀린 글자는 빨갛게. 지금 쓰는 마지막 글자는 아직 틀렸다고 하지 않는다
  const t = [...v.normalize('NFC')], box = $('hwq'); box.textContent = ''; [...HW.list[HW.at].q].forEach((c, i) => { const s = document.createElement('span'); s.textContent = c; if (i < t.length) s.className = t[i] === c ? 'ok' : i < t.length - 1 ? 'no' : ''; box.append(s); });
}
$('hwform').onsubmit = e => {
  e.preventDefault(); if (HW.shown) return next(); const { a } = HW.list[HW.at], v = plain($('hwa').value), li = $('marks').children[HW.at]; if (!v) return $('hwa').focus();
  if (HW.kind === 'copy' && v !== a) { trace(v + ' '); $('hwtip').textContent = '다른 글자가 있어요. 고쳐 써요'; tone(220, .14, .1, 'triangle', 160); return $('hwa').focus(); } // 따라 쓰기는 맞을 때까지 고친다
  if (HW.kind === 'copy') { HW.ms += performance.now() - HW.t0; HW.keys += P.strokes(a); }
  if (v === a || (HW.kind === 'math' && /^\d+$/.test(v) && +v === +a)) { li.className = 'ok'; HW.got += HW.pay; purse(HW.who, HW.pay); store(); menu(); resize(); tone(4200, .14, .07); next(); }
  else { li.className = 'no'; HW.shown = true; $('hwa').readOnly = true; $('hwtip').textContent = `틀렸어요. 답은 ${a}`; $('hwgo').textContent = HW.at + 1 < HW.list.length ? '다음 문제' : '숙제 내기'; tone(220, .14, .1, 'triangle', 160); $('hwgo').focus(); }
};
function next() {
  if (++HW.at < HW.list.length) { hwView('hwform'); return question(); }
  hwOver(); hwView('hwend'); $('hwsay').textContent = solo() ? (HW.got ? THANKS[save.rival] : '다 틀렸잖아! 다시 해 줘.') : HW.got ? '숙제 끝! 이제 다시 붙어 봐요' : '다 틀렸어요. 다시 해 봐요'; $('hwsum').textContent = `${won(HW.got)} 벌었어요` + (HW.keys ? `. 1분에 ${Math.round(HW.keys / Math.max(1, HW.ms) * 60000)}타` : ''); $('hwtake').textContent = HW.got ? '돈 받기' : '다시 풀기'; $('hwtake').focus();
  if (HW.got) [523, 659, 784].forEach((f, i) => tone(f, .25, .1, 'triangle', f, i * .1));
}
$('hwtake').onclick = () => HW.got ? $('hw').close() : openHomework(); $('hwquit').onclick = () => $('hw').close(); $('hw').addEventListener('close', () => { hwOver(); if (mode !== 'setup') return; menu(); resize(); $('start').focus(); });

/* ---------- 방 코드 대결 ---------- */
const WAIT = '친구 연결이 끊겼어요. 1분만 기다려 봐요', GONE = { none: '그런 방이 없어요. 번호를 다시 봐요', full: '이미 두 명이 있는 방이에요', gone: '친구가 방에서 나갔어요', net: '연결하지 못했어요. 잠시 뒤 다시 해 봐요' };
const playing = () => mode !== 'setup' && mode !== 'over';
const say = t => { N.tip = t; if (mode === 'over') { if (t) $('om').textContent = t; againText(); } if (mode === 'setup') { menu(); resize(); } };
function roomView() {
  $('door').hidden = !SERVER || N.on || N.busy; $('inroom').hidden = !N.on; $('roomno').textContent = N.code;
  $('roomtip').textContent = !SERVER ? '방 서버를 준비하고 있어요. 지금은 한 폰으로 같이 할 수 있어요' : N.busy ? '들어가는 중' : N.tip || (N.peer ? `친구가 왔어요${N.money ? '. 친구 돈 ' + won(N.money) : ''}` : N.on ? '친구에게 번호나 링크를 보내요' : '한 명이 방을 만들고, 친구가 번호로 들어와요');
}
const hello = () => net.send({ t: 'hi', money: save.fw, mid: N.mid });
function lost() { clearTimeout(N.wait); N.offer = null; closeAsk(); if (playing()) { $('hint').textContent = WAIT; N.wait = setTimeout(() => stop('친구가 돌아오지 않았다'), 60000); } else say(''); }
function stop(why) { if (!playing()) return; token++; swing = null; N.mid = 0; if ($('menu').open) $('menu').close(); finish(0, 0, why); } // 건 돈은 돌려준다
function closeAsk() { N.ask = null; if ($('ask').open) $('ask').close(); }
function offer(c) { if (!N.peer || N.offer) return; N.offer = { ...c, wear: c.wear || 0 }; N.tip = ''; net.send({ t: 'offer', cfg: N.offer }); mode === 'over' ? againText() : menu(); }
function playNet(c, s) { N.mid = s.mid; N.last = N.queue = N.play = N.offer = null; N.tip = ''; newMatch({ cfg: { ...c, wear: { [c.book]: c.wear } }, seed: s.seed, first: s.first }); }
function playShot(m) { // 친구가 친 것을 똑같이 보여 준다
  N.queue = null; N.play = m; hand = m.hand; aim.x = m.x; aim.z = m.z; setBend(m.bend); later(350, () => { power = m.power; strike(); });
}
// 받은 값은 모두 검사하고, 글자는 화면에 그대로 넣지 않는다
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, okMoney = v => Number.isInteger(v) && num(v, 0, 1e9);
const okCfg = c => c && P.BOOKS.some(b => b.id === c.book) && [0, 1].includes(c.open) && ['sweep', 'take'].includes(c.rule) && [100, 500].includes(c.coin) && [1, 2, 3].includes(c.n) && num(c.wear, 0, 1);
const okAim = m => num(m.x, -30, 30) && num(m.z, -30, 30) && num(m.bend, -1, 1) && Object.keys(P.HANDS).includes(m.hand);
const okShot = m => okAim(m) && num(m.power, 0, 1) && Number.isInteger(m.k) && Number.isInteger(m.seed) && Array.isArray(m.res) && m.res.every(r => Array.isArray(r) && r.length === 8 && r.every(v => num(v, -500, 500)));
function onNet(m) {
  if (['in', 'peer', 'down', 'end', 'hi'].includes(m.t)) N.hw = false; if (['in', 'peer', 'down', 'end'].includes(m.t)) { N.known = false; if ($('hw').open && !HW.on && HW.who) $('hw').close(); }
  if (m.t === 'in') { Object.assign(N, { on: true, busy: false, host: m.host, code: m.code, peer: m.peer, tip: '' }); if (!playing()) N.money = 0; if (m.peer) hello(); if (playing()) { if (m.peer) back(); } else say(''); }
  else if (m.t === 'peer') { N.peer = m.on === true; if (N.peer) { hello(); if (playing()) back(); else say(''); } else lost(); }
  else if (m.t === 'down') { N.peer = false; lost(); }
  else if (m.t === 'end') { Object.assign(N, { on: false, busy: false, peer: false, offer: null }); clearTimeout(N.wait); closeAsk(); stop('친구가 나갔다'); say(GONE[m.why] || (m.why ? GONE.net : '')); }
  else if (m.t === 'hi' && okMoney(m.money)) { if (playing()) { if (m.mid !== N.mid) stop('친구가 판을 떠났다'); else if (N.last) net.send(N.last); } if (!playing()) { N.known = true; N.money = m.money; say(N.tip); } }
  else if (m.t === 'money' && okMoney(m.money)) { if (!playing()) { N.money = m.money; say(N.tip); } }
  else if (m.t === 'hw' && !playing() && purse(0) < 100 && ['copy', 'math'].includes(m.kind) && P.HOMEWORK.math[m.lv]) { if (HW.on) return; if (mode === 'over') toSetup(); if (!$('hw').open || HW.who) openHomework(); startHomework(m.kind, m.lv); }
  else if (m.t === 'hwat' && !playing() && okMoney(m.money) && num(m.n, 1, P.HOMEWORK.n)) { N.hw = true; N.money = m.money; if ($('hw').open && !HW.on) $('hw').close(); say(`친구가 숙제하는 중. ${m.n}번째 문제`); }
  else if (m.t === 'hwend' && !playing() && okMoney(m.money)) { N.hw = false; N.money = m.money; say(m.money < 100 ? '친구가 숙제를 하나도 못 했어요' : `친구가 숙제를 끝냈어요. 친구 돈 ${won(m.money)}`); }
  else if (m.t === 'gift' && !playing()) { purse(0, 500); purse(1, -500); store(); if ($('hw').open && !HW.on) $('hw').close(); tell({ t: 'money', money: save.fw }); say('친구가 봐줬어요. 500원을 받았어요'); }
  else if (m.t === 'offer' && !playing() && $('hw').open) net.send({ t: 'no' });
  else if (m.t === 'offer' && !playing()) {
    if (N.offer && N.host) return; N.offer = null; const c = m.cfg; if (!okCfg(c) || c.coin * c.n > save.fw) return net.send({ t: 'no' });
    N.ask = { book: c.book, open: c.open, rule: c.rule, coin: c.coin, n: c.n, wear: c.wear }; const s = won(c.coin * c.n), name = P.BOOKS.find(b => b.id === c.book).name; $('askt').textContent = `${s} 걸래?`; $('askp').textContent = `${name} 책 ${c.open ? '펼쳐서' : '덮어서'}, ${c.rule === 'take' ? '따먹기' : '싹쓸이'}. 내 돈은 ${won(save.fw)}`; $('call').textContent = `콜! ${s}`; $('call').disabled = false; if (!$('ask').open) $('ask').showModal(); tone(880, .15, .1, 'triangle');
  }
  else if (m.t === 'no' && N.offer) { N.offer = null; say('친구가 이번엔 안 하겠대요. 판돈을 바꿔 봐요'); }
  else if (m.t === 'call' && N.offer && !playing()) { const s = { seed: rand() * 2 ** 31 | 0, first: rand() < .5 ? 0 : 1, mid: 1 + (rand() * 2 ** 31 | 0) }; net.send({ t: 'start', ...s, first: 1 - s.first }); playNet(N.offer, s); }
  else if (m.t === 'start' && N.ask && $('call').disabled && Number.isInteger(m.seed) && Number.isInteger(m.mid) && [0, 1].includes(m.first)) { const c = N.ask; closeAsk(); playNet(c, m); }
  else if (m.t === 'aim' && mode === 'ai' && who === 1 && !N.queue && !(N.play && N.play.k === turns) && okAim(m)) { aim.x = P.clamp(m.x, book.w / 2 - 1); aim.z = P.clamp(m.z, book.d / 2 - 1); hand = m.hand; setBend(m.bend); }
  else if (m.t === 'shot' && playing() && okShot(m)) { if (mode === 'ai' && who === 1 && m.k === turns && !(N.play && N.play.k === turns) && m.res.length === coins.length) playShot(m); else if (m.k === turns + 1 && who === 0) N.queue = m; }
  else if (m.t === 'quit' && playing()) { token++; swing = null; if ($('menu').open) $('menu').close(); finish(1, left(1), '친구가 기권했다'); }
}
function back() { clearTimeout(N.wait); if ($('hint').textContent === WAIT) $('hint').textContent = ''; }
let aimSent = '', aimAt = 0; function sendAim(now) { // 내 손이 친구 화면에서도 움직이게, 1초에 네 번까지
  if (!isNet() || who !== 0 || (mode !== 'aim' && mode !== 'charge') || now - aimAt < 250) return; const k = [aim.x.toFixed(1), aim.z.toFixed(1), bend, hand].join(); if (k === aimSent) return; aimSent = k; aimAt = now; net.send({ t: 'aim', x: aim.x, z: aim.z, bend, hand });
}
$('mk').onclick = () => { wake(); N.busy = true; N.tip = ''; roomView(); net.make(); };
$('enter').onsubmit = e => { e.preventDefault(); const c = $('code').value.trim(); wake(); if (!/^\d{5}$/.test(c)) { say('방 번호는 숫자 5자리예요'); return; } N.busy = true; N.tip = ''; roomView(); net.join(c); };
$('leave').onclick = () => net.leave();
$('share').onclick = async () => { const url = `${location.origin}${location.pathname}?room=${N.code}`; try { if (navigator.share) await navigator.share({ title: NAME, text: `판치기 한 판 붙자! 방 번호 ${N.code}`, url }); else { await navigator.clipboard.writeText(url); say('링크를 복사했어요. 친구에게 붙여 보내요'); } } catch (e) { if (e.name !== 'AbortError') say(`이 주소를 보내요: ${url}`); } };
$('call').onclick = () => { wake(); $('call').disabled = true; $('call').textContent = '시작하는 중'; net.send({ t: 'call' }); };
$('nope').onclick = () => { net.send({ t: 'no' }); closeAsk(); }; $('ask').addEventListener('cancel', () => { net.send({ t: 'no' }); N.ask = null; });
$('o-sound').onchange = e => { save.mute = !e.target.checked; store(); }; $('o-shake').onchange = e => { save.calm = !e.target.checked; store(); }; $('o-guide').onchange = e => { save.guide = e.target.checked; store(); };

/* ---------- 조작 ---------- */
const ray = new T3.Raycaster(), pt = new T3.Vector2(), plane = new T3.Plane(new T3.Vector3(0, 1, 0), 0), hitp = new T3.Vector3(); let drag = false;
function setAim(x, z) { aim.x = P.clamp(x, book.w / 2 - 1); aim.z = P.clamp(z, book.d / 2 - 1); }
function point(e) { pt.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(pt, cam); plane.constant = -topY; if (ray.ray.intersectPlane(plane, hitp)) { aimed = true; setAim(hitp.x, hitp.z); showBand(); } }
let swipe = null; $('view').addEventListener('pointerdown', e => { if (mode === 'setup') swipe = e.clientX; if (mode !== 'aim') return; drag = true; $('view').setPointerCapture(e.pointerId); point(e); });
$('view').addEventListener('pointermove', e => { if (drag && mode === 'aim') point(e); });
for (const n of ['pointerup', 'pointercancel']) $('view').addEventListener(n, e => { drag = false; if (mode === 'setup' && swipe !== null && n === 'pointerup' && Math.abs(e.clientX - swipe) > 36) flip(e.clientX < swipe ? 1 : -1); swipe = null; });
$('bend').addEventListener('input', () => { if (mode === 'aim') { setBend($('bend').value / 100); showBand(); } });
const gauge = () => { const t = ((performance.now() - charge0) / 1100) % 2; return t < 1 ? t : 2 - t; };
function down() { if (mode !== 'aim') return; wake(); mode = 'charge'; charge0 = performance.now(); hud(); }
function up() { if (mode !== 'charge') return; power = Math.max(.08, gauge()); $('last').hidden = false; $('last').style.left = `calc(${power * 100}% - 2px)`; strike(); }
const cancel = () => { if (mode === 'charge') { mode = 'aim'; hud(); } };
$('hit').addEventListener('pointerdown', e => { e.preventDefault(); $('hit').setPointerCapture(e.pointerId); down(); }); $('hit').addEventListener('pointerup', up); $('hit').addEventListener('pointercancel', cancel); $('hit').addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', cancel);
addEventListener('keydown', e => {
  if (paused || $('hw').open) return; if (e.key === 'Escape') { e.preventDefault(); return openMenu(); } // 막지 않으면 같은 Esc가 창을 바로 닫음
  if (mode !== 'aim' && mode !== 'charge') return; const tag = e.target.id;
  if (e.code === 'Space' && tag !== 'pause' && e.target.name !== 'hand') { e.preventDefault(); if (!e.repeat) down(); }
  if (mode !== 'aim' || tag === 'bend' || e.target.name === 'hand') return;
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); aimed = true; setAim(aim.x + d[0] * .5, aim.z + d[1] * .5); showBand(); }
  if (e.code === 'KeyQ' || e.code === 'KeyE') { setBend(P.clamp(bend + (e.code === 'KeyQ' ? -.1 : .1), 1)); showBand(); }
});
addEventListener('keyup', e => { if (e.code === 'Space' && mode === 'charge') { e.preventDefault(); up(); } });

/* ---------- 화면 맞춤 ---------- */
const camAt = new T3.Vector3(), pv = new T3.Vector3();
function resize() { // 책과 건너편 사람이 빈자리에 꽉 차는 거리를 찾는다
  const W = innerWidth, H = innerHeight, box = q => document.querySelector(q).getBoundingClientRect(); ren.setSize(W, H, false);
  let x0 = 0, y0, x1 = W, y1; const set = mode === 'setup', low = box(set ? '.low' : mode === 'over' ? '#over' : '.ctl');
  if (low.left > W * .4) { x1 = low.left; y0 = 10; y1 = H; if (set) x0 = W > 1000 ? 170 : 96; } else { y1 = low.top - (set || mode === 'over' ? 4 : 26); y0 = set ? box('#setup header').bottom + 2 : 14; }
  table.position.z = EDGE() + 85; lip.position.set(0, -.3, EDGE());
  const pick = set && solo(), e = EDGE(), top = SW - 2.3, half = pick ? 13.4 : book.w / 2 + 1.2, pts = [[-book.w / 2 - .6, 0, book.d / 2 + 1], [book.w / 2 + .6, 0, book.d / 2 + 1], [-half, LOOK.z * top, e - LOOK.y * top], [half, LOOK.z * top, e - LOOK.y * top]];
  cam.aspect = W / H; cam.clearViewOffset(); cam.updateProjectionMatrix(); let a = 25, b = 260, B;
  const fit = d => { cam.position.copy(LOOK).normalize().multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); B = [1e9, 1e9, -1e9, -1e9]; for (const p of pts) { pv.set(...p).project(cam); const x = (pv.x + 1) / 2 * W, y = (1 - pv.y) / 2 * H; B = [Math.min(B[0], x), Math.min(B[1], y), Math.max(B[2], x), Math.max(B[3], y)]; } return B[2] - B[0] <= Math.max(80, x1 - x0) && B[3] - B[1] <= Math.max(80, y1 - y0); };
  for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (fit(m)) b = m; else a = m; } fit(b); camAt.copy(cam.position);
  cam.setViewOffset(W, H, (B[0] + B[2]) / 2 - (x0 + x1) / 2, (B[1] + B[3]) / 2 - (y0 + y1) / 2, W, H); cam.updateProjectionMatrix();
  const at = (x, y, z) => { pv.set(x, y, z).project(cam); return [(pv.x + 1) / 2 * W, (1 - pv.y) / 2 * H]; }, S = document.documentElement.style, [ex, ey] = at(0, 0, e), px = at(1, 0, e)[0] - ex; // px: 책상 끝에서 1cm가 몇 화소인지
  S.setProperty('--edge', ey + 'px'); S.setProperty('--px', px + 'px'); S.setProperty('--mid', ex + 'px'); S.setProperty('--x1', x1 + 'px');
  const [bx, by] = at(-book.w / 2, 0, 0), [cx] = at(book.w / 2, 0, 0); S.setProperty('--bl', Math.max(x0 + 26, bx - 34) + 'px'); S.setProperty('--br', Math.min(x1 - 26, cx + 34) + 'px'); S.setProperty('--by', by + 'px');
}
addEventListener('resize', resize);

/* ---------- 매 화면 ---------- */
let lastT = performance.now(); const up3 = new T3.Vector3(0, 1, 0), nv = new T3.Vector3(), tilt = new T3.Quaternion();
function frame(now) {
  requestAnimationFrame(frame); const dt = paused ? 0 : Math.min(.06, (now - lastT) / 1000); pace(now - lastT); lastT = now;
  timers = timers.filter(t => t.token === token); for (const t of [...timers]) { t.t -= dt; if (t.t <= 0 && !paused) { timers.splice(timers.indexOf(t), 1); if (t.token === token) t.fn(); } }
  if (teach !== null) { teach -= dt; $('hidet').style.transform = `scaleX(${Math.max(0, teach / TEACH)})`; if (teach <= 0) caught(); }
  bendNow += (bend - bendNow) * (1 - Math.exp(-dt * (mode === 'sim' ? 45 : 14)));
  if (wob) { wob.a *= Math.exp(-dt * 9); if (wob.a < .01) wob = null; }
  const bk = [bendNow.toFixed(3), wob ? wob.a.toFixed(3) : 0, bookMesh.id].join(); if (bk !== bookKey) { bookKey = bk; shapeBook(); } drape(); sendAim(now);
  mark.visible = mode === 'aim' || mode === 'charge' || mode === 'ai';
  if (mode === 'sim') {
    if (slow > 0) slow -= dt; else { acc += dt; while (acc > 1 / 480) { P.step(coins, book, 1 / 480, clink); acc -= 1 / 480; } }
    if (slow <= 0 && !P.busy(coins)) resolve();
  }
  // 동전
  coins.forEach((c, i) => {
    const m = meshes[i]; m.quaternion.set(...c.q); let y = topY + c.p[1];
    if (!c.off && c.rest) { y += bendH(c.p[0], c.p[2]); const s = (bendH(c.p[0] + .4, c.p[2]) - bendH(c.p[0] - .4, c.p[2])) / .8; nv.set(-s, 1, 0).normalize(); m.quaternion.premultiply(tilt.setFromUnitVectors(up3, nv)); }
    m.position.set(c.p[0], y, c.p[2]); m.userData.ring.visible = c.rest && !c.off && P.isBack(c);
  });
  // 건너편 사람: 제 차례면 몸을 내밀고, 따면 들썩이고, 잃으면 가라앉는다
  seats.forEach((m, i) => { if (!m.visible) return; const u = m.userData, turn = mode !== 'setup' && mode !== 'over' && who === 1, k = 1 - Math.exp(-dt * 9), want = (mode === 'setup' ? (u.on ? .5 : -1) : u.mood < 0 ? -1.9 : turn ? .7 : 0) + (quiet() ? 0 : u.mood > 0 ? Math.abs(Math.sin(now * .008)) * 1.1 : Math.sin(now * .0016 + i * 2) * .08);
    u.up += (want - u.up) * k; m.position.x += (u.x - m.position.x) * k; m.position.y = u.up * LOOK.z; m.position.z = EDGE() - .2 - u.up * LOOK.y; const c = u.on || mode !== 'setup' ? 1 : .6; m.material.color.r += (c - m.material.color.r) * k; m.material.color.g = m.material.color.b = m.material.color.r; });
  // 손
  const g = mode === 'charge' ? gauge() : 0; $('fill').style.transform = `scaleX(${mode === 'charge' ? g : mode === 'swing' && human(who) ? power : 0})`;
  hands.forEach((h, k) => {
    const s = k && !duo() ? -1 : 1, act = who === k && mode !== 'setup' && mode !== 'over'; let x = aim.x + s * 5, y = topY + 6, z = Math.max(aim.z * s + 13, 13) * s, rx = -.35, sp = 10;
    if (!act) { x = s * 9; y = 9; z = s * 34; sp = 5; }
    else if (mode === 'charge') { y += 2 + g * 5; rx = .1 + g * .5; }
    else if (mode === 'swing') { const t = swing.t; if (t < .12) { x = aim.x; z = aim.z + s * 2; y = topY + 13; rx = .5; sp = 22; } else { x = aim.x; z = aim.z; y = topY + .05; rx = 0; sp = 48; } }
    else if (mode === 'sim') { x = aim.x; z = aim.z; y = topY + .05; rx = 0; sp = 40; }
    else if (mode === 'wait') { y += 4; z += s * 12; sp = 6; }
    h.visible = mode !== 'setup' && (act || Math.abs(h.position.z) < 30);
    const e = 1 - Math.exp(-dt * sp); h.position.x += (x - h.position.x) * e; h.position.y += (y - h.position.y) * e; h.position.z += (z - h.position.z) * e; h.rotation.order = 'YXZ'; h.rotation.x += (rx - h.rotation.x) * e;
    const down = act && ['aim', 'charge', 'swing', 'sim', 'ai'].includes(mode) ? hand : 'palm', q = 1 - Math.exp(-dt * 16); h.rotation.z += ((down === 'blade' ? -1.35 : 0) - h.rotation.z) * q; const u = h.userData, want = down === 'cup' ? 1 : mode === 'swing' && swing.t < .12 ? -.22 : mode === 'swing' || mode === 'sim' ? 0 : down === 'blade' ? .05 : .3; if (h.visible && Math.abs(want - u.c) > .004) { u.c += (want - u.c) * Math.min(1, q * (mode === 'swing' ? 3 : 1)); curl(u.g.attributes.position.array, u.g.attributes.normal.array, u.c); u.g.attributes.position.needsUpdate = u.g.attributes.normal.needsUpdate = true; } if (down === 'cup' && rx === 0) h.position.y += (topY + .9 - h.position.y) * e;
  });
  if (mode === 'swing') { swing.t += dt; if (swing.t > .2) { const h = hands[who]; h.position.set(aim.x, topY + .05, aim.z); h.rotation.x = 0; swing = null; impact(); } }
  for (let i = dust.length; i--;) { const d = dust[i], u = d.userData; u.t += dt; for (let k = 0; k < 3; k++) u.v[k] *= Math.exp(-dt * 4); d.position.x += u.v[0] * dt; d.position.y += u.v[1] * dt; d.position.z += u.v[2] * dt; d.material.opacity = Math.max(0, .8 - u.t * 1.6); if (u.t > .5) { scene.remove(d); d.material.dispose(); dust.splice(i, 1); } }
  shake *= Math.exp(-dt * 11); cam.position.set(camAt.x + Math.sin(now * .09) * shake, camAt.y + Math.cos(now * .11) * shake, camAt.z);
  // 그림자는 움직인 것이 있을 때만 다시 그리고, 숨쉬기만 남은 조용한 장면은 한 번 걸러 그린다
  let key = bk + coins.length; for (const h of hands) if (h.visible) key += '|' + [...h.position.toArray(), h.rotation.x, h.rotation.z, h.userData.c].map(v => v.toFixed(2)); for (const m of meshes) key += '|' + [...m.position.toArray(), ...m.quaternion.toArray()].map(v => v.toFixed(2));
  if (key !== shadeKey) { shadeKey = key; ren.shadowMap.needsUpdate = true; quietN = 0; }
  if (dust.length || shake > .01 || mode === 'charge' || seats.some(m => m.visible && m.userData.mood > 0)) quietN = 0;
  if (++quietN > 30 && now - drawnAt < 28) return; drawnAt = now;
  ren.render(scene, cam);
}
let bookKey = '', shadeKey = '', quietN = 0, drawnAt = 0;
// 폰이 버거워하면 선명도를 한 단계씩 낮춘다. 낮춰도 안 빨라지면(절전 모드처럼 화면이 원래 느린 때) 되돌리고 그만둔다
const pacer = { n: 0, sum: 0, was: 0, off: false };
function pace(ms) {
  if (pacer.off || paused || document.hidden || ms > 250 || quietN > 30) return; pacer.sum += ms; if (++pacer.n < 60) return; const avg = pacer.sum / pacer.n, now = ren.getPixelRatio(); pacer.n = pacer.sum = 0;
  if (pacer.was) { if (avg > pacer.was * .9) { ren.setPixelRatio(pacer.from); pacer.off = true; return; } pacer.was = 0; }
  if (avg > 21 && now > 1) { pacer.was = avg; pacer.from = now; ren.setPixelRatio(Math.max(1, now - .4)); }
}
const inv = new URLSearchParams(location.search).get('room') || net.last(); if (inv) { history.replaceState(null, '', location.pathname); if (SERVER && /^\d{5}$/.test(inv)) { save.mode = save.way = 'net'; N.busy = true; net.join(inv); } } // 친구가 보낸 링크, 또는 새로고침 전 방
paint(); toSetup(); requestAnimationFrame(frame);
Promise.all([...(document.fonts ? [document.fonts.load('700 40px "Gothic A1"', '파'), document.fonts.load('800 40px "Nanum Myeongjo"', '파'), document.fonts.load('40px "Nanum Pen Script"', '파'), ...kids.map(k => k.decode())].map(p => p.catch(() => {})) : [])]).then(() => { paint(); scrawl.material.map = tex(doodle()); scrawl.material.needsUpdate = true; deal(mode === 'setup' ? P.layout(save.coin, save.n * 2, P.rng(3)) : coins); if (mode !== 'setup') chips(); resize(); }).catch(() => {});
window.panchini = { state: () => ({ mode, who, look, own: save.own, wear: save.wear, wins: save.wins, took: [...took], turns, wallet: save.wallet, money: [purse(0), purse(1)], net: { on: N.on, peer: N.peer, code: N.code }, back: coins.filter(P.isBack).length, coins: coins.map(c => [c.p[0], c.p[2], P.isBack(c)]) }), screen: (x, z) => { const v = new T3.Vector3(x, topY, z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; } }; // 자동 시험용(읽기만)
}
