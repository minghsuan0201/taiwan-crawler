"""Terrain-RGB z13（內政部 20 m DTM）→ TWD97 20 m 高程陣列 dem20.npy（列 0 = 最南）"""
import os,numpy as np,math
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
import rasterio; from rasterio.warp import reproject,Resampling; from rasterio.transform import from_origin,from_bounds
from grid import *
b=WORK+'/trgb/tiles/13'; xs=range(6826,6873); ys=range(3499,3586)
R=20037508.342789244; res=2*R/(256*2**13)
M=np.zeros((len(ys)*256,len(xs)*256),np.float32)
def rd(a):
    x,y=a; p=f'{b}/{x}/{y}.png'
    if not os.path.exists(p): return
    im=np.asarray(Image.open(p).convert('RGB')).astype(np.int64)
    h=-10000+(im[...,0]*65536+im[...,1]*256+im[...,2])*.1
    M[(y-ys[0])*256:(y-ys[0]+1)*256,(x-xs[0])*256:(x-xs[0]+1)*256]=np.where(h<-200,0,h)
with ThreadPoolExecutor(8) as ex: list(ex.map(rd,[(x,y) for x in xs for y in ys]))
D=np.zeros((H,W),np.float32)
reproject(M,D,src_transform=from_origin(-R+xs[0]*256*res,R-ys[0]*256*res,res,res),src_crs='EPSG:3857',
  dst_transform=from_origin(X0-CELL/2,Y1-CELL/2,CELL,CELL),dst_crs=CRS,resampling=Resampling.bilinear,num_threads=4)
D=D[::-1]  # 列 0 = 南；D[j,i] 位於 (X0+i*20, Y0+j*20)
np.save(WORK+'/data/dem20.npy',D); print(D.shape,D.max(),D.min(),(D>0).mean())
for i in range(0): pass
T=(D.reshape(NY,TN,NX,TN)>0.05).mean((1,3))
for j in range(NY-1,-1,-1): print(j,' '.join(f'{int(100*T[j,i]):3d}' for i in range(NX)))
