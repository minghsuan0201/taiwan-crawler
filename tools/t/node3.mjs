/* 讓 node 直接載入車模（不開瀏覽器）：import './node3.mjs' 之後再動態 import js/ 裡的檔案 */
import { registerHooks } from 'module';
const T = new URL('../../js/lib/three.module.js', import.meta.url).href; registerHooks({ resolve: (s, c, n) => s === 'three' ? { url: T, shortCircuit: true } : n(s, c) });
const g = new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? s => ({ width: s.length * 10 }) : /create.*Gradient/.test(String(k)) ? () => ({ addColorStop() { } }) : k === 'getImageData' || k === 'createImageData' ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => { }, set: (t, k, v) => (t[k] = v, true) });
globalThis.document = { createElement: () => ({ getContext: () => g, width: 0, height: 0 }) };
