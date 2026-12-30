import { createRequire } from 'module'; let pw; try{pw=createRequire('/usr/lib/node_modules/')('playwright')}catch{pw=createRequire('/opt/node22/lib/node_modules/')('playwright')}
const b=await pw.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}); const p=await b.newPage({viewport:{width:320,height:200}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://127.0.0.1:8137/dev.html#manual'); await p.waitForFunction('window.ok');
const r=await p.evaluate(async()=>{await go(2);const {Ground}=await import('./js/ground.js');const G=new Ground(W.source()),o=new Float64Array(4),R={};for(let k=0;k<400;k++){sel();if(k>4&&!W.stats.jobs&&!W.dirty)break;await new Promise(r=>setTimeout(r,30))}
 // 物理高度 vs 直接取樣
 let mx=0,sum=0;for(let i=0;i<2000;i++){const x=W.start.x+Math.random()*24-12,z=W.start.z+Math.random()*24-12,a=G.h(x,z,o)[0],d=Math.abs(a-TC.height(x,z));mx=Math.max(mx,d);sum+=d}R.meshErr=[mx.toFixed(3),(sum/2000).toFixed(4)];
 // 相鄰塊邊界高度是否一致
 let seam=0;for(const n of W.draw){if(n.L)continue;const m=W.nodes.get(n.k+65536);if(m&&m.ready)for(let j=0;j<65;j++)seam=Math.max(seam,Math.abs(n.h[(j*65+64)*2]-m.h[j*65*2]))}R.seam=seam;
 // 以 25 m/s 移動 900 m，看腳下 L0 是否就緒、畫面覆蓋是否完整
 let miss=0,hole=0,st=0,maxT=0,n=0,sumT=0;const t0=performance.now();let x=0;while(x<600){const t=(performance.now()-t0)/1e3;x=t*25;cam.position.set(x*.6,0,-x*.8);cam.position.y=TC.height(cam.position.x,cam.position.z)+2;const a=performance.now();sel();const d=performance.now()-a;maxT=Math.max(maxT,d);sumT+=d;n++;const L0=W.draw.find(n=>n.L===0&&cam.position.x>=n.x*16&&cam.position.x<n.x*16+16&&cam.position.z>=n.z*16&&cam.position.z<n.z*16+16);if(!L0)miss++;let area=0;for(const q of W.draw)area+=q.s*q.s;if(Math.abs(area-(16*4096*2)**2)>1)hole++;st++;await new Promise(r=>setTimeout(r,16))}
 R.move={frames:st,腳下未就緒:miss,覆蓋不完整:hole,updateMaxMs:maxT.toFixed(1),updateAvgMs:(sumT/n).toFixed(2),cache:W.nodes.size};return R});
console.log(JSON.stringify(r)); console.log(errs.join('\n')); await b.close();
