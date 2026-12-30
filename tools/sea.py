"""海底：離岸逐漸變深，海岸線才自然 → dem20s.npy"""
import numpy as np; from grid import *; from scipy.ndimage import label,distance_transform_edt
D=np.load(WORK+'/data/dem20.npy'); s=D[::2,::2]<=0.05; l,n=label(s); k=np.bincount(l.ravel()); big=np.isin(l,np.flatnonzero(k>40000)[1:] if k[0]>40000 else np.flatnonzero(k>40000)); big&=s
d=distance_transform_edt(big)*40.; dd=np.repeat(np.repeat(d,2,0),2,1).astype(np.float32); np.save(WORK+'/data/dem20s.npy',np.where((dd>0)&(D<=.05),-np.minimum(.4+dd*.03,14+dd*.004).clip(0,60),D).astype(np.float32))
