// 방 코드 대결 연결. 서버(server/room.js)는 쪽지만 전해 준다. 끊기면 같은 자리로 다시 들어간다
window.PanNet = function (server, on) {
  let ws = null, code = '', live = false, joined = false, fails = 0, timer = 0, heard = 0;
  const mem = (k, v) => { try { if (v === undefined) return sessionStorage[k] || ''; if (v) sessionStorage[k] = v; else delete sessionStorage[k]; } catch (x) { /* 저장이 막혀도 된다 */ } return v; }; // 새로고침해도 같은 자리로
  const id = mem('pan-id') || mem('pan-id', [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''));
  const end = why => { live = joined = false; mem('pan-room', ''); clearTimeout(timer); if (ws) { const w = ws; ws = null; w.close(); } on({ t: 'end', why }); };
  const newCode = () => String(10000 + crypto.getRandomValues(new Uint32Array(1))[0] % 90000);
  function go(make) {
    const s = ws = new WebSocket(`${server}/room/${code}?id=${id}${make ? '&make=1' : ''}`); heard = Date.now();
    s.onmessage = e => {
      if (s !== ws) return; heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!m || typeof m.t !== 'string') return;
      if (m.t === 'in') { joined = true; fails = 0; m.code = code; mem('pan-room', code); }
      if (m.t === 'gone') return end('gone'); on(m);
    };
    s.onclose = e => {
      if (s !== ws || !live) return; ws = null;
      if (e.reason === 'taken') { code = newCode(); return go(true); }
      if (!joined || ['none', 'full', 'gone', 'big', 'fast'].includes(e.reason) || ++fails > 20) return end(e.reason || 'net');
      if (fails === 1) on({ t: 'down' }); timer = setTimeout(go, Math.min(fails * 700, 4000));
    };
  }
  setInterval(() => { if (!ws || ws.readyState !== 1) return; if (Date.now() - heard > 50000) return ws.onclose({ reason: '' }); ws.send('ping'); }, 20000); // 조용히 끊긴 연결 찾기
  const enter = (c, make) => { if (live) return; live = true; joined = false; fails = 0; code = c; go(make); };
  return { last: () => mem('pan-room'), make: () => enter(newCode(), true), join: c => enter(c, false), send: m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }, leave: () => { if (ws && ws.readyState === 1) ws.send('{"t":"leave"}'); end(''); } };
};
