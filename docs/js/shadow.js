/* 太陽的影子分近、遠兩層。近層每格重畫；遠層都是不會動的山和樹，三格重畫一次就好（畫面看不出來，省下將近一半的影子）。
   車子離鏡頭近、影子落不到遠層時，遠層也不用畫車子和地上的碎物 */
import { SunLight } from './lib/SunLight.js'; import * as THREE from 'three';
const P = new THREE.Vector3(), Q = new THREE.Quaternion();
export class Sun extends SunLight {
  constructor(...a) {
    super(...a); const s = this.shadow, up = s.updateMatrices.bind(s), gf = s.getFrustum.bind(s), L = [s._cameras, s._matrices, s._frustums]; let alt = [new THREE.OrthographicCamera(), new THREE.Matrix4(), new THREE.Frustum()], n = 0, cnt = 2, first = true; s.every = 1; s.skip = []; const hid = [];
    /* 其他地方問到的層數永遠是 2，只有畫影子的當下可能是 1 */
    s.getViewportCount = () => cnt; s.updateMatrices = () => { }; s.getFrustum = i => { if (i === 1) for (const o of s.skip) if (o.visible) { o.visible = false; hid.push(o); } return gf(i); };
    /** 畫影子之前決定這一格要不要重畫遠層：新位置先算到備用的那組，還能沿用舊的就換回來 */
    s.pre = cam => { const old = L.map(q => q[1]); L.forEach((q, i) => { q[1] = alt[i]; }); up(this, cam); const [A] = old, [B] = alt; P.copy(A.position).sub(B.position).applyQuaternion(Q.copy(A.quaternion).invert());
      if (!first && s.map && ++n < s.every && A.right === B.right && A.quaternion.angleTo(B.quaternion) < 1e-4 && Math.hypot(P.x, P.y) < A.right * .03) { L.forEach((q, i) => { q[1] = old[i]; }); cnt = 1; } else { alt = old; cnt = 2; n = 0; first = false; }
      if (s.map) { const m = s.map; m.scissorTest = cnt === 1; m.scissor.set(0, 0, m.width / 2, m.height); } };
    s.post = () => { cnt = 2; for (const o of hid) o.visible = true; hid.length = 0; }; }
  static hook(r) { const m = r.shadowMap, f = m.render; m.render = (ls, S, c) => { const go = m.autoUpdate || m.needsUpdate; if (go) for (const l of ls) l.shadow.pre?.(c); f.call(m, ls, S, c); if (go) for (const l of ls) l.shadow.post?.(); }; }
  /** list：[物件, 離鏡頭多遠, 半徑, 高度, 會不會動]。會動的東西進到遠層時，遠層就每格重畫 */
  near(list, sy) { const s = this.shadow, f = s._cascadeData[0].z || 0, cot = Math.min(12, Math.sqrt(1 - Math.min(1, sy * sy)) / Math.max(.05, sy)); s.skip.length = 0; s.every = 3; for (const [o, d, r, h, mv] of list) { if (d + r + h * cot < f) s.skip.push(o); if (mv && d + r > f && d - r < s.camera.far) s.every = 1; } }
}
