/* 手工場地的建築：大甲溪花樑鋼橋。模型是 tools/bridge/make.py（Blender）做的一跨桁架＋一座橋墩，這裡重複擺六跨，再加橋台、隧道口和碰撞。
   地形的部分在 core.js 的 SITE.dajia，兩邊的位置數字要一致。 */
import * as THREE from 'three'; import { SAT, lit } from './materials.js'; import { again } from './again.js';
const BR = { E: 224214.4, N: 2685935, L: 381.3, a: -47.4 / 381.35, b: 378.4 / 381.35, y: 240.5 }, NS = 6, D = BR.L / NS, TOP = .33; // TOP：橋面比下弦插銷高多少
let file = null;
const unpack = b => { const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, R = {}; for (const [k, h] of Object.entries(H)) { const g = new THREE.BufferGeometry(); const s = new Int16Array(b, o + h.pos, h.nv * 4), p = new Float32Array(h.nv * 3); for (let i = 0; i < h.nv; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = s[i * 4 + j] / 200; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(b, o + h.col, h.nv * 4), 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o + h.idx, h.ni), 1)); R[k] = g; } return R; };
/** 幾個方塊併成一個幾何；L：[中心x,y,z, 長寬高, 材質] */
function boxes(L) { const P = [], C = [], I = []; for (const [x, y, z, w, h, d, m] of L) { const g = new THREE.BoxGeometry(w, h, d), b = P.length / 3, p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); C.push(235, m, 0, 0); } for (const i of g.index.array) I.push(b + i); g.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(C), 4)); g.setIndex(I); return g; }
/** 鋼、橋面、紅磚、石、混凝土、隧道裡的黑，一個材質畫完；磚縫和鏽用位置算，不用貼圖 */
function skin(W) {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide, flatShading: true });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, W.shared); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ao;varying vec3 vP,vL;varying float vA;flat varying float vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wp_=vec4(position,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nvP=(modelMatrix*wp_).xyz;vL=wp_.xyz;vA=ao.x/255.;vM=ao.y;');
    s.fragmentShader = lit(s.fragmentShader).replace('#include <common>', '#include <common>\n' + SAT + 'varying vec3 vP,vL;varying float vA;flat varying float vM;float rgh_;').replace('#include <map_fragment>', `vec3 c;rgh_=.8;vec3 fn=normalize(cross(dFdx(vL),dFdy(vL)));float n1=texture2D(uNoise,vL.xz*.11+vL.y*.07).r,n2=texture2D(uNoise,vec2(vL.x+vL.z,vL.y)*.53).g;
if(vM<.5){c=mix(vec3(.105,.135,.125),vec3(.155,.185,.170),n1);float r=smoothstep(.74,.98,n2*.55+n1*.35+(1.-vA)*.22);c=mix(c,vec3(.20,.085,.035)*(.7+.6*n1),r*.75);rgh_=.62+.3*r;}
else if(vM<1.5){c=vec3(.075,.075,.078)*(.8+.4*n1);if(abs(fn.y)<.5)c=vec3(.25);}
else if(vM<2.5){float u=abs(fn.x)>abs(fn.z)?vL.z:vL.x;vec2 q=vec2(u/.23,vL.y/.075);q.x+=.5*step(1.,mod(q.y,2.));vec2 i=floor(q),f=fract(q);vec2 w=fwidth(q);float e=min(min(f.x,1.-f.x)*.23,min(f.y,1.-f.y)*.075),far=smoothstep(.15,.6,w.y),h=fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5);c=mix(vec3(.175,.058,.038),vec3(.27,.105,.068),h*(1.-far)+.5*far)*(.75+.5*n1);c=mix(mix(vec3(.30,.27,.235),c,smoothstep(.004,.009+w.y*.03,e)),c*1.02,far);c=mix(c,vec3(.10,.095,.075),smoothstep(.58,.85,n2*.5+n1*.6)*.55);}
else if(vM<3.5){vec2 q=vec2((abs(fn.x)>abs(fn.z)?vL.z:vL.x)/.9,vL.y/.45);vec2 f=fract(q);c=vec3(.33,.31,.27)*(.72+.55*n1);c*=mix(.72,1.,smoothstep(.0,.03+fwidth(q.x),min(f.x,1.-f.x)));}
else if(vM<4.5)c=vec3(.25,.24,.22)*(.62+.7*n1)*(.9+.2*n2);else c=vec3(.004);
float ao_=mix(.35,1.,vA);c*=mix(ao_,1.,.35);c*=mix(1.,.62,uWx.x);rgh_*=mix(1.,.55,uWx.x);if(fn.y>.6)c=mix(c,vec3(.8,.83,.88),uWx.z*smoothstep(uWx.w-250.,uWx.w+150.,vP.y));diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh_;'); };
  return m; }
/** 有橋的場地才做；回傳 null 表示這裡沒有東西 */
export async function site(W, root, q) {
  if (TC.W.site !== 'dajia') return null; const K = W.mag, R = file ||= unpack(await again(async () => { const r = await fetch(root + 'data/site/bridge-1.bin'); if (!r.ok) throw new Error('bridge ' + r.status); return r.arrayBuffer(); }));
  const g = new THREE.Group(), mat = skin(W), made = [], yaw = Math.atan2(BR.a, BR.b); // 模型的 -z 朝北端
  g.position.set((BR.E - W.cx) * K, BR.y * K, (W.cy - BR.N) * K); g.rotation.y = -yaw; g.scale.setScalar(K); g.updateMatrixWorld(true);
  const put = (geo, L) => { const m = new THREE.InstancedMesh(geo, mat, L.length), M = new THREE.Matrix4(); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; L.forEach((z, i) => m.setMatrixAt(i, M.makeTranslation(0, -TOP, z))); g.add(m); made.push(m); return m; };
  const S = Array.from({ length: NS }, (_, i) => -(i + .5) * D), Pz = Array.from({ length: NS - 1 }, (_, i) => -(i + 1) * D), T = [put(R.truss_near, S), put(R.truss_far, S)], P = [put(R.pier_near, Pz), put(R.pier_far, Pz)];
  for (const m of P) m.position.y = -.78; /* 支承在下弦下面 */
  const add = boxes([[0, -5.7, 1.2, 9.4, 9.6, 2.4, 2], [0, -.72, 1.2, 9.9, .45, 2.9, 3], [0, -6, -BR.L - 1, 9.4, 10.2, 2.2, 2], [0, -.72, -BR.L - 1, 9.9, .45, 2.7, 3], // 兩端橋台
    [-3.9, 2.6, -BR.L - 15.2, 3.4, 8.2, 1.1, 2], [3.9, 2.6, -BR.L - 15.2, 3.4, 8.2, 1.1, 2], [0, 5.95, -BR.L - 15.2, 4.6, 1.5, 1.1, 2], [0, 6.9, -BR.L - 15.1, 11.6, .5, 1.5, 3], [0, 5.15, -BR.L - 14.9, 1.0, .9, .9, 3], [-2.35, 2.2, -BR.L - 14.9, .5, 5.2, .8, 3], [2.35, 2.2, -BR.L - 14.9, .5, 5.2, .8, 3], [0, 2.4, -BR.L - 15.9, 5.4, 5.8, .3, 5]]); { const m = new THREE.Mesh(add, mat); m.castShadow = m.receiveShadow = true; g.add(m); made.push(m); }
  W.group.add(g); let last = -1; const v = new THREE.Vector3(), M = new THREE.Matrix4(), cam = new THREE.Vector3();
  /* 碰撞：都是長方塊。hx 半寬、hy 半高、hz 半長；ends=false 的兩頭不算面，橋面一節接一節才不會頂到 */
  const cols = [], cs = Math.cos(yaw), sn = Math.sin(yaw), box = (x, y, z, hx, hy, hz, ends = true) => { const a = x * cs - z * sn, b = x * sn + z * cs, c = { box: true, mu: .9, x: g.position.x + a * K, y: g.position.y + y * K, z: g.position.z + b * K, r: Math.hypot(hx, hy, hz) * K }; hx *= K; hy *= K; hz *= K;
    c.sdf = (X, Y, Z, o) => { const dx = X - c.x, dy = Y - c.y, dz = Z - c.z, u = dx * cs + dz * sn, w = -dx * sn + dz * cs, px = hx - Math.abs(u), py = hy - Math.abs(dy), pz = hz - Math.abs(w); if (!ends && pz < 0) return -1; let k = 1, d = py; if (px < d) { d = px; k = 0; } if (ends && pz < d) { d = pz; k = 2; } const s = k === 0 ? Math.sign(u) || 1 : k === 1 ? Math.sign(dy) || 1 : Math.sign(w) || 1; o[0] = k === 0 ? s * cs : k === 2 ? -s * sn : 0; o[1] = k === 1 ? s : 0; o[2] = k === 0 ? s * sn : k === 2 ? s * cs : 0; return d; }; cols.push(c); };
  for (let z = -.4; z > -BR.L - .4; z -= 6) { const l = Math.min(6, BR.L + .8 + z); box(0, -.6, z - l / 2, 2.15, .6, l / 2, false); for (const e of [-1, 1]) box(e * 2.12, .65, z - l / 2, .08, .65, l / 2, false); }
  for (const z of Pz) { box(0, -6.6, z, 3.6, 6, 1.45); box(0, -16, z, 4.6, 4.8, 2.4); } box(0, -5.9, 1.2, 4.7, 5.6, 1.2); box(0, -6, -BR.L - 1, 4.7, 5.6, 1.1); box(0, 2.4, -BR.L - 15.6, 5.6, 5, .6);
  return { g, cols, far: q === 'low' ? 0 : q === 'mid' ? 90 : 190,
    /** 近的畫細的、遠的畫粗的；鏡頭動超過一點才重排 */
    update(c) { cam.copy(c.position); g.worldToLocal(cam); const k = Math.round(cam.z / 4) + Math.round(cam.x / 4) * 1000 + Math.round(cam.y / 8) * 1e6; if (k === last) return; last = k; for (const [Q, L, hl] of [[T, S, 31], [P, Pz, 5]]) { const n = [0, 0]; for (const z of L) { const d = Math.hypot(Math.max(0, Math.abs(cam.z - z) - hl), cam.x, cam.y) > this.far ? 1 : 0; Q[d].setMatrixAt(n[d]++, M.makeTranslation(0, -TOP, z)); } Q.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; }); } },
    dispose() { W.group.remove(g); for (const m of made) m.dispose?.(); add.dispose(); mat.dispose(); } };
}
