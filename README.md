# World Atlas · 세계 지리 사전

[세계 지도 열기](https://moonflute.github.io/worldscountry/) · [세계 전체 보기](https://moonflute.github.io/worldscountry/#world) · [퀴즈 바로가기](https://moonflute.github.io/worldscountry/#quiz) · [국가 DB (JSON)](public/data/countries.json) · [SQLite 다운로드](https://moonflute.github.io/worldscountry/data/countries.sqlite)

한국어로 250개 국가·지역을 탐색하는 정적 웹 앱입니다. 기본 화면은 대한민국입니다. 검색 결과를 선택하거나 지도에서 나라를 클릭하면 해당 국경이 강조됩니다. 한국어·영어 이름, 현지어, 별칭, 수도, 두 자리와 세 자리 국가 코드를 지원합니다.

- **2D 지도**에서 드래그와 휠, 두 손가락으로 이동·확대할 수 있습니다. **3D 지구본**은 드래그로 회전하고 커서나 두 손가락 사이를 기준으로 확대합니다. 지도 설정에서 배경 지도, 위성 사진, 지명, 위도·경도선을 바꿀 수 있습니다.
- 나라를 검색하거나 **선택 위치로 돌아가기**를 누르면 화면 크기와 국경 모양에 맞춰 확대합니다. 멀리 떨어진 영토가 있으면 선택 지점 주변의 본토와 섬을 우선합니다. **세계 전체 보기**로 전체 지도를 볼 수 있습니다.
- **퀴즈**에서 대륙과 난이도를 고르고 국기, 수도, 나라 모양, 지도에서 찾기, 두 나라 비교, 숫자 맞히기, 순위 맞히기를 풀어보세요. 제목 옆 국가 수를 누르면 난이도별 나라 목록이 열립니다. ‘섞어서 풀기’는 일곱 유형을 조합합니다. 한 번에 최대 10문제를 풀고 오답만 다시 풀 수 있습니다. 객관식은 숫자 1~4로도 답할 수 있습니다.
- **국가 정보**에서 국기를 누르면 현지 명칭과 국제전화, 도메인, 시간대가 표시됩니다. 경제·사회와 지정학 정보 탭에는 통계, 국가 체제, 의회, 지리 정보가 있습니다. 접경 국가를 눌러 이동할 수 있습니다.
- 검색창은 `/`로 열고 화살표와 Enter로 선택합니다. 지도에 초점을 맞춘 뒤 방향키, `+`, `-`, Home을 사용할 수 있고 Enter로 지도 중심의 나라를 선택합니다. 모바일은 하단 카드를 올리거나 ‘상세 정보 보기’를 누릅니다.
- 검색 및 북마크는 브라우저 안에서 처리합니다. 북마크는 해당 브라우저에 저장되며 계정 간 동기화는 없습니다. `#KOR`, `#FRA`처럼 링크를 공유할 수 있습니다.

## 지도와 시간

[기원전 3000년 문명 지도](https://moonflute.github.io/worldscountry/#bc3000) · [촉한](https://moonflute.github.io/worldscountry/#H230-067) · [475년 백제](https://moonflute.github.io/worldscountry/#475/H400-004) · [고려](https://moonflute.github.io/worldscountry/#H1000-020) · [조선](https://moonflute.github.io/worldscountry/#1592/H1600-005) · [현재 대한민국](https://moonflute.github.io/worldscountry/#KOR)

- 상단 **역사 지도**나 지도 하단 [연도 선택](https://moonflute.github.io/worldscountry/history.html)에서 기원전·서기를 고르고 연도를 입력하거나 막대를 움직인 뒤 **이동**을 누릅니다. 기원전 3000년부터 올해까지 1년 단위로 이동합니다. 하단 연도 양옆의 화살표로 한 해씩 넘기고 **현재**로 돌아올 수 있습니다. 기원전 1년 다음은 서기 1년입니다.
- 연표 왼쪽 **▶**를 누르면 보고 있는 연도에서 다음 국경 변화로 넘어갑니다. 현재 지도에서는 기원전 3000년부터 시작하고, 현재에 도달하면 멈춥니다. 1배속은 초당 한 단계이며 0.5·1·2·4배속을 고를 수 있습니다. 전 세계를 기준으로 국경이 바뀌는 해만 재생하므로 지역에 따라 같은 경계가 여러 단계 이어집니다.
- [474년 백제](https://moonflute.github.io/worldscountry/#474/H400-004)에서 재생하면 475년 한성 함락 전후를 볼 수 있습니다. 2D와 3D 모두 지도 중심과 배율을 유지합니다. 재생 중 지도를 옮기거나 확대하면 그 상태로 계속됩니다. **Ⅱ**를 누르거나 검색을 시작하거나 다른 탭으로 옮기면 일시정지합니다. 브라우저의 뒤로 가기는 재생을 시작한 항목으로 돌아갑니다.
- 지도 하단의 **국경 변화** 또는 **역사 지도 → 국경 변화**에서 [165개 사건](scripts/history/comparisons.json)을 검색하고 지역별로 좁힐 수 있습니다. 사건을 고르면 같은 위치와 배율에서 두 해를 번갈아 봅니다. 점은 비교 지점입니다. 지도에 칠한 색은 그 지점이 속한 영역 전체를 나타내며, 전쟁 중에는 점령 범위를 포함합니다. 지점 이름 옆의 나라를 누르면 그해의 설명을 엽니다.
- [한성 함락](https://moonflute.github.io/worldscountry/#475-border-hanseong) · [베르됭 조약](https://moonflute.github.io/worldscountry/#843-border-verdun) · [임진왜란](https://moonflute.github.io/worldscountry/#1592-border-imjin) · [폴란드 분할 점령](https://moonflute.github.io/worldscountry/#1939-border-poland-war) · [남수단 독립](https://moonflute.github.io/worldscountry/#2011-border-south-sudan)
- 현재 국가의 **기본 정보 → 이 지역의 옛 나라 보기** 또는 **역사 지도 → 지역별 옛 나라**를 열면 그 지역에 있던 옛 나라·문화권을 시대순으로 살펴볼 수 있습니다. 휴대폰에서는 지도의 아래 카드를 눌러 상세 정보를 엽니다. 검색창에서 ‘황허 문명’, ‘로마 제국’, ‘조선’처럼 이름으로도 찾을 수 있습니다.
- **역사의 흐름**에서 229개 주요 연도·사건과 250개 관계를 따라갑니다. ‘웅진 천도’, ‘베르됭 조약’처럼 사건으로도 검색할 수 있습니다. 통일과 분할, 독립과 식민 통치, 문화적 영향 등 관계 유형을 구분합니다. 두 나라의 영역이 겹친다는 사실만으로 법적 계승 관계가 성립하지 않습니다.
- **역사 지도 → 주요 전쟁**에는 186개 전쟁·전역과 563개 장소 기록이 있습니다. 전쟁 이름이나 참가 세력, ‘명량해전’, ‘워털루’, ‘D-Day’ 등으로 검색합니다. 지도 위의 표식을 누르면 교전 세력과 해당 연도의 장소를 확인할 수 있습니다. 설정의 **전쟁 위치**로 표식을 숨길 수 있습니다. 대표 전투·작전 지역을 선별했으며 전선, 점령 범위, 실시간 전황을 나타내지 않습니다.
- [카데시 전투](https://moonflute.github.io/worldscountry/#bc1274-war-kadesh) · [임진왜란](https://moonflute.github.io/worldscountry/#1592-war-imjin) · [워털루](https://moonflute.github.io/worldscountry/#1815-war-napoleon/워털루) · [1942년 세계 대전](https://moonflute.github.io/worldscountry/#1942-war-ww2)처럼 전쟁과 장소를 바로 공유할 수 있습니다. 예전의 [조선 링크](https://moonflute.github.io/worldscountry/#H1500-055)도 유지됩니다.

### 역사 지도를 읽는 법

기원전 3000년부터 연도를 직접 고를 수 있습니다. 세계 지도에 그려지는 선분 집합을 비교하면 [579개 연속 구간](scripts/history/steps.json), 서로 다른 국경선 배치 578개입니다. 예전 국경으로 돌아오면 새 구간이 시작됩니다. 세계 어느 한 지역만 바뀌어도 다음 구간으로 넘어갑니다. 시대별 지도에서 **전체 …개 구간**을 열면 각 구간의 시작 연도로 이동합니다.

[기존 66개 지도](scripts/history/ranges.json)는 배경과 해설의 기준으로 유지합니다. 같은 시기의 여러 영토 변화를 하나의 파일에 묶습니다. 통치 주체가 바뀌고 경계선이 같은 경우까지 포함한 지도 상태는 592개입니다. 여기에 [국명·통치 세력 등 연도 규칙](scripts/history/changes.json)과 [해설](scripts/history/articles.json)이 적용됩니다. 한강 유역은 475년, 551년, 553년에 소속 영역이 바뀝니다. 고려에서 조선으로 넘어갈 때처럼 강역을 이어받은 경우에는 왕조가 바뀌어도 같은 경계선이 유지됩니다.

각 연도의 대표적인 영역을 보여 줍니다. 자료 사이의 공백에는 가까운 시기의 영역을 사용합니다. 고대 국가의 위치, 군대의 일시적 진출과 실제 지배 범위에는 불확실성이 있습니다. 초기 삼국은 기록상의 건국 연대를 따르며 진한·마한 등에 걸친 초기 세력의 강역은 특히 불확실합니다. 1950년 한반도는 9월 초 낙동강 방어선 무렵, 1951~1952년은 전쟁 전 38선을 참고선으로 표시합니다. 우크라이나 내 점령 지역의 마지막 자료는 2022년 말까지입니다. 점령지 표시는 주권의 변경을 뜻하지 않습니다.

유엔 회원국 193개국 모두에서 관련 역사 항목으로 이동할 수 있습니다. 원본에 빠진 싱가포르·모나코·몰디브 등 [작은 지역 17곳](scripts/history/locators.py)은 Natural Earth의 현대 육지 윤곽으로 위치를 표시합니다. 이 경우 지도에 **위치 참고**가 뜨며 SQLite의 `locator` 열에 현재 국가 코드가 들어갑니다. 당시 통치 범위와 영해를 추정하는 데 쓸 수 없습니다. [1963년 싱가포르](https://moonflute.github.io/worldscountry/#1963/H1960-803)에서 연표를 따라 1965년 독립과 독립법 원문으로 이동해 보세요.

옛 나라의 **지도 기준**에서 도형이 어느 시기의 자료인지 확인합니다. 국경과 연대는 근사치이고 자료 공백은 빈 땅을 뜻하지 않습니다. 해설이 없는 항목은 위치와 이웃, 시대 배경을 중심으로 안내합니다. 기원전 3000년의 황허 문명과 중국 삼국시대의 위·촉·오 등은 학습용 개략도입니다. 4대 문명 지도에서 파란 선은 오늘날의 강줄기입니다. [가공 내역과 한계](public/history/README.txt)를 참고하세요.

## 현대 국가 사전과 지표

- 국가·지역 250곳에 지리·역사·경제적 특징을 설명하는 한국어 본문을 제공합니다. 국가 정보의 **세계 순위 표시**를 켜거나 끄면 다음 접속에도 설정이 유지됩니다. 순위는 같은 해 자료가 있는 유엔 회원국 가운데 인구·면적·명목 GDP를 기준으로 계산합니다. 지역별 통화, 언어, 인구 밀도, 정부 형태와 선별한 국제기구·협의체 참여도 확인할 수 있습니다.
- **주제도**에서 2024년 인구, 명목 GDP, 1인당 GDP, 기대수명, 합계출산율, 도시 인구 비율을 선택합니다. 회색 지역은 해당 연도 자료가 없습니다. 일반 지도로 바꾸면 원래의 지형을 다시 표시합니다.
- **지표 추이**는 세계은행 WDI에서 216개 국가·지역의 1960~2020년 5년 간격 자료와 1994년, 2024년 자료를 가져옵니다. 그래프에서 포인터를 옮기거나 좌우 방향키를 누르면 각 관측값을 읽을 수 있습니다. 빈 구간의 선은 관측값을 이은 것입니다. GDP는 당해 가격 미국 달러이므로 물가와 환율의 영향을 받습니다. 국가별 수록 지표와 기간이 다릅니다.
- 역사 지도에서는 1960년 이후 선택한 해와 지역에 일치하는 관측값이 있을 때만 통계를 표시합니다. 당시 영토와 통계 집계 범위가 다를 수 있습니다. 과거 제국의 인구나 GDP를 현재 국가 통계로 채우지 않습니다.

## 퀴즈 도전 모드

- **[정복 지도](https://moonflute.github.io/worldscountry/#conquest)**에서 맞힌 나라가 2D 지도와 3D 지구본에 초록색으로 표시됩니다. 나라를 누르면 정복 여부가 보입니다. ‘남은 나라 도전’은 아직 못 맞힌 나라만 정답으로 출제합니다. 두 나라 비교에서는 수치가 더 큰 정답 국가만 정복합니다.
- **[오늘의 퀴즈](https://moonflute.github.io/worldscountry/#daily)**는 한국 시간 자정마다 바뀌는 공통 10문제입니다. 대륙과 난이도 설정에 관계없이 같은 날짜에 같은 문제와 보기가 나옵니다. 자정 전에 시작한 판은 끝까지 풀 수 있습니다.
- **[서바이벌](https://moonflute.github.io/worldscountry/#survival)**은 선택한 대륙과 난이도로 일곱 유형을 섞어 출제합니다. 맞히면 1점, 틀리거나 건너뛰면 목숨 하나를 잃습니다. 세 번 틀리면 끝납니다.

퀴즈에서 기기에 저장하는 정보는 정복한 나라의 세 자리 코드뿐입니다. 점수, 날짜, 답안 이력은 저장하지 않습니다. 브라우저별로 정복 현황이 다르며 사이트 데이터를 지우면 초기화됩니다.

## 모바일 설치와 오프라인 사용

- Android에서는 Chrome의 메뉴에서 **앱 설치** 또는 **홈 화면에 추가**, iPhone에서는 Safari의 **공유 → 홈 화면에 추가**를 선택합니다. 브라우저에 따라 메뉴 이름이 다를 수 있습니다.
- 앱은 [매니페스트](public/manifest.webmanifest)로 일반·마스커블 아이콘과 세계 퀴즈, 오늘의 퀴즈, 정복 지도, 세계 전체 보기 바로가기를 제공합니다. iOS용 180px 아이콘도 포함합니다.
- HTTPS 배포본에서 첫 캐시 저장을 마치면 기본 지도, 지구본, 검색과 퀴즈를 오프라인으로 이용할 수 있습니다. 국기는 DecompressionStream을 지원하는 브라우저에서 한 묶음으로 저장합니다. 사이트 데이터를 지우거나 저장 공간이 부족하면 재접속이 필요할 수 있습니다.
- 서비스 워커는 이 프로젝트 경로에서만 동작합니다. 빌드별로 기본 파일과 최근에 본 역사 지도 파일 12개, 사진·상세 국경 등 추가 자료 28개를 따로 저장합니다. EOX 타일은 서비스 워커에 저장하지 않습니다. 연결이 끊기면 로컬 지형과 기본 국경을 사용합니다.
- 새 버전이 준비되면 퀴즈 밖에서 **새 버전으로 열기**를 누릅니다. 업데이트 안내가 없는 초기 버전은 새 파일을 모두 받은 뒤 다음 페이지 로드부터 갱신됩니다. 이전 화면이 계속 보이면 인터넷에 연결한 상태에서 [역사 지도 바로가기](https://moonflute.github.io/worldscountry/history.html)를 열 수 있습니다.

## 실행과 배포

Node.js 24와 npm을 사용합니다.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

빌드는 TypeScript 검사 후 Vite 정적 파일과 SQLite DB를 `dist/`에 만듭니다. GitHub Pages에서 배포 소스로 **GitHub Actions**를 선택합니다. [배포 워크플로](.github/workflows/pages.yml)는 PR에서 테스트와 빌드를 수행하고 `main`에 반영하면 사이트를 배포합니다. 상대 경로를 사용하므로 저장소 하위 경로에서도 동작합니다. 별도 서버나 API 키가 필요 없습니다. 지형·위성 확대 시에는 화면에 해당하는 타일의 좌표가 EOX 서버로 전송됩니다.

### 지도 렌더링과 리소스

- 배포용으로 국가·도시·국경 JSON과 국가별 경계 상자를 `data/atlas.pack`에 gzip으로 묶어 자바스크립트와 동시에 내려받습니다. 브라우저에서 압축을 풀 수 없을 때는 개별 JSON을 읽습니다. 국가별 도형은 화면에 들어올 때 처음 변환합니다.
- 첫 화면에 주로 표시되는 한반도와 주변 지역은 Natural Earth II 원본에서 경도 87~155도, 위도 22~50도를 추출해 4,080×1,680 WebP 한 장으로 제공합니다. 확대하면 EOX 타일을 화면에 맞게 요청합니다.
- 2D 지도를 끌 때는 화면보다 넓게 그려 둔 국경과 채색을 이동하고, 지구본은 GPU에 올린 지형을 재사용합니다. 이동 중에는 축약 국경을 사용합니다. 이동이 끝나면 화면에 걸친 국경을 그리며 선택 국가와 확대된 주변 국가의 고해상도 TopoJSON을 필요할 때만 받습니다. 최근 18개를 유지합니다.
- 역사 지도는 현대의 국경과 지명이 섞이지 않게 로컬 지형을 사용합니다. 선택한 시기의 파일만 내려받고, 경계선을 공유하는 도형은 공통 선분을 한 번만 풉니다. 메모리에 최근 3개 파일과 최근 2개 연도의 국가 목록을 유지합니다. 연도를 넘길 때 같은 도형의 2D 경로와 지구본 벡터를 재사용합니다.
- 3D는 WebGL 2로 지표면과 확대 타일을 함께 투영합니다. 지원하지 않는 환경에서는 Canvas로 그립니다. 기본 위성 사진은 4,096×2,048이며 화면과 메모리 여건에 따라 8,192×4,096까지 사용합니다.
- 지형과 위성 타일은 화면 해상도와 확대율에 맞게 고릅니다. 한 화면 최대 64개, 동시 요청 5개, 메모리 캐시 96개로 제한합니다. 위성 사진의 촬영 연도, 지도 축척과 서비스 가용성에 따라 실제 보이는 선명도는 달라집니다.
- [상세 경계 생성기](scripts/borders.mjs)는 Mapshaper 0.8.40 CLI가 있는 환경에서 `node scripts/borders.mjs 경로/ne_10m_admin_0_map_units.shp`로 실행합니다. 국경 파일과 [폰트](public/fonts/atlas-kr.woff2), [앱 아이콘](public/icons)은 저장소에 들어 있습니다. 새 한글을 추가했다면 fonttools[woff] 설치 후 `python scripts/subset-font.py`로 서체를 다시 만듭니다. 아이콘은 Inkscape와 ImageMagick이 있는 환경에서 `sh scripts/icons.sh`로 생성할 수 있습니다.

## 나라명 중심 데이터 모델

국가 정보 원본은 [countries.json](public/data/countries.json)입니다. 한국어 대표 이름이 키이며 [타입과 검색 함수](src/data/catalog.ts)가 이 파일을 읽습니다. 국경, 이웃 나라, 퀴즈 정답, 북마크는 안정적인 세 자리 코드로 연결합니다. ISO 3166-1을 따르며 코소보는 관용 코드 XKX를 사용합니다. 명칭이 바뀌면 이전 이름을 `aliases`에 남깁니다.

| 분류 | 필드 | 설명 |
| --- | --- | --- |
| 명칭과 식별자 | `code`, `iso2`, `numericCode`, `wikidataId`, `english`, `officialName`, `nativeNames`, `aliases` | 영어 공식 명칭, 현지어와 검색 별칭 |
| 국가 해설 | `profile` | 각 나라·지역의 지리와 사회·경제 특징 |
| 국기와 생활 | `flag`, `capitals`, `languages`, `currencies`, `callingCodes`, `domains`, `timeZones` | 국기 SVG 경로와 이모지. 복수 수도·행정 중심지와 언어는 배열 |
| 위치와 영토 | `center`, `region`, `subregion`, `areaKm2`, `landlocked`, `borders`, `geography` | 지도 초점은 경도, 위도 순서. 접경 지역은 육상 기준. 해안선은 km, 평균 고도는 m |
| 정치 | `government`, `unMember` | 한국어 체제 분류, 의회, 분류 출처와 기준 시점, 유엔 회원 여부 |
| 인구와 경제 | `population`, `economy` | 인구, 명목 GDP, 1인당 GDP, 실질 성장률, 소비자물가 상승률 |
| 사회 | `society` | 기대수명, 합계출산율, 도시 인구 비율, 인터넷 이용률 |

통계는 `value`, `unit`, `year`, `source`와 선택적 `indicator`를 가집니다. 수치는 원 단위로 저장하며 미국 달러와 퍼센트를 사용합니다. 미수록 값은 `null`로 유지합니다. 250개 항목 중 인구는 243개, 명목 GDP는 219개에 수록했습니다. 유엔 회원국 193개국은 모두 2024년 인구·명목 GDP가 있습니다. 다른 지역과 지표는 기준 연도가 다를 수 있습니다.

### 퀴즈 출제와 확장

[출제 모듈](src/quiz/game.ts)은 유엔 회원국 193개국에서 한 묶음 안에 정답 국가가 중복되지 않게 문제를 만듭니다. 기본 설정은 전 세계와 전체 난이도입니다. 대륙과 난이도를 고르면 객관식 보기와 비교 상대까지 같은 범위에서 뽑습니다. 중앙아메리카와 카리브해는 북아메리카에 포함합니다. 출제 가능한 국가가 적으면 메뉴에서 실제 문항 수를 알려주고 보기도 줄입니다.

[도전 모드](src/quiz/challenges.ts)는 같은 출제 모듈을 사용합니다. 오늘의 퀴즈는 국가 코드를 정렬하고 한국 날짜로 난수의 초깃값을 정하므로 오프라인에서도 동작합니다. 서바이벌은 최대 10문제씩 만들고 다음 묶음으로 넘어갈 때 점수와 목숨만 이어받습니다. 남은 나라가 한 곳이어도 문제를 풀 수 있도록 오답 보기는 모든 유엔 회원국에서 고릅니다.

[난이도 그룹표](src/data/quiz-groups.json)는 한국어 사용자가 나라 이름을 얼마나 자주 접할지 추정해 정한 초기 분류입니다. 국가·지역 250개를 빠짐없이 한 그룹씩 배정했습니다. 아래 개수는 출제 대상인 유엔 회원국 기준입니다.

| 난이도 | 기준 | 국가 수 | 숫자 맞히기 허용 오차 | 두 나라 비교 시 우선하는 차이 | 예시 |
| --- | --- | ---: | ---: | ---: | --- |
| 하 | 친숙한 나라 | 55 | ±30% | 50% 이상 | 대한민국, 미국, 일본 |
| 중 | 조금 낯선 나라 | 71 | ±20% | 20~40% | 네팔, 가나, 피지 |
| 상 | 생소한 나라 | 67 | ±10% | 10% 이내 | 수리남, 키리바시, 투발루 |

난이도를 바꾸려면 그룹표에서 해당 국가 코드와 한국어 이름 한 쌍을 원하는 그룹으로 옮깁니다. `npm test`로 중복, 누락, 국가명 일치 여부와 필터 조합을 검사합니다. 위 표의 국가 수도 함께 갱신합니다.

- **국기와 수도** 문제는 보기 중 하나를 고릅니다. 수도는 한 곳으로 명확히 답할 수 있는 나라를 사용합니다.
- **나라 모양**은 [오프라인 국경 데이터](public/data/boundaries.json)에서 북쪽이 위로 오게 그립니다. 윤곽을 구분하기 어려운 1,000 km² 미만 국가는 제외하며, 본토가 너무 작아지지 않도록 작은 부속 섬 일부를 생략합니다.
- **지도에서 찾기**는 선택한 대륙을 중심으로 2D 지도나 3D 지구본을 보여줍니다. 답을 고를 때까지 지명을 숨깁니다. 작은 화면을 고려해 5만 km² 이상에서 출제하고, 해당 범위에 대상이 없을 때는 1만 km²까지 넓힙니다.
- **두 나라 비교**는 2024년 인구, 2024년 명목 GDP(미국 달러), 면적(km²) 중 한 항목을 고릅니다. 값이 없거나 기준 연도가 다른 경우와 동률은 제외합니다. 두 나라의 차이는 `(큰 값 − 작은 값) / 큰 값 × 100`으로 계산합니다. 예를 들어 인구가 1,000만 명과 930만 명이면 차이가 7%라서 상 난이도에 적합합니다. 원하는 차이의 조합이 없으면 선택한 범위 안에서 목표 구간과 가장 가까운 쌍을 고릅니다. 전체 난이도에서는 세 구간을 고르게 섞습니다. 답을 고르면 양쪽 수치와 차이를 보여줍니다.
- **순위 맞히기**는 인구·명목 GDP·면적 중 하나의 세계 순위를 네 보기에서 고릅니다. 대륙을 골라도 순위 기준은 지표와 연도가 일치하는 유엔 회원국 전체입니다. 동률 뒤에는 해당 인원만큼 순위를 건너뜁니다. 보기 간격은 하 27~43위, 중 10~19위, 상 2~6위입니다.
- **숫자 맞히기**는 같은 세 항목에서 값을 입력합니다. 기본 단위는 각각 만 명, 억 달러, km²입니다. 소수와 세 자리 쉼표를 쓸 수 있으며 입력창 옆에서 단위를 바꿀 수 있습니다. [채점할 때](src/quiz/metrics.ts)는 원자료로 계산한 `|입력값 − 실제값| / 실제값 × 100`이 허용 오차 이내이면 양쪽 경계를 포함해 정답으로 인정합니다. 전체 난이도에서는 문제에 나온 나라의 그룹에 따라 허용 오차를 정합니다. 문제마다 허용 오차를 표시하고, 채점 후 실제값과 오차율, 정답 범위를 보여줍니다. 혼합 퀴즈와 오답 재도전에도 같은 규칙을 적용합니다.

```ts
import { createCatalog } from "./src/data/catalog";

const db = createCatalog(await (await fetch("./data/countries.json")).json());
const korea = db.byName("한국")!;
const answers = korea.capitals.map(city => city.ko);
const neighbors = db.neighbors(korea).map(country => country.code);
const flagUrl = new URL(korea.flag.svg, document.baseURI);
const top10 = db.ranking(c => c.economy.gdp, 2024, c => c.unMember).slice(0, 10);
```

나라별 추가 설명이나 문제는 별도 파일에서 `countryCode`로 연결할 수 있습니다. 국가 수를 묻는 문제는 대상 범위를 명시합니다. 수도 문제는 복수 수도, 행정 중심지, 분쟁 중인 표기를 검토하고 정답 집합을 정하는 것이 좋습니다.

### SQLite

[빌드 스크립트](scripts/database.ts)가 JSON에서 `dist/data/countries.sqlite`를 생성합니다. 국기 SVG 본문도 포함하므로 파일 하나로 오프라인에서 사용할 수 있습니다. `countries.name`이 기본 키이고 `code`는 고유 키입니다. 원본 전체는 `countries.record`에 보존합니다. `names`, `capitals`, `borders`, `flags`, `statistics`, `quiz_groups`는 국가 코드로 조인합니다. 값이 없는 통계는 행을 만들지 않습니다.

```sql
SELECT c.name, c.government, a.ko AS capital, f.emoji
FROM names AS n
JOIN countries AS c USING (code)
JOIN capitals AS a USING (code)
JOIN flags AS f USING (code)
WHERE n.name = '한국';

SELECT c.name, s.value, s.unit, s.source
FROM statistics AS s JOIN countries AS c USING (code)
WHERE s.metric = 'gdp' AND s.year = 2024 AND c.un_member = 1
ORDER BY s.value DESC LIMIT 10;

SELECT c.name, c.region, q.difficulty
FROM countries AS c JOIN quiz_groups AS q USING (code)
WHERE c.un_member = 1 AND c.region = '아시아' AND q.difficulty = '상';
```

데이터를 고친 뒤 `npm test`로 이름·코드 검색, 국기, 국경과 중심점, 양방향 접경 관계, 유엔 회원국 데이터, SQLite 조회를 검사합니다. `dist/`는 빌드할 때 새로 생성됩니다.

### 시간과 국가의 연결

SQLite 스키마 5는 국가명 기반 테이블을 유지하고 연도별로 화면에 그려지는 영역을 따로 조회할 수 있습니다. 기원전은 음수이고 0년은 없습니다. 양쪽 경계 연도를 포함합니다. `now`는 별도 현대 지도이며 연도는 비워 둡니다. 앱은 올해로 이동하면 이 현대 지도를 엽니다.

| 테이블·뷰 | 역할 |
| --- | --- |
| `atlas_eras`, `atlas_year_ranges`, `atlas_calendar` | 시대와 해설, 지도별 적용 범위와 원본 시점, 연도별 지도 선택 |
| `atlas_entities`, `atlas_versions` | 시점을 잇는 식별자와 현대 코드, 기준 시점별 이름·도형 ID·중심점·통치 세력 |
| `atlas_footprints`, `atlas_changes` | 편집한 도형의 기본 이름과 특정 기간에 적용할 지역별 보정 |
| `atlas_border_frames`, `atlas_border_events` | 화면에 쓰는 연도 구간과 파일, 사건 비교 시점·중심·범위·기준점 |
| `atlas_border_shapes`, `atlas_border_spans` | 한 파일 안의 도형 번호와 그 도형이 적용되는 기간. 같은 도형이 다시 등장하면 적용 기간을 추가 |
| `atlas_borders_by_year` | 해당 연도의 실제 표시 영역. `map_file` 안의 `frames[frame]`과 `variants[variant]`를 사용. `version`은 연결된 해설이 있는 경우의 기준 지도 ID |
| `atlas_by_year` | 선택한 연도에 해당하는 이름·통치 세력·국가 식별자·중심지·본문을 합성하는 뷰 |
| `atlas_events`, `atlas_terms` | 연도·관계 유형·설명이 있는 연결, 검색어와 주제별 도착 시점 |
| `atlas_locations`, `atlas_regions`, `atlas_neighbors` | 위치가 겹치는 영역, 편집한 지역별 독서 경로, 같은 지도의 인접 관계 |
| `atlas_articles`, `atlas_sources` | 기간별 해설과 공통 해설, 사료·유적·해설의 출처 |
| `atlas_article_sources`, `atlas_change_sources`, `atlas_war_sources` | 각 해설·연도 규칙·전쟁과 출처를 연결 |
| `atlas_wars`, `atlas_participants`, `atlas_sites` | 전쟁, 진영별 참가 기간, 전장별 좌표와 표시 기간 |
| `atlas_war_terms`, `atlas_site_terms` | 전쟁 검색어, 전투명과 장소별 별칭 |
| `wdi_series` | 지역 코드, 지표와 관측 연도별 세계은행 수치. 누락값은 저장하지 않음 |

```sql
SELECT year, name, code, map_file, frame, variant
FROM atlas_borders_by_year
WHERE year IN (474, 475) AND name IN ('고구려', '백제')
ORDER BY year, name;

SELECT year, name, entity, center_name, profile, context
FROM atlas_by_year
WHERE year IN (1391, 1392) AND version = 'H1400-115'
ORDER BY year;

SELECT w.title, s.label, s.lon, s.lat
FROM atlas_sites s JOIN atlas_wars w ON w.id = s.war
WHERE 1597 BETWEEN s.from_year AND s.to_year;

SELECT side, name FROM atlas_participants
WHERE war = 'ww2' AND 1942 BETWEEN from_year AND to_year;

SELECT e.year, v.name, v.id, v.profile
FROM atlas_versions v JOIN atlas_eras e USING (era)
WHERE v.entity = 'joseon' ORDER BY e.year;

SELECT year, origin, target, kind, explanation
FROM atlas_events WHERE origin = 'ussr' ORDER BY year, target;

SELECT year, value FROM wdi_series
WHERE code = 'KOR' AND metric = 'population' ORDER BY year;
```

1. [시점 목록](scripts/history/eras.json), [적용 기간](scripts/history/ranges.json)과 [명칭 사전](scripts/history/names.json)을 함께 관리합니다. 기간 행은 시작 연도, 기준 지도 연도, 필요한 경우 원본 연도 순서입니다. Python GDAL과 Mapshaper CLI가 있으면 `python scripts/history/prepare.py`로 동봉한 원본을 다시 변환합니다. 끝에 연도들을 지정하면 해당 지도만 만듭니다.
2. [동일 항목 그룹](scripts/history/continuity.json), [관계](scripts/history/events.json), [주요 연도](scripts/history/moments.json), [지역별 경로](scripts/history/regions.json), [전쟁](scripts/history/wars.json), [출처](scripts/history/references.json)를 편집합니다. 국명이 같아도 연대와 통치 주체를 확인하고 계승 관계를 별도로 지정합니다. `python scripts/history/guide.py`로 연결과 검색 색인을 갱신합니다. [시대별 DB](scripts/temporal.ts)와 [연도별 조회](scripts/chronicle.ts)는 앱과 같은 자료를 사용합니다.
3. 강줄기 참조 자료는 Natural Earth의 `ne_10m_rivers_lake_centerlines.zip`으로 `python scripts/history/rivers.py 파일경로`를 실행해 만듭니다. 경제·사회 추이는 `python scripts/trends.py 다운로드폴더`로 만듭니다. 원본 API 응답을 재사용하며 새로 내려받으려면 빈 폴더를 지정합니다.
4. [Cliopatria 원본 ZIP](https://raw.githubusercontent.com/Seshat-Global-History-Databank/cliopatria/04b4e06bb4cce4f4834a057efbd23d4453619256/cliopatria.geojson.zip)을 내려받습니다. `npm ci` 후 Python 환경에 `shapely==2.2.0`을 설치하고 `python scripts/history/frontiers.py /경로/cliopatria.geojson.zip`을 실행합니다. [변환기](scripts/history/frontiers.py)는 원본 해시를 확인하고 연도별 영역을 정리합니다. 마지막에 400, 1600 등 기준 지도 연도를 붙여 일부만 다시 만들 수 있습니다. [명칭 사전](scripts/history/polities.json)의 순서는 추가 ID에 쓰이므로 새 항목을 맨 뒤에 넣습니다.
5. `node scripts/history/index-borders.mjs`로 중복 선분을 제외한 국경 구간과 검색용 항목을 만듭니다. GitHub Pages 빌드는 저장소에 포함된 결과를 사용합니다.
6. `python scripts/subset-font.py`와 `python scripts/serif.py NotoSerifKR.ttf`로 한글 글리프를 갱신합니다. `npm test`로 검색과 관계, 각 도형의 선택 지점, 수치·누락값, 퀴즈, DB 무결성을 검사하고 `npm run build`를 실행합니다.

## 데이터 출처

- [André Ourednik 외, Historical Basemaps](https://github.com/aourednik/historical-basemaps/tree/2bc211ee968eef5706857a171e68c199ae47c80f)의 역사 지도를 선별·편집한 자료를 [GPL v3](public/history/COPYING.txt)로 제공합니다. [원본 54장](public/history/sources.zip)은 앱 실행 중 다운로드하지 않습니다. 작은 지역의 위치 참고도는 동봉한 `public/detail`의 Natural Earth 지도를 사용합니다.
- James S. Bennett 외, Seshat Global History Databank의 [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/04b4e06bb4cce4f4834a057efbd23d4453619256) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [논문](https://doi.org/10.1038/s41597-025-04516-9)). 국명을 한국어로 편집하고, 중첩을 정리하고, 경계를 단순화한 뒤 사건별 적용 연도와 추정 영역을 보정해 기본도와 결합했습니다. [수정 내역과 자료 해석](public/history/README.txt)
- 옛 나라와 전쟁의 **사료와 참고 자료**에서 『삼국사기』, 『사기』, 헤로도토스의 『역사』, 비문, 조약, 박물관·유적 자료와 현대 연구 해설을 확인할 수 있습니다. 해설은 한국어로 요약했고 사료의 연대와 지명에는 이견이 있을 수 있습니다.
- 역사적 사건을 더 찾아볼 수 있는 자료로 [우리역사넷](https://contents.history.go.kr/), [한국민족문화대백과사전](https://encykorea.aks.ac.kr/), [UN 회원국 이력](https://www.un.org/en/about-us/member-states)을 안내합니다. 사건의 유형과 연결은 편집상의 분류입니다.
- [국제기구·협의체 목록](src/data/organizations.ts)은 G7, G20, EU, NATO, OECD, ASEAN, APEC의 국가·경제권을 선별한 정적 목록입니다. 개별 기구의 회원 정보는 앱의 자료 출처 화면에서 확인할 수 있습니다.
- [Noto Serif KR](https://github.com/google/fonts/tree/main/ofl/notoserifkr)을 부분 추출해 Atlas Serif로 이름을 바꿨습니다. [OFL 1.1](public/fonts/serif-OFL.txt)을 따릅니다.

- [mledoze/countries 5.1.0](https://github.com/mledoze/countries) 기반의 국가 DB에 한국어 표기, 분류, 별칭과 통계를 보완했습니다. 가공한 국가 데이터베이스는 [ODbL 1.0](public/data/ODbL.txt)으로 제공합니다. [DataHub country-codes](https://github.com/datasets/country-codes)에서 국가 식별자, 전화번호와 시간대 정보를 사용했습니다.
- [World Bank WDI](https://data.worldbank.org/)의 2024년 자료를 우선합니다. 경제·사회 지표는 2020~2024년 중 이용 가능한 마지막 관측치입니다. 각 기록에 지표 코드를 넣었습니다. [세계은행 데이터 이용 조건](https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets)을 따릅니다.
- 세계은행 2024년 명목 GDP 미수록 시 [UNSD National Accounts](https://unstats.un.org/unsd/snaama/downloads)의 당해 가격 미국 달러 GDP와 [IMF DataMapper](https://www.imf.org/external/datamapper/NGDPD@WEO)의 추정치를 사용했습니다. 대만은 IMF의 LP, NGDPD, NGDPDPC를 썼습니다. 일부 1인당 GDP는 같은 연도 명목 GDP를 인구로 나눈 값입니다. 인구는 일부 지역에 한해 Natural Earth 추정치를 사용했습니다.
- [CIA The World Factbook 보존본](https://github.com/factbook/factbook.json/tree/144d6977b2b01ac1cbd220de754c0a005616760b)의 정부 형태와 의회, 지형 관련 항목을 참고했습니다. 2026년 1월 보존 자료의 한국어 요약이며 일부 지역은 행정 지위를 표기했습니다. 현재의 실제 통치 상황과 다를 수 있습니다.
- [Natural Earth](https://www.naturalearthdata.com/)의 1:1,000만 Admin 0 Map Units, Populated Places, Natural Earth II 지형 자료를 가공했습니다. 분쟁 지역, 부속 도서, 극소국 경계는 자료의 시점·축척·분류에 따라 실제와 다를 수 있습니다. 국경은 두 단계의 단순화 자료와 원본 해상도의 국가별 TopoJSON으로 제공합니다.
- [NASA Earth Observatory Blue Marble](https://earthobservatory.nasa.gov/features/BlueMarble) Shaded Relief Bathymetry를 [GIBS](https://nasa-gibs.github.io/gibs-api-docs/)에서 받아 WebP로 가공했습니다.
- [EOX::Maps](https://maps.eox.at/) Terrain · Data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors and [others](https://maps.eox.at/#data), Rendering © [EOX](https://eox.at/).
- [EOxCloudless](https://cloudless.eox.at/) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). WGS84 타일을 지도와 지구본에 맞춰 투영합니다.
- [flag-icons 7.10.0](https://github.com/lipis/flag-icons) 국기 4:3 SVG는 [MIT](public/flags/LICENSE.txt)로 제공됩니다. 일부 국가에는 [Unsplash](https://unsplash.com/license)에서 받은 사진을 사용했습니다. [사진별 식별자](src/data/photos.json)는 `https://images.unsplash.com/photo-{id}`에 대응합니다. 사진이 없는 항목은 지도 윤곽을 표시합니다.
- Atlas Sans KR은 Pretendard Variable에서 필요한 한글을 추려 이름을 변경한 OFL 1.1 서체입니다. [프런트엔드 라이브러리와 서체 라이선스](public/third-party.txt)
