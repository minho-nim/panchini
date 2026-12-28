// 판치니 화면·조작·소리·차례. 물리와 숫자는 sim.js
{
const NAME = '판치니'; // 게임 이름은 여기와 index.html의 title
const P = window.Pan, $ = id => document.getElementById(id), rand = P.rng(Date.now());
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const won = n => n.toLocaleString('ko-KR') + '원';

const SERVER = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'ws://localhost:8787' : ''; // 방 서버 주소. 비어 있으면 '준비 중'(README의 '방 서버 올리기')
const N = { on: false, busy: false, peer: false, host: false, code: '', money: 0, tip: '', mid: 0, offer: null, ask: null, last: null, queue: null, play: null, wait: 0 }, net = window.PanNet(SERVER, m => onNet(m)); // 방 상태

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
const human = w => w === 0 || duo();
if (!P.COINS[save.coin]) save.coin = 100;
if (!P.RIVALS[save.rival]) save.rival = 0;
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
  g.font = `${b.name.length > 3 ? 84 : 150}px ${F}`; const o = b.id === 'dict' ? 26 : 0; g.fillText(b.name, 40 + o, 62 + o); g.font = `34px ${F}`; g.fillText('초등학교 5-2', 44 + o, 28 + o); }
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
const wood = desk(); document.documentElement.style.setProperty('--desk', `url(${wood.toDataURL('image/jpeg', .7)})`); // 조작판도 같은 책상
const deskTex = tex(wood); deskTex.wrapS = deskTex.wrapT = T3.MirroredRepeatWrapping; deskTex.repeat.set(2.4, 2.4); deskTex.offset.set(.3, .3);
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
  book = P.prep(id, G.open, G.wear[id]); topY = book.h;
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
  const t = tex(cv(256, 384, (g) => { g.lineCap = 'round'; for (const [c, e] of [['#fff', 7], ['#d3202f', 0]]) { g.fillStyle = g.strokeStyle = c; g.beginPath(); g.ellipse(128, 262, 74 + e, 82 + e, 0, 0, 7); g.fill(); for (const [x, y, X, Y, w] of [[76, 200, 58, 82, 36], [112, 190, 106, 40, 38], [148, 190, 152, 50, 38], [180, 206, 200, 104, 32], [70, 290, 22, 206, 40]]) { g.lineWidth = w + e * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); } } })); // 흰 테: 빨간 책에서도 보이게
  const g = new T3.PlaneGeometry(2, 2, 8, 8); g.rotateX(-Math.PI / 2);
  const m = new T3.Mesh(g, new T3.MeshBasicMaterial({ map: t, transparent: true, opacity: .6, depthWrite: false })); m.userData.base = Float32Array.from(g.attributes.position.array); scene.add(m); return m;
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
function chips() {
  const b = coins.filter(P.isBack).length;
  $('chips').className = coins.length > 6 ? 'many lots' : coins.length > 4 ? 'many' : ''; $('chips').innerHTML = coins.map(c => `<i${P.isBack(c) ? ' class="up"' : ''} style="background-image:url(${coinPic(c.val, P.isBack(c))})"></i>`).join(''); $('chips').setAttribute('aria-label', `동전 ${coins.length}개 중 ${b}개 넘어감`);
  $('pot').textContent = `판돈 ${won(coins.length * G.coin)}`; const over = mode === 'over'; [0, 1].forEach(w => $('m' + w).textContent = won(purse(w) - (over ? 0 : G.coin * (G.n - took[w])))); $('k1').textContent = rivalName().split(' ').pop();
}
function hud() {
  const mine = who === 0, s = G.rule === 'take' ? ` ${took[0]} : ${took[1]}` : '';
  $('turn').textContent = (mine ? '내 차례' : rivalName().split(' ').pop() + ' 차례') + s; $('turn').className = mine ? '' : 'foe';
  const on = mode === 'aim' || mode === 'charge'; $('hit').disabled = $('bend').disabled = !on; for (const i of document.querySelectorAll('[name=hand]')) { i.disabled = !on; i.checked = i.value === hand; } document.querySelector('.ctl').classList.toggle('off', !human(who));
  $('hitt').textContent = !human(who) ? rivalName() + (isNet() ? ' 차례' : ' 생각 중') : mode === 'charge' ? '지금 놓기!' : '꾹 눌렀다 놓기'; chips();
}
function newMatch(s) { // s: 방 대결에서 약속한 값(cfg, seed, first)
  G = s ? s.cfg : save; token++; wake(); $('setup').hidden = $('over').hidden = true; $('hud').hidden = false; mode = 'wait'; took = [0, 0]; turns = 0; taught = false; $('hide').hidden = true; teach = null; swing = null; paint(); hands[1].rotation.y = duo() ? 0 : Math.PI; if (s) who = s.first; else { who = first; first = 1 - first; }
  deal(P.layout(G.coin, G.n * 2, s ? P.rng(s.seed) : rand)); setBend(0); $('last').hidden = true; resize(); begin();
}
function setBend(v) { bend = v; $('bend').value = Math.round(v * 100); $('bendv').textContent = v > .04 ? `볼록 ${Math.round(v * 100)}` : v < -.04 ? `오목 ${Math.round(-v * 100)}` : '책 구부리기'; }
function begin() {
  turns++; setBend(0); power = 0; if (human(who)) hand = save.hand;
  if (human(who)) { mode = 'aim'; if (solo() && !taught && turns > 1 && rand() < .16) later(900 + rand() * 1500, teacher); aimed = turns > 2 && !duo(); band = null; $('hint').textContent = ''; hud(); coach(); showBand(); return; }
  if (isNet()) { mode = 'ai'; $('hint').textContent = N.peer ? '' : WAIT; hud(); if (N.queue && N.queue.k === turns) playShot(N.queue); return; }
  mode = 'ai'; $('hint').textContent = turns < 3 ? `“${P.RIVALS[save.rival].say}”` : ''; hud();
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
  againText(); $('over').hidden = false; $($('again').disabled ? 'back' : 'again').focus();
}
function againText() { const s = G.coin * G.n, poor = s > purse(0) || s > purse(1), wait = isNet() && (N.offer || !N.peer); $('again').disabled = poor || !!wait; $('again').hidden = poor; $('back').className = poor ? 'go' : ''; $('back').textContent = poor ? '판돈 다시 정하기' : '다시 고르기'; $('again').textContent = !wait ? `${won(s)} 걸고 한 판 더` : N.offer ? '친구 대답 기다리는 중' : '친구가 없어요'; }
function toSetup() { token++; mode = 'setup'; G = save; teach = null; $('hide').hidden = true; paint(); $('over').hidden = $('hud').hidden = true; $('setup').hidden = false; wob = null; swing = null; setBend(0); deal(P.layout(save.coin, save.n * 2, P.rng(3))); menu(); resize(); }

/* ---------- 고르기 화면 ---------- */
const OPT = { with: [['solo', '혼자'], ['pal', '친구랑']], way: [['duo', '한 폰으로 같이'], ['net', '각자 폰으로']], rival: P.RIVALS.map((r, i) => [i, r.name]) };
const STAKE = [[100, 1], [100, 2], [100, 3], [500, 1], [500, 2], [500, 3]]; // 거는 동전과 개수
function menu() {
  let tip = ''; if (solo()) { if (save.wallet < 100) { save.wallet += 500; tip = '심부름값 500원을 받았어요. '; } save.rw = save.rw.map((v, i) => v < 100 ? P.RIVALS[i].purse : v); } // 다 털린 상대는 돈을 채워 온다
  else for (const k of duo() ? ['fw', 'fw2'] : ['fw']) if (save[k] < 100) { save[k] = 2000; tip = `${k === 'fw' ? '나는' : '친구는'} 용돈 2,000원을 새로 받았어요. `; if (isNet()) net.send({ t: 'money', money: save.fw }); }
  const lim = Math.min(purse(0), isNet() && !(N.peer && N.money >= 100) ? Infinity : purse(1)); while (save.coin * save.n > lim && (save.n > 1 || save.coin > 100)) { if (save.n > 1) save.n--; else save.coin = 100; } store(); const s = won(save.coin * save.n);
  $('walletk').textContent = duo() ? '나 ' : '내 돈 '; $('wallet').textContent = won(purse(0)) + (duo() ? `, 친구 ${won(save.fw2)}` : '');
  for (const k in OPT) for (const i of document.querySelectorAll(`[name=${k}]`)) { i.checked = i.value === String(k === 'with' ? (solo() ? 'solo' : 'pal') : save[k]); if (k === 'rival') i.nextElementSibling.lastElementChild.textContent = won(save.rw[i.value]); }
  $('f-rival').hidden = !solo(); $('f-way').hidden = solo(); $('f-room').hidden = !isNet(); roomView();
  const at = STAKE.findIndex(v => v[0] === save.coin && v[1] === save.n); $('less').disabled = at < 1; $('more').disabled = at > 4 || STAKE[at + 1][0] * STAKE[at + 1][1] > lim;
  $('stake').textContent = s; $('stack').innerHTML = `<i style="background-image:url(${coinPic(save.coin, false)})"></i>`.repeat(save.n);
  const b = P.BOOKS.find(k => k.id === look), has = save.own.includes(look), w = Math.round((save.wear[look] || 0) * 100);
  $('booktip').textContent = b.tip; $('price').hidden = has; $('price').textContent = won(b.price);
  $('fix').hidden = !solo() || !has || w < 10; $('fix').disabled = save.wallet < P.WEAR.fix; $('fix').textContent = `낡았다. 테이프 ${won(P.WEAR.fix)}`;
  $('rule').textContent = save.rule === 'sweep' ? '싹쓸이' : '따먹기'; $('open').textContent = save.open ? '책 펼침' : '책 덮음'; $('ruletip').textContent = tip || (save.rule === 'sweep' ? '다 뒤집은 사람이 전부 가져감' : '내가 뒤집은 건 내 것');
  if (!solo() && !has) { $('start').textContent = '혼자 할 때 살 수 있어요'; $('start').disabled = true; } else if (isNet()) { $('start').disabled = !N.peer || N.money < 100 || !!N.offer; $('start').textContent = !N.on ? '방에 들어가면 시작해요' : !N.peer ? '친구를 기다리는 중' : N.offer ? '친구 대답 기다리는 중' : `${s} 걸자고 하기`; }
  else { $('start').textContent = has ? `${s} 걸고 시작` : save.wallet >= b.price ? `${b.name} 사기 ${won(b.price)}` : `${won(b.price - save.wallet)} 모자라요`; $('start').disabled = !has && save.wallet < b.price; }
}
$('title').textContent = NAME;
document.querySelector('.hands').innerHTML = Object.entries(P.HANDS).map(([k, h]) => `<label><input type="radio" name="hand" value="${k}"><span>${h.name}</span></label>`).join('');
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
  if (save.own.includes(look)) return isNet() ? offer({ book: save.book, open: save.open, rule: save.rule, coin: save.coin, n: save.n, wear: save.wear[save.book] || 0 }) : newMatch();
  const b = P.BOOKS.find(k => k.id === look); if (save.wallet < b.price) return;
  wake(); save.wallet -= b.price; save.own.push(look); save.book = look; store(); shout('새 책!'); tone(1200, .2, .1, 'triangle'); paint(); menu();
};
$('fix').onclick = () => { if (save.wallet < P.WEAR.fix) return; save.wallet -= P.WEAR.fix; save.wear[look] = 0; save.fixed[look] = (save.fixed[look] || 0) + 1; store(); paint(); menu(); };
$('again').onclick = () => isNet() ? offer({ book: G.book, open: G.open, rule: G.rule, coin: G.coin, n: G.n, wear: G.wear[G.book] }) : newMatch(); $('back').onclick = toSetup;
let quitArm = false;
function openMenu() { if ($('menu').open || mode === 'over' || mode === 'setup') return; if (mode === 'charge') cancel(); paused = true; quitArm = false; $('quit').textContent = '기권하기'; $('o-sound').checked = !save.mute; $('o-shake').checked = !save.calm; $('o-guide').checked = save.guide; $('menu').showModal(); }
$('pause').onclick = openMenu; $('resume').onclick = () => $('menu').close(); $('menu').addEventListener('close', () => { paused = false; showBand(); });
$('quit').onclick = () => { if (!quitArm) { quitArm = true; $('quit').textContent = '정말 기권할까요? 건 돈을 잃어요'; return; } $('menu').close(); token++; swing = null; teach = null; $('hide').hidden = true; if (isNet()) { if (!N.peer) return finish(0, 0, '판을 접었다'); net.send({ t: 'quit' }); } const w = duo() ? who : 0; finish(w ? 1 : -1, left(w), w ? '친구가 기권했다' : '기권했다'); };

/* ---------- 방 코드 대결 ---------- */
const WAIT = '친구 연결이 끊겼어요. 1분만 기다려 봐요', GONE = { none: '그런 방이 없어요. 번호를 다시 봐요', full: '이미 두 명이 있는 방이에요', gone: '친구가 방에서 나갔어요', net: '연결하지 못했어요. 잠시 뒤 다시 해 봐요' };
const playing = () => mode !== 'setup' && mode !== 'over';
const say = t => { N.tip = t; if (mode === 'over') { if (t) $('om').textContent = t; againText(); } if (mode === 'setup') menu(); };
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
  if (m.t === 'in') { Object.assign(N, { on: true, busy: false, host: m.host, code: m.code, peer: m.peer, tip: '' }); if (!playing()) N.money = 0; if (m.peer) hello(); if (playing()) { if (m.peer) back(); } else say(''); }
  else if (m.t === 'peer') { N.peer = m.on === true; if (N.peer) { hello(); if (playing()) back(); else say(''); } else lost(); }
  else if (m.t === 'down') { N.peer = false; lost(); }
  else if (m.t === 'end') { Object.assign(N, { on: false, busy: false, peer: false, offer: null }); clearTimeout(N.wait); closeAsk(); stop('친구가 나갔다'); say(GONE[m.why] || (m.why ? GONE.net : '')); }
  else if (m.t === 'hi' && okMoney(m.money)) { if (playing()) { if (m.mid !== N.mid) stop('친구가 판을 떠났다'); else if (N.last) net.send(N.last); } if (!playing()) { N.money = m.money; say(N.tip); } }
  else if (m.t === 'money' && okMoney(m.money)) { if (!playing()) { N.money = m.money; say(N.tip); } }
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
  if (!$('setup').hidden) { const b = document.querySelector('.low').getBoundingClientRect(); if (b.width < W * .9) x0 = b.right; else { y0 = document.querySelector('#setup header').getBoundingClientRect().bottom; y1 = b.top; } const S = $('setup').style; S.setProperty('--x0', x0 + 'px'); S.setProperty('--y', (y0 + y1) / 2 + 'px'); }
  else { y0 = document.querySelector('.top').getBoundingClientRect().bottom; const c = document.querySelector('.ctl').getBoundingClientRect(); if (c.left > W * .45) x1 = c.left; else y1 = c.top - 28; } // 28: 조작판 위 안내 글씨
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
  shapeBook(); drape(); sendAim(now);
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
    const down = act && ['aim', 'charge', 'swing', 'sim', 'ai'].includes(mode) ? hand : 'palm', q = 1 - Math.exp(-dt * 16); h.rotation.z += ((down === 'blade' ? -1.35 : 0) - h.rotation.z) * q; h.userData.f.forEach((f, i) => { if (i < 4) f.rotation.x += ((down === 'cup' ? -.42 : 0) - f.rotation.x) * q; }); if (down === 'cup' && rx === 0) h.position.y += (topY + .9 - h.position.y) * e;
  });
  if (mode === 'swing') { swing.t += dt; if (swing.t > .2) { const h = hands[who]; h.position.set(aim.x, topY + .05, aim.z); h.rotation.x = 0; swing = null; impact(); } }
  for (let i = dust.length; i--;) { const d = dust[i], u = d.userData; u.t += dt; for (let k = 0; k < 3; k++) u.v[k] *= Math.exp(-dt * 4); d.position.x += u.v[0] * dt; d.position.y += u.v[1] * dt; d.position.z += u.v[2] * dt; d.material.opacity = Math.max(0, .8 - u.t * 1.6); if (u.t > .5) { scene.remove(d); d.material.dispose(); dust.splice(i, 1); } }
  shake *= Math.exp(-dt * 11); cam.position.set(camAt.x + Math.sin(now * .09) * shake, camAt.y + Math.cos(now * .11) * shake, camAt.z);
  ren.render(scene, cam);
}
const inv = new URLSearchParams(location.search).get('room') || net.last(); if (inv) { history.replaceState(null, '', location.pathname); if (SERVER && /^\d{5}$/.test(inv)) { save.mode = save.way = 'net'; N.busy = true; net.join(inv); } } // 친구가 보낸 링크, 또는 새로고침 전 방
paint(); toSetup(); requestAnimationFrame(frame);
Promise.all([...(document.fonts ? [document.fonts.load('40px "Do Hyeon"', '파'), document.fonts.load('40px "Nanum Pen Script"', '파')].map(p => p.catch(() => {})) : [])]).then(() => { paint(); deal(mode === 'setup' ? P.layout(save.coin, save.n * 2, P.rng(3)) : coins); if (mode !== 'setup') chips(); resize(); }).catch(() => {});
window.panchini = { state: () => ({ mode, who, look, own: save.own, wear: save.wear, wins: save.wins, took: [...took], turns, wallet: save.wallet, money: [purse(0), purse(1)], net: { on: N.on, peer: N.peer, code: N.code }, back: coins.filter(P.isBack).length, coins: coins.map(c => [c.p[0], c.p[2], P.isBack(c)]) }), screen: (x, z) => { const v = new T3.Vector3(x, topY, z).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; } }; // 자동 시험용(읽기만)
}
