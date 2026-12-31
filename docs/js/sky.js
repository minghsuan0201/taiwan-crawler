/* 天空與天氣：太陽位置（日期、時刻、經緯度）→ 大氣散射查表（CPU）→ 天空穹頂、雲、霧、雨雪、曝光。所有材質共用同一組 uniform */
import { again } from './again.js'; import * as THREE from 'three';
const { PI, sin, cos, exp, sqrt, max, min, abs, asin, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const Re = 6371e3, Ra = Re + 7e4, BR = [5.802e-6, 13.558e-6, 33.1e-6], BO = [.65e-6, 1.881e-6, .085e-6], BM = 4e-6, S0 = 10, LW = 128, LH = 64;
/* cover 雲量、dark 雲厚、haze 霾、fog 地面霧密度(1/m)、fh 霧層高、rain/snow 降水、wet 地面濕、wind 風速 m/s */
export const WEATHER = {
  clear: { name: '晴', cover: .26, dark: .1, haze: 1, fog: 0, fh: 300, rain: 0, snow: 0, wet: 0, wind: 2.5 },
  cloudy: { name: '多雲', cover: .52, dark: .3, haze: 1.8, fog: 0, fh: 300, rain: 0, snow: 0, wet: 0, wind: 4 },
  overcast: { name: '陰', cover: .92, dark: .5, haze: 4, fog: .00008, fh: 500, rain: 0, snow: 0, wet: .15, wind: 4 },
  rain: { name: '雨', cover: 1, dark: .72, haze: 8, fog: .00055, fh: 600, rain: .5, snow: 0, wet: .9, wind: 6 },
  typhoon: { name: '颱風', cover: 1, dark: .9, haze: 10, fog: .0021, fh: 900, rain: 1, snow: 0, wet: 1, wind: 26 },
  fog: { name: '濃霧', cover: .62, dark: .3, haze: 3, fog: .016, fh: 75, rain: 0, snow: 0, wet: .5, wind: 1 },
  snow: { name: '雪', cover: .96, dark: .45, haze: 5, fog: .0009, fh: 700, rain: 0, snow: 1, wet: .1, wind: 5 },
};
/** TWD97 → 約略經緯度 */
export const lonlat = (E, N) => { const lat = N / 110740 + .002, la = lat * PI / 180; return [121 + (E - 250000) / (111320 * cos(la) * .9999), lat]; };
export function sunPos(doy, hour, lon, lat) { const g = 2 * PI / 365 * (doy - 1 + (hour - 12) / 24), dec = .006918 - .399912 * cos(g) + .070257 * sin(g) - .006758 * cos(2 * g) + .000907 * sin(2 * g), eq = 229.18 * (.000075 + .001868 * cos(g) - .032077 * sin(g) - .014615 * cos(2 * g) - .040849 * sin(2 * g)); const ha = ((hour * 60 + eq + 4 * lon - 480) / 4 - 180) * PI / 180, la = lat * PI / 180; const y = sin(la) * sin(dec) + cos(la) * cos(dec) * cos(ha), e = -cos(dec) * sin(ha), n = cos(la) * sin(dec) - sin(la) * cos(dec) * cos(ha); return [e, y, -n]; }
/* 光學深度表：高度 × 太陽天頂角 → 瑞利、米氏、臭氧路徑長 */
const TH = 32, TM = 96, TT = new Float32Array(TH * TM * 3);
for (let i = 0; i < TH; i++) for (let j = 0; j < TM; j++) { const h = (i / (TH - 1)) ** 2 * 7e4 + 10, q = j / (TM - 1) * 2 - 1, mu = Math.sign(q) * q * q, r = Re + h, k = (i * TM + j) * 3, D = r * r * (mu * mu - 1); if (mu < 0 && D + Re * Re > 0) { TT[k] = TT[k + 1] = TT[k + 2] = 1e9; continue; } const L = -r * mu + sqrt(max(0, D + Ra * Ra)); let a = 0, b = 0, c = 0; for (let s = 0; s < 40; s++) { const f0 = (s / 40) ** 2, f1 = ((s + 1) / 40) ** 2, t = (f0 + f1) / 2 * L, dt = (f1 - f0) * L, y = sqrt(r * r + t * t + 2 * r * mu * t) - Re; a += exp(-y / 8000) * dt; b += exp(-y / 1200) * dt; c += max(0, 1 - abs(y - 25e3) / 15e3) * dt; } TT[k] = a; TT[k + 1] = b; TT[k + 2] = c; }
function trans(h, mu, hz, o) { const u = sqrt(clamp(h, 0, 7e4) / 7e4) * (TH - 1), v = (Math.sign(mu) * sqrt(abs(mu)) * .5 + .5) * (TM - 1), i = min(u | 0, TH - 2), j = min(v | 0, TM - 2), a = u - i, b = v - j, k = (i * TM + j) * 3, f = c => { const t0 = exp(-BR[c] * TT[k] - BM * 1.11 * hz * TT[k + 1] - BO[c] * TT[k + 2]), t1 = exp(-BR[c] * TT[k + 3] - BM * 1.11 * hz * TT[k + 4] - BO[c] * TT[k + 5]), q = k + TM * 3, t2 = exp(-BR[c] * TT[q] - BM * 1.11 * hz * TT[q + 1] - BO[c] * TT[q + 2]), t3 = exp(-BR[c] * TT[q + 3] - BM * 1.11 * hz * TT[q + 4] - BO[c] * TT[q + 5]); return (t0 * (1 - b) + t1 * b) * (1 - a) + (t2 * (1 - b) + t3 * b) * a; }; o[0] = f(0); o[1] = f(1); o[2] = f(2); return o; }
const _t = [0, 0, 0];
function scatter(dx, dy, dz, h0, sd, hz, o) { const r = Re + h0, mu = max(dy, .0015), L = -r * mu + sqrt(r * r * (mu * mu - 1) + Ra * Ra), cs = dx * sd[0] + dy * sd[1] + dz * sd[2], pr = .0596831 * (1 + cs * cs), g = .78, pm = .1193662 * (1 - g * g) * (1 + cs * cs) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * cs, 1.5)); let or = 0, om = 0, oo = 0; o[0] = o[1] = o[2] = 0; const n = 22;
  for (let s = 0; s < n; s++) { const f0 = (s / n) ** 2, f1 = ((s + 1) / n) ** 2, t = (f0 + f1) / 2 * L, dt = (f1 - f0) * L, rr = sqrt(r * r + t * t + 2 * r * mu * t), y = rr - Re, dr = exp(-y / 8000), dm = exp(-y / 1200) * hz, dz_ = max(0, 1 - abs(y - 25e3) / 15e3), ms = (r * sd[1] + t * cs) / rr; trans(y, ms, hz, _t); const tr0 = or + dr * dt * .5, tm0 = om + dm * dt * .5, to0 = oo + dz_ * dt * .5; or += dr * dt; om += dm * dt; oo += dz_ * dt;
    for (let c = 0; c < 3; c++) { const T = exp(-BR[c] * tr0 - BM * 1.11 * tm0 - BO[c] * to0), ss = BR[c] * dr, sm = BM * dm; o[c] += dt * T * (_t[c] * (ss * pr + sm * pm) + (ss + sm) * .10 * Math.pow(_t[c], .55) * sst(-.12, .12, ms)); } }
  for (let c = 0; c < 3; c++) o[c] *= S0; return o; }

/* ---------- 共用 GLSL ---------- */
export const ENV = `
uniform sampler2D uSky,uNoise;uniform vec4 uFogP,uCloud,uWx;uniform vec3 uSunDir,uSunCol,uWindV;uniform float uTime;
vec2 skyUV(vec3 d){float e=asin(clamp(d.y,-1.,1.))/1.5708;return vec2(atan(d.z,d.x)/6.283185+.5,.5+.5*sign(e)*sqrt(abs(e)));}
vec3 skyL(vec3 d){return textureLod(uSky,skyUV(d),0.).rgb;}
float hfog(float y0,float dy,float d,float H){float k=dy/H;return exp(-max(y0,-2.*H)/H)*d*(abs(k)<1e-3?1.:(1.-exp(-clamp(k,-20.,40.)))/k);}
vec3 airT(vec3 o,vec3 v){float d=length(v);return exp(-vec3(5.8e-6,13.6e-6,33.1e-6)*hfog(o.y,v.y,d,8000.)-vec3(uFogP.x*hfog(o.y,v.y,d,1200.)+uFogP.y*hfog(o.y-uFogP.w,v.y,d,uFogP.z)));}
vec3 aerial(vec3 c,vec3 o,vec3 v){vec3 t=airT(o,v),n=normalize(v);return c*t+skyL(normalize(vec3(n.x,max(n.y,.012),n.z)))*(1.-t);}
float cloudSh(vec2 p){if(uCloud.w<=0.)return 1.;vec2 q=(p+uSunDir.xz/max(uSunDir.y,.15)*900.)/5200.+uCloud.yz;float n=texture2D(uNoise,q).r*.7+texture2D(uNoise,q*3.7).g*.3;return 1.-uCloud.w*smoothstep(-.04,.14,n-(1.-uCloud.x));}`;
const DOME_V = 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;gl_Position.z*=.9999999;}';
const DOME_F = `precision highp float;varying vec3 vD;uniform float uNight,uStep,uDisc,uAlt,uGk;uniform vec3 uLit,uAmb,uMoon,uAmbU;${ENV}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float cl(vec2 p,vec2 pf,float y,float l){vec2 q=p/5200.+uCloud.yz,z=pf/5200.+uCloud.yz;float n=textureLod(uNoise,q+y*vec2(.021,.013),l+2.6).r*.58+textureLod(uNoise,q*3.7+uTime*.0002+y*vec2(.07,-.05),l+2.8).g*.27+textureLod(uNoise,z*11.+y*vec2(-.13,.10),l+3.2).g*.12+textureLod(uNoise,z*29.+y*vec2(.17,-.21),l+3.9).g*.05;return clamp((n-(1.-uCloud.x)-y*y*(.34-.2*uCloud.x)+.02)*4.2,0.,1.);}
void main(){vec3 d=normalize(vD),c=skyL(d);vec3 sd=uSunDir;float cs=dot(d,sd);
if(uNight>0.&&d.y>0.){vec3 g=d*190.,i=floor(g);float r=h3(i);if(r>.9925){vec3 f=fract(g)-.5;c+=vec3(.9,.95,1.)*uNight*.012*smoothstep(.45,.0,length(f))*(r-.99)*120.*(.7+.3*sin(uTime*4.+r*900.));}float m=dot(d,uMoon);c+=uNight*(vec3(.75,.78,.8)*smoothstep(.99994,.99996,m)*.35+vec3(.02,.025,.035)*pow(max(m,0.),350.));}
float sunV=1.;if(d.y>.004){float s=d.y,B=1000.,H=460.,R=6371e3;float t0=-R*s+sqrt(R*R*s*s+2.*R*B),t1=-R*s+sqrt(R*R*s*s+2.*R*(B+H));if(t0<9e4){float n=uStep,dt=(t1-t0)/n,T=1.;vec3 L=vec3(0.);float j=.42+.16*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),lv=max(0.,log2(t0/9000.)+.5);float ph=.55+.9*pow(max(cs,0.),6.)+2.5*pow(max(cs,0.),60.);
for(float k=0.;k<n;k++){float t=t0+(k+j)*dt,y=(k+j)/n;float sp=t1-t0;vec2 p=d.xz*(t0+(t-t0)*min(1.,420./sp)),pf=d.xz*(t0+(t-t0)*min(1.,60./sp));float a=cl(p,pf,y,lv);if(a>.003){float od=a*min(dt,260.)*.0085,q=cl(p+sd.xz*260./max(sd.y,.25),pf+sd.xz*260./max(sd.y,.25),min(1.,y+.3),lv+.5);float li=exp(-q*2.4-(1.-y)*uCloud.x*1.6)*(1.-exp(-od*5.-.4));vec3 e=uLit*li*ph+uAmb*(.55+.45*y);float w=1.-exp(-od);L+=T*w*e;T*=1.-w;if(T<.02)break;}}
float fa=exp(-t0/42000.)*smoothstep(.004,.07,d.y);c=mix(c,c*T+L,fa);sunV=mix(1.,T,fa);}}
c+=uSunCol*uDisc*sunV*sunV*(smoothstep(.999955,.99998,cs)*60.+pow(max(cs,0.),2200.)*.6+pow(max(cs,0.),160.)*.02);
{float f=uFogP.y*uFogP.z*exp(-max(uAlt-uFogP.w,-uFogP.z)/uFogP.z)/max(d.y,.015);c=mix(skyL(normalize(vec3(d.x,max(d.y,.012),d.z))),c,exp(-f));}
if(uGk>.5)c=mix(c,vec3(.17,.155,.12)*(uAmbU*.34+uSunCol*.32*max(uSunDir.y,0.)),smoothstep(.01,-.07,d.y)); /* 給車子反射用：地平線以下是地面，不是天空 */
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

export class Env {
  constructor(renderer, scene, W, sunLight, q = {}) {
    this.r = renderer; this.scene = scene; this.W = W; this.sun = sunLight; this.wx = { ...WEATHER.clear }; this.hour = 9; this.doy = 300; this.weather = 'clear'; this.alt = 0; this.cars = new Set(); this.flash = 0; this.t = 0;
    this.data = new Uint16Array(LW * LH * 4); const tx = this.lut = new THREE.DataTexture(this.data, LW, LH, THREE.RGBAFormat, THREE.HalfFloatType); tx.wrapS = THREE.RepeatWrapping; tx.minFilter = tx.magFilter = THREE.LinearFilter;
    Object.assign(W.shared, this.u = { uSky: { value: tx }, uNoise: { value: null }, uFogP: { value: new THREE.Vector4(4e-6, 0, 300, 0) }, uCloud: { value: new THREE.Vector4(.3, 0, 0, 0) }, uWx: { value: new THREE.Vector4() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uWindV: { value: new THREE.Vector3() }, uCarSun: { value: 1 }, uAmbU: { value: new THREE.Color() } }); // uWx = 濕、雨、雪、雪線
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(this.hemi); const du = this.du = { ...this.u, uTime: W.shared.uTime, uNight: { value: 0 }, uStep: { value: q.clouds || 10 }, uDisc: { value: 1 }, uGk: { value: 0 }, uAlt: { value: 0 }, uLit: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uMoon: { value: new THREE.Vector3(.3, .6, -.7).normalize() } };
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.ShaderMaterial({ vertexShader: DOME_V, fragmentShader: DOME_F, uniforms: du, side: THREE.BackSide, depthWrite: false })); this.dome.frustumCulled = false; this.dome.renderOrder = 4; /* 最後才畫：雲是逐點算的，被山和樹擋住的地方不用算 */ scene.add(this.dome);
    this.es = new THREE.Scene(); this.ed = new THREE.Mesh(this.dome.geometry, this.dome.material); this.ed.frustumCulled = false; this.es.add(this.ed); this.pm = new Mirror(renderer, this.es); this.drops = precip(this, q.drops || 7000); scene.add(this.drops.rain, this.drops.snow); }
  async load(root = './') { const t = await again(() => new THREE.TextureLoader().loadAsync(root + 'data/tex/noise.png')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; this.u.uNoise.value = t; }
  /** month/day/hour（台灣時間）、weather、alt 場地海拔 */
  set(o = {}) { if (o.month) this.doy = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][o.month - 1] + (o.day || 15); if (o.hour != null) this.hour = o.hour; if (o.weather) this.weather = o.weather; if (o.alt != null) this.alt = o.alt; this.wx = { ...WEATHER[this.weather] }; this.bake(true); }
  dirAt(hour) { const [lo, la] = lonlat(this.W.cx || 25e4, this.W.cy || 26e5); return sunPos(this.doy, hour, lo, la); }
  bake(full) {
    const w = this.wx, sd = this.sd = this.dirAt(this.hour), hz = w.haze, o = [0, 0, 0], h0 = clamp(this.alt, 0, 3900), oc = sst(.45, .97, w.cover), D = this.data, H = THREE.DataUtils.toHalfFloat; trans(h0, sd[1], hz, o); const vis = sst(-.012, .012, sd[1]), sc = o.map(v => v * S0 * vis);
    const E = [0, 0, 0], G = [0, 0, 0], buf = new Float32Array(LW * LH * 3); let wt = 0;
    for (let j = LH / 2; j < LH; j++) { const q = (j + .5) / LH * 2 - 1, el = q * q * PI / 2, y = sin(el), c = cos(el), dw = 2 * q / (LH / 2) * PI / 2 * c * y; for (let i = 0; i < LW; i++) { const a = ((i + .5) / LW - .5) * 2 * PI; scatter(cos(a) * c, y, sin(a) * c, h0, sd, hz, o); const k = (j * LW + i) * 3; for (let n = 0; n < 3; n++) { buf[k + n] = o[n]; E[n] += o[n] * dw * 2 * PI / LW; } } }
    // 夜空底光
    const nt = sst(.02, -.2, sd[1]); this.night = nt; const nb = [.0042, .0062, .0112]; for (let n = 0; n < 3; n++) E[n] += nb[n] * nt * PI;
    // 雲層：把直射光的一部分變成散射光
    const att = lerp(1, .42, w.dark), Eg = E.map((v, n) => (v + sc[n] * max(0, sd[1])) * att), gy = Eg.reduce((a, b) => a + b) / 3, Lo = [.95, 1, 1.06].map(t => gy * t / PI * .95);
    for (let j = LH / 2; j < LH; j++) { const q = (j + .5) / LH * 2 - 1, y = sin(q * q * PI / 2); for (let i = 0; i < LW; i++) { const k = (j * LW + i) * 3, m = (LH - 1 - j) * LW + i; for (let n = 0; n < 3; n++) { const v = lerp(buf[k + n] + nb[n] * nt * (1.25 - y * .5), Lo[n] * (.82 + .36 * y), oc); D[(j * LW + i) * 4 + n] = H(v); D[m * 4 + n] = H(v * lerp(1, .32, sst(0, .35, y))); } D[(j * LW + i) * 4 + 3] = D[m * 4 + 3] = H(1); } }
    this.lut.needsUpdate = true; const dir = 1 - sst(.5, .93, w.cover) * (1 - .04 * (1 - w.dark)), Ed = E.map((v, n) => lerp(v * (1 + w.cover * .15), Eg[n], oc)); this.dirF = dir;
    // 夜間改用月光
    const u = this.u, moon = nt > .5, L = this.sun, md = this.du.uMoon.value; if (moon) { u.uSunDir.value.copy(md); u.uSunCol.value.setRGB(.030 * nt * dir, .036 * nt * dir, .048 * nt * dir); } else { u.uSunDir.value.set(...sd); u.uSunCol.value.setRGB(sc[0] * dir, sc[1] * dir, sc[2] * dir); }
    this.du.uDisc.value = moon ? 0 : 1; this.du.uNight.value = nt * (1 - oc); const sl = Math.hypot(sd[0], sd[2]) || 1, ly = max(u.uSunDir.value.y, .035); L.position.set(u.uSunDir.value.x, ly, u.uSunDir.value.z); L.color.copy(u.uSunCol.value); const mxc = max(L.color.r, L.color.g, L.color.b, 1e-4); L.color.multiplyScalar(1 / mxc); L.intensity = mxc; L.visible = true; L.castShadow = dir > .06; // 光色與強度分開，避免超出範圍
    const ground = [.30, .29, .24].map((a, n) => a * (Ed[n] * .8 + sc[n] * dir * max(0, sd[1]) * .75)), m = max(...Ed, ...ground, 1e-4), yb = (Ed[0] + Ed[1] + Ed[2]) / 3; Ed.forEach((v, n) => { Ed[n] = lerp(v, yb, .72); }); this.hemi.color.setRGB(Ed[0] / m, Ed[1] / m, Ed[2] / m); this.hemi.groundColor.setRGB(ground[0] / m, ground[1] / m, ground[2] / m); this.hemi.intensity = m * 2.3; u.uAmbU.value.setRGB(...Ed);
    this.du.uLit.value.setRGB(...sc.map((v, n) => (v * .30 + (moon ? .01 : 0)) * lerp(1, .5, w.dark))); this.du.uAmb.value.setRGB(...Ed.map(v => v / PI * lerp(1.05, .82, w.dark)));
    u.uFogP.value.set(BM * 1.11 * hz, w.fog, w.fh, (this.base ?? this.alt)); u.uWx.value.set(w.wet, w.rain, w.snow, w.snow ? max(1800, 2700) : 99999); u.uCloud.value.x = w.cover; u.uCloud.value.w = (moon ? 0 : 1 - oc) * .82 * sst(.2, .4, w.cover); const wa = 2.4; u.uWindV.value.set(cos(wa) * w.wind, w.wind, sin(wa) * w.wind);
    const Y = .2126 * Ed[0] + .7152 * Ed[1] + .0722 * Ed[2] + (.2126 * sc[0] + .7152 * sc[1] + .0722 * sc[2]) * dir * max(sd[1], .12) * .85 + .10; this.lum = Y; this.exposure = 3.05 / Math.pow(Y, .80) * (moon ? 1.55 : lerp(.74, 1, sst(.02, .38, sd[1]))) * lerp(.82, 1, clamp(dir, 0, 1)) * lerp(1, .8, w.fog > .004 ? 1 : 0) * lerp(1, .5, w.snow) * lerp(1.08, .62, sst(.2, 1, w.dark)); this.envDirty = true; this.sunReq = full; }
  /** 山體遮蔽圖：日照方向改變後重算 */
  async shade() { const d = this.u.uSunDir.value, n = 512, W = this.W, id = this.sid = (this.sid || 0) + 1; if (!W.workers.length) return; const a = await W.run('sun', [d.x, max(d.y, .02), d.z, n], -9); if (id !== this.sid) return; this.sm = a; const t = new THREE.DataTexture(a, n, n, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; W.shared.uSunMap.value?.dispose?.(); W.shared.uSunMap.value = t; }
  sunAt(x, z) { if (!this.sm) return 1; const H = this.W.shared.uHalf.value, n = 512, i = clamp((x + H) / (2 * H) * n | 0, 0, n - 1), j = clamp((z + H) / (2 * H) * n | 0, 0, n - 1); return this.sm[j * n + i] / 255; }
  /** 車身反射用的周圍景色：繞車一圈沿高度圖往外走，記下每個方位、仰角看到的山和樹有多遠，著色器再去衛星圖取色 */
  ringInit(GL) {
    const A = 192, E = 40, H = this.H = { A, E, b: new Float32Array(A * E * 4), i: -1, o: null, t: new THREE.DataTexture(new Float32Array(A * E * 4), A, E, THREE.RGBAFormat, THREE.FloatType), uO: { value: new THREE.Vector3(0, -1e5, 0) } }; H.t.wrapS = THREE.RepeatWrapping; H.t.needsUpdate = true;
    const m = this.rm = new THREE.Mesh(this.dome.geometry, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...this.W.shared, uHz: { value: H.t }, uO: H.uO }, vertexShader: DOME_V, fragmentShader: 'precision highp float;varying vec3 vD;uniform sampler2D uHz;uniform vec3 uO,uAmbU;' + GL + `
vec3 alb(vec2 p){vec3 s=sat(p);return s*1.45/(1.+dot(s,vec3(.3,.6,.1))*1.1)+.004;}
void main(){vec3 d=normalize(vD);float el=asin(clamp(d.y,-1.,1.)),az=atan(d.z,d.x)/6.283185+.5;vec2 n=d.xz/max(length(d.xz),1e-4);
if(el>0.){vec2 j=(texture2D(uNoise,vec2(az*31.,el*7.)).rg-.5)*vec2(.009,.022);vec4 h=texture2D(uHz,vec2(az+j.x,sqrt(clamp(el+j.y*min(1.,el*30.),0.,1.19)/1.2)));if(el>1.19||h.r<=0.)discard;vec2 p=uO.xz+n*h.r;float k=texture2D(uNoise,vec2(az*11.,el*4.)+h.r*.01).r;vec3 c=mix(alb(p),vec3(.030,.044,.016)*(.3+1.9*k),h.b);c*=uAmbU*.34+uSunCol*.32*h.g*sunv(p);gl_FragColor=vec4(aerial(c,uO,vec3(n.x*h.r,h.r*tan(el),n.y*h.r)),1.);}
else{float r=min(1./max(-d.y,.003),320.);vec2 p=uO.xz+n*r;float k=texture2D(uNoise,p*.21).r*.6+texture2D(uNoise,p*.9).g*.4;vec3 c=alb(p)*(.55+.9*k)*(uAmbU*.34+uSunCol*.32*max(uSunDir.y,0.)*sunv(p));gl_FragColor=vec4(c*mix(1.,.35,smoothstep(.35,.8,-d.y)),1.);}}` })); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; this.es.add(m); }
  ring(x, y, z, n = 12) {
    const H = this.H; if (!H) return; const { A, E, b } = H, TC = globalThis.TC; if (H.i < 0) { if (H.o && Math.hypot(H.o[0] - x, H.o[2] - z) < 3 && Math.abs(H.o[1] - y) < 1.5) return; H.o = [x, y, z]; H.i = 0; b.fill(0); H.tr = (this.W.trunks?.(x, z, 34) || []).map(k => ({ a: Math.atan2(k.z - z, k.x - x), d: Math.max(1.6, Math.hypot(k.x - x, k.z - z)) })).sort((p, q) => p.d - q.d); }
    const [ox, oy, oz] = H.o, s = this.u.uSunDir.value, set = (i, e0, e1, d, l, t) => { for (let j = Math.max(0, Math.ceil(Math.sqrt(Math.max(e0, 0) / 1.2) * E - .5)); j < E; j++) { const v = (j + .5) / E; if (v * v * 1.2 > e1) break; const k = (j * A + i) * 4; if (b[k] && b[k] < d) continue; b[k] = d; b[k + 1] = l; b[k + 2] = t; b[k + 3] = 1; } };
    for (let c = 0; c < n && H.i < A; c++, H.i++) { const i = H.i, a = ((i + .5) / A - .5) * 2 * Math.PI, cx = Math.cos(a), cz = Math.sin(a); let top = -.2;
      for (let d = 4; d < 11000; d *= 1.19) { const px = ox + cx * d, pz = oz + cz * d, o = TC.sample(px, pz, d * .06), tr = (o.tree || 0) > .4 && (o.road || 0) < .4 && d > 12 ? 1 : 0, h = o.h + tr * (6 + 5 * Math.sin(px * .7 + pz * 1.3) ** 2), e = Math.atan2(h - oy, d); if (e > top) { if (e > 0) { const q = Math.max(1, d * .08), gx = (TC.height(px + q, pz) - TC.height(px - q, pz)) / (2 * q), gz = (TC.height(px, pz + q) - TC.height(px, pz - q)) / (2 * q); set(i, top, e, d, Math.max(0, (s.y - gx * s.x - gz * s.z) / Math.hypot(1, gx, gz)), tr); } top = e; } }
      for (const t of H.tr) { const w = Math.abs(Math.atan2(Math.sin(a - t.a), Math.cos(a - t.a))) * t.d; if (w < 2.3) set(i, Math.atan2(1.2 + w * .5, t.d), Math.atan2(8.5 - w * 1.4, t.d), t.d, .35, 1); else if (w < .25) set(i, 0, 1, t.d, .2, 1); } }
    if (H.i >= A) { H.i = -1; H.t.image.data.set(b); H.t.needsUpdate = true; H.uO.value.set(...H.o); this.rm.visible = true; this.envSoon = true; } }
  /** 讓一般材質（車輛等）吃到同一套大氣與環境反射 */
  car(M) { const L = Array.isArray(M) ? M : Object.values(M).filter(m => m && m.isMaterial); for (const m of L) { if (this.cars.has(m) || !m.isMeshStandardMaterial) continue; this.cars.add(m); m.envMap = this.envTex || null; m.envMapIntensity = this.H ? (m.isMeshPhysicalMaterial ? 1 : .85) : .72; const old = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { old.call(m, s, r); Object.assign(s.uniforms, this.u, { uTime: this.W.shared.uTime }); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCarSun;' + dedupe(ENV, s.fragmentShader)).replace('vec4 diffuseColor = vec4( diffuse, opacity );', m.metalness > .5 ? '$&' : '/* 曝光是照地面調的，漆色照原樣打光會亮一倍、紅變粉、米變白 */vec4 diffuseColor=vec4(diffuse*(.50+.50*exp(-14.*dot(diffuse,vec3(.2126,.7152,.0722)))),opacity);').replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color*=uCarSun;')).replace('#include <lights_fragment_maps>', `\nradiance=vec3(0.);clearcoatRadiance=vec3(0.); /* three 會把天光再當反射加一次，環境圖已經有了，不清掉整台車會蒙一層灰 */\nirradiance*=${m.userData.dim ? '1.2' : '.95'};\n` + THREE.ShaderChunk.lights_fragment_maps.replace(/irradiance \+= getIBLIrradiance\( geometryNormal \);/, '') + `\n{const vec3 L=vec3(.2126,.7152,.0722);radiance=mix(vec3(dot(radiance,L)),radiance,${m.userData.dim ? '.35' : this.H ? '.8' : '.55'});${m.userData.dim ? 'irradiance=mix(vec3(dot(irradiance,L)),irradiance,.4);' : ''}clearcoatRadiance=mix(vec3(dot(clearcoatRadiance,L)),clearcoatRadiance,${this.H ? '.8' : '.55'});}\n`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + AIR); }; m.customProgramCacheKey = () => key.call(m) + '|env' + (m.userData.dim || '') + (m.metalness > .5 ? 'm' : ''); m.needsUpdate = true; } }
  /** 天氣 → 物理地面狀態 */
  ground(g, y) { g.wet = this.wx.wet; g.snow = this.wx.snow * sst(this.u.uWx.value.w - 250, this.u.uWx.value.w + 150, y); }
  /** 車頭燈：掛在車身上。lampOn：null 自動（天黑或霧雨時開近燈）、0 關、1 近燈、2 遠燈 */
  lamps(root, s) { if (!this.spot) { const l = this.spot = new THREE.SpotLight(0xfff1dc, 0, 90, .52, .75, 1.7); l.castShadow = false; this.lampOn = null; } this.spot.position.set(0, .28, -s.L * .5 - .35); this.lampZ = -s.L * .5; root.add(this.spot, this.spot.target); this.beam(1); }
  /** 近燈照車前一片，遠燈抬高、照遠。只用一盞燈，切換不必重編材質 */
  beam(m) { const l = this.spot, b = m === 2 ? { I: 9, a: .60, p: 1, d: 300, k: .45, y: .15, z: 24 } : { I: 11, a: .74, p: .9, d: 60, k: .95, y: -1.0, z: 9 }; l.angle = b.a; l.penumbra = b.p; l.distance = b.d; l.decay = b.k; l.target.position.set(0, b.y, this.lampZ - b.z); this.beamI = b.I; }
  pmrem(all) { const P = this.pm, U = this.du, d = U.uDisc.value, tm = this.r.toneMapping; if (all || P.i < 0) { P.i = 0; this.envDirty = this.envSoon = false; } U.uDisc.value = 0; U.uGk.value = 1; this.r.toneMapping = THREE.NoToneMapping; let t; do t = P.step(); while (all && !t); this.r.toneMapping = tm; U.uDisc.value = d; U.uGk.value = 0; if (t) { this.envTex = t; for (const m of this.cars) m.envMap = t; } }
  /** 換畫質時收掉：天空表、反射圖、周圍景色表 */
  dispose() { this.lut.dispose(); this.H?.t.dispose(); this.rm?.material.dispose(); this.pm.dispose(); }
  update(dt, cam) { if (this.spot) { const on = this.lampOn ?? (this.lum < .55 || this.wx.fog > .001 ? 1 : 0); if (on !== this._l) { this._l = on; if (on) this.beam(on); this.onLamp?.(on); } this.spot.intensity = on ? this.beamI * (this.lum < .55 ? 1 : .35) * (this.lampK ?? 1) : 0; } this.t += dt; const u = this.u, w = this.wx, W = this.W; W.shared.uTime.value = this.t; this.du.uAlt.value = cam.position.y; u.uCloud.value.y += dt * w.wind * .0000022 * 60 / 60 * 8; u.uCloud.value.z += dt * w.wind * .0000014 * 8; if (this.sunReq) { this.sunReq = false; this.shade(); }
    /* 換天氣時一次做完；開車途中只是周圍的山變了，分二十格慢慢做 */ if (this.envDirty || this.envSoon || this.pm.i >= 0) this.pmrem(this.envDirty); 
    if (this.weather === 'typhoon' || this.lightning) { if (Math.random() < dt * .06) this.flash = 1; } this.flash *= exp(-dt * 7); { const c = this.W.trunks?.(cam.position.x, cam.position.z, 13)?.length || 0, k = max(1 - this.sunAt(cam.position.x, cam.position.z), min(1, c / 9) * .5) * this.dirF; this.ad = this.ad == null || dt > .5 ? k : lerp(this.ad, k, 1 - exp(-dt * .9)); } this.r.toneMappingExposure = this.exposure * (1 + .65 * this.ad) * (1 + this.flash * 1.6 * (Math.random() * .4 + .8)); this.drops.update(dt, cam, w); }
}
/** 車身反射圖：跟 three 的 PMREMGenerator.fromScene 做一樣的事，但可以一格做一小步，不會每開幾公尺就停一下。兩張輪流用，不重複配置記憶體 */
class Mirror {
  constructor(r, scene) { this.r = r; this.es = scene; this.g = new THREE.PMREMGenerator(r); this.i = -1; this.k = 0; this.g._setSize(256); this.T = [0, 1].map(() => this.g._allocateTarget()); this.cam = new THREE.CubeCamera(.1, 10, null); this.cam.coordinateSystem = r.coordinateSystem; this.cam.updateCoordinateSystem(); this.cam.updateMatrixWorld(); this.L = this.T[0].texture.mipmaps.length; }
  /** 步驟：0–5 拍六個面，6 最清楚的一層，7–12 第二層（最重，一次一面），之後每步一層。做完才回傳新的貼圖 */
  step() {
    const { r, g } = this, src = g._getSourceTarget(true), T = this.T[this.k], i = this.i++, old = r.getRenderTarget(), ac = r.autoClear, face = (t, f, lod, sc, cam) => { const n = t.width >> lod; t.viewport.set(0, 0, n, n); r.setRenderTarget(t, f, lod); r.render(sc, cam); t.viewport.set(0, 0, t.width, t.height); }; let out = null;
    r.autoClear = true;
    if (i < 6) { const a = src.texture.mipmapsAutoUpdate; src.texture.mipmapsAutoUpdate = i === 5; face(src, i, 0, this.es, this.cam.children[i]); src.texture.mipmapsAutoUpdate = a; }
    else { const lod = i === 6 ? 0 : i < 13 ? 1 : i - 11, M = this.L - 1, S = g._cubeSize, rough = THREE.PMREMGenerator.lodToRoughness(lod, M); this.mats(); const m = lod > M - 3 ? g._integrationMaterial : g._ggxMaterial, u = m.uniforms; u.envMap.value = src.texture; u.roughness.value = rough; if (m === g._ggxMaterial) u.lodBias.value = rough > 0 ? Math.log2(S) + .5 * Math.log2(6 / (256 * Math.pow(rough, 4))) + .5 : 0; else u.sourceLod.value = Math.log2(S / 16);
      const c = g._cubeMapGenerator, b = c._boxMesh, C = c._cubeCamera; if (C.coordinateSystem !== r.coordinateSystem) { C.coordinateSystem = r.coordinateSystem; C.updateCoordinateSystem(); } C.updateMatrixWorld(); b.material = m; for (const f of lod === 1 ? [i - 7] : [0, 1, 2, 3, 4, 5]) face(T, f, lod, b, C.children[f]); if (lod === M) { out = T.texture; this.i = -1; this.k ^= 1; } }
    r.setRenderTarget(old); r.autoClear = ac; return out; }
  dispose() { this.g.dispose(); for (const t of this.T) t.dispose(); }
  /** three 把這兩個材質藏在第一次使用時才建，先用最小的尺寸跑一次讓它建好 */
  mats() { const g = this.g; if (g._ggxMaterial) return; const S = g._cubeSize, s = g._sourceTarget; g._sourceTarget = null; g._setSize(16); g._getSourceTarget(true); const t = g._allocateTarget(); g._applyPMREM(t); t.dispose(); g._sourceTarget.dispose(); g._cubeSize = S; g._sourceTarget = s; }
}
const dedupe = (g, f) => /uniform float uTime/.test(f) ? g.replace('uniform float uTime;', '') : g;
export const AIR = 'gl_FragColor.rgb=aerial(gl_FragColor.rgb,cameraPosition,(vec4(-vViewPosition,0.)*viewMatrix).xyz);\n';

/* ---------- 雨絲與雪片：鏡頭周圍的循環盒 ---------- */
function precip(env, N) {
  const mk = (n, snow) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('rnd', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...env.u, uTime: env.W.shared.uTime, uOff: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uA: { value: 1 } }, vertexShader: `attribute vec4 rnd;uniform vec3 uOff,uVel;uniform float uTime;varying float vA;varying vec2 vU;void main(){vec3 B=${snow ? 'vec3(26.,16.,26.)' : 'vec3(30.,18.,30.)'};vec3 p=(fract(rnd.xyz+uOff/B*(1.+${snow ? '.0' : '0.'}))-.5)*B;${snow ? 'p+=vec3(sin(uTime*1.3+rnd.w*40.),0.,cos(uTime*1.1+rnd.w*60.))*.25;' : ''}vec3 V=normalize(p);float d=length(p);
${snow ? 'vec4 q=viewMatrix*vec4(p+cameraPosition,1.);float s=(.006+rnd.w*.010)+d*.0008;q.xy+=vec2(position.x,position.y*2.-1.)*s;' : 'vec3 D=uVel*.018*(.7+.6*rnd.w),S=normalize(cross(V,D));float w=.0011+d*.00055;vec4 q=viewMatrix*vec4(p+cameraPosition+D*position.y+S*position.x*w,1.);'}
vU=vec2(position.x,position.y);vA=smoothstep(.4,1.6,d)*(1.-smoothstep(9.,14.,d));gl_Position=projectionMatrix*q;}`, fragmentShader: `varying float vA;varying vec2 vU;uniform vec3 uAmbU,uSunCol;uniform float uA;void main(){float a=vA*uA*${snow ? '(1.-smoothstep(.3,1.,length(vec2(vU.x,vU.y*2.-1.))))*.9' : '(1.-abs(vU.x))*vU.y*(1.-vU.y)*4.*.34'};gl_FragColor=vec4((uAmbU*.32+uSunCol*.05)*${snow ? '1.0' : '1.15'},a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; o.visible = false; return o; };
  const rain = mk(N, false), snow = mk(N * .7 | 0, true), off = new THREE.Vector3(), lc = new THREE.Vector3(1e9), v = new THREE.Vector3();
  return { rain, snow, update(dt, cam, w) { const u = env.u.uWindV.value; for (const [m, on, fy] of [[rain, w.rain, -9], [snow, w.snow, -1.3]]) { m.visible = on > 0; if (!on) continue; m.geometry.instanceCount = Math.floor((m === rain ? N : N * .7) * Math.min(1, on)); v.set(u.x * .8, fy, u.z * .8); const U = m.material.uniforms; m.userData.o = (m.userData.o || new THREE.Vector3()).addScaledVector(v, dt); U.uOff.value.copy(m.userData.o).sub(cam.position); U.uVel.value.copy(v); U.uA.value = .55 + .45 * on; } lc.copy(cam.position); } };
}
