"""場地候選：自動在指定範圍內找最適合越野的起點（河床礫石＋坡度＋鄰近林道/河）"""
import numpy as np,pickle,json
from grid import *
S=[ # id, 名稱, 縣市, 類型, 中心E, N, 說明
('daan','大安溪峽谷','苗栗卓蘭','河床攀岩',228800,2687800),
('laonong','荖濃溪','高雄桃源','河床攀岩',217500,2558800),
('chenyoulan','陳有蘭溪','南投信義','河床攀岩',238000,2612500),
('taigang','泰崗溪','新竹尖石','溪谷巨石',284800,2718500),
('ailiao','隘寮北溪','屏東霧台','河床攀岩',222500,2514500),
('erzishan','壽豐溪・二子山溫泉','花蓮萬榮','溪谷巨石',287000,2638500),
('nanao','南澳北溪','宜蘭南澳','溪谷巨石',324500,2708500),
('lanyang','蘭陽溪','宜蘭大同','河床攀岩',303500,2720500),
('taimali','太麻里溪','臺東太麻里','河床攀岩',243000,2500500),
('mataian','馬太鞍溪','花蓮光復','河床攀岩',290000,2619500),
('danda','丹大林道','南投信義','高山林道',258000,2630000),
('junda','郡大林道','南投信義','高山林道',242000,2612000),
('luoshan','樂山林道','新竹五峰','高山林道',259500,2710300),
('xilin','西林林道','花蓮萬榮','高山林道',289000,2635000),
('yanping','延平林道','臺東延平','高山林道',252500,2535500),
('jiupeng','九棚沙漠','屏東滿州','沙丘',236600,2445200),
('caota','草漯沙丘','桃園觀音','沙丘',263300,2773900),
('moon308','草山月世界','臺南左鎮','惡地',192800,2541700),
('moonworld','田寮月世界','高雄田寮','惡地',189200,2532200),
('liji','利吉惡地','臺東卑南','惡地',264500,2523800),
('huoyan','火炎山','苗栗三義','礫岩惡地',223600,2697300),
('jiujiu','九九峰','南投草屯','礫岩惡地',227600,2656300),
('hehuan','合歡山','南投仁愛','高山雪地',277600,2670900),
('wuling','能高越・屯原','南投仁愛','高山林道',272600,2659800),
]
if __name__=='__main__':
    D=np.load(WORK+'/data/dem20.npy',mmap_mode='r'); C=np.load(WORK+'/data/cover10.npy',mmap_mode='r')
    V=pickle.load(open(WORK+'/data/vec.pkl','rb')); from scipy.spatial import cKDTree
    R=[(o[1][:,:2],o[1][:,2],o[2]) for o in V['rivers']]; T=[(o[1][:,:2],o[1][:,2],None) for o in V['roads'] if o[0]==0]
    def tree(L):
        P=np.concatenate([l[0] for l in L]); g=np.concatenate([np.abs(np.gradient(l[1]))/np.maximum(np.hypot(*np.gradient(l[0],axis=0).T),1e-3) for l in L]); w=np.concatenate([l[2][:,0] if l[2] is not None else np.zeros(len(l[0])) for l in L]); return cKDTree(P),P,g,w
    KR,PR,GR,WR=tree(R); KT,PT,GT,_=tree(T); out=[]
    for id,n,c,t,x,y in S:
        k=KR if ('河' in t or '溪' in t) else KT; P,Gd=(PR,GR) if k is KR else (PT,GT); r=3500; q=np.array(k.query_ball_point([x,y],r)); info=[]
        for m in q:
            px,py=P[m]; i=int((px-X0)/10); j=int((py-Y0)/10); c0=C[j-20:j+21,i-20:i+21]; bare=((c0==60)|(c0==80)).mean(); info.append((bare,m))
        info.sort(reverse=True); print(n,len(q),end=' | ')
        for b,m in info[:1]+info[len(info)//20:len(info)//20+1]:
            e,f=P[m]; z=D[int((f-Y0)/20),int((e-X0)/20)]; print(f'E{e:.0f} N{f:.0f} z{z:.0f} bare{b:.2f} grad{Gd[m]:.3f} w{WR[m] if k is KR else 0:.0f}',end=' | ')
        i=int((x-X0)/20); j=int((y-Y0)/20); a=D[j-50:j+51,i-50:i+51]; print('起伏',int(a.max()-a.min()),'tile',(int((x-X0)//TS),int((y-Y0)//TS)))
