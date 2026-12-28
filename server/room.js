// 방 코드 대결: 같은 방의 최대 네 사람에게 쪽지를 전해 주기만 한다. 돈·이름·기록은 저장하지 않는다.
// 주소: wss://서버/room/12345?id=<이 화면만의 임의 값>&make=1(방 만들 때만)
// 자리 번호(0~3)는 들어온 순서. 나간 자리는 비워 두고 다음에 온 사람이 앉는다. 쪽지에는 보낸 자리(from)를 서버가 붙이고, to가 있으면 그 자리에만 준다
import { DurableObject } from 'cloudflare:workers';
const MAX = 6000, RATE = 40, EMPTY = 120000, SEATS = 4; // 쪽지 글자 수, 1초에 받는 수, 빈 방을 지우기까지(ms), 정원
export default {
  async fetch(req, env) {
    const u = new URL(req.url), code = /^\/room\/(\d{5})$/.exec(u.pathname)?.[1];
    if (!code) return new Response('없는 주소예요', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    const from = req.headers.get('Origin') || ''; // 이 게임 화면에서 온 것만. ORIGINS는 시험할 때만 쓴다
    if (from !== u.origin && !(env.ORIGINS || '').split(',').filter(Boolean).includes(from)) return new Response('forbidden', { status: 403 });
    if (!/^[\w-]{8,64}$/.test(u.searchParams.get('id') || '')) return new Response('bad id', { status: 400 });
    return env.ROOM.getByName(code).fetch(req);
  }
};
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } // 방을 깨우지 않고 답한다
  async load() { return this.seats || (this.seats = (await this.ctx.storage.get('seats')) || []); } // 잠들었다 깨면 메모리가 비어 저장소에서 다시 읽는다
  async keep(seats) { while (seats.length && !seats.at(-1)) seats.pop(); if (seats.length) { this.seats = seats; await this.ctx.storage.put('seats', seats); } else { this.seats = null; await this.ctx.storage.deleteAll(); } }
  live(id) { return !!id && this.ctx.getWebSockets(id).some(o => o.readyState === 1 && !o.deserializeAttachment()?.old); }
  async fetch(req) {
    const q = new URL(req.url).searchParams, id = q.get('id'), [client, ws] = Object.values(new WebSocketPair()), seats = [...(await this.load())];
    const no = why => { ws.accept(); ws.close(4000, why); return new Response(null, { status: 101, webSocket: client }); }; // 브라우저는 거절 이유를 닫힘 코드로만 볼 수 있다
    if (!seats.includes(id)) {
      const n = seats.filter(Boolean).length; if (q.get('make') ? n : !n) return no(n ? 'taken' : 'none');
      let k = seats.indexOf(null); if (k < 0) { if (seats.length >= SEATS) return no('full'); k = seats.length; }
      seats[k] = id; await this.keep(seats);
    }
    for (const o of this.ctx.getWebSockets(id)) { o.serializeAttachment({ old: true }); o.send('{"t":"moved"}'); o.close(4000, 'moved'); } // 같은 사람이 다시 들어오면 옛 연결은 닫는다(닫힘은 늦게 전해질 수 있어 쪽지로 먼저 알린다)
    this.ctx.acceptWebSocket(ws, [id]); await this.ctx.storage.deleteAlarm();
    const me = seats.indexOf(id), on = seats.map((s, i) => i === me || this.live(s) ? 1 : 0);
    ws.send(JSON.stringify({ t: 'in', seat: me, host: seats.findIndex(Boolean) === me, on })); this.tell(ws, { t: 'peer', seat: me, on: true });
    return new Response(null, { status: 101, webSocket: client });
  }
  others(ws) { const me = this.ctx.getTags(ws)[0]; return this.ctx.getWebSockets().filter(o => o !== ws && o.readyState === 1 && this.ctx.getTags(o)[0] !== me); }
  tell(ws, o) { const s = JSON.stringify(o); for (const k of this.others(ws)) k.send(s); }
  async webSocketMessage(ws, m) {
    if (typeof m !== 'string' || m.length > MAX) return ws.close(4000, 'big');
    const s = Date.now() / 1000 | 0; this.rate = this.rate || new Map(); const r = this.rate.get(ws); if (!r || r[0] !== s) this.rate.set(ws, [s, 1]); else if (++r[1] > RATE) return ws.close(4000, 'fast');
    if (m === '{"t":"leave"}') return this.leave(ws);
    let o; try { o = JSON.parse(m); } catch (e) { return; } if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    const seats = await this.load(), from = seats.indexOf(this.ctx.getTags(ws)[0]); if (from < 0) return;
    o.from = from; const to = 'to' in o ? (Number.isInteger(o.to) && o.to !== from && seats[o.to]) || '' : null; if (to === '') return; // 빈 자리나 나에게 보낸 쪽지는 버린다
    const t = JSON.stringify(o); for (const k of this.others(ws)) if (!to || this.ctx.getTags(k)[0] === to) k.send(t);
  }
  async leave(ws) { // 스스로 나가면 내 자리만 비운다. 마지막 사람이 나가면 방이 사라진다
    const id = this.ctx.getTags(ws)[0], seats = [...(await this.load())], k = seats.indexOf(id);
    for (const o of this.ctx.getWebSockets(id)) o.serializeAttachment({ old: true });
    if (k >= 0) { seats[k] = null; this.tell(ws, { t: 'peer', seat: k, on: false, left: true }); await this.keep(seats); }
    ws.close(1000, 'bye');
  }
  async webSocketClose(ws) {
    if (!ws.deserializeAttachment()?.old) { const k = (await this.load()).indexOf(this.ctx.getTags(ws)[0]); if (k >= 0) this.tell(ws, { t: 'peer', seat: k, on: false }); }
    if (!this.ctx.getWebSockets().some(o => o !== ws && o.readyState === 1)) await this.ctx.storage.setAlarm(Date.now() + EMPTY);
  }
  webSocketError(ws) { return this.webSocketClose(ws); }
  async alarm() { if (!this.ctx.getWebSockets().some(o => o.readyState === 1)) { this.seats = null; await this.ctx.storage.deleteAll(); } }
}
