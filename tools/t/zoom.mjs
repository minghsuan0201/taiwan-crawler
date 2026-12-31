/* 近看：node tools/t/zoom.mjs 名稱 車 改裝(0/1) x,y,z,方位,仰角,距離 …（y 離地，z 前輪軸往後） */
import { createRequire } from 'module'; const pw=createRequire('/opt/node22/lib/node_modules/')('playwright'),[,,nm,car,kit,...vs]=process.argv;
const b=await pw.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:900,height:600}});p.on('pageerror',e=>console.log(e.message));
await p.goto('http://127.0.0.1:8137/cars.html'+(process.env.OLD?'?old':''));await p.waitForFunction('window.ok');
const U=await p.evaluate(([c,k,vs])=>{const s=show(c,+k?true:0,{}).s,o=[],V=m.root.position.constructor;for(const v of vs){const[x,y,z,a,e,d]=v.split(',').map(Number);look(new V(x,y-s.cg,z-s.L*(1-s.fw)),a,e,d,30);o.push(document.querySelector('canvas').toDataURL('image/jpeg',.93))}return o},[car,kit,vs]);
await p.setViewportSize({width:1500,height:500*Math.ceil(U.length/2)});await p.setContent('<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:4px">'+U.map(u=>`<img src="${u}" width=748>`).join(''));await p.screenshot({path:`out/${nm}.jpg`,type:'jpeg',quality:90});console.log('ok');await b.close();
