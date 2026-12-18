# 東京都「新宿駅周辺の施設情報及び施設から目的地への移動ルート情報」(HERE Venues GeoJSON) 읽기
import json, glob, os, math
def centroid(g):
    t=g['type'];c=g['coordinates']
    if t=='Point':return c[0],c[1]
    ring=c[0] if t=='Polygon' else (c[0][0] if t=='MultiPolygon' else c)
    if t=='LineString':ring=c
    A=cx=cy=0.0
    for i in range(len(ring)-1):
        x0,y0=ring[i][:2];x1,y1=ring[i+1][:2];k=x0*y1-x1*y0;A+=k;cx+=(x0+x1)*k;cy+=(y0+y1)*k
    if abs(A)<1e-14:
        xs=[p[0] for p in ring];ys=[p[1] for p in ring];return sum(xs)/len(xs),sum(ys)/len(ys)
    return cx/(3*A),cy/(3*A)
def load(d):
    ents={}
    E=json.load(open(os.path.join(d,'com-entity.geojson')))['entities']
    for e in E:
        p=e.get('properties',{});pe=e.get('properties:en',{})
        for gid,_ in p.get('geometry',[]):ents.setdefault(gid,[]).append({'ja':p.get('name',''),'en':pe.get('name',''),'cat':p.get('category',''),'hours':p.get('hours','')})
    feats=[]
    for fn in sorted(glob.glob(os.path.join(d,'geojson-level-geom-*.geojson'))):
        lv=os.path.basename(fn)[len('geojson-level-geom-'):-len('.geojson')]
        for f in json.load(open(fn))['features']:
            if not f.get('geometry'):continue
            p=dict(f.get('properties') or {});loc=f.get('location')
            lon,lat=(loc['coordinates'][:2] if loc and loc.get('coordinates') else centroid(f['geometry']))
            feats.append({'lv':lv,'id':f.get('id'),'p':p,'en':(f.get('properties:en') or {}),'lon':lon,'lat':lat,'g':f['geometry'],'ent':ents.get(f.get('id'),[])})
    return feats
