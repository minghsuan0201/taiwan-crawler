"""python3 -I tools/enginesnd.py <ESC-50 音檔資料夾> <輸出資料夾>
真實引擎錄音 → 每段約 3 秒的單聲道 WAV 加上每一次點火的位置（遊戲裡照轉速重新排列這些點火）。"""
import sys, os, json, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt, resample_poly
SR = 22050
# 代號: 檔名, 起點秒, 長度秒, 大約點火頻率
SRC = dict(samurai=('2-106014-A', 1.0, 3.0, 42), v8=('4-201988-A', .1, 3.0, 32), four=('3-141240-A', .1, 2.5, 26), six=('4-186940-A', .1, 3.0, 41), truck=('1-22882-A', .2, 3.0, 45), diesel=('4-195451-A', 1.0, 3.0, 26), light=('5-243773-B', 1.2, 2.4, 44))
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); J = {}
for k, (f, t0, d, f0) in SRC.items():
    sr, x = wavfile.read(f'{src}/{f}.wav'); x = x.astype(float); x = x if x.ndim == 1 else x.mean(1); x = resample_poly(x, 1, 2) if sr == 44100 else x
    x = x[int(t0 * SR):int((t0 + d) * SR)]; x = sosfiltfilt(butter(2, 28, 'high', fs=SR, output='sos'), x); lo = sosfiltfilt(butter(3, [25, 420], 'band', fs=SR, output='sos'), x)
    env = sosfiltfilt(butter(2, f0 * 1.6, 'low', fs=SR, output='sos'), np.maximum(lo, 0) ** 2); P = SR / f0; m = [int(np.argmax(env[:int(P * 1.2)]))]
    while True:  # 用自相關追週期，再在預期位置附近找峰
        a = m[-1]; w = int(P * 2.2); s = lo[a:a + w]
        if a + w + int(P * 1.35) >= len(lo): break
        L = np.arange(int(P * .8), int(P * 1.22)); c = [np.dot(s, lo[a + l:a + l + w]) / (np.linalg.norm(s) * np.linalg.norm(lo[a + l:a + l + w]) + 1e-9) for l in L]; m.append(a + int(L[int(np.argmax(c))]))
    m = np.array(m); r = np.sqrt((x ** 2).mean()); y = np.tanh(x / r * .19) ; y = y / abs(y).max() * .92
    wavfile.write(f'{out}/{k}.wav', SR, (y * 32767).astype(np.int16)); q = np.diff(m) / SR
    J[k] = [int(v) for v in m]; print(k, len(m), '次點火 %.1f Hz ±%.0f%%' % (1 / q.mean(), q.std() / q.mean() * 100), os.path.getsize(f'{out}/{k}.wav') // 1024, 'KB')
json.dump(J, open(f'{out}/marks.json', 'w'), separators=(',', ':'))
