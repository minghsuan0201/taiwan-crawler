"""「低」畫質用的小張地面圖：python3 tools/texsmall.py [看差多少]。讀 data/tex/ 的 1024 原圖，縮成 512 存到 data/tex/s/。原圖不動。
顏色圖照樣存彩色；凹凸圖的三個數字（左右斜、上下斜、高低）分開存成直排三張灰階，因為 WebP 存彩色時會把顏色糊掉一半，凹凸就不清楚了。改內容要換檔名（玩家手機永久存著）"""
import io, os, sys, numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../data/tex/'); os.makedirs(D + 's', exist_ok=True); N = 512; tot = [0, 0]
def db(a, b): return 10 * np.log10(255 ** 2 / max(1e-9, ((a.astype(float) - b.astype(float)) ** 2).mean()))
for i in range(8):
    for k in 'cn':
        im = Image.open(f'{D}{i}_{k}.webp').convert('RGB').resize((N, N), Image.LANCZOS); a = np.asarray(im); b = io.BytesIO()
        if k == 'c': im.save(b, 'webp', quality=88, method=6, use_sharp_yuv=True); r = np.asarray(Image.open(b).convert('RGB'))
        else: g = np.concatenate([a[..., c] for c in range(3)]); Image.fromarray(np.stack([g] * 3, 2)).save(b, 'webp', quality=70, method=6); r = np.asarray(Image.open(b).convert('RGB'))[..., 0].reshape(3, N, N).transpose(1, 2, 0)
        old = os.path.getsize(f'{D}{i}_{k}.webp'); tot[0] += old; tot[1] += len(b.getvalue()); print(f'{i}_{k}  {old >> 10} → {len(b.getvalue()) >> 10} KB  跟原圖縮小比 {db(r, a):.1f} dB')
        if len(sys.argv) < 2: open(f'{D}s/{i}_{k}.webp', 'wb').write(b.getvalue())
print(f'合計 {tot[0] >> 10} → {tot[1] >> 10} KB')
