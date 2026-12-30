"""DEM 近無損編碼（閉迴路 DPCM，整數預測器，JS 端可逐位元重現）"""
import numpy as np,zlib,struct
from numba import njit
LV=np.array([round(3*k+.32*k*k) for k in range(128)],np.int32)     # 重建位準（dm）
CO=np.array([252,208,-161,24,-34,-33],np.int64)                     # W N NW NE WW NN /256
@njit(cache=True)
def enc(h,co,LV):
    H,W=h.shape; r=np.zeros((H,W),np.int64); out=np.zeros((H,W),np.uint8); s=h[0,0]
    for j in range(H):
        for i in range(W):
            if j==0: p=s if i==0 else r[0,i-1]
            elif i==0: p=r[j-1,0]
            else:
                Wv=r[j,i-1];N=r[j-1,i];NW=r[j-1,i-1];NE=r[j-1,i+1] if i<W-1 else 2*N-NW
                WW=r[j,i-2] if i>1 else 2*Wv-NW-(Wv-NW) if False else (r[j,i-2] if i>1 else Wv); NN=r[j-2,i] if j>1 else N
                p=(co[0]*Wv+co[1]*N+co[2]*NW+co[3]*NE+co[4]*WW+co[5]*NN+128)>>8
            e=h[j,i]-p; a=abs(e); lo=0; hi=127
            while lo<hi:
                m=(lo+hi)>>1
                if LV[m]+LV[min(m+1,127)]<2*a and m<127: lo=m+1
                else: hi=m
            k=lo; v=LV[k]
            if e>=0: r[j,i]=p+v; out[j,i]=0 if k==0 else 2*k-1
            else: r[j,i]=p-v; out[j,i]=2*k
    return out,r
def png(rows):
    """8-bit 灰階 PNG，濾波 0"""
    h,w=rows.shape; raw=np.zeros((h,w+1),np.uint8); raw[:,1:]=rows
    def ch(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
    best=min((zlib.compressobj(9,zlib.DEFLATED,15,9,s) for s in ()),default=None)
    out=None
    for s in(zlib.Z_DEFAULT_STRATEGY,zlib.Z_FILTERED,zlib.Z_HUFFMAN_ONLY):
        c=zlib.compressobj(9,zlib.DEFLATED,15,9,s); d=c.compress(raw.tobytes())+c.flush()
        if out is None or len(d)<len(out): out=d
    return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,0,0,0,0))+ch(b'IDAT',out)+ch(b'IEND',b'')
def fit(D):
    X=[];Y=[]
    for h in D:
        h=h.astype(float); X.append(np.c_[h[2:,1:-1][:,1:].ravel()*0+h[2:,1:-2].ravel(),h[1:-1,2:-1].ravel(),h[1:-1,1:-2].ravel(),h[1:-1,3:].ravel(),h[2:,:-3].ravel(),h[:-2,2:-1].ravel()]); Y.append(h[2:,2:-1].ravel())
    X=np.concatenate(X);Y=np.concatenate(Y); m=X.mean(1); A=X-m[:,None]; b=Y-m; c=np.linalg.lstsq(A,b,rcond=None)[0]; c+=(1-c.sum())/6
    return c
if __name__=='__main__':
    from grid import *
    D=np.load(WORK+'/data/dem20.npy',mmap_mode='r'); T=[D[j*TN:(j+1)*TN,i*TN:(i+1)*TN] for i,j in((5,7),(4,5),(3,8),(6,14),(2,9),(6,11))]
    c=fit(T); print('fit',c,np.round(c*256)); ci=np.round(c*256).astype(np.int64); ci[0]+=256-ci.sum(); print(list(ci))
    for t in T:
        h=np.round(t*10).astype(np.int64); o,r=enc(h,ci,LV); e=np.abs(h-r)*.1; print('KB',len(png(o))//1024,'err mean %.2f p99 %.2f max %.1f'%(e.mean(),np.percentile(e,99),e.max()),'h',int(t.max()))
