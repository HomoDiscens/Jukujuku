"""벽·기둥·바닥·천장마다 '구역'(색 묶음)을 붙인다.  사용: python3 -I zones.py <docs 폴더>
구역 번호: 0 JR, 1 동서 자유통로, 2 게이오 역, 3 게이오 몰, 4 오다큐 에이스, 5 루미네, 6 메트로 프롬나드, 7 서브나드, 8 오에도선, 9 바스타·남쪽 신관
근거: 위키미디어 공용의 역 사진(구역별)에서 뽑은 색과 재질. 목록은 docs/color_sources.json"""
import sys, os, json, math, re
import numpy as np
D = sys.argv[1]
net = json.load(open(os.path.join(D, 'net.json')))
KEIO = re.compile(r'広場口|新都心口|京王新線口|京王西口|京王百貨店口|JR中央西口|ＪＲ中央西口|ルミネ口')
def node_zone(k, p, ex):
    zn = p[2] or ''
    x, z = p[0], p[1]
    if k == 'B3': return 8
    if k in ('3F', '4F'): return 9
    if k == '2F': return 9 if re.search(r'新南口改札|ミライナタワー口改札', zn) else 0
    if k == '1F': return 0
    if k == 'B2':
        if re.search(r'西改札|東改札', zn): return 6
        if ex:
            d, n = min(((math.hypot(x-a, z-b), n) for a, b, n in ex), key=lambda t: t[0])
            if d < 90: return 7 if n.isdigit() else 6
        return 6
    # B1
    if -80 < x < 40 and -26 < z < 4: return 1
    if zn == '小田急エース': return 4
    if zn == '京王モール': return 3
    if KEIO.search(zn): return 2
    if zn in ('ルミネエスト新宿', 'ルミネ新宿'): return 5
    if '大江戸' in zn: return 8
    if zn in ('新宿駅',) or re.search(r'西改札|中央西改札|西口地下改札', zn): return 0
    return -1   # 이름 없음: 가까운 이름 있는 지점을 따름
stat = {}
for k in [l['key'] for l in net['levels']]:
    N = net['nodes'][k]
    ex = [(net['nodes'][p[2]][p[3]][0], net['nodes'][p[2]][p[3]][1], p[1]) for p in net['poi'] if p[0] in ('exit', 'exitx') and p[2] == k]
    zs = [node_zone(k, p, ex) for p in N]
    P = np.array([[p[0], p[1]] for p in N]); Z = np.array(zs)
    named = Z >= 0
    for i in np.where(~named)[0]:   # 이름 없는 지점은 60m 안의 가장 가까운 구역, 없으면 JR
        if named.any():
            d = np.hypot(P[named, 0]-P[i, 0], P[named, 1]-P[i, 1]); j = int(np.argmin(d))
            zs[i] = int(Z[named][j]) if d[j] < 60 else 0
        else: zs[i] = 0
    Z = np.array(zs)
    def zone_at(x, z):
        d = np.hypot(P[:, 0]-x, P[:, 1]-z); return int(Z[int(np.argmin(d))])
    path = os.path.join(D, 'lv_%s.json' % k); L = json.load(open(path))
    for r in L:
        if r['k'] in ('fl', 'gf', 'ce', 'fo'): q = r['r']; r['z'] = zone_at((q[0]+q[2])/2, (q[1]+q[3])/2)
        elif r['k'] == 'wall': w = r['w']; r['z'] = zone_at((w[0]+w[2])/2, (w[1]+w[3])/2)
        elif r['k'] == 'col': p = r['p']; r['z'] = zone_at(sum(p[0::2])/(len(p)//2), sum(p[1::2])/(len(p)//2))
        else: continue
        stat[(k, r['z'])] = stat.get((k, r['z']), 0)+1
    json.dump(L, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(sorted(stat.items()))
