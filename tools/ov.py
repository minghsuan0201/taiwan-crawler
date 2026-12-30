import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, sys, time
s3=fs.S3FileSystem(anonymous=True,region='us-west-2')
rel='overturemaps-us-west-2/release/2026-12-16.0/'
W,S,E,N=119.95,21.85,122.1,25.35
def get(theme,typ,cols,out):
    t=time.time()
    d=ds.dataset(rel+f'theme={theme}/type={typ}/',filesystem=s3,format='parquet')
    if out is None: print(d.schema); return
    f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
    tb=d.to_table(columns=cols,filter=f)
    import pyarrow.parquet as pq
    pq.write_table(tb,out); print(out,tb.num_rows,round(time.time()-t),'s',flush=True)
get('base','water',['geometry','subtype','class','names','is_intermittent'],'water.parquet')
get('transportation','segment',['geometry','subtype','class','names','road_surface'],'segment.parquet')
get('base','land',['geometry','subtype','class','names','elevation'],'land.parquet')
