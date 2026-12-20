# Shapefile → 층별 로드뷰 자료 (v2: 보행 네트워크 지점, 층 이동)
import sys,json,math,collections,os
sys.path.insert(0,'/home/claude/sjtools')
from shpload import layer,network,LAT0,LON0
from geom import area,pip_rings,Grid,edges_of,obb
import numpy as np
BASE=sys.argv[1];OUT=sys.argv[2];os.makedirs(OUT,exist_ok=True)
# el: 지면 기준 층 높이(m, 계단·에스컬 연결의 수평 길이 × 기울기로 추정), hc: 천장 높이(m, 추정)
LEVELS=[dict(key='4F',files=['4','4out'],ords=[4.0],ko='4층',jp='4階',el=21.0,hc=5.0),dict(key='3F',files=['3','3out'],ords=[3.0],ko='3층',jp='3階',el=14.2,hc=4.5),
 dict(key='2F',files=['2','2out'],ords=[2.0],ko='2층',jp='2階',el=7.0,hc=4.5),dict(key='1F',files=['1','0'],ords=[1.0,0.0],ko='1층·지상',jp='1階・地上',el=0.0,hc=4.0),
 dict(key='B1',files=['B1'],ords=[-1.0],ko='지하 1층',jp='地下1階',el=-5.0,hc=3.2),dict(key='B2',files=['B2'],ords=[-2.0],ko='지하 1층 (메트로·서브나드)',jp='地下1階（メトロ・サブナード）',el=-6.0,hc=3.0),dict(key='B3',files=['B3'],ords=[-3.0],ko='지하 (오에도선 신주쿠니시구치역)',jp='地下（大江戸線 新宿西口駅）',el=-14.0,hc=3.0)]
EL={l['key']:l['el'] for l in LEVELS}
O2L={o:l['key'] for l in LEVELS for o in l['ords']}
ONLY=sys.argv[3].split(',') if len(sys.argv)>3 else None
N,LK=network(BASE)
# ---- 1층(지상) 자르기: 역 중심(개찰구 평균 위치)에서 R m 밖의 지상 보도는 뺀다 ----
CX0,CZ0,RCUT=-55.0,79.3,250.0
GROUND={0.0,1.0}
far=lambda x,z:math.hypot(x-CX0,z-CZ0)>RCUT
drop={k for k,n in N.items() if n['o'] in GROUND and far(n['x'],n['z'])}
# 사용자 요청(12/20): 1층 바깥 길은 없애고, 지하·건물에서 밖으로 나오는 지점(출구) 주변 12m만 남긴다
OUTS={k for k,n in N.items() if n['o']==0.0}
adj0=collections.defaultdict(list);anch=set()
for l in LK:
    a,b=l['start_id'],l['end_id']
    if a in OUTS and b in OUTS:
        d=float(l.get('distance') or 0) or math.hypot(N[a]['x']-N[b]['x'],N[a]['z']-N[b]['z']);adj0[a].append((b,d));adj0[b].append((a,d))
    elif a in OUTS and b in N:anch.add(a)
    elif b in OUTS and a in N:anch.add(b)
import heapq
dist={a:0.0 for a in anch};hq=[(0.0,a) for a in anch]
while hq:
    d,a=heapq.heappop(hq)
    if d>dist.get(a,1e9) or d>12:continue
    for b,w in adj0[a]:
        if d+w<dist.get(b,1e9):dist[b]=d+w;heapq.heappush(hq,(d+w,b))
drop|={k for k in OUTS if dist.get(k,1e9)>12}
EXITN={k for k in OUTS if k in dist}
for k in drop:N.pop(k)
LK=[l for l in LK if l['start_id'] in N and l['end_id'] in N]
par={k:k for k,n in N.items() if n['o'] in GROUND}
def fnd(a):
    while par[a]!=a:par[a]=par[par[a]];a=par[a]
    return a
for l in LK:
    a,b=l['start_id'],l['end_id']
    if a in par and b in par:par[fnd(a)]=fnd(b)
keep=set()
for l in LK:   # 다른 층과 이어진 조각만 남김
    a,b=l['start_id'],l['end_id']
    if (a in par)!=(b in par):keep.add(fnd(a if a in par else b))
isl=[k for k in par if fnd(k) not in keep]
for k in isl:N.pop(k)
LK=[l for l in LK if l['start_id'] in N and l['end_id'] in N]
print('1F crop: removed',len(drop),'far +',len(isl),'island nodes',file=sys.stderr)
def ctr(r):
    q=[p for g in r['R'] for p in g] if r.get('R') else ([r['P']] if r.get('P') else [])
    return (sum(p[0] for p in q)/len(q),sum(p[1] for p in q)/len(q)) if q else (CX0,CZ0)
WALK={'B029','B030','B025','B004','B026'};VERT={'B021':'s','B022':'v','B023':'e'}
R2=lambda v:round(v,2)
def flat(ring):return [R2(c) for q in ring for c in q]
def plen(P):return sum(math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]) for i in range(len(P)-1))
def at_len(P,d):
    for i in range(len(P)-1):
        l=math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1])
        if d<=l or i==len(P)-2:t=min(1,d/l) if l>0 else 0;return (P[i][0]+(P[i+1][0]-P[i][0])*t,P[i][1]+(P[i+1][1]-P[i][1])*t)
        d-=l
    return P[-1]
VL=[l for l in LK if l['route_type'] in('4','5','6') and l['P']]
GATEOP=('改札','口')
summary={}
def build(lv):
    ords=set(lv['ords']);o=max(ords)
    sp,fx,op,flo,fa=[],[],[],[],[]
    for fl in lv['files']:
        a_,b_,c_,d_,e_=layer(BASE,fl,'Space'),layer(BASE,fl,'Fixture'),layer(BASE,fl,'Opening'),layer(BASE,fl,'Floor'),layer(BASE,fl,'Facility')
        for r in a_+b_+c_+d_+e_:r['_f']=fl
        sp+=a_;fx+=b_;op+=c_;flo+=d_;fa+=e_
    ok=lambda r:r.get('R') and any(len(g)>=3 for g in r['R'])
    sp=[r for r in sp if ok(r)];fx=[r for r in fx if ok(r)];flo=[r for r in flo if ok(r)];op=[r for r in op if r.get('R')]
    if lv['key']=='1F':   # 지상층은 잘린 범위(+15m) 안의 도형만
        cut=lambda L_:[r for r in L_ if not (math.hypot(ctr(r)[0]-CX0,ctr(r)[1]-CZ0)>RCUT+15)]
        sp,fx,flo,op,fa=cut(sp),cut(fx),cut(flo),cut(op),cut(fa)
        kp=[(N[k]['x'],N[k]['z']) for k in N if N[k]['o']==0.0]
        nearo=lambda r:min((math.hypot(ctr(r)[0]-x,ctr(r)[1]-z) for x,z in kp),default=999)<20
        sp=[r for r in sp if r.get('_f')!='0' or nearo(r)];fx=[r for r in fx if r.get('_f')!='0' or nearo(r)];flo=[r for r in flo if r['category']!='2'];fa=[r for r in fa if r.get('_f')!='0' or nearo(r)]
    infl=[f for f in flo if f['category']!='2'];outfl=[f for f in flo if f['category']=='2'];hasout=bool(outfl) or lv['key']=='1F'
    xs=[q[0] for r in sp+flo for g in r['R'] for q in g];zs=[q[1] for r in sp+flo for g in r['R'] for q in g]
    xs+=[n['x'] for n in N.values() if n['o'] in ords];zs+=[n['z'] for n in N.values() if n['o'] in ords]
    box=(math.floor(min(xs))-4,math.floor(min(zs))-4,math.ceil(max(xs))+4,math.ceil(max(zs))+4)
    if lv['key']=='1F':box=(max(box[0],math.floor(CX0-RCUT-20)),max(box[1],math.floor(CZ0-RCUT-20)),min(box[2],math.ceil(CX0+RCUT+20)),min(box[3],math.ceil(CZ0+RCUT+20)))
    G=Grid(box)
    lvn=[(n['x'],n['z']) for n in N.values() if n['o'] in ords]
    def hasnode(r):  # 기타(B019) 공간 안에 보행 네트워크 지점이 있으면 통로로 본다
        xs_=[q[0] for g in r['R'] for q in g];zs_=[q[1] for g in r['R'] for q in g]
        return any(min(xs_)<=x<=max(xs_) and min(zs_)<=z<=max(zs_) and pip_rings(x,z,r['R']) for x,z in lvn)
    for r in sp:
        if r['category'] in('B019','') and hasnode(r):r['category']='B019W'
    walk=[r for r in sp if r['category'] in WALK or r['category']=='B019W'];vert=[r for r in sp if r['category'] in VERT];rooms=[r for r in sp if r not in walk and r['category'] not in VERT]
    MW=G.raster([r['R'] for r in walk]);MR=G.raster([r['R'] for r in rooms]);MV=G.raster([r['R'] for r in vert]);MF=G.raster([r['R'] for r in fx])
    MIN=G.raster([r['R'] for r in infl]);MOUT=G.raster([r['R'] for r in outfl]);MOUT=MOUT&(1-MIN)
    MG=((MIN==1)&(MW==0)&(MR==0)&(MV==0)&(MF==0)).astype(np.uint8)
    nowalk=not walk
    if nowalk:  # 통로 공간이 없는 층: 층 바닥에서 방·계단·기둥을 뺀 곳이 통로
        walk=list(infl);MW=MG.copy();MG=np.zeros_like(MW)
    if hasout:MW=MW|(MOUT&(1-MR)&(1-MV)&(1-MF))  # 바깥 바닥(보도·데크)도 걷는 곳
    at=G.at
    OPN=[]
    for r in op:
        for P in r['R']:
            a,b=P[0],P[-1]
            if math.hypot(b[0]-a[0],b[1]-a[1])>0.4:OPN.append([R2(a[0]),R2(a[1]),R2(b[0]),R2(b[1]),r['name'] if r['name']!='不明' else ''])
    def nearOpen(x,z,rr=0.8):
        for q in OPN:
            ax,az,bx,bz=q[:4];dx,dz=bx-ax,bz-az;L2=dx*dx+dz*dz or 1;u=max(0,min(1,((x-ax)*dx+(z-az)*dz)/L2))
            if math.hypot(x-ax-u*dx,z-az-u*dz)<rr:return q
        return None
    def walk_cls(x,z,ex,ez):
        if at(MW,x,z) or at(MV,x,z) or at(MR,x,z) or at(MF,x,z):return 'none'
        if hasout and not at(MIN,x,z):return 'none'  # 건물 바깥쪽 경계는 건물 벽(facade)이 맡음
        o_=nearOpen(ex,ez)
        if at(MG,x,z):return 'gate' if o_ else 'fence'
        return 'door' if o_ else 'wall'
    WALLS=[]
    for r in walk:WALLS+=edges_of(r['R'],walk_cls)
    def gate_cls(x,z,ex,ez):
        if at(MW,x,z) or at(MV,x,z) or at(MR,x,z) or at(MF,x,z) or at(MG,x,z):return 'none'
        return 'wall'
    # 개찰 안쪽 바닥 테두리: 바닥 다각형 가장자리 중 바깥이 빈 곳
    if not nowalk and not hasout:
        for r in infl:WALLS+=edges_of(r['R'],gate_cls,0.8)
    def fac_cls(x,z,ex,ez):  # 실내 바닥 가장자리 중 바깥이 실내가 아닌 곳 = 건물 겉벽
        if at(MIN,x,z) or at(MR,x,z):return 'none'
        return 'fdoor' if nearOpen(ex,ez,1.0) else 'facade'
    if hasout:
        for r in infl:WALLS+=edges_of(r['R'],fac_cls,0.8)
    def room_cls(x,z,ex,ez):return 'front' if ((at(MW,x,z) or at(MV,x,z)) and not at(MR,x,z)) else 'side'
    ROOMS=[];OPENS2=[]
    def earclip(P):
        n=len(P)
        if n<3:return []
        idx=list(range(n));A=area(P);sg=1 if A>0 else -1;tris=[];guard=0
        cr=lambda o,a,b:(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
        while len(idx)>3 and guard<20000:
            guard+=1;ok_=False
            for k_ in range(len(idx)):
                i0,i1,i2=idx[k_-1],idx[k_],idx[(k_+1)%len(idx)];a,b,c=P[i0],P[i1],P[i2]
                if cr(a,b,c)*sg<=1e-12:continue
                if any(cr(a,b,P[j])*sg>=0 and cr(b,c,P[j])*sg>=0 and cr(c,a,P[j])*sg>=0 for j in idx if j not in(i0,i1,i2)):continue
                tris+=[i0,i1,i2];idx.pop(k_);ok_=True;break
            if not ok_:break
        if len(idx)==3:tris+=idx
        return tris
    drw=[]
    for fl in lv['files']:drw+=layer(BASE,fl,'Drawing')
    for r in rooms:
        outer=max(r['R'],key=lambda g:abs(area(g)))
        if r['category']=='B019' and abs(area(outer))>3000:
            Q=[outer[i] for i in range(len(outer)) if i==0 or math.hypot(outer[i][0]-outer[i-1][0],outer[i][1]-outer[i-1][1])>0.05]
            if len(Q)>3 and math.hypot(Q[0][0]-Q[-1][0],Q[0][1]-Q[-1][1])<0.05:Q.pop()
            marks=[]
            for d_ in drw:
                for P in d_.get('R',[]):
                    if len(P)>=2 and all(pip_rings(q[0],q[1],[outer]) for q in P[::max(1,len(P)//4)]):marks.append(flat(P))
            OPENS2.append({'style':'road' if hasout else 'void','p':flat(Q),'t':earclip(Q),'e':edges_of(r['R'],room_cls,0.8),'m':marks[:400]});continue
        ROOMS.append({'c':r['category'],'n':r['name'] if r['name']!='不明' else '','p':flat(outer),'e':edges_of(r['R'],room_cls,0.8)})
    COLS=[{'p':flat(g)} for r in fx for g in r['R'] if abs(area(g))>0.01]
    FAC=[{'c':r['category'],'n':r['name'],'x':R2(r['P'][0]),'z':R2(r['P'][1])} for r in fa if r['name'] and r['name']!='不明' and r['category'] in('F106','F108','F016')]
    EXITS=[f for f in FAC if f['c']=='F108']
    # 계단·에스컬·EV: 네트워크 연결로 오르내림 방향
    VER=[];st=collections.Counter()
    for r in vert:
        outer=max(r['R'],key=lambda g:abs(area(g)));c,u,L,W=obb(outer);k=VERT[r['category']]
        best=None
        for l in VL:
            a,b=N.get(l['start_id']),N.get(l['end_id'])
            if not a or not b:continue
            if a['o'] not in ords and b['o'] not in ords:continue
            pts=l['P']+[((l['P'][i][0]+l['P'][i+1][0])/2,(l['P'][i][1]+l['P'][i+1][1])/2) for i in range(len(l['P'])-1)]
            if not any(pip_rings(p[0],p[1],r['R']) for p in pts):continue
            on,ot=(a,b) if a['o'] in ords else (b,a);sc=2 if ot['o'] not in ords else 1
            if best is None or sc>best[0]:best=(sc,on,ot,l)
        d=1;m=0;tgt=''
        if best:
            sc,on,ot,l=best;m=1;d=0 if ot['o'] in ords else (1 if ot['o']>on['o'] else -1)
            vx,vz=ot['x']-on['x'],ot['z']-on['z']
            if vx*u[0]+vz*u[1]<0:u=[-u[0],-u[1]]
            to=math.floor(ot['o']) if d<0 else math.ceil(ot['o']);tgt=O2L.get(float(to),'')
        else:
            e1=(c[0]+u[0]*(L/2+0.8),c[1]+u[1]*(L/2+0.8));e0=(c[0]-u[0]*(L/2+0.8),c[1]-u[1]*(L/2+0.8))
            if at(MW,*e1) and not at(MW,*e0):u=[-u[0],-u[1]]
        ex=''
        if k in('s','e') and d!=0:
            en=(c[0]-u[0]*L/2,c[1]-u[1]*L/2);cand=[(math.hypot(f['x']-en[0],f['z']-en[1]),f['n']) for f in EXITS]
            cand+= [(math.hypot(f['x']-c[0],f['z']-c[1]),f['n']) for f in EXITS];cand.sort()
            if cand and cand[0][0]<9:ex=cand[0][1]
        outd=1 if hasout and not at(MIN,c[0],c[1]) else 0
        mv=0  # 에스컬레이터: 이 층에서 탈 수 있으면 1, 내리는 쪽이면 -1
        if best and k=='e' and best[3]['direction']=='2':mv=1 if N.get(best[3]['start_id']) is best[1] else -1
        VER.append([k,R2(c[0]),R2(c[1]),round(u[0],4),round(u[1],4),R2(L),R2(W),d,0,m,ex,tgt,outd,mv]);st[(k,d,m)]+=1
    # 천장(올라가는 계단 위는 구멍), 바닥(내려가는 계단은 구멍)
    HOLE=np.zeros_like(MW);PIT=np.zeros_like(MW)
    jj,ii=np.mgrid[0:G.NZ,0:G.NX];CX=G.x0+(ii+0.5)*G.C;CZ=G.z0+(jj+0.5)*G.C
    for v in VER:
        k,cx,cz,ux,uz,L,W,d=v[:8]
        if k=='v' or d==0:continue
        s=(CX-cx)*ux+(CZ-cz)*uz;l=(CX-cx)*(-uz)+(CZ-cz)*ux
        rv=L*0.533 if k=='s' else max(0,(L-2.4)*0.577)
        if d>0 and rv>=lv['hc']-0.5 and not v[12]:HOLE[(np.abs(l)<=W/2+0.3)&(s>=-L/2+L*0.25)&(s<=L/2+0.3)]=1
        if d<0:PIT[(np.abs(l)<=W/2+0.45)&(s>=-L/2-0.45)&(s<=L/2+0.45)]=1  # 구멍은 넉넉히, 가장자리는 화면 쪽 테두리 판으로 덮음
    # 보행 네트워크 선 둘레 1.5m는 바닥·천장이 비지 않게 (자료 빈틈 메우기)
    NETM=np.zeros_like(MW);R3=3
    for l in LK:
        a,b=N.get(l['start_id']),N.get(l['end_id'])
        if not a or not b or not l['P'] or a['o'] not in ords or b['o'] not in ords:continue
        P=l['P']
        for q in range(len(P)-1):
            L_=math.hypot(P[q+1][0]-P[q][0],P[q+1][1]-P[q][1]);n=max(1,int(L_/0.5))
            for t in range(n+1):
                x=P[q][0]+(P[q+1][0]-P[q][0])*t/n;z=P[q][1]+(P[q+1][1]-P[q][1])*t/n;i=int((x-G.x0)/G.C);j=int((z-G.z0)/G.C)
                if 0<=i<G.NX and 0<=j<G.NZ:NETM[max(0,j-R3):j+R3+1,max(0,i-R3):i+R3+1]=1
    NETM=NETM&(1-MR)&(1-MF)
    PATHS=[]
    if hasout:  # 바깥 보행로는 칸 대신 매끈한 띠로(화면에서 그림), 실내 빈틈만 칸으로 채움
        NETM=NETM&MIN
        for l in LK:
            a,b=N.get(l['start_id']),N.get(l['end_id'])
            if not a or not b or not l['P'] or a['o'] not in ords or b['o'] not in ords:continue
            P=l['P'];mx_,mz_=at_len(P,plen(P)/2)
            if at(MIN,mx_,mz_):continue
            PATHS.append([R2(c) for q in P for c in q])
    def dil(m,keep_out):
        o_=m.copy();o_[1:,:]|=m[:-1,:];o_[:-1,:]|=m[1:,:];o_[:,1:]|=m[:,:-1];o_[:,:-1]|=m[:,1:];return o_&(1-keep_out)
    FLR=dil(((MW|MG|MV|NETM)&(1-PIT)).astype(np.uint8),PIT);GFL=dil(MG,np.maximum(PIT,MW))
    FLR=FLR&(1-GFL)
    CEI=dil(((MW|MG|MV|NETM)&(1-HOLE)).astype(np.uint8),HOLE)
    FO=np.zeros_like(FLR)
    if hasout:CEI=CEI&MIN;FO=FLR&(1-MIN);FLR=FLR&MIN  # 바깥은 천장 없음, 바닥은 보도 재질
    # 지점: 이 층 네트워크 노드 + 5m 나눔
    pts=[];pid={};edges=[]
    def addp(x,z,key=None):
        if key and key in pid:return pid[key]
        pts.append([x,z]);i=len(pts)-1
        if key:pid[key]=i
        return i
    for l in LK:
        a,b=N.get(l['start_id']),N.get(l['end_id'])
        if not a or not b or not l['P'] or a['o'] not in ords or b['o'] not in ords:continue
        ia=addp(a['x'],a['z'],l['start_id']);ib=addp(b['x'],b['z'],l['end_id']);P=l['P'];Ln=plen(P);n=max(1,math.ceil(Ln/5.2));prev=ia
        for q in range(1,n):x,z=at_len(P,Ln*q/n);cur=addp(x,z);edges.append((prev,cur));prev=cur
        edges.append((prev,ib))
    # 1.3m 안쪽 지점 합치기
    par=list(range(len(pts)))
    def fnd(i):
        while par[i]!=i:par[i]=par[par[i]];i=par[i]
        return i
    cell=collections.defaultdict(list)
    for i,(x,z) in enumerate(pts):
        cx,cz=int(math.floor(x/1.3)),int(math.floor(z/1.3))
        for dx in(-1,0,1):
            for dz in(-1,0,1):
                for j in cell[(cx+dx,cz+dz)]:
                    if math.hypot(pts[j][0]-x,pts[j][1]-z)<1.3:par[fnd(i)]=fnd(j)
        cell[(cx,cz)].append(i)
    rep={};NODES=[]
    for i in range(len(pts)):
        r=fnd(i)
        if r not in rep:rep[r]=len(NODES);NODES.append([R2(pts[r][0]),R2(pts[r][1])])
    idx=lambda i:rep[fnd(i)]
    LINKS=sorted({tuple(sorted((idx(a),idx(b)))) for a,b in edges if idx(a)!=idx(b)})
    nid={k_:idx(v) for k_,v in pid.items()}
    zone=[]
    BLD=[f for f in FAC if f['c']=='F016']
    GTN=[((q[0]+q[2])/2,(q[1]+q[3])/2,q[4]) for q in OPN if q[4]]
    for x,z in NODES:
        c=sorted((math.hypot(f['x']-x,f['z']-z),f['n']) for f in BLD)
        if c and c[0][0]<70:zone.append(c[0][1]);continue
        g=sorted((math.hypot(gx-x,gz-z),n_) for gx,gz,n_ in GTN);zone.append('near:'+g[0][1] if g and g[0][0]<45 else '')
    outn=[1 if hasout and not at(MIN,x,z) else 0 for x,z in NODES]
    # 길찾기 목적지(출구·개찰구·화장실·엘리베이터·안내소·매표소) → 가장 가까운 지점
    def nn(x,z,lim=30):
        b=min(range(len(NODES)),key=lambda i:(NODES[i][0]-x)**2+(NODES[i][1]-z)**2) if NODES else None
        return b if b is not None and math.hypot(NODES[b][0]-x,NODES[b][1]-z)<lim else None
    POI=[];seen=set()
    def addpoi(t,name,x,z,lim=30,sep=12):
        i=nn(x,z,lim)
        if i is None:return
        if any(p[0]==t and p[1]==name and math.hypot(NODES[p[3]][0]-NODES[i][0],NODES[p[3]][1]-NODES[i][1])<sep for p in POI):return
        POI.append([t,name,lv['key'],i])
    for v in VER:
        k,cx,cz,ux,uz,L_=v[:6]
        if v[10] and ((v[7]>0 and not v[12]) or (v[7]<0 and v[12])):addpoi('exit',v[10],cx-ux*L_/2,cz-uz*L_/2,15,40)
        if k=='v':addpoi('ev','',cx,cz,15,8)
    for q in OPN:
        if q[4]:addpoi('gate',q[4],(q[0]+q[2])/2,(q[1]+q[3])/2,15,60)
    TN={'B007':'wcm','B008':'wcf','B010':'wc','B011':'wcx','B016':'nurse','B006':'info','B005':'ticket'}
    for r in ROOMS:
        if r['c'] in TN:p=r['p'];n_=len(p)//2;addpoi(TN[r['c']],r['n'] or '',sum(p[0::2])/n_,sum(p[1::2])/n_,25,15)
    lv['poi']=POI
    lv.update(box=box,nodes=NODES,nid=nid,zone=zone,outn=outn,links=LINKS,hasout=hasout)
    # ---- 검수 반영(2026-12-19) ----
    SEG=[(NODES[a][0],NODES[a][1],NODES[b][0],NODES[b][1]) for a,b in LINKS]
    def cross_t(w,sg):  # 벽 선분 w와 보행 선분 sg가 만나면 벽 위의 위치 t(0~1)
        x1,z1,x2,z2=w[:4];x3,z3,x4,z4=sg;d=(x2-x1)*(z4-z3)-(z2-z1)*(x4-x3)
        if abs(d)<1e-9:return None
        t=((x3-x1)*(z4-z3)-(z3-z1)*(x4-x3))/d;u=((x3-x1)*(z2-z1)-(z3-z1)*(x2-x1))/d
        return t if 0<t<1 and 0<u<1 else None
    W2=[]
    for w in WALLS:
        L_=math.hypot(w[2]-w[0],w[3]-w[1])
        if L_<0.05:continue
        if w[4] in ('gate','door','fdoor'):W2.append(w);continue
        cuts=sorted(t for sg in SEG for t in [cross_t(w,sg)] if t is not None)
        if not cuts:W2.append(w);continue
        hw=0.9/L_;t0=0.0
        for t in cuts+[None]:
            t1=1.0 if t is None else max(t0,t-hw)
            if (t1-t0)*L_>0.3:W2.append([R2(w[0]+(w[2]-w[0])*t0),R2(w[1]+(w[3]-w[1])*t0),R2(w[0]+(w[2]-w[0])*t1),R2(w[1]+(w[3]-w[1])*t1),w[4]])
            if t is not None:t0=min(1.0,t+hw)
    for q in OPN:  # 이름 붙은 개찰 개구부에 개찰 벽이 모자라면 개구부 전체에 개찰 줄
        if not q[4] or q[4]=='バスタ新宿':continue   # 버스터미널 출입구는 개찰이 아님(검수 B10)
        ql=math.hypot(q[2]-q[0],q[3]-q[1])
        if ql<1.5:continue
        def dseg(px,pz):
            vx,vz=q[2]-q[0],q[3]-q[1];t=max(0,min(1,((px-q[0])*vx+(pz-q[1])*vz)/(ql*ql)));return math.hypot(q[0]+vx*t-px,q[1]+vz*t-pz)
        have=sum(math.hypot(w[2]-w[0],w[3]-w[1]) for w in W2 if w[4]=='gate' and dseg((w[0]+w[2])/2,(w[1]+w[3])/2)<1.0)
        if have<0.5*ql:
            W2=[w for w in W2 if not (w[4]!='gate' and dseg((w[0]+w[2])/2,(w[1]+w[3])/2)<0.6)]
            W2.append([q[0],q[1],q[2],q[3],'gate'])
    seen=set();WALLS=[]
    for w in W2:
        k_=tuple(sorted([(round(w[0],1),round(w[1],1)),(round(w[2],1),round(w[3],1))]))+(w[4],)
        if k_ in seen:continue
        seen.add(k_);WALLS.append(w)
    ND=np.zeros_like(MW)  # 지점 둘레 반지름 1.2m는 꼭 바닥
    for x,z in NODES:
        i=int((x-G.x0)/G.C);j=int((z-G.z0)/G.C)
        for dj in range(-2,3):
            for di in range(-2,3):
                if di*di+dj*dj<=5 and 0<=i+di<G.NX and 0<=j+dj<G.NZ:ND[j+dj,i+di]=1
    ND=ND&(1-PIT)&(1-MR)&(1-FLR)&(1-FO)&(1-GFL)
    if hasout:FO=FO|(ND&(1-MIN));FLR=FLR|(ND&MIN)
    else:FLR=FLR|ND
    GD=None
    if lv['key']=='1F':   # 출구 둘레 반지름 5m만 포장(그 밖 지상은 없앰)
        D5=np.zeros_like(MW)
        for (x,z),o_ in zip(NODES,outn):
            if not o_:continue
            i0=int((x-G.x0)/G.C);j0=int((z-G.z0)/G.C);r_=int(5/G.C)
            for dj in range(-r_,r_+1):
                for di in range(-r_,r_+1):
                    if di*di+dj*dj<=r_*r_ and 0<=i0+di<G.NX and 0<=j0+dj<G.NZ:D5[j0+dj,i0+di]=1
        FO=(FO|(D5&(1-PIT)&(1-MIN)&(1-FLR)&(1-GFL))).astype(np.uint8)
    ingate=[1 if at(GFL,x,z) else 0 for x,z in NODES]
    lv['ingate']=ingate
    L=[{'k':'meta','key':lv['key'],'ko':lv['ko'],'jp':lv['jp'],'box':list(box),'lat0':LAT0,'lon0':LON0,'out':hasout,'el':lv['el'],'hc':lv['hc'],'els':EL}]
    L+=[{'k':'fl','r':r} for r in G.rects(FLR)]+[{'k':'fo','r':r} for r in G.rects(FO)]+[{'k':'gf','r':r} for r in G.rects(GFL)]+[{'k':'ce','r':r} for r in G.rects(CEI)]
    L+=[dict(k='open2',**r) for r in OPENS2]+[dict(k='room',**r) for r in ROOMS]+[dict(k='col',**c) for c in COLS]+[{'k':'wall','w':w} for w in WALLS]+[{'k':'open','o':q} for q in OPN]
    if GD is not None:L+=[{'k':'gd','r':r} for r in G.rects(GD)]
    L+=[{'k':'vert','v':v} for v in VER]+[dict(k='fac',**f) for f in FAC]+[{'k':'path','p':p} for p in PATHS]
    J=lambda r:json.dumps(r,separators=(',',':'),ensure_ascii=False)
    open(f"{OUT}/lv_{lv['key']}.json",'w').write('[\n'+',\n'.join(J(r) for r in L)+'\n]\n')
    summary[lv['key']]=dict(box=box,walk=len(walk),rooms=len(ROOMS),cols=len(COLS),walls=len(WALLS),opens=len(OPN),vert={str(k_):v_ for k_,v_ in st.items()},nodes=len(NODES),links=len(LINKS),recs=len(L),fac=len(FAC))
for lv in LEVELS:build(lv)
LV={l['key']:l for l in LEVELS}
def lk(o):return O2L.get(o)
X=[];P2=lambda P:[[R2(x),R2(z)] for x,z in P]
for l in LK:
    a,b=N.get(l['start_id']),N.get(l['end_id'])
    if not a or not b or not l['P']:continue
    la,lb=lk(a['o']),lk(b['o'])
    if not la or not lb or la==lb:continue
    if l['start_id'] not in LV[la]['nid'] or l['end_id'] not in LV[lb]['nid']:continue
    X.append({'a':[la,LV[la]['nid'][l['start_id']]],'b':[lb,LV[lb]['nid'][l['end_id']]],'t':int(l['route_type']),'one':l['direction']=='2','p':P2(l['P'])})
land=collections.defaultdict(list)
for l in LK:
    if not l['P']:continue
    for h,e,fw in((l['start_id'],l['end_id'],False),(l['end_id'],l['start_id'],True)):
        n=N.get(h)
        if n and n['o']%1==0.5 and N.get(e) and lk(N[e]['o']):land[h].append((l,e))
nl=0
for h,lst in land.items():
    for i in range(len(lst)):
        for j in range(len(lst)):
            if i==j:continue
            (l1,e1),(l2,e2)=lst[i],lst[j];la,lb=lk(N[e1]['o']),lk(N[e2]['o'])
            if la==lb or e1 not in LV[la]['nid'] or e2 not in LV[lb]['nid']:continue
            ok1=l1['direction']!='2' or l1['start_id']==e1;ok2=l2['direction']!='2' or l2['start_id']==h
            if not(ok1 and ok2):continue
            p1=l1['P'] if l1['start_id']==e1 else l1['P'][::-1];p2=l2['P'] if l2['start_id']==h else l2['P'][::-1]
            ts={l1['route_type'],l2['route_type']};t=4 if '4' in ts else 5 if '5' in ts else 6 if '6' in ts else 1
            back=(l1['direction']!='2' or l1['start_id']==h) and (l2['direction']!='2' or l2['start_id']==e2)
            if back and i>j:continue  # 양방향이면 한 번만
            X.append({'a':[la,LV[la]['nid'][e1]],'b':[lb,LV[lb]['nid'][e2]],'t':t,'one':not back,'p':P2(p1+p2[1:])});nl+=1
J=lambda r:json.dumps(r,separators=(',',':'),ensure_ascii=False)
net={'levels':[{'key':v['key'],'ko':v['ko'],'jp':v['jp'],'o':max(v['ords']),'out':v['hasout'],'el':v['el'],'hc':v['hc']} for v in LEVELS],'lat0':LAT0,'lon0':LON0,
 'nodes':{v['key']:[[n[0],n[1],z,ou,ig] for n,z,ou,ig in zip(v['nodes'],v['zone'],v['outn'],v['ingate'])] for v in LEVELS},'links':{v['key']:[list(e) for e in v['links']] for v in LEVELS},'cross':X,'poi':[p for v in LEVELS for p in v['poi']]}
open(f'{OUT}/net.json','w').write(J(net))
print(json.dumps(summary,ensure_ascii=False));print('cross',len(X),'via landings',nl,collections.Counter(x['t'] for x in X),collections.Counter(tuple(sorted((x['a'][0],x['b'][0]))) for x in X))
