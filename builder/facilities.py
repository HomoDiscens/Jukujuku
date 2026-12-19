"""도쿄도 신주쿠역 시설 자료(가게·화장실·안내소·매표소·표 발매기·ATM·코인로커·AED 등)를
로드뷰 층 파일(lv_*.json)과 길 그래프(net.json)에 붙인다.  사용: python3 -I facilities.py <도쿄도 자료 폴더> <docs 폴더>"""
import sys, os, json, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tmg_common as T, tmg_map as TM
SRC, OUT = sys.argv[1], sys.argv[2]
net = json.load(open(os.path.join(OUT, 'net.json')))
NEWT = {'shop','tmach','tofc','info2','atm','locker','aed','baby','bus','rest','wc2'}
net['poi'] = [p for p in net['poi'] if p[0] not in NEWT]
M = TM.Mapper(net)
def pip(x, z, p):
    n = len(p)//2; c = False; j = n-1
    for i in range(n):
        xi, zi, xj, zj = p[2*i], p[2*i+1], p[2*j], p[2*j+1]
        if (zi > z) != (zj > z) and x < (xj-xi)*(z-zi)/(zj-zi+1e-12)+xi: c = not c
        j = i
    return c
GENERIC = re.compile(r'^(Unit\S*|Shop|unit|ShopB?\d*|-|\d+|[A-Z]?\d+[A-Z]?)$')
def name_of(f):
    for e in f['ent']:
        if e['ja'] and not GENERIC.match(e['ja']): return e['ja'], e['cat'], e['hours']
    n = f['p'].get('display_name', '')
    if n and not GENERIC.match(n): return n, '', ''
    return '', '', ''
def kind(f, nm, cat):
    p = f['p']; s = nm + ' ' + p.get('display_name', '')
    if p.get('safety') or 'AED' in s: return 'aed'
    if p.get('service') == 'atm' or re.search(r'ATM', s): return 'atm'
    if p.get('service') == 'locker' or 'ロッカー' in s: return 'locker'
    if re.search(r'ベビーカー|オムツ', s): return 'baby'
    if 'ticketmachine' in str(p.get('class', '')).replace(' ', '') or re.search(r'券売機|精算機|精算所|清算所|adjustment', s, re.I): return 'tmach'
    if re.search(r'みどりの窓口|きっぷ売場|きっぷうりば|定期券|ticketoffice|TicketOffice|特急券', s): return 'tofc'
    if p.get('use') == 'information' or re.search(r'インフォメーション|Information|案内所|InfoSpace', s): return 'info2'
    if p.get('facility') in ('bathroom','universalaccesstoilet') or re.search(r'トイレ|Toilet|toilet', s): return 'wc2'
    if '休憩所' in s: return 'rest'
    if p.get('object') is not None or ('object' in p and f['lv'] == '4F'):
        if re.match(r'^[A-D]\d{1,2}$', p.get('display_name', '')): return 'bus'
    if p.get('facility') == 'unit' and nm: return 'shop'
    return None
LV = {}
for k in [l['key'] for l in net['levels']]:
    LV[k] = json.load(open(os.path.join(OUT, 'lv_%s.json' % k)))
    LV[k] = [r for r in LV[k] if r['k'] != 'tf']
    for r in LV[k]:
        if r['k'] == 'room' and r.get('nsrc') == 'tmg': r['n'] = ''; r.pop('nsrc', None); r.pop('cat', None)
stat = collections.Counter(); seen = set(); wcpos = collections.defaultdict(list)
for p in net['poi']:
    if p[0] in ('wc','wcm','wcf','wcx'): wcpos[p[2]].append(net['nodes'][p[2]][p[3]][:2])
def floors(L):
    return [r['r'] for r in L if r['k'] in ('fl','fo','gf','gd')]
FLOORS = {k: floors(L) for k, L in LV.items()}
def onfloor(lv, x, z, m=1.0):
    return any(r[0]-m <= x <= r[2]+m and r[1]-m <= z <= r[3]+m for r in FLOORS[lv])
kept = collections.defaultdict(list)
FEATS = T.load(SRC)
FEATS.sort(key=lambda f: 1 if 'General' in f['p'].get('display_name', '') else 0)   # 이름 있는 ATM을 먼저
for f in FEATS:
    nm, cat, hours = name_of(f); t = kind(f, nm, cat)
    if not t: continue
    if 'B1F' in nm and f['lv'] == '1F': f['lv'] = 'B1F'    # 이름에 B1F가 붙은 점포는 지하 1층
    x, z, b = M.place(f, maxd=14 if t == 'shop' else 12)
    if not b: stat['drop_'+t] += 1; continue
    lv, ni, d = b
    if t != 'shop' and any(q[0] == t and (q[1]-x)**2+(q[2]-z)**2 < (9 if t == 'atm' else 4) for q in kept[lv]): stat['dup_'+t] += 1; continue   # 같은 기계 중복
    kept[lv].append((t, x, z))
    if t == 'wc2':
        if any((x-a)**2+(z-c)**2 < 100 for a, c in wcpos[lv]): continue
        nm = '多目的トイレ' if ('多目的' in nm or 'Universal' in f['p'].get('display_name', '')) else (nm or 'トイレ')
    if t == 'bus': nm = f['p'].get('display_name', '')
    key = (t, nm, lv, round(x), round(z))
    if key in seen: continue
    seen.add(key)
    room = None
    if t in ('shop', 'tofc', 'info2'):
        for r in LV[lv]:
            if r['k'] == 'room' and r['c'] in ('B001','B002','B003','B005','B006') and pip(x, z, r['p']): room = r; break
    if room is not None and t == 'shop' and not room.get('n'):
        room['n'] = nm; room['nsrc'] = 'tmg'; room['cat'] = cat
    elif room is not None and t == 'shop':
        pass
    elif t == 'shop' and not onfloor(lv, x, z):
        pass   # 바닥 없는 곳의 가게 간판은 그리지 않음(목록에는 남김)
    else:
        if not onfloor(lv, x, z):   # 바닥 밖이면 가까운 보행 지점 쪽으로 붙임
            nx0, nz0 = net['nodes'][lv][ni][:2]; x, z = nx0+(x-nx0)*0.25, nz0+(z-nz0)*0.25
        nx_, nz_ = net['nodes'][lv][ni][0]-x, net['nodes'][lv][ni][1]-z; dl = (nx_*nx_+nz_*nz_)**0.5
        fx, fz = (nx_/dl, nz_/dl) if dl > 0.3 else (0.0, 1.0)
        LV[lv].append({'k': 'tf', 't': t, 'n': nm, 'x': round(x, 2), 'z': round(z, 2), 'fx': round(fx, 3), 'fz': round(fz, 3)})
    if t != 'shop' or nm:
        net['poi'].append([t, nm, lv, ni]); stat[t] += 1
for k, L in LV.items():
    json.dump(L, open(os.path.join(OUT, 'lv_%s.json' % k), 'w'), ensure_ascii=False, separators=(',', ':'))
net['src2'] = '東京都「新宿駅周辺の施設情報及び施設から目的地への移動ルート情報」(令和5年2月改訂)'
json.dump(net, open(os.path.join(OUT, 'net.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(dict(stat))
