/* 用遊戲的程式把車建出來（車身、底盤、輪胎、內裝、改裝都是遊戲真的會畫的），再用 raster.mjs 軟體算圖；光影不是遊戲的。
   node tools/xj/gshot.mjs 車 '{改裝 json}' 輸出.png 'az/el/距離/高/fov[/目標z]' [寬x高] [inside:x,y,z→看的點 x,y,z] */
import '../t/node3.mjs'; import { render } from './raster.mjs';
await import('../../js/core.js'); const { CarModel } = await import('../../js/carmodel.js'), { CARS, build } = await import('../../js/vehicles.js'), THREE = await import('three');
const [, , id, kit = '0', out, cam = '38/10/6/.9/30', sz = '900x560', inside] = process.argv, car = CARS.find(c => c.id === id), k = kit === '0' ? 0 : kit === '1' ? true : (0, eval)('(' + kit + ')');
const spec = build(car, k, 0), M = new CarModel(spec, { color: k && k.col }), NOG = process.env.NOGLASS; const zf = -spec.L * (1 - spec.fw), dy = spec.R - car.R + (spec.lift || 0) - spec.cg, BW = p => [p[0], p[1] + dy, p[2] + zf]; /* 車身座標→遊戲裡的座標 */ const root = M.root; root.updateMatrixWorld(true);
const tris = [], box = new THREE.Box3().setFromObject(root), nm = new THREE.Matrix3();
root.traverse(o => { if (!o.isMesh || !o.visible) return; const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index; if (!P) return; nm.getNormalMatrix(o.matrixWorld);
  const mats = Array.isArray(o.material) ? o.material : [o.material], groups = g.groups.length ? g.groups : [{ start: 0, count: I ? I.count : P.count, materialIndex: 0 }];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), pt = i => { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (N) n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); else n.set(0, 1, 0); return [v.x, v.y, v.z, n.x, n.y, n.z]; };
  for (const gr of groups) { const m = mats[gr.materialIndex ?? 0]; if (!m || m.visible === false) continue; if (NOG && m.transparent && m.opacity < .9) continue; const c = m.color || new THREE.Color(.5, .5, .5), col = [c.r, c.g, c.b].map(x => Math.min(1, Math.pow(x, 1 / 2.2) * 1.25)), op = m.transparent ? m.opacity : 1, sp = (m.metalness ?? 0) * .6 + (1 - (m.roughness ?? 1)) * .5, cc = op < .9 ? col.map(x => x * .35 + .05) : col;
    for (let j = gr.start; j < gr.start + gr.count; j += 3) { const a = I ? I.getX(j) : j, b = I ? I.getX(j + 1) : j + 1, e = I ? I.getX(j + 2) : j + 2; tris.push([pt(a), pt(b), pt(e), cc, sp]); } } });
const [W0, H0] = sz.split('x').map(Number), C = box.getCenter(new THREE.Vector3());
let eye, tgt, fov;
if (inside) { const [e, t] = inside.split('→').map(s => s.split(',').map(Number)); eye = BW(e); tgt = BW(t); fov = +cam.split('/')[4] || 70; }
else { const [az, el, dist, ty, f = 30, tz] = cam.split('/').map(Number), A = az * Math.PI / 180, E = el * Math.PI / 180, cz = tz ?? C.z; fov = f; tgt = [C.x, C.y + ty, cz]; eye = [C.x + dist * Math.cos(E) * Math.sin(A), C.y + ty + dist * Math.sin(E), cz - dist * Math.cos(E) * Math.cos(A)]; }
render(tris, out, { W0, H0, eye, tgt, fov, L: inside ? [.2, .9, -.4] : [Math.sin((+cam.split('/')[0] + 30) * Math.PI / 180) * .5, .85, -Math.cos((+cam.split('/')[0] + 30) * Math.PI / 180) * .5], near: inside ? .02 : .05 });
console.log(out, tris.length, 'box', box.min.toArray().map(x => x.toFixed(2)).join(), box.max.toArray().map(x => x.toFixed(2)).join());
