/* 把車模（遊戲實際建出來的樣子）存成三角形檔，給沒有瀏覽器時用別的程式畫圖檢查（不用瀏覽器）
   node tools/t/dump.mjs 車,車 輸出資料夾 [0|1 全改裝]：每台一個 車.bin（float32：每個三角形 9 個座標＋3 個顏色） */
import './node3.mjs'; await import('../../js/core.js'); import fs from 'fs';
const THREE = await import('three'), { CarModel } = await import('../../js/carmodel.js'), { CARS, build } = await import('../../js/vehicles.js');
const [, , ids, dir, full = '0'] = process.argv, a = new THREE.Vector3(), M = new THREE.Matrix4();
for (const id of ids === 'all' ? CARS.map(c => c.id) : ids.split(',')) {
  const m = new CarModel(build(CARS.find(c => c.id === id), full === '1', 0), {}); m.root.updateMatrixWorld(true); const out = [];
  m.root.traverse(o => { if (!o.isMesh || !o.visible) return; let p = o; while (p) { if (p.visible === false) return; p = p.parent; } const g = o.geometry, P = g.attributes.position, I = g.index, mat = Array.isArray(o.material) ? o.material[0] : o.material; if (!P || !mat || mat.visible === false) return; const c = mat.color || new THREE.Color(1, 1, 1), op = mat.transparent ? mat.opacity : 1; if (op < .3) return;
    const n = o.isInstancedMesh ? o.count : 1; for (let k = 0; k < n; k++) { M.copy(o.matrixWorld); if (o.isInstancedMesh) { const q = new THREE.Matrix4(); o.getMatrixAt(k, q); M.multiply(q); } const cnt = I ? I.count : P.count, dr = g.drawRange, s0 = dr.start, e0 = Math.min(cnt, dr.start + (isFinite(dr.count) ? dr.count : cnt)); for (let i = s0; i + 2 < e0; i += 3) { for (let j = 0; j < 3; j++) { a.fromBufferAttribute(P, I ? I.getX(i + j) : i + j).applyMatrix4(M); out.push(a.x, a.y, a.z); } out.push(c.r, c.g, c.b); } } });
  fs.writeFileSync(`${dir}/${id}.bin`, Buffer.from(new Float32Array(out).buffer)); console.log(id, out.length / 12);
}
process.exit(0);
