import { createRequire } from 'module'; const pw=createRequire('/opt/node22/lib/node_modules/')('playwright');
const b=await pw.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:750,height:360},hasTouch:true,isMobile:true}),er=[],got=[];p.on('pageerror',e=>er.push(e.message));p.on('request',r=>{if(r.url().includes('/car/'))got.push(r.url().split('/').pop())});
await p.addInitScript(()=>{localStorage.setItem('twc.opt',JSON.stringify({q:'low',qv:1,adapt:false,full:false,guide:false,music:false}));localStorage.setItem('twc.sel',JSON.stringify({spot:8,car:'crawler',tab:'car',hour:10,month:11,weather:'clear',mode:'free',rc:false}))});
await p.goto('http://127.0.0.1:8137/index.html');await p.waitForFunction('window.ui');await p.waitForTimeout(500);console.log('開機載入',got.join()||'無');
const pick=async id=>{await p.evaluate(i=>{(document.querySelector(`[data-car="${i}"]`)||(()=>{throw new Error('no '+i)})()).click()},id)};
// 快速連點，最後停在 niva
for(const c of['h1','patrol','tj','niva'])await pick(c);console.log('連點後',got.join(),await p.evaluate(()=>[ui.S.car,document.querySelector('#carhint').textContent].join()));await p.waitForTimeout(2500);console.log(await p.evaluate(()=>document.querySelector('#carhint').textContent));await p.screenshot({path:'out/lazy1.png'});
// 載入失敗
await p.route('**/s3-1.bin',r=>r.abort());await pick('s3');await p.waitForTimeout(2500);console.log('擋掉 s3：',await p.evaluate(()=>document.querySelector('#carhint').textContent));await p.screenshot({path:'out/lazy2.png'});
p.evaluate('ui.go();null');await p.waitForFunction('game.state==="play"',null,{timeout:90000});console.log('失敗也能進遊戲',await p.evaluate(()=>game.spec.id));console.log(er.join('|')||'ok');await b.close();
