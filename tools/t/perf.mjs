/* 車模花費（不用瀏覽器）：node tools/t/perf.mjs [車,車]；OLDCAR=1 用程式畫的舊車身。每台列：畫圖次數、陰影次數、三角形、材質、透明層、貼圖、建立時間 */
import './node3.mjs'; await import('../../js/core.js'); const THREE = await import('three'); const { CarModel } = await import('../../js/carmodel.js'), { CARS, build } = await import('../../js/vehicles.js');
const ids = process.argv[2]?.split(','), Q = { 高: { fine: true }, 中: { fine: false }, 低: { lite: true }, 朋友: { lite: true } };
const vis = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
function stat(m) {
  let dc = 0, sh = 0, tri = 0, tr = 0; const mats = new Set(), prog = new Set(), tex = new Map();
  m.root.updateMatrixWorld(true);
  m.root.traverse(o => { if (!(o.isMesh || o.isLine || o.isPoints) || !vis(o)) return; const g = o.geometry, ms = Array.isArray(o.material) ? o.material : [o.material], gr = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : g.attributes.position.count, materialIndex: 0 }], n = o.isInstancedMesh ? o.count : 1;
    for (const q of gr) { const mt = ms[q.materialIndex]; if (!mt || !mt.visible) continue; dc++; if (o.castShadow) sh++; tri += (o.isMesh ? Math.min(q.count, (g.index ? g.index.count : g.attributes.position.count) - q.start) / 3 : 0) * n; mats.add(mt.uuid); if (mt.transparent || mt.transmission > 0) tr++;
      prog.add([mt.type, mt.transparent, !!mt.map, !!mt.normalMap, !!mt.roughnessMap, !!mt.emissiveMap, !!mt.alphaMap, mt.side, mt.vertexColors, !!mt.onBeforeCompile && mt.customProgramCacheKey?.(), mt.flatShading, mt.alphaTest > 0, !!g.attributes.color].join('|'));
      for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'aoMap', 'metalnessMap']) { const t = mt[k]; if (t && t.image) tex.set(t.uuid, (t.image.width || 0) * (t.image.height || 0)); } } });
  return { dc, sh, tri: Math.round(tri), mat: mats.size, prog: prog.size, tr, tex: tex.size, px: [...tex.values()].reduce((a, b) => a + b, 0) };
}
const tot = {}, rows = [];
for (const c of CARS) { if (c.bug || ids && !ids.includes(c.id)) continue; for (const k of [0, 1]) for (const [qn, o] of Object.entries(Q)) { if (qn === '朋友') continue; const t = performance.now(); const m = new CarModel(build(c, k ? true : 0, 0), { color: 0x8899aa, ...o }); const ms = performance.now() - t, s = stat(m); s.ms = Math.round(ms); rows.push([c.id, k ? '全改' : '原廠', qn, s]); const K = (k ? '全改' : '原廠') + qn; tot[K] ??= { n: 0 }; for (const [a, v] of Object.entries(s)) tot[K][a] = (tot[K][a] || 0) + v; tot[K].n++; } }
if (process.env.ROWS) for (const [id, k, q, s] of rows) console.log(id.padEnd(9), k, q, JSON.stringify(s));
for (const [K, s] of Object.entries(tot)) console.log(K.padEnd(5), '平均', Object.entries(s).filter(([a]) => a !== 'n').map(([a, v]) => a + ' ' + Math.round(v / s.n)).join('  '));
if (process.env.JSON) (await import('fs')).writeFileSync(process.env.JSON, JSON.stringify(rows));
