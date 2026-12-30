"""共用網格定義：TWD97 / TM2 121 (EPSG:3826)，20 m 網格，每圖磚 1024 格 = 20.48 km"""
CELL=20; TN=1024; TS=CELL*TN
X0=7*TS; Y0=118*TS; NX=11; NY=19      # 西南角與圖磚數
W=NX*TN; H=NY*TN
X1=X0+NX*TS; Y1=Y0+NY*TS
import os
WORK=os.environ.get('TW_WORK','/tmp/crawler-out')
CRS='EPSG:3826'
def tile_bounds(i,j): return X0+i*TS, Y0+j*TS, X0+(i+1)*TS, Y0+(j+1)*TS
