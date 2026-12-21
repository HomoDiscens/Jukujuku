# 층별 보행망·승강장·새 모양 그림: python3 plotnet.py <out> <층> <png> [x0 z0 x1 z1] [배율]
import json,sys
from PIL import Image,ImageDraw
D,k,fn=sys.argv[1:4];box=[float(v) for v in sys.argv[4:8]] if len(sys.argv)>7 else None;S=float(sys.argv[8]) if len(sys.argv)>8 else 2
n=json.load(open(D+'/net.json'));L=json.load(open(D+'/lv_%s.json'%k))
N=n['nodes'][k]
if not box:
    xs=[p[0] for p in N];zs=[p[1] for p in N];box=[min(xs)-20,min(zs)-20,max(xs)+20,max(zs)+20]
x0,z0,x1,z1=box;im=Image.new('RGB',(int((x1-x0)*S),int((z1-z0)*S)),'white');d=ImageDraw.Draw(im);T=lambda x,z:((x-x0)*S,(z-z0)*S)
for r in L:
    if r['k']=='fl':q=r['r'];d.rectangle([*T(q[0],q[1]),*T(q[2],q[3])],fill=(230,230,230))
for r in L:
    if r['k']=='poly' and r.get('y')!='hc':
        p=r['p'];c=(255,235,200) if r.get('y')==0 else (200,205,210)
        for i in range(0,len(r['t']),3):
            a,b,cc=r['t'][i:i+3];d.polygon([T(p[2*a],p[2*a+1]),T(p[2*b],p[2*b+1]),T(p[2*cc],p[2*cc+1])],fill=c)
    if r['k']=='plat':
        for ring in r['r']:d.polygon([T(ring[i],ring[i+1]) for i in range(0,len(ring),2)],fill=(255,255,255),outline=(0,90,255))
for r in L:
    if r['k']=='trk':p=r['p'];d.line([T(p[i],p[i+1]) for i in range(0,len(p),2)],fill=(120,90,60),width=2)
    if r['k'] in('wall','pwall'):w=r['w'];d.line([T(w[0],w[1]),T(w[2],w[3])],fill=(110,110,110),width=1)
    if r['k']=='train':p=r['p'];d.line([T(p[i],p[i+1]) for i in range(0,len(p),2)],fill=(0,160,160),width=5)
for a,b in n['links'][k]:
    new=N[a][4] and str(N[a][2]).startswith('pf:')
    d.line([T(*N[a][:2]),T(*N[b][:2])],fill=(230,0,0) if new else (0,160,0),width=2 if new else 1)
for p in N:
    if str(p[2]).startswith('pf:'):x,z=T(p[0],p[1]);d.ellipse([x-1.5,z-1.5,x+1.5,z+1.5],fill=(200,0,0))
for r in L:
    if r['k']=='vert':
        v=r['v'];c=(255,140,0) if v[7]>0 else (150,0,200)
        d.line([T(v[1]-v[3]*v[5]/2,v[2]-v[4]*v[5]/2),T(v[1]+v[3]*v[5]/2,v[2]+v[4]*v[5]/2)],fill=c,width=4)
for x in n['cross']:
    for e,o in ((x['a'],x['b']),(x['b'],x['a'])):
        if e[0]==k:q=N[e[1]];X,Z=T(q[0],q[1]);d.ellipse([X-3,Z-3,X+3,Z+3],outline=(0,0,255),width=2);d.text((X+3,Z-3),o[0],fill=(0,0,200))
for e in n.get('ends',[]):
    if e[0]==k and e[2]=='g':q=N[e[1]];X,Z=T(q[0],q[1]);d.rectangle([X-4,Z-4,X+4,Z+4],outline=(255,0,255),width=2)
im.save(fn);print(im.size)
