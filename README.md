# Jukujuku — 신주쿠역 로드뷰 · AR 길안내

신주쿠역 실내(지하 3층 ~ 4층)를 사람 눈높이로 걷는 3D 로드뷰와, 휴대폰 카메라 위에 길을 그려 주는 AR 길안내 MVP예요.

- `docs/index.html` — 3D 로드뷰 (WebGL)
- `docs/ar.html` — AR 길안내 MVP (카메라·방향 센서는 HTTPS에서만 동작, 컴퓨터에서는 '연습 모드')

GitHub Pages(Settings → Pages → Branch `main`, 폴더 `/docs`)를 켜면 두 페이지가 HTTPS 주소로 열려요.

## 폴더
- `builder/` — 국토교통성 Shapefile을 층별 JSON(`lv_*.json`, `net.json`)으로 바꾸는 Python 코드 (`build3.py`)
- `src/` — 로드뷰(`rv_mesh.js`, `rv_app.js`)와 AR(`ar_app.js`, `ar_template.html`) 원본
- `tools/` — 시험 도구 (`smoke3.js` 로드뷰 논리, `ar_test.js` AR 경로 30개 도착 시험, `rast.c` 오프라인 렌더러)
- `NOTES.md` — 작업 기록

## 다시 만들기
1. 원자료 Shapefile을 받아 풀기: https://www.geospatial.jp/ckan/dataset/mlit-indoor-shinjuku-r2
2. `python3 -I builder/build3.py <shp 폴더> docs`
3. 가게·시설: 도쿄도 자료 zip(https://www.toshiseibi.metro.tokyo.lg.jp/kiban/shinjuku_terminal/pdf/shisetsu_root.zip)을 풀고 `python3 -I builder/facilities.py <풀린 폴더> docs`
4. 한국어 이름: `python3 -I builder/apply_ko.py docs` (사전: `builder/ko_names.json`)
5. 길 끝 표시: `python3 -I builder/path_ends.py docs`
- `builder/zones.py docs` — 벽·기둥·바닥·천장에 구역(JR·자유통로·게이오·오다큐·메트로·서브나드·오에도·바스타) 번호를 붙여 구역별 실제 색과 무늬를 입힘 (path_ends 다음에 실행). 색 근거 사진: `docs/color_sources.json`
6. `cp src/rv_mesh.js src/rv_app.js docs/` 후, AR은 `src/ar_template.html`에 `docs/net.json`과 `src/ar_app.js`를 끼워 `docs/ar.html` 생성

## 자료 출처
出典：国土交通省 高精度測位社会プロジェクト「新宿駅周辺屋内地図データ」（2020年度、https://www.geospatial.jp/ckan/dataset/mlit-indoor-shinjuku-r2）を加工して作成。
가게 이름·표 발매기·ATM·코인로커·AED 등: 東京都都市整備局「新宿駅周辺の施設情報及び施設から目的地への移動ルート情報」（令和5年2月改訂、CC BY 4.0、https://catalog.data.metro.tokyo.lg.jp/dataset/t000008d0000000037）を加工して作成。자료 자체에 '조사 당시 정보라 현재 가게와 다를 수 있다'는 단서가 있어요.

개찰기 3D 모델: 사용자가 Meshy AI로 만든 모델을 줄여서 사용 (`builder/gate_from_glb.py`).

이 저장소의 화면과 자료는 위 자료를 가공한 것이며, 국토교통성이 만든 것이 아닙니다.
층 높이·천장 높이·겉벽 높이는 추정값이에요(계산 방법은 NOTES.md).

### 승강장·개찰 안 (2026-12-21)
- `builder/platforms.py <shp 폴더> docs` — apply_ko 다음, path_ends·zones 앞에 실행. OpenStreetMap(`builder/osm/`, © OpenStreetMap contributors, ODbL)의 승강장·선로·개찰 안 보행선·계단을 가져와 기존 길에 잇고, 지하 승강장 층(P11 −10.5m, P20 −20m, P27 −26.5m, P37 −36.6m)을 만든다. 번선별 목적지(길찾기 '승강장'), 번선 안내판, 서 있는 열차, 승강장 사진 링크(위키미디어 공용)를 넣는다. 근거 목록: `docs/platform_sources.json`
- 확인: `python3 tools/reach.py docs` (모든 번선 목적지에 개찰구 밖에서 갈 수 있는지)
