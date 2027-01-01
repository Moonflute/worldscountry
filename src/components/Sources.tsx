import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import photos from "../data/photos.json";
import type { Country } from "../data/catalog";

export function Sources({ country, close }: { country?: Country; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const photo = country && photos[country.code as keyof typeof photos];
  const gdp = country?.economy.gdp;
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="source-title"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
    >
      <article>
        <button
          className="round close"
          aria-label="데이터 안내 닫기"
          onClick={() => ref.current?.close()}
        >
          <X size={19} />
        </button>
        <h2 id="source-title">지도 데이터</h2>
        <p>
          역사 지도는{" "}
          <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noreferrer">
            André Ourednik 외, Historical Basemaps
          </a>
          와{" "}
          <a
            href="https://github.com/Seshat-Global-History-Databank/cliopatria"
            target="_blank"
            rel="noreferrer"
          >
            Seshat Global History Databank, Cliopatria
          </a>{" "}
          (
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          )를 한국어로 옮기고, 경계 단순화와 중첩 정리, 사건별 연대 조정 및 일부 영역 보정을 거쳐
          결합했습니다. 각 시기의 대표 경계는 다음 변화까지 이어집니다. 전시의 점령·통제 구역과 법적
          영토는 다를 수 있습니다. 우크라이나의 경우 2022년 말까지의 대표 구도만 표시합니다.
        </p>
        <p>
          영역은 국가·속령·문화권의 대략적인 분포입니다. 빈 곳도 사람이 살던 땅일 수 있습니다. 황허
          문명과 위·촉·오의 영역은 학습용 개략도입니다. 해안선과 강줄기, 배경 지형은 현대의 Natural
          Earth 자료입니다. 싱가포르, 몰디브 등 원본에서 누락된 17곳은 현대의 육지 윤곽으로 위치를
          표시하고 ‘위치 참고’라고 적었습니다.{" "}
          <a href="./history/README.txt" target="_blank" rel="noreferrer">
            가공 내역
          </a>{" "}
          · <a href="./history/COPYING.txt">GPL v3</a> ·{" "}
          <a href="./history/sources.zip" download>
            원자료
          </a>
        </p>
        <p>
          ‘역사의 흐름’은 왕조 교체·통일·분할·독립 등 주요 사건을 연결합니다. 같은 지역을 다스렸다는
          사실만으로 법적 계승을 판단할 수 없습니다.{" "}
          <a href="https://contents.history.go.kr/" target="_blank" rel="noreferrer">
            우리역사넷
          </a>{" "}
          ·{" "}
          <a href="https://www.un.org/en/about-us/member-states" target="_blank" rel="noreferrer">
            유엔 회원국
          </a>{" "}
          ·{" "}
          <a href="./history/guide.json" download>
            변천 자료
          </a>
        </p>
        <p>
          옛 나라와 전쟁의 해설에는 『삼국사기』, 『사기』, 헤로도토스의 『역사』 등 문헌과 유적, 연구
          자료를 연결했습니다. 기록에 따라 연대와 장소가 다를 수 있습니다. 전쟁 표시는 해당 연도의 주요
          참가 세력과 대표 전투·작전 지역을 보여줍니다. 실제 전선과 점령 범위, 실시간 전황은 제공하지
          않습니다.
        </p>
        <p>
          장기 추이는{" "}
          <a
            href="https://databank.worldbank.org/source/world-development-indicators"
            target="_blank"
            rel="noreferrer"
          >
            세계은행 WDI
          </a>
          의 1960~2024년 중 5년 간격과 1994년, 2024년 관측값입니다. 선은 관측값을 잇습니다. 비교 순위는
          같은 연도 자료가 있는 유엔 회원국 기준입니다.
        </p>
        {country && (
          <p>
            <strong>{country.name}</strong>
            {country.population && (
              <>
                <br />
                인구 · {country.population.source} {country.population.year}년
              </>
            )}
            {gdp && (
              <>
                <br />
                명목 GDP · {gdp.source} {gdp.year}년
              </>
            )}
          </p>
        )}
        <h3>경제·사회 통계</h3>
        <p>
          <a
            href="https://data.worldbank.org/indicator/NY.GDP.MKTP.CD"
            target="_blank"
            rel="noreferrer"
          >
            세계은행
          </a>
          의 2024년 통계를 우선 사용했습니다. GDP는 해당 연도 가격의 미국 달러 기준이며, 미수록 지역은{" "}
          <a href="https://unstats.un.org/unsd/snaama/" target="_blank" rel="noreferrer">
            유엔 통계처
          </a>
          와{" "}
          <a href="https://www.imf.org/external/datamapper/NGDPD@WEO" target="_blank" rel="noreferrer">
            IMF
          </a>{" "}
          자료 또는 이전 연도 통계로 보완했습니다.
        </p>
        <p>
          인구는 일부 지역에 한해 Natural Earth와 IMF 추정치를 사용했습니다. 일부 1인당 GDP는 같은
          연도의 GDP를 인구로 나눈 값입니다.
        </p>
        <h3>국가 체제와 지리</h3>
        <p>
          정부 형태와 의회 구성은 2026년 1월{" "}
          <a href="https://github.com/factbook/factbook.json" target="_blank" rel="noreferrer">
            The World Factbook 보존본
          </a>
          을 바탕으로 정리한 분류입니다. 최근 정치 상황과 다를 수 있습니다.
        </p>
        <p>
          <a href="https://github.com/mledoze/countries" target="_blank" rel="noreferrer">
            mledoze/countries
          </a>
          와{" "}
          <a href="https://github.com/datasets/country-codes" target="_blank" rel="noreferrer">
            country-codes
          </a>
          를 기반으로 수도·행정 중심지, 언어와 국경을 정리했습니다. 일부 자치 지역을 별도로 셉니다.
        </p>
        <p>
          주요 국제 기구·협의체는 참여 국가와 경제권을 선별해 표시합니다. 각 기구의 회원 명단에서 확인할
          수 있습니다.
        </p>
        <p>
          {[
            ["G7", "https://www.consilium.europa.eu/en/policies/g7-summit/"],
            ["G20", "https://www.consilium.europa.eu/en/policies/g20-summit/"],
            [
              "유럽연합",
              "https://european-union.europa.eu/principles-countries-history/eu-countries_en",
            ],
            ["NATO", "https://www.nato.int/cps/en/natohq/topics_52044.htm"],
            ["OECD", "https://www.oecd.org/en/about/members-partners.html"],
            ["ASEAN", "https://asean.org/member-states/"],
            ["APEC", "https://www.apec.org/about-us/about-apec/member-economies"],
          ].map(([title, href], i) => (
            <span key={href}>
              {i > 0 && " · "}
              <a href={href} target="_blank" rel="noreferrer">
                {title}
              </a>
            </span>
          ))}
        </p>
        <h3>지도</h3>
        <p>
          <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">
            Natural Earth
          </a>
          의 1:1,000만 경계, 지형, 도시 자료를 사용합니다. 작은 섬과 국경은 축척에 따라 단순화됩니다.
          영토와 지명의 표기는 특정 정치적 입장을 뜻하지 않습니다.
        </p>
        <p>
          지구본과 위성 배경은{" "}
          <a
            href="https://earthobservatory.nasa.gov/features/BlueMarble"
            target="_blank"
            rel="noreferrer"
          >
            NASA Earth Observatory Blue Marble
          </a>
          을
          <a href="https://nasa-gibs.github.io/gibs-api-docs/" target="_blank" rel="noreferrer">
            {" "}
            GIBS
          </a>
          에서 받아 가공했습니다. 확대할 때는{" "}
          <a href="https://maps.eox.at/" target="_blank" rel="noreferrer">
            EOX::Maps
          </a>
          에서 화면에 보이는 타일을 불러옵니다. 촬영 시점과 지도 제작 시점이 다를 수 있습니다.
        </p>
        <p lang="en">
          Terrain · Data ©{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>{" "}
          contributors and{" "}
          <a href="https://maps.eox.at/#data" target="_blank" rel="noreferrer">
            others
          </a>
          . Rendering ©{" "}
          <a href="https://eox.at/" target="_blank" rel="noreferrer">
            EOX
          </a>
          .
          <br />
          <a href="https://cloudless.eox.at/" target="_blank" rel="noreferrer">
            EOxCloudless
          </a>{" "}
          by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016), released under{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          .
        </p>
        <p>
          <a href="./data/countries.json" download>
            국가 DB (JSON)
          </a>
          {import.meta.env.PROD && (
            <>
              {" "}
              ·{" "}
              <a href="./data/countries.sqlite" download>
                SQLite
              </a>
            </>
          )}{" "}
          ·{" "}
          <a href="./data/ODbL.txt" target="_blank" rel="noreferrer">
            ODbL 1.0
          </a>{" "}
          ·{" "}
          <a href="https://flagicons.lipis.dev/" target="_blank" rel="noreferrer">
            flag-icons
          </a>
          {photo && (
            <>
              {" "}
              ·{" "}
              <a href={"https://images.unsplash.com/photo-" + photo} target="_blank" rel="noreferrer">
                Unsplash 사진
              </a>
            </>
          )}
        </p>
      </article>
    </dialog>
  );
}
