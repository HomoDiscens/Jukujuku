"""개찰구 안쪽 통로와 승강장을 더한다.
사용: python3 -I platforms.py <shp 폴더> <out 폴더>   (apply_ko 다음, path_ends·zones 앞)

근거 자료
- 승강장 모양·선로: OpenStreetMap (builder/osm/rail.json, © OpenStreetMap contributors, ODbL)
- 개찰 안 보행선·계단·에스컬레이터·엘리베이터: OpenStreetMap (builder/osm/walk.json)
- JR 개찰 안 통로·콘코스 바닥: 국토교통성 Shapefile에서 층 외곽(Floor) − 공간(Space)
- 번선·방면: 각 회사 구내도(일본어 위키백과 '新宿駅' 표 경유), 깊이: 도에이 공식(신주쿠선 26.5m, 오에도선 36.6m)
"""
import sys, os, json, math, collections
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from shpload import tm, layer
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, GeometryCollection
from shapely.ops import unary_union, substring
from shapely import make_valid, constrained_delaunay_triangles, STRtree
SHP, D = sys.argv[1], sys.argv[2]
R2 = lambda v: round(v, 2)

# ── 새 층(지하 승강장) ──
NEWLV = [
 dict(key='P11', ko='승강장 (게이오선·마루노우치선)', jp='ホーム（京王線・丸ノ内線）', o=-2.5, out=False, el=-10.5, hc=3.4, btn='-11m'),
 dict(key='P20', ko='승강장·환승통로 (오에도선 신주쿠니시구치역·지하 4층 통로)', jp='ホーム・連絡通路（大江戸線 新宿西口駅・地下4階）', o=-3.5, out=False, el=-20.0, hc=3.4, btn='-20m'),
 dict(key='P27', ko='승강장 (게이오신선·도에이 신주쿠선)', jp='ホーム（京王新線・都営新宿線）', o=-5.0, out=False, el=-26.5, hc=3.6, btn='-27m'),
 dict(key='P37', ko='승강장 (오에도선 신주쿠역)', jp='ホーム（大江戸線 新宿駅）', o=-7.0, out=False, el=-36.6, hc=3.6, btn='-37m'),
]
NEWK = [l['key'] for l in NEWLV]

# ── 승강장: OSM id → (우리 층, 회사, OSM 층, 번선(없으면 OSM ref)) ──
PL = {
 155285254: ('1F', 'JR', 0, None), 155285270: ('1F', 'JR', 0, None), 155269858: ('1F', 'JR', 0, None), 155285271: ('1F', 'JR', 0, None),
 155285277: ('1F', 'JR', 0, None), 155285257: ('1F', 'JR', 0, None), 17810304: ('1F', 'JR', 0, None), 17794739: ('1F', 'JR', 0, None),
 481047484: ('1F', 'OD', 0, None), 481041360: ('1F', 'OD', 0, None), 481041361: ('1F', 'OD', 0, None), 481041362: ('1F', 'OD', 0, None),
 497641329: ('B1', 'OD', -1, None), 497641330: ('B1', 'OD', -1, None), 497641328: ('B1', 'OD', -1, None),
 673390873: ('P11', 'KO', -3, '1;2'), 673390872: ('P11', 'KO', -3, 'x2;x3'), 673390871: ('P11', 'KO', -3, '3'),
 499250663: ('P11', 'M', -2, '1;2'),
 670952109: ('P27', 'KS', -5, '4;5'),
 670950120: ('P37', 'E', -7, '6;7'),
 499267879: ('P20', 'EN', -4, '1;2'),
}
# 승강장 실제 사진(위키미디어 공용, 일본어 위키백과 '新宿駅' 갤러리에 실린 것)
PHOTO = {155285254: 'JRE-Shinjuku-STA Home1-2.jpg', 155285270: 'JRE-Shinjuku-STA Home3-4.jpg', 155269858: 'JRE-Shinjuku-STA Home5-6.jpg',
 155285271: 'JRE-Shinjuku-STA Home7-8.jpg', 155285277: 'JRE-Shinjuku-STA Home9-10.jpg', 155285257: 'JRE-Shinjuku-STA Home11-12.jpg',
 17810304: 'JRE-Shinjuku-STA Home13-14.jpg', 17794739: 'JRE-Shinjuku-STA Home15-16.jpg',
 481047484: 'Odakyu-Shinjuku-STA Home1.jpg', 481041360: 'Odakyu-Shinjuku-STA Home2-3.jpg', 481041361: 'Odakyu-Shinjuku-STA Home4-5.jpg', 481041362: 'Odakyu-Shinjuku-STA Home6.jpg',
 497641329: 'Shinjuku-Sta-Odakyu-B1-Platform.JPG', 497641330: 'Shinjuku-Sta-Odakyu-B1-Platform.JPG', 497641328: 'Shinjuku-Sta-Odakyu-B1-Platform.JPG',
 673390873: 'Keio-Shinjyuku-STA Home1-2.jpg', 673390872: 'Keio-Shinjyuku-STA Home2-3.jpg', 673390871: 'Keio-Shinjyuku-STA Home3.jpg',
 499250663: 'Tokyo-Metro Shinjuku-STA Platform1-2 2022.jpg', 670952109: 'Keio-new-line_Shinjuku-STA_Platform.jpg',
 670950120: 'Toei-Oedo-line Shinjuku-STA Platform.jpg', 499267879: 'Toei Shinjuku-Nishiguchi-Station platform 20220516 121146.jpg'}
OPKO = {'JR': 'JR', 'OD': '오다큐선', 'KO': '게이오선', 'M': '마루노우치선', 'KS': '게이오신선·도에이 신주쿠선', 'E': '오에도선 신주쿠역', 'EN': '오에도선 신주쿠니시구치역'}
OPJP = {'JR': 'JR', 'OD': '小田急線', 'KO': '京王線', 'M': '丸ノ内線', 'KS': '京王新線・都営新宿線', 'E': '大江戸線 新宿駅', 'EN': '大江戸線 新宿西口駅'}
# 번선별 안내(선 이름, 방면, 선 색). 근거: JR·오다큐·게이오·도에이·메트로 구내도
TR = {
 ('JR', '1'): ('쇼난신주쿠 라인·사이쿄선', '요코하마·오후나·시부야 방면', '#00ac9a'),
 ('JR', '2'): ('사이쿄선', '시부야·오사키·린카이선 방면', '#00ac9a'),
 ('JR', '3'): ('사이쿄선', '이케부쿠로·오미야·가와고에 방면', '#00ac9a'),
 ('JR', '4'): ('쇼난신주쿠 라인·사이쿄선', '이케부쿠로·오미야·우쓰노미야 방면', '#00ac9a'),
 ('JR', '5'): ('특급 나리타 익스프레스 등', '나리타공항·닛코 방면', '#2b2f33'),
 ('JR', '6'): ('특급 나리타 익스프레스 등', '나리타공항·닛코 방면', '#2b2f33'),
 ('JR', '7'): ('주오선 쾌속', '오차노미즈·도쿄 방면', '#f15a22'),
 ('JR', '8'): ('주오선 쾌속', '오차노미즈·도쿄 방면', '#f15a22'),
 ('JR', '9'): ('주오선 특급 (아즈사·가이지)', '오쓰키·고후·마쓰모토 방면', '#f15a22'),
 ('JR', '10'): ('주오선 특급 (아즈사·가이지)', '오쓰키·고후·마쓰모토 방면', '#f15a22'),
 ('JR', '11'): ('주오선 쾌속', '나카노·다치카와·다카오 방면', '#f15a22'),
 ('JR', '12'): ('주오선 쾌속', '나카노·다치카와·다카오 방면', '#f15a22'),
 ('JR', '13'): ('주오·소부선 각역정차', '스이도바시·아키하바라·지바 방면', '#ffd400'),
 ('JR', '14'): ('야마노테선 (내선순환)', '하라주쿠·시부야·시나가와 방면', '#9acd32'),
 ('JR', '15'): ('야마노테선 (외선순환)', '이케부쿠로·다바타·우에노 방면', '#9acd32'),
 ('JR', '16'): ('주오·소부선 각역정차', '히가시나카노·나카노·미타카 방면', '#ffd400'),
 ('OD', '1'): ('하차 전용 (사용 중지)', '', '#8a8f96'),
 ('OD', '2'): ('특급 로망스카', '오다와라·가타세에노시마·가라키다 방면', '#2288cc'),
 ('OD', '3'): ('특급 로망스카', '오다와라·가타세에노시마·가라키다 방면', '#2288cc'),
 ('OD', '4'): ('쾌속급행·급행', '오다와라·가타세에노시마·가라키다 방면', '#2288cc'),
 ('OD', '5'): ('쾌속급행·급행', '오다와라·가타세에노시마·가라키다 방면', '#2288cc'),
 ('OD', '6'): ('하차 전용', '', '#8a8f96'),
 ('OD', '7'): ('하차 전용', '', '#8a8f96'),
 ('OD', '8'): ('각역정차', '오다와라·가타세에노시마·가라키다 방면', '#2288cc'),
 ('OD', '9'): ('각역정차', '오다와라·가타세에노시마·가라키다 방면', '#2288cc'),
 ('OD', '10'): ('하차 전용', '', '#8a8f96'),
 ('KO', '1'): ('게이오선 (각역정차·특급 등)', '게이오하치오지·다카오산구치·하시모토 방면', '#dd0077'),
 ('KO', '2'): ('게이오선 (특급·급행 등)', '게이오하치오지·다카오산구치·하시모토 방면', '#dd0077'),
 ('KO', '3'): ('게이오선 (특급·급행 등)', '게이오하치오지·다카오산구치 방면', '#dd0077'),
 ('KO', 'x2'): ('하차 전용', '', '#8a8f96'), ('KO', 'x3'): ('하차 전용', '', '#8a8f96'),
 ('M', '1'): ('마루노우치선', '오기쿠보·호난초 방면', '#f62e36'),
 ('M', '2'): ('마루노우치선', '이케부쿠로 방면', '#f62e36'),
 ('KS', '4'): ('게이오신선', '게이오하치오지·다카오산구치·하시모토 방면', '#dd0077'),
 ('KS', '5'): ('도에이 신주쿠선', '모토야와타 방면', '#b0bf1e'),
 ('E', '6'): ('오에도선', '롯폰기·다이몬 방면', '#ce045b'),
 ('E', '7'): ('오에도선', '도초마에·히카리가오카 방면', '#ce045b'),
 ('EN', '1'): ('오에도선', '도초마에·롯폰기·히카리가오카 방면', '#ce045b'),
 ('EN', '2'): ('오에도선', '이이다바시·료고쿠 방면', '#ce045b'),
}
# 승강장 높이(선로 윗면→승강장 윗면, m)와 열차 색
PH = {'JR': 1.1, 'OD': 1.1, 'KO': 1.1, 'M': 1.0, 'KS': 1.1, 'E': 0.95, 'EN': 0.95}
TRAIN = {'#9acd32': ('#c9d1d6', '#9acd32'), '#f15a22': ('#d4d8dc', '#f15a22'), '#ffd400': ('#d4d8dc', '#ffd400'), '#00ac9a': ('#d4d8dc', '#00ac9a'),
         '#2b2f33': ('#e8e8e8', '#c8102e'), '#2288cc': ('#d9dde0', '#2288cc'), '#dd0077': ('#e6e8ea', '#dd0077'), '#f62e36': ('#c4c9cc', '#f62e36'),
         '#b0bf1e': ('#e6e8ea', '#8fc31f'), '#ce045b': ('#cfd3d6', '#ce045b')}

def region(x, z):
    if z < -150 and x < -40: return 'NISHI'
    if -170 < z < -60 and -90 < x < 130: return 'MARU'
    if 245 < z < 380 and -230 < x < -60: return 'KNEW'
    if 20 < z < 245 and -160 < x < -85: return 'KEIO'
    if 60 < z < 260 and -85 <= x < -40: return 'ODK'
    return 'JR'
MAPS = {'KEIO': {-1: 'B1', -2: 'B1', -3: 'P11', 0: '1F'}, 'ODK': {0: '1F', -1: 'B1', -2: 'B1', 1: '2F', 0.5: '2F'},
        'MARU': {-1: 'B2', -2: 'P11'}, 'KNEW': {-1: 'B1', -2: 'B1', -3: 'P20', -4: 'P20', -5: 'P27', -7: 'P37'},
        'NISHI': {-1: 'B2', -3: 'B3', -4: 'P20'}, 'JR': {-2: 'B2', -1: 'B1', 0: '1F', 0.5: '2F', 1: '2F', 2: '3F', 3: '4F'}}
def mapl(L, x, z): return MAPS[region(x, z)].get(L)

# ── 불러오기 ──
net = json.load(open(os.path.join(D, 'net.json')))
OLDK = [l['key'] for l in net['levels']]
LV = {k: json.load(open(os.path.join(D, 'lv_%s.json' % k))) for k in OLDK}
rail = json.load(open(os.path.join(HERE, 'osm', 'rail.json')))['elements']
walk = json.load(open(os.path.join(HERE, 'osm', 'walk.json')))['elements']
ND = {}
for e in rail + walk:
    if e['type'] == 'node' and 'lat' in e: ND[e['id']] = tm(e['lon'], e['lat'])
NTAG = {e['id']: e.get('tags', {}) for e in walk if e['type'] == 'node'}
RW = {e['id']: e for e in rail if e['type'] == 'way'}
def ring_of(w): return [ND[n] for n in w['nodes'] if n in ND]

# 승강장 폴리곤
PLAT = []
for e in rail:
    if e['id'] not in PL or e['type'] not in ('way', 'relation'): continue
    if e['type'] == 'way': R = ring_of(e)
    else:
        R = []
        for m in e['members']:
            if m['role'] == 'outer' and m['ref'] in RW: R += ring_of(RW[m['ref']])
    g = make_valid(Polygon(R)).buffer(0)
    if g.geom_type != 'Polygon': g = max(g.geoms, key=lambda q: q.area)
    key, op, ol, rf = PL[e['id']]
    rf = rf or e.get('tags', {}).get('ref', '')
    PLAT.append(dict(id=e['id'], key=key, op=op, ol=ol, refs=[r for r in rf.split(';') if r], poly=g.simplify(0.15)))
print('platforms', len(PLAT))

# 선로
TRACKS = []
for e in rail:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('railway') in ('rail', 'subway'):
        P = ring_of(e)
        if len(P) >= 2: TRACKS.append(dict(id=e['id'], ls=LineString(P), ref=(t.get('railway:track_ref') or '').split('(')[0].split(' ')[0], name=t.get('name', '')))

# ── 개찰 안 영역(Floor−Space) ──
def polys_of(L):
    out = []
    for r in L:
        for ring in r['R']:
            if len(ring) >= 3:
                g = make_valid(Polygon(ring))
                if not g.is_empty: out.append(g)
    return out
FL = {'1F': '1', '2F': '2', '3F': '3', '4F': '4', 'B1': 'B1', 'B2': 'B2', 'B3': 'B3'}
LEFT = {}
for k, fl in FL.items():
    FU = unary_union(polys_of(layer(SHP, fl, 'Floor'))); SU = unary_union(polys_of(layer(SHP, fl, 'Space')))
    g = FU.difference(SU.buffer(0.05))
    LEFT[k] = [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 30]
# 선로 영역: 같은 회사 승강장을 감싼 모양 − 승강장
def hull_of(ps, op):
    if op == 'JR': return unary_union([q['poly'].buffer(4.6, join_style=2) for q in ps]).convex_hull
    return unary_union([q['poly'] for q in ps]).convex_hull.buffer(4.6, join_style=2)
PG = collections.defaultdict(list)
for p in PLAT: PG[(p['key'], p['op'])].append(p)
TRACKAREA = collections.defaultdict(list)
for (k, op), ps in PG.items():
    TRACKAREA[k].append(hull_of(ps, op).difference(unary_union([q['poly'].buffer(0.6) for q in ps])))
TRACKAREA = {k: unary_union(v) for k, v in TRACKAREA.items()}
TLINES = collections.defaultdict(list)
for (k, op), ps in PG.items():
    hl = hull_of(ps, op)
    for t in TRACKS:
        g = t['ls'].intersection(hl)
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type == 'LineString' and q.length > 1: TLINES[k].append(q)
TTREE = {k: STRtree(v) for k, v in TLINES.items()}
def over_track(k, a, b):
    if k not in TTREE: return False
    ls = LineString([a, b])
    return any(TLINES[k][i].intersects(ls) for i in TTREE[k].query(ls))

# ── 1) OSM 보행선 → 층별 꼭짓점 ──
WALKH = ('footway', 'corridor', 'steps', 'pedestrian', 'elevator', 'path')
WAYS = [e for e in walk if e['type'] == 'way' and e.get('tags', {}).get('highway') in WALKH and len([n for n in e['nodes'] if n in ND]) >= 2]
def plev(s):
    if s is None: return None
    out = []
    for p in s.replace(':', ';').split(';'):
        try: out.append(math.floor(float(p) * 2 + 0.5) / 2)
        except: pass
    return out or None
PTREE = [(p['poly'].buffer(1.0), p) for p in PLAT]
def in_plat(x, z):
    for g, p in PTREE:
        if g.contains(Point(x, z)): return p
    return None
lvl = {}   # way id → 층(단일) 또는 ('X', [층들]) 계단류
for w in WAYS:
    t = w['tags']; L = plev(t.get('level'))
    if t['highway'] == 'steps' or (L and len(L) > 1): lvl[w['id']] = ('X', L)
    elif L: lvl[w['id']] = L[0]
    else:
        P = [ND[n] for n in w['nodes'] if n in ND]
        pts = P + [((P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2) for i in range(len(P) - 1)]
        hits = collections.Counter(p['id'] for p in (in_plat(*q) for q in pts) if p)
        L2 = [g for g in LEFT['2F']]
        in2 = sum(1 for q in pts if any(g.contains(Point(*q)) for g in L2))
        if hits and hits.most_common(1)[0][1] >= 0.8 * len(pts): lvl[w['id']] = [p['ol'] for p in PLAT if p['id'] == hits.most_common(1)[0][0]][0]
        elif in2 >= 0.7 * len(pts) and region(*pts[0]) in ('JR', 'ODK'): lvl[w['id']] = 1
        else: lvl[w['id']] = None
NL = collections.defaultdict(set)
def refresh():
    NL.clear()
    for w in WAYS:
        L = lvl[w['id']]
        if isinstance(L, float) or isinstance(L, int):
            for n in w['nodes']: NL[n].add(L)
refresh()
for it in range(12):   # 층 표시 없는 통로: 끝점에 붙은 통로의 층을 따름
    ch = 0
    for w in WAYS:
        if lvl[w['id']] is None:
            c = collections.Counter(l for n in (w['nodes'][0], w['nodes'][-1]) for l in NL.get(n, ()))
            if c: lvl[w['id']] = c.most_common(1)[0][0]; ch += 1
    refresh()
    if not ch: break
# 계단 이어붙이기: 계단끼리만 만나는 점(층계참)으로 이어진 계단을 하나로
STEP = [w for w in WAYS if isinstance(lvl[w['id']], tuple)]
deg_flat = collections.Counter(n for w in WAYS if not isinstance(lvl[w['id']], tuple) for n in w['nodes'])
ends = collections.defaultdict(list)
for w in STEP:
    ends[w['nodes'][0]].append(w); ends[w['nodes'][-1]].append(w)
used = set(); CHAINS = []
for w in STEP:
    if w['id'] in used: continue
    used.add(w['id']); seq = list(w['nodes']); Ls = set(lvl[w['id']][1] or []); conv = bool(w['tags'].get('conveying')); hw = w['tags']['highway']; wid = w['tags'].get('width')
    for side in (0, 1):
        while True:
            n = seq[-1] if side else seq[0]
            if deg_flat.get(n) or len(ends[n]) != 2: break
            nx = [q for q in ends[n] if q['id'] not in used]
            if not nx: break
            q = nx[0]; used.add(q['id']); Ls |= set(lvl[q['id']][1] or []); conv = conv or bool(q['tags'].get('conveying'))
            qs = list(q['nodes']) if q['nodes'][0] == n else list(reversed(q['nodes']))
            if side: seq += qs[1:]
            else: seq = list(reversed(qs))[:-1] + seq
    CHAINS.append(dict(nodes=seq, L=sorted(Ls), esc=conv, hw=hw, width=wid))

for it in range(6):
    HINT = {}
    for c in CHAINS:
        if len(c['L']) != 2: continue
        e0, e1 = c['nodes'][0], c['nodes'][-1]
        for a, b in ((e0, e1), (e1, e0)):
            ka = NL.get(a, set()) & set(c['L'])
            if len(ka) == 1 and not NL.get(b):
                HINT[b] = [l for l in c['L'] if l not in ka][0]
    ch = 0
    for w in WAYS:
        if lvl[w['id']] is None:
            c_ = collections.Counter(HINT[n] for n in w['nodes'] if n in HINT)
            if c_: lvl[w['id']] = c_.most_common(1)[0][0]; ch += 1
    refresh()
    for w in WAYS:
        if lvl[w['id']] is None:
            c_ = collections.Counter(l for n in (w['nodes'][0], w['nodes'][-1]) for l in NL.get(n, ()))
            if c_: lvl[w['id']] = c_.most_common(1)[0][0]; ch += 1
    refresh()
    if not ch: break
V = {}     # (osm node, 우리 층) → 꼭짓점 번호
VX = []    # [x, z, key, osm]
def vid(n, key):
    k = (n, key)
    if k not in V: V[k] = len(VX); x, z = ND[n]; VX.append([x, z, key, n])
    return V[k]
E = set(); X = []   # 평면 연결, 층 사이 연결 dict(a,b,t,p)
for w in WAYS:
    L = lvl[w['id']]
    if L is None or isinstance(L, tuple): continue
    ns = [n for n in w['nodes'] if n in ND]
    for a, b in zip(ns, ns[1:]):
        ka, kb = mapl(L, *ND[a]), mapl(L, *ND[b])
        if not ka or not kb: continue
        if ka == kb: E.add(tuple(sorted((vid(a, ka), vid(b, ka)))))
        else: X.append(dict(a=vid(a, ka), b=vid(b, kb), t=1, p=[ND[a], ND[b]]))
nskip = 0
for c in CHAINS:
    ns = [n for n in c['nodes'] if n in ND]
    if len(ns) < 2: continue
    e0, e1 = ns[0], ns[-1]; K0, K1 = NL.get(e0, set()), NL.get(e1, set()); Ls = c['L']
    pa = in_plat(*ND[e0]); pb = in_plat(*ND[e1])
    if pa and not K0: K0 = {pa['ol']}
    if pb and not K1: K1 = {pb['ol']}
    cand = []
    pool = sorted(set(Ls) | K0 | K1)
    for la in pool:
        for lb in pool:
            if la == lb: continue
            sc = (la in K0) * 2 + (lb in K1) * 2 + (la in Ls) + (lb in Ls)
            cand.append((sc, -abs(la - lb), la, lb))
    t = 5 if c['esc'] else (6 if c['hw'] == 'steps' else 1)
    if cand:
        sc, _, la, lb = max(cand)
        if sc >= 4 or (sc >= 3 and len(Ls) >= 2):
            ka, kb = mapl(la, *ND[e0]), mapl(lb, *ND[e1])
            if ka and kb and ka != kb:
                X.append(dict(a=vid(e0, ka), b=vid(e1, kb), t=t, p=[ND[n] for n in ns], w=c['width'])); continue
            if ka and ka == kb:
                for a, b in zip(ns, ns[1:]): E.add(tuple(sorted((vid(a, ka), vid(b, ka)))))
                continue
    # 같은 층 안의 짧은 계단
    L1 = (sorted(K0 & K1) or Ls or sorted(K0 | K1) or [None])[0]
    if L1 is not None:
        ka = mapl(L1, *ND[e0])
        if ka and mapl(L1, *ND[e1]) == ka:
            for a, b in zip(ns, ns[1:]): E.add(tuple(sorted((vid(a, ka), vid(b, ka)))))
            continue
    nskip += 1
# 엘리베이터 점
for n, tg in NTAG.items():
    if tg.get('highway') != 'elevator' or n not in ND: continue
    ks = sorted({k for (m, k) in V if m == n}, key=lambda k: -[l['el'] for l in net['levels'] + NEWLV if l['key'] == k][0])
    for ka, kb in zip(ks, ks[1:]): X.append(dict(a=V[(n, ka)], b=V[(n, kb)], t=4, p=[ND[n], ND[n]]))
print('osm vertices', len(VX), 'edges', len(E), 'cross', len(X), 'chains', len(CHAINS), 'skipped', nskip)

nrm = 0
for e in list(E):
    a, b = e; k = VX[a][2]
    if over_track(k, VX[a][:2], VX[b][:2]): E.discard(e); nrm += 1
print('edges over tracks removed', nrm)
ELV = {l['key']: l['el'] for l in net['levels']}; ELV.update({l['key']: l['el'] for l in NEWLV})
OLDN = net['nodes']
SEG = {}
for k in OLDK:
    N = OLDN[k]; segs = [LineString([N[a][:2], N[b][:2]]) for a, b in net['links'][k]]
    SEG[k] = (STRtree(segs), segs)
def near_old(k, x, z, r):
    if k not in SEG: return 1e9
    tr, segs = SEG[k]; p = Point(x, z); best = 1e9
    for i in tr.query(p.buffer(r)): best = min(best, segs[i].distance(p))
    return best
PLK = collections.defaultdict(list)
for p in PLAT: PLK[p['key']].append(p)
ALLP = unary_union([p['poly'] for p in PLAT])
keep = [False] * len(VX); where = [None] * len(VX)
for i, (x, z, k, n) in enumerate(VX):
    pt = Point(x, z)
    pp = next((p for p in PLK.get(k, []) if p['poly'].buffer(1.5).contains(pt)), None)
    if pp: keep[i] = True; where[i] = ('plat', pp); continue
    if k in NEWK:
        if ALLP.distance(pt) < 90: keep[i] = True; where[i] = ('new', None)
        continue
    lf = next((g for g in LEFT.get(k, []) if g.buffer(1.2).contains(pt)), None)
    if lf is not None and near_old(k, x, z, 3.0) > 2.5: keep[i] = True; where[i] = ('left', lf)
# 이웃 관계
ADJ = collections.defaultdict(set)
for a, b in E: ADJ[a].add(b); ADJ[b].add(a)
for x in X: ADJ[x['a']].add(x['b']); ADJ[x['b']].add(x['a'])
# 덩어리: 승강장에 닿는 것만
seen = [False] * len(VX); comp = [-1] * len(VX); good = set(); ci = 0
for s in range(len(VX)):
    if not keep[s] or seen[s]: continue
    st = [s]; seen[s] = True; mem = []
    while st:
        u = st.pop(); mem.append(u)
        for v in ADJ[u]:
            if keep[v] and not seen[v]: seen[v] = True; st.append(v)
    if any(where[u][0] in ('plat',) or VX[u][2] in NEWK for u in mem) or sum(1 for u in mem if where[u][0] == 'left') >= 3: good.add(ci)
    for u in mem: comp[u] = ci
    ci += 1
for i in range(len(VX)):
    if keep[i] and comp[i] not in good: keep[i] = False
print('kept', sum(keep), 'of', len(VX), 'components', len(good))

# ── 3) 기존 길과 잇기 ──
def nearest_old(k, x, z, r):
    if k not in OLDN: return None
    best = None
    for j, p in enumerate(OLDN[k]):
        d = math.hypot(p[0] - x, p[1] - z)
        if d < r and (best is None or d < best[0]): best = (d, j)
    return best
ATT = []   # (새 꼭짓점, 기존 층, 기존 번호, 종류, 선)
for i in range(len(VX)):
    if not keep[i]: continue
    x, z, k, n = VX[i]
    for v in ADJ[i]:
        if keep[v]: continue
        if VX[v][2] == k:   # 같은 층에서 버려진 쪽(기존 길과 겹친 곳)으로 이어지던 곳
            b = nearest_old(k, x, z, 14)
            if b: ATT.append((i, k, b[1], 0, None)); break
for x_ in X:   # 한쪽만 남은 계단: 버려진 끝을 기존 점으로
    a, b = x_['a'], x_['b']
    if keep[a] == keep[b]: continue
    i, o = (a, b) if keep[a] else (b, a)
    ko = VX[o][2]; bb = nearest_old(ko, VX[o][0], VX[o][1], 16)
    if bb: ATT.append((i, ko, bb[1], x_['t'], x_['p'] if i == a else list(reversed(x_['p']))))
XE = collections.defaultdict(set)
for x_ in X: XE[x_['a']].add(x_['b']); XE[x_['b']].add(x_['a'])
FLATN = collections.defaultdict(set)
for a, b in E: FLATN[a].add(b); FLATN[b].add(a)
nor = 0
for i in range(len(VX)):
    if not keep[i] or i not in XE or any(keep[v] for v in FLATN[i]): continue
    x, z, k, n = VX[i]; best = None
    for j in range(len(VX)):
        if j == i or not keep[j] or VX[j][2] != k or j in XE[i]: continue
        if not any(keep[v] for v in FLATN[j]) and j in XE: continue
        d = math.hypot(VX[j][0] - x, VX[j][1] - z)
        lim = 10
        if d < 26 and k in LEFT and any(g.buffer(2).contains(LineString([(x, z), VX[j][:2]])) for g in LEFT[k]): lim = 26
        if d < lim and (best is None or d < best[0]): best = (d, j)
    if best:
        E.add(tuple(sorted((i, best[1])))); nor += 1
    else:
        b = nearest_old(k, x, z, 10)
        if b: ATT.append((i, k, b[1], 0, None)); nor += 1
print('orphan stair ends linked', nor)
def comps_of(vs):
    vs = set(vs); adj = collections.defaultdict(set)
    for a, b in E:
        if a in vs and b in vs: adj[a].add(b); adj[b].add(a)
    seen = set(); out = []
    for s0 in vs:
        if s0 in seen: continue
        st = [s0]; seen.add(s0); c = []
        while st:
            u = st.pop(); c.append(u)
            for v in adj[u]:
                if v not in seen: seen.add(v); st.append(v)
        out.append(c)
    return out
njoin = 0
REG = [(k, g.buffer(1.0)) for k, gs in LEFT.items() for g in gs] + [(p['key'], p['poly'].buffer(0.6)) for p in PLAT]
for k, g in REG:
    vs = [i for i in range(len(VX)) if keep[i] and VX[i][2] == k and g.contains(Point(VX[i][0], VX[i][1]))]
    cs = comps_of(vs)
    while len(cs) > 1:
        cs.sort(key=len); c = cs[0]; rest = [i for q in cs[1:] for i in q]; best = None
        for i in c:
            for j in rest:
                d = math.hypot(VX[i][0] - VX[j][0], VX[i][1] - VX[j][1])
                if d < 16 and (best is None or d < best[0]) and g.contains(LineString([VX[i][:2], VX[j][:2]])) and not over_track(k, VX[i][:2], VX[j][:2]): best = (d, i, j)
        cs = cs[1:]
        if best:
            E.add(tuple(sorted((best[1], best[2])))); njoin += 1
            cs = comps_of([i for q in cs for i in q] + c)
print('pieces joined inside areas', njoin)
# 개찰 안에서 끊겼던 기존 끝점(g)을 가까운 새 꼭짓점에
for e in net.get('ends', []):
    if e[2] != 'g': continue
    k, j = e[0], e[1]; px, pz = OLDN[k][j][:2]; best = None
    for i in range(len(VX)):
        if keep[i] and VX[i][2] == k:
            d = math.hypot(VX[i][0] - px, VX[i][1] - pz)
            if d < 16 and (best is None or d < best[0]): best = (d, i)
    if best: ATT.append((best[1], k, j, 0, None))
ATT = list({(a, k, j): (a, k, j, t, p) for a, k, j, t, p in ATT}.values())
print('attachments', len(ATT))

# ── 4) 꼭짓점 정리: 너무 촘촘한 점 합치고, 긴 구간은 나눔 ──
KE = {tuple(sorted(e)) for e in E if keep[e[0]] and keep[e[1]]}
KX = [x for x in X if keep[x['a']] and keep[x['b']]]
fixed = {x['a'] for x in KX} | {x['b'] for x in KX} | {a for a, *_ in ATT}
nb = collections.defaultdict(set)
for a, b in KE: nb[a].add(b); nb[b].add(a)
alive = {i for i in range(len(VX)) if keep[i]}
def ang(a, b, c):
    ax, az = VX[a][0] - VX[b][0], VX[a][1] - VX[b][1]; cx, cz = VX[c][0] - VX[b][0], VX[c][1] - VX[b][1]
    la, lc = math.hypot(ax, az), math.hypot(cx, cz)
    if la < 1e-6 or lc < 1e-6: return 180
    return math.degrees(math.acos(max(-1, min(1, (ax * cx + az * cz) / la / lc))))
ch = True
while ch:
    ch = False
    for b in list(alive):
        if b in fixed or len(nb[b]) != 2: continue
        a, c = list(nb[b])
        la = math.hypot(VX[a][0] - VX[b][0], VX[a][1] - VX[b][1]); lc = math.hypot(VX[c][0] - VX[b][0], VX[c][1] - VX[b][1])
        if (ang(a, b, c) > 160 and la + lc < 14) or min(la, lc) < 1.2:
            if c in nb[a]: continue
            nb[a].discard(b); nb[c].discard(b); nb[a].add(c); nb[c].add(a); nb[b] = set(); alive.discard(b); ch = True
KE = {tuple(sorted((a, b))) for a in alive for b in nb[a] if b in alive}
NE = set()
for a, b in KE:
    L = math.hypot(VX[a][0] - VX[b][0], VX[a][1] - VX[b][1]); m = int(L // 9)
    prev = a
    for s in range(1, m + 1):
        t = s / (m + 1); VX.append([VX[a][0] + (VX[b][0] - VX[a][0]) * t, VX[a][1] + (VX[b][1] - VX[a][1]) * t, VX[a][2], None])
        keep.append(True); where.append(where[a]); i = len(VX) - 1; alive.add(i); NE.add((prev, i)); prev = i
    NE.add((prev, b))

# 승강장 위인데 보행선이 없으면 가운데 선을 만든다
def axis_line(poly):
    r = poly.minimum_rotated_rectangle; c = list(r.exterior.coords)[:4]
    e = sorted([(math.hypot(c[i][0] - c[(i + 1) % 4][0], c[i][1] - c[(i + 1) % 4][1]), i) for i in range(4)])
    i = e[-1][1]; j = (i + 2) % 4
    a = ((c[i][0] + c[(i + 3) % 4][0]) / 2, (c[i][1] + c[(i + 3) % 4][1]) / 2); b = ((c[(i + 1) % 4][0] + c[j][0]) / 2, (c[(i + 1) % 4][1] + c[j][1]) / 2)
    return LineString([a, b]).intersection(poly)
for p in PLAT:
    p['axis'] = axis_line(p['poly'])
    if p['axis'].geom_type != 'LineString': p['axis'] = max(getattr(p['axis'], 'geoms', [p['axis']]), key=lambda g: g.length)
    inside = [i for i in alive if VX[i][2] == p['key'] and where[i] and where[i][0] == 'plat' and where[i][1] is p]
    p['nv'] = len(inside)

nsyn = 0
for p in PLAT:
    a = p['axis']; L = a.length
    inside = [i for i in alive if VX[i][2] == p['key'] and where[i] and where[i][0] == 'plat' and where[i][1] is p]
    proj = sorted(a.project(Point(VX[i][0], VX[i][1])) for i in inside)
    cov = (proj[-1] - proj[0]) if len(proj) > 1 else 0
    if cov > 0.7 * L: continue
    chain = []
    m = max(2, int((L - 4) // 9) + 1)
    for s_ in range(m):
        q = a.interpolate(2 + (L - 4) * s_ / (m - 1))
        near = [(math.hypot(VX[i][0] - q.x, VX[i][1] - q.y), i) for i in inside]
        near = [t for t in near if t[0] < 3]
        if near: chain.append(min(near)[1]); continue
        VX.append([q.x, q.y, p['key'], None]); keep.append(True); where.append(('plat', p)); j = len(VX) - 1; alive.add(j); chain.append(j); nsyn += 1
    for u, v in zip(chain, chain[1:]):
        if u != v: NE.add((u, v))
    cs = set(chain); deg = collections.Counter()
    for u, v in NE: deg[u] += 1; deg[v] += 1
    for i in inside:
        if i in cs: continue
        j = min(chain, key=lambda c: math.hypot(VX[c][0] - VX[i][0], VX[c][1] - VX[i][1]))
        if math.hypot(VX[j][0] - VX[i][0], VX[j][1] - VX[i][1]) < 8: NE.add((i, j))
    for e_ in (chain[0], chain[-1]):
        x, z = VX[e_][:2]
        b = nearest_old(p['key'], x, z, 25)
        if b and not over_track(p['key'], (x, z), OLDN[p['key']][b[1]][:2]): ATT.append((e_, p['key'], b[1], 0, None))
print('synthetic platform nodes', nsyn)
# 오다큐(두단식): 승강장 북쪽 끝을 개찰구 쪽 기존 길에
for p in PLAT:
    if p['op'] != 'OD': continue
    a_ = p['axis']; vs = [i for i in alive if VX[i][2] == p['key'] and where[i] and where[i][0] == 'plat' and where[i][1] is p]
    if not vs: continue
    tip = min(vs, key=lambda i: VX[i][1])   # z가 작은 쪽 = 북쪽(두단식 승강장 머리, 개찰구 쪽)
    x, z = VX[tip][:2]; gz = 'near:西口地下改札' if p['key'] == 'B1' else 'near:西口地上改札'
    cand = [(math.hypot(q[0] - x, q[1] - z), j) for j, q in enumerate(OLDN[p['key']]) if q[2] == gz]
    if cand: ATT.append((tip, p['key'], min(cand)[1], 0, None))

# ── 5) 내보내기: 꼭짓점 번호 매기기 ──
for l in NEWLV:
    net['nodes'][l['key']] = []; net['links'][l['key']] = []
MAPI = {}
def zone_of(i):
    x, z, k, n = VX[i]; w = where[i]
    if w and w[0] == 'plat':
        p = w[1]; a = p['axis']; s = a.project(Point(x, z)) / max(1, a.length)
        refs = [r.lstrip('x') for r in p['refs']]
        if any(r.startswith('x') for r in p['refs']): ko_r = '하차 전용'; jp_r = '降車専用'
        else: ko_r = '·'.join(refs) + '번선'; jp_r = '・'.join(refs) + '番線'
        ends_ = [a.coords[0], a.coords[-1]]
        dx, dz = ends_[1][0] - ends_[0][0], ends_[1][1] - ends_[0][1]
        if abs(dz) >= abs(dx): pos = ('북쪽', '南寄り', '남쪽') if dz > 0 else ('남쪽', '', '북쪽')
        else: pos = ('서쪽', '', '동쪽') if dx > 0 else ('동쪽', '', '서쪽')
        third = pos[0] if s < 0.33 else ('가운데' if s < 0.67 else pos[2])
        return 'pf:%s %s 승강장 · %s|%s %sホーム|%s' % (OPKO[p['op']], ko_r, third, OPJP[p['op']], jp_r, PHOTO.get(p['id'], ''))
    r = region(x, z)
    nm = {'JR': ('JR 개찰 안', 'JR改札内'), 'ODK': ('오다큐선 개찰 안', '小田急線改札内'), 'KEIO': ('게이오선 개찰 안', '京王線改札内'),
          'MARU': ('마루노우치선 개찰 안', '丸ノ内線改札内'), 'KNEW': ('게이오신선·도에이선 개찰 안', '京王新線・都営線改札内'), 'NISHI': ('오에도선 개찰 안', '大江戸線改札内')}[r]
    if k == 'B1' and r == 'JR':
        if z < 25: nm = ('JR 북쪽 통로 (개찰 안)', 'JR北通路（改札内）')
        elif z < 120: nm = ('JR 중앙통로 (개찰 안)', 'JR中央通路（改札内）')
    if k == '2F' and r == 'JR':
        nm = ('JR 남쪽 콘코스 (개찰 안)', 'JR南口コンコース（改札内）') if z < 240 else ('JR 신남쪽 콘코스 (개찰 안)', 'JR新南口コンコース（改札内）')
    return 'pf:%s|%s' % nm
for i in sorted(alive):
    x, z, k, n = VX[i]
    MAPI[i] = (k, len(net['nodes'][k])); net['nodes'][k].append([R2(x), R2(z), zone_of(i), 0, 1])
for a, b in NE:
    ka, ia = MAPI[a]; kb, ib = MAPI[b]
    if ka == kb: net['links'][ka].append([ia, ib])
NX = []
for x_ in KX:
    if x_['a'] not in MAPI or x_['b'] not in MAPI: continue
    ka, ia = MAPI[x_['a']]; kb, ib = MAPI[x_['b']]
    ea, eb = ELV[ka], ELV[kb]
    NX.append(dict(a=[ka, ia], b=[kb, ib], t=x_['t'], one=False, p=[[R2(q[0]), R2(q[1])] for q in x_['p']], w=x_.get('w')))
for a, k, j, t, p in ATT:
    if a not in MAPI: continue
    ka, ia = MAPI[a]
    if ka == k: net['links'][k].append([ia, j])
    else:
        P = p or [VX[a][:2], OLDN[k][j][:2]]
        NX.append(dict(a=[ka, ia], b=[k, j], t=t or 6, one=False, p=[[R2(q[0]), R2(q[1])] for q in P]))
# 아직 끊긴 개찰 안 끝점: 가까운 승강장 쪽 새 지점으로 계단(층이 다르면)·평면 연결
linked = {(x_['b'][0], x_['b'][1]) for x_ in NX} | {(x_['a'][0], x_['a'][1]) for x_ in NX}
for a, k, j, t, p in ATT: linked.add((k, j))
nfb = 0
for e in net.get('ends', []):
    if e[2] != 'g' or (e[0], e[1]) in linked: continue
    k, j = e[0], e[1]; px, pz = OLDN[k][j][:2]
    if 'バスタ' in str(OLDN[k][j][2]): continue
    R = 70 if '新都心口' in str(OLDN[k][j][2]) else 42
    best = None
    for kk in OLDK + NEWK:
        for ii, q in enumerate(net['nodes'][kk]):
            if not str(q[2]).startswith('pf:') or ELV[kk] > ELV[k] + 0.1: continue
            d = math.hypot(q[0] - px, q[1] - pz) + (0 if kk == k else 4)
            if d < R and (best is None or d < best[0]): best = (d, kk, ii)
    if not best: continue
    _, kk, ii = best
    if kk == k: net['links'][k].append([j, ii])
    else:
        q = net['nodes'][kk][ii]
        NX.append(dict(a=[k, j], b=[kk, ii], t=5 if ELV[k] - ELV[kk] > 8 else 6, one=False, p=[[R2(px), R2(pz)], [q[0], q[1]]]))
    nfb += 1
print('gate ends linked by fallback', nfb)
for x_ in NX: x_.pop('w', None)
net['cross'] += NX
print('new nodes', {k: sum(1 for i in alive if VX[i][2] == k) for k in OLDK + NEWK}, 'cross', len(NX))

# ── 6) 모양 ──
def tri(poly):
    """다각형(구멍 가능) → 평평한 좌표 목록과 삼각형 번호"""
    P = []; T = []; idx = {}
    for g in getattr(poly, 'geoms', [poly]):
        if g.geom_type != 'Polygon' or g.area < 0.05: continue
        for t in constrained_delaunay_triangles(g).geoms:
            c = list(t.exterior.coords)[:3]
            for q in c:
                kq = (round(q[0], 2), round(q[1], 2))
                if kq not in idx: idx[kq] = len(P) // 2; P += [kq[0], kq[1]]
                T.append(idx[kq])
    return P, T
def rings(poly):
    out = []
    for g in getattr(poly, 'geoms', [poly]):
        if g.geom_type != 'Polygon': continue
        out.append([R2(c) for q in g.exterior.coords for c in q])
        for h in g.interiors: out.append([R2(c) for q in h.coords for c in q])
    return out
ADD = collections.defaultdict(list)   # 층 → 새 기록
# 계단·에스컬레이터·엘리베이터(새로 생긴 층 사이 연결)
def vert_from(x_):
    ka, ia = x_['a']; kb, ib = x_['b']
    A = net['nodes'][ka][ia]; B = net['nodes'][kb][ib]
    lo, hi = ((ka, A), (kb, B)) if ELV[ka] < ELV[kb] else ((kb, B), (ka, A))
    p = x_['p']; dx, dz = hi[1][0] - lo[1][0], hi[1][1] - lo[1][1]
    if x_['t'] == 4:
        for (k, P_), d in ((lo, 1), (hi, -1)):
            ADD[k].append({'k': 'vert', 'v': ['v', R2(P_[0] + 1.2), R2(P_[1]), 1, 0, 2.2, 2.2, d, 0, 1, '', hi[0] if d > 0 else lo[0], 0, 0]})
        return
    L = math.hypot(dx, dz)
    if L < 2.5:
        L2 = LineString(p).length
        if L2 >= 2.5 and len(p) >= 2:
            dx, dz = p[-1][0] - p[0][0], p[-1][1] - p[0][1]
            if ELV[ka] > ELV[kb]: dx, dz = -dx, -dz
        if math.hypot(dx, dz) < 1e-3: dx, dz = 1.0, 0.0
        L = max(L, 4.0)
    ux, uz = dx / math.hypot(dx, dz), dz / math.hypot(dx, dz)
    rise = abs(ELV[ka] - ELV[kb])
    L = max(L, rise * (1.75 if x_['t'] == 5 else 1.7)) if rise > 6 else L
    L = min(L, 44.0); W = 1.3 if x_['t'] == 5 else 2.8
    cx, cz = (lo[1][0] + hi[1][0]) / 2, (lo[1][1] + hi[1][1]) / 2
    k_ = 'e' if x_['t'] == 5 else 's'
    for (k, P_), d in ((lo, 1), (hi, -1)):
        if any(r['k'] == 'vert' and math.hypot(r['v'][1] - cx, r['v'][2] - cz) < 4 for r in LV.get(k, [])): continue
        ADD[k].append({'k': 'vert', 'v': [k_, R2(cx), R2(cz), round(ux, 4), round(uz, 4), R2(L), W, d, 0, 1, '', hi[0] if d > 0 else lo[0], 0, 1 if (k_ == 'e' and d > 0) else 0]})
for x_ in NX:
    if x_['t'] in (4, 5, 6): vert_from(x_)

HOLES = collections.defaultdict(list)   # 층 → 계단 구멍(아래로 내려가는 쪽)
for k, recs in ADD.items():
    for r in recs:
        v = r['v']
        if v[0] != 'v' and v[7] < 0:
            cx, cz, ux, uz, L, W = v[1:7]; vx, vz = -uz, ux
            HOLES[k].append(Polygon([(cx + ux * a * L / 2 + vx * b * W / 2, cz + uz * a * L / 2 + vz * b * W / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))

# 승강장 옆 선로 찾기
def side_tracks(p):
    a = p['axis']; (x0, z0), (x1, z1) = a.coords[0], a.coords[-1]; L = math.hypot(x1 - x0, z1 - z0); ux, uz = (x1 - x0) / L, (z1 - z0) / L
    vx, vz = -uz, ux
    res = {}
    for f in (0.3, 0.5, 0.7):
        mid = a.interpolate(f, normalized=True)
        for t in TRACKS:
            d = t['ls'].distance(mid)
            if d > 7 or d < 0.8: continue
            q = t['ls'].interpolate(t['ls'].project(mid))
            s = (q.x - mid.x) * vx + (q.y - mid.y) * vz
            sd = 1 if s > 0 else -1
            if sd not in res or d < res[sd][0]: res[sd] = (d, t)
    return (ux, uz, vx, vz), {k: v[1] for k, v in res.items()}
SIGNS = collections.defaultdict(list)
GROUP = collections.defaultdict(list)
for p in PLAT:
    k = p['key']; op = p['op']; h = PH[op]; poly = p['poly']
    holes = [g for g in HOLES.get(k, []) if g.intersects(poly)]
    top = poly.difference(unary_union(holes)) if holes else poly
    P, T = tri(top)
    edge = poly.buffer(-0.25); tact = poly.buffer(-0.85).difference(poly.buffer(-1.15))
    white = poly.difference(edge)
    if holes: tact = tact.difference(unary_union(holes)); white = white.difference(unary_union(holes))
    tp, tt = tri(tact); wp, wt = tri(white)
    (ux, uz, vx, vz), st = side_tracks(p)
    refs = p['refs']
    # 어느 쪽 선로가 몇 번선인지: OSM 선로 번호 → 없으면 동쪽/북쪽이 작은 번호(JR·오다큐·게이오 순서)
    sides = {}
    for sd, t in st.items():
        if t['ref'] and t['ref'] in [r.lstrip('x') for r in refs]: sides[sd] = t['ref']
    plain = [r for r in refs]
    if len(plain) == 2 and len(sides) < 2:
        east = 1 if vx > 0 else -1   # v가 동쪽을 향하면 +1쪽이 동쪽
        if abs(vx) < abs(vz): east = 1 if vz < 0 else -1   # 동서 방향 승강장: +1쪽이 북쪽이면 그쪽을 '앞 번호'
        if op in ('M', 'KS', 'EN'):   # 동서 방향 섬식: 일본은 좌측 통행 → 서행(앞 번호)이 남쪽
            south = 1 if vz > 0 else -1
            sides = {south: plain[0], -south: plain[1]}
        elif op == 'E':   # 오에도선 남행(6)이 동쪽
            sides = {east: plain[0], -east: plain[1]}
        else: sides = {east: plain[0], -east: plain[1]}
    elif len(plain) == 1 and not sides:
        sd = 1 if 1 in st else -1
        if op == 'KO' and plain[0] == '3': sd = 1 if vx < 0 else -1
        sides = {sd: plain[0]}
    for sd, t in st.items():
        if sd not in sides and refs and refs[0].startswith('x'): sides[sd] = refs[0]
    p['sides'] = sides
    # OSM에 선로가 없는 쪽: 승강장 가운데 선을 옆으로 옮겨 선로를 만든다
    ax_ = p['axis']; wid = poly.area / max(1, ax_.length)
    for sd in sides:
        if sd in st: continue
        try: g = ax_.offset_curve(sd * (wid / 2 + 1.65))
        except Exception: continue
        if g.geom_type == 'LineString' and g.length > 10:
            st[sd] = dict(id=-p['id'] * 10 - (1 if sd > 0 else 2), ls=g, ref=sides[sd], name='')
    ADD[k].append({'k': 'plat', 'op': op, 'h': h, 'p': P, 't': T, 'r': rings(poly), 'tp': tp, 'tt': tt, 'wp': wp, 'wt': wt})
    GROUP[(k, op)].append(p)
    # 번선 안내판: 40m마다, 앞뒤 두 면
    a = p['axis']; n = max(1, int(a.length // 40))
    for s in range(n):
        q = a.interpolate((s + 0.5) / n, normalized=True)
        for f in (1, -1):   # f: 보는 사람이 바라보는 방향(축 방향 +/−)
            fx, fz = ux * f, uz * f
            lx, lz = fz, -fx   # 바라보는 사람의 왼쪽
            left = 1 if lx * vx + lz * vz > 0 else -1
            L_ = sides.get(left); R_ = sides.get(-left)
            SIGNS[k].append(dict(x=R2(q.x), z=R2(q.y), nx=R2(-fx), nz=R2(-fz), l=L_ or '', r=R_ or '', op=op))
    # 지상 승강장 지붕 기둥(12m 간격)
    if k == '1F':
        for s in range(int(a.length // 12) + 1):
            q = a.interpolate(min(a.length - 2, 2 + s * 12))
            if any(g.buffer(0.6).contains(q) for g in holes): continue
            c = 0.22; ADD[k].append({'k': 'col', 'p': [R2(q.x - c), R2(q.y - c), R2(q.x + c), R2(q.y - c), R2(q.x + c), R2(q.y + c), R2(q.x - c), R2(q.y + c)], 'pf': 1})
        ADD[k].append({'k': 'poly', 'y': 'hc', 'dn': 1, 'c': '#d9dcdf', 'm': 8, 'p': tri(poly.buffer(-0.35).simplify(0.3))[0], 't': tri(poly.buffer(-0.35).simplify(0.3))[1], 'mini': None})
    for sd, t in st.items():
        num = sides.get(sd, '')
        p.setdefault('trk', []).append((t, num))

# 선로·선로 바닥·지하 역 상자
TRS = collections.defaultdict(dict)
for (k, op), ps in GROUP.items():
    h = PH[op]; hull = unary_union([q['poly'] for q in ps]).convex_hull.buffer(4.6, join_style=2)
    if op == 'JR':
        hull = unary_union([q['poly'].buffer(4.6, join_style=2) for q in ps]).convex_hull
    area = hull.difference(unary_union([q['poly'] for q in ps]))
    P, T = tri(area.simplify(0.2))
    ug = k != '1F'
    ADD[k].append({'k': 'poly', 'y': -h, 'c': '#7a756c' if not ug else '#8c8f92', 'm': 22 if not ug else 0, 'p': P, 't': T, 'mini': '#c3c6ca'})
    for q in ps:
        for t, num in q.get('trk', []):
            seg = t['ls'].intersection(hull)
            for g in getattr(seg, 'geoms', [seg]):
                if g.geom_type != 'LineString' or g.length < 5: continue
                TRS[k][(t['id'], round(g.coords[0][0], 1))] = dict(p=[R2(c) for xy in g.coords for c in xy], y=-h, num=num, op=op, g=1.435 if op in ('KO', 'KS', 'M', 'E', 'EN') and op != 'KS' else 1.067)
    if ug:
        HC = [l['hc'] for l in NEWLV if l['key'] == k][0] if k in NEWK else 3.2
        GROUP[(k, op)].append({'hull': hull, 'h': h})
for k, d in TRS.items():
    for t in d.values():
        if t['op'] == 'KS': t['g'] = 1.372
        ADD[k].append(dict(k='trk', **t))
# 서 있는 열차: 번선마다 하나 걸러
for (k, op), ps in list(GROUP.items()):
    n = 0
    for q in ps:
        if 'poly' not in q: continue
        for t, num in q.get('trk', []):
            n += 1
            if not num or num.startswith('x') or (n % 2 == 0 and op == 'JR'): continue
            col = TR.get((op, num), ('', '', '#888'))[2]
            if col == '#8a8f96': continue
            a = q['axis']; seg = t['ls'].intersection(q['poly'].buffer(6))
            seg = max(getattr(seg, 'geoms', [seg]), key=lambda g: g.length if g.geom_type == 'LineString' else 0)
            if seg.geom_type != 'LineString' or seg.length < 40: continue
            L = min(seg.length - 4, {'JR': 200, 'OD': 200, 'KO': 200, 'M': 110, 'KS': 200, 'E': 132, 'EN': 132}[op])
            s0 = (seg.length - L) / 2; sub = substring(seg, s0, s0 + L)
            body, stripe = TRAIN.get(col, ('#d4d8dc', col))
            ADD[k].append({'k': 'train', 'p': [R2(c) for xy in sub.coords for c in xy], 'y': -PH[op], 'b': body, 's': stripe, 'car': 20 if op in ('JR', 'OD', 'KO', 'KS') else (18 if op == 'M' else 16.5), 'w': 2.95 if op in ('JR', 'OD', 'KO', 'KS') else 2.8})
# 지하 승강장 상자: 벽·천장 (통로와 합친 모양의 바깥 둘레)
CORR = collections.defaultdict(list)
for i in alive:
    pass
for a, b in NE:
    k = VX[a][2]
    if k in NEWK and not (where[a] and where[a][0] == 'plat' and where[b] and where[b][0] == 'plat'):
        CORR[k].append(LineString([VX[a][:2], VX[b][:2]]).buffer(2.3, cap_style=1))
for x_ in NX:
    for kk, ii in (x_['a'], x_['b']):
        if kk in NEWK:
            q = net['nodes'][kk][ii]; CORR[kk].append(Point(q[0], q[1]).buffer(3.2))
for k in NEWK:   # 계단·에스컬레이터 자리도 상자 안에(천장이 덮도록)
    for r in ADD.get(k, []):
        if r['k'] != 'vert' or r['v'][0] == 'v': continue
        _, cx, cz, ux, uz, L, W = r['v'][:7]; vx, vz = -uz, ux
        CORR[k].append(Polygon([(cx + ux * a_ * (L / 2 + 1.2) + vx * b_ * (W / 2 + 0.6), cz + uz * a_ * (L / 2 + 1.2) + vz * b_ * (W / 2 + 0.6)) for a_, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
for k in set(NEWK) | {'B1'}:
    hulls = [q['hull'] for (kk, op), ps in GROUP.items() if kk == k for q in ps if 'hull' in q]
    if not hulls and not CORR.get(k): continue
    hc = [l['hc'] for l in NEWLV if l['key'] == k][0] if k in NEWK else 3.2
    corr = unary_union(CORR.get(k, [])) if CORR.get(k) else Polygon()
    hu = unary_union(hulls) if hulls else Polygon()
    allp = unary_union([hu, corr]).simplify(0.25)
    if k == 'B1':   # 지하 1층은 오다큐 지하 승강장 상자만 (주변은 Shapefile 벽이 있음)
        allp = hu.simplify(0.25)
    floor = corr.difference(hu).simplify(0.2) if not corr.is_empty else Polygon()
    if not floor.is_empty:
        P, T = tri(floor); ADD[k].append({'k': 'poly', 'y': 0, 'c': '#d6d3cc', 'm': 1, 'p': P, 't': T, 'mini': '#ffffff'})
    P, T = tri(allp); ADD[k].append({'k': 'poly', 'y': 'hc', 'dn': 1, 'c': '#e3e2de', 'm': 2, 'p': P, 't': T, 'mini': None})
    for g in getattr(allp, 'geoms', [allp]):
        if g.geom_type != 'Polygon': continue
        for ring in [g.exterior] + list(g.interiors):
            c = list(ring.coords)
            for (ax, az), (bx, bz) in zip(c, c[1:]):
                if math.hypot(bx - ax, bz - az) < 0.05: continue
                ADD[k].append({'k': 'pwall', 'w': [R2(ax), R2(az), R2(bx), R2(bz)], 'y0': -2.0 if hulls else 0, 'y1': hc})
# 개찰 안 통로 바닥(Floor−Space 중 새 길이 지나는 곳)
for k, gs in LEFT.items():
    pts = [Point(VX[i][0], VX[i][1]) for i in alive if VX[i][2] == k and where[i] and where[i][0] == 'left']
    for g in gs:
        if not any(g.buffer(1.2).contains(q) for q in pts): continue
        hz = [h for h in HOLES.get(k, []) if h.intersects(g)]
        gg = g.difference(unary_union(hz)) if hz else g
        P, T = tri(gg.simplify(0.15)); ADD[k].append({'k': 'poly', 'y': 0, 'c': '#d2cfc6', 'm': 1, 'p': P, 't': T, 'mini': '#ffffff', 'z': 0})
        P, T = tri(g.simplify(0.15)); ADD[k].append({'k': 'poly', 'y': 'hc', 'dn': 1, 'c': '#ecebe7', 'm': 2, 'p': P, 't': T, 'mini': None})
for k, ss in SIGNS.items():
    for s in ss:
        L_, R_ = s['l'], s['r']; op = s['op']
        def lab(r):
            if not r: return ''
            if r.startswith('x'): return '%s~하차 전용~~#8a8f96' % r[1:]
            a = TR.get((op, r), ('', '', '#888')); return '%s~%s~%s~%s' % (r, a[0], a[1], a[2])
        ADD[k].append({'k': 'psign', 'x': s['x'], 'z': s['z'], 'nx': s['nx'], 'nz': s['nz'], 'key': 'p:' + lab(L_) + '|' + lab(R_)})

# 기존 길까지 이어진 새 꼭짓점(ANCH)
GA = collections.defaultdict(set)
for a_, b_ in NE: GA[a_].add(b_); GA[b_].add(a_)
for x_ in KX: GA[x_['a']].add(x_['b']); GA[x_['b']].add(x_['a'])
ANCH = {a_ for a_, *_ in ATT if a_ in MAPI}
for x_ in NX:
    for kk, ii in (x_['a'], x_['b']):
        if not str(net['nodes'][kk][ii][2]).startswith('pf:'):
            o = x_['b'] if (kk, ii) == tuple(x_['a']) else x_['a']
            ANCH |= {i for i, v in MAPI.items() if v == tuple(o)}
st = list(ANCH)
while st:
    u = st.pop()
    for v in GA[u]:
        if v not in ANCH: ANCH.add(v); st.append(v)
# 승강장을 목적지로: 번선마다 승강장 가운데 지점
npoi = 0
for p in PLAT:
    cand = [i for i in alive if VX[i][2] == p['key'] and where[i] and where[i][0] == 'plat' and where[i][1] is p and i in MAPI and i in ANCH]
    if not cand: continue
    a_ = p['axis']; mid = min(cand, key=lambda i: abs(a_.project(Point(VX[i][0], VX[i][1])) / max(1, a_.length) - 0.5))
    for sd, num in sorted(p.get('sides', {}).items()):
        if not num or num.startswith('x'): continue
        ln, ds, col = TR.get((p['op'], num), ('', '', '#888'))
        if ds == '': continue
        k, ii = MAPI[mid]
        net['poi'].append(['plat', '%s|%s|%s|%s|%s' % (OPKO[p['op']], num, ln, ds, col), k, ii]); npoi += 1
print('platform destinations', npoi)
# 기존 길에서 갈 수 없는 새 조각은 지운다(번호 다시 매김)
GG = collections.defaultdict(set)
for k in net['links']:
    for a_, b_ in net['links'][k]: GG[(k, a_)].add((k, b_)); GG[(k, b_)].add((k, a_))
for x_ in net['cross']: GG[tuple(x_['a'])].add(tuple(x_['b'])); GG[tuple(x_['b'])].add(tuple(x_['a']))
seed = ('B1', min(range(len(OLDN['B1'])), key=lambda j: math.hypot(OLDN['B1'][j][0] + 20, OLDN['B1'][j][1] + 12)))
RCH = {seed}; st = [seed]
while st:
    u = st.pop()
    for v in GG[u]:
        if v not in RCH: RCH.add(v); st.append(v)
REMAP = {}; npr = 0
for k in list(net['nodes']):
    keepi = [i for i, q in enumerate(net['nodes'][k]) if not str(q[2]).startswith('pf:') or (k, i) in RCH]
    if len(keepi) == len(net['nodes'][k]): continue
    npr += len(net['nodes'][k]) - len(keepi)
    m_ = {o: n_ for n_, o in enumerate(keepi)}; REMAP[k] = m_
    net['nodes'][k] = [net['nodes'][k][i] for i in keepi]
    net['links'][k] = [[m_[a_], m_[b_]] for a_, b_ in net['links'][k] if a_ in m_ and b_ in m_]
def rm(e): return [e[0], REMAP[e[0]][e[1]]] if e[0] in REMAP else e
okx = lambda e: e[0] not in REMAP or e[1] in REMAP[e[0]]
net['cross'] = [dict(x_, a=rm(x_['a']), b=rm(x_['b'])) for x_ in net['cross'] if okx(x_['a']) and okx(x_['b'])]
net['poi'] = [[p_[0], p_[1], p_[2], REMAP[p_[2]][p_[3]] if p_[2] in REMAP else p_[3]] for p_ in net['poi'] if okx([p_[2], p_[3]])]
net['ends'] = [e for e in net.get('ends', []) if e[0] not in REMAP]
print('unreachable new spots removed', npr)
# ── 7) 저장 ──
alllv = sorted(net['levels'] + NEWLV, key=lambda l: -l['el'])
net['levels'] = alllv
els = {l['key']: l['el'] for l in alllv}
for k in NEWK:
    l = [q for q in NEWLV if q['key'] == k][0]
    xs = [p[0] for p in net['nodes'][k]] or [0]; zs = [p[1] for p in net['nodes'][k]] or [0]
    for p in PLK.get(k, []):
        b = p['poly'].bounds; xs += [b[0], b[2]]; zs += [b[1], b[3]]
    box = [int(min(xs) - 30), int(min(zs) - 30), int(max(xs) + 30), int(max(zs) + 30)]
    LV[k] = [{'k': 'meta', 'key': k, 'ko': l['ko'], 'jp': l['jp'], 'box': box, 'lat0': net['lat0'], 'lon0': net['lon0'], 'out': False, 'el': l['el'], 'hc': l['hc'], 'btn': l['btn']}]
for k, L in LV.items():
    for r in L:
        if r['k'] == 'meta':
            r['els'] = els
            if k in OLDK:
                xs = [q[0] for q in net['nodes'][k]]; zs = [q[1] for q in net['nodes'][k]]
                for p in PLK.get(k, []):
                    b_ = p['poly'].bounds; xs += [b_[0], b_[2]]; zs += [b_[1], b_[3]]
                bx = r['box']; r['box'] = [int(min(bx[0], min(xs) - 15)), int(min(bx[1], min(zs) - 15)), int(max(bx[2], max(xs) + 15)), int(max(bx[3], max(zs) + 15))]
    L += ADD.get(k, [])
    json.dump(L, open(os.path.join(D, 'lv_%s.json' % k), 'w'), ensure_ascii=False, separators=(',', ':'))
net.setdefault('src3', 'OpenStreetMap © OpenStreetMap contributors (ODbL) — 승강장·선로·개찰 안 보행선')
json.dump(net, open(os.path.join(D, 'net.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('added', {k: collections.Counter(r['k'] for r in v) for k, v in ADD.items()})
for p in PLAT: print(p['op'], p['refs'], p['key'], 'nodes', p['nv'], 'sides', p.get('sides'))
