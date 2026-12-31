/* node tools/site.mjs <輸出資料夾>：打包成可放到任何靜態網站空間的獨立版（可安裝、可離線） */
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { execSync } from 'child_process'; import { slim } from './slim.mjs';
const root = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2] || '../taiwan-crawler-site'), S = path.join(root, 'tools/site');
if (fs.existsSync(out) && !fs.existsSync(path.join(out, 'sw.js')) && fs.readdirSync(out).length) { console.error('輸出資料夾已有別的檔案，請換一個：' + out); process.exit(1); }
/* data/ 的檔案存進手機後不會重抓：內容改了就一定要換檔名，不然舊圖會配上新程式 */
{ let m = ''; try { m = execSync('git diff HEAD --diff-filter=M --name-only -- docs/data', { cwd: root }).toString().trim(); } catch { } if (m) { console.error('這些資料檔改了內容卻沒換檔名，請換新檔名：\n' + m); process.exit(1); } }
fs.mkdirSync(out, { recursive: true }); const same = d => { try { return fs.realpathSync(path.join(root, d)) === fs.realpathSync(path.join(out, d)); } catch { return false; } }; for (const d of ['js', 'css', 'data']) if (!same(d)) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true, force: true });
for (const n of [512, 192, 180]) fs.copyFileSync(path.join(S, `icon-${n}.png`), path.join(out, `icon-${n}.png`));
fs.copyFileSync(path.join(S, 'share.jpg'), path.join(out, 'share.jpg')); /* 分享連結的預覽圖；網址寫在 index.html，換圖要換檔名，通訊軟體會記住舊的 */
/* three 的程式有一半是說明文字：放上網站的那份拿掉整行的註解和空行，程式一個字都不動（檢查：tools/t/slim.mjs）。js/lib 裡的原檔不變 */
const LIC = '/**\n * @license\n * Copyright 2010-2026 Three.js Authors\n * SPDX-License-Identifier: MIT\n */\n';
for (const f of ['three.core.js', 'three.module.js', 'SunLight.js', 'SunLightShadow.js']) fs.writeFileSync(path.join(out, 'js/lib', f), LIC + slim(fs.readFileSync(path.join(root, 'js/lib', f), 'utf8')));
/* 先告訴瀏覽器會用到哪些檔，全部一起抓；不寫的話要抓完一層才知道下一層，來回五趟。對照表（importmap）一定要排在這些前面，不然舊一點的瀏覽器會找不到 three */
const seen = new Set(), follow = f => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync(path.join(out, f), 'utf8').matchAll(/\b(?:import|export)\b[^'"`;()]*\bfrom\s*['"]([^'"]+)['"]/g)) { const q = m[1]; if (q === 'three') follow('js/lib/three.module.js'); else if (q.startsWith('.')) follow(path.posix.join(path.posix.dirname(f), q)); } }; follow('js/main.js');
const early = [...seen].map(f => `<link rel="modulepreload" href="./${f}">`).join('') + ['data/index.json', 'data/island.png', 'data/poi.json'].map(f => `<link rel="preload" as="fetch" crossorigin href="./${f}">`).join('');
const head = `<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png"><meta name="theme-color" content="#0f3448"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="台灣攀岩車">\n${early}\n</head>`;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('</head>', head).replace('</body>', `<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))</script>\n</body>`); fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'manifest.webmanifest'), JSON.stringify({ name: '台灣攀岩車', short_name: '攀岩車', lang: 'zh-Hant', start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#0f3448', theme_color: '#0f3448', icons: [192, 512].map(n => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' })) }));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
const walk = d => fs.readdirSync(path.join(out, d), { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(d + '/' + f.name) : [d + '/' + f.name]), app = ['./', './index.html', ...walk('js').map(f => './' + f), ...walk('css').map(f => './' + f)];
const h = crypto.createHash('sha1'); for (const f of app.slice(1)) h.update(fs.readFileSync(path.join(out, f)));
fs.writeFileSync(path.join(out, 'sw.js'), fs.readFileSync(path.join(S, 'sw.js'), 'utf8').replace('__VER__', h.digest('hex').slice(0, 10)).replace('__APP__', JSON.stringify(app)));
console.log('完成', out, app.length, '個程式檔');
