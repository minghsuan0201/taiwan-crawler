/* Thar：對 2021 年硬頂的照片。輪拱本來就圓；真車的車頂邊是大圓角、後側窗四個角也是圓的，遊戲裡是折線和直角 */
const c = [[1.950, 1.708], [2.816, 1.734], [2.842, 1.385], [2.043, 1.351]], win = p => Math.abs(p[0]) > .56 && Math.abs(p[0]) < .73 && p[2] > 1.88 && p[2] < 2.93;
export default { from: 'thar-1.bin', to: 'thar-2.bin', tol: .002,
  fillet: c.map((p, i) => ({ p, q1: c[(i + 1) % 4], q2: c[(i + 3) % 4], r: .055, k: -.17, if: win })),
  round: [{ mats: ['roof', 'paint'], crease: 62, at: v => v[1] > 1.765 }],
  smooth: [{ mats: ['roof'], crease: 50, at: v => v[1] > 1.76 && v[2] > 2.9 }] };
