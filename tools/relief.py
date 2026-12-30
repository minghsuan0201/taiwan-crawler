"""選單用台灣地形圖：分層設色＋暈渲＋等高線＋河川，海面透明。python3 tools/relief.py <暫存資料夾>"""
import sys,json,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
D=sys.argv[1];W,H=2252,3891;h=np.fromfile(D+'/isl.raw','<i2').reshape(H,W)[::-1].astype(np.float32)/8   # 第 0 列在南
OX,OY=143360,2416640
land=h>.6;lb,n=nd.label(land);sz=nd.sum(land,lb,range(1,n+1));land=np.isin(lb,1+np.flatnonzero(sz>400));land=nd.binary_fill_holes(land)
stops=[(0,(214,226,178)),(100,(196,216,160)),(500,(158,194,130)),(1000,(120,170,110)),(1600,(96,148,98)),(2300,(126,158,110)),(2900,(186,178,138)),(3400,(224,214,190)),(3950,(252,250,244))]
xs=[s[0] for s in stops];c=np.stack([np.interp(h,xs,[s[1][k] for s in stops]) for k in range(3)],-1)
s=nd.gaussian_filter(h,1.0);gy,gx=np.gradient(s,100.);z=2.0;nx,ny=-gx*z,-gy*z;l=1/np.sqrt(nx*nx+ny*ny+1)
az=[(-.62,-.62,.50,.75),(-.1,-.8,.6,.25)];sh=sum(w*np.clip((nx*a+ny*b+q)*l,0,1) for a,b,q,w in az)/.52
sh=.42+.62*sh;tint=np.array([.86,.92,1.12]);c=c*(np.minimum(sh,1.28)[...,None]);k=np.clip(1-sh,0,1)[...,None];c=c*(1-k)+c*tint*k
im=Image.fromarray(np.clip(c,0,255).astype(np.uint8));d=ImageDraw.Draw(im)
for t in json.load(open(D+'/riv.json')):
    for p in t['v']:
        w=np.mean([q[2] for q in p])*2
        if w<14: continue
        d.line([((q[0]-OX)/100,H-(q[1]-OY)/100) for q in p],fill=(74,146,196) if w<90 else (98,168,212),width=max(1,round(min(w,420)/85)))
a=nd.gaussian_filter(land.astype(np.float32),.8);im=im.convert('RGB');ed=np.array(im).astype(np.float32);co=land&~nd.binary_erosion(land,iterations=2);ed[co]=ed[co]*.45+np.array([40,86,112])*.55
out=np.dstack([ed,np.clip(a*255,0,255)]).astype(np.uint8);im=Image.fromarray(out,'RGBA').resize((1126,1946),Image.LANCZOS);im.save('data/relief.webp',quality=84,method=6,alpha_quality=80);import os;print(os.path.getsize('data/relief.webp'))
bg=Image.new('RGBA',im.size,(121,186,214,255));bg.alpha_composite(im);bg.convert('RGB').save(D+'/out/relief.jpg',quality=88)
