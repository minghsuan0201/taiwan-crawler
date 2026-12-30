"""程序化可拼接 PBR 貼圖：python3 tools/tex.py <層|leaf|noise> … 輸出 data/tex/"""
import numpy as np, sys, os
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from scipy.spatial import cKDTree
N=1024; OUT=os.path.join(os.path.dirname(__file__),'../data/tex'); os.makedirs(OUT,exist_ok=True)
Y,X=np.mgrid[0:N,0:N].astype(np.float32)
def spec(seed,lo,hi,p=1.0,ax=1,ay=1):
    r=np.random.default_rng(seed); f=np.fft.rfft2(r.standard_normal((N,N))); ky=np.fft.fftfreq(N)[:,None]*N*ay; kx=np.fft.rfftfreq(N)[None]*N*ax; k=np.hypot(kx,ky)+1e-6
    a=np.where((k>=lo)&(k<=hi),k**-p,0); g=np.fft.irfft2(f*a,s=(N,N)); g-=g.mean(); return (g/g.std()).astype(np.float32)
def n01(a,s=2.2): return np.clip(a/(2*s)+.5,0,1)
def mix(a,b,t): return np.asarray(a,np.float32)*(1-t[...,None])+np.asarray(b,np.float32)*t[...,None]
def worley(seed,n,k=2,warp=0):
    r=np.random.default_rng(seed); X_,Y_=(X+spec(seed+500,2,90,1.5)*warp,Y+spec(seed+600,2,90,1.5)*warp) if warp else (X,Y); p=r.random((n,2))*N; q=np.concatenate([p+[a*N,b*N] for a in(-1,0,1) for b in(-1,0,1)]); m=((q>-200)&(q<N+200)).all(1); ids=np.tile(np.arange(n),9)[m]; d,i=cKDTree(q[m]).query(np.stack([X_.ravel(),Y_.ravel()],1),k=k,workers=2); return d.reshape(N,N,k).astype(np.float32),ids[i].reshape(N,N,k)
def stones(H,C,seed,sizes,cols,base=0.,flat=.62,ang=0.):
    r=np.random.default_rng(seed)
    for n,(s0,s1) in sizes:
        for _ in range(n):
            s=r.uniform(s0,s1); e=r.uniform(.62,1); t=r.uniform(0,np.pi); cx,cy=r.random(2)*N; w=int(s*1.25)+2; ix=np.arange(int(cx)-w,int(cx)+w+1); iy=np.arange(int(cy)-w,int(cy)+w+1); dx=ix[None]-cx; dy=iy[:,None]-cy; u=(dx*np.cos(t)+dy*np.sin(t))/s; v=(-dx*np.sin(t)+dy*np.cos(t))/(s*e); a=np.arctan2(v,u); ph=r.random(3)*6.28; rad=1+.07*np.sin(2*a+ph[0])+.06*np.sin(3*a+ph[1])+.03*np.sin(5*a+ph[2]); p=3.0+ang; q=(np.abs(u)**p+np.abs(v)**p)**(1/p)/rad if ang else np.hypot(u,v)/rad
            z=np.where(q<1,np.sqrt(np.clip(1-q**2.4,0,1)),-9)*s*flat*r.uniform(.75,1.1)+base+r.uniform(-.25,.12)*s; jj=iy%N; ii=ix%N; h=H[np.ix_(jj,ii)]; m=(z>h)&(q<1); h[m]=z[m]; H[np.ix_(jj,ii)]=h
            c=cols[r.integers(len(cols))]*r.uniform(.78,1.2); vein=1+(.13*np.exp(-((u*np.cos(ph[1])+v*np.sin(ph[1])+.12*np.sin(v*4+ph[2])-r.uniform(-.5,.5))/.07)**2) if r.random()<.3 else 0)+.07*np.sin(u*2.1+ph[0])*np.sin(v*2.7+ph[1])+r.normal(0,.045,u.shape); cc=C[np.ix_(jj,ii)]; col=c[None,None]*(vein*(1-.22*np.clip(q,0,1)**4))[...,None]; cc[m]=np.broadcast_to(col,cc.shape)[m]; C[np.ix_(jj,ii)]=cc
def save(name,C,H,nstr,ao=1.):
    H=H.astype(np.float32); dx=(np.roll(H,-1,1)-np.roll(H,1,1))*.5*nstr; dy=(np.roll(H,-1,0)-np.roll(H,1,0))*.5*nstr; l=1/np.sqrt(dx*dx+dy*dy+1); occ=np.clip((nd.gaussian_filter(H,9,mode='wrap')-H)/(H.std()*2.2),-.4,1)*ao; C=C*(1-.55*np.clip(occ,0,1))[...,None]*(1+.10*np.clip(-occ,0,1))[...,None]
    lo,hi=np.percentile(H,[1,99]); h=np.clip((H-lo)/(hi-lo),0,1); Image.fromarray((np.clip(C,0,1)*255).astype(np.uint8)).save(f'{OUT}/{name}_c.webp',quality=88,method=5); Image.fromarray((np.stack([-dx*l*.5+.5,-dy*l*.5+.5,h],2)*255).astype(np.uint8)).save(f'{OUT}/{name}_n.webp',quality=90,method=5); print(name,C.mean((0,1)).round(3))
fine=lambda s:spec(s,120,480,.6)
GR=np.array([[.42,.42,.40],[.36,.37,.37],[.48,.46,.42],[.30,.31,.31],[.40,.42,.38],[.52,.50,.46],[.38,.35,.31],[.27,.28,.29]],np.float32)
def L0():
    H=spec(1,2,60,1.2)*1.5-3; C=mix([.25,.235,.205],[.37,.35,.31],n01(fine(2))); stones(H,C,3,[(9000,(2.5,5)),(3600,(5,10)),(900,(10,20)),(190,(20,38)),(34,(40,64))],GR); f=fine(4); save('0',C*(1+.05*f)[...,None],H+f*.22,.34)
def L1():
    d,i=worley(11,30,3,26); r=np.random.default_rng(5); lev=r.uniform(-1,1,46)[i[...,0]]; e=np.clip((d[...,1]-d[...,0])/16,0,1); d2,i2=worley(12,300,2,12); e2=np.clip((d2[...,1]-d2[...,0])/6,0,1); s=spec(13,3,200,1.35,.45,1.6); f=fine(14); H=lev*7+s*5+(1-(1-e)**2)*7+r.uniform(-1,1,420)[i2[...,0]]*1.6+e2*1.6+f*.35
    C=mix([.27,.27,.262],[.46,.445,.415],n01(s*.6+f*.45+lev*.7)); C=C*(.80+.20*e)[...,None]*(.93+.07*e2)[...,None]; rust=np.clip(spec(15,2,30,1.2)-1,0,1)*.45; save('1',mix(C,C*np.array([1.18,.93,.70]),rust),H,.30)
def L2():
    s=spec(21,2,300,1.3); f=fine(22); H=s*2.4+f*.5; C=mix([.215,.155,.105],[.39,.30,.21],n01(s*.8+f*.5)); K=H.copy(); stones(K,C,23,[(2600,(1.6,3.5)),(420,(3.5,7)),(50,(7,15))],GR*np.array([1,.93,.82]),base=1.,flat=.5); save('2',C,K,.34)
def strokes(H,C,seed,n,L,W,cols,z0,z1,curv=.5,tip=1.):
    r=np.random.default_rng(seed)
    for k in range(n):
        l=r.uniform(*L); t=r.uniform(0,6.283); cu=r.uniform(-curv,curv); m=int(l/1.1); s=np.linspace(0,1,m); a=t+cu*s; px=np.cumsum(np.cos(a))*l/m+r.random()*N; py=np.cumsum(np.sin(a))*l/m+r.random()*N; w=r.uniform(*W); z=r.uniform(z0,z1)*(k/n*.6+.4); c=cols[r.integers(len(cols))]*r.uniform(.72,1.25)
        for o in np.arange(-w,w+.01,.8):
            ww=np.abs(o)<=w*(1-s**2*tip)+.4; ii=(px-np.sin(a)*o)[ww].astype(int)%N; jj=(py+np.cos(a)*o)[ww].astype(int)%N; h=z*(.35+.65*np.sin(np.minimum(s*1.3,1)*1.57))[ww]-abs(o)*.25; g=h>H[jj,ii]; H[jj[g],ii[g]]=h[g]; C[jj[g],ii[g]]=c*(.62+.5*s[ww][g])[:,None]*(1.08 if o>0 else .92)
def L3():
    s=spec(31,2,200,1.2); H=s*1.2; C=mix([.10,.085,.045],[.19,.165,.09],n01(s)); G=np.array([[.20,.255,.075],[.255,.30,.10],[.15,.21,.06],[.34,.33,.15],[.42,.38,.20],[.23,.28,.09]],np.float32); strokes(H,C,32,15000,(26,74),(.8,2.1),G,3,13); save('3',C,H,.26)
def L4():
    s=spec(41,2,200,1.2); H=s*1.4; C=mix([.085,.062,.038],[.17,.125,.075],n01(s)); r=np.random.default_rng(42); P=np.array([[.30,.20,.10],[.37,.255,.13],[.22,.145,.08],[.42,.31,.17],[.27,.165,.085],[.17,.115,.07],[.24,.24,.10]],np.float32)
    for k in range(2600):
        l=r.uniform(11,34); wd=l*r.uniform(.3,.52); t=r.uniform(0,6.283); cx,cy=r.random(2)*N; w=int(l)+2; ix=np.arange(int(cx)-w,int(cx)+w+1); iy=np.arange(int(cy)-w,int(cy)+w+1); dx=ix[None]-cx; dy=iy[:,None]-cy; u=(dx*np.cos(t)+dy*np.sin(t))/l; v=(-dx*np.sin(t)+dy*np.cos(t))/wd; m=np.abs(v)<np.clip(1-u*u,0,1)**.8*(1-.25*u); z=(k/2600)*7+r.uniform(0,3)+r.uniform(-3,3)*u+3*v*v*r.uniform(-.6,1); jj=iy%N; ii=ix%N; h=H[np.ix_(jj,ii)]; g=m&(z>h); h[g]=z[g]; H[np.ix_(jj,ii)]=h; c=P[r.integers(7)]*r.uniform(.65,1.2); sh=(1-.30*(np.abs(v)<.07)+.08*np.sin(u*22+np.abs(v)*9))*(.85+.15*np.sign(v)); cc=C[np.ix_(jj,ii)]; cc[g]=(c[None,None]*sh[...,None])[g]; C[np.ix_(jj,ii)]=cc
    strokes(H,C,43,190,(60,190),(1.2,3),np.array([[.21,.16,.11],[.29,.24,.18]],np.float32),9,13,.35,.4); save('4',C,H,.24)
def L5():
    w=spec(51,1,6,1)*16; w2=spec(52,1,9,1)*.35; rp=np.sin((Y+w)*2*np.pi*13/N+w2); s=spec(53,2,60,1.3); f=spec(54,200,512,.1); H=rp*2.6+np.sin((Y+w)*4*np.pi*13/N+2*w2+.8)*.7+s*1.2+f*.35; C=mix([.45,.385,.29],[.62,.55,.435],n01(rp*.5+s*.4+f*.55)); save('5',C*(1+.05*f)[...,None],H,.20,.5)
def L6():
    d,i=worley(61,120,2,14); e=np.clip((d[...,1]-d[...,0])/5.5,0,1); s=spec(62,2,200,1.4); f=fine(63); H=s*2.4+(e**.6)*4.5+f*.35; C=mix([.31,.305,.28],[.48,.47,.43],n01(s*.7+f*.35)); C=C*(.72+.28*e**.7)[...,None]; K=H.copy(); stones(K,C,64,[(700,(1.5,3.5))],GR,base=3.5,flat=.4); save('6',C,K,.30)
def L7():
    f=spec(71,160,512,.1); s=spec(72,2,40,1.2); H=f*.7+s*.8; C=mix([.255,.255,.25],[.385,.38,.37],n01(f*.7+s*.35)); d,i=worley(73,14,2); e=np.clip((d[...,1]-d[...,0]+spec(74,8,80,1)*2.5)/2.2,0,1); g=(np.random.default_rng(3).random(14)[i[...,0]]>.55)&(np.random.default_rng(3).random(14)[i[...,1]]>.3); e=np.where(g,e,1); save('7',C*(.45+.55*e)[...,None],H+e*2,.26,.6)
def noise():
    a=[n01(spec(80+k,*q),2.4) for k,q in enumerate([(2,256,1.55),(6,300,1.35)])]; d,_=worley(90,220,1,5); a.append(np.clip(1-d[...,0]/52,0,1)); im=(np.stack(a,2)*255).astype(np.uint8); im=im.reshape(512,2,512,2,3).mean((1,3)).astype(np.uint8); Image.fromarray(im[...,:3]).save(f'{OUT}/noise.png',optimize=True); print('noise')
# ---------- 葉片圖集 4×2，每格 512 ----------
def leaf():
    S=2; W=512*S; A=Image.new('RGBA',(W*4,W*2),(0,0,0,0)); r=np.random.default_rng(7)
    def lf(D,x,y,l,w,a,c,rib=True,pt=1.):
        n=9; t=np.linspace(0,1,n); wd=w*np.sin(np.pi*t**.8)**(.8*pt); ca,sa=np.cos(a),np.sin(a); c=np.array(c)*r.uniform(.74,1.24)
        for sd in(1,-1):
            P=[(x+ca*l*q-sa*sd*v,y+sa*l*q+ca*sd*v) for q,v in zip(t,wd)]+[(x+ca*l,y+sa*l),(x,y)]; k=1.09 if sd>0 else .87; D.polygon(P,fill=tuple(int(min(255,v*255*k)) for v in c)+(255,))
        if rib: D.line([(x,y),(x+ca*l*.92,y+sa*l*.92)],fill=tuple(int(min(255,v*255*1.32)) for v in c)+(255,),width=max(1,int(w*.10)))
    def cell(i,fn):
        im=Image.new('RGBA',(W,W),(0,0,0,0)); fn(ImageDraw.Draw(im)); A.paste(im,((i%4)*W,(i//4)*W))
    def tw(D,p,q,w,c=(84,66,46)): D.line([p,q],fill=c+(255,),width=int(w))
    def broad(l0,l1,rt,cols,nb):
        def f(D):
            for b in range(nb):
                a=-np.pi/2+(b/(nb-1)-.5)*2.5; L=W*r.uniform(.34,.5)*(1-.18*abs(b/(nb-1)-.5)); x0,y0=W/2,W*.80; x1,y1=x0+np.cos(a)*L,y0+np.sin(a)*L*1.12; tw(D,(x0,y0),(x1,y1),W*.007)
                for k in range(15): t=(k+2)/16; s=1 if k&1 else -1; l=W*r.uniform(l0,l1); lf(D,x0+(x1-x0)*t,y0+(y1-y0)*t,l,l*rt,a+s*r.uniform(.45,1.15),cols[r.integers(len(cols))])
                lf(D,x1,y1,W*l1*.9,W*l1*rt*.9,a,cols[0])
        return f
    cell(0,broad(.10,.17,.23,[(.15,.24,.065),(.19,.29,.08),(.115,.20,.055),(.24,.32,.10)],9)); cell(1,broad(.06,.10,.27,[(.21,.29,.09),(.27,.35,.12),(.17,.25,.075)],13))
    def pine(D):
        for b in range(8):
            a=-np.pi/2+(b/7-.5)*2.7; L=W*.31; x0,y0=W/2,W*.76; x1,y1=x0+np.cos(a)*L,y0+np.sin(a)*L; tw(D,(x0,y0),(x1,y1),W*.009)
            for k in range(80): t=r.uniform(.1,1.05); q=a+r.normal(0,.62); l=W*r.uniform(.05,.18); c=np.array([.135,.215,.085])*r.uniform(.6,1.5); x,y=x0+(x1-x0)*t,y0+(y1-y0)*t; D.line([(x,y),(x+np.cos(q)*l,y+np.sin(q)*l)],fill=tuple((np.clip(c,0,1)*255).astype(int))+(255,),width=3)
    cell(2,pine)
    def fir(D):
        def spray(x,y,a,L,d):
            x1,y1=x+np.cos(a)*L,y+np.sin(a)*L; tw(D,(x,y),(x1,y1),max(2,W*.006*(3-d)))
            n=int(L/7)
            for k in range(n):
                t=k/n
                for s in(-1,1): q=a+s*1.05; l=W*r.uniform(.016,.030)*(1-.4*t); c=np.array([.085,.155,.075])*r.uniform(.65,1.5); xx,yy=x+(x1-x)*t,y+(y1-y)*t; D.line([(xx,yy),(xx+np.cos(q)*l,yy+np.sin(q)*l)],fill=tuple((np.clip(c,0,1)*255).astype(int))+(255,),width=4)
            if d<2:
                for k in range(7):
                    t=.10+k/8+r.uniform(-.03,.03)
                    for s in(-1,1): spray(x+(x1-x)*t,y+(y1-y)*t,a+s*r.uniform(.75,1.05),L*r.uniform(.30,.56)*(1-t*.72)*(1 if d==0 else .62),d+1)
        spray(W*.5,W*.97,-np.pi/2,W*.92,0)
    cell(3,fir)
    def bamboo(D):
        for b in range(11):
            a=-np.pi/2+(b/10-.5)*3.0; L=W*r.uniform(.22,.36); x0,y0=W/2,W*.72; x1,y1=x0+np.cos(a)*L,y0+np.sin(a)*L; tw(D,(x0,y0),(x1,y1),W*.005,(120,128,70))
            for k in range(7): l=W*r.uniform(.12,.21); t=.3+k/9; lf(D,x0+(x1-x0)*t,y0+(y1-y0)*t,l,l*.085,a+r.uniform(-.75,.75)+.25*np.cos(a),[(.26,.35,.10),(.33,.40,.14),(.21,.30,.085)][r.integers(3)],pt=.8)
    cell(4,bamboo)
    def frond(lw,n,c,cv):
        def f(D):
            y0,y1=W*.98,W*.03; tw(D,(W/2,y0),(W/2,y1),W*.013,(118,122,62))
            for k in range(n):
                t=k/n; y=y0+(y1-y0)*(.10+.9*t); l=W*lw*np.sin(np.pi*(.12+.84*t))**.7
                for s in(-1,1): lf(D,W/2,y,l,W*cv,-np.pi/2+s*(1.18-.55*t),c[r.integers(len(c))],pt=.7)
        return f
    cell(5,frond(.47,46,[(.20,.30,.08),(.26,.36,.11),(.16,.25,.065)],.011)); cell(6,frond(.44,44,[(.17,.29,.07),(.22,.34,.09)],.0075))
    def plume(D):
        for b in range(48):
            a=-np.pi/2+r.normal(0,.27); x,y=W/2+r.normal(0,W*.025),W*.99; L=W*r.uniform(.55,.95); c=np.array([[.36,.39,.17],[.30,.36,.13],[.46,.43,.22]][r.integers(3)])*r.uniform(.75,1.2); P=[];cu=r.uniform(-1.3,1.3)
            for k in range(20): P.append((x,y)); q=a+cu*(k/20)**2; x+=np.cos(q)*L/20; y+=np.sin(q)*L/20
            for k in range(19): D.line([P[k],P[k+1]],fill=tuple((np.clip(c*(.7+.5*k/20),0,1)*255).astype(int))+(255,),width=int(max(2,13*(1-k/20))))
        for b in range(4):
            a=-np.pi/2+r.normal(0,.13); L=W*r.uniform(.62,.80); x0,y0=W/2,W*.99; x1,y1=x0+np.cos(a)*L,y0+np.sin(a)*L; tw(D,(x0,y0),(x1,y1),4,(150,135,85))
            for k in range(130): t=r.random(); q=a+r.normal(0,.35)*(1-t*.4); l=W*.055; xx,yy=x1+np.cos(a)*t*W*.16,y1+np.sin(a)*t*W*.16; c=np.array([.62,.53,.40])*r.uniform(.75,1.2); D.line([(xx,yy),(xx+np.cos(q)*l,yy+np.sin(q)*l)],fill=tuple((np.clip(c,0,1)*255).astype(int))+(255,),width=2)
    cell(7,plume)
    # 第三排：一整簇枝葉（把上面的小枝縮小、沿著分枝排成扇形），樹冠用這排，葉子才會細又密
    src=[A.crop(((i%4)*W,(i//4)*W,(i%4+1)*W,(i//4+1)*W)) for i in range(8)]; B=Image.new('RGBA',(W*4,W*3),(0,0,0,0)); B.paste(A,(0,0)); A=B
    def clump(i,s,py,sc,nb,per,sp,up=0.,bark=(84,66,46),L0=.62):
        im=Image.new('RGBA',(W,W),(0,0,0,0)); D=ImageDraw.Draw(im); J=[]; x0,y0=W/2,W*.95
        for b in range(nb):
            u=b/(nb-1)-.5; a=-np.pi/2+u*sp; L=W*L0*(1-.42*abs(u))*r.uniform(.88,1.1); P=[]; x,y=x0,y0
            for k in range(13): P.append((x,y)); q=a-np.sign(u)*up*(k/12)**1.5+r.normal(0,.05); x+=np.cos(q)*L/12; y+=np.sin(q)*L/12
            for k in range(12): D.line([P[k],P[k+1]],fill=bark+(255,),width=int(max(3,W*.013*(1-k/13))))
            for k in range(per):
                t=.26+.74*(k+r.random()*.6)/per; j=min(11,int(t*12)); p=P[j]; q=np.arctan2(P[j+1][1]-P[j][1],P[j+1][0]-P[j][0]); J.append((t+r.normal(0,.12),p,q+(1 if k&1 else -1)*r.uniform(.25,.95)*(1.15-t)-up*.25*np.sign(np.cos(q)),sc*r.uniform(.8,1.18)))
            J.append((1.1,P[12],a,sc))
        J.sort(key=lambda j:j[0])
        for t,p,q,k in J:
            n=max(8,int(W*k)); g=s[r.integers(len(s))].resize((n,n),Image.LANCZOS); c=Image.new('RGBA',(n*2,n*2),(0,0,0,0)); c.paste(g,(n//2,int(n-n*py))); g=c.rotate(-np.degrees(q+np.pi/2),Image.BICUBIC); v=np.asarray(g).astype(np.float32); m=(.62+.50*min(1,max(0,t)))*r.uniform(.84,1.18); v[...,0]*=m*r.uniform(.94,1.10); v[...,1]*=m; v[...,2]*=m; g=Image.fromarray(np.clip(v,0,255).astype(np.uint8)); im.alpha_composite(g,(max(0,int(p[0]-n)),max(0,int(p[1]-n)))) if p[0]>n and p[1]>n else im.alpha_composite(g.crop((max(0,int(n-p[0])),max(0,int(n-p[1])),2*n,2*n)),(max(0,int(p[0]-n)),max(0,int(p[1]-n))))
        v=np.asarray(im).copy(); v[:6]=0; v[-3:]=0; v[:,:6]=0; v[:,-6:]=0; A.paste(Image.fromarray(v),((i%4)*W,(i//4)*W))
    clump(8,[src[0]],.80,.235,7,8,2.1,L0=.62); clump(9,[src[1]],.80,.215,8,9,2.1,L0=.62); clump(10,[src[2]],.76,.25,7,7,2.2,up=.5,L0=.60); clump(11,[src[4]],.72,.31,7,6,2.2,bark=(120,128,70),L0=.60)
    A=A.resize((2048,1536),Image.LANCZOS); a=np.asarray(A).astype(np.float32); al=a[...,3:]/255; g=[nd.gaussian_filter(a[...,c]*al[...,0],14) for c in range(3)]; ga=nd.gaussian_filter(al[...,0],14)+1e-3; fill=np.stack(g,2)/ga[...,None]; rgb=np.where(al>.6,a[...,:3],fill); Image.fromarray(np.concatenate([np.clip(rgb,0,255),a[...,3:]],2).astype(np.uint8)).save(f'{OUT}/leaf2.webp',quality=90,exact=True,method=5); print('leaf',al.reshape(3,512,4,512).mean((1,3)).round(2).tolist())
for a in sys.argv[1:]: {'leaf':leaf,'noise':noise}.get(a,globals().get('L'+a))()
