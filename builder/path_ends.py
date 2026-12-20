"""길이 끝나는 곳(막다른 끝)마다 '왜 끝나는지'를 붙인다: 다른 층 연결 / 개찰 안(승강장 없음) / 건물·가게 입구 / 지도 범위 끝 / 자료 끝.
층 파일(lv_*.json)에 'end' 기록을, net.json에 'ends' 목록을 넣는다.  사용: python3 -I path_ends.py <docs 폴더>"""
import sys, os, json, math, collections
D = sys.argv[1]
net = json.load(open(os.path.join(D, 'net.json')))
KO = net.get('ko', {}); SHOP = KO.get('shop', {})
LV = [l['key'] for l in net['levels']]; EL = {l['key']: l.get('el', 0) for l in net['levels']}
CX0, CZ0, RCUT = -55.0, 79.3, 250.0
TT = {6: '계단', 5: '에스컬레이터', 4: '엘리베이터', 1: '경사로'}
cross = collections.defaultdict(list)
for c in net['cross']:
    a, b = tuple(c['a']), tuple(c['b'])
    cross[a].append((c['t'], b[0])); cross[b].append((c['t'], a[0]))
exits = {(p[2], p[3]) for p in net['poi'] if p[0] in ('exit', 'exitx')}
def dseg(x, z, p):
    best = 99
    for j in range(0, len(p), 2):
        x0, z0, x1, z1 = p[j], p[j+1], p[(j+2) % len(p)], p[(j+3) % len(p)]
        vx, vz = x1-x0, z1-z0; L2 = vx*vx+vz*vz or 1e-9
        t = max(0, min(1, ((x-x0)*vx+(z-z0)*vz)/L2)); best = min(best, math.hypot(x0+vx*t-x, z0+vz*t-z))
    return best
ENDS = []; stat = collections.Counter()
for k in LV:
    path = os.path.join(D, 'lv_%s.json' % k); L = [r for r in json.load(open(path)) if r['k'] != 'end']
    rooms = [r for r in L if r['k'] == 'room']
    gates = [r['o'] for r in L if r['k'] == 'open' and r['o'][4]]
    N = net['nodes'][k]; adj = collections.defaultdict(list)
    for a, b in net['links'][k]: adj[a].append(b); adj[b].append(a)
    for i, p in enumerate(N):
        if len(adj[i]) > 1 or (k, i) in exits: continue
        x, z = p[0], p[1]
        if adj[i]:
            q = N[adj[i][0]]; dx, dz = x-q[0], z-q[1]; dl = math.hypot(dx, dz) or 1; fx, fz = dx/dl, dz/dl
        else: fx, fz = 0.0, -1.0
        if (k, i) in cross:
            t, to = cross[(k, i)][0]; up = EL.get(to, 0) > EL.get(k, 0)
            kind, lb = 'x', '%s %s %s' % (TT.get(t, '통로'), '↑' if up else '↓', to)
        elif len(p) > 4 and p[4]:
            kind, lb = 'g', '개찰 안 · 승강장 자료 없음'
        elif any(math.hypot(x-(o[0]+o[2])/2, z-(o[1]+o[3])/2) < 8 for o in gates):
            kind, lb = 'g', '개찰구 너머 · 승강장 자료 없음'
        else:
            near = min(((dseg(x, z, r['p']), r) for r in rooms), key=lambda t: t[0], default=(99, None))
            if near[0] < 3:
                n = near[1].get('n') or ''
                nm = (SHOP.get(n) or [n])[0] if n else ''
                kind, lb = 'b', (nm+' 입구' if nm else '건물 입구 · 안쪽 자료 없음')
            elif k == '1F' and math.hypot(x-CX0, z-CZ0) > RCUT-25:
                kind, lb = 'e', '지도 범위 끝 (역에서 250m)'
            else:
                kind, lb = 'd', '길 자료 끝 (2020년 조사)'
        stat[kind] += 1
        L.append({'k': 'end', 't': kind, 'lb': lb, 'x': round(x, 2), 'z': round(z, 2), 'fx': round(fx, 3), 'fz': round(fz, 3)})
        ENDS.append([k, i, kind, lb])
    json.dump(L, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
net['ends'] = ENDS
json.dump(net, open(os.path.join(D, 'net.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('ends', dict(stat))
