"""AI로 만든 개찰구 GLB에서 기계 1대를 떼어 가볍게 줄이고 부위별 색 번호를 붙인다.
사용: python3 -I gate_from_glb.py <입력.glb> <출력.json> [면 수=560]  → 결과를 src/rv_mesh.js의 GATE 상수에 넣음
필요: pip install trimesh fast-simplification"""
import sys, json, collections, numpy as np, trimesh, fast_simplification as fs
src, out = sys.argv[1], sys.argv[2]; tgt = int(sys.argv[3]) if len(sys.argv) > 3 else 560
m = trimesh.load(src, force='mesh'); P = m.split(only_watertight=False)
P = [p for p in P if len(p.faces) > 50000]
g = min(P, key=lambda p: abs(p.bounds.mean(0)[0]))            # 가운데 기계
v = g.vertices.copy(); v -= [(v[:, 0].min()+v[:, 0].max())/2, v[:, 1].min(), (v[:, 2].min()+v[:, 2].max())/2]
v *= 1.0/v[:, 1].max(); v[:, 2] *= 0.8                          # 높이 1.0m, 길이 1.5m
vv, ff = fs.simplify(v.astype(np.float32), g.faces.astype(np.int32), target_reduction=1-tgt/len(g.faces))
t = trimesh.Trimesh(vv, ff, process=True); t.update_faces(t.nondegenerate_faces())
cls = []
for n, (x, y, z) in zip(t.face_normals, t.triangles_center):
    cls.append(4 if (abs(x) > 0.24 and 0.35 < y < 0.9) else 3 if y < 0.07 else 0 if (n[1] > 0.6 and y > 0.8) else 2 if (0.55 < y < 0.68 and abs(n[1]) < 0.5) else 1)
V = (t.triangles.reshape(-1, 3)*1000).round().astype(int).tolist()
json.dump({'v': [a for p in V for a in p], 'c': cls}, open(out, 'w'), separators=(',', ':'))
print(len(t.faces), 'faces', collections.Counter(cls))
