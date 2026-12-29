// 판치니 화면·조작·소리·차례. 물리와 숫자는 sim.js
{
const NAME = '판치니'; // 게임 이름은 여기와 index.html의 title
const P = window.Pan, $ = id => document.getElementById(id), rand = P.rng(Date.now());
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const won = n => n.toLocaleString('ko-KR') + '원';

const SERVER = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'ws://localhost:8787' : /\.workers\.dev$/.test(location.hostname) ? 'wss://' + location.host : ''; // 방 서버는 게임과 같은 주소에 있다. github.io에는 서버가 없어 '준비 중'. shortcut: 내 도메인은 아직 모름, 도메인을 붙이면 여기에 더한다
const N = { on: false, busy: false, seat: 0, code: '', tip: '', mid: 0, here: [0, 0, 0, 0], known: [0, 0, 0, 0], money: [0, 0, 0, 0], hwing: [0, 0, 0, 0], wait: [], offer: null, offerT: 0, ask: null, last: null, queue: null, play: null, req: -1, giving: {}, inbox: [] }, net = window.PanNet(SERVER, m => onNet(m)); // 방 상태. 배열은 방 자리 번호(0~3) 순서
const gl = w => (w + N.seat) % 4, lw = g => (g - N.seat + 4) % 4; // 이 화면의 사람 번호(0 = 나)와 방 자리 번호를 서로 바꾼다

/* ---------- 저장 ---------- */
const KEY = 'panohmino-v1'; // 옛 이름 그대로 둔다. 바꾸면 하던 기록이 사라진다
const save = { wallet: 2000, book: 'kor', rival: 0, rule: 'sweep', open: 0, hand: 'palm', own: ['kor'], wear: {}, fixed: {}, wins: {}, coin: 100, n: 2, mute: false, calm: false, guide: true, played: 0, mode: 'solo', way: 'duo', many: 2, dw1: 2000, dw2: 2000, dw3: 2000, dw4: 2000, rw: P.RIVALS.map(r => r.purse) }; // wallet: 내 돈(혼자 할 때도, 각자 폰으로 할 때도), dw1~dw4: 한 폰으로 같이 할 때 나·2~4번 돈(고를 때마다 2,000원으로 새로), many: 한 폰으로 할 때 사람 수, rw: 상대마다 남은 돈
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* 저장 없이도 된다 */ }
if (save.rival === P.RIVALS.length) { save.rival = 0; save.mode = 'duo'; } // 예전 저장: 상대 번호 3 = 친구
if (!['solo', 'duo', 'net'].includes(save.mode)) save.mode = 'solo'; if (save.way !== 'net') save.way = 'duo';
if (!Array.isArray(save.rw) || save.rw.length !== P.RIVALS.length || !save.rw.every(Number.isFinite)) save.rw = P.RIVALS.map(r => r.purse);
delete save.fw; // 예전 친구랑 돈(1번)은 지우고 내 돈 하나로
for (const k of ['fw2', 'fw3', 'fw4']) delete save[k]; // 예전 2~4번 돈
const FW = ['dw1', 'dw2', 'dw3', 'dw4'], fresh = () => { for (const k of FW) save[k] = 2000; }; if (!FW.every(k => Number.isFinite(save[k]))) fresh(); if (!Number.isFinite(save.wallet)) save.wallet = 2000; if (![2, 3, 4].includes(save.many)) save.many = 2;
const solo = () => save.mode === 'solo', duo = () => save.mode === 'duo', isNet = () => save.mode === 'net'; // 혼자, 한 폰으로 같이(2~4명), 방 코드로 각자(2~4명)
let G = save; // 이번 판의 책·규칙·판돈. 방 대결은 서로 약속한 값
// 주머니 돈: 내 돈은 혼자 할 때와 각자 폰으로 할 때 같은 지갑. 한 폰으로 같이는 고를 때마다 모두 2,000원으로 새로 하고 지갑과 따로 둔다. shortcut: 돈은 각자 기기에만 있어 고칠 수 있음, 순위표를 만들면 서버에 두기
function purse(w, add = 0) { if (w && isNet()) { const g = gl(w); return N.money[g] = Math.max(0, N.money[g] + add); } if (w && solo()) return save.rw[save.rival] = Math.max(0, save.rw[save.rival] + add); const k = duo() ? FW[w] : 'wallet'; return save[k] = Math.max(0, save[k] + add); }
if (!Array.isArray(save.own) || !save.own.includes('kor')) save.own = ['kor'];
for (const k of ['wear', 'fixed', 'wins']) if (!save[k] || typeof save[k] !== 'object') save[k] = {};
if (!save.own.includes(save.book) || !P.BOOKS.some(b => b.id === save.book)) save.book = 'kor';
if (!P.HANDS[save.hand]) save.hand = 'palm';
const rivalName = () => solo() ? P.RIVALS[save.rival].name : '친구';
const foeShort = () => rivalName().split(' ').pop();
const nm = w => w === 0 ? '나' : solo() ? foeShort() : `${(isNet() ? gl(w) : w) + 1}번`; // 사람 이름: 혼자면 상대, 친구랑이면 나·2번·3번·4번(각자 폰이면 방 자리 번호)
const ga = w => { const n = nm(w), c = (n.charCodeAt(n.length - 1) - 0xac00) % 28; return w === 0 ? '내가' : n + (c ? '이' : '가'); }; // '2번이', '내가'
const seatsOf = () => solo() ? [0, 1] : duo() ? [0, 1, 2, 3].slice(0, save.many) : [0, 1, 2, 3].filter(w => !w || (N.here[gl(w)] && N.known[gl(w)])); // 지금 함께 있는 사람
const hwq = []; // 사람마다 받아 둔 숙제(한 폰은 1~4번, 각자 폰은 나만)
const able = () => seatsOf().filter(w => !hwq[w] && purse(w) >= 100); // 한 폰: 판에 들어올 수 있는 사람
const isFive = c => c.coin === 100 && c.n === 5 && c.rule === 'take'; // 따먹기 500원 판돈을 100원 다섯 개로
const capN = k => k > 2 && !isFive(save) ? Math.min(save.n, 2) : save.n; // 셋 이상이면 한 사람에 동전 두 개까지(따먹기 100원 다섯 개는 그대로)
const ready = () => { const a = able(), s = save.coin * capN(a.length); return a.filter(w => purse(w) >= s); };
const broke = () => solo() ? (purse(0) < 100 ? 0 : -1) : duo() ? seatsOf().find(w => purse(w) < 100 && !hwq[w]) ?? -1 : purse(0) < 100 && !hwq[0] ? 0 : -1, poor = () => broke() >= 0; // 숙제를 받아야 하는 사람
const HWGO = () => solo() ? `${foeShort()} 숙제 해 주기` : duo() && broke() ? `${nm(broke())} 숙제 받기` : '숙제 받기';
const human = w => w === 0 || duo(), hx = w => duo() ? w % 2 : w ? 1 : 0; // 내가 조작하는 사람인지, 몇 번째 손인지
if (!P.COINS[save.coin]) save.coin = 100;
if (!P.RIVALS[save.rival]) save.rival = 0;
if (!Number.isFinite(save.wallet)) save.wallet = 2000;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } };

/* ---------- 그림(캔버스로 직접 그림) ---------- */
function cv(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
const F = '"Gothic A1","Apple SD Gothic Neo","Malgun Gothic",sans-serif', FM = '"Nanum Myeongjo","AppleMyungjo",Batang,serif', FP = '"Nanum Pen Script",' + F;
const pic = u => { const i = new Image(); i.src = u; return i; }, kids = [0, 1, 2, 3].map(i => pic(`img/seat-${i}.webp`)); // 표지 삽화: 건너편 친구들과 같은 미노피아 그림(scripts/people.py)
// 요즘 교과서처럼: 밝은 바탕, 큰 과목명, 학년 동그라미, 둥근 삽화 칸, 이름 칸, 출판사. 출판사는 지어낸 이름이다. 실제 출판사·기관 로고는 쓰지 않는다
const BOOKLOOK = { // 바탕, 강조 색, 펼친 쪽 삽화 칸 색, 펼친 쪽 친구, 단원, 표지 글씨 색. 2017~2026년 고등학교 교과서(2015·2022 개정) 표지를 보고 맞췄다
  kor: ['#1f6f6a', '#f2b33d', '#d6ebe7', [3, 0], '3. 문학의 갈래', '#fbf6ea'],
  math: ['#163a4a', '#f08a24', '#d6e0f0', [1], '2. 방정식과 부등식', '#fbf6ea'],
  atlas: ['#3aa0d8', '#f4d35e', '#d9ecdf', [3], '2. 우리나라의 지형', '#fbf6ea'],
  music: ['#ec8fb0', '#2b2a6b', '#f9d2e1', [2], '1. 음악의 요소', '#2b2a6b'],
  pe: ['#f7f4ee', '#ee6a2c', '#fddccf', [0], '4. 경쟁 활동', '#1f1d1b'],
  dict: ['#3b1f2b', '#d8b56a', '#e2dcfa', [1], 'A부터 Z까지', '#d8b56a'],
  sat: ['#3a3a40', '#3a3a40', '#e2e0d8', [2], '동전 영역', '#1b1b1f']
};
const round = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const kid = (g, i, x, y, s) => { const k = kids[i]; if (!k.naturalWidth) return; const c = k.naturalHeight * .79; g.drawImage(k, 0, 0, k.naturalWidth, c, x - s / 2, y - s * .79, s, s * .79); }; // 아래쪽 들고 있는 기기는 잘라 낸다
// 고교 교과서 그림처럼 넓은 장면 속 작은 사람. pose: stand, walk, jump, sit. 발끝이 (x, y)
function person(g, x, y, s, pose, body, skin = '#f1c9a5', hair = '#1f1d1b') {
  g.save(); g.translate(x, y); g.scale(s / 60, s / 60); g.lineCap = 'round'; g.lineJoin = 'round';
  const leg = { stand: [[-5, 0, -5, -24], [5, 0, 5, -24]], walk: [[-12, 0, -3, -24], [10, -2, 3, -24]], jump: [[-16, -12, -4, -26], [14, -18, 4, -26]], sit: [[-14, -6, 2, -18], [-20, 0, -14, -6]] }[pose], arm = { stand: [[-9, -46, -12, -28], [9, -46, 12, -28]], walk: [[-9, -46, -16, -32], [9, -46, 14, -34]], jump: [[-9, -46, -22, -62], [9, -46, 22, -64]], sit: [[-9, -40, -2, -26], [9, -40, 12, -26]] }[pose], up = pose === 'sit' ? 8 : 0;
  g.strokeStyle = '#1f1d1b'; g.lineWidth = 7; for (const [a, b, c, d] of leg) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
  g.fillStyle = body; g.beginPath(); g.moveTo(-10, -50 + up); g.lineTo(10, -50 + up); g.lineTo(9, -24 + (pose === 'sit' ? 6 : 0)); g.lineTo(-9, -24 + (pose === 'sit' ? 6 : 0)); g.closePath(); g.fill();
  g.strokeStyle = body; g.lineWidth = 6; for (const [a, b, c, d] of arm) { g.beginPath(); g.moveTo(a, b + up); g.lineTo(c, d + up); g.stroke(); }
  g.fillStyle = skin; g.beginPath(); g.arc(0, -59 + up, 8, 0, 7); g.fill(); g.fillStyle = hair; g.beginPath(); g.arc(0, -61 + up, 8.5, 3.3, 6.1); g.fill(); g.restore();
}
const shade = (g, on) => { g.shadowColor = on ? '#0000004d' : 'transparent'; g.shadowBlur = on ? 18 : 0; g.shadowOffsetX = on ? 6 : 0; g.shadowOffsetY = on ? 10 : 0; }; // 종이를 겹쳐 붙인 듯한 그림자
const cover = b => cv(512, Math.round(512 * b.d / b.w), (g, w, h) => {
  const [bg, , , , , fg] = BOOKLOOK[b.id];
  if (b.plain) { COVER_SAT(g, w, h); } else {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); // 고등학교 교과서(2015·2022 개정): 꽉 찬 바탕, 넓은 그림 속 작은 사람, 작은 '고등학교'와 과목명, 지은이 줄, 아래 작은 출판사
    g.save(); SCENE[b.id](g, w, h); g.restore(); shade(g, false);
    g.textBaseline = 'alphabetic'; g.fillStyle = fg;
    if (b.id === 'pe') { // 세로로 크게 쓴 과목명
      g.font = `700 16px ${F}`; g.fillText('고등학교', 44, 52); g.font = `700 112px ${F}`; [...b.name].forEach((t, i) => g.fillText(t, 36, 168 + i * 116)); g.font = `700 40px ${F}`; g.fillText('1', 150, 278);
    } else {
      g.globalAlpha = .75; g.font = `700 17px ${F}`; g.fillText(b.id === 'dict' ? 'ENGLISH-KOREAN' : '고등학교', 40, 58); g.globalAlpha = 1;
      const n = b.name.length, z = n > 4 ? 62 : n > 3 ? 72 : 92; g.font = b.id === 'kor' || b.id === 'dict' ? `800 ${z}px ${FM}` : `700 ${z}px ${F}`; g.fillText(b.name, 36, 58 + z);
      g.globalAlpha = .75; g.fillRect(40, 74 + z, 26, 2); g.font = `700 14px ${F}`; ['지은이  미노 · 미니엉', '외 3인'].forEach((t, i) => g.fillText(t, 40, 96 + z + i * 20)); g.globalAlpha = 1;
    }
    g.fillStyle = fg; round(g, w - 172, h - 48, 22, 22, 4); g.fill(); g.fillStyle = bg; g.textAlign = 'center'; g.font = `700 14px ${F}`; g.fillText('판', w - 161, h - 32); g.textAlign = 'left'; g.fillStyle = fg; g.font = `700 16px ${F}`; g.fillText('판치니출판', w - 142, h - 31);
    if (b.id !== 'dict') { g.fillStyle = fg; g.font = `44px ${FP}`; g.save(); g.translate(w - 150, 54); g.rotate(-.05); g.fillText('2-3 미노', 0, 0); g.restore(); } // 네임펜으로 쓴 반과 이름(사전엔 안 씀)
  }
  g.fillStyle = '#0002'; g.fillRect(0, 0, 13, h); g.fillStyle = '#ffffff40'; g.fillRect(13, 0, 3, h); // 책등 쪽 접힌 자리
  used(g, w, h, b.id);
  if ((save.wins[b.id] || 0) >= 3) { // 세 번 이기면 표지에 낙서
    g.save(); g.textBaseline = 'top'; g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#c62f22'; g.lineWidth = 9; g.beginPath(); g.moveTo(34, 120); g.lineTo(w * .62, 112); g.stroke(); g.translate(w * .42, 150); g.rotate(-.1); g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineJoin = 'round'; g.font = `76px ${FP}`; g.strokeText(b.prank, 0, 0); g.fillText(b.prank, 0, 0); g.restore();
  }
});
const SCENE = { // 표지 그림. 종이를 오려 붙인 듯한 면과 작은 사람으로 과목을 그린다
  kor(g, w, h) { // 펼친 큰 책, 책장에서 자음이 날아오르고 사람이 그 위를 걷는다
    const y = h * .78, L = 40, R = w - 24, M = (L + R) / 2; shade(g, true); g.fillStyle = '#fbf6ea';
    g.beginPath(); g.moveTo(L, y); g.quadraticCurveTo(M - 60, y - 70, M, y - 40); g.lineTo(M, y + 40); g.quadraticCurveTo(M - 60, y + 10, L, y + 70); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(R, y); g.quadraticCurveTo(M + 60, y - 70, M, y - 40); g.lineTo(M, y + 40); g.quadraticCurveTo(M + 60, y + 10, R, y + 70); g.closePath(); g.fill(); shade(g, false);
    g.strokeStyle = '#1f6f6a33'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(L + 30, y + i * 9); g.quadraticCurveTo(M - 60, y - 60 + i * 9, M - 16, y - 30 + i * 9); g.stroke(); g.beginPath(); g.moveTo(R - 30, y + i * 9); g.quadraticCurveTo(M + 60, y - 60 + i * 9, M + 16, y - 30 + i * 9); g.stroke(); }
    g.fillStyle = '#f2b33d'; g.font = `800 30px ${FM}`; g.textAlign = 'center'; [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌ'].forEach((t, i) => { const a = i / 12; g.save(); g.translate(M + Math.sin(a * 8 + 1) * (40 + 140 * a), y - 70 - a * 300); g.rotate(Math.sin(i * 2) * .5); g.globalAlpha = 1 - a * .45; g.fillText(t, 0, 0); g.restore(); }); g.globalAlpha = 1; g.textAlign = 'left';
    person(g, M + 70, y - 34, 52, 'walk', '#e4573a');
    g.fillStyle = '#d9d7cf'; g.beginPath(); g.ellipse(M - 90, y - 16, 15, 5, -.2, 0, 7); g.fill(); g.fillStyle = '#eeece6'; g.beginPath(); g.ellipse(M - 90, y - 20, 15, 5, -.2, 0, 7); g.fill(); // 책장 위 동전
  },
  math(g, w, h) { // 서로 꽂힌 두 평면과 접선 위의 사람
    shade(g, true); g.fillStyle = '#f08a24'; g.beginPath(); g.moveTo(60, h * .52); g.lineTo(w - 30, h * .42); g.lineTo(w - 60, h * .78); g.lineTo(30, h * .88); g.closePath(); g.fill();
    g.fillStyle = '#0d1f28'; g.beginPath(); g.moveTo(w * .46, h * .3); g.lineTo(w * .72, h * .36); g.lineTo(w * .7, h * .92); g.lineTo(w * .44, h * .86); g.closePath(); g.fill(); shade(g, false);
    g.fillStyle = '#fbf6ea'; g.beginPath(); g.moveTo(w * .46, h * .3); g.lineTo(w * .52, h * .31); g.lineTo(w * .5, h * .87); g.lineTo(w * .44, h * .86); g.closePath(); g.globalAlpha = .18; g.fill(); g.globalAlpha = 1;
    g.strokeStyle = '#fbf6ea'; g.lineWidth = 3; g.beginPath(); for (let x = 70; x < w - 40; x += 4) { const t = (x - 70) / (w - 110); g.lineTo(x, h * .7 - Math.sin(t * 5.2) * 60 - t * 40); } g.stroke();
    g.setLineDash([7, 6]); g.lineWidth = 2; g.beginPath(); g.moveTo(90, h * .78); g.lineTo(w * .4, h * .55); g.stroke(); g.setLineDash([]);
    person(g, w * .3, h * .64, 46, 'stand', '#fbf6ea', '#f1c9a5', '#0d1f28');
    g.fillStyle = '#eeece6'; g.beginPath(); g.arc(w * .8, h * .5, 13, 0, 7); g.fill(); g.strokeStyle = '#9a978f'; g.lineWidth = 2; g.stroke();
  },
  atlas(g, w, h) { // 접힌 자국이 있는 지도 한 장, 길을 걷는 사람
    const x0 = 44, y0 = h * .36, W = w - 80, H = h * .52; shade(g, true); g.fillStyle = '#f6f1dd'; g.beginPath(); g.moveTo(x0, y0 + 20); g.lineTo(x0 + W, y0); g.lineTo(x0 + W + 10, y0 + H - 10); g.lineTo(x0 - 6, y0 + H); g.closePath(); g.fill(); shade(g, false);
    g.save(); g.clip(); g.fillStyle = '#cfe6b8'; for (const [x, y, a, b] of [[x0 + 10, y0 + 30, 140, 110], [x0 + 230, y0 + 200, 180, 130], [x0 + 30, y0 + 250, 110, 80]]) { round(g, x, y, a, b, 16); g.fill(); }
    g.strokeStyle = '#7fc3e6'; g.lineWidth = 24; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 - 10, y0 + 170); g.bezierCurveTo(x0 + W * .3, y0 + 120, x0 + W * .5, y0 + 300, x0 + W + 20, y0 + 240); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 12; for (const [a, b, d, e] of [[x0, y0 + 80, x0 + W, y0 + 60], [x0 + W * .32, y0, x0 + W * .38, y0 + H], [x0 + W * .72, y0, x0 + W * .66, y0 + H]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.stroke(); } g.lineCap = 'butt';
    g.fillStyle = '#0000000f'; for (const f of [1 / 3, 2 / 3]) g.fillRect(x0 + W * f - 2, y0, 4, H); g.fillRect(x0, y0 + H / 2 - 2, W, 4); g.restore(); // 접힌 자국
    g.fillStyle = '#e4573a'; g.beginPath(); g.arc(x0 + W * .52, y0 + 120, 12, 3.14, 0); g.lineTo(x0 + W * .52, y0 + 146); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x0 + W * .52, y0 + 120, 4, 0, 7); g.fill(); // 위치 핀
    person(g, x0 + W * .36, y0 + H * .8, 40, 'walk', '#f4d35e');
    const cx = w - 74, cy = y0 - 30; g.fillStyle = '#fbf6ea'; g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill(); g.fillStyle = '#e4573a'; g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx - 8, cy); g.lineTo(cx + 8, cy); g.fill(); g.fillStyle = '#1f1d1b'; g.beginPath(); g.moveTo(cx, cy + 26); g.lineTo(cx - 8, cy); g.lineTo(cx + 8, cy); g.fill();
  },
  music(g, w, h) { // 휘어 흐르는 오선 리본 위에 앉은 사람과 레코드판
    shade(g, true); g.fillStyle = '#2b2a6b'; g.beginPath(); g.arc(w * .72, h * .78, 64, 0, 7); g.fill(); shade(g, false); g.strokeStyle = '#ffffff22'; g.lineWidth = 2; for (let r = 24; r < 62; r += 8) { g.beginPath(); g.arc(w * .72, h * .78, r, 0, 7); g.stroke(); } g.fillStyle = '#f4d35e'; g.beginPath(); g.arc(w * .72, h * .78, 16, 0, 7); g.fill();
    const f = x => h * .56 + Math.sin(x / 85 + .6) * 70; shade(g, true); g.fillStyle = '#fbf6ea'; g.beginPath(); for (let x = -10; x <= w + 10; x += 6) g.lineTo(x, f(x) - 30); for (let x = w + 10; x >= -10; x -= 6) g.lineTo(x, f(x) + 30); g.closePath(); g.fill(); shade(g, false);
    g.strokeStyle = '#2b2a6b'; g.lineWidth = 1.6; for (let k = -2; k <= 2; k++) { g.beginPath(); for (let x = 0; x <= w; x += 6) g.lineTo(x, f(x) + k * 10); g.stroke(); }
    g.fillStyle = '#2b2a6b'; for (const [x, k] of [[70, 1], [130, -1], [190, 0], [260, 2], [330, -2], [400, 1]]) { const y = f(x) + k * 10; g.beginPath(); g.ellipse(x, y, 8, 6, -.4, 0, 7); g.fill(); g.lineWidth = 2; g.beginPath(); g.moveTo(x + 7, y - 2); g.lineTo(x + 7, y - 36); g.stroke(); }
    person(g, 190, f(190) - 30, 46, 'sit', '#f4d35e', '#f1c9a5', '#2b2a6b');
  },
  pe(g, w, h) { // 색 블록을 뛰어넘는 사람, 아래로 곧은 달리기 길
    shade(g, true); g.fillStyle = '#ee6a2c'; g.fillRect(w * .5, h * .2, w * .44, h * .36); g.fillStyle = '#2b5fd0'; g.fillRect(w * .36, h * .44, w * .3, h * .22); shade(g, false);
    const y0 = h * .72; g.fillStyle = '#d9572b'; g.fillRect(16, y0, w, h - y0 - 56); g.strokeStyle = '#fff'; g.lineWidth = 2.5; for (let i = 1; i < 4; i++) { const y = y0 + i * (h - y0 - 56) / 4; g.beginPath(); g.moveTo(16, y); g.lineTo(w, y); g.stroke(); }
    person(g, w * .62, h * .42, 70, 'jump', '#f4d35e'); person(g, w * .26, y0 + 40, 40, 'walk', '#2b5fd0');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w * .82, h * .66, 16, 0, 7); g.fill(); g.strokeStyle = '#1f1d1b'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(w * .82 - 16, h * .66); g.quadraticCurveTo(w * .82, h * .66 + 10, w * .82 + 16, h * .66); g.stroke(); // 공
  },
  dict(g, w, h) { // 천 표지에 금박 테두리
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
// 건너편에 앉은 사람들. 그림 0~2 상대, 3 친구. 책상 끝 너머에 세워 두면 아래쪽은 책상이 가린다
const LOOK = new T3.Vector3(0, .82, .57), EDGE = () => -(book.d / 2 + book.h * .7 + (mode === 'setup' && solo() || seats.filter(m => m.visible).length > 2 ? (innerHeight < 450 ? 9.5 : innerHeight < 720 ? 7.5 : 5.2) : 3.6)), SW = 8.8;
const seats = [0, 1, 2, 3].map(i => { const t = new T3.TextureLoader().load(`img/seat-${i}.webp`); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; const g = new T3.PlaneGeometry(SW, SW); g.translate(0, SW / 2 - 1.5, 0); const m = new T3.Mesh(g, new T3.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .1 })); m.rotation.x = -Math.atan2(LOOK.y, LOOK.z); m.userData = { x: 0, up: 0, mood: 0 }; m.visible = false; scene.add(m); return m; });
const SLEEVE = ['#d8c6a4', '#2a3354', '#23293a', '#a3a3a0']; // 상대 옷소매. 내 소매는 글씨가 비쳐 보이게 밝은 셔츠
const FACE = [0, 3, 1, 2], face = w => solo() ? save.rival : isNet() ? gl(w) : FACE[w]; // 사람마다 그림
const ROW = [[], [0], [-4.8, 4.8], [-9.2, 0, 9.2]]; // 건너편에 앉는 자리
const foes = () => (mode === 'setup' ? seatsOf() : M).filter(w => w); // 건너편에 보일 사람
function sleeve() { const w = mode !== 'setup' && who ? who : foes()[0]; if (w) hands[1].userData.sl.color.set(SLEEVE[face(w)]).convertSRGBToLinear(); }
function seating() { sleeve(); // 고를 때는 상대 셋이 나란히, 친구랑이면 함께 있는 사람, 경기 때는 판에 낀 사람만
  const pick = mode === 'setup' && solo(), fs = pick ? [] : foes(); seats.forEach((m, i) => { const u = m.userData, k = fs.findIndex(w => face(w) === i); m.visible = pick ? i < 3 : k >= 0; u.w = pick ? 1 : fs[k]; u.x = pick ? (i - 1) * 9.2 : k >= 0 ? ROW[fs.length][k] : 0; u.on = !pick || i === save.rival; if (!u.set) { u.set = 1; m.position.x = u.x; } });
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
let mode = 'setup', coins = [], meshes = [], who = 0, took = [0, 0, 0, 0], turns = 0, first = 0, before = null, token = 0, M = [0, 1], out = new Set(); // M: 이번 판에 낀 사람(차례 순서), out: 기권한 사람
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
  $('pot').textContent = won(coins.length * G.coin); const over = mode === 'over', show = w => won(purse(w) - (over || !M.includes(w) ? 0 : G.coin * Math.max(0, G.n - took[w])));
  $('m0').textContent = show(0); $('foe').innerHTML = M.filter(w => w).map(w => `<span${w === who && !over ? ' class="on"' : ''}><i>${nm(w)}</i><b>${show(w)}</b></span>`).join(''); // 이름은 이 파일에서 만든 글자만
}
function hud() {
  const mine = who === 0, s = G.rule === 'take' ? ' ' + M.map(w => took[w]).join(' : ') : '';
  $('turn').textContent = (mine ? '내 차례' : nm(who) + ' 차례') + s; $('hud').classList.toggle('foe', !mine);
  const on = mode === 'aim' || mode === 'charge'; $('hit').disabled = $('bend').disabled = !on; for (const i of document.querySelectorAll('[name=hand]')) { i.disabled = !on; i.checked = i.value === hand; } document.querySelector('.ctl').classList.toggle('off', !human(who));
  $('hitt').textContent = !human(who) ? (solo() ? rivalName() : nm(who)) + (isNet() ? ' 차례' : ' 생각 중') : mode === 'charge' ? '지금 놓기!' : '꾹 눌렀다 놓기'; chips(); if (mine) talk('');
}
function newMatch(s) { // s: 방 대결에서 약속한 값(cfg, seed, first, ppl). first·ppl은 방 자리 번호
  M = s ? s.ppl.map(lw).sort((a, b) => a - b) : solo() ? [0, 1] : ready(); out = new Set();
  G = s ? s.cfg : M.length > 2 && save.n > 2 && !isFive(save) ? Object.assign(Object.create(save), { n: 2 }) : save; token++; wake(); $('setup').hidden = $('over').hidden = true; $('hud').hidden = false; $('hud').classList.remove('end'); talk(''); for (const m of seats) m.userData.mood = 0; mode = 'wait'; took = [0, 0, 0, 0]; turns = 0; swing = null; paint(); hands[1].rotation.y = duo() ? 0 : Math.PI;
  if (s) who = lw(s.first); else if (solo()) { who = first; first = 1 - first; } else { who = M[first % M.length]; first++; } // 첫 차례는 판마다 다음 사람
  deal(P.layout(G.coin, G.n * M.length, s ? P.rng(s.seed) : rand)); setBend(0); $('last').hidden = true; seating(); resize(); begin();
}
function setBend(v) { bend = v; $('bend').value = Math.round(v * 100); $('bendv').textContent = v > .04 ? `볼록 ${Math.round(v * 100)}` : v < -.04 ? `오목 ${Math.round(-v * 100)}` : '책 구부리기'; }
function begin() {
  turns++; setBend(0); power = 0; sleeve(); if (human(who)) hand = save.hand;
  if (human(who)) { mode = 'aim'; aimed = turns > 2 && !duo(); band = null; $('hint').textContent = ''; hud(); coach(); showBand(); return; }
  if (isNet()) { mode = 'ai'; $('hint').textContent = N.here[gl(who)] ? '' : WAIT; hud(); if (N.queue && N.queue.k === turns && N.queue.from === gl(who)) playShot(N.queue); return; }
  mode = 'ai'; $('hint').textContent = ''; hud(); talk(turns < 3 ? P.RIVALS[save.rival].say : '');
  later(500, () => { const s = P.think(coins, book, G.rule, save.rival, rand); hand = s.hand; aim.x = s.x; aim.z = s.z; setBend(s.bend); later(800, () => { power = s.power; strike(); }); });
}
const left = w => Math.max(0, G.n - took[w]) * G.coin; // 아직 판에 남은 몫
function sweepD(x) { const d = [0, 0, 0, 0]; for (const w of M) d[w] = w === x ? G.coin * G.n * (M.length - 1) : -G.coin * G.n; return d; } // 싹쓸이: 다 넘긴 사람이 판돈 전부
function takeD() { const d = [0, 0, 0, 0]; for (const w of M) d[w] = (took[w] - G.n) * G.coin; return d; } // 따먹기: 넘긴 만큼 가져가고 못 넘긴 만큼 잃는다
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
  if (j.sweep) { shout(turns === 1 ? '한 방에!' : '싹쓸이!'); later(1300, () => finish(sweepD(who))); return; }
  if (j.foul) {
    shout('낙!'); tone(180, .4, .2, 'triangle', 80);
    later(1000, () => { const list = coins.map(c => { if (c.off) { const [x, z] = P.freeSpot(coins, c.r, dice); return P.makeCoin(c.val, x, z); } return G.rule === 'take' && P.isBack(c) ? P.makeCoin(c.val, c.p[0], c.p[2]) : c; }); deal(list); pass(); }); return;
  }
  if (j.won.length) {
    took[who] += j.won.length; chips(); shout(j.won.length > 1 ? `${j.won.length}개 땄다!` : '땄다!'); [0, .08, .16].forEach((a, i) => tone(1200 + i * 400, .18, .1, 'triangle', 1200 + i * 400, a));
    later(900, () => { deal(coins.filter((c, i) => !j.won.includes(i))); if (!coins.length) finish(takeD()); else pass(); }); return;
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
const rota = () => [...new Set([...M.filter(w => !out.has(w)), ...(duo() ? hwq.map((q, w) => q && w < save.many ? w : -1).filter(w => w >= 0) : [])])].sort((a, b) => a - b); // 칠 사람과 숙제할 사람(한 폰)
const pass = () => { const R = rota(); who = R.find(w => w > who) ?? R[0]; if (!M.includes(who) || out.has(who)) return hwTurn(who); begin(); };
function drop(w, why) { // 기권한 사람은 나가고 건 돈은 판에 남는다. 한 사람만 남으면 그 사람이 다 가져간다
  out.add(w); const live = M.filter(k => !out.has(k));
  if (live.length < 2) { token++; swing = null; const x = live[0]; if (G.rule === 'take') took[x] += coins.length; return finish(G.rule === 'take' ? takeD() : sweepD(x), why); }
  shout(nm(w) + ' 기권'); if (who === w && ['aim', 'charge', 'ai'].includes(mode)) { token++; swing = null; pass(); } else hud();
}
function count(id, a, b) { // 돈이 오르내리는 게 보이게
  const e = $(id), t0 = performance.now(); if (quiet() || a === b) { e.textContent = won(b); return; }
  const go = t => { if (mode !== 'over') return; const k = Math.min(1, (t - t0) / 900); e.textContent = won(Math.round((a + (b - a) * (1 - (1 - k) ** 3)) / 100) * 100); if (k < 1) requestAnimationFrame(go); }; go(t0);
}
function finish(d, why) { // d: 사람마다 오르내리는 돈(각자 폰에서 기권한 친구는 제 돈을 이미 정리했다)
  const was = M.map(w => purse(w)); M.forEach(w => { if (d[w] && !(isNet() && w && out.has(w))) purse(w, d[w]); }); mode = 'over'; N.offer = null; clearTimeout(N.offerT); chips();
  const r = Math.sign(d[0]), amt = Math.abs(d[0]), mine = M.includes(0);
  if (solo()) { save.played++; if (r > 0) save.wins[save.book] = (save.wins[save.book] || 0) + 1; } store(); tell({ t: 'money', money: save.wallet });
  $('loot').innerHTML = r > 0 ? `<i style="background-image:url(${coinPic(G.coin, false)})"></i>`.repeat(Math.round(amt / G.coin)) : ''; // 딴 동전
  const top = Math.max(...M.map(w => d[w])), win = M.find(w => d[w] === top), bust = M.filter(w => w && purse(w) < 100), broke = purse(0) < 100;
  $('ot').textContent = why || (!top ? '비겼다' : duo() || !mine ? `${ga(win)} 이겼다!` : r > 0 ? (bust.length === M.length - 1 ? '다 털었다!' : `${won(amt)} 땄다!`) : r < 0 ? (broke ? '빈털터리다' : `${won(amt)} 잃었다`) : `${ga(win)} 이겼다!`);
  const ws = [0, ...M.filter(w => w)]; $('pay').innerHTML = ws.map(w => `<span>${w ? `<i>${nm(w)}</i> ` : '내 돈 '}<b id="p${w}"></b></span>`).join(''); ws.forEach(w => count('p' + w, M.includes(w) ? was[M.indexOf(w)] : purse(w), purse(w)));
  const t = []; if (bust.length) t.push(`${solo() ? foeShort() : bust.map(w => nm(w)).join(', ')} 주머니가 텅 비었어요`); if (solo() && r > 0 && save.wins[save.book] === 3) t.push('표지에 낙서가 생겼어요'); if (!M.some(w => d[w])) t.push(isNet() && why ? '건 돈은 그대로 돌려받았어요' : '건 돈은 각자 가져가요');
  const nb = solo() && P.BOOKS.filter(b => !save.own.includes(b.id)).sort((a, b) => a.price - b.price)[0]; if (nb) t.push(save.wallet >= nb.price ? `${nb.name} 책을 살 수 있어요` : `${nb.name} 책까지 ${won(nb.price - save.wallet)}`);
  $('om').textContent = t.join('. '); if (r > 0) [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, .12, 'triangle', f, i * .1));
  for (const m of seats) if (m.visible && m.userData.w) m.userData.mood = Math.sign(d[m.userData.w] || 0); talk(!solo() ? '' : r ? TALK[save.rival][r > 0 ? 1 : 0] : ''); $('hint').textContent = ''; againText(); $('over').hidden = false; $('hud').classList.add('end'); resize(); $($('again').disabled ? 'back' : 'again').focus(); setTimeout(inbox);
}
function againText() { const s = G.coin * G.n, none = poor(), low = solo() ? s > purse(0) || s > purse(1) : duo() ? ready().length < 2 : s > purse(0) || !!hwq[0], wait = isNet() && (N.offer || !peers().length); $('again').disabled = low || !!wait; $('again').hidden = low; $('back').className = low ? 'go' : ''; $('back').textContent = none ? HWGO() : low ? '판돈 다시 정하기' : '다시 고르기'; $('again').textContent = !wait ? '한 판 더' : N.offer ? '친구 대답 기다리는 중' : '친구가 없어요'; }
const setupCoins = () => { const k = solo() ? 2 : Math.max(2, seatsOf().length); return P.layout(save.coin, capN(k) * k, P.rng(3)); }; // 고를 때 책 위에 미리 놓는 동전
function toSetup() { token++; mode = 'setup'; for (const m of seats) m.userData.mood = 0; G = save; paint(); $('over').hidden = $('hud').hidden = true; $('setup').hidden = false; wob = null; swing = null; setBend(0); deal(setupCoins()); menu(); resize(); setTimeout(inbox); }

/* ---------- 고르기 화면 ---------- */
const OPT = { with: [['solo', '혼자'], ['pal', '친구랑']], way: [['duo', '한 폰으로 같이'], ['net', '각자 폰으로']], many: [[2, '2명'], [3, '3명'], [4, '4명']], rival: P.RIVALS.map((r, i) => [i, r.name]) };
const STAKE = [[100, 1], [100, 2], [100, 3], [500, 1], [500, 2], [500, 3]]; // 거는 동전과 개수
const crowd = () => solo() ? 2 : duo() ? able().length : 1 + peers().length; // 판에 들어올 만한 사람 수
const stakeLim = () => solo() ? Math.min(purse(0), purse(1)) : duo() ? Math.min(Infinity, ...able().map(w => purse(w))) : Math.min(purse(0), ...peers().map(g => N.money[g]).filter(v => v >= 100));
const stakes = () => { const k = crowd(), lim = stakeLim(); return STAKE.filter((v, i) => !i || (!(k > 2 && v[1] > 2) && v[0] * v[1] <= lim)); }; // 지금 고를 수 있는 판돈
function menu() {
  let tip = ''; if (solo()) { save.rw = save.rw.map((v, i) => v < 100 ? P.RIVALS[i].purse : v); } // 다 털린 상대는 돈을 채워 온다
  const S = stakes(); if (isFive(save) && !S.some(v => v[0] === 500 && v[1] === 1) || save.n === 5 && !isFive(save)) [save.coin, save.n] = [500, 1]; if (!isFive(save) && !S.some(v => v[0] === save.coin && v[1] === save.n)) [save.coin, save.n] = S.filter(v => v[0] * v[1] <= save.coin * save.n).at(-1) || S[0]; store(); const s = won(save.coin * save.n);
  $('walletk').textContent = duo() ? '나 ' : '내 돈 '; $('wallet').textContent = won(purse(0)) + (duo() ? seatsOf().slice(1).map(w => `, ${nm(w)} ${won(purse(w))}`).join('') : '');
  for (const k in OPT) for (const i of document.querySelectorAll(`[name=${k}]`)) { i.checked = i.value === String(k === 'with' ? (solo() ? 'solo' : 'pal') : save[k]); if (k === 'rival') i.nextElementSibling.lastElementChild.textContent = won(save.rw[i.value]); }
  hwAsk(); $('f-rival').hidden = !solo(); $('f-way').hidden = solo(); $('f-many').hidden = !duo(); $('f-room').hidden = !isNet(); roomView(); seating(); $('setup').classList.toggle('pal', !solo());
  const at = S.findIndex(v => isFive(save) ? v[0] === 500 && v[1] === 1 : v[0] === save.coin && v[1] === save.n); $('coins').hidden = save.rule !== 'take' || save.coin * save.n !== 500; $('coins').textContent = isFive(save) ? '100원 5개' : '500원 1개'; $('less').disabled = at < 1; $('more').disabled = at >= S.length - 1;
  $('stake').textContent = s; $('stack').innerHTML = `<i style="background-image:url(${coinPic(save.coin, false)})"></i>`.repeat(save.n);
  const b = P.BOOKS.find(k => k.id === look), has = save.own.includes(look), w = Math.round((save.wear[look] || 0) * 100);
  $('booktip').textContent = has ? b.tip : `${b.name}. ${b.tip}`; $('price').hidden = has; $('price').textContent = won(b.price);
  const k = broke(), hw = hwq.findIndex((q, w) => q && (duo() ? w < save.many : !w)), few = duo() && able().length < 2; $('bet').hidden = $('rules').hidden = solo() ? poor() : duo() ? few : purse(0) < 100 || !!hwq[0];
  if (k >= 0) $('booktip').textContent = solo() ? '돈이 다 떨어졌어요. 숙제를 해 주면 벌 수 있어요' : `${k ? nm(k) + ' ' : ''}돈이 다 떨어졌어요. 친구에게 숙제를 받으면 벌 수 있어요`; else if (hw >= 0) $('booktip').textContent = `${isNet() ? '' : nm(hw) + ' '}숙제가 남았어요` + (duo() && !few ? '. 판 중에 제 차례마다 한 문제씩 풀어요' : '');
  if (news) { $('booktip').textContent = news; showNews(); }
  $('fix').hidden = !solo() || !has || w < 10; $('fix').disabled = save.wallet < P.WEAR.fix; $('fix').textContent = `낡았다. 테이프 ${won(P.WEAR.fix)}`;
  $('rule').textContent = save.rule === 'sweep' ? '싹쓸이' : '따먹기'; $('open').textContent = save.open ? '책 펴고' : '책 덮고'; $('ruletip').textContent = tip || (save.rule === 'sweep' ? '다 뒤집은 사람이 전부 가져감' : '내가 뒤집은 건 내 것');
  if (isNet() && hwq[0]) { $('start').textContent = '숙제 마저 하기'; $('start').disabled = false; } else if (k >= 0) { const w8 = isNet() && N.req >= 0; $('start').textContent = w8 ? '숙제 기다리는 중' : HWGO(); $('start').disabled = w8; } else if (few) { $('start').textContent = hw >= 0 ? `${nm(hw)} 숙제 마저 하기` : '판돈을 줄여 봐요'; $('start').disabled = hw < 0; } else if (!solo() && !has) { $('start').textContent = '혼자 할 때 살 수 있어요'; $('start').disabled = true; } else if (isNet()) { const busy = peers().every(g => N.hwing[g]); $('start').disabled = !N.on || !peers().length || busy || !!N.offer || N.req >= 0; $('start').textContent = !N.on ? '방에 들어가면 시작해요' : !peers().length ? '친구를 기다리는 중' : N.req >= 0 ? '숙제 기다리는 중' : busy ? '친구가 숙제하는 중' : N.offer ? '친구 대답 기다리는 중' : `${s} 걸자고 하기`; }
  else { $('start').textContent = has ? `${s} 걸고 한 판` : save.wallet >= b.price ? `${b.name} 사기 ${won(b.price)}` : `${won(b.price - save.wallet)} 모자라요`; $('start').disabled = !has && save.wallet < b.price; }
}
$('title').textContent = NAME;
document.querySelector('.hands').innerHTML = Object.entries(P.HANDS).map(([k, h]) => `<label><input type="radio" name="hand" value="${k}"><span><i style="-webkit-mask-image:url(${shapes[k].toDataURL()});mask-image:url(${shapes[k].toDataURL()})"></i>${h.name}</span></label>`).join('');
document.querySelector('.hands').addEventListener('change', e => { hand = save.hand = e.target.value; store(); showBand(); });
let look = save.book; // 구경 중인 책(아직 안 산 책일 수 있음)
for (const k in OPT) $('f-' + k).innerHTML = OPT[k].map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}"><span>${k === 'rival' ? `<b>${t}</b><small></small>` : t}</span></label>`).join('');
function paint() { for (const b of P.BOOKS) covers[b.id] = cover(b); setBook(mode === 'setup' ? look : G.book); }
function redo(k) { if (k === 'book' || k === 'open') setBook(look); store(); menu(); deal(setupCoins()); resize(); }
$('setup').addEventListener('change', e => { const k = e.target.name, v = e.target.value, was = save.mode; if (k === 'with') save.mode = v === 'solo' ? 'solo' : save.way; else if (k === 'way') save.mode = save.way = v; else if (k === 'many') save.many = +v; else if (k === 'rival') save.rival = +v; else return; if (duo() && was !== 'duo') fresh(); redo(k); });
function flip(d) { const n = P.BOOKS.length; look = P.BOOKS[(P.BOOKS.findIndex(b => b.id === look) + d + n) % n].id; if (save.own.includes(look)) save.book = look; wake(); tone(900, .05, .05, 'triangle', 300); redo('book'); if (!quiet()) wob = { x: d * 6, z: 0, a: .5 }; }
$('prev').onclick = () => flip(-1); $('next').onclick = () => flip(1);
function stake(d) { const S = stakes(), at = S.findIndex(v => isFive(save) ? v[0] === 500 && v[1] === 1 : v[0] === save.coin && v[1] === save.n) + d; if (!S[at]) return; [save.coin, save.n] = S[at]; wake(); tone(d > 0 ? 4200 : 3400, .14, .06); redo('coin'); }
$('less').onclick = () => stake(-1); $('more').onclick = () => stake(1);
$('coins').onclick = () => { if (save.rule !== 'take' || save.coin * save.n !== 500) return; [save.coin, save.n] = isFive(save) ? [500, 1] : [100, 5]; wake(); tone(3800, .1, .05); redo('coin'); }; // 500원 판돈을 100원 다섯 개로 걸지 500원 한 개로 걸지 고른다
$('rule').onclick = () => { save.rule = save.rule === 'sweep' ? 'take' : 'sweep'; redo('rule'); }; $('open').onclick = () => { save.open = 1 - save.open; redo('open'); };
$('start').onclick = () => {
  if (isNet() && hwq[0]) return doHw(0); if (poor()) return openHomework(); if (duo() && able().length < 2) { const w = hwq.findIndex((q, k) => q && k < save.many); if (w >= 0) doHw(w); return; }
  if (save.own.includes(look)) return isNet() ? offer({ book: save.book, open: save.open, rule: save.rule, coin: save.coin, n: save.n, wear: save.wear[save.book] || 0 }) : newMatch();
  const b = P.BOOKS.find(k => k.id === look); if (save.wallet < b.price) return;
  wake(); save.wallet -= b.price; save.own.push(look); save.book = look; store(); shout('새 책!'); tone(1200, .2, .1, 'triangle'); paint(); menu();
};
$('fix').onclick = () => { if (save.wallet < P.WEAR.fix) return; save.wallet -= P.WEAR.fix; save.wear[look] = 0; save.fixed[look] = (save.fixed[look] || 0) + 1; store(); paint(); menu(); };
$('again').onclick = () => isNet() ? offer({ book: G.book, open: G.open, rule: G.rule, coin: G.coin, n: save.n, wear: G.wear[G.book] }) : newMatch(); $('back').onclick = () => { const p = poor(); toSetup(); if (p) openHomework(); };
let quitArm = false;
function openMenu() { if ($('menu').open || mode === 'over' || mode === 'setup') return; if (mode === 'charge') cancel(); paused = true; quitArm = false; $('quit').textContent = '기권하기'; $('o-sound').checked = !save.mute; $('o-shake').checked = !save.calm; $('o-guide').checked = save.guide; $('menu').showModal(); }
$('pause').onclick = openMenu; $('resume').onclick = () => $('menu').close(); $('menu').addEventListener('close', () => { paused = false; showBand(); });
$('quit').onclick = () => { if (!quitArm) { quitArm = true; $('quit').textContent = '정말 기권할까요? 건 돈을 잃어요'; return; } $('menu').close();
  if (isNet()) { token++; swing = null; if (!M.some(w => w && N.here[gl(w)])) return stop('판을 접었다'); net.send({ t: 'quit' }); return finish([-left(0), 0, 0, 0], '기권했다'); } // 남은 사람들은 계속한다
  const w = duo() ? who : 0; drop(w, w ? `${ga(w)} 기권했다` : '기권했다'); };

/* ---------- 숙제 ---------- */
// 혼자: 돈이 떨어지면 상대 숙제를 해 주고 맞힌 만큼 받는다.
// 친구랑: 돈이 떨어진 사람이 원하는 친구에게 숙제를 달라고 하고, 친구가 숙제를 골라 주면 풀어서 낸다. 친구가 확인하면 맞힌 만큼 받는다.
// 한 폰: 판을 할 사람이 둘 이상이면 숙제하는 사람은 판에서 나와 제 차례마다 한 문제씩, 아니면 한 번에. 각자 폰: 다 내기 전까지 숙제 화면만 본다
const HW = { list: [], pay: 0, at: 0, got: 0, kind: '', shown: false, t0: 0, ms: 0, keys: 0, who: 0, from: 0, one: false, lock: false, act: null }, plain = t => t.normalize('NFC').trim().replace(/\s+/g, ' ');
const THANKS = ['고마워! 선생님한테는 비밀이다?', '글씨는 내 글씨처럼 썼지?', '…고맙다.'];
const payOf = (k, lv) => k === 'math' ? P.HOMEWORK.math[lv][1] : P.HOMEWORK.copy;
const takers = () => seatsOf().filter(w => !hwq[w]); // 숙제를 받을 수 있는 사람(이미 받은 사람은 빼고)
function hwAsk() { const b = $('hwask'), can = solo() || (duo() ? takers().length > 0 : N.on && !hwq[0] && N.req < 0 && peers().length > 0); b.hidden = isNet() && !N.on; b.disabled = !can; b.textContent = solo() ? `${foeShort()} 숙제 해 주기` : isNet() && N.req >= 0 ? '숙제 기다리는 중' : '숙제 받기'; } // 고르기 화면에 늘 있는 숙제 버튼
const hwBtn = (k, lv, off) => `<button class="go" data-hw="${k}" data-lv="${lv}"${off ? ' disabled' : ''}>${k === 'copy' ? '국어 문장 따라 쓰기' : `${P.HOMEWORK.math[lv][0]} 수학${solo() ? ' 풀기' : ''}`}<small>${won(payOf(k, lv))}씩</small></button>`;
function hwView(v, quit) { for (const k of ['hwpick', 'hwform', 'hwend']) $(k).hidden = k !== v; const early = v === 'hwform' && HW.stage === 'do'; $('hwquit').hidden = v === 'hwend' || (HW.lock && !early); $('hwquit').textContent = early ? '여기까지 내기' : quit || (HW.got ? '여기까지만 하기' : '그만하기'); } // 친구 숙제는 다 못 풀어도 여기까지 내기가 된다
function hwOpen(title) { $('hwt').textContent = title; if (!$('hw').open) $('hw').showModal(); }
function marks(ok) { $('marks').innerHTML = HW.list.map((_, i) => `<li${ok[i] === 1 ? ' class="ok"' : ok[i] === 0 ? ' class="no"' : ''}>${i + 1}</li>`).join(''); }
function openHomework(w) { // 언제든 받을 수 있다. 혼자면 상대 숙제 고르기, 친구랑이면 누구에게 숙제를 받을지 고르기(한 폰이면 먼저 누가 받을지)
  wake(); Object.assign(HW, { at: 0, got: 0, on: false, one: false, lock: false, act: null, stage: '' }); $('marks').innerHTML = ''; $('hwgift').hidden = true;
  if (solo()) { const M2 = P.HOMEWORK.math; HW.stage = 'solo'; $('hwwhat').textContent = '다섯 문제예요. 맞힌 문제마다 돈을 줘요.'; $('hwlist').innerHTML = hwBtn('copy', 0) + hwBtn('math', save.rival); hwView('hwpick', '나중에 할래'); return hwOpen(`${foeShort()} 숙제`); }
  if (w === undefined) w = !duo() ? 0 : broke() >= 0 ? broke() : takers().length === 1 ? takers()[0] : -1;
  if (w < 0) { HW.stage = 'who'; $('hwwhat').textContent = '누가 숙제를 받을까요? 숙제하는 동안은 판에서 나와요'; $('hwlist').innerHTML = takers().map(k => `<button class="go" data-me="${k}">${nm(k)}<small>${won(purse(k))}</small></button>`).join(''); hwView('hwpick', '나중에 할래'); return hwOpen('숙제 받기'); }
  HW.who = w; const gs = seatsOf().filter(k => k !== w && purse(k) >= 5 * P.HOMEWORK.copy && !hwq[k] && (!isNet() || !N.hwing[gl(k)])); HW.stage = 'ask';
  $('hwwhat').textContent = !gs.length ? '숙제를 줄 만큼 돈이 있는 친구가 없어요' : `${duo() ? nm(w) + ': ' : ''}누구에게 숙제를 받을까요? 맞힌 만큼 그 친구 돈에서 받아요`;
  $('hwlist').innerHTML = gs.map(k => `<button class="go" data-to="${k}">${nm(k)}<small>${won(purse(k))}</small></button>`).join(''); hwView('hwpick', '나중에 할래'); hwOpen('숙제 받기');
}
const hwName = (kind, lv) => kind === 'copy' ? '국어 문장 따라 쓰기' : `${P.HOMEWORK.math[lv][0]} 수학`;
function kindPick(k) { // 숙제를 받는 사람이 k에게 받을 숙제를 고른다. k 돈으로 다 맞힌 때 줄 수 있는 것만
  const money = purse(k), M2 = P.HOMEWORK.math; Object.assign(HW, { stage: 'kind', from: k }); $('hwgift').hidden = true;
  $('hwwhat').textContent = `${nm(k)}에게 어떤 숙제를 받을까요? 맞힌 만큼 ${nm(k)} 돈에서 받아요`;
  $('hwlist').innerHTML = hwBtn('copy', 0, money < 5 * P.HOMEWORK.copy) + `<div>${M2.map((m, i) => hwBtn('math', i, money < 5 * m[1])).join('')}</div>`; hwView('hwpick', '나중에 할래');
}
function givePick(k, w, kind, lv) { // 숙제를 줄 k가 w의 요청을 수락하거나 거절한다. 한 폰이면 같은 폰에서, 각자 폰이면 내(k = 0) 폰에서
  const money = purse(k), most = 5 * payOf(kind, lv); Object.assign(HW, { stage: 'give', from: k, who: w, kind, lv, at: 0, got: 0, lock: false, one: false }); $('marks').innerHTML = '';
  $('hwwhat').textContent = `${ga(w)} ${hwName(kind, lv)} 숙제를 달래요. 맞힌 만큼 ${k ? nm(k) + ' ' : '내 '}돈에서 줘요(다 맞히면 ${won(most)})`;
  $('hwlist').innerHTML = `<button class="go" data-ok="1"${money < most ? ' disabled' : ''}>${duo() && k ? nm(k) + ' ' : ''}수락하기</button>`;
  $('hwgift').hidden = money < 600; $('hwgift').textContent = `봐주기. ${k ? nm(k) + ' ' : '내 '}돈 500원 주기`; hwView('hwpick', '안 줄래'); hwOpen(`${nm(w)} 숙제 요청`);
}
const mkHw = (kind, lv, from) => ({ from, kind, lv, pay: payOf(kind, lv), list: P.homework(kind, Math.random, lv), at: 0, got: 0, ok: [], ms: 0, keys: 0, sent: false }); // from: 숙제를 준 사람(각자 폰이면 방 자리 번호)
const tell = o => { if (isNet() && N.on) net.send(o); };
$('hwlist').onclick = e => {
  const me = e.target.closest('[data-me]'); if (me && HW.stage === 'who') return openHomework(+me.dataset.me);
  const t = e.target.closest('[data-to]'), b = e.target.closest('[data-hw]');
  if (t && HW.stage === 'ask') return kindPick(+t.dataset.to);
  const ok = e.target.closest('[data-ok]');
  if (!(b && !b.disabled) && !(ok && !ok.disabled)) return; const kind = b ? b.dataset.hw : HW.kind, lv = b ? +b.dataset.lv : HW.lv;
  if (HW.stage === 'solo') return startHomework(kind, lv);
  if (HW.stage === 'kind') { const k = HW.from; if (duo()) return givePick(k, HW.who, kind, lv); net.send({ t: 'hwreq', to: gl(k), kind, lv }); N.req = gl(k); $('hw').close(); return say(`${nm(k)}에게 ${hwName(kind, lv)} 숙제를 달라고 했어요`); }
  if (HW.stage !== 'give' || !ok) return; const w = HW.who;
  if (isNet()) { const g = gl(w); N.giving[g] = { kind, lv }; N.hwing[g] = 1; net.send({ t: 'hw', to: g, kind, lv }); $('hw').close(); return say(`${nm(w)}에게 숙제를 줬어요. 숙제가 끝나면 같이 판을 할 수 있어요`); }
  hwq[w] = mkHw(kind, lv, HW.from); $('hw').close(); if (able().length < 2) setTimeout(() => doHw(w)); // 판을 할 사람이 없으면 바로 숙제
};
$('hwgift').onclick = () => { const k = HW.from, w = HW.who; if (HW.stage !== 'give') return; purse(k, -500); store(); if (isNet()) { net.send({ t: 'gift', to: gl(w) }); tell({ t: 'money', money: save.wallet }); say(`${nm(w)}에게 500원을 줬어요`); } else purse(w, 500); store(); $('hw').close(); }; // 봐주기: 숙제 없이 500원
function startHomework(kind, lv) { Object.assign(HW, { kind, on: true, pay: payOf(kind, lv), list: P.homework(kind, Math.random, lv), at: 0, got: 0, ms: 0, keys: 0, who: 0 }); marks([]); $('hw').classList.toggle('math', kind === 'math'); hwView('hwform'); question(); }
function doHw(w, one) { // w가 받아 둔 숙제를 이어서 한다. one: 한 폰 판 중 제 차례(한 문제)
  const q = hwq[w]; if (!q) return; wake(); Object.assign(HW, { stage: 'do', who: w, from: q.from, kind: q.kind, pay: q.pay, list: q.list, at: q.at, got: q.got, ms: q.ms, keys: q.keys, one: !!one, lock: isNet() || !!one, on: true, act: null });
  marks(q.ok); $('hw').classList.toggle('math', q.kind === 'math'); hwOpen(isNet() ? `${nm(lw(q.from))} 숙제` : `${nm(w)} 숙제`); if (q.at >= q.list.length) return handIn(); hwView('hwform'); question();
}
function hwTurn(w) { mode = 'wait'; hud(); $('hint').textContent = `${nm(w)} 숙제 차례. 한 문제 풀어요`; later(500, () => doHw(w, true)); } // 한 폰: 판에서 나온 사람은 제 차례에 숙제 한 문제
function handIn() { // 다 풀었다: 숙제를 낸다
  const q = hwq[HW.who], n = q.ok.filter(v => v === 1).length, amt = n * q.pay; hwView('hwend'); $('hwtake').disabled = false; $('hwsum').textContent = `${n}문제 맞았어요. ${won(amt)}`;
  if (duo()) { const k = q.from; $('hwsay').textContent = `${ga(k)} 확인해요`; $('hwtake').textContent = amt ? `확인하고 ${won(amt)} 주기` : '확인'; HW.act = () => { const a = Math.min(amt, purse(k)); purse(k, -a); purse(HW.who, a); store(); hwq[HW.who] = null; HW.lock = false; $('hw').close(); }; return $('hwtake').focus(); }
  const show = () => { $('hwsay').textContent = `${ga(lw(q.from))} 확인하면 돈을 받아요`; $('hwtake').textContent = '확인 기다리는 중'; $('hwtake').disabled = true; HW.lock = false; $('hwquit').hidden = false; $('hwquit').textContent = '닫기'; };
  if (q.sent) return show();
  $('hwsay').textContent = q.early ? '여기까지 풀었어요. 숙제를 내요' : '다 풀었어요. 숙제를 내요'; $('hwtake').textContent = '숙제 내기'; HW.act = () => { net.send({ t: 'hwdone', to: q.from, ok: q.ok }); q.sent = true; show(); }; $('hwtake').focus();
}
function paid(amt) { // 각자 폰: 친구가 확인하고 돈을 줬다
  purse(0, amt); store(); hwq[0] = null; N.tip = ''; tell({ t: 'hwend', money: save.wallet }); HW.lock = false;
  if ($('hw').open && HW.stage === 'do') { hwView('hwend'); $('hwsay').textContent = '친구가 확인했어요'; $('hwsum').textContent = `${won(amt)} 받았어요`; $('hwtake').disabled = false; $('hwtake').textContent = '돈 받기'; HW.act = () => $('hw').close(); } else say(`숙제 돈 ${won(amt)} 받았어요`);
  if (mode === 'setup') menu();
}
function check(m) { // 각자 폰: 친구가 낸 숙제를 확인하고 돈을 준다
  const g = m.from, give = N.giving[g], w = lw(g); if (!give) return; const pay = payOf(give.kind, give.lv), n = m.ok.filter(v => v === 1).length, amt = Math.min(n * pay, purse(0));
  Object.assign(HW, { stage: 'check', list: m.ok, lock: true, one: false, got: 0, act: () => { purse(0, -amt); store(); delete N.giving[g]; net.send({ t: 'hwpay', to: g, amt }); tell({ t: 'money', money: save.wallet }); HW.lock = false; $('hw').close(); } });
  marks(m.ok); hwView('hwend'); $('hwsay').textContent = `${ga(w)} 숙제를 냈어요`; $('hwsum').textContent = `${n}문제 맞았어요. ${won(amt)}`; $('hwtake').disabled = false; $('hwtake').textContent = amt ? `확인하고 ${won(amt)} 주기` : '확인'; hwOpen(`${nm(w)} 숙제 확인`); $('hwtake').focus();
}
function inbox() { // 판이나 다른 창이 끝나면 미루어 둔 숙제 요청·확인을 하나씩 연다
  if (!isNet() || playing() || $('hw').open || $('ask').open) return; const m = N.inbox.shift(); if (!m) return;
  if (!N.here[m.from]) return inbox(); if (m.t === 'hwreq') { if (purse(0) < 5 * P.HOMEWORK.copy || hwq[0]) { net.send({ t: 'hwno', to: m.from }); return inbox(); } return givePick(0, lw(m.from), m.kind, m.lv); } check(m);
}
function question() {
  tell({ t: 'hwat', n: HW.at + 1, money: save.wallet }); HW.shown = false; HW.t0 = 0; const { q, by } = HW.list[HW.at], old = $('hwa'), a = old.cloneNode(); a.readOnly = false; a.value = ''; old.replaceWith(a); // 새 칸으로 갈아 끼워야 한글 마지막 글자가 다음 문제에 따라오지 않는다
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
  const ok = v === a || (HW.kind === 'math' && /^\d+$/.test(v) && +v === +a), q = HW.stage === 'do' && hwq[HW.who]; if (q) q.ok[HW.at] = ok ? 1 : 0;
  if (ok) { li.className = 'ok'; HW.got += HW.pay; if (HW.stage === 'solo') { purse(0, HW.pay); store(); menu(); resize(); } tone(4200, .14, .07); next(); }
  else { li.className = 'no'; HW.shown = true; $('hwa').readOnly = true; $('hwtip').textContent = `틀렸어요. 답은 ${a}`; $('hwgo').textContent = HW.at + 1 < HW.list.length ? '다음 문제' : '숙제 내기'; tone(220, .14, .1, 'triangle', 160); $('hwgo').focus(); }
};
function next() {
  const q = HW.stage === 'do' && hwq[HW.who]; HW.at++; if (q) Object.assign(q, { at: HW.at, got: HW.got, ms: HW.ms, keys: HW.keys });
  if (HW.at < HW.list.length) { if (HW.one) { HW.lock = false; return $('hw').close(); } hwView('hwform'); return question(); } // 한 폰 판 중이면 한 문제만
  if (q) return handIn();
  hwView('hwend'); HW.act = () => HW.got ? $('hw').close() : openHomework(); $('hwtake').disabled = false; $('hwsay').textContent = HW.got ? THANKS[save.rival] : '다 틀렸잖아! 다시 해 줘.'; $('hwsum').textContent = `${won(HW.got)} 벌었어요` + (HW.keys ? `. 1분에 ${Math.round(HW.keys / Math.max(1, HW.ms) * 60000)}타` : ''); $('hwtake').textContent = HW.got ? '돈 받기' : '다시 풀기'; $('hwtake').focus();
  if (HW.got) [523, 659, 784].forEach((f, i) => tone(f, .25, .1, 'triangle', f, i * .1));
}
$('hwtake').onclick = () => { if (HW.act) HW.act(); }; $('hwask').onclick = () => { if (mode === 'setup' && !$('hwask').disabled) openHomework(); }; $('hwquit').onclick = () => { if (HW.stage === 'do' && !$('hwform').hidden) { const q = hwq[HW.who]; for (let i = HW.at; i < HW.list.length; i++) if (q.ok[i] === undefined) q.ok[i] = 0; q.early = true; q.at = HW.at = HW.list.length; return handIn(); } if (HW.stage === 'give' && isNet()) net.send({ t: 'hwno', to: gl(HW.who) }); HW.lock = false; $('hw').close(); };
$('hw').addEventListener('cancel', e => { if (HW.lock) return e.preventDefault(); if (HW.stage === 'give' && isNet()) net.send({ t: 'hwno', to: gl(HW.who) }); }); // 숙제 중에는 Esc로 못 닫는다
$('hw').addEventListener('close', () => { const one = HW.one && HW.stage === 'do'; HW.on = HW.one = false; HW.act = null; HW.stage = ''; if (one && playing()) return later(400, pass); setTimeout(inbox); if (mode === 'over') return againText(); if (mode !== 'setup') return; menu(); resize(); $('start').focus(); });

/* ---------- 방 코드 대결 ---------- */
const WAIT = '친구 연결이 끊겼어요. 1분만 기다려 봐요', GONE = { none: '그런 방이 없어요. 번호를 다시 봐요', full: '이미 네 명이 있는 방이에요', gone: '친구가 방에서 나갔어요', net: '연결하지 못했어요. 잠시 뒤 다시 해 봐요' };
const playing = () => mode !== 'setup' && mode !== 'over';
const peers = () => [0, 1, 2, 3].filter(g => g !== N.seat && N.here[g] && N.known[g]); // 방에 와 있는 친구(방 자리 번호)
const say = t => { N.tip = t; if (mode === 'over') { if (t) $('om').textContent = t; againText(); } if (mode === 'setup') { menu(); resize(); } };
function roomView() {
  $('door').hidden = !SERVER || N.on || N.busy; $('inroom').hidden = !N.on; $('roomno').textContent = N.code; const ps = peers();
  $('roomtip').textContent = !SERVER ? '방 서버를 준비하고 있어요. 지금은 한 폰으로 같이 할 수 있어요' : N.busy ? '들어가는 중' : N.tip || (N.on ? `나는 ${N.seat + 1}번. ` + (ps.length ? ps.map(g => `${g + 1}번 ${N.hwing[g] ? '숙제 중' : won(N.money[g])}`).join(', ') : '친구에게 번호나 링크를 보내요. 네 명까지 들어와요') : '한 명이 방을 만들고, 친구가 번호로 들어와요');
}
const hello = () => net.send({ t: 'hi', money: save.wallet, mid: N.mid, hw: hwq[0] ? 1 : 0 });
const inMatch = g => playing() && M.includes(lw(g)) && !out.has(lw(g));
function lost(g) { // g: 연결이 끊긴 친구 자리. 없으면 내 연결이 끊겼다
  if (N.ask && (g === undefined || N.ask.from === g)) closeAsk(); if (N.offer) { if (g === undefined) { clearTimeout(N.offerT); N.offer = null; } else answer(g, false); }
  if (playing() && (g === undefined || inMatch(g))) { $('hint').textContent = WAIT; const k = g ?? 4; clearTimeout(N.wait[k]); N.wait[k] = setTimeout(() => stop(g === undefined ? '연결이 돌아오지 않았다' : `${ga(lw(g))} 돌아오지 않았다`), 60000); } else say(N.tip);
}
function stop(why) { if (!playing()) return; token++; swing = null; N.mid = 0; N.wait.forEach(t => clearTimeout(t)); if ($('menu').open) $('menu').close(); finish([0, 0, 0, 0], why); } // 건 돈은 모두 돌려준다
function closeAsk() { N.ask = null; if ($('ask').open) $('ask').close(); }
function offer(c) { const ps = peers().filter(g => !N.hwing[g]); if (!ps.length || N.offer) return; N.offer = { cfg: { ...c, wear: c.wear || 0 }, yes: [], wait: ps }; N.tip = ''; net.send({ t: 'offer', cfg: N.offer.cfg }); clearTimeout(N.offerT); N.offerT = setTimeout(go, 20000); mode === 'over' ? againText() : menu(); } // 20초 안에 대답이 없으면 안 하는 걸로
function answer(g, yes) { const o = N.offer; if (!o || !o.wait.includes(g)) return; o.wait = o.wait.filter(k => k !== g); if (yes) o.yes.push(g); if (!o.wait.length) go(); }
function go() { // 콜한 사람과 시작한다. 셋 이상이면 한 사람에 동전 두 개까지
  const o = N.offer; clearTimeout(N.offerT); N.offer = null; if (!o || playing()) return; const ppl = [N.seat, ...o.yes].sort((a, b) => a - b);
  if (ppl.length < 2) return say('친구가 이번엔 안 하겠대요. 판돈을 바꿔 봐요');
  const cfg = { ...o.cfg, n: ppl.length > 2 && !isFive(o.cfg) ? Math.min(o.cfg.n, 2) : o.cfg.n }, s = { seed: rand() * 2 ** 31 | 0, first: ppl[rand() * ppl.length | 0], mid: 1 + (rand() * 2 ** 31 | 0), ppl, cfg };
  net.send({ t: 'start', ...s }); playNet(cfg, s);
}
function playNet(c, s) { N.mid = s.mid; N.last = N.queue = N.play = N.offer = null; N.tip = ''; newMatch({ cfg: { ...c, wear: { [c.book]: c.wear } }, seed: s.seed, first: s.first, ppl: s.ppl }); }
function playShot(m) { // 친구가 친 것을 똑같이 보여 준다
  N.queue = null; N.play = m; hand = m.hand; aim.x = m.x; aim.z = m.z; setBend(m.bend); later(350, () => { power = m.power; strike(); });
}
function gone(g) { // g 자리 친구가 방에서 나갔다
  if (inMatch(g)) stop(`${ga(lw(g))} 방에서 나갔다`);
  if (hwq[0] && hwq[0].from === g) { hwq[0] = null; HW.lock = false; if ($('hw').open && HW.stage === 'do') $('hw').close(); say('숙제를 준 친구가 방에서 나갔어요'); }
  if (N.req === g) N.req = -1; delete N.giving[g]; N.inbox = N.inbox.filter(m => m.from !== g); if ($('hw').open && ['give', 'check'].includes(HW.stage) && gl(HW.who) === g) { HW.lock = false; $('hw').close(); }
}
// 받은 값은 모두 검사하고, 글자는 화면에 그대로 넣지 않는다
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, okMoney = v => Number.isInteger(v) && num(v, 0, 1e9), seat = v => Number.isInteger(v) && num(v, 0, 3);
const okCfg = c => c && P.BOOKS.some(b => b.id === c.book) && [0, 1].includes(c.open) && ['sweep', 'take'].includes(c.rule) && [100, 500].includes(c.coin) && ([1, 2, 3].includes(c.n) || isFive(c)) && num(c.wear, 0, 1);
const okAim = m => num(m.x, -30, 30) && num(m.z, -30, 30) && num(m.bend, -1, 1) && Object.keys(P.HANDS).includes(m.hand);
const okShot = m => okAim(m) && num(m.power, 0, 1) && Number.isInteger(m.k) && Number.isInteger(m.seed) && Array.isArray(m.res) && m.res.every(r => Array.isArray(r) && r.length === 8 && r.every(v => num(v, -500, 500)));
const okPpl = m => Array.isArray(m.ppl) && m.ppl.length >= 2 && m.ppl.length <= 4 && m.ppl.every(seat) && new Set(m.ppl).size === m.ppl.length && m.ppl.includes(m.from) && m.ppl.includes(m.first) && (m.ppl.length < 3 || m.cfg.n <= 2 || isFive(m.cfg));
const okHw = m => ['copy', 'math'].includes(m.kind) && Number.isInteger(m.lv) && !!P.HOMEWORK.math[m.lv], okOk = a => Array.isArray(a) && a.length === P.HOMEWORK.n && a.every(v => v === 0 || v === 1);
function onNet(m) {
  const g = m.from, me = seat(g) && g !== N.seat; // me: 방의 다른 자리에서 온 쪽지
  if (m.t === 'in' && seat(m.seat) && Array.isArray(m.on)) { Object.assign(N, { on: true, busy: false, seat: m.seat, code: m.code, tip: '', known: [0, 0, 0, 0] }); N.here = [0, 1, 2, 3].map(k => m.on[k] ? 1 : 0); if (!playing()) N.money = [0, 0, 0, 0]; hello(); if (playing()) back(); else say(''); }
  else if (m.t === 'peer' && seat(m.seat) && m.seat !== N.seat) { const k = m.seat; N.here[k] = m.on ? 1 : 0; if (m.on) { hello(); if (inMatch(k)) back(k); else say(N.tip); } else { N.known[k] = N.hwing[k] = 0; if (m.left) gone(k); lost(k); } }
  else if (m.t === 'down') { N.here = N.here.map((v, k) => k === N.seat ? 1 : 0); lost(); }
  else if (m.t === 'end') { Object.assign(N, { on: false, busy: false, offer: null, req: -1, giving: {}, inbox: [] }); N.here = [0, 0, 0, 0]; N.wait.forEach(t => clearTimeout(t)); clearTimeout(N.offerT); closeAsk(); if (hwq[0]) { hwq[0] = null; HW.lock = false; if ($('hw').open) $('hw').close(); } stop('방에서 나왔다'); say(GONE[m.why] || (m.why ? GONE.net : '')); }
  else if (!me) return;
  else if (m.t === 'hi' && okMoney(m.money)) { N.known[g] = 1; N.hwing[g] = m.hw ? 1 : 0; if (inMatch(g)) { if (m.mid !== N.mid) stop(`${ga(lw(g))} 판을 떠났다`); else if (N.last) net.send(N.last); } if (!inMatch(g)) N.money[g] = m.money; if (!playing()) say(N.tip); }
  else if (['money', 'hwat', 'hwend'].includes(m.t) && okMoney(m.money)) { if (!inMatch(g)) N.money[g] = m.money; if (m.t !== 'money') N.hwing[g] = m.t === 'hwat' ? 1 : 0; if (!playing()) say(N.tip); }
  else if (m.t === 'hwreq' && okHw(m)) { if (purse(0) < 5 * payOf(m.kind, m.lv) || hwq[0]) return net.send({ t: 'hwno', to: g }); N.inbox = N.inbox.filter(k => k.from !== g || k.t !== 'hwreq'); N.inbox.push({ t: 'hwreq', from: g, kind: m.kind, lv: m.lv }); inbox(); }
  else if (m.t === 'hw' && g === N.req && okHw(m)) { N.req = -1; hwq[0] = mkHw(m.kind, m.lv, g); if (mode === 'over') toSetup(); if ($('hw').open) $('hw').close(); closeAsk(); if (mode === 'setup') menu(); doHw(0); }
  else if (m.t === 'hwno' && g === N.req) { N.req = -1; say(`${ga(lw(g))} 이번엔 숙제를 안 준대요. 다른 친구에게 받아 봐요`); }
  else if (m.t === 'gift' && g === N.req) { N.req = -1; purse(0, 500); store(); tell({ t: 'money', money: save.wallet }); say('친구가 봐줬어요. 500원을 받았어요'); }
  else if (m.t === 'hwdone' && N.giving[g] && okOk(m.ok)) { N.inbox.push({ t: 'hwdone', from: g, ok: m.ok }); inbox(); }
  else if (m.t === 'hwpay' && hwq[0] && hwq[0].from === g && hwq[0].sent && Number.isInteger(m.amt) && num(m.amt, 0, hwq[0].pay * P.HOMEWORK.n)) paid(m.amt);
  else if (m.t === 'offer' && (playing() || hwq[0] || N.req >= 0 || $('hw').open)) net.send({ t: 'no', to: g });
  else if (m.t === 'offer') {
    if (N.offer) { if (N.seat < g) return; clearTimeout(N.offerT); N.offer = null; } const c = m.cfg; if (!okCfg(c) || c.coin * c.n > save.wallet) return net.send({ t: 'no', to: g }); // 두 사람이 함께 걸면 앞자리 것만
    N.ask = { from: g, cfg: c, called: false }; const s = won(c.coin * c.n), name = P.BOOKS.find(b => b.id === c.book).name; $('askt').textContent = `${nm(lw(g))}: ${s} 걸래?`; $('askp').textContent = `${name} 책 ${c.open ? '펼쳐서' : '덮어서'}, ${c.rule === 'take' ? '따먹기' : '싹쓸이'}${isFive(c) ? ', 100원 5개' : ''}. 내 돈은 ${won(save.wallet)}`; $('call').textContent = `콜! ${s}`; $('call').disabled = false; if (!$('ask').open) $('ask').showModal(); tone(880, .15, .1, 'triangle');
  }
  else if ((m.t === 'no' || m.t === 'call') && N.offer && !playing()) answer(g, m.t === 'call');
  else if (m.t === 'start' && N.ask && N.ask.from === g && okCfg(m.cfg) && Number.isInteger(m.seed) && Number.isInteger(m.mid) && okPpl(m)) { const a = N.ask; closeAsk(); const fair = m.cfg.book === a.cfg.book && m.cfg.coin === a.cfg.coin && m.cfg.n <= a.cfg.n; if (a.called && fair && m.ppl.includes(N.seat) && !playing()) playNet(m.cfg, m); else say(N.tip); }
  else if (m.t === 'aim' && mode === 'ai' && g === gl(who) && !N.queue && !(N.play && N.play.k === turns) && okAim(m)) { aim.x = P.clamp(m.x, book.w / 2 - 1); aim.z = P.clamp(m.z, book.d / 2 - 1); hand = m.hand; setBend(m.bend); }
  else if (m.t === 'shot' && inMatch(g) && okShot(m)) { if (mode === 'ai' && g === gl(who) && m.k === turns && !(N.play && N.play.k === turns) && m.res.length === coins.length) playShot(m); else if (m.k === turns + 1) N.queue = m; }
  else if (m.t === 'quit' && inMatch(g)) drop(lw(g), `${ga(lw(g))} 기권했다`);
}
function back(g) { clearTimeout(N.wait[g ?? 4]); if ($('hint').textContent === WAIT) $('hint').textContent = ''; }
let aimSent = '', aimAt = 0; function sendAim(now) { // 내 손이 친구 화면에서도 움직이게, 1초에 네 번까지
  if (!isNet() || who !== 0 || (mode !== 'aim' && mode !== 'charge') || now - aimAt < 250) return; const k = [aim.x.toFixed(1), aim.z.toFixed(1), bend, hand].join(); if (k === aimSent) return; aimSent = k; aimAt = now; net.send({ t: 'aim', x: aim.x, z: aim.z, bend, hand });
}
$('mk').onclick = () => { wake(); N.busy = true; N.tip = ''; roomView(); net.make(); };
$('enter').onsubmit = e => { e.preventDefault(); const c = $('code').value.trim(); wake(); if (!/^\d{5}$/.test(c)) { say('방 번호는 숫자 5자리예요'); return; } N.busy = true; N.tip = ''; roomView(); net.join(c); };
$('leave').onclick = () => net.leave();
$('share').onclick = async () => { const url = `${location.origin}${location.pathname}?room=${N.code}`; try { if (navigator.share) await navigator.share({ title: NAME, text: `판치기 한 판 붙자! 방 번호 ${N.code}`, url }); else { await navigator.clipboard.writeText(url); say('링크를 복사했어요. 친구에게 붙여 보내요'); } } catch (e) { if (e.name !== 'AbortError') say(`이 주소를 보내요: ${url}`); } };
$('call').onclick = () => { if (!N.ask) return; wake(); N.ask.called = true; $('call').disabled = true; $('call').textContent = '시작하는 중'; net.send({ t: 'call', to: N.ask.from }); };
$('nope').onclick = () => { if (N.ask) net.send({ t: 'no', to: N.ask.from }); closeAsk(); }; $('ask').addEventListener('cancel', () => { if (N.ask) net.send({ t: 'no', to: N.ask.from }); N.ask = null; }); $('ask').addEventListener('close', () => setTimeout(inbox));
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
  const pick = set && solo(), many = seats.filter(m => m.visible).length, e = EDGE(), top = SW - 2.3, half = pick || many > 2 ? 13.4 : many > 1 ? 9.6 : book.w / 2 + 1.2, pts = [[-book.w / 2 - .6, 0, book.d / 2 + 1], [book.w / 2 + .6, 0, book.d / 2 + 1], [-half, LOOK.z * top, e - LOOK.y * top], [half, LOOK.z * top, e - LOOK.y * top]];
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
  seats.forEach((m, i) => { if (!m.visible) return; const u = m.userData, turn = mode !== 'setup' && mode !== 'over' && who === u.w, k = 1 - Math.exp(-dt * 9), want = (mode === 'setup' ? (u.on ? .5 : -1) : u.mood < 0 ? -1.9 : turn ? .7 : 0) + (quiet() ? 0 : u.mood > 0 ? Math.abs(Math.sin(now * .008)) * 1.1 : Math.sin(now * .0016 + i * 2) * .08);
    u.up += (want - u.up) * k; m.position.x += (u.x - m.position.x) * k; m.position.y = u.up * LOOK.z; m.position.z = EDGE() - .2 - u.up * LOOK.y; const c = u.on || mode !== 'setup' ? 1 : .6; m.material.color.r += (c - m.material.color.r) * k; m.material.color.g = m.material.color.b = m.material.color.r; });
  // 손
  const g = mode === 'charge' ? gauge() : 0; $('fill').style.transform = `scaleX(${mode === 'charge' ? g : mode === 'swing' && human(who) ? power : 0})`;
  hands.forEach((h, k) => {
    const s = k && !duo() ? -1 : 1, act = hx(who) === k && mode !== 'setup' && mode !== 'over'; let x = aim.x + s * 5, y = topY + 6, z = Math.max(aim.z * s + 13, 13) * s, rx = -.35, sp = 10;
    if (!act) { x = s * 9; y = 9; z = s * 34; sp = 5; }
    else if (mode === 'charge') { y += 2 + g * 5; rx = .1 + g * .5; }
    else if (mode === 'swing') { const t = swing.t; if (t < .12) { x = aim.x; z = aim.z + s * 2; y = topY + 13; rx = .5; sp = 22; } else { x = aim.x; z = aim.z; y = topY + .05; rx = 0; sp = 48; } }
    else if (mode === 'sim') { x = aim.x; z = aim.z; y = topY + .05; rx = 0; sp = 40; }
    else if (mode === 'wait') { y += 4; z += s * 12; sp = 6; }
    h.visible = mode !== 'setup' && (act || Math.abs(h.position.z) < 30);
    const e = 1 - Math.exp(-dt * sp); h.position.x += (x - h.position.x) * e; h.position.y += (y - h.position.y) * e; h.position.z += (z - h.position.z) * e; h.rotation.order = 'YXZ'; h.rotation.x += (rx - h.rotation.x) * e;
    const down = act && ['aim', 'charge', 'swing', 'sim', 'ai'].includes(mode) ? hand : 'palm', q = 1 - Math.exp(-dt * 16); h.rotation.z += ((down === 'blade' ? -1.35 : 0) - h.rotation.z) * q; const u = h.userData, want = down === 'cup' ? 1 : mode === 'swing' && swing.t < .12 ? -.22 : mode === 'swing' || mode === 'sim' ? 0 : down === 'blade' ? .05 : .3; if (h.visible && Math.abs(want - u.c) > .004) { u.c += (want - u.c) * Math.min(1, q * (mode === 'swing' ? 3 : 1)); curl(u.g.attributes.position.array, u.g.attributes.normal.array, u.c); u.g.attributes.position.needsUpdate = u.g.attributes.normal.needsUpdate = true; } if (down === 'cup' && rx === 0) h.position.y += (topY + .9 - h.position.y) * e;
  });
  if (mode === 'swing') { swing.t += dt; if (swing.t > .2) { const h = hands[hx(who)]; h.position.set(aim.x, topY + .05, aim.z); h.rotation.x = 0; swing = null; impact(); } }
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
/* ---------- 하루 용돈: 그날 처음 열 때 내 돈에 500원. 켜 둔 채 날이 넘어가면 다음에 열 때 주고, 못 받은 날 몫은 없다. 반장 같은 상대 돈도 하루가 지나면 처음 돈으로 ---------- */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
let news = '', newsT = 0, ding = false;
const jingle = () => { tone(4200, .12, .06); tone(5600, .22, .05, 'sine', 5600, .1); };
function allowance() {
  if (save.allow === today() || playing()) return; save.allow = today(); save.wallet += 500; save.rw = P.RIVALS.map(r => r.purse); store(); tell({ t: 'money', money: save.wallet });
  news = '엄마가 용돈 500원 줬어요'; ding = true; if (mode === 'setup') menu();
}
function showNews() { // 고르기 화면에서 몇 초 보여 준다. 소리는 폰이 막으면 처음 누를 때 낸다
  if (!news || newsT) return; $('booktip').textContent = news; if (ac && ac.state === 'running') { ding = false; jingle(); }
  newsT = setTimeout(() => { news = ''; newsT = 0; if (mode === 'setup') menu(); }, 6000);
}
document.addEventListener('pointerdown', () => { if (ding && newsT) { ding = false; wake(); jingle(); } }, true);
paint(); toSetup(); allowance(); requestAnimationFrame(frame); // 용돈은 그날 처음 열 때만
Promise.all([...(document.fonts ? [document.fonts.load('700 40px "Gothic A1"', '파'), document.fonts.load('800 40px "Nanum Myeongjo"', '파'), document.fonts.load('40px "Nanum Pen Script"', '파'), ...kids.map(k => k.decode())].map(p => p.catch(() => {})) : [])]).then(() => { paint(); scrawl.material.map = tex(doodle()); scrawl.material.needsUpdate = true; deal(mode === 'setup' ? setupCoins() : coins); if (mode !== 'setup') chips(); resize(); }).catch(() => {});
window.panchini = { state: () => ({ mode, who, look, own: save.own, wear: save.wear, wins: save.wins, took: [...took], turns, wallet: save.wallet, money: M.map(w => purse(w)), M: [...M], net: { on: N.on, seat: N.seat, here: [...N.here], code: N.code }, back: coins.filter(P.isBack).length, coins: coins.map(c => [c.p[0], c.p[2], P.isBack(c)]) }), screen: (x, z) => { const v = new T3.Vector3(x, topY, z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; } }; // 자동 시험용(읽기만)
}
