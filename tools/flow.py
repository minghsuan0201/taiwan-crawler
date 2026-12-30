"""集水面積：80 m 網格 priority-flood + D8 → acc80.npy (km²)，用來推算真實河寬與流量"""
import numpy as np,heapq,time
from numba import njit
from grid import *
@njit
def flood(z,sea):
    H,W=z.shape; n=H*W; order=np.empty(n,np.int64); down=np.full(n,-1,np.int64); done=np.zeros(n,np.uint8); f=z.copy().ravel(); s=0
    h=[(np.float32(-1e9),np.int64(0))]; h.pop()
    for j in range(H):
        for i in range(W):
            if sea[j,i] or j==0 or i==0 or j==H-1 or i==W-1:
                k=j*W+i; done[k]=1; heapq.heappush(h,(f[k],np.int64(k)))
    c=0
    while h:
        v,k=heapq.heappop(h); order[c]=k; c+=1; j=k//W; i=k%W
        for dj in (-1,0,1):
            for di in (-1,0,1):
                if dj==0 and di==0: continue
                a=j+dj;b=i+di
                if a<0 or b<0 or a>=H or b>=W: continue
                q=a*W+b
                if done[q]: continue
                done[q]=1; down[q]=k; f[q]=max(f[q],v+np.float32(1e-3)); heapq.heappush(h,(f[q],np.int64(q)))
    acc=np.ones(n,np.float32)
    for t in range(c-1,-1,-1):
        k=order[t]
        if down[k]>=0 : acc[down[k]]+=acc[k]
    return acc.reshape(H,W)
if __name__=='__main__':
    t=time.time(); D=np.load(WORK+'/data/dem20.npy'); d=D.reshape(H//4,4,W//4,4).min((1,3)); a=flood(d,d<=0.05)*(.08*.08); a[d<=0.05]=0
    np.save(WORK+'/data/acc80.npy',a); print(a.max(),time.time()-t)
