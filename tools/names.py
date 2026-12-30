import pyarrow.parquet as pq, shapely, numpy as np, re, sys
from pyproj import Transformer
T=Transformer.from_crs(4326,3826,always_xy=True)
D=np.load('data/dem20.npy',mmap_mode='r'); X0,Y0=143360,2416640
def z(x,y):
    i=int((x-X0)/20); j=int((y-Y0)/20); return float(D[j,i]) if 0<=i<D.shape[1] and 0<=j<D.shape[0] else -1
def nm(n):
    return (n or {}).get('primary') or '' if isinstance(n,dict) else ''
out={}
def scan(f,cols,pats):
    t=pq.read_table(f,columns=cols+['geometry']).to_pandas(); t['n']=t.names.map(nm); t=t[t.n!='']
    for p in pats:
        s=t[t.n.str.contains(p)]
        if not len(s): print(p,'--'); continue
        for n,g in list(s.groupby('n'))[:7]:
            G=shapely.from_wkb(g.geometry.values); c=shapely.get_coordinates(G); x,y=T.transform(c[:,0],c[:,1])
            zz=[z(a,b) for a,b in zip(x[::max(1,len(x)//40)],y[::max(1,len(x)//40)])]
            print(f"{p}|{n}|{g[cols[1]].iloc[0]}|n{len(g)}|E{x.min():.0f}-{x.max():.0f} N{y.min():.0f}-{y.max():.0f} z{min(zz):.0f}-{max(zz):.0f}")
if sys.argv[1]=='road':
    scan('data/seg2.parquet',['names','class'],['丹大林道','郡大林道','萬榮林道','楠溪林道','大鹿林道','大雪山林道|大雪山230','沙里仙','瑞穗林道','西林林道','知本林道','出雲山','延平林道','錦屏林道','霞喀羅','司馬庫斯','宜專一線|宜蘭林道|蘭崁','嵐山|林田山','藤枝林道','樂山林道','力行產業','中之關','能高越嶺|奧萬大','浸水營','大武林道|壽卡','梯子嶺|苦茶嶺','福山林道','石牛溪','比亞外|卡拉溪','合歡山|松雪樓','南澳','碧候','二子山|瓦拉米','旭海|牡丹'])
elif sys.argv[1]=='water':
    scan('data/water.parquet',['names','class'],['大安溪','荖濃溪','陳有蘭溪','玉峰溪|泰崗溪|白石溪','隘寮','木瓜溪','萬里溪','壽豐溪','太麻里溪','金崙溪','南澳(南|北)溪|和平(北|南)溪','上坪溪','蘭陽溪','大甲溪','濁水溪','丹大溪','新武呂溪','楠梓仙溪|旗山溪','清水溪','港口溪|九棚','油羅溪','塔羅灣溪','和社溪|神木溪','馬太鞍|花蓮溪','拉庫拉庫','知本溪','鹿野溪','濁口溪','郡坑溪|郡大溪','八煙|磺溪','清八仙|北港溪'])
else:
    t=pq.read_table('data/land.parquet').to_pandas(); t['n']=t.names.map(nm); print(t.groupby(['subtype','class']).size().sort_values(ascending=False).head(30))
    scan('data/land.parquet',['names','class'],['沙丘|沙漠','月世界|惡地|308','火炎山','九九峰|九九尖峰','合歡','大霸','玉山$','塔塔加','利吉','外傘頂','下福|白沙','七星山','虎頭山','擎天崗','奇萊','雪山$','神木'])
