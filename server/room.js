// 방 코드 대결: 같은 방의 두 사람에게 쪽지를 전해 주기만 한다. 돈·이름·기록은 저장하지 않는다.
// 주소: wss://서버/room/12345?id=<이 화면만의 임의 값>&make=1(방 만들 때만)
import { DurableObject } from 'cloudflare:workers';
const MAX = 6000, RATE = 40, EMPTY = 120000; // 쪽지 글자 수, 1초에 받는 수, 빈 방을 지우기까지(ms)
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
  async fetch(req) {
    const q = new URL(req.url).searchParams, id = q.get('id'), [client, ws] = Object.values(new WebSocketPair()), seats = (await this.ctx.storage.get('seats')) || [];
    const no = why => { ws.accept(); ws.close(4000, why); return new Response(null, { status: 101, webSocket: client }); }; // 브라우저는 거절 이유를 닫힘 코드로만 볼 수 있다
    if (!seats.includes(id)) {
      if (q.get('make') ? seats.length : !seats.length) return no(seats.length ? 'taken' : 'none');
      if (seats.length > 1) return no('full');
      seats.push(id); await this.ctx.storage.put('seats', seats);
    }
    for (const o of this.ctx.getWebSockets(id)) { o.serializeAttachment({ old: true }); o.send('{"t":"moved"}'); o.close(4000, 'moved'); } // 같은 사람이 다시 들어오면 옛 연결은 닫는다(닫힘은 늦게 전해질 수 있어 쪽지로 먼저 알린다)
    this.ctx.acceptWebSocket(ws, [id]); await this.ctx.storage.deleteAlarm();
    const peer = this.others(ws); ws.send(JSON.stringify({ t: 'in', host: seats[0] === id, peer: peer.length > 0 })); for (const o of peer) o.send('{"t":"peer","on":true}');
    return new Response(null, { status: 101, webSocket: client });
  }
  others(ws) { const me = this.ctx.getTags(ws)[0]; return this.ctx.getWebSockets().filter(o => o !== ws && o.readyState === 1 && this.ctx.getTags(o)[0] !== me); }
  webSocketMessage(ws, m) {
    if (typeof m !== 'string' || m.length > MAX) return ws.close(4000, 'big');
    const s = Date.now() / 1000 | 0; this.rate = this.rate || new Map(); const r = this.rate.get(ws); if (!r || r[0] !== s) this.rate.set(ws, [s, 1]); else if (++r[1] > RATE) return ws.close(4000, 'fast');
    if (m === '{"t":"leave"}') return this.leave(ws);
    for (const o of this.others(ws)) o.send(m);
  }
  async leave(ws) { // 스스로 나가면 방을 닫는다
    for (const o of this.others(ws)) { o.send('{"t":"gone"}'); o.close(4000, 'gone'); } ws.close(1000, 'bye'); await this.ctx.storage.deleteAll();
  }
  async webSocketClose(ws) {
    if (!ws.deserializeAttachment()?.old) for (const o of this.others(ws)) o.send('{"t":"peer","on":false}');
    if (!this.ctx.getWebSockets().some(o => o !== ws && o.readyState === 1)) await this.ctx.storage.setAlarm(Date.now() + EMPTY);
  }
  webSocketError(ws) { return this.webSocketClose(ws); }
  async alarm() { if (!this.ctx.getWebSockets().some(o => o.readyState === 1)) await this.ctx.storage.deleteAll(); }
}
