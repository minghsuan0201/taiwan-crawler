/* 地表 8 層貼圖混合、岩石、河水。天空、霧、濕度、積雪來自 sky.js 的共用 uniform */
import { got, has } from './again.js'; import * as THREE from 'three';
import { ENV, AIR } from './sky.js';
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;
export const SAT = ENV + `uniform sampler2D uSat,uIsl,uSunMap;uniform vec4 uIslB;uniform vec3 uCam;uniform float uHalf;
vec3 sat(vec2 p){vec2 u=(p+uHalf)/(2.*uHalf);vec2 q=vec2(uIslB.x+p.x*uIslB.z,uIslB.y-p.y*uIslB.w);vec3 f=texture2D(uIsl,q).rgb;float e=max(abs(p.x),abs(p.y));return mix(texture2D(uSat,u).rgb,f,smoothstep(uHalf-500.,uHalf-80.,e));}
float sunv(vec2 p){float e=max(abs(p.x),abs(p.y));return mix(texture2D(uSunMap,(p+uHalf)/(2.*uHalf)).r,1.,smoothstep(uHalf-300.,uHalf-50.,e))*cloudSh(p);}`;
/** 查「畫面上現在畫出來的地面」：遠處地面用比較粗的格子畫，和真實高度差到幾公尺。x＝高（沒資料時 -1e5）、y＝坡度 */
export const GND = `uniform highp sampler2DArray uGH;uniform sampler2D uGM;uniform vec3 uGW;uniform float uLodK;
vec2 gnd(vec2 p,vec3 cam){vec2 c=(p-uGW.xy)/32.;if(min(c.x,c.y)<0.||max(c.x,c.y)>=128.)return vec2(-1e5,0.);vec4 m=floor(texelFetch(uGM,ivec2(c),0)*255.+.5);if(m.w<1.)return vec2(-1e5,0.);
float s=float(16<<int(m.z)),st=m.z>2.5?uGW.z:1.;vec2 q=(p/s-floor(p/s))*64./st;ivec2 i=min(ivec2(q),ivec2(int(64./st)-1));vec2 f=q-vec2(i),h;int e=int(st),y=int(m.x);ivec2 a=i*e;
vec2 h0=texelFetch(uGH,ivec3(a,y),0).xy,h1=texelFetch(uGH,ivec3(a+ivec2(e,0),y),0).xy,h2=texelFetch(uGH,ivec3(a+ivec2(0,e),y),0).xy,h3=texelFetch(uGH,ivec3(a+ivec2(e,e),y),0).xy;
if(((i.x+i.y)&1)==1)h=f.x+f.y<1.?h0+(h1-h0)*f.x+(h2-h0)*f.y:h3+(h2-h3)*(1.-f.x)+(h1-h3)*(1.-f.y);else h=f.x>f.y?h0+(h1-h0)*f.x+(h3-h1)*f.y:h0+(h3-h2)*f.x+(h2-h0)*f.y;
return vec2(mix(h.x,h.y,smoothstep(.72,1.,distance(vec3(p.x,h.x,p.y),cam)/(s*uLodK))),length(vec2(h1.x-h0.x,h2.x-h0.x))*64./(s*st));}
vec3 root(vec3 b,float H,vec3 cam){vec2 g=gnd(b.xz,cam);return g.x<-9e4?b:vec3(b.x,g.x-.04-H*(.004+.011*g.y),b.z);}\n`;
/* 影子貼圖沒有縮圖層，指定第 0 層結果一樣，但兩層影子就只會查用得到的那一層 */
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/texture\( shadowMap, (vec3\( shadowCoord\.xy \+ vogelDiskSample\( \d, 5, phi \) \* radius, shadowCoord\.z \)) \)/g, 'textureLod( shadowMap, $1, 0.0 )');
const ARR = `uniform sampler2DArray uTC,uTN;`;
/** 直射光乘上山體與雲的遮蔽；背光面柔化陰影邊界 */
/* 車底接地陰影與底盤燈：uCs＝車底中心與高度、uCd＝車身朝向與半寬半長、uCt／uCe＝拖車的、uGl＝燈色 */
const UND = 'uniform vec4 uCs,uCd,uCt,uCe;uniform vec3 uGl;uniform float uGu,uSzR;\n', under = 'float occ=0.,glw=0.;{vec3 d=vP-uCs.xyz;vec2 k=abs(vec2(dot(d.xz,vec2(uCd.y,-uCd.x)),dot(d.xz,uCd.xy)))/uCd.zw;float a=length(max(k-.45,0.)/vec2(.85,.62)),b=length(max(k-.55,0.)/vec2(1.5,.75)),h=1.-smoothstep(.1,1.2,-d.y);occ=(1.-smoothstep(0.,1.,a))*h;glw=pow(1.-smoothstep(0.,1.,b),1.6)*(1.-smoothstep(.5,2.2,abs(d.y)));}if(uCt.w>.5){vec3 d=vP-uCt.xyz;vec2 k=abs(vec2(dot(d.xz,vec2(uCe.y,-uCe.x)),dot(d.xz,uCe.xy)))/uCe.zw;occ=max(occ,(1.-smoothstep(0.,1.,length(max(k-.45,0.)/vec2(.85,.62))))*(1.-smoothstep(.1,1.2,-d.y)));}c*=1.-(.52+.24*uWx.x)*occ;', glow = 'totalEmissiveRadiance+=uGl*(diffuseColor.rgb+.012)*glw*(1.+occ);';
export const lit = (f, soft = true) => f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color*=sunv(vP.xz); vec3 lc0=directLight.color; float nl0=dot(nonPerturbedNormal,directLight.direction);' + (soft ? 'directLight.color*=smoothstep(-.03,.07,nl0);' : '')).replace(/(directLight\.color \*= [^;]*getSunShadow\([^;]*;)/, soft ? '$1 directLight.color=mix(lc0,directLight.color,smoothstep(.0,.05,nl0));' : '$1')).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + AIR);
/** 載入 8 層色彩與法線陣列。size 512（低畫質）改抓 data/tex/s/ 的小圖（tools/texsmall.py 做的），下載從 6 MB 變 1.5 MB；大圖已經存在手機裡就直接用大圖，不再抓。
    沒網路又只存過小圖時，中、高、極致先拿小圖放大頂著，W.lowTex 會是 true（畫面上會說），下次有網路就抓回大圖 */
export async function textures(W, root = './', size = 1024, on = () => {}) {
  const S = size, C = new Uint8Array(S * S * 4 * 8), N = new Uint8Array(S * S * 4 * 8); let k = 0;
  const raw = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, pic = async (u, o) => createImageBitmap(await (await got(u)).blob(), o), ctx = () => new OffscreenCanvas(S, S).getContext('2d', { willReadFrequently: true });
  const big = async (u, i) => { const b = await pic(u, { ...raw, resizeWidth: S, resizeHeight: S, resizeQuality: 'high' }), g = ctx(); g.drawImage(b, 0, 0); (i & 1 ? N : C).set(g.getImageData(0, 0, S, S).data, (i >> 1) * S * S * 4); b.close(); };
  /* 小的凹凸圖是直排三張灰階：左右斜、上下斜、高低，拼回同一個點的紅、綠、藍 */
  const small = async (u, i) => { const b = await pic(u, raw), g = ctx(), w = b.width, o = (i >> 1) * S * S * 4; g.imageSmoothingQuality = 'high'; if (i & 1) for (let c = 0; c < 3; c++) { g.drawImage(b, 0, c * w, w, w, 0, 0, S, S); const p = g.getImageData(0, 0, S, S).data; for (let j = 0; j < S * S * 4; j += 4) { N[o + j + c] = p[j]; N[o + j + 3] = 255; } } else { g.drawImage(b, 0, 0, w, w, 0, 0, S, S); C.set(g.getImageData(0, 0, S, S).data, o); } b.close(); };
  await Promise.all(Array.from({ length: 16 }, async (_, i) => { const f = `${i >> 1}_${i & 1 ? 'n' : 'c'}.webp`, a = `${root}data/tex/${f}`, s = `${root}data/tex/s/${f}`; if (S <= 512 && !await has(a)) await small(s, i); else try { await big(a, i); } catch (e) { if (!await has(s)) throw e; await small(s, i); W.lowTex = S > 512; } on(++k / 16); }));
  const mk = (d, cs) => { const t = new THREE.DataArrayTexture(d, S, S, 8); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = cs; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.source.data = { data: null, width: S, height: S, depth: 8 }; t.onUpdate = null; }; return t; };
  W.shared.uTC = { value: mk(C, THREE.SRGBColorSpace) }; W.shared.uTN = { value: mk(N, THREE.NoColorSpace) };
}
export function materials(W) {
  const sh = W.shared; if (!sh.uSunMap.value) { const t = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); t.needsUpdate = true; sh.uSunMap.value = t; }
  const PRE = 'float sz=modelMatrix[0][0];vec3 wp=vec3(modelMatrix[3][0]+position.x*sz,hh.x,modelMatrix[3][2]+position.z*sz);float dd=distance(wp,uCam);float mo=smoothstep(.72,1.,dd/(sz*uLodK));';
  const vtx = (s, dep) => { Object.assign(s.uniforms, sh); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 hh;attribute vec4 nn;attribute vec4 w0,w1,aux;uniform vec3 uCam;uniform float uLodK;varying vec4 vW0,vW1,vA;varying vec3 vP,vG,vRel;`)
    /* 高度和法線都慢慢變成上一層的樣子，換細節時明暗才不會跳 */
    .replace('#include <beginnormal_vertex>', `${dep === 1 ? '' : PRE}vec2 nm=mix(nn.xy,nn.zw,mo);vec3 objN=vec3(nm.x,sqrt(max(0.,1.-dot(nm,nm))),nm.y);vec3 objectNormal=normalize(vec3(objN.x*sz,objN.y,objN.z*sz));`)
    .replace('#include <begin_vertex>', `${dep === 1 ? PRE + 'vec3 objN=vec3(0.,1.,0.);' : ''}wp.y=mix(hh.x,hh.y,mo)${dep === 1 ? '-sz*.0016' : '-position.y*sz*.045'};vec3 transformed=vec3(position.x,wp.y-dd*dd*6.7e-8,position.z);vW0=w0;vW1=w1;vA=aux;vP=wp;vRel=wp-uCam;vG=objN;`).replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
#if defined(USE_SHADOWMAP)&&NUM_SUN_LIGHT_SHADOWS>0
vSunShadowWorldPosition.y+=position.y*sz*.045;vSunShadowWorldPosition.xyz+=shadowWorldNormal*sz*.011;
#endif`); };
  W.mat = new THREE.MeshStandardMaterial({ roughness: 1 });
  W.mat.onBeforeCompile = s => { vtx(s); s.fragmentShader = lit(s.fragmentShader).replace('#include <common>', '#include <common>\n' + UND + ARR + SAT + NOISE + `varying vec4 vW0,vW1,vA;varying vec3 vP,vG,vRel;
${W.hq > 1 ? '#define POM' : ''}
vec4 aC;vec3 aN,gV;float aW,aR,aS,pk;
// 導數一律在分支外先算好再傳進來：在分支裡取導數，真的顯示卡會在交界處冒出亂跳的雜點
void lay(float i,float w,vec2 uv,vec2 dx,vec2 dy,float str,float ro,float far,vec3 ax,vec3 ay,vec3 az,float dep){float sh=1.;
#ifdef POM
// 視差：沿視線在高度圖裡走 7 步，再朝太陽看兩點做小石頭的影子
if(pk>.01&&w>.12){vec3 v=vec3(dot(gV,ax),dot(gV,ay),max(abs(dot(gV,az)),.22));vec2 fs=v.xy/v.z*dep*pk,st=-fs/7.;vec2 u=uv+fs*.5;float lh=1.,h=0.,ph=0.,pl=1.;for(int k=0;k<8;k++){h=textureGrad(uTN,vec3(u,i),dx,dy).b;if(h>=lh)break;ph=h;pl=lh;u+=st;lh-=1./7.;}
if(lh<1.){float a=h-lh,b=pl-ph;u-=st*clamp(a/(a+b+1e-4),0.,1.);}uv=u;h=textureGrad(uTN,vec3(uv,i),dx,dy).b;vec3 l=vec3(dot(uSunDir,ax),dot(uSunDir,ay),max(dot(uSunDir,az),.16));vec2 ls=l.xy/l.z*dep*(1.-h);float o=max(textureGrad(uTN,vec3(uv+ls*.28,i),dx,dy).b-mix(h,1.,.28),textureGrad(uTN,vec3(uv+ls*.6,i),dx,dy).b-mix(h,1.,.6));sh=1.-smoothstep(-.02,.16,o)*.62*pk;}
#endif
vec4 c=textureGrad(uTC,vec3(uv,i),dx,dy),n=textureGrad(uTN,vec3(uv,i),dx,dy);mat2 r=mat2(.8,.6,-.6,.8);vec2 u2=r*uv*.23+.37;vec3 c2=textureGrad(uTC,vec3(u2,i),r*dx*.23,r*dy*.23).rgb;vec3 avg=textureLod(uTC,vec3(.5,.5,i),9.).rgb;
c.rgb*=mix(vec3(1.),c2/(avg+.01),.35+.4*far);float ww=w*(.12+n.b)*(.12+n.b)*(.2+w);aC+=vec4(c.rgb,n.b)*ww;vec2 q=(n.xy*2.-1.)*str;aN+=(ax*q.x+ay*q.y)*ww;aR+=ro*ww;aS+=sh*ww;aW+=ww;}
vec2 rip(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float h=h21(i),a=fract(t*1.3+h);f-=vec2(h21(i+3.1),h21(i+7.7))*.5-.25;float d=length(f)+1e-4;return f/d*sin((d-a*.45)*46.)*smoothstep(.07,.0,abs(d-a*.45))*(1.-a);}`)
    .replace('#include <map_fragment>', `
vec3 G=normalize(vG);float dc=distance(vP,uCam),far=smoothstep(12.,120.,dc),dt_=1.-smoothstep(260.,1100.,dc);vec2 q=vP.xz;vec4 nz=texture2D(uNoise,q/61.),nw=texture2D(uNoise,q/410.);
// 衛星圖一格十幾公尺，遠看邊界是糊的：用雜訊把邊界弄碎
vec3 S=sat(q+((nz.rg-.5)*26.+(texture2D(uNoise,q/233.).gr-.5)*70.)*smoothstep(120.,800.,dc));
aC=vec4(0.);aN=vec3(0.);aW=1e-5;aR=0.;aS=0.;gV=normalize(uCam-vP);pk=1.-smoothstep(9.,30.,dc);
// 陡坡留不住落葉與草，換成泥土與岩面
vec4 w0=vW0,w1=vW1;{float k=smoothstep(.90,.70,G.y+(nz.g-.5)*.16),m=w0.w*.7*k+w1.x*k;w0.w*=1.-.7*k;w1.x*=1.-k;w0.z+=m*.62;w0.y+=m*.38;}
const vec3 X=vec3(1.,0.,0.),Y=vec3(0.,1.,0.),Z=vec3(0.,0.,1.);
vec3 Dx=dFdx(vRel),Dy=dFdy(vRel);if(dt_>0.){
// 貼圖從三種角度貼：平放、斜 45 度、直立，選最貼近坡面的那個，石頭才不會在坡上被拉長
float ap=abs(G.x)-abs(G.z)+(nz.b-.5)*.22>0.?1.:0.,gy_=G.y+(nz.g-.5)*.10,s2=smoothstep(.44,.32,gy_),st=s2>0.?s2:smoothstep(.91,.85,gy_);vec3 sx=ap>.5?Z:X,sn_=ap>.5?X*sign(G.x):Z*sign(G.z),kn=(sn_+Y)*.70710678,kd=(sn_-Y)*.70710678;
vec3 ax_=X,ay_=Z,az_=Y,by_=kd,bz_=kn;if(s2>0.){ax_=sx;ay_=kd;az_=kn;by_=-Y;bz_=sn_;}
vec2 qa=vec2(dot(vP,ax_),dot(vP,ay_)),aX=vec2(dot(Dx,ax_),dot(Dx,ay_)),aY=vec2(dot(Dy,ax_),dot(Dy,ay_)),sd=vec2(dot(vP,sx),dot(vP,by_)),sX=vec2(dot(Dx,sx),dot(Dx,by_)),sY=vec2(dot(Dy,sx),dot(Dy,by_));
#define LY(i,w,sz,str,ro,dp) if(w>.02){if(st>.02)lay(i,w*st,sd/sz,sX/sz,sY/sz,str,ro,far,sx,by_,bz_,dp/sz);if(st<.98)lay(i,w*(1.-st),qa/sz,aX/sz,aY/sz,str,ro,far,ax_,ay_,az_,dp/sz);}
LY(0.,w0.x,2.7,1.5,.86,.10)LY(2.,w0.z,3.3,1.1,.95,.05)LY(3.,w0.w,2.1,1.,.93,.05)LY(4.,w1.x,2.3,1.1,.92,.05)if(w1.y>.02)lay(5.,w1.y,q/3.7,Dx.xz/3.7,Dy.xz/3.7,.8,.9,far,X,Z,Y,.02/3.7);if(w1.w>.02)lay(7.,w1.w,q/3.1,Dx.xz/3.1,Dy.xz/3.1,.55,.88,far,X,Z,Y,.02/3.1);LY(1.,w0.y,(6.5*uSzR),1.5,.85,.16)LY(6.,w1.z,4.3,1.,.82,.06)}
aC/=aW;aN/=aW;aR/=aW;aS=aS/aW;if(dt_<=0.)aS=1.;float L=dot(S,vec3(.3,.6,.1));
// 遠景：衛星色 + 樹冠起伏
float cr=texture2D(uNoise,q/118.).b,cm=vA.y*smoothstep(450.,1150.,dc)*(1.-smoothstep(3000.,10000.,dc));vec3 dn=vec3(0.);if(cm>.01){float e=.9/118.;vec2 ex=Dx.xz/118.,ey=Dy.xz/118.;dn=vec3(cr-textureGrad(uNoise,q/118.+vec2(e,0.),ex,ey).b,0.,cr-textureGrad(uNoise,q/118.+vec2(0.,e),ex,ey).b)*1.7*cm;}
// 分支裡一律用 textureGrad／textureLod：用 texture2D 的話 Windows 的瀏覽器（D3D）會把分支攤平，看不到溝的地方也全部照算，整個地面變慢
// 順著坡往下的溝：近處是雨水沖的小溝，遠處是山腹的支谷。左右兩個方向混合，才看不到接縫
float gu=.5,ga=0.;{float sp=smoothstep(.95,.74,G.y)*uGu,wx=smoothstep(-.18,.18,abs(G.x)-abs(G.z));
#define GUL(z,w,n,k) {float w_=(w);if(w_>.01){float g1=1./(730.*z),g2=1.3/(560.*z);vec2 o=(textureGrad(uNoise,q*g1,Dx.xz*g1,Dy.xz*g1).rg-.5)*95.*z,a=vec2(q.y+o.x,vP.y*.42)/(560.*z),b=vec2(q.x+o.y,vP.y*.42)/(560.*z),axx=vec2(Dx.b,Dx.y*.42)*g2,ayy=vec2(Dy.b,Dy.y*.42)*g2,bxx=vec2(Dx.x,Dx.y*.42)*g2,byy=vec2(Dy.x,Dy.y*.42)*g2;float a0=textureGrad(uNoise,a,axx,ayy).n,b0=textureGrad(uNoise,b,bxx,byy).n;gu+=(mix(b0,a0,wx)-.5)*w_;ga=max(ga,w_);dn+=vec3((b0-textureGrad(uNoise,b+vec2(.010,0.),bxx,byy).n)*(1.-wx),0.,(a0-textureGrad(uNoise,a+vec2(.010,0.),axx,ayy).n)*wx)*w_*k;}}
${W.hq > 0 ? 'GUL(.034,sp*(1.-smoothstep(60.,240.,dc))*(1.-vA.y*.4)*.62,r,1.3)' : ''}GUL(1.,sp*smoothstep(260.,1400.,dc)*(1.-smoothstep(6e3,14e3,dc)),g,2.6)${W.hq > 0 ? 'GUL(6.,uGu*smoothstep(.985,.90,G.y)*smoothstep(2500.,7000.,dc)*.75,g,2.0)' : ''}}
vec3 sc=S*(1.45+.25*nw.g)/(1.+L*1.1)+.006;sc*=mix(1.,.42+1.25*cr*cr+.25*nz.g,cm);float gd_=.55+.9*gu;gd_=mix(1.,gd_,step(.001,ga));sc*=gd_;
vec3 c=aC.rgb*mix(vec3(1.),clamp(sc/(L*1.35+.03),.8,1.45),.42)*(.92+.42*nw.r);c*=1.-.26*vA.y*vW1.x*(1.-far*.6);c*=mix(1.,(.60+.80*aC.a)*mix(1.,aS,1.-uWx.x*.7),1.-far);c*=mix(1.,gd_,.8);
float mixS=1.-dt_*(1.-smoothstep(30.,420.,dc)*.86);c=mix(c,sc*mix(1.,.75+.5*aC.a,dt_),mixS);float rough=mix(aR,.97,mixS);
// 樹林底下的地：遠看時樹縫露出來的是林下的暗綠色，不是一塊塊亮白的岩屑
{float fo=smoothstep(.42,.72,vA.y+(nz.g-.5)*.5+(cr-.5)*.25)*smoothstep(45.,190.,dc);c=mix(c,mix(vec3(.050,.066,.026)*(.65+.7*nz.g),vec3(.092,.130,.040)*(.45+1.1*cr),smoothstep(260.,700.,dc)),fo*.85);}
// 濕地、積水
float open=1.-vA.y*.35,hol=smoothstep(.60,.74,nz.r*.45+texture2D(uNoise,q/17.).r*.40+(1.-aC.a)*.22)*smoothstep(.984,.997,G.y),wet=max(vA.x,uWx.x*open),pud=clamp(hol*(vW0.z*1.3+vW1.w+vW0.w*.5+vW1.z)*smoothstep(.55,.95,uWx.x)*1.3,0.,1.)*(1.-smoothstep(90.,260.,dc));
c*=mix(1.,.40,wet*(1.-vW1.w*.3));rough=mix(rough,.50,wet*.8);c=mix(c,c*vec3(.42,.38,.33),pud);rough=mix(rough,.06,pud);
// 積雪
float sn=clamp(uWx.z*smoothstep(uWx.w-250.,uWx.w+150.,vP.y)*smoothstep(.45,.78,G.y+(nz.g-.5)*.25)*1.25-(aC.a-.5)*.25*(1.-far)-vA.y*.15,0.,1.);sn=smoothstep(.2,.7,sn);c=mix(c,vec3(.70,.73,.78)*(.86+.2*nz.g),sn);rough=mix(rough,.75,sn);pud*=1.-sn;
${under}diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;')
    .replace('#include <normal_fragment_maps>', `vec3 Nw=normalize(G+aN*dt_*(1.-pud)*(1.-sn*.45)*(1.-smoothstep(60.,700.,dc)*.7)+dn+vec3(nz.r-texture2D(uNoise,q/61.+vec2(.012,0.)).r,0.,nz.r-texture2D(uNoise,q/61.+vec2(0.,.012)).r)*2.2*(vW0.y+vW1.z)*smoothstep(30.,200.,dc));if(pud>.02){vec3 pn=vec3(0.,1.,0.);if(uWx.y>0.&&dc<26.){vec2 a=(rip(q*3.1,uTime)+rip(q*2.3+9.,uTime+.37))*(1.-smoothstep(9.,26.,dc));pn=normalize(vec3(a.x*.22,1.,a.y*.22));}Nw=normalize(mix(Nw,pn,pud));}normal=normalize((viewMatrix*vec4(Nw,0.)).xyz);`)
    .replace('#include <emissivemap_fragment>', glow + `{vec3 V=normalize(vP-uCam);float ss=pud+wet*.10*(1.-pud)*(1.-sn);if(ss>.01){vec3 R=reflect(V,Nw);R.y=abs(R.y);float f=.03+.72*pow(1.-max(dot(-V,Nw),0.),5.);totalEmissiveRadiance+=mix(S*uAmbU*.20,skyL(R)*.55,smoothstep(.04,.62,R.y))*f*ss*mix(.45,1.,smoothstep(.0,.5,pud));}}`)
    .replace('uniform sampler2D uSky', 'uniform vec3 uAmbU;uniform sampler2D uSky'); };
  W.depthMat = new THREE.MeshDepthMaterial(); W.depthMat.onBeforeCompile = s => vtx(s, 1);

  sh.uRf = { value: (W.rockR || [620, 90])[1] - 7 }; sh.uRk = { value: .0022 * (W.rockL || 1) };
  W.rockDepth = new THREE.MeshDepthMaterial(); W.rockDepth.onBeforeCompile = s => { Object.assign(s.uniforms, sh); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uCam;attribute vec2 base;' + GND).replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat gy=gnd(instanceMatrix[3].xz,uCam).x;if(gy>-9e4)transformed+=vec3(instanceMatrix[0].y,instanceMatrix[1].y,instanceMatrix[2].y)*(gy-base.x)/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);'); };
  W.rockMat = new THREE.MeshStandardMaterial({ roughness: .9 }); const HQ = W.hq > 0 ? '#define HQ\n' : '';
  W.rockMat.onBeforeCompile = s => { Object.assign(s.uniforms, sh); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uRk,uRf;uniform vec3 uCam;' + GND + 'attribute float moss;attribute vec2 base;varying vec3 vB;varying float vM,vR;varying vec3 vP,vN,vQ,vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed*=smoothstep(uRk,uRk*1.5,length(instanceMatrix[0].xyz)/max(distance(instanceMatrix[3].xz,uCam.xz),1.))*(1.-step(4.,moss)*smoothstep(uRf*.72,uRf,distance(instanceMatrix[3].xz,uCam.xz)));float gy=gnd(instanceMatrix[3].xz,uCam).x,off=gy<-9e4?0.:gy-base.x;transformed+=vec3(instanceMatrix[0].y,instanceMatrix[1].y,instanceMatrix[2].y)*off/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);vM=mod(moss,2.);vR=step(2.,mod(moss,4.));vP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vN=normalize(mat3(instanceMatrix)*normal);float is=length(instanceMatrix[0].xyz);vB=vec3(base.x+off,base.y,is);vQ=transformed*is+instanceMatrix[3].xyz*.37;vI=vec3(fract(instanceMatrix[3].x*3.71),fract(instanceMatrix[3].z*5.13),transformed.y);');
    s.fragmentShader = lit(s.fragmentShader).replace('#include <common>', '#include <common>\n' + HQ + UND + ARR + SAT + 'varying vec3 vB;varying float vM,vR;varying vec3 vP,vN,vQ,vI;vec3 qX,qY;float dn3(vec3 p){return textureGrad(uNoise,p.xz*.43+p.y*.29,qX.xz*.43+qX.y*.29,qY.xz*.43+qY.y*.29).r*.65+textureGrad(uNoise,p.xy*1.1-p.z*.63,qX.xy*1.1-qX.z*.63,qY.xy*1.1-qY.z*.63).g*.35;}').replace('#include <map_fragment>', `vec3 aw=pow(abs(normalize(vN)),vec3(4.));aw/=aw.x+aw.y+aw.z;float ly=mix(1.,7.,vR),sc=mix(.42,.55,vR);qX=dFdx(vQ);qY=dFdy(vQ);vec3 q=vQ*sc,qx=qX*sc,qy=qY*sc,rc=vec3(0.),rn=vec3(0.);
if(aw.x>.05){rc+=textureGrad(uTC,vec3(q.zy,ly),qx.zy,qy.zy).rgb*aw.x;vec3 t=textureGrad(uTN,vec3(q.zy,ly),qx.zy,qy.zy).xyz-.5;rn+=vec3(0.,t.y,t.x)*aw.x;}if(aw.y>.05){rc+=textureGrad(uTC,vec3(q.xz,ly),qx.xz,qy.xz).rgb*aw.y;vec3 t=textureGrad(uTN,vec3(q.xz,ly),qx.xz,qy.xz).xyz-.5;rn+=vec3(t.x,0.,t.y)*aw.y;}if(aw.z>.05){rc+=textureGrad(uTC,vec3(q.xy,ly),qx.xy,qy.xy).rgb*aw.z;vec3 t=textureGrad(uTN,vec3(q.xy,ly),qx.xy,qy.xy).xyz-.5;rn+=vec3(t.x,t.y,0.)*aw.z;}
float n1=texture2D(uNoise,vQ.xz*.21+vQ.y*.13).r,n2=texture2D(uNoise,vQ.xy*.9+vQ.z*.5).g;vec3 tint=mix(mix(vec3(1.45,1.43,1.38),vec3(1.22,1.27,1.28),vI.x),vec3(1.5,1.38,1.20),step(.72,vI.y));vec3 c=rc*tint*(.72+.5*vI.y)*(.78+.44*n1);
{float s=clamp(vB.z*1.6,0.,1.),k=abs(texture2D(uNoise,vQ.xy*.33+vQ.z*.21).g+n1*.55-.78),w=fwidth(k);float ck=(1.-smoothstep(.004,.016+w,k))*clamp(.02/(w+.01),0.,1.)*s*mix(.35,1.,vR);c*=1.-.62*ck;float li=smoothstep(.60,.72,n2*.6+texture2D(uNoise,vQ.xz*1.7+vQ.y).b*.4)*s*(1.-uWx.x*.6);c=mix(c,vec3(.36,.37,.31)*(.7+.6*n1),li*.32*mix(.5,1.,vI.x));}
float dR=distance(vP,uCam),nr=1.-smoothstep(5.,34.,dR);
#ifdef HQ
if(nr>.01){vec2 dq=aw.x>max(aw.y,aw.z)?q.zy:aw.y>aw.z?q.xz:q.xy;vec2 gx=(aw.x>max(aw.y,aw.z)?qx.zy:aw.y>aw.z?qx.xz:qx.xy)*3.9,gy=(aw.x>max(aw.y,aw.z)?qy.zy:aw.y>aw.z?qy.xz:qy.xy)*3.9;vec3 d2=textureGrad(uTC,vec3(dq*3.9+.3,ly),gx,gy).rgb,a2=textureLod(uTC,vec3(.5,.5,ly),9.).rgb;c*=mix(1.,clamp(dot(d2,vec3(1.))/(dot(a2,vec3(1.))+.01),.45,1.8),.62*nr);vec2 t2=textureGrad(uTN,vec3(dq*3.9+.3,ly),gx,gy).xy-.5;rn+=(aw.x>max(aw.y,aw.z)?vec3(0.,t2.y,t2.x):aw.y>aw.z?vec3(t2.x,0.,t2.y):vec3(t2,0.))*.55*nr;
float g0=dn3(vQ);rn-=(vec3(dn3(vQ+vec3(.05,0.,0.)),dn3(vQ+vec3(0.,.05,0.)),dn3(vQ+vec3(0.,0.,.05)))-g0)*.42*nr;c*=mix(1.,.82+.36*g0,nr);}
#endif
// 石英脈：寬度隨距離放寬，避免閃爍的虛線
float vp=dot(vQ,vec3(.55,.62,.36))*.8+(n1-.5)*.55,vw=fwidth(vp);float vein=(1.-smoothstep(.010,.024+vw,abs(fract(vp)-.5)))*step(.78,vI.x)*vR*clamp(.02/(vw+.012),0.,1.);c=mix(c,vec3(.42,.41,.38),vein*.35);
// 貼地：泥沙沿石頭底部往上染，縫隙變暗，朝上的面落塵
float hB=vP.y-vB.x;vec3 gd=textureLod(uTC,vec3(.5,.5,2.),9.).rgb*.8+textureLod(uTC,vec3(.5,.5,0.),9.).rgb*.45;c=mix(c,gd*(.75+.5*n2),(1.-smoothstep(.0,.20*vB.z+.05,hB+(n1-.5)*.25*vB.z))*.70);c=mix(c,gd*1.1,smoothstep(.55,1.05,vN.y+(n2-.5)*.4)*.20);c*=mix(.38,1.,smoothstep(-.03,.16*vB.z+.05,hB));
float wl=1.-smoothstep(.02,.16,vP.y-vB.y+(n1-.5)*.12);c*=mix(1.,.45,wl);
float ms=smoothstep(.45,.8,vN.y*.65+vM*.75+n2*.7-.62)*vM;c=mix(c,vec3(.085,.115,.03)*(.55+n2),ms);c*=mix(.55,1.,smoothstep(-.75,.1,vI.z));
float wet=max(uWx.x,wl);c*=mix(1.,.5,uWx.x*(1.-wl));float sn=uWx.z*smoothstep(uWx.w-250.,uWx.w+150.,vP.y)*smoothstep(.35,.75,vN.y+(n2-.5)*.4);c=mix(c,vec3(.80,.83,.88),sn);${under}diffuseColor.rgb=c;`).replace('#include <emissivemap_fragment>', glow)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.88,.34,wet),.8,max(sn,ms));').replace('#include <normal_fragment_maps>', `normal=normalize(normal+(viewMatrix*vec4(rn*mix(2.4,1.5,vR)*(1.-sn),0.)).xyz);`); };

  W.waterMat = new THREE.MeshStandardMaterial({ roughness: .09, transparent: true, depthWrite: false }); W.waterMat.userData.water = true;
  /* 高畫質：用第一段的畫面與深度做折射、吸收、倒影 */
  const WSS = W.ss ? `\n#define WSS
uniform sampler2D uScC,uScD;uniform vec2 uScR,uNF;uniform mat4 projectionMatrix;float scz(vec2 u){return uNF.x*uNF.y/(uNF.y-textureLod(uScD,u,0.).r*(uNF.y-uNF.x));}
vec4 ssr(vec3 p,vec3 d,float j){float t=.12+p.z*-.012,st=t;for(int i=0;i<30;i++){vec3 q=p+d*(t+st*j);if(q.z>-.3)break;vec4 c=projectionMatrix*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float z=scz(u),e=-q.z-z;if(e>0.&&e<st*2.6+.12){float a=t-st,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;q=p+d*(m+st*j);c=projectionMatrix*vec4(q,1.);u=c.xy/c.w*.5+.5;if(-q.z>scz(u))b=m;else a=m;}vec2 f=smoothstep(vec2(0.),vec2(.10),u)*smoothstep(vec2(0.),vec2(.10),1.-u);return vec4(textureLod(uScC,u,0.).rgb,f.x*f.y);}t+=st;st*=1.24;}return vec4(0.);}
` : '';
  W.waterMat.onBeforeCompile = s => { Object.assign(s.uniforms, sh); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 flow;varying vec4 vF;varying vec3 vP;uniform vec3 uCam;').replace('#include <begin_vertex>', 'vec3 transformed=position;vF=flow;vP=position;float dw=distance(position,uCam);transformed.y-=dw*dw*6.7e-8;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);');
    s.fragmentShader = lit(s.fragmentShader).replace('#include <common>', '#include <common>\nuniform vec3 uAmbU;' + SAT + NOISE + WSS + `varying vec4 vF;varying vec3 vP;
float rip(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float h=h21(i),a=fract(t*1.3+h);f-=vec2(h21(i+3.1),h21(i+7.7))*.5-.25;float d=length(f);return smoothstep(.05,.0,abs(d-a*.45))*(1.-a);}
vec3 wv(vec2 u){vec3 a=texture2D(uNoise,u).rgb;return vec3(a.r-texture2D(uNoise,u+vec2(.006,0.)).r+(a.g-texture2D(uNoise,u+vec2(.006,0.)).g),a.r-texture2D(uNoise,u+vec2(0.,.006)).r+(a.g-texture2D(uNoise,u+vec2(0.,.006)).g),a.g);}`).replace('#include <map_fragment>', `if(vF.x<0.)discard;vec2 fl=normalize(vF.zw+1e-4);float sp=.5+min(vF.y*26.,2.4),al=dot(vP.xz,fl),ac=dot(vP.xz,vec2(-fl.y,fl.x)),dp=max(vF.x,0.),dw=distance(vP,uCam);
vec2 fu=vec2(al*.55,ac*1.25)/9.;float p0=fract(uTime*.16),p1=fract(uTime*.16+.5),m0=abs(p0*2.-1.);vec2 adv=vec2(sp*3.4/9.,0.);vec3 a0=wv(fu*1.3-adv*p0),a1=wv(fu*1.3-adv*p1+.41),b0=wv(fu*4.7-adv*2.*p0),b1=wv(fu*4.7-adv*2.*p1+.7);vec3 A=mix(a0,a1,m0),B=mix(b0,b1,m0);
float turb=min(vF.y*8.,1.),nf=1.-smoothstep(60.,700.,dw)*.85;float px=length(fwidth(vP.xz)),fo=0.;{float e=A.z*.62+B.z*.38+min(vF.y*3.2,.27)+(1.-smoothstep(0.,.16,dp))*.05,m=smoothstep(.62,1.10,e)*smoothstep(.0,.03,vF.y);vec2 fv=vec2(al*.8,ac)/3.1+A.xy*.35,fX=dFdx(fv),fY=dFdy(fv);if(m>.01){float c0=textureGrad(uNoise,fv-adv*p0*2.4,fX,fY).b,c1=textureGrad(uNoise,fv-adv*p1*2.4+.37,fX,fY).b,lc=1.-mix(c0,c1,m0),wd=min(px*1.6,.45);
// 白沫：外圍是細網狀的泡沫，越急的地方越實
fo=m*mix(smoothstep(.55-m*.6-wd,1.05-m*.30+wd,lc),1.,m*m*.5);}}
vec3 bed=mix(vec3(.105,.135,.115),vec3(.030,.070,.068),smoothstep(.1,1.5,dp));bed=mix(bed,vec3(.20,.165,.115),smoothstep(.4,1.,uWx.x)*.75);diffuseColor.rgb=mix(bed,vec3(.34,.365,.37)*(.7+.5*A.z),fo);diffuseColor.a=max(clamp(1.-exp(-dp*(1.7+uWx.x*3.)),0.,.95)*smoothstep(0.,.05,dp)+.10*smoothstep(0.,.14,dp),fo*.85);
#ifdef WSS
vec3 Tr=vec3(0.);
#endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(sqrt(.0049+min(px*.35,.09)),.7,fo);')
      .replace('#include <normal_fragment_maps>', `vec2 g=(A.xy*.75+B.xy*.55)*(.30+sp*.30)*nf*1.5;if(uWx.y>0.&&dw<30.)g+=vec2(rip(vP.xz*2.7,uTime),rip(vP.xz*3.3+5.,uTime+.4))*.16;vec3 Nw=normalize(vec3(fl.x*g.x-fl.y*g.y,1.,fl.y*g.x+fl.x*g.y));normal=normalize((viewMatrix*vec4(Nw,0.)).xyz);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular=vec3(0.);').replace('#include <emissivemap_fragment>', `{vec3 V=normalize(vP-uCam),R=reflect(V,Nw);R.y=abs(R.y)+.01;float f=.02+.98*pow(1.-max(dot(-V,Nw),0.),5.);f*=(1.-fo)*mix(1.,.30,smoothstep(0.,.4,uWx.y));vec3 rf=mix(sat(vP.xz+normalize(R.xz+1e-4)*90.)*uAmbU*.36,skyL(R),smoothstep(.06,.42,R.y));
#ifdef WSS
{vec2 su=gl_FragCoord.xy/uScR;vec3 vp=-vViewPosition,nv=normalize((viewMatrix*vec4(Nw,0.)).xyz),up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float wz=-vp.z,nr=1.-smoothstep(300.,900.,wz);
// 倒影：畫面裡找得到的用畫面，找不到的用天空
if(f>.015&&wz<900.){vec3 d=reflect(normalize(vp),normalize(mix(up,nv,.55)));float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec4 h=ssr(vp,d,j*.35);rf=mix(rf,min(h.rgb,vec3(40.)),h.a*nr);}
// 折射：水下的河床，越深越綠越暗
float bz=scz(su),th=max(bz-wz,0.);vec2 ru=su+(nv.xy-up.xy)*clamp(th,0.,1.2)*.16/max(wz*.35,1.);float rz=scz(ru);if(rz<wz-.02){ru=su;rz=bz;}float path=min(max(rz-wz,0.)*length(vp)/wz,dp*4.+.02),mu=smoothstep(.4,1.,uWx.x);vec3 T=exp(-path*mix(vec3(1.05,.42,.50),vec3(3.6,4.2,5.4),mu));Tr=T*(1.-fo)*mix(vec3(1.),vec3(.80,.86,.84),smoothstep(0.,.12,dp));
float fade=smoothstep(180.,420.,wz);Tr*=1.-fade;diffuseColor.a=mix(1.,diffuseColor.a,fade);diffuseColor.rgb=mix(diffuseColor.rgb*(1.-Tr),diffuseColor.rgb,max(fade,fo));totalEmissiveRadiance+=textureLod(uScC,ru,0.).rgb*Tr*(1.-f);diffuseColor.a=max(diffuseColor.a,1.-fade);}
#endif
diffuseColor.a=max(diffuseColor.a,f);totalEmissiveRadiance+=rf*f/max(diffuseColor.a,.05);diffuseColor.rgb*=1.-f*.8;}`); };
}
