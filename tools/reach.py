# 동서 자유통로에서 모든 승강장 목적지까지 거리, 못 가는 새 지점 수
import json,math,heapq,collections,sys
n=json.load(open(sys.argv[1]+'/net.json'))
LEV=[l['key'] for l in n['levels']];G=collections.defaultdict(list);P={}
for k in LEV:
    for i,p in enumerate(n['nodes'][k]):P[(k,i)]=p
    for a,b in n['links'][k]:
        d=math.dist(n['nodes'][k][a][:2],n['nodes'][k][b][:2]);G[(k,a)].append(((k,b),d));G[(k,b)].append(((k,a),d))
for x in n['cross']:
    a=tuple(x['a']);b=tuple(x['b']);d=sum(math.dist(x['p'][i],x['p'][i+1]) for i in range(len(x['p'])-1))+5
    G[a].append((b,d))
    if not x['one']:G[b].append((a,d))
def dij(s):
    D={s:0};h=[(0,s)]
    while h:
        d,u=heapq.heappop(h)
        if d>D[u]:continue
        for v,w in G[u]:
            if d+w<D.get(v,1e18):D[v]=d+w;heapq.heappush(h,(d+w,v))
    return D
s=min((k for k in P if k[0]=='B1'),key=lambda k:math.dist(P[k][:2],(-20,-12)));D=dij(s)
bad=[p[1] for p in n['poi'] if p[0]=='plat' and (p[2],p[3]) not in D]
print('platform destinations',sum(1 for p in n['poi'] if p[0]=='plat'),'unreachable',bad)
new=[k for k in P if str(P[k][2]).startswith('pf:')];un=[k for k in new if k not in D]
print('new nodes',len(new),'unreachable',len(un),collections.Counter(P[k][2].split('|')[0] for k in un).most_common(10))
