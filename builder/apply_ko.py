"""한국어 이름 사전(ko_names.json)을 net.json에 넣는다. 사용: python3 -I apply_ko.py <docs 폴더>"""
import sys, os, json
d = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__))
ko = json.load(open(os.path.join(here, 'ko_names.json'))); ko.pop('_note', None)
net = json.load(open(os.path.join(d, 'net.json'))); net['ko'] = ko
json.dump(net, open(os.path.join(d, 'net.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
shops = {p[1] for p in net['poi'] if p[0] == 'shop'}
print('shop names without Korean:', sorted(s for s in shops if s not in ko['shop'])[:20])
