import math, numpy as np
CAND={'1F':['1F'],'2F':['2F'],'3F':['3F'],'4F':['4F'],'M1F':['B1','1F'],'B1F':['B1'],'MB2F':['B2','B1'],'B2F':['B2'],'B3F':['B3','B2'],'B4F':['B3'],'B5F':['B3']}
class Mapper:
    def __init__(s,net):
        s.lat0,s.lon0=net['lat0'],net['lon0'];s.cs=math.cos(math.radians(s.lat0))
        s.NP={k:np.array([[p[0],p[1]] for p in v]) for k,v in net['nodes'].items()}
    def xz(s,lon,lat):return (lon-s.lon0)*111320*s.cs,-(lat-s.lat0)*110950
    def place(s,f,maxd=12):
        x,z=s.xz(f['lon'],f['lat']);best=None
        for k in CAND.get(f['lv'],[]):
            a=s.NP.get(k)
            if a is None or not len(a):continue
            d=np.hypot(a[:,0]-x,a[:,1]-z);i=int(np.argmin(d))
            if d[i]<maxd and (best is None or d[i]<best[2]):best=(k,i,float(d[i]))
        return (x,z,best)
