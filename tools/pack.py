"""輸出遊戲圖磚：data/t/{i}_{j}.png（DEM+覆蓋+向量，8-bit PNG 容器）與 {i}_{j}.webp（衛星影像）"""
import numpy as np,pickle,sys,os,json,shapely,time
import pyarrow.parquet as pq
from PIL import Image
from multiprocessing import Pool
from pyproj import Transformer
from dempack import *
from grid import *
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data'); os.makedirs(OUT+'/t',exist_ok=True); DP=WORK+'/data/'
WCMAP=np.zeros(256,np.uint8)
for a,b in{10:1,20:2,30:3,40:4,50:5,60:6,70:7,80:8,90:9,95:10,100:3}.items(): WCMAP[a]=b
def vi(b,v):
    v=int(v); v=(v<<1)^(v>>63) if v<0 else v<<1
    while v>127: b.append(v&127|128); v>>=7
    b.append(v)
def cut(o,big):
    q=o[1]; w=o[2]; n=24; k=0; r=[]
    while k<len(q)-1: r.append((q[k:k+n+1],None if w is None else w[k:k+n+1])); k+=n
    return r
def prep():
    V=pickle.load(open(DP+'vec.pkl','rb')); B={}
    for o in V['roads']+V['rivers']:
        kd=o[0]; sub=int(o[3]) if kd<10 else 0
        for q,w in cut(o,kd==10):
            c=q.mean(0); i=int((c[0]-X0)//TS); j=int((c[1]-Y0)//TS)
            if not(0<=i<NX and 0<=j<NY): continue
            b=B.setdefault((i,j),bytearray()); b.append(kd if kd!=8 else 8+0); b.append(sub); b.append(len(q))
            p=np.c_[np.round((q[:,0]-X0-i*TS)*2),np.round((q[:,1]-Y0-j*TS)*2),np.round(q[:,2]*10)].astype(int); l=[0,0,0]
            pw=0
            for a in range(len(p)):
                for t in range(3): vi(b,p[a,t]-l[t]); l[t]=p[a,t]
                if kd==10: v=int(round(w[a,0]*4)); vi(b,v-pw); pw=v
    # 湖泊水庫
    w=pq.read_table(DP+'water.parquet').to_pandas(); g=shapely.from_wkb(w.geometry.values); ok=np.isin(shapely.get_type_id(g),[3,6])&w['class'].isin(['lake','reservoir','water','pond','lagoon']).values
    T=Transformer.from_crs(4326,3826,always_xy=True); D=np.load(DP+'dem20.npy',mmap_mode='r'); nl=0
    for G in g[ok]:
        for a in shapely.get_parts(G):
            c=shapely.get_coordinates(a.exterior); x,y=T.transform(c[:,0],c[:,1]); P=shapely.Polygon(np.c_[x,y])
            if P.area<9000: continue
            P=P.simplify(3); m=P.representative_point(); i=int((m.x-X0)//TS); j=int((m.y-Y0)//TS)
            if not(0<=i<NX and 0<=j<NY): continue
            x0,y0,x1,y1=P.bounds; xs=np.arange(np.ceil((x0-X0)/20),(x1-X0)/20,max(1,(x1-x0)//600)); ys=np.arange(np.ceil((y0-Y0)/20),(y1-Y0)/20,max(1,(y1-y0)//600))
            if not len(xs) or not len(ys): continue
            X,Y=np.meshgrid(xs,ys); ins=shapely.contains_xy(P,X*20+X0,Y*20+Y0)
            if not ins.any(): continue
            xi=X[ins].astype(int).clip(0,W-1); yi=Y[ins].astype(int).clip(0,H-1); z=float(np.percentile(D[yi,xi],25))
            q=shapely.get_coordinates(P.exterior)
            if len(q)>250: q=shapely.get_coordinates(P.simplify(12).exterior)[:250]
            b=B.setdefault((i,j),bytearray()); b.append(11); b.append(0); b.append(len(q)); vi(b,round(z*10)); l=[0,0]; p=np.c_[np.round((q[:,0]-X0-i*TS)*2),np.round((q[:,1]-Y0-j*TS)*2)].astype(int); nl+=1
            for a_ in p:
                for t in range(2): vi(b,a_[t]-l[t]); l[t]=a_[t]
    print('lakes',nl,'vec MB',sum(map(len,B.values()))/1e6); return B
BADLAND=((192000,2537000,17000,30000),(264600,2523800,5200,7000),(224000,2697500,6000,6000),(226800,2656800,9000,7000)) # 西南泥岩、利吉、火炎山、九九峰（同 core.js 的 zone）
def bare(m,i,j):
    """惡地修正：WorldCover 把月世界、利吉、火炎山的裸岩多標成樹；衛星上又亮又不綠（R/G>0.88）的格子改成裸地(6)"""
    f=f'{DP}s2/{i}_{j}_1024.png'
    if not os.path.exists(f): return m,0
    e=X0+i*TS+10+np.arange(TN)[None]*20; n=Y0+j*TS+10+np.arange(TN)[:,None]*20; z=np.zeros((TN,TN),bool)
    for x,y,rx,ry in BADLAND: z|=np.hypot((e-x)/rx,(n-y)/ry)<1
    if not z.any(): return m,0
    a=np.asarray(Image.open(f).convert('RGB')).astype(float)[::-1]; k=z&(m>=1)&(m<=3)&(a[...,0]>a[...,1]*.88)&(a[...,1]>54); return np.where(k,6,m).astype(m.dtype),int(k.sum())
def patch():
    """只改寫既有圖磚的地表分類（高程與向量不動）"""
    import glob
    for f in sorted(glob.glob(OUT+'/t/*.png')):
        i,j=map(int,os.path.basename(f)[:-4].split('_')); r=np.array(Image.open(f)); n=r[1+TN:1+TN+TN//2].reshape(TN,TN//2); m=np.empty((TN,TN),np.uint8); m[:,0::2]=n&15; m[:,1::2]=n>>4
        q,c=bare(m,i,j)
        if c: r[1+TN:1+TN+TN//2]=(q[:,0::2]|(q[:,1::2]<<4)).reshape(-1,TN); open(f,'wb').write(png(r)); print(i,j,'改成裸地',c,'格',flush=True)
def one(a):
    i,j,v,hi=a; D=np.load(DP+'dem20s.npy',mmap_mode='r'); C=np.load(DP+'cover10.npy',mmap_mode='r')
    h=np.round(np.array(D[j*TN:(j+1)*TN,i*TN:(i+1)*TN],np.float64)*10).astype(np.int64); o,_=enc(h,CO,LV)
    c=WCMAP[np.array(C[j*2*TN:(j+1)*2*TN,i*2*TN:(i+1)*2*TN])]; c4=np.stack([c[a::2,b::2] for a in(0,1) for b in(0,1)]); s=np.sort(c4,0); m=np.where(s[1]==s[2],s[1],np.where(s[2]==s[3],s[3],s[0])); m=np.where((s[0]==s[1]),s[0],m)
    m,_=bare(m,i,j)
    nib=(m[:,0::2]|(m[:,1::2]<<4)).reshape(-1,TN)
    head=np.zeros(TN,np.uint8); hb=struct.pack('<4sIiI',b'TWX1',TN,int(h[0,0]),len(v)); head[:len(hb)]=np.frombuffer(hb,np.uint8)
    vb=np.zeros((len(v)+TN-1)//TN*TN,np.uint8); vb[:len(v)]=np.frombuffer(bytes(v),np.uint8)
    f=f'{OUT}/t/{i}_{j}.png'; open(f,'wb').write(png(np.concatenate([head[None],o,nib,vb.reshape(-1,TN)])))
    r=2048 if hi and os.path.exists(f'{DP}s2/{i}_{j}_2048.png') else 1024
    p=f'{DP}s2/{i}_{j}_{r}.png'; sz=0
    if os.path.exists(p): Image.open(p).save(f'{OUT}/t/{i}_{j}.webp',quality=62 if r==1024 else 55,method=6); sz=os.path.getsize(f'{OUT}/t/{i}_{j}.webp')
    return i,j,os.path.getsize(f),sz,len(v),r
def island():
    # 100 m 全島高程（保留稜線）與彩色總圖
    D=np.load(DP+'dem20s.npy',mmap_mode='r'); w=W//5; h=H//5; d=np.array(D[:h*5,:w*5]).reshape(h,5,w,5); m=d.mean((1,3)); mx=d.max((1,3)); m=np.where(m>5,m+.35*(mx-m),m)
    L2=np.array([round(8*k+.9*k*k) for k in range(128)],np.int32); q=np.round(m*10).astype(np.int64); o,r=enc(q,CO,L2); print('island err',np.abs(r-q).mean()*.1)
    head=np.zeros(w,np.uint8); hb=struct.pack('<4sIIi',b'TWI1',w,h,int(q[0,0])); head[:16]=np.frombuffer(hb,np.uint8); open(OUT+'/island.png','wb').write(png(np.concatenate([head[None],o]))); print('island KB',os.path.getsize(OUT+'/island.png')//1024,w,h)
    s=256; I=Image.new('RGB',(NX*s,NY*s),(14,42,58))
    for j in range(NY):
        for i in range(NX):
            f=f'{DP}s2/{i}_{j}_1024.png'
            if os.path.exists(f): I.paste(Image.open(f).resize((s,s),Image.LANCZOS),(i*s,(NY-1-j)*s))
    I.resize((2048,round(2048*NY/NX)),Image.LANCZOS).save(OUT+'/island.webp',quality=70,method=6); print('webp KB',os.path.getsize(OUT+'/island.webp')//1024)
def poi():
    T=Transformer.from_crs(4326,3826,always_xy=True); D=np.load(DP+'dem20.npy',mmap_mode='r'); out=[]
    for f,cl in(('land.parquet',{'peak':0,'volcano':0,'saddle':1,'cliff':2}),('water.parquet',{'hot_spring':3,'waterfall':4,'spring':6})):
        t=pq.read_table(DP+f).to_pandas(); t=t[t['class'].isin(cl)]; g=shapely.centroid(shapely.from_wkb(t.geometry.values)); x,y=T.transform(shapely.get_x(g),shapely.get_y(g))
        for n,c,a,b in zip(t.names,t['class'],x,y):
            n=(n or {}).get('primary') if isinstance(n,dict) else None
            i=int((a-X0)/20); j=int((b-Y0)/20)
            if not n or not(0<=i<W and 0<=j<H) or len(n)>14: continue
            z=float(D[max(0,j-2):j+3,max(0,i-2):i+3].max()) if cl[c]==0 else float(D[j,i]); out.append([n,cl[c],int(a),int(b),int(round(z))])
    t=pq.read_table(DP+'water.parquet').to_pandas(); t=t[(t['class']=='lake')]; g=shapely.centroid(shapely.from_wkb(t.geometry.values)); x,y=T.transform(shapely.get_x(g),shapely.get_y(g))
    for n,a,b in zip(t.names,x,y):
        n=(n or {}).get('primary') if isinstance(n,dict) else None; i=int((a-X0)/20); j=int((b-Y0)/20)
        if n and 0<=i<W and 0<=j<H and len(n)<=14: out.append([n,5,int(a),int(b),int(D[j,i])])
    open(OUT+'/poi.json','w').write('[\n'+',\n'.join(json.dumps(o,ensure_ascii=False,separators=(',',':')) for o in out)+'\n]'); print('poi',len(out))
if __name__=='__main__':
    a=sys.argv[1]
    if a=='patch': patch()
    if a in('all','misc'): island(); poi()
    if a in('all','tiles'):
        hi=set(open(DP+'hi.txt').read().split()); B=prep(); D=np.load(DP+'dem20.npy',mmap_mode='r')
        J=[(i,j,bytes(B.get((i,j),b'')),f'{i}_{j}' in hi) for j in range(NY) for i in range(NX) if (D[j*TN:(j+1)*TN:8,i*TN:(i+1)*TN:8]>0.05).mean()>0.002]
        t=time.time(); tot=[0,0,0]; L=[]
        with Pool(4) as P:
            for i,j,x,y,z,r in P.imap_unordered(one,J): tot[0]+=x; tot[1]+=y; tot[2]+=z; L.append([i,j,x,y])
        L.sort(); json.dump(dict(tiles=L,spots=json.load(open('spots.json'))),open(OUT+'/index.json','w'),ensure_ascii=False,separators=(',',':')); print(len(J),'tiles',[round(v/1e6,1) for v in tot],time.time()-t)
