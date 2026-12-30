/* 每台車每個配件與心情件：建得出來、沒有壞值、不影響碰撞外殼。node kitn.mjs 0..3（分四份） */
import './node3.mjs'; const { CarModel } = await import('../../js/carmodel.js'), { CARS, build } = await import('../../js/vehicles.js'), { MODS, fits, picks, STOCK } = await import('../../js/mods.js'), { Damage } = await import('../../js/damage.js');
const HARD = ['top', 'lamp', 'tool', 'flap', 'glow', 'duck', 'cover'], part = +(process.argv[2] ?? 0), key = g => { const s = g.shell(); return s.pts.length + ':' + [...s.lo, ...s.hi].map(v => v.toFixed(3)); };
const still = { p: [0, 0, 0], q: [0, 0, 0, 1], v: [1, 0, 0], w: [0, 0, 0], R: [1, 0, 0, 0, 1, 0, 0, 0, 1], gear: 1, wheels: [0, 1, 2, 3].map(i => ({ a: i >> 1, sd: i & 1 ? 1 : -1, x: 0, z: 0, st: 0, rot: 0, defl: 0, contact: 0 })), hy: 0, ax: [-1, 1], steer: 0 };
for (const c of CARS.filter((_, i) => i % 4 === part)) {
  const base = key(new CarModel(build(c, { ...STOCK }, false), { lite: true })), bad = []; let n = 0;
  for (const [k, tab, , L] of MODS) if (['fun', 'gear'].includes(tab) && fits(c, k)) for (const v of L === 1 ? [1] : L === 'txt' ? ['A7'] : picks(c, k, L).map(o => o[0])) {
    n++; try { const g = new CarModel(build(c, { ...STOCK, [k]: v }, false), { lite: true }); g.root.traverse(o => { const p = o.geometry?.attributes.position?.array; if (p) for (const q of p) if (!isFinite(q)) { bad.push(`${k}=${v} 壞值`); break; } }); if (!HARD.includes(k) && key(g) !== base) bad.push(`${k}=${v} 影響碰撞`); g.update(still, {}); if (n % 6 === 0) new Damage(g, { cell: .3 }); } catch (e) { bad.push(`${k}=${v} ${e.message}`); }
  }
  console.log(c.id, n, bad.slice(0, 4).join('\n') || 'ok');
}
