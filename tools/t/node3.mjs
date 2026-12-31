/* 讓 node 直接載入車模（不開瀏覽器）：import './node3.mjs' 之後再動態 import js/ 裡的檔案 */
import { registerHooks } from 'module';
const T = new URL('../../js/lib/three.module.js', import.meta.url).href; registerHooks({ resolve: (s, c, n) => s === 'three' ? { url: T, shortCircuit: true } : n(s, c) });
const g = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? s => ({ width: s.length * 10 }) : /create.*Gradient/.test(String(k)) ? () => ({ addColorStop() { } }) : k === 'getImageData' || k === 'createImageData' ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => { }, set: (t, k, v) => (t[k] = v, true) });
globalThis.document = { createElement: () => ({ getContext: () => g, width: 0, height: 0 }) };
/* 現成車身檔直接從磁碟讀；OLDCAR=1 用程式畫的舊車身 */
import fs from 'fs'; const { unpack } = await import('../../js/mesh.js'), dir = new URL('../../docs/data/car/', import.meta.url); if (!process.env.OLDCAR) for (const f of fs.readdirSync(dir)) unpack(f.replace('.bin', ''), new Uint8Array(fs.readFileSync(new URL(f, dir))).buffer);
