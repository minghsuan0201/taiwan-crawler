/* 塗裝四款對照：node pt.mjs car → out/pt_car.png */
import { createRequire } from 'module'; const pw=createRequire('/opt/node22/lib/node_modules/')('playwright');
const [,,cars]=process.argv,b=await pw.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:480,height:300}});p.on('pageerror',e=>console.log(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400))});
await p.goto('http://127.0.0.1:8137/cars.html');await p.waitForFunction('window.ok');
for(const c of cars.split(',')){let n=0;for(const m of [{decal:'two'},{decal:'pin',dcol:0xb2b5b5},{decal:'glare'},{decal:'guard'},{hoodc:0x17181a},{fin:'metal',tint:1}]){await p.evaluate(async([c,m])=>{const{STOCK}=await import('./js/mods.js');show(c,0,{mod:{...STOCK,...m}});view(-.62,.24,6.2)},[c,m]);await p.screenshot({path:`${process.env.OUT||'out'}/pt_${c}_${n++}.png`})}}await b.close();
