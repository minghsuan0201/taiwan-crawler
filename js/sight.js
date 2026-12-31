/* 鏡頭看得到哪裡：樹、草、石頭是整批畫的，不先挑過的話，鏡頭後面和旁邊的也會全部送去畫。
   挑的範圍比畫面寬四度、多 1.2 公尺，鏡頭轉三度或走一公尺才重挑，不會在畫面邊緣少東西 */
import { Vector3, Quaternion } from 'three';
const D = Math.PI / 180, n = new Vector3();
export class Sight {
  constructor() { this.p = new Vector3(1e9, 0, 0); this.q = new Quaternion(); this.a = new Float64Array(20); this.fov = this.as = 0; }
  /** 需要重挑就回傳 true */
  look(cam) {
    if (this.p.distanceToSquared(cam.position) < 1 && this.q.angleTo(cam.quaternion) < 3 * D && Math.abs(this.fov - cam.fov) < .6 && Math.abs(this.as - cam.aspect) < .01) return false;
    this.p.copy(cam.position); this.q.copy(cam.quaternion); this.fov = cam.fov; this.as = cam.aspect; const v = cam.fov * D / 2, h = Math.atan(Math.tan(v) * cam.aspect), V = Math.min(1.55, v + 4.4 * D), H = Math.min(1.55, h + 4.4 * D);
    [[-Math.cos(H), 0, -Math.sin(H)], [Math.cos(H), 0, -Math.sin(H)], [0, -Math.cos(V), -Math.sin(V)], [0, Math.cos(V), -Math.sin(V)], [0, 0, -1]].forEach((e, i) => { n.set(...e).applyQuaternion(this.q); this.a.set([n.x, n.y, n.z, -n.dot(this.p)], i * 4); }); return true; }
  /** 圓心 x y z、半徑 r 的東西在不在範圍內 */
  has(x, y, z, r) { const a = this.a; r = -r - 1.2; for (let i = 0; i < 20; i += 4) if (a[i] * x + a[i + 1] * y + a[i + 2] * z + a[i + 3] < r) return false; return true; }
}
/** 只傳用到的前 n 筆 */
export const sent = (b, n) => { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = n > 0; };
