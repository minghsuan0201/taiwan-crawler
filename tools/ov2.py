import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq, time
s3=fs.S3FileSystem(anonymous=True,region='us-west-2'); rel='overturemaps-us-west-2/release/2026-12-16.0/'
W,S,E,N=119.95,21.85,122.1,25.35
f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
d=ds.dataset(rel+'theme=transportation/type=segment/',filesystem=s3,format='parquet'); print(d.schema.names)
t=d.to_table(columns=['id','geometry','class','subclass','names','road_surface','road_flags','width_rules','subtype'],filter=f&(pc.field('subtype')=='road')); pq.write_table(t,'data/seg2.parquet'); print(t.num_rows)
