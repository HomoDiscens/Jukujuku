# 신주쿠 Shapefile 읽기 → 로컬 미터 좌표 (x 동쪽, z 남쪽), 원점은 v1과 같음
import sys,glob,math
import os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from shpread import read_shp,read_dbf
LAT0,LON0=35.69118197426726,139.70041809965548
MX=111320*math.cos(math.radians(LAT0));MZ=110950
def tm(lon,lat):return ((lon-LON0)*MX,-(lat-LAT0)*MZ)
def root(base):return glob.glob(base+'/*/ShinjukuTerminal')[0],glob.glob(base+'/*/nw')[0]
def layer(base,fl,kind):
    R,_=root(base);import os
    p=f'{R}/ShinjukuTerminal_{fl}_{kind}'
    if not os.path.exists(p+'.dbf'):return []
    f,rows=read_dbf(p+'.dbf');g=read_shp(p+'.shp');out=[]
    for r,s in zip(rows,g):
        if not s:continue
        if s[0]=='pt':r['P']=tm(*s[1])
        else:r['R']=[[tm(*q) for q in ring] for ring in s[1]];r['T']=s[0]
        out.append(r)
    return out
def network(base):
    _,NW=root(base);f,nd=read_dbf(NW+'/Shinjuku_node.dbf');g=read_shp(NW+'/Shinjuku_node.shp')
    N={}
    for r,s in zip(nd,g):
        x,z=tm(float(r['lon']),float(r['lat']));N[r['node_id']]=dict(x=x,z=z,o=round(float(r['ordinal'])*2)/2,io=r['in_out'])
    f,ln=read_dbf(NW+'/Shinjuku_link.dbf');g=read_shp(NW+'/Shinjuku_link.shp');L=[]
    for r,s in zip(ln,g):
        r['P']=[tm(*q) for q in s[1][0]] if s and s[0]=='line' else None;L.append(r)
    return N,L
