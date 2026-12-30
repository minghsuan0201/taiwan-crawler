import requests,re,json,concurrent.futures as cf,time
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
S=requests.Session(); a=requests.adapters.HTTPAdapter(pool_maxsize=64,max_retries=3); S.mount('https://',a)
tiles=['51/R/UH','51/R/TH','51/Q/TG','51/Q/UG','51/Q/TF','51/Q/UF','51/Q/TE','51/Q/UE']
def ls(p):
    r=S.get(B,params={'list-type':2,'delimiter':'/','prefix':p},timeout=30).text
    return [x for x in re.findall(r'<Prefix>([^<]+)</Prefix>',r) if x!=p]
jobs=[f'sentinel-s2-l2a-cogs/{t}/{y}/{m}/' for t in tiles for y in range(2019,2026) for m in range(1,13)]
t0=time.time()
with cf.ThreadPoolExecutor(48) as ex:
    sc=[s for r in ex.map(ls,jobs) for s in r]
    print(len(sc),'scenes',time.time()-t0,flush=True)
    def meta(p):
        i=p.rstrip('/').split('/')[-1]
        try:
            j=S.get(B+p+i+'.json',timeout=30).json(); q=j['properties']
            return dict(p=p,cc=q.get('eo:cloud_cover'),nd=q.get('s2:nodata_pixel_percentage',q.get('sentinel:data_coverage')),sun=q.get('view:sun_elevation'),d=q['datetime'][:10])
        except Exception as e: return None
    ms=[m for m in ex.map(meta,sc) if m and m['cc'] is not None]
json.dump(ms,open('data/s2.json','w')); print(len(ms),time.time()-t0)
for t in tiles:
    k=[m for m in ms if '/'+t+'/' in m['p']]; k.sort(key=lambda m:m['cc']); print(t,len(k),[(round(m['cc'],1),m['nd'],m['d'],m['sun'] and round(m['sun'])) for m in k[:6]])
