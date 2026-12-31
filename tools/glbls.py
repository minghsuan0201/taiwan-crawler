"""看現成模型裡有什麼：python3 tools/glbls.py 來源.glb（要 numpy、pillow）。每塊印：名稱、範圍（全域座標）、材質、相連的塊數、貼圖顏色各佔幾個三角形"""
import json,struct,sys,numpy as np
b=open(sys.argv[1],'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=b[28+n:]
def acc(i):
  a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];c={'SCALAR':1,'VEC3':3,'VEC2':2}[a['type']];t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']];sz=int(t[2])*c;st=v.get('byteStride') or sz;o=v.get('byteOffset',0)+a.get('byteOffset',0)
  return np.array([np.frombuffer(B,t,c,o+k*st) for k in range(a['count'])]).squeeze()
def comps(nd):
  p=g['meshes'][nd['mesh']]['primitives'][0];P=acc(p['attributes']['POSITION']);I=acc(p['indices']).reshape(-1,3)
  u,inv=np.unique(np.round(P*500),axis=0,return_inverse=True);inv=inv.ravel();par=list(range(len(u)))
  def f(i):
    while par[i]!=i: par[i]=par[par[i]];i=par[i]
    return i
  for t in I: 
    a,b_,c=[f(inv[k]) for k in t];par[b_]=a;par[f(c)]=a
  r=np.array([f(inv[t[0]]) for t in I]);o=[]
  for q in np.unique(r):
    T=I[r==q];V=P[T.ravel()];o.append((len(T),V.min(0).round(2).tolist(),V.max(0).round(2).tolist()))
  return o,P,I
import io,collections;from PIL import Image
def W(i,M,out):
  n=g['nodes'][i];L=np.eye(4)
  if 'matrix' in n:L=np.array(n['matrix']).reshape(4,4).T
  else:
    if 'rotation' in n:
      x,y,z,w=n['rotation'];L[:3,:3]=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]
    if 'scale' in n:L[:3,:3]=L[:3,:3]*np.array(n['scale'])
    if 'translation' in n:L[:3,3]=n['translation']
  M=M@L
  if 'mesh' in n:out.append((n,M))
  for c in n.get('children',[]):W(c,M,out)
out=[];W(g['scenes'][0]['nodes'][0],np.eye(4),out)
for n,M in out:
  p=g['meshes'][n['mesh']]['primitives'][0];P=acc(p['attributes']['POSITION'])@M[:3,:3].T+M[:3,3];I=acc(p['indices']).reshape(-1,3).astype(int)
  m=g['materials'][p['material']];t=m.get('pbrMetallicRoughness',{}).get('baseColorTexture')
  if not t: print(n['name'],P.min(0).round(3),P.max(0).round(3),m['name'],'塊',len(comps(n)[0]));continue
  v=g['bufferViews'][g['images'][g['textures'][t['index']]['source']]['bufferView']];o=v.get('byteOffset',0)
  im=np.array(Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGBA'));uv=acc(p['attributes']['TEXCOORD_%d'%t.get('texCoord',0)])[I].mean(1)%1
  c=im[(uv[:,1]*im.shape[0]).astype(int)%im.shape[0],(uv[:,0]*im.shape[1]).astype(int)%im.shape[1]]
  k=collections.Counter(map(tuple,(c//48*48).tolist()))
  print(n['name'],P.min(0).round(3),P.max(0).round(3),m['name'],'塊',len(comps(n)[0]),k.most_common(7))
