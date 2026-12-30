/* 地形 worker：core.js + gen.js 會接在前面，或以 importScripts 載入 */
if (typeof TC === 'undefined') importScripts('core.js', 'gen.js');
onmessage = e => { const m = e.data; if (m.t === 'init') { TC.init(m.data); postMessage({ t: 'ready' }); return; }
  let r, tr; if (m.t === 'chunk') { r = TG.chunk(m.a[0], m.a[1], m.a[2]); tr = [r.h.buffer, r.n.buffer, r.w0.buffer, r.w1.buffer, r.aux.buffer]; }
  else if (m.t === 'rocks') { r = TG.rocks(...m.a); tr = [r.buffer]; } else if (m.t === 'trees' || m.t === 'grass') { r = TG[m.t](...m.a); tr = [r.buffer]; } else if (m.t === 'river') { r = TG.river(...m.a); tr = [r.pos.buffer, r.att.buffer, r.idx.buffer]; } else if (m.t === 'sun') { r = TG.sunmap(...m.a); tr = [r.buffer]; }
  postMessage({ t: 'done', id: m.id, r }, tr); };
