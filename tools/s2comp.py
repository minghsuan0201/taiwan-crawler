"""Sentinel-2 L2A 真彩無雲中位數合成 → 每圖磚 2048² @10 m（webp 暫存 png）"""
import json,sys,os,numpy as np,time
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MULTIPLEX='YES',VSI_CACHE='TRUE',GDAL_CACHEMAX='512',GDAL_HTTP_MAX_RETRY='4',GDAL_HTTP_RETRY_DELAY='1')
import rasterio; from rasterio.vrt import WarpedVRT; from rasterio.enums import Resampling; from rasterio.transform import from_origin
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from grid import *
from rasterio.warp import transform_bounds
ms=json.load(open(WORK+'/data/s2.json'))
by={}
for m in ms:
    k=''.join(m['p'].split('/')[1:4]); by.setdefault(k,[]).append(m)
sel={}
for k,v in by.items():
    seen=set(); out=[]
    v=[m for m in v if m['cc']<15 and (m['nd'] is None or m['nd']<65)]
    v.sort(key=lambda m:m['cc']+max(0,52-(m['sun'] or 45))*.35+(m['nd'] or 0)*.12)
    for m in v:
        if m['d'] in seen: continue
        seen.add(m['d']); out.append(m)
    sel[k]=out[:9]
B='/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
OUT=WORK+'/data/s2'; os.makedirs(OUT,exist_ok=True)
def rd(a):
    p,tr,n=a
    try:
        o=dict(crs=CRS,transform=tr,width=n,height=n)
        with rasterio.open(B+p+'TCI.tif') as s:
            with WarpedVRT(s,resampling=Resampling.bilinear,**o) as v: rgb=v.read()
        if not rgb.any(): return None
        with rasterio.open(B+p+'SCL.tif') as s:
            with WarpedVRT(s,resampling=Resampling.nearest,**o) as v: scl=v.read(1)
        ok=~np.isin(scl,[0,1,3,8,9,10])&(rgb.max(0)>0)
        return rgb,ok
    except Exception as e: return None
def tile(i,j,n=1024):
    f=f'{OUT}/{i}_{j}_{n}.png'
    if os.path.exists(f): return
    x0,y0,x1,y1=tile_bounds(i,j); tr=from_origin(x0,y1,TS/n,TS/n); t0=time.time()
    jobs=[(m['p'],tr,n) for k,v in sel.items() if hit(k,(x0,y0,x1,y1)) for m in v[:7]]
    with ThreadPoolExecutor(16) as ex: rs=[r for r in ex.map(rd,jobs) if r]
    if not rs: print('none',i,j); return
    A=np.stack([r[0] for r in rs]); O=np.stack([r[1] for r in rs]); t1=time.time()
    np.minimum(A,254,out=A); raw=A.copy(); raw[raw==0]=255
    A[~np.repeat(O[:,None],3,1)]=255
    A.sort(0); c=O.sum(0); idx=np.clip(((c-1)*.4).round().astype(int),0,None)
    med=np.take_along_axis(A,np.repeat(idx[None,None],3,1),0)[0]      # 偏暗中位數，避開殘雲
    bad=c==0
    if bad.any():
        raw.sort(0); q=raw[max(0,len(rs)//4)]; q0=raw[0]; q=np.where(q==255,q0,q); med=np.where(bad[None],q,med)
    Image.fromarray(med.transpose(1,2,0)).save(f)
    print(i,j,len(jobs),len(rs),round(float(O.any(0).mean()),3),round(t1-t0,1),round(time.time()-t1,1),flush=True)
FP={}
def hit(k,b):
    if k not in FP:
        with rasterio.open(B+sel[k][0]['p']+'TCI.tif') as s: FP[k]=transform_bounds(s.crs,CRS,*s.bounds)
    f=FP[k]; return f[0]<b[2] and f[2]>b[0] and f[1]<b[3] and f[3]>b[1]
if __name__=='__main__':
    D=np.load(WORK+'/data/dem20.npy',mmap_mode='r'); part,nn=int(sys.argv[1]),int(sys.argv[2]); n=int(sys.argv[3]); only=sys.argv[4:]
    ts=[(i,j) for j in range(NY) for i in range(NX) if (D[j*TN:(j+1)*TN:8,i*TN:(i+1)*TN:8]>0.05).mean()>0.002]
    if part==0 and not only: print(len(ts),'tiles',{k:[(m['d'],m['cc']) for m in v] for k,v in sel.items()})
    t=time.time()
    
    if only: ts=[tuple(map(int,o.split('_'))) for o in only]
    for i,j in ts[part::nn]: tile(i,j,n)
    print('done',part,time.time()-t)
