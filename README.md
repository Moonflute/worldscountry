# World Atlas

[세계 지도 열기](https://moonflute.github.io/worldscountry/) · [세계 전체 보기](https://moonflute.github.io/worldscountry/#world) · [국가 DB (JSON)](public/data/countries.json) · [SQLite 다운로드](https://moonflute.github.io/worldscountry/data/countries.sqlite)

한국어로 250개 국가·지역을 탐색하는 정적 웹 앱입니다. 기본 화면은 대한민국입니다. 검색 결과를 선택하거나 지도에서 나라를 클릭하면 해당 국경이 강조됩니다. 한국어·영어 이름, 현지어, 별칭, 수도, 두 자리와 세 자리 국가 코드를 지원합니다.

- **2D 지도**에서 드래그와 휠, 두 손가락으로 이동·확대할 수 있습니다. **3D 지구본**은 지구 표면에 지형을 투영하며 드래그로 회전합니다.
- **국가 정보**에서 국기를 누르면 현지 명칭과 국제전화, 도메인, 시간대가 표시됩니다. 경제·사회와 지정학 정보 탭에는 통계, 국가 체제, 의회, 지리 정보가 있습니다. 접경 국가를 눌러 이동할 수 있습니다.
- 검색창은 `/`로 열고 화살표와 Enter로 선택합니다. 지도에 초점을 맞춘 뒤 방향키, `+`, `-`, Home을 사용할 수 있습니다. 모바일은 하단 카드를 올리거나 ‘상세 정보 보기’를 누릅니다.
- 검색 및 북마크는 브라우저 안에서 처리합니다. 북마크는 해당 브라우저에 저장되며 계정 간 동기화는 없습니다. `#KOR`, `#FRA`처럼 링크를 공유할 수 있습니다.

## 실행과 배포

Node.js 24와 npm을 사용합니다.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

빌드는 TypeScript 검사 후 Vite 정적 파일과 SQLite DB를 `dist/`에 만듭니다. GitHub Pages에서 배포 소스로 **GitHub Actions**를 선택합니다. [배포 워크플로](.github/workflows/pages.yml)는 PR에서 테스트와 빌드를 수행하고 `main`에 반영하면 사이트를 배포합니다. 상대 경로를 사용하므로 저장소 하위 경로에서도 동작합니다. 운영 서버, API 키, 외부 지도 타일 서비스는 필요하지 않습니다.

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

### 퀴즈로 확장하기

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
- [Natural Earth](https://www.naturalearthdata.com/)의 1:1,000만 Admin 0 Map Units, Populated Places, Natural Earth II 지형 자료를 가공했습니다. 분쟁 지역, 부속 도서, 극소국 경계는 자료의 시점·축척·분류에 따라 실제와 다를 수 있습니다. 국경은 단순화된 두 단계의 TopoJSON으로 제공합니다.
- [flag-icons 7.10.0](https://github.com/lipis/flag-icons) 국기 4:3 SVG는 [MIT](public/flags/LICENSE.txt)로 제공됩니다. 일부 국가에는 [Unsplash](https://unsplash.com/license)에서 받은 사진을 사용했습니다. [사진별 식별자](src/data/photos.json)는 `https://images.unsplash.com/photo-{id}`에 대응합니다. 나머지는 해당 지역의 지형을 표시합니다.
- [프런트엔드 라이브러리와 서체 라이선스](public/third-party.txt)
