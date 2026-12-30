import fs from 'fs'; import '/home/user/taiwan-crawler/js/core.js'; const C=globalThis.TC, R='/home/user/taiwan-crawler/data/';
const ix=JSON.parse(fs.readFileSync(R+'index.json')), poi=JSON.parse(fs.readFileSync(R+'poi.json')), cache={}, ab=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
const tile=async(i,j)=>cache[i+'_'+j]??=await C.decodeTile(ab(`${R}t/${i}_${j}.png`));
let bad=0,kinds={},nan=0; const t0=performance.now();
for(const [i,j] of ix.tiles){const t=await C.decodeTile(ab(`${R}t/${i}_${j}.png`)); let mx=-1e9,mn=1e9; for(const h of t.dem){if(!(h>-200&&h<4000))nan++;mx=Math.max(mx,h);mn=Math.min(mn,h)} const v=C.decodeVec(t.vec,i,j); for(const l of v){kinds[l.kind]=(kinds[l.kind]||0)+1; for(const p of l.pt) if(p.some(q=>!isFinite(q))||p[2]>4000||p[2]<-60) bad++;} if(!fs.existsSync(`${R}t/${i}_${j}.webp`)) console.log('缺影像',i,j)}
console.log('tiles',ix.tiles.length,'異常高程',nan,'異常向量',bad,'種類',kinds,((performance.now()-t0)/1e3).toFixed(1)+'s');
const H=async(E,N)=>{const i=Math.floor((E-C.OX)/C.TS),j=Math.floor((N-C.OY)/C.TS),t=await tile(i,j),a=Math.round((E-C.OX-i*C.TS)/20),b=Math.round((N-C.OY-j*C.TS)/20);let m=-1e9;for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){const k=Math.min(1023,Math.max(0,b+y))*1024+Math.min(1023,Math.max(0,a+x));m=Math.max(m,t.dem[k])}return m};
for(const [n,z] of [['奇萊北峰',3607],['合歡山北峰',3422],['大霸尖山',3492],['七星山',1120],['合歡山東峰',3421]]){const p=poi.find(q=>q[0]===n);if(p)console.log(n,'資料',(await H(p[2],p[3])).toFixed(0),'官方',z)}
