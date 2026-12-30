"""道路／林道／河流：吸附谷底、平滑縱剖面、推算河寬 → vec.npz（每塊 ≤ 24 頂點，依圖磚分組）
kind: 0 泥土林道 1 碎石路 2 小型鋪面 3 縣道 4 省道  8 橋面  10 河流"""
import numpy as np,shapely,time,sys,pickle
import pyarrow.parquet as pq
from numba import njit
from pyproj import Transformer
from scipy.ndimage import gaussian_filter,gaussian_filter1d
from multiprocessing import Pool
import rasterio; from rasterio.warp import reproject,Resampling; from rasterio.transform import from_origin
from grid import *
DP=WORK+'/data/'
@njit(cache=True)
def bil(D,x,y,x0,y0,c):
    n=len(x); o=np.empty(n,np.float32); H,W=D.shape
    for k in range(n):
        u=(x[k]-x0)/c; v=(y[k]-y0)/c; i=int(np.floor(u)); j=int(np.floor(v))
        i=min(max(i,0),W-2); j=min(max(j,0),H-2); a=min(max(u-i,0),1); b=min(max(v-j,0),1)
        o[k]=(D[j,i]*(1-a)+D[j,i+1]*a)*(1-b)+(D[j+1,i]*(1-a)+D[j+1,i+1]*a)*b
    return o
@njit(cache=True)
def rdp(x,y,z,tx,tz,maxd):
    n=len(x); keep=np.zeros(n,np.bool_); keep[0]=keep[n-1]=True; st=[(0,n-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        dx=x[b]-x[a]; dy=y[b]-y[a]; L2=dx*dx+dy*dy; m=0.; mi=-1
        for k in range(a+1,b):
            t=((x[k]-x[a])*dx+(y[k]-y[a])*dy)/L2 if L2>0 else 0.; t=min(max(t,0.),1.)
            e=np.hypot(x[k]-x[a]-t*dx,y[k]-y[a]-t*dy)/tx+abs(z[k]-z[a]-t*(z[b]-z[a]))/tz
            if e>m: m=e; mi=k
        if m>1 or L2>maxd*maxd:
            if mi<0 or m<=1: mi=(a+b)//2
            keep[mi]=True; st.append((a,mi)); st.append((mi,b))
    return keep
@njit(cache=True)
def viterbi(C,smooth):
    n,m=C.shape; B=np.zeros((n,m),np.int32); c=C[0].copy()
    for i in range(1,n):
        d=np.empty(m)
        for j in range(m):
            best=1e18; bj=0
            for q in range(max(0,j-3),min(m,j+4)):
                v=c[q]+smooth*(q-j)**2
                if v<best: best=v; bj=q
            d[j]=best+C[i,j]; B[i,j]=bj
        c=d
    p=np.empty(n,np.int32); p[n-1]=np.argmin(c)
    for i in range(n-1,0,-1): p[i-1]=B[i,p[i]]
    return p
@njit(cache=True)
def pava_dec(y):                      # 向下游單調遞減的等張迴歸
    n=len(y); v=np.empty(n); w=np.empty(n); s=np.empty(n,np.int64); k=0
    for i in range(n):
        v[k]=y[i]; w[k]=1; s[k]=1; k+=1
        while k>1 and v[k-2]<v[k-1]:
            t=w[k-2]+w[k-1]; v[k-2]=(v[k-2]*w[k-2]+v[k-1]*w[k-1])/t; w[k-2]=t; s[k-2]+=s[k-1]; k-=1
    o=np.empty(n); p=0
    for i in range(k):
        for _ in range(s[i]): o[p]=v[i]; p+=1
    return o
def resample(c,step):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; L=s[-1]
    if L<1: return None
    n=max(2,int(round(L/step))+1); t=np.linspace(0,L,n)
    return np.c_[np.interp(t,s,c[:,0]),np.interp(t,s,c[:,1])],L
G={}
def init():
    G['D']=np.load(DP+'dem20.npy',mmap_mode='r'); G['B']=np.load(DP+'dem20b.npy',mmap_mode='r'); G['A']=np.load(DP+'acc80.npy',mmap_mode='r'); G['WC']=np.load(DP+'water10.npy',mmap_mode='r')
def road(a):
    out=[]
    for c,kind,br in a:
        r=resample(c,10)
        if r is None or r[1]<8: continue
        p,L=r; n=len(p); z=bil(G['D'],p[:,0],p[:,1],X0,Y0,20).astype(np.float64); zb=bil(G['B'],p[:,0],p[:,1],X0,Y0,20).astype(np.float64)
        zs=gaussian_filter1d(z,3.2,mode='nearest') if n>4 else z.copy()
        t=np.linspace(0,1,n); w=np.exp(-t*L/40)*(zb[0]-zs[0])+np.exp(-(1-t)*L/40)*(zb[-1]-zs[-1]); zs=zs+w; zs[0]=zb[0]; zs[-1]=zb[-1]
        s=t*L; flag=np.zeros(n,np.int8)
        for f,(u,v) in br:
            m=(t>=u-1e-6)&(t<=v+1e-6)
            if m.sum()<2:
                k=int(round((u+v)/2*(n-1))); m[max(0,k-1):k+2]=True
            flag[m]=f
            if f==1:
                i0,i1=np.flatnonzero(m)[[0,-1]]; zs[i0:i1+1]=np.linspace(max(zs[i0],0),max(zs[i1],0),i1-i0+1)
        i=0
        while i<n-1:
            j=i+1
            while j<n-1 and flag[j]==flag[i]: j+=1
            if flag[i]!=2:
                q=slice(i,j+1); k=rdp(p[q,0],p[q,1],zs[q],1.6,.8,90.)
                out.append((8+0*kind if flag[i]==1 else kind,np.c_[p[q][k],zs[q][k]],None,kind))
            i=j
    return out
def river(a):
    out=[]; D,A,WC=G['D'],G['A'],G['WC']
    for c,big in a:
        r=resample(c,14)
        if r is None or r[1]<60: continue
        p,L=r; n=len(p)
        if n<4: continue
        z0=bil(D,p[:,0],p[:,1],X0,Y0,20)
        if np.mean(z0[:max(2,n//5)])<np.mean(z0[-max(2,n//5):])-1: p=p[::-1].copy()
        d=np.gradient(gaussian_filter1d(p,2,axis=0,mode='nearest'),axis=0); d/=np.hypot(d[:,0],d[:,1])[:,None]+1e-9; nr=np.c_[-d[:,1],d[:,0]]
        off=np.arange(-12,13)*(6. if big else 4.); m=len(off)
        X=(p[:,None,:]+nr[:,None,:]*off[None,:,None]).reshape(-1,2)
        Z=bil(D,X[:,0],X[:,1],X0,Y0,20).reshape(n,m).astype(np.float64); w=bil(WC,X[:,0],X[:,1],X0,Y0,10).reshape(n,m)
        C=(Z-Z.min(1,keepdims=True))*1.+np.abs(off)*.012-w*2.5
        k=viterbi(C,.25); o=gaussian_filter1d(off[k],1.6,mode='nearest'); q=p+nr*o[:,None]
        q=gaussian_filter1d(q,1.2,axis=0,mode='nearest')
        z=bil(D,q[:,0],q[:,1],X0,Y0,20).astype(np.float64)
        # 集水面積
        ii=((q[:,0]-X0)/80).astype(int).clip(1,A.shape[1]-2); jj=((q[:,1]-Y0)/80).astype(int).clip(1,A.shape[0]-2)
        ac=np.max([A[jj+b,ii+e] for b in(-1,0,1) for e in(-1,0,1)],0)
        K=max(1,int(260/14))
        if n>2*K and ac[-1]>2.2*ac[-K-1]: ac[-K:]=ac[-K-1]
        elif n<=2*K: ac[:]=np.median(ac)
        ac=np.maximum.accumulate(np.minimum(ac,np.maximum(np.median(ac)*6,ac[-1]*1)))
        if ac[-1]<.6: continue
        Q=ac*.06; wd=3.2*np.sqrt(Q)
        if big or ac[-1]>25:                     # 用 10 m 水體實測寬度
            off2=np.arange(-24,25)*8.; X=(q[:,None,:]+nr[:,None,:]*off2[None,:,None]).reshape(-1,2)
            ww=(bil(WC,X[:,0],X[:,1],X0,Y0,10).reshape(n,-1)>.5); cen=24; l=np.zeros(n)
            for s in(1,-1):
                run=np.ones(n,bool)
                for e in range(0,25):
                    run&=ww[:,cen+s*e] | ((e<2)&ww[:,max(0,cen-2):cen+3].any(1)); l+=run*8.*(0.5 if e==0 else 1)
            wd=np.maximum(wd,gaussian_filter1d(l,4,mode='nearest')*.85)
        wd=wd.clip(1.2,380)
        zz=pava_dec(z); zz=gaussian_filter1d(zz,1.5,mode='nearest'); zz=np.minimum.accumulate(zz)
        dep=.28*Q**.35; wl=np.maximum(zz-.2-dep*.25,0.0)
        kk=rdp(q[:,0],q[:,1],wl,2.2,.5,80.); out.append((10,np.c_[q[kk],wl[kk]],np.c_[wd[kk],dep[kk]],float(ac[-1])))
    return out
def chunks(l,n): return [l[i:i+n] for i in range(0,len(l),n)]
if __name__=='__main__':
    t0=time.time(); D=np.load(DP+'dem20.npy'); np.save(DP+'dem20b.npy',gaussian_filter(D,1.3))
    # WorldCover 水體 10 m
    import os
    if not os.path.exists(DP+'cover10.npy'):
        cov=np.zeros((H*2,W*2),np.uint8)
        for f in('wc_N21E120','wc_N24E120'):
            with rasterio.open(DP+f+'.tif') as s:
                t=np.zeros_like(cov); reproject(rasterio.band(s,1),t,dst_transform=from_origin(X0-5,Y1-5,10,10),dst_crs=CRS,resampling=Resampling.nearest,num_threads=4); cov=np.where(t>0,t,cov)
        cov=cov[::-1]; np.save(DP+'cover10.npy',cov); np.save(DP+'water10.npy',(cov==80).astype(np.float32))
    print('raster',time.time()-t0,flush=True)
    T=Transformer.from_crs(4326,3826,always_xy=True)
    s=pq.read_table(DP+'seg2.parquet').to_pandas(); g=shapely.from_wkb(s.geometry.values)
    c,ix=shapely.get_coordinates(g,return_index=True); x,y=T.transform(c[:,0],c[:,1]); c=np.c_[x,y]; st=np.r_[np.flatnonzero(np.r_[True,ix[1:]!=ix[:-1]]),len(ix)]
    # 局部起伏（1 km 窗）
    d=D.reshape(H//16,16,W//16,16); mx=d.max((1,3)); mn=d.min((1,3)); from scipy.ndimage import maximum_filter,minimum_filter
    rel=maximum_filter(mx,3)-minimum_filter(mn,3)
    KM={'track':0,'unclassified':2,'service':2,'residential':2,'living_street':2,'unknown':2,'tertiary':3,'secondary':3,'primary':4,'trunk':4}
    R=[]; cnt={}
    cl=s['class'].values; nm=s.names.values; rf=s.road_flags.values; rs=s.road_surface.values
    for k in range(len(cl)):
        q=c[st[k]:st[k+1]]; kd=KM.get(cl[k])
        n=nm[k].get('primary') if isinstance(nm[k],dict) else None
        if cl[k]=='path' and n and ('林道' in n or '產業' in n): kd=0
        if kd is None or len(q)<2 or cl[k]=='motorway': continue
        m=q[len(q)//2]; i=int((m[0]-X0)/320); j=int((m[1]-Y0)/320)
        if not(0<=i<rel.shape[1] and 0<=j<rel.shape[0]): continue
        r=rel[j,i]
        if cl[k] in('service','residential','living_street','unknown') and r<110: continue
        if cl[k] in('unclassified','tertiary') and r<30: continue
        if cl[k] in('service','unknown') and len(q)<3 and np.hypot(*(q[-1]-q[0]))<40: continue
        sf=rs[k]
        if sf is not None and len(sf):
            v=sf[0]['value']
            if v in('gravel','unpaved','dirt') and kd in(2,3): kd=1
            if v=='paved' and kd==0: kd=2
            if v=='gravel' and kd==0: kd=1
        br=[]
        if rf[k] is not None:
            for f in rf[k]:
                vals=list(f['values']); b=f['between']; b=(0.,1.) if b is None else (float(b[0]),float(b[1]))
                if 'is_tunnel' in vals: br.append((2,b))
                elif 'is_bridge' in vals: br.append((1,b))
        R.append((q,kd,br)); cnt[kd]=cnt.get(kd,0)+1
    print('roads',len(R),cnt,time.time()-t0,flush=True)
    w=pq.read_table(DP+'water.parquet').to_pandas(); gw=shapely.from_wkb(w.geometry.values); ok=(shapely.get_type_id(gw)==1)&w['class'].isin(['river','stream']).values
    V=[]
    for gg,cc in zip(gw[ok],w['class'].values[ok]):
        q=shapely.get_coordinates(gg); x,y=T.transform(q[:,0],q[:,1]); V.append((np.c_[x,y],cc=='river'))
    # 相接的河段先合併，水位才會連續
    from shapely.ops import linemerge
    for big in(True,False):
        L=[shapely.LineString(v[0]) for v in V if v[1]==big]; m=linemerge(L); V=[v for v in V if v[1]!=big]+[(np.array(l.coords),big) for l in m.geoms]
    print('rivers',len(V),flush=True)
    rng=np.random.default_rng(0); 
    with Pool(3,init) as P:
        RO=[o for r in P.imap_unordered(road,chunks(R,1500)) for o in r]; print('road out',len(RO),sum(len(o[1]) for o in RO),time.time()-t0,flush=True)
        RV=[o for r in P.imap_unordered(river,chunks([V[i] for i in rng.permutation(len(V))],300)) for o in r]; print('river out',len(RV),sum(len(o[1]) for o in RV),time.time()-t0,flush=True)
    # 支流尾端水位接上主流
    from scipy.spatial import cKDTree
    RV.sort(key=lambda o:-o[3]); P=np.concatenate([o[1] for o in RV]); own=np.concatenate([np.full(len(o[1]),i) for i,o in enumerate(RV)]); KT=cKDTree(P[:,:2]); fix=0
    for i,o in enumerate(RV):
        q=o[1]; dd,ii=KT.query(q[-1,:2],k=12,distance_upper_bound=110)
        cand=[(a,b) for a,b in zip(dd,ii) if np.isfinite(a) and own[b]<i]
        if cand:
            zt=P[cand[0][1],2]+.05; s=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))]; e=zt-q[-1,2]; f=np.exp(-(s[-1]-s)/70); q[:,2]+=e*f
            q[:,2]=np.maximum.accumulate(q[::-1,2])[::-1]; P[own==i]=q; fix+=1
    print('confluence',fix,time.time()-t0)
    pickle.dump(dict(roads=RO,rivers=RV),open(DP+'vec.pkl','wb'))
