/* 對 GAZ-69 原廠尺寸：軸距 2300、寬 1750、高約 2030。原模型的胎大了一成多，換回原廠大小，車身跟著降 */
const sx = .893, sy = .872, sz = .903, R = .375, wy = .422, wz = .999, T = (k, t = '', o = { e: .0018, re: .8 }) => [k, t, o], P = { e: .0022, re: .8 };
const out = /Tire_01|SK_Rim|Axle_01|Leaf_Spring|Dampener|Cardans|Stteering|TranspherBox|Gear_Lever|Engine\.01|B.*zierCurve|SK_F_Seat|SK_Seat|Steering|Tablo|Props|Wrench|Cup_01|Decal|SK_Roof_01|Fuel_Tank|SK_Floor|SK_Glass_0[235]/;
export default { out: 'gaz69-1', by: 'GAZ-69 Soviet four-wheel off-road vehicle ver2, petar.gachev, CC BY 4.0, https://sketchfab.com/3d-models/c64529995d1149ce8facd9979014a4dc (modified)', m: [-sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -sz, 0, 0, R - wy * sy, wz * sz, 1], e: .0015,
  see: { glass: /^M_Glass/, skip: out },
  inner: (c, m) => c[2] > .72 && c[2] < 3.02 && c[1] > .62 && (Math.abs(c[0]) > .6 ? m[0] * c[0] > 0 : m[1] > 0 || c[2] > 2.9),
  rules: [[/SK_Rims_FL/, ['metal', 'wheel', { o: [-.9475 + 1, R, 0], e: .001, re: .7 }]], [/SK_Rim_Hub_FL/, ['steel', 'wheel', { o: [-.9475 + 1, R, 0], e: .0015, re: .7 }]], [out, null], [/SK_Glass_04/, T('glass', '', { e: .001 })], [/SK_Glass_01/, T('lens')], [/SK_Glass_0[67]/, T('turn')], [/SK_Glass_0[89]/, T('stop')],
    [/SK_Roof_Tarp/, T('tarp', '', { e: .004, re: .6 })], [/Chassis_Frame/, p => p.c[2] > 2.95 ? T('steel') : null], [/SK_Cap_01/, T('hood', '', P)], [/SK_Fender_01/, T('gloss', 'bumpF', P)], [/SK_Mirror/, T('gloss', 'mirror', P)], [/SK_Side_Light/, T('gloss', '', P)], [/SK_Step|SK_Mud_0/, T('trim')], [/SK_Axe|Shuvel/, T('steel')], [/./, T('paint', '', P)]] };
