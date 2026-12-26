// Two players joined straight to each other, for the copy of the game that lives on its own web page. A public PeerJS server
// introduces them; after that the cars' places go from one phone to the other. It offers the same calls as the room in net.js.
const ID = n => 'overglow-r1-' + n, no = why => Object.assign(new Error(why), { why });
function lib() { return globalThis.Peer ? Promise.resolve() : new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = ok; s.onerror = () => { s.remove(); bad(no('')); }; document.head.append(s); }); }
export async function hall() { await lib(); return { onPeers() { return () => {}; }, presence: async () => {}, peers: () => [], join }; }
function join(name, host) {
  return new Promise((ok, bad) => {
    const o = globalThis.OVERGLOW_PEER || {}, me = host ? new Peer(ID(name), o) : new Peer(o), links = new Map(); let mine = {}, fns = [], n = 0, dirty = 0, over = false, done = false, last = 0; const clock = () => performance.now();
    const fail = why => { if (done) return; done = true; over = true; clearTimeout(tm); me.destroy(); bad(no(why)); }, tm = setTimeout(() => fail(host ? '' : 'Could not reach that race. Check the code, or try with both phones on the same Wi-Fi.'), 20000);
    const peers = () => [{ peer: me.id, sameTab: true, kind: 'viewer', presence: mine }, ...[...links.values()].filter(l => l.p).map(l => ({ peer: l.c.peer, sameTab: false, kind: 'viewer', presence: l.p }))]; let due = 0; const fire = () => { if (due || over) return; due = 1; setTimeout(() => { due = 0; if (!over) for (const f of fns) f({ peers: peers() }); }); };
    const send = () => { dirty = 0; last = clock(); const m = { n: ++n, p: mine }; for (const l of links.values()) if (l.c.open && (l.c.dataChannel?.bufferedAmount || 0) < 24000) try { l.c.send(m); } catch { /* the next one follows in a moment */ } };
    // lost or late messages do not matter: each one says everything, and an older one is thrown away
    const add = c => { const l = { c, n: 0, p: null, at: clock() }; if (links.size > 3) { c.close(); return; } links.set(c.peer, l); c.on('open', () => { l.at = clock(); send(); if (!done && !host) up(); }); c.on('data', m => { l.at = clock(); if (!m || !(m.n > l.n) || typeof m.p !== 'object' || !m.p) return; l.n = m.n; l.p = m.p; fire(); }); const gone = () => { if (links.get(c.peer) === l) { links.delete(c.peer); fire(); } }; c.on('close', gone); c.on('error', gone); };
    const iv = setInterval(() => { if (over) return; if (dirty || clock() - last > 700) send(); for (const [k, l] of links) if (l.p && clock() - l.at > 15000) { links.delete(k); try { l.c.close(); } catch { /* already closed */ } fire(); } }, 33);
    const leave = async () => { if (over) return; over = true; clearInterval(iv); fns = []; removeEventListener('pagehide', leave); me.destroy(); }, up = () => { if (done) return; done = true; clearTimeout(tm); addEventListener('pagehide', leave); ok({ name, peers, leave, presence: async q => { mine = { ...mine }; for (const k in q) q[k] === null ? delete mine[k] : mine[k] = q[k]; dirty = 1; fire(); }, onPeers: f => { fns.push(f); fire(); return () => { fns = fns.filter(x => x !== f); }; } }); };
    me.on('open', () => { if (host) up(); else if (!links.size) add(me.connect(ID(name), { reliable: false, serialization: 'json' })); }); if (host) me.on('connection', add);
    me.on('disconnected', () => { if (!over && done) setTimeout(() => { if (!over && !me.destroyed && me.disconnected) me.reconnect(); }, 1500); });
    me.on('error', e => fail(e.type === 'peer-unavailable' ? 'No race with that code. Check the letters, and ask your friend to keep the game open.' : ''));
  });
}
