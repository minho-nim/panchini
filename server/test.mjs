// 방 서버 시험. 먼저 맨 위 폴더에서: npx wrangler dev --port 8787 --var ORIGINS:http://localhost:5188
import assert from 'node:assert';
const base = 'ws://localhost:8787/room/', code = String(10000 + Math.random() * 89999 | 0);
const join = (id, extra = '', origin = 'http://localhost:5188', room = code) => new Promise(done => { // 받은 쪽지를 차례로 모은다
  const ws = new WebSocket(`${base}${room}?id=${id}${extra}`, { headers: { Origin: origin } }), got = []; ws.got = got;
  ws.next = async t => { for (let i = 0; i < 100; i++) { const k = got.findIndex(m => m.t === t); if (k >= 0) return got.splice(k, 1)[0]; await new Promise(r => setTimeout(r, 20)); } throw Error('안 옴: ' + t + ' ' + JSON.stringify(got)); };
  ws.onmessage = e => { got.push(JSON.parse(e.data)); if (got.at(-1).t === 'in') done(ws); }; ws.onclose = e => { got.push({ t: 'closed', why: e.reason }); done(ws); }; ws.onerror = () => {};
});
const web = p => fetch('http://localhost:8787' + p); // 게임 화면도 같은 주소에서
assert.match(await (await web('/')).text(), /판치니/); for (const p of ['/game.js', '/img/seat-1.webp', '/fonts/gothic.woff2']) assert.equal((await web(p)).status, 200, p);
for (const p of ['/server/room.js', '/wrangler.jsonc', '/README.md', '/.git/config', '/room/1']) assert.equal((await web(p)).status, 404, p + ' 는 보이면 안 됨');
const A = 'aaaaaaaa-1', B = 'bbbbbbbb-1';
assert.equal((await (await join(B)).next('closed')).why, 'none', '없는 방');
const a = await join(A, '&make=1'); assert.deepEqual(await a.next('in'), { t: 'in', host: true, peer: false });
assert.equal((await (await join(B, '&make=1')).next('closed')).why, 'taken', '이미 있는 방 번호');
let b = await join(B); assert.deepEqual(await b.next('in'), { t: 'in', host: false, peer: true }); assert.equal((await a.next('peer')).on, true);
assert.equal((await (await join('cccccccc-1')).next('closed')).why, 'full', '세 번째 사람');
assert.notEqual((await (await join('dddddddd-1', '', 'https://evil.example')).next('closed')).why, 'full', '다른 사이트는 방까지 못 감');
assert.equal((await (await join('dddddddd-2', '', 'http://localhost:8787')).next('closed')).why, 'full', '같은 주소에서는 방까지 감');
a.send('{"t":"x","n":1}'); assert.equal((await b.next('x')).n, 1); b.send('{"t":"y"}'); await a.next('y'); assert(!a.got.length, '내 쪽지는 나에게 안 옴');
b.close(); assert.equal((await a.next('peer')).on, false); b = await join(B); assert.equal((await a.next('peer')).on, true, '끊겼다 다시 들어옴');
const b2 = await join(B); await b.next('moved'); await a.next('peer'); await new Promise(r => setTimeout(r, 200)); assert(!a.got.some(m => m.on === false), '옮긴 연결 때문에 나갔다고 알리지 않음');
b2.send(JSON.stringify({ t: 'x', s: 'x'.repeat(7000) })); assert.equal((await b2.next('closed')).why, 'big');
const b3 = await join(B); for (let i = 0; i < 90; i++) b3.send('{"t":"z"}'); assert.equal((await b3.next('closed')).why, 'fast', '너무 많이 보내면 끊음');
const b4 = await join(B); a.send('{"t":"leave"}'); await b4.next('gone'); await new Promise(r => setTimeout(r, 200)); assert.equal((await (await join(B)).next('closed')).why, 'none', '나가면 방이 사라짐');
console.log('방 서버 통과'); process.exit(0);
