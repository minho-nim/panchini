// 파노미노 화면·조작·소리·차례. 물리와 숫자는 sim.js
{
const NAME = '파노미노'; // 게임 이름은 여기와 index.html의 title
const P = window.Pan, $ = id => document.getElementById(id), rand = P.rng(Date.now());
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const won = n => n.toLocaleString('ko-KR') + '원';

/* ---------- 저장 ---------- */
const KEY = 'panohmino-v1';
const save = { wallet: 2000, book: 'kor', rival: 0, rule: 'sweep', open: 0, hand: 'palm', own: ['kor'], wear: {}, fixed: {}, wins: {}, coin: 100, n: 2, mute: false, calm: false, guide: true, played: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* 저장 없이도 된다 */ }
const FRIEND = P.RIVALS.length; // 상대 번호 3 = 한 기기에서 친구와
if (!Array.isArray(save.own) || !save.own.includes('kor')) save.own = ['kor'];
for (const k of ['wear', 'fixed', 'wins']) if (!save[k] || typeof save[k] !== 'object') save[k] = {};
if (!save.own.includes(save.book) || !P.BOOKS.some(b => b.id === save.book)) save.book = 'kor';
if (!P.HANDS[save.hand]) save.hand = 'palm';
const rivalName = () => save.rival === FRIEND ? '친구' : P.RIVALS[save.rival].name;
const human = w => w === 0 || save.rival === FRIEND;
if (!P.COINS[save.coin]) save.coin = 100;
if (!P.RIVALS[save.rival] && save.rival !== 3) save.rival = 0;
if (!Number.isFinite(save.wallet)) save.wallet = 2000;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } };

/* ---------- 그림(캔버스로 직접 그림) ---------- */
function cv(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
const F = '"Do Hyeon","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
const COVER = {
  kor(g, w, h) { // 산과 해, 기러기
    g.fillStyle = '#f4b83f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e4572e'; g.beginPath(); g.arc(w * .68, h * .5, w * .17, 0, 7); g.fill();
    [['#2f7f86', .6, .13], ['#1f5d6b', .7, .1], ['#143f52', .82, .07]].forEach(([c, y, a], k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * y - Math.abs(Math.sin(x / w * (4 + k * 2) + k * 1.3)) * h * a); g.lineTo(w, h); g.fill(); });
    g.strokeStyle = '#143f52'; g.lineWidth = 5; for (const [x, y] of [[.2, .4], [.3, .36], [.4, .41]]) { g.beginPath(); g.arc(w * x - 13, h * y, 13, 3.6, 5.9); g.arc(w * x + 11, h * y, 13, 3.5, 5.8); g.stroke(); }
  },
  math(g, w, h) { // 도형
    g.fillStyle = '#2456a6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#4b7ac4'; g.lineWidth = 2; for (let i = 0; i < w; i += 32) { g.beginPath(); g.moveTo(i, h * .34); g.lineTo(i, h); g.stroke(); } for (let i = h * .34; i < h; i += 32) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    g.fillStyle = '#ff6f59'; g.beginPath(); g.moveTo(w * .15, h * .88); g.lineTo(w * .15, h * .5); g.lineTo(w * .62, h * .88); g.fill();
    g.fillStyle = '#ffd84d'; g.beginPath(); g.arc(w * .67, h * .56, w * .19, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(w * .15, h * .88 - 34, 34, 34); g.beginPath(); g.moveTo(w * .67, h * .56); g.lineTo(w * .86, h * .56); g.stroke();
  },
  atlas(g, w, h) { // 지구본
    g.fillStyle = '#e9efe9'; g.fillRect(0, 0, w, h); const x = w * .5, y = h * .63, r = w * .36;
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#2d8fc4'; g.fill(); g.clip();
    g.fillStyle = '#e6c15a'; for (const [a, b, c, d, e] of [[-.45, -.45, .42, .3, .4], [-.25, .3, .2, .42, -.2], [.45, -.3, .4, .45, .5], [.6, .5, .24, .16, 0]]) { g.beginPath(); g.ellipse(x + a * r, y + b * r, c * r, d * r, e, 0, 7); g.fill(); }
    g.strokeStyle = '#ffffff99'; g.lineWidth = 3; for (const k of [.35, .75]) { g.beginPath(); g.ellipse(x, y, r * k, r, 0, 0, 7); g.stroke(); } for (const k of [-.5, 0, .5]) { g.beginPath(); g.moveTo(x - r, y + k * r); g.lineTo(x + r, y + k * r); g.stroke(); } g.restore();
    g.strokeStyle = '#7a2e1d'; g.lineWidth = 12; g.beginPath(); g.arc(x, y, r + 16, -1.2, 1.9); g.stroke();
  },
  pe(g, w, h) { // 운동장과 공
    g.fillStyle = '#e8623a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 7; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(w * .5, h * 1.02, w * (.35 + i * .16), h * (.2 + i * .11), 0, 3.14, 6.28); g.stroke(); }
    const x = w * .62, y = h * .5, r = w * .17; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#16264d'; for (let i = 0; i < 6; i++) { const a = i * 1.257, R = i === 5 ? 0 : r * .78; g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(x + Math.cos(a) * R + Math.cos(k * 1.257 + a) * r * .27, y + Math.sin(a) * R + Math.sin(k * 1.257 + a) * r * .27); g.fill(); }
  },
  sat(g, w, h) { // 시험지 느낌만 빌린 패러디. 실제 기관 표지·로고는 쓰지 않는다
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#1b1b1f'; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = w / 2 + 8;
    g.font = `25px ${F}`; g.fillText('2026학년도 대한판치기능력시험 문제지', m, 62); g.lineWidth = 3; g.strokeRect(56, 96, 98, 40); g.font = `23px ${F}`; g.fillText('쉬는시간', 105, 117);
    g.font = `86px ${F}`; g.fillText('동전 영역', m, 200); g.beginPath(); g.arc(w - 74, 118, 30, 0, 7); g.stroke(); g.font = `20px ${F}`; g.fillText('앞면형', w - 74, 119);
    g.lineWidth = 2.5; g.strokeRect(56, 266, w - 96, 58); g.beginPath(); for (const x of [136, 262, 352]) { g.moveTo(x, 266); g.lineTo(x, 324); } g.stroke(); g.font = `22px ${F}`; g.fillText('성명', 96, 296); g.fillText('번호', 307, 296); g.font = `40px "Nanum Pen Script",${F}`; g.fillStyle = '#2456a6'; g.fillText('미노', 199, 296); g.fillText('100500', 412, 296);
    g.fillStyle = '#1b1b1f'; g.textAlign = 'left'; g.font = `21px ${F}`; ['책을 치기 전에 동전 수를 확인하시오.', '동전에 손을 대면 낙으로 처리합니다.', '필적 확인란에 다음 문구를 쓰시오.'].forEach((t, i) => { g.beginPath(); g.arc(68, 372 + i * 44, 5, 0, 7); g.fill(); g.fillText(t, 86, 372 + i * 44); });
    g.strokeRect(86, 488, w - 126, 60); g.textAlign = 'center'; g.font = `34px "Nanum Pen Script",${F}`; g.fillStyle = '#2456a6'; g.fillText('오늘도 나는 한 방을 믿는다', m + 14, 519);
    g.fillStyle = '#1b1b1f'; g.font = `20px ${F}`; g.fillText('선생님이 오시기 전까지 책장을 넘기지 마시오', m, h - 60); g.textAlign = 'left';
  },
  dict(g, w, h) { // 가죽 사전
    g.fillStyle = '#5a1f2b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9b25f'; g.lineWidth = 6; g.strokeRect(30, 22, w - 52, h - 44); g.lineWidth = 2; g.strokeRect(42, 34, w - 76, h - 68);
    g.fillStyle = '#d9b25f'; g.textAlign = 'center'; g.font = `190px ${F}`; g.fillText('A-Z', w / 2 + 6, h * .68); g.textAlign = 'left';
  },
  music(g, w, h) { // 오선과 음표
    g.fillStyle = '#f2849e'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff3e2'; g.fillRect(0, h * .42, w, h * .4);
    g.strokeStyle = '#7a2348'; g.lineWidth = 4; for (let i = 0; i < 5; i++) { g.beginPath(); for (let x = 0; x <= w; x += 10) g.lineTo(x, h * (.5 + i * .055) + Math.sin(x / w * 6) * 12); g.stroke(); }
    g.fillStyle = '#7a2348'; for (const [a, b] of [[.2, .66], [.42, .58], [.62, .69], [.82, .56]]) { const x = w * a, y = h * b; g.beginPath(); g.ellipse(x, y, 25, 18, -.4, 0, 7); g.fill(); g.fillRect(x + 18, y - 110, 7, 108); g.beginPath(); g.moveTo(x + 18, y - 110); g.quadraticCurveTo(x + 62, y - 80, x + 48, y - 42); g.quadraticCurveTo(x + 48, y - 72, x + 18, y - 82); g.fill(); }
  }
};
const cover = b => cv(512, Math.round(512 * b.d / b.w), (g, w, h) => {
  COVER[b.id](g, w, h);
  if (!b.plain) { const dark = b.id === 'math' || b.id === 'dict' || b.id === 'pe'; g.fillStyle = dark ? '#fff' : '#16264d'; g.textBaseline = 'top';
  g.font = `${b.name.length > 3 ? 84 : 150}px ${F}`; g.fillText(b.name, 40, 62); g.font = `34px ${F}`; g.fillText('초등학교 5-2', 44, 28); }
  g.fillStyle = '#0003'; g.fillRect(0, 0, 14, h); g.fillStyle = '#fff3'; g.fillRect(14, 0, 4, h);
  // 이름 칸
  used(g, w, h, b.id);
  if ((save.wins[b.id] || 0) >= 3) { // 세 번 이기면 표지에 낙서
    g.save(); g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#d3202f'; g.lineWidth = 9; g.beginPath(); g.moveTo(34, 150); g.lineTo(w * .62, 118); g.stroke(); g.translate(w * .4, 232); g.rotate(-.1); g.strokeStyle = '#fff'; g.lineWidth = 12; g.lineJoin = 'round'; g.font = `76px "Nanum Pen Script",${F}`; g.strokeText(b.prank, 0, 0); g.fillText(b.prank, 0, 0); g.restore();
  }
  if (b.plain) return; g.textBaseline = 'top';
  g.fillStyle = '#fff'; g.fillRect(w - 226, h - 84, 196, 56); g.fillStyle = '#16264d'; g.font = `25px ${F}`; g.fillText('5학년 3반 미노', w - 212, h - 68);
});
// 닳은 자국과 테이프
function used(g, w, h, id) {
  const n = save.wear[id] || 0, r = P.rng(id.length * 7 + id.charCodeAt(0));
  for (let i = 0; i < n * 70; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = 10 + r() * 50; g.strokeStyle = `rgba(255,250,238,${.25 + r() * .5})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  if (n > .15) { g.fillStyle = '#efe6d2'; for (const [x, y, s, t] of [[w, 0, -1, 1], [w, h, -1, -1], [0, h, 1, -1]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 90 * n, y); g.lineTo(x, y + t * 80 * n); g.fill(); } }
  for (let i = 0; i < Math.min(4, save.fixed[id] || 0); i++) { g.save(); g.translate(w * (.25 + r() * .5), h * (.3 + r() * .5)); g.rotate(r() * 3); g.fillStyle = '#f5ecc4b0'; g.fillRect(-90, -20, 180, 40); g.restore(); }
}
// 펼친 쪽: 글줄, 밑줄, 낙서
const spread = b => cv(1024, Math.round(1024 * b.d / (b.w * 1.55)), (g, w, h) => {
  g.fillStyle = '#fbf5e6'; g.fillRect(0, 0, w, h); const r = P.rng(b.name.length + 5);
  for (const s of [0, 1]) { const x = s * w / 2 + (s ? 60 : 44), W = w / 2 - 104; g.fillStyle = '#16264d'; g.font = `40px ${F}`; g.textBaseline = 'top'; g.fillText(s ? '스스로 해 보기' : b.plain ? b.name : `${b.name} 5-2`, x, 44); g.fillStyle = '#8b8f9a'; for (let y = 120; y < h - 90; y += 27) { if (s ? y > h * .46 && y < h * .8 : y < h * .42) continue; g.fillRect(x, y, W * (.72 + r() * .28), 7); } g.font = `24px ${F}`; g.fillText(s ? '73' : '72', s ? w - 74 : 40, h - 50); }
  g.save(); g.beginPath(); g.rect(44, 110, w / 2 - 104, h * .42 - 122); g.clip(); const k = (w / 2 - 104) / 512; g.translate(44, 110 - h * .1); g.scale(k, k); COVER[b.id](g, 512, 700); g.restore();
  g.strokeStyle = '#d3202f'; g.fillStyle = '#d3202f'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2 + 60, 206); g.lineTo(w - 90, 202); g.stroke(); // 공부한 척한 밑줄
  g.fillStyle = g.strokeStyle = '#2456a6'; g.font = `52px "Nanum Pen Script",${F}`; g.fillText('배고프다', w / 2 + 90, h * .5); g.fillText('종 언제 쳐', w / 2 + 170, h * .68); g.beginPath(); g.arc(w * .86, h * .56, 40, 0, 7); g.moveTo(w * .86 - 14, h * .55); g.arc(w * .86 - 15, h * .55, 4, 0, 7); g.moveTo(w * .86 + 18, h * .55); g.arc(w * .86 + 15, h * .55, 4, 0, 7); g.moveTo(w * .86 + 18, h * .575); g.arc(w * .86, h * .575, 18, 0, 3.14); g.stroke();
  const G = g.createLinearGradient(w / 2 - 70, 0, w / 2 + 70, 0); G.addColorStop(0, '#6b4a2000'); G.addColorStop(.5, '#6b4a2099'); G.addColorStop(1, '#6b4a2000'); g.fillStyle = G; g.fillRect(w / 2 - 70, 0, 140, h); used(g, w, h, b.id);
});
// 동전 도안: 앞면은 미노 얼굴과 MINO, 뒤집으면 숫자와 ONIM. 100원은 옛 미노(은발), 500원은 지금 미노(단발)
const metal = v => v === 500 ? ['#ecdcb8', '#5b4022', '#b07f41'] : ['#d3d9e0', '#38414d', '#98a3b0']; // 바탕, 새김, 테두리
function arcText(g, t, r, mid, gap) { // 테두리를 따라 도는 글자
  g.textAlign = 'center'; g.textBaseline = 'middle'; [...t].forEach((ch, i) => { const a = mid + (i - (t.length - 1) / 2) * gap; g.save(); g.translate(256 + Math.sin(a) * r, 256 - Math.cos(a) * r); g.rotate(a); g.fillText(ch, 0, 0); g.restore(); });
}
function relief(g, color, path) { // 왼쪽 위에서 빛이 드는 돋을새김
  for (const [d, c] of [[5, '#0007'], [-4, '#fffc'], [0, color]]) { g.save(); g.translate(d, d); g.fillStyle = c; g.beginPath(); path(); g.fill(); g.restore(); }
}
const BUST = {
  500(g, a, d) { // 단발
    relief(g, a, () => { g.moveTo(120, 440); g.quadraticCurveTo(140, 366, 214, 360); g.lineTo(298, 360); g.quadraticCurveTo(372, 366, 392, 440); g.quadraticCurveTo(256, 520, 120, 440); });
    relief(g, d, () => { g.moveTo(256, 108); g.bezierCurveTo(142, 104, 112, 196, 122, 268); g.bezierCurveTo(124, 318, 104, 340, 112, 366); g.quadraticCurveTo(168, 392, 214, 366); g.lineTo(300, 366); g.quadraticCurveTo(346, 392, 400, 366); g.bezierCurveTo(408, 340, 388, 318, 390, 268); g.bezierCurveTo(400, 196, 370, 104, 256, 108); });
    relief(g, a, () => { g.moveTo(172, 250); g.quadraticCurveTo(170, 352, 256, 366); g.quadraticCurveTo(342, 352, 340, 250); g.quadraticCurveTo(326, 262, 312, 232); g.quadraticCurveTo(292, 268, 268, 226); g.quadraticCurveTo(240, 272, 222, 230); g.quadraticCurveTo(200, 266, 172, 250); });
    g.strokeStyle = a; g.lineWidth = 5; for (const [x, y, p, q, X, Y] of [[248, 122, 196, 150, 188, 226], [262, 122, 300, 150, 306, 214], [150, 210, 136, 280, 146, 344], [364, 210, 378, 280, 366, 344]]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(p, q, X, Y); g.stroke(); }
    eyes(g, d, 294, 40); g.strokeStyle = d; g.lineWidth = 6; g.beginPath(); g.moveTo(232, 372); g.lineTo(256, 404); g.lineTo(280, 372); g.stroke();
  },
  100(g, a, d) { // 삐죽 머리와 후드
    relief(g, d, () => { g.moveTo(116, 440); g.quadraticCurveTo(132, 360, 214, 356); g.lineTo(298, 356); g.quadraticCurveTo(380, 360, 396, 440); g.quadraticCurveTo(256, 520, 116, 440); });
    relief(g, a, () => { g.moveTo(168, 236); g.quadraticCurveTo(166, 350, 256, 368); g.quadraticCurveTo(346, 350, 344, 236); g.quadraticCurveTo(256, 150, 168, 236); });
    relief(g, '#f7f9fb', () => { g.moveTo(150, 300); g.lineTo(128, 262); g.lineTo(138, 250); g.lineTo(116, 214); g.lineTo(136, 204); g.lineTo(130, 160); g.lineTo(166, 156); g.lineTo(178, 112); g.lineTo(216, 128); g.lineTo(256, 92); g.lineTo(284, 122); g.lineTo(328, 106); g.lineTo(340, 148); g.lineTo(382, 160); g.lineTo(374, 202); g.lineTo(396, 222); g.lineTo(374, 248); g.lineTo(382, 266); g.lineTo(360, 300); g.lineTo(346, 236); g.lineTo(316, 264); g.lineTo(306, 218); g.lineTo(262, 262); g.lineTo(250, 212); g.lineTo(204, 266); g.lineTo(200, 222); g.lineTo(166, 254); });
    g.strokeStyle = d; g.lineWidth = 5; for (const [x, y, X, Y] of [[256, 112, 232, 186], [186, 134, 178, 200], [326, 126, 322, 196], [282, 136, 290, 200]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); }
    eyes(g, d, 296, 32); g.strokeStyle = a; g.lineWidth = 7; g.beginPath(); g.moveTo(190, 366); g.quadraticCurveTo(256, 444, 322, 366); g.moveTo(236, 408); g.lineTo(232, 446); g.moveTo(276, 408); g.lineTo(280, 446); g.stroke();
  }
};
function eyes(g, d, y, h) { for (const s of [-1, 1]) { g.fillStyle = d; g.beginPath(); g.ellipse(256 + s * 42, y, 15, h / 2, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(256 + s * 42 - 5, y - h * .2, 5, 0, 7); g.fill(); } g.strokeStyle = d; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(256, y + 26, 13, .5, 2.6); g.stroke(); }
function face(v, back) {
  return cv(512, 512, (g) => {
    const [a, d, rim] = metal(v), G = g.createLinearGradient(80, 60, 430, 460); G.addColorStop(0, '#fff'); G.addColorStop(.45, a); G.addColorStop(1, rim);
    g.fillStyle = rim; g.fillRect(0, 0, 512, 512); g.fillStyle = back ? '#ffd84d' : G; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.fill();
    g.strokeStyle = '#fff9'; g.lineWidth = 5; g.beginPath(); g.arc(256, 256, 247, 0, 7); g.stroke(); g.strokeStyle = back ? '#4a3600' : d; g.lineWidth = 5; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.stroke();
    const ink = back ? '#4a3600' : d; g.fillStyle = ink; for (let i = 0; i < 60; i++) { const t = i / 60 * 6.283; g.beginPath(); g.arc(256 + Math.cos(t) * 214, 256 + Math.sin(t) * 214, 3, 0, 7); g.fill(); }
    if (back) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `220px ${F}`; g.fillText(v, 256, 280); g.font = `62px ${F}`; g.fillText('원', 256, 408); g.font = `58px ${F}`; arcText(g, 'ONIM', 172, 0, .33); }
    else { g.save(); g.beginPath(); g.arc(256, 256, 206, 0, 7); g.clip(); g.translate(256, 262); g.scale(.86, .86); g.translate(-256, -250); BUST[v](g, a, d); g.restore(); g.fillStyle = ink; g.font = `54px ${F}`; for (const [t, m] of [['MI', -1.2], ['NO', 1.2]]) arcText(g, t, 176, m, .33); }
  });
}
const desk = () => cv(1024, 1024, (g) => {
  g.fillStyle = '#c58a52'; g.fillRect(0, 0, 1024, 1024); const r = P.rng(4);
  for (let i = 0; i < 420; i++) { const y = r() * 1024, a = r() * 14; g.strokeStyle = r() < .5 ? `rgba(110,60,22,${.05 + r() * .16})` : `rgba(255,214,150,${r() * .16})`; g.lineWidth = 1 + r() * 3; g.beginPath(); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x / 1024 * 6.283 + i) * a); g.stroke(); }
  g.fillStyle = '#6b3a1566'; g.font = `44px ${F}`; g.save(); g.translate(120, 250); g.rotate(-.12); g.fillText('선 넘지 마', 0, 0); g.restore(); g.save(); g.translate(730, 850); g.rotate(.1); g.fillText('미노 왔다 감', 0, 0); g.restore();
  g.strokeStyle = '#6b3a1577'; g.lineWidth = 4; g.beginPath(); g.moveTo(880, 180); g.bezierCurveTo(840, 130, 790, 190, 880, 250); g.bezierCurveTo(970, 190, 920, 130, 880, 180); g.stroke();
  for (const x of [300, 720]) { const l = g.createLinearGradient(x, 0, x + 260, 90); l.addColorStop(0, '#fff2c800'); l.addColorStop(.5, '#fff2c84d'); l.addColorStop(1, '#fff2c800'); g.fillStyle = l; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 200, 0); g.lineTo(x + 20, 1024); g.lineTo(x - 180, 1024); g.fill(); }
});

/* ---------- 3D ---------- */
const T3 = window.THREE; let ren;
try { ren = new T3.WebGLRenderer({ canvas: $('view'), antialias: true }); } catch (e) { $('fail').hidden = false; $('setup').hidden = true; throw e; }
ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T3.PCFSoftShadowMap; ren.outputEncoding = T3.sRGBEncoding;
const scene = new T3.Scene(); scene.background = new T3.Color('#a86c3a');
const cam = new T3.PerspectiveCamera(36, 1, 1, 300);
scene.add(new T3.HemisphereLight('#fff6e6', '#b98a5c', .72));
const sun = new T3.DirectionalLight('#fff0cf', .75); sun.position.set(-22, 42, -14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 100 }); sun.shadow.bias = -.0006; sun.shadow.radius = 3; scene.add(sun);
const tex = c => { const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; return t; };
const mat = (color, o) => new T3.MeshStandardMaterial({ color: new T3.Color(color).convertSRGBToLinear(), roughness: .8, ...o });
const mesh = (geo, m, x = 0, y = 0, z = 0, par = scene) => { const o = new T3.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
const deskTex = tex(desk()); deskTex.wrapS = deskTex.wrapT = T3.MirroredRepeatWrapping; deskTex.repeat.set(2.4, 2.4); deskTex.offset.set(.3, .3);
const table = mesh(new T3.PlaneGeometry(170, 170), new T3.MeshStandardMaterial({ map: deskTex, roughness: .7 })); table.rotation.x = -Math.PI / 2; table.castShadow = false;
{ // 연필과 지우개
  const p = new T3.Group(); scene.add(p); p.position.set(16.5, .45, -3); p.rotation.y = .25; p.rotation.x = Math.PI / 2;
  mesh(new T3.CylinderGeometry(.42, .42, 13, 6), mat('#2f9e5b'), 0, 0, 0, p); mesh(new T3.ConeGeometry(.42, 1.5, 6), mat('#efc995'), 0, 7.25, 0, p); mesh(new T3.ConeGeometry(.14, .5, 6), mat('#222'), 0, 7.8, 0, p);
  const e = mesh(new T3.BoxGeometry(2.4, 1.2, 4.6), mat('#fafafa'), -15.8, .6, 6); e.rotation.y = .4; mesh(new T3.BoxGeometry(2.5, 1.3, 3), mat('#2456a6'), 0, 0, .8, e);
}
let book, bookMesh, topY = 0, bendNow = 0, wob = null;
const covers = {};
const bendH = (x, z) => { // 구부러진 책의 높이(윗면 기준)
  const u = 2 * x / book.w, h = bendNow > 0 ? bendNow * 1.9 * (1 - u * u) : -bendNow * 1.9 * u * u, page = book.open ? .75 * (1 - Math.exp(-Math.abs(x) / 1.6)) * (1 - .55 * u * u) : 0;
  return h + page - (wob ? wob.a * Math.exp(-((x - wob.x) ** 2 + (z - wob.z) ** 2) / 50) : 0);
};
function setBook(id) {
  book = P.prep(id, save.open, save.wear[id]); topY = book.h;
  if (bookMesh) { scene.remove(bookMesh); bookMesh.geometry.dispose(); }
  const g = new T3.BoxGeometry(book.w, book.h, book.d, 40, 1, 20); g.translate(0, book.h / 2, 0);
  const pages = tex(cv(64, 64, (c) => { c.fillStyle = '#f3ead6'; c.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 4) { c.fillStyle = '#cbbd9f'; c.fillRect(0, i, 64, 1); } }));
  const side = new T3.MeshStandardMaterial({ map: pages, roughness: 1 }), spine = mat({ kor: '#d99a22', math: '#1b4180', atlas: '#c3cfc6', pe: '#b9431f', dict: '#3f141d', sat: '#d8d5ca', music: '#cf5f7c' }[id]);
  const top = new T3.MeshStandardMaterial({ map: tex(book.open ? spread(P.BOOKS.find(b => b.id === id)) : covers[id]), roughness: book.open ? .9 : .55 });
  bookMesh = mesh(g, [side, book.open ? side : spine, top, spine, side, side]); bookMesh.userData.base = Float32Array.from(g.attributes.position.array);
}
function shapeBook() {
  const a = bookMesh.geometry.attributes.position, b = bookMesh.userData.base;
  for (let i = 0; i < a.count; i++) a.array[i * 3 + 1] = b[i * 3 + 1] + bendH(b[i * 3], b[i * 3 + 2]) * (b[i * 3 + 1] > 0.01 || (!book.open && Math.abs(bendNow) > .02) ? 1 : 0);
  a.needsUpdate = true; bookMesh.geometry.computeVertexNormals();
}
const coinMat = {};
function coinMesh(c) {
  if (!coinMat[c.val]) { const t = [face(c.val, false), face(c.val, true)].map(tex); for (const x of t) { x.center.set(.5, .5); x.rotation = Math.PI / 2; } const o = { metalness: .25, roughness: .4 }; const edge = tex(cv(512, 8, (g) => { g.fillStyle = metal(c.val)[2]; g.fillRect(0, 0, 512, 8); g.fillStyle = metal(c.val)[1]; for (let i = 0; i < 512; i += 8) g.fillRect(i, 0, 3, 8); })); coinMat[c.val] = [new T3.MeshStandardMaterial({ map: edge, ...o }), new T3.MeshStandardMaterial({ map: t[0], ...o }), new T3.MeshStandardMaterial({ map: t[1], ...o })]; }
  return mesh(new T3.CylinderGeometry(c.r, c.r, P.T, 40), coinMat[c.val]);
}
// 손: 길이 약 10cm, 손끝이 -z
function makeHand(skin, sleeve) {
  const h = new T3.Group(), fs = [], m = mat(skin, { roughness: .65 });
  const s = new T3.Shape(); s.moveTo(-1.7, 1.9); s.quadraticCurveTo(-2.3, 0, -2, -1.6); s.quadraticCurveTo(0, -2.3, 2, -1.6); s.quadraticCurveTo(2.2, 0, 1.4, 1.9); s.quadraticCurveTo(0, 2.5, -1.7, 1.9);
  const palm = mesh(new T3.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelSize: .4, bevelThickness: .4, bevelSegments: 5, curveSegments: 12 }), m, 0, .95, 1.4, h); palm.rotation.x = Math.PI / 2;
  const finger = (x, z, len, r, a) => { const f = new T3.Group(); f.position.set(x, .6, z); f.rotation.set(0, a, 0, 'YXZ'); h.add(f); fs.push(f); const c = mesh(new T3.CylinderGeometry(r * .88, r, len, 14), m, 0, 0, -len / 2, f); c.rotation.x = -Math.PI / 2; mesh(new T3.SphereGeometry(r * .88, 14, 10), m, 0, 0, -len, f); mesh(new T3.SphereGeometry(r, 14, 10), m, 0, 0, 0, f); const n = mesh(new T3.SphereGeometry(r * .6, 12, 8), mat('#f8cdbd', { roughness: .3 }), 0, r * .55, -len, f); n.scale.set(1, .5, 1.3); };
  finger(-1.7, -.4, 2.7, .5, .16); finger(-.62, -.7, 3.4, .53, .04); finger(.5, -.7, 3.2, .52, -.05); finger(1.55, -.3, 2.4, .45, -.2); finger(-2, 1.9, 2.6, .56, .85);
  const w = mesh(new T3.CylinderGeometry(1.45, 1.35, 4, 20), m, 0, .8, 4.9, h); w.rotation.x = Math.PI / 2; w.scale.z = .72;
  const c = mesh(new T3.CylinderGeometry(1.95, 1.8, 1, 24), mat('#fff'), 0, .95, 6.6, h); c.rotation.x = Math.PI / 2; const sl = mesh(new T3.CylinderGeometry(2.7, 2.1, 22, 24), mat(sleeve), 0, 1.2, 17.6, h); sl.rotation.x = Math.PI / 2;
  h.userData.f = fs; scene.add(h); return h;
}
const hands = [makeHand('#f0b48c', '#1f2f5c'), makeHand('#dc9b70', '#8c2331')];
// 칠 자리 표시(책 모양을 따라 눕힌 손자국)
const mark = (() => {
  const t = tex(cv(256, 384, (g) => { g.fillStyle = '#d3202f'; g.strokeStyle = '#d3202f'; g.globalAlpha = 1; g.lineCap = 'round'; g.beginPath(); g.ellipse(128, 262, 74, 82, 0, 0, 7); g.fill(); for (const [x, y, X, Y, w] of [[76, 200, 58, 82, 36], [112, 190, 106, 40, 38], [148, 190, 152, 50, 38], [180, 206, 200, 104, 32], [70, 290, 22, 206, 40]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); } }));
  const g = new T3.PlaneGeometry(2, 2, 8, 8); g.rotateX(-Math.PI / 2);
  const m = new T3.Mesh(g, new T3.MeshBasicMaterial({ map: t, transparent: true, opacity: .5, depthWrite: false })); m.userData.base = Float32Array.from(g.attributes.position.array); scene.add(m); return m;
})();
function drape() { const H = P.HANDS[hand], a = mark.geometry.attributes.position, b = mark.userData.base; for (let i = 0; i < a.count; i++) { const x = P.clamp(b[i * 3] * H.rx + aim.x, book.w / 2), z = P.clamp(b[i * 3 + 2] * H.rz + aim.z, book.d / 2); a.array[i * 3] = x; a.array[i * 3 + 1] = topY + bendH(x, z) + .07; a.array[i * 3 + 2] = z; } a.needsUpdate = true; mark.geometry.computeBoundingSphere(); }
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
let art = {};
function chips() {
  const f = v => art[v] = art[v] || [face(v, false).toDataURL(), face(v, true).toDataURL()], b = coins.filter(P.isBack).length;
  $('chips').innerHTML = coins.map(c => `<i style="background-image:url(${f(c.val)[+P.isBack(c)]})"></i>`).join(''); $('chips').setAttribute('aria-label', `동전 ${coins.length}개 중 ${b}개 넘어감`);
  $('pot').textContent = save.rule === 'take' ? `남은 동전 ${coins.length}개` : `판돈 ${won(coins.length * save.coin)}`;
}
function hud() {
  const mine = who === 0, s = save.rule === 'take' ? ` ${took[0]} : ${took[1]}` : '';
  $('turn').textContent = (mine ? '내 차례' : rivalName().split(' ').pop() + ' 차례') + s; $('turn').className = mine ? '' : 'foe';
  const on = mode === 'aim' || mode === 'charge'; $('hit').disabled = $('bend').disabled = !on; for (const i of document.querySelectorAll('[name=hand]')) { i.disabled = !on; i.checked = i.value === hand; } document.querySelector('.ctl').classList.toggle('off', !human(who));
  $('hitt').textContent = !human(who) ? rivalName() + ' 생각 중' : mode === 'charge' ? '지금 놓기!' : '꾹 눌렀다 놓기'; chips();
}
function newMatch() {
  token++; wake(); $('setup').hidden = $('over').hidden = true; $('hud').hidden = false; took = [0, 0]; turns = 0; taught = false; $('hide').hidden = true; teach = null; paint(); hands[1].rotation.y = save.rival === FRIEND ? 0 : Math.PI; who = first; first = 1 - first;
  deal(P.layout(save.coin, save.n * 2, rand)); setBend(0); $('last').hidden = true; resize(); begin();
}
function setBend(v) { bend = v; $('bend').value = Math.round(v * 100); $('bendv').textContent = v > .04 ? `볼록 ${Math.round(v * 100)}` : v < -.04 ? `오목 ${Math.round(-v * 100)}` : '책 구부리기'; }
function begin() {
  turns++; setBend(0); power = 0; if (human(who)) hand = save.hand;
  if (human(who)) { mode = 'aim'; if (save.rival !== FRIEND && !taught && turns > 1 && rand() < .16) later(900 + rand() * 1500, teacher); aimed = turns > 2 && save.rival !== FRIEND; band = null; $('hint').textContent = ''; hud(); coach(); showBand(); return; }
  mode = 'ai'; $('hint').textContent = turns < 3 ? `“${P.RIVALS[save.rival].say}”` : ''; hud();
  later(500, () => { const s = P.think(coins, book, save.rule, save.rival, rand); hand = s.hand; aim.x = s.x; aim.z = s.z; setBend(s.bend); later(800, () => { power = s.power; strike(); }); });
}
// 선생님: 한 판에 한 번까지. 제때 숨기지 못하면 건 돈을 압수
const TEACH = 3.5;
function teacher() {
  if (mode !== 'aim' && mode !== 'charge') return;
  mode = 'teacher'; taught = true; teach = TEACH; drag = false; $('hint').textContent = '드르륵… 복도에서 발소리가 들려요'; hud(); $('hide').hidden = false; $('hide').focus(); [0, .35, .7, 1.05, 1.4].forEach(t => tone(130, .12, .35, 'square', 60, t));
}
$('hide').onclick = () => { if (mode !== 'teacher') return; teach = null; mode = 'hidden'; $('hide').hidden = true; $('hint').textContent = '열심히 공부하는 척…'; bang(.2); later(1500, () => { shout('휴, 갔다'); mode = 'aim'; $('hint').textContent = ''; hud(); }); };
function caught() { teach = null; mode = 'wait'; $('hide').hidden = true; $('hint').textContent = ''; shout('압수!'); tone(220, .6, .25, 'sawtooth', 70); later(1200, () => finish(-1, (save.n - (save.rule === 'take' ? Math.min(save.n, took[0]) : 0)) * save.coin, '선생님께 들켰다')); }
function strike() { mode = 'swing'; swing = { t: 0 }; $('hint').textContent = ''; hud(); }
function impact() {
  before = coins.map(P.clone); P.slap(coins, book, { x: aim.x, z: aim.z, power, bend, hand }, rand); bang(power);
  save.wear[save.book] = Math.min(1, (save.wear[save.book] || 0) + P.WEAR.hit * power * power); book.el = P.prep(save.book, save.open, save.wear[save.book]).el; puff(aim.x, aim.z);
  if (navigator.vibrate && human(who) && !quiet()) navigator.vibrate(20 + power * 40);
  shake = quiet() ? 0 : power * power * 1.3; wob = { x: aim.x, z: aim.z, a: Math.min(topY * .6, .3 + power * .7) }; bend = 0; mode = 'sim'; acc = 0; slow = quiet() ? 0 : .03 + power * .07;
}
function resolve() {
  mode = 'wait'; const j = P.judge(before, coins, save.rule); setBend(0); chips();
  coins.forEach((c, i) => { if (c.off) float('툭', P.clamp(c.p[0], book.w / 2), P.clamp(c.p[2], book.d / 2), 'bad'); else if (P.isBack(c) && !P.isBack(before[i])) float(save.rule === 'take' && !j.foul ? '+' + won(c.val) : '넘어감!', c.p[0], c.p[2]); else if (!P.isBack(c) && P.isBack(before[i])) float('도로 앞', c.p[0], c.p[2], 'bad'); });
  if (j.sweep) { shout(turns === 1 ? '한 방에!' : '싹쓸이!'); later(1300, () => finish(who === 0 ? 1 : -1, save.coin * save.n)); return; }
  if (j.foul) {
    shout('낙!'); tone(180, .4, .2, 'triangle', 80);
    later(1000, () => { const list = coins.map(c => { if (c.off) { const [x, z] = P.freeSpot(coins, c.r, rand); return P.makeCoin(c.val, x, z); } return save.rule === 'take' && P.isBack(c) ? P.makeCoin(c.val, c.p[0], c.p[2]) : c; }); deal(list); pass(); }); return;
  }
  if (j.won.length) {
    took[who] += j.won.length; shout(j.won.length > 1 ? `${j.won.length}개 땄다!` : '땄다!'); [0, .08, .16].forEach((a, i) => tone(1200 + i * 400, .18, .1, 'triangle', 1200 + i * 400, a));
    later(900, () => { deal(coins.filter((c, i) => !j.won.includes(i))); if (!coins.length) { const d = took[0] - save.n; finish(Math.sign(d), Math.abs(d) * save.coin); } else pass(); }); return;
  }
  const f = coins.filter(P.isBack).length - before.filter(P.isBack).length; if (human(who) && f <= 0) { // 왜 안 넘어갔는지
    const k = coins.filter(c => !c.held && !P.isBack(c)), m = Math.max(0, ...k.map(c => c.turns || 0));
    $('hint').textContent = !k.length ? '동전이 다 손에 눌렸어요' : m < .3 ? '살짝 들썩였어요. 더 가까이, 더 세게' : m > .7 ? '너무 세서 한 바퀴 돌았어요' : '아깝다! 거의 넘어갈 뻔했어요';
    later(1300, pass); return;
  }
  later(f > 0 ? 800 : 350, pass);
}
const pass = () => { who = 1 - who; begin(); };
function finish(r, amt, why) {
  $('stamp').hidden = r <= 0; $('loot').innerHTML = r > 0 ? `<i style="background-image:url(${face(save.coin, false).toDataURL()})"></i>`.repeat(Math.round(amt / save.coin)) : ''; // 딴 동전
  if (save.rival === FRIEND) { mode = 'over'; store(); $('ot').textContent = r > 0 ? '내가 이겼다!' : r < 0 ? '친구가 이겼다!' : '비겼다'; $('om').textContent = r ? `${won(amt)}어치 땄어요. 친구끼리는 주머니 돈이 안 바뀌어요.` : '한 판 더 해서 결판내요.'; $('again').disabled = false; $('over').hidden = false; $('again').focus(); return; }
  mode = 'over'; save.played++; if (r > 0) save.wins[save.book] = (save.wins[save.book] || 0) + 1; save.wallet = Math.max(0, save.wallet + r * amt); store();
  $('ot').textContent = r > 0 ? '이겼다!' : r < 0 ? why || '다 털렸다' : '비겼다'; $('om').textContent = `${r > 0 && save.wins[save.book] === 3 ? '표지에 낙서가 생겼어요! ' : ''}${r > 0 ? won(amt) + ' 땄어요. ' : r < 0 ? won(amt) + ' 잃었어요. ' : ''}주머니에 ${won(save.wallet)}`;
  if (r > 0) [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, .12, 'triangle', f, i * .1));
  const nb = P.BOOKS.filter(b => !save.own.includes(b.id)).sort((a, b) => a.price - b.price)[0];
  if (nb) $('om').textContent += save.wallet >= nb.price ? `. ${nb.name} 책을 살 수 있어요!` : `. ${nb.name} 책까지 ${won(nb.price - save.wallet)}`;
  $('again').disabled = save.coin * save.n > save.wallet; $('over').hidden = false; $(save.coin * save.n > save.wallet ? 'back' : 'again').focus();
}
function toSetup() { token++; mode = 'setup'; teach = null; $('hide').hidden = true; paint(); $('over').hidden = $('hud').hidden = true; $('setup').hidden = false; wob = null; swing = null; setBend(0); deal(P.layout(save.coin, save.n * 2, P.rng(3))); menu(); resize(); }

/* ---------- 고르기 화면 ---------- */
const OPT = { rival: [...P.RIVALS.map((r, i) => [i, r.name]), [FRIEND, '친구와 둘이']], open: [[0, '덮어서'], [1, '펼쳐서']], rule: [['sweep', '싹쓸이'], ['take', '따먹기']], coin: [100, 500].map(v => [v, v + '원']), n: [1, 2, 3].map(v => [v, v + '개']) };
function menu() {
  if (save.wallet < 100 && save.rival !== FRIEND) { save.wallet += 500; store(); $('wallet').textContent = won(save.wallet) + ', 심부름값 받음'; } else $('wallet').textContent = won(save.wallet);
  const free = save.rival === FRIEND; while (!free && save.coin * save.n > save.wallet) { if (save.n > 1) save.n--; else save.coin = 100; }
  for (const k in OPT) for (const i of document.querySelectorAll(`[name=${k}]`)) { i.checked = i.value === String(save[k]); if (k === 'coin') i.disabled = !free && +i.value > save.wallet; if (k === 'n') i.disabled = !free && i.value * save.coin > save.wallet; }
  for (const i of document.querySelectorAll('[name=book]')) i.checked = i.value === look;
  const b = P.BOOKS.find(k => k.id === look), has = save.own.includes(look), w = Math.round((save.wear[look] || 0) * 100);
  $('booktip').textContent = b.tip; const mark = (t, v) => `<div><dt>${t}</dt><dd>${'가양미우수'[Math.max(0, Math.min(4, Math.floor(v * 5)))]}</dd></div>`; // 옛날 성적표처럼
  $('stats').innerHTML = mark('튀는 힘', (b.el * (1 - P.WEAR.loss * w / 100) - .55) / .65) + mark('울림', b.fall / 15) + mark('책 상태', 1 - w / 100);
  const pick = k => OPT[k].find(o => String(o[0]) === String(save[k]))[1]; $('sum').textContent = `${pick('rule')}, ${pick('open')}, ${pick('coin')} ${pick('n')}씩`; $('fix').hidden = !has || w < 10; $('fix').disabled = save.wallet < P.WEAR.fix; $('fix').textContent = `테이프로 고치기 ${won(P.WEAR.fix)}`;
  $('start').textContent = has ? '판 벌이기' : save.wallet >= b.price ? `${b.name} 사기 ${won(b.price)}` : `${won(b.price - save.wallet)} 더 모으면 살 수 있어요`; $('start').disabled = !has && save.wallet < b.price;
  $('opentip').textContent = save.open ? '넓어서 잘 안 떨어져요. 가운데 골 너머로는 힘이 약하게 가요' : '기본 판치기예요. 표지가 잘 튀어요'; $('ruletip').textContent = save.rule === 'sweep' ? '동전을 모두 숫자 면으로 만든 사람이 판돈을 다 가져가요' : '내가 넘긴 동전은 바로 내 것, 많이 딴 쪽이 이겨요';
}
$('title').textContent = NAME;
$('more').addEventListener('toggle', () => { if ($('more').open) $('more').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); });
document.querySelector('.books').innerHTML = P.BOOKS.map(b => `<label><input type="radio" name="book" value="${b.id}" aria-label="${b.name}"><span></span><em></em></label>`).join('');
document.querySelector('.hands').innerHTML = Object.entries(P.HANDS).map(([k, h]) => `<label><input type="radio" name="hand" value="${k}"><span>${h.name}</span></label>`).join('');
document.querySelector('.hands').addEventListener('change', e => { hand = save.hand = e.target.value; store(); showBand(); });
let look = save.book; // 구경 중인 책(아직 안 산 책일 수 있음)
for (const k in OPT) document.querySelector(`#f-${k} .seg`).innerHTML = OPT[k].map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}"><span>${t}</span></label>`).join('');
function paint() { P.BOOKS.forEach((b, i) => { covers[b.id] = cover(b); document.querySelectorAll('.books span')[i].replaceChildren(covers[b.id]); const L = document.querySelectorAll('.books label')[i], has = save.own.includes(b.id); L.classList.toggle('lock', !has); L.querySelector('em').textContent = has ? (b.plain ? '수능' : b.name.slice(-2)) : won(b.price); }); for (const k in coinMat) delete coinMat[k]; art = {}; setBook(mode === 'setup' ? look : save.book); }
$('setup').addEventListener('change', e => { const k = e.target.name, v = e.target.value; if (k === 'book') { look = v; if (save.own.includes(v)) save.book = v; } else save[k] = k === 'rule' ? v : +v; if (k === 'book' || k === 'open') setBook(look); store(); menu(); deal(P.layout(save.coin, save.n * 2, P.rng(3))); resize(); });
$('start').onclick = () => {
  if (save.own.includes(look)) return newMatch();
  const b = P.BOOKS.find(k => k.id === look); if (save.wallet < b.price) return;
  wake(); save.wallet -= b.price; save.own.push(look); save.book = look; store(); shout('새 책!'); tone(1200, .2, .1, 'triangle'); paint(); menu();
};
$('fix').onclick = () => { if (save.wallet < P.WEAR.fix) return; save.wallet -= P.WEAR.fix; save.wear[look] = 0; save.fixed[look] = (save.fixed[look] || 0) + 1; store(); paint(); menu(); };
$('again').onclick = newMatch; $('back').onclick = toSetup;
let quitArm = false;
function openMenu() { if ($('menu').open || mode === 'over' || mode === 'setup') return; if (mode === 'charge') cancel(); paused = true; quitArm = false; $('quit').textContent = '기권하기'; $('o-sound').checked = !save.mute; $('o-shake').checked = !save.calm; $('o-guide').checked = save.guide; $('menu').showModal(); }
$('pause').onclick = openMenu; $('resume').onclick = () => $('menu').close(); $('menu').addEventListener('close', () => { paused = false; showBand(); });
$('quit').onclick = () => { if (!quitArm) { quitArm = true; $('quit').textContent = '정말 기권할까요? 건 돈을 잃어요'; return; } $('menu').close(); token++; swing = null; teach = null; $('hide').hidden = true; finish(save.rival === FRIEND && who ? 1 : -1, Math.max(0, save.n - (save.rule === 'take' ? took[0] : 0)) * save.coin, '기권했다'); };
$('o-sound').onchange = e => { save.mute = !e.target.checked; store(); }; $('o-shake').onchange = e => { save.calm = !e.target.checked; store(); }; $('o-guide').onchange = e => { save.guide = e.target.checked; store(); };

/* ---------- 조작 ---------- */
const ray = new T3.Raycaster(), pt = new T3.Vector2(), plane = new T3.Plane(new T3.Vector3(0, 1, 0), 0), hitp = new T3.Vector3(); let drag = false;
function setAim(x, z) { aim.x = P.clamp(x, book.w / 2 - 1); aim.z = P.clamp(z, book.d / 2 - 1); }
function point(e) { pt.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(pt, cam); plane.constant = -topY; if (ray.ray.intersectPlane(plane, hitp)) { aimed = true; setAim(hitp.x, hitp.z); showBand(); } }
$('view').addEventListener('pointerdown', e => { if (mode !== 'aim') return; drag = true; $('view').setPointerCapture(e.pointerId); point(e); });
$('view').addEventListener('pointermove', e => { if (drag && mode === 'aim') point(e); });
for (const n of ['pointerup', 'pointercancel']) $('view').addEventListener(n, () => drag = false);
$('bend').addEventListener('input', () => { if (mode === 'aim') { setBend($('bend').value / 100); showBand(); } });
const gauge = () => { const t = ((performance.now() - charge0) / 1100) % 2; return t < 1 ? t : 2 - t; };
function down() { if (mode !== 'aim') return; wake(); mode = 'charge'; charge0 = performance.now(); hud(); }
function up() { if (mode !== 'charge') return; power = Math.max(.08, gauge()); $('last').hidden = false; $('last').style.left = `calc(${power * 100}% - 2px)`; strike(); }
const cancel = () => { if (mode === 'charge') { mode = 'aim'; hud(); } };
$('hit').addEventListener('pointerdown', e => { e.preventDefault(); $('hit').setPointerCapture(e.pointerId); down(); }); $('hit').addEventListener('pointerup', up); $('hit').addEventListener('pointercancel', cancel); $('hit').addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', cancel);
addEventListener('keydown', e => {
  if (paused) return; if (e.key === 'Escape') { e.preventDefault(); return openMenu(); } // 막지 않으면 같은 Esc가 창을 바로 닫음
  if (mode !== 'aim' && mode !== 'charge') return; const tag = e.target.id;
  if (e.code === 'Space' && tag !== 'pause' && e.target.name !== 'hand') { e.preventDefault(); if (!e.repeat) down(); }
  if (mode !== 'aim' || tag === 'bend' || e.target.name === 'hand') return;
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); aimed = true; setAim(aim.x + d[0] * .5, aim.z + d[1] * .5); showBand(); }
  if (e.code === 'KeyQ' || e.code === 'KeyE') { setBend(P.clamp(bend + (e.code === 'KeyQ' ? -.1 : .1), 1)); showBand(); }
});
addEventListener('keyup', e => { if (e.code === 'Space' && mode === 'charge') { e.preventDefault(); up(); } });

/* ---------- 화면 맞춤 ---------- */
const camAt = new T3.Vector3();
function resize() {
  const W = innerWidth, H = innerHeight; ren.setSize(W, H, false);
  const r = id => { const b = $(id).getBoundingClientRect(); return b; };
  let x0 = 0, y0 = 0, x1 = W, y1 = H; // 책이 보여야 하는 빈자리
  if (!$('setup').hidden) { const b = r('setup'); if (b.width < W * .9) x0 = b.right; else y1 = b.top; }
  else { y0 = document.querySelector('.top').getBoundingClientRect().bottom; const c = document.querySelector('.ctl').getBoundingClientRect(); if (c.left > W * .45) x1 = c.left; else y1 = c.top - 28; } // 28: 조작판 위에 붙는 안내 테이프
  const w = Math.max(80, x1 - x0), h = Math.max(80, y1 - y0); cam.aspect = W / H;
  const t = Math.tan(cam.fov * Math.PI / 360), need = Math.max((book.d * .88 + 5) / 2 / (t * h / H), (book.w + 4) / 2 / (t * cam.aspect * w / W) + 5);
  camAt.set(0, .86, .51).normalize().multiplyScalar(need); cam.position.copy(camAt); cam.lookAt(0, 0, 0);
  cam.setViewOffset(W, H, W / 2 - (x0 + x1) / 2, H / 2 - (y0 + y1) / 2, W, H); cam.updateProjectionMatrix();
}
addEventListener('resize', resize);

/* ---------- 매 화면 ---------- */
let lastT = performance.now(); const up3 = new T3.Vector3(0, 1, 0), nv = new T3.Vector3(), tilt = new T3.Quaternion();
function frame(now) {
  requestAnimationFrame(frame); const dt = paused ? 0 : Math.min(.04, (now - lastT) / 1000); lastT = now;
  timers = timers.filter(t => t.token === token); for (const t of [...timers]) { t.t -= dt; if (t.t <= 0 && !paused) { timers.splice(timers.indexOf(t), 1); if (t.token === token) t.fn(); } }
  if (teach !== null) { teach -= dt; $('hidet').style.transform = `scaleX(${Math.max(0, teach / TEACH)})`; if (teach <= 0) caught(); }
  bendNow += (bend - bendNow) * (1 - Math.exp(-dt * (mode === 'sim' ? 45 : 14)));
  if (wob) { wob.a *= Math.exp(-dt * 9); if (wob.a < .01) wob = null; }
  shapeBook(); drape();
  mark.visible = mode === 'aim' || mode === 'charge' || mode === 'ai';
  if (mode === 'sim') {
    if (slow > 0) slow -= dt; else { acc += dt; while (acc > 1 / 480) { P.step(coins, book, 1 / 480, clink); acc -= 1 / 480; } }
    if (slow <= 0 && !P.busy(coins)) resolve();
  }
  // 동전
  coins.forEach((c, i) => {
    const m = meshes[i]; m.quaternion.set(...c.q); let y = topY + c.p[1];
    if (!c.off && c.rest) { y += bendH(c.p[0], c.p[2]); const s = (bendH(c.p[0] + .4, c.p[2]) - bendH(c.p[0] - .4, c.p[2])) / .8; nv.set(-s, 1, 0).normalize(); m.quaternion.premultiply(tilt.setFromUnitVectors(up3, nv)); }
    m.position.set(c.p[0], y, c.p[2]);
  });
  // 손
  const g = mode === 'charge' ? gauge() : 0; $('fill').style.transform = `scaleX(${mode === 'charge' ? g : mode === 'swing' && human(who) ? power : 0})`;
  hands.forEach((h, k) => {
    const s = k && save.rival !== FRIEND ? -1 : 1, act = who === k && mode !== 'setup' && mode !== 'over'; let x = aim.x + s * 5, y = topY + 6, z = Math.max(aim.z * s + 13, 13) * s, rx = -.35, sp = 10;
    if (!act) { x = s * 9; y = 9; z = s * 34; sp = 5; }
    else if (mode === 'charge') { y += 2 + g * 5; rx = .1 + g * .5; }
    else if (mode === 'swing') { const t = swing.t; if (t < .12) { x = aim.x; z = aim.z + s * 2; y = topY + 13; rx = .5; sp = 22; } else { x = aim.x; z = aim.z; y = topY + .05; rx = 0; sp = 48; } }
    else if (mode === 'sim') { x = aim.x; z = aim.z; y = topY + .05; rx = 0; sp = 40; }
    else if (mode === 'wait') { y += 4; z += s * 12; sp = 6; }
    h.visible = mode !== 'setup' && (act || Math.abs(h.position.z) < 30);
    const e = 1 - Math.exp(-dt * sp); h.position.x += (x - h.position.x) * e; h.position.y += (y - h.position.y) * e; h.position.z += (z - h.position.z) * e; h.rotation.order = 'YXZ'; h.rotation.x += (rx - h.rotation.x) * e;
    const down = act && ['aim', 'charge', 'swing', 'sim', 'ai'].includes(mode) ? hand : 'palm', q = 1 - Math.exp(-dt * 16); h.rotation.z += ((down === 'blade' ? -1.35 : 0) - h.rotation.z) * q; h.userData.f.forEach((f, i) => { if (i < 4) f.rotation.x += ((down === 'cup' ? -.42 : 0) - f.rotation.x) * q; }); if (down === 'cup' && rx === 0) h.position.y += (topY + .9 - h.position.y) * e;
  });
  if (mode === 'swing') { swing.t += dt; if (swing.t > .2) { const h = hands[who]; h.position.set(aim.x, topY + .05, aim.z); h.rotation.x = 0; swing = null; impact(); } }
  for (let i = dust.length; i--;) { const d = dust[i], u = d.userData; u.t += dt; for (let k = 0; k < 3; k++) u.v[k] *= Math.exp(-dt * 4); d.position.x += u.v[0] * dt; d.position.y += u.v[1] * dt; d.position.z += u.v[2] * dt; d.material.opacity = Math.max(0, .8 - u.t * 1.6); if (u.t > .5) { scene.remove(d); d.material.dispose(); dust.splice(i, 1); } }
  shake *= Math.exp(-dt * 11); cam.position.set(camAt.x + Math.sin(now * .09) * shake, camAt.y + Math.cos(now * .11) * shake, camAt.z);
  ren.render(scene, cam);
}
paint(); toSetup(); requestAnimationFrame(frame);
if (document.fonts) Promise.all([document.fonts.load('40px "Do Hyeon"', '파'), document.fonts.load('40px "Nanum Pen Script"', '파')]).then(f => { if (f[0].length) { paint(); deal(mode === 'setup' ? P.layout(save.coin, save.n * 2, P.rng(3)) : coins); resize(); } }).catch(() => {});
window.panohmino = { state: () => ({ mode, who, look, own: save.own, wear: save.wear, wins: save.wins, took: [...took], turns, wallet: save.wallet, back: coins.filter(P.isBack).length, coins: coins.map(c => [c.p[0], c.p[2], P.isBack(c)]) }), screen: (x, z) => { const v = new T3.Vector3(x, topY, z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; } }; // 자동 시험용(읽기만)
}
