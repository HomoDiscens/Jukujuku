"""한국어 이름 사전(ko_names.json)을 net.json에 넣는다. 사용: python3 -I apply_ko.py <docs 폴더>"""
import sys, os, json
d = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__))
ko = json.load(open(os.path.join(here, 'ko_names.json'))); ko.pop('_note', None)
net = json.load(open(os.path.join(d, 'net.json'))); net['ko'] = ko
nclosed = 0
for p in net['poi']:
    if p[0] == 'exit':
        x, z = net['nodes'][p[2]][p[3]][:2]
        for c in ko.get('closed', []):
            if c['n'] == p[1] and (x-c['x'])**2+(z-c['z'])**2 < 15**2: p[0] = 'exitx'; p.append(c['why']); nclosed += 1; break
    if p[0] == 'gate' and p[1] == 'バスタ新宿': p[0] = 'place'
print('closed exits', nclosed)
json.dump(net, open(os.path.join(d, 'net.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
shops = {p[1] for p in net['poi'] if p[0] == 'shop'}
print('shop names without Korean:', sorted(s for s in shops if s not in ko['shop'])[:20])
