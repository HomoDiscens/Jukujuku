# 평면 도형 도구 (여러 고리 다각형, 0.5m 칸 래스터)
import math,collections
import numpy as np
def area(P):return 0.5*sum(P[i][0]*P[(i+1)%len(P)][1]-P[(i+1)%len(P)][0]*P[i][1] for i in range(len(P)))
def pip_rings(x,z,rings):
    c=False
    for P in rings:
        n=len(P)
        for i in range(n):
            a=P[i];b=P[i-1]
            if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/((b[1]-a[1]) or 1e-12)+a[0]:c=not c
    return c
class Grid:
    def __init__(s,box,C=0.5):
        s.x0,s.z0,s.x1,s.z1=box;s.C=C;s.NX=int(math.ceil((s.x1-s.x0)/C));s.NZ=int(math.ceil((s.z1-s.z0)/C))
    def raster(s,polys):
        m=np.zeros((s.NZ,s.NX),np.uint8)
        for rings in polys:
            E=[];zmin=1e9;zmax=-1e9
            for P in rings:
                for i in range(len(P)):
                    a=P[i-1];b=P[i];E.append((a[0],a[1],b[0],b[1]));zmin=min(zmin,a[1]);zmax=max(zmax,a[1])
            if not E:continue
            E=np.array(E);j0=max(0,int((zmin-s.z0)/s.C));j1=min(s.NZ-1,int((zmax-s.z0)/s.C)+1)
            for j in range(j0,j1+1):
                z=s.z0+(j+0.5)*s.C;sel=(E[:,1]>z)!=(E[:,3]>z)
                if not sel.any():continue
                e=E[sel];xs=np.sort(e[:,0]+(e[:,2]-e[:,0])*(z-e[:,1])/(e[:,3]-e[:,1]))
                for k in range(0,len(xs)-1,2):
                    i0=max(0,int(math.ceil((xs[k]-s.x0)/s.C-0.5)));i1=min(s.NX-1,int(math.floor((xs[k+1]-s.x0)/s.C-0.5)))
                    if i1>=i0:m[j,i0:i1+1]=1
        return m
    def at(s,m,x,z):
        i=int((x-s.x0)/s.C);j=int((z-s.z0)/s.C)
        return bool(m[j,i]) if 0<=i<s.NX and 0<=j<s.NZ else False
    def dist(s,free):  # 막힌 칸까지 거리(칸, 4방향)
        from scipy import ndimage
        return ndimage.distance_transform_cdt(free,metric='taxicab')
    def rects(s,m):
        m=m.copy();out=[]
        for j in range(s.NZ):
            row=m[j];i=0
            while True:
                nz=np.flatnonzero(row[i:])
                if not len(nz):break
                i+=nz[0];w=1
                while i+w<s.NX and row[i+w]:w+=1
                h=1
                while j+h<s.NZ and m[j+h,i:i+w].all():h+=1
                m[j:j+h,i:i+w]=0
                out.append([round(s.x0+i*s.C,2),round(s.z0+j*s.C,2),round(s.x0+(i+w)*s.C,2),round(s.z0+(j+h)*s.C,2)]);i+=w
                if i>=s.NX:break
        return out
def edges_of(rings,cls_fn,step=0.6):
    res=[]
    for P in rings:
        for i in range(len(P)):
            a=P[i];b=P[(i+1)%len(P)];L=math.hypot(b[0]-a[0],b[1]-a[1])
            if L<0.05:continue
            n=max(1,int(round(L/step)));ux,uz=(b[0]-a[0])/L,(b[1]-a[1])/L;nx,nz=-uz,ux
            mx,mz=(a[0]+b[0])/2,(a[1]+b[1])/2
            if pip_rings(mx+nx*0.2,mz+nz*0.2,rings):nx,nz=-nx,-nz
            cur=None;start=0
            for s_ in range(n+1):
                if s_<n:
                    t=(s_+0.5)/n;x=a[0]+(b[0]-a[0])*t;z=a[1]+(b[1]-a[1])*t;c=cls_fn(x+nx*0.3,z+nz*0.3,x,z)
                else:c='END'
                if c!=cur:
                    if cur and cur!='none':
                        t0=start/n;t1=s_/n;res.append([round(a[0]+(b[0]-a[0])*t0,2),round(a[1]+(b[1]-a[1])*t0,2),round(a[0]+(b[0]-a[0])*t1,2),round(a[1]+(b[1]-a[1])*t1,2),cur])
                    cur=c;start=s_
    return res
def obb(P):
    best=None;n=len(P)
    for i in range(n):
        ax,az=P[(i+1)%n][0]-P[i][0],P[(i+1)%n][1]-P[i][1];l=math.hypot(ax,az)
        if l<1e-6:continue
        ux,uz=ax/l,az/l;vx,vz=-uz,ux;us=[p[0]*ux+p[1]*uz for p in P];vs=[p[0]*vx+p[1]*vz for p in P]
        A=(max(us)-min(us))*(max(vs)-min(vs))
        if best is None or A<best[0]:best=(A,ux,uz,min(us),max(us),min(vs),max(vs))
    A,ux,uz,u0,u1,v0,v1=best
    if u1-u0<v1-v0:ux,uz,u0,u1,v0,v1=-uz,ux,v0,v1,-u1,-u0
    cu,cv=(u0+u1)/2,(v0+v1)/2;vx,vz=-uz,ux
    return [cu*ux+cv*vx,cu*uz+cv*vz],[ux,uz],u1-u0,v1-v0
