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
