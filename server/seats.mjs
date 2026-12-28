// 방 서버 자리 시험(설치 없이 node로): Cloudflare 부분을 흉내 내고 room.js의 Room만 돌려 본다. npm test에 들어 있다
import fs from 'node:fs'; import assert from 'node:assert';
const src = fs.readFileSync(new URL('./room.js', import.meta.url), 'utf8').replace(/^import .*cloudflare:workers.*$/m, 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
class WS { constructor() { this.readyState = 0; this.got = []; this.att = null; } accept() { this.readyState = 1; } send(s) { if (this.readyState === 1) this.got.push(JSON.parse(s)); } close(c, why) { this.readyState = 3; this.why = why; } serializeAttachment(a) { this.att = a; } deserializeAttachment() { return this.att; } }
let made = null; globalThis.WebSocketPair = class { constructor() { made = [new WS(), new WS()]; return made; } }; globalThis.WebSocketRequestResponsePair = class {};
globalThis.Response = class { constructor(b, o) { this.o = o; } };
const { Room } = await import('data:text/javascript,' + encodeURIComponent(src));
const store = new Map(), list = [], ctx = {
  storage: { get: async k => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, deleteAll: async () => store.clear(), setAlarm: async () => {}, deleteAlarm: async () => {} },
  setWebSocketAutoResponse() {}, acceptWebSocket(ws, tags) { ws.accept(); ws.tags = tags; list.push(ws); }, getWebSockets(t) { return list.filter(w => w.readyState === 1 || w.readyState === 0 ? !t || w.tags[0] === t : false); }, getTags(ws) { return ws.tags; }
};
const room = new Room(ctx, {});
const join = async (id, make) => { await room.fetch({ url: `http://x/room/12345?id=${id}${make ? '&make=1' : ''}` }); const ws = made[1]; if (ws.readyState !== 1) return { why: ws.why }; return ws; };
const say = (ws, o) => room.webSocketMessage(ws, JSON.stringify(o)), last = (ws, t) => ws.got.filter(m => m.t === t).at(-1), clear = (...w) => w.forEach(k => { k.got = []; });
const drop = async ws => { ws.readyState = 3; await room.webSocketClose(ws); };
const id = c => c.repeat(8);

assert.equal((await join(id('b'))).why, 'none', '없는 방');
const a = await join(id('a'), 1); assert.deepEqual(a.got[0], { t: 'in', seat: 0, host: true, on: [1] });
assert.equal((await join(id('b'), 1)).why, 'taken', '이미 있는 방 번호');
const b = await join(id('b')), c = await join(id('c')), d = await join(id('d'));
assert.deepEqual(d.got[0], { t: 'in', seat: 3, host: false, on: [1, 1, 1, 1] }); assert.deepEqual(last(a, 'peer'), { t: 'peer', seat: 3, on: true });
assert.equal((await join(id('e'))).why, 'full', '다섯 번째 사람');
clear(a, b, c, d); await say(b, { t: 'x', n: 1 }); assert.deepEqual(a.got[0], { t: 'x', n: 1, from: 1 }); assert(c.got.length && d.got.length && !b.got.length, '모두에게, 나는 빼고');
clear(a, b, c, d); await say(c, { t: 'y', to: 0, from: 3 }); assert.deepEqual(a.got[0], { t: 'y', to: 0, from: 2 }, '보낸 자리는 서버가 붙인다'); assert(!b.got.length && !d.got.length, 'to는 그 자리에만');
clear(a, b, c, d); await say(c, { t: 'y', to: 2 }); await say(c, { t: 'y', to: 9 }); assert(!a.got.length && !b.got.length, '나나 없는 자리에 보낸 건 버림');
await drop(b); assert.deepEqual(last(a, 'peer'), { t: 'peer', seat: 1, on: false });
const b2 = await join(id('b')); assert.deepEqual(b2.got[0], { t: 'in', seat: 1, host: false, on: [1, 1, 1, 1] }, '같은 자리로 다시');
const b3 = await join(id('b')); assert.equal(b2.why, 'moved'); assert.equal(b3.got[0].seat, 1);
clear(a, c, d); await drop(b2); assert(!a.got.some(m => m.t === 'peer'), '옮긴 연결 때문에 나갔다고 알리지 않음');
clear(a, c, d); await room.webSocketMessage(b3, '{"t":"leave"}'); assert.deepEqual(last(a, 'peer'), { t: 'peer', seat: 1, on: false, left: true }); assert(!c.got.some(m => m.t === 'gone'), '한 명이 나가도 방은 그대로');
const e = await join(id('e')); assert.equal(e.got[0].seat, 1, '빈자리에 앉음'); assert.deepEqual(e.got[0].on, [1, 1, 1, 1]);
for (const w of [a, c, d, e]) await room.webSocketMessage(w, '{"t":"leave"}'); assert.equal((await join(id('f'))).why, 'none', '다 나가면 방이 사라짐');
console.log('방 자리 통과');
