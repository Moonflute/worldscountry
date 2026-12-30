# World Atlas

[세계 지도 열기](https://moonflute.github.io/worldscountry/) · [세계 전체 보기](https://moonflute.github.io/worldscountry/#world) · [퀴즈 바로가기](https://moonflute.github.io/worldscountry/#quiz) · [국가 DB (JSON)](public/data/countries.json) · [SQLite 다운로드](https://moonflute.github.io/worldscountry/data/countries.sqlite)

한국어로 250개 국가·지역을 탐색하는 정적 웹 앱입니다. 기본 화면은 대한민국입니다. 검색 결과를 선택하거나 지도에서 나라를 클릭하면 해당 국경이 강조됩니다. 한국어·영어 이름, 현지어, 별칭, 수도, 두 자리와 세 자리 국가 코드를 지원합니다.

- **2D 지도**에서 드래그와 휠, 두 손가락으로 이동·확대할 수 있습니다. **3D 지구본**은 드래그로 회전하고 커서나 두 손가락 사이를 기준으로 확대합니다. 지도 설정에서 배경 지도, 위성 사진, 지명, 위도·경도선을 바꿀 수 있습니다.
- **퀴즈**에서 국기를 보고 나라 맞히기, 수도 고르기, 지도에서 나라 찾기, 혼합 중 하나를 고릅니다. 10문제를 풀고 오답만 다시 풀 수 있습니다. 객관식은 숫자 1~4로도 답할 수 있습니다. 지도에서는 정답을 고를 때까지 지명이 숨겨지며 힌트로 지역을 확인할 수 있습니다.
- **국가 정보**에서 국기를 누르면 현지 명칭과 국제전화, 도메인, 시간대가 표시됩니다. 경제·사회와 지정학 정보 탭에는 통계, 국가 체제, 의회, 지리 정보가 있습니다. 접경 국가를 눌러 이동할 수 있습니다.
- 검색창은 `/`로 열고 화살표와 Enter로 선택합니다. 지도에 초점을 맞춘 뒤 방향키, `+`, `-`, Home을 사용할 수 있고 Enter로 지도 중심의 나라를 선택합니다. 모바일은 하단 카드를 올리거나 ‘상세 정보 보기’를 누릅니다.
- 검색 및 북마크는 브라우저 안에서 처리합니다. 북마크는 해당 브라우저에 저장되며 계정 간 동기화는 없습니다. `#KOR`, `#FRA`처럼 링크를 공유할 수 있습니다.

## 모바일 설치와 오프라인 사용

- Android에서는 Chrome의 메뉴에서 **앱 설치** 또는 **홈 화면에 추가**, iPhone에서는 Safari의 **공유 → 홈 화면에 추가**를 선택합니다. 브라우저에 따라 메뉴 이름이 다를 수 있습니다.
- 앱은 [매니페스트](public/manifest.webmanifest)로 일반·마스커블 아이콘과 세계 퀴즈, 세계 전체 보기 바로가기를 제공합니다. iOS용 180px 아이콘도 포함합니다.
- HTTPS 배포본에서 첫 캐시 저장을 마치면 기본 지도, 지구본, 검색과 퀴즈를 오프라인으로 이용할 수 있습니다. 국기는 DecompressionStream을 지원하는 브라우저에서 한 묶음으로 저장합니다. 사이트 데이터를 지우거나 저장 공간이 부족하면 재접속이 필요할 수 있습니다.
- 서비스 워커는 이 프로젝트 경로에서만 동작합니다. 빌드별 기본 파일, 최근에 본 사진·상세 국경 등 최대 28개를 저장합니다. EOX 타일을 서비스 워커에 따로 저장하지 않습니다. 외부 연결이 끊기면 로컬 지형과 기본 국경을 사용합니다. 업데이트는 이전 앱 탭을 모두 닫고 다시 열 때 적용됩니다.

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
- 지도 이동 중에는 축약 국경을 사용합니다. 이동이 끝나면 화면에 걸친 국경을 그리며 선택 국가와 확대된 주변 국가의 고해상도 TopoJSON을 필요할 때만 받습니다. 최근 18개를 유지합니다.
- 3D는 WebGL 2로 지표면과 확대 타일을 함께 투영합니다. 지원하지 않는 환경에서는 Canvas로 그립니다. 기본 위성 사진은 4,096×2,048이며 화면과 메모리 여건에 따라 8,192×4,096까지 사용합니다.
- 지형과 위성 타일은 화면 해상도와 확대율에 맞게 고릅니다. 한 화면 최대 64개, 동시 요청 5개, 메모리 캐시 96개로 제한합니다. 위성 사진의 촬영 연도, 지도 축척과 서비스 가용성에 따라 실제 보이는 선명도는 달라집니다.
- [상세 경계 생성기](scripts/borders.mjs)는 Mapshaper 0.8.40 CLI가 있는 환경에서 `node scripts/borders.mjs 경로/ne_10m_admin_0_map_units.shp`로 실행합니다. 국경 파일과 [폰트](public/fonts/atlas-kr.woff2), [앱 아이콘](public/icons)은 저장소에 들어 있습니다. 새 한글을 추가했다면 fonttools[woff] 설치 후 `python scripts/subset-font.py`로 서체를 다시 만듭니다. 아이콘은 Inkscape와 ImageMagick이 있는 환경에서 `sh scripts/icons.sh`로 생성할 수 있습니다.

## 나라명 중심 데이터 모델

수정할 원본은 [countries.json](public/data/countries.json) 한 파일입니다. 한국어 대표 이름이 키이며 [타입과 검색 함수](src/data/catalog.ts)가 이 파일을 읽습니다. 국경, 이웃 나라, 퀴즈 정답, 북마크는 안정적인 세 자리 코드로 연결합니다. ISO 3166-1을 따르며 코소보는 관용 코드 XKX를 사용합니다. 명칭이 바뀌면 이전 이름을 `aliases`에 남깁니다.

| 분류 | 필드 | 설명 |
| --- | --- | --- |
| 명칭과 식별자 | `code`, `iso2`, `numericCode`, `wikidataId`, `english`, `officialName`, `nativeNames`, `aliases` | 영어 공식 명칭, 현지어와 검색 별칭 |
| 국기와 생활 | `flag`, `capitals`, `languages`, `currencies`, `callingCodes`, `domains`, `timeZones` | 국기 SVG 경로와 이모지. 복수 수도·행정 중심지와 언어는 배열 |
| 위치와 영토 | `center`, `region`, `subregion`, `areaKm2`, `landlocked`, `borders`, `geography` | 지도 초점은 경도, 위도 순서. 접경 지역은 육상 기준. 해안선은 km, 평균 고도는 m |
| 정치 | `government`, `unMember` | 한국어 체제 분류, 의회, 분류 출처와 기준 시점, 유엔 회원 여부 |
| 인구와 경제 | `population`, `economy` | 인구, 명목 GDP, 1인당 GDP, 실질 성장률, 소비자물가 상승률 |
| 사회 | `society` | 기대수명, 합계출산율, 도시 인구 비율, 인터넷 이용률 |

통계는 `value`, `unit`, `year`, `source`와 선택적 `indicator`를 가집니다. 수치는 원 단위로 저장하며 미국 달러와 퍼센트를 사용합니다. 미수록 값은 `null`로 유지합니다. 250개 항목 중 인구는 243개, 명목 GDP는 219개에 수록했습니다. 유엔 회원국 193개국은 모두 2024년 인구·명목 GDP가 있습니다. 다른 지역과 지표는 기준 연도가 다를 수 있습니다.

### 퀴즈 출제와 확장

[출제 모듈](src/quiz/game.ts)은 유엔 회원국에서 한 라운드의 목표 국가를 중복 없이 뽑습니다. 수도 문제는 한 개의 수도만 있는 국가 중 행정 중심지와 법적 수도가 다른 경우 등을 추가로 제외합니다. 지도 문제는 작은 화면에서 누를 수 있게 면적이 5만 km² 이상인 국가에 한정합니다. 국경을 누르면 같은 국가 코드를 기준으로 채점합니다.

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

[빌드 스크립트](scripts/database.ts)가 JSON에서 `dist/data/countries.sqlite`를 생성합니다. 국기 SVG 본문도 포함하므로 파일 하나로 오프라인에서 사용할 수 있습니다. `countries.name`이 기본 키이고 `code`는 고유 키입니다. 원본 전체는 `countries.record`에 보존합니다. `names`, `capitals`, `borders`, `flags`, `statistics`는 국가 코드로 조인합니다. 값이 없는 통계는 행을 만들지 않습니다.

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
```

데이터를 고친 뒤 `npm test`로 이름·코드 검색, 국기, 국경과 중심점, 양방향 접경 관계, 유엔 회원국 데이터, SQLite 조회를 검사합니다. `dist/`는 빌드할 때 새로 생성됩니다.

## 데이터 출처

- [mledoze/countries 5.1.0](https://github.com/mledoze/countries) 기반의 국가 DB에 한국어 표기, 분류, 별칭과 통계를 보완했습니다. 가공한 국가 데이터베이스는 [ODbL 1.0](public/data/ODbL.txt)으로 제공합니다. [DataHub country-codes](https://github.com/datasets/country-codes)에서 국가 식별자, 전화번호와 시간대 정보를 사용했습니다.
- [World Bank WDI](https://data.worldbank.org/)의 2024년 자료를 우선합니다. 경제·사회 지표는 2020~2024년 중 이용 가능한 마지막 관측치입니다. 각 기록에 지표 코드를 넣었습니다. [세계은행 데이터 이용 조건](https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets)을 따릅니다.
- 세계은행 2024년 명목 GDP 미수록 시 [UNSD National Accounts](https://unstats.un.org/unsd/snaama/downloads)의 당해 가격 미국 달러 GDP와 [IMF DataMapper](https://www.imf.org/external/datamapper/NGDPD@WEO)의 추정치를 사용했습니다. 대만은 IMF의 LP, NGDPD, NGDPDPC를 썼습니다. 일부 1인당 GDP는 같은 연도 명목 GDP를 인구로 나눈 값입니다. 인구는 일부 지역에 한해 Natural Earth 추정치를 사용했습니다.
- [CIA The World Factbook 보존본](https://github.com/factbook/factbook.json/tree/144d6977b2b01ac1cbd220de754c0a005616760b)의 정부 형태와 의회, 지형 관련 항목을 참고했습니다. 2026년 1월 보존 자료의 한국어 요약이며 일부 지역은 행정 지위를 표기했습니다. 현재의 실제 통치 상황과 다를 수 있습니다.
- [Natural Earth](https://www.naturalearthdata.com/)의 1:1,000만 Admin 0 Map Units, Populated Places, Natural Earth II 지형 자료를 가공했습니다. 분쟁 지역, 부속 도서, 극소국 경계는 자료의 시점·축척·분류에 따라 실제와 다를 수 있습니다. 국경은 두 단계의 단순화 자료와 원본 해상도의 국가별 TopoJSON으로 제공합니다.
- [NASA Earth Observatory Blue Marble](https://earthobservatory.nasa.gov/features/BlueMarble) Shaded Relief Bathymetry를 [GIBS](https://nasa-gibs.github.io/gibs-api-docs/)에서 받아 WebP로 가공했습니다.
- [EOX::Maps](https://maps.eox.at/) Terrain · Data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors and [others](https://maps.eox.at/#data), Rendering © [EOX](https://eox.at/).
- [EOxCloudless](https://cloudless.eox.at/) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). WGS84 타일을 지도와 지구본에 맞춰 투영합니다.
- [flag-icons 7.10.0](https://github.com/lipis/flag-icons) 국기 4:3 SVG는 [MIT](public/flags/LICENSE.txt)로 제공됩니다. 일부 국가에는 [Unsplash](https://unsplash.com/license)에서 받은 사진을 사용했습니다. [사진별 식별자](src/data/photos.json)는 `https://images.unsplash.com/photo-{id}`에 대응합니다. 나머지는 해당 지역의 지형을 표시합니다.
- Atlas Sans KR은 Pretendard Variable에서 필요한 한글을 추려 이름을 변경한 OFL 1.1 서체입니다. [프런트엔드 라이브러리와 서체 라이선스](public/third-party.txt)
