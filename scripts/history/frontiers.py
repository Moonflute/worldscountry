"""Compile offline territorial states; no spatial operations on the user's device.

python -m pip install shapely==2.2.0
python scripts/history/frontiers.py /tmp/cliopatria.geojson.zip
Use the pinned Cliopatria archive below, not a moving branch. For a partial
rebuild append one or more reference years. Run npm ci before compilation.
"""

import hashlib
import json
import math
import os
import subprocess
import sys
import tempfile
import zipfile
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import shapely as s
from shapely.geometry import Polygon, MultiPolygon, Point, shape, box, mapping
from shapely.ops import polylabel

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
HISTORY = ROOT / "public/history"
OUTPUT = HISTORY / "borders"
SOURCE = (
    "https://raw.githubusercontent.com/Seshat-Global-History-Databank/"
    "cliopatria/04b4e06bb4cce4f4834a057efbd23d4453619256/cliopatria.geojson.zip"
)
DIGEST = "20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003"


def read(file):
    return json.loads(file.read_text())


periods = read(HERE / "ranges.json")
rules = read(HERE / "changes.json")
labels = read(HERE / "polities.json")
# Append new translations at the end of polities.json. Keep the separate
# ID block for edited names. Inserting a new date into a book must not
# renumber unrelated historical links that have already been shared.
custom_names = [
    "네덜란드령 뉴기니",
    "도요토미 정권",
    "러시아 점령기 바르샤바 공국",
    "마케도니아 왕국",
    "무주",
    "손권 세력",
    "수 말기 잔여 세력",
    "알렉산드로스의 후계 세력",
    "영국령 말라야",
    "영국령 북보르네오와 사라왁",
    "유고슬라비아 연방 공화국",
    "유엔 관리하의 코소보",
    "유엔 임시 통치령 서뉴기니",
    "잉글랜드 의회파",
    "잠무 카슈미르 번왕국",
    "카자르 세력",
    "키프로스 북부",
    "통일 과도기 베트남",
    "한 왕실 재건기",
    "후고구려",
    "러시아 점령하의 크림반도",
    "돈바스 분리 세력 통제지",
    "우크라이나 동·남부 점령지",
]
identifiers = {name: i for i, name in enumerate(labels.values(), 2000)}
identifiers.update({name: i for i, name in enumerate(custom_names, 5000)})
points = {row["code"]: Point(row["center"]) for row in read(ROOT / "public/data/countries.json").values()}
point_codes = list(points)
point_tree = s.STRtree(list(points.values()))
sources = defaultdict(list)
years = set()
empty = Polygon()


def pieces(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    if g.geom_type == "MultiPolygon":
        return list(g.geoms)
    if g.geom_type == "GeometryCollection":
        return [p for m in g.geoms for p in pieces(m)]
    return []


def clean(g):
    if not g.is_valid:
        g = g.buffer(0)
    if g.geom_type in ("MultiPolygon", "Polygon"):
        return g
    return MultiPolygon(pieces(g))


def load(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected " + SOURCE)
    with zipfile.ZipFile(archive) as reader:
        for line in reader.open("cliopatria.geojson"):
            if not line.startswith(b'{ "type": "Feature",'):
                continue
            feature = json.loads(line.rstrip().rstrip(b","))
            props = feature["properties"]
            name = props["Name"]
            # Parenthesized groups duplicate their members. RELATION polygons
            # can overlap and do not represent additional territorial control.
            if props["Type"] != "POLITY" or name.startswith("("):
                continue
            assert name in labels, name
            a, b = props["FromYear"], props["ToYear"]
            g = clean(shape(feature["geometry"]))
            if not g.is_empty:
                sources[name].append((a, b, g))
                years.update((a, b + 1))
    assert len(sources) >= 1500
    for data in sources.values():
        data.sort(key=lambda v: v[0])


@lru_cache(maxsize=12)
def background(key):
    data = read(HISTORY / f"{key}.json")
    sx, sy = data["transform"]["scale"]
    bx, by = data["transform"]["translate"]
    lines = []
    for arc in data["arcs"]:
        x = y = 0
        line = []
        for dx, dy in arc:
            x += dx
            y += dy
            line.append((x * sx + bx, y * sy + by))
        lines.append(line)

    def ring(indexes):
        path = []
        for i in indexes:
            segment = lines[i] if i >= 0 else lines[~i][::-1]
            path.extend(segment if not path else segment[1:])
        return path

    shapes = {}
    for item in data["objects"]["countries"]["geometries"]:
        rings = item["arcs"]
        if item["type"] == "Polygon":
            rings = [rings]
        shapes[item["id"]] = clean(
            MultiPolygon([Polygon(ring(r[0]), [ring(h) for h in r[1:]]) for r in rings])
        )
    return data["entries"], shapes


def base(key, name):
    entries, shapes = background(key)
    return next(shapes[i] for i, row in entries.items() if row["name"] == name)


def source(name, year):
    return next((g for a, b, g in sources[name] if a <= year <= b), empty)


# Snap a whole regional group together, never interpolate two unrelated coastlines.
# Negative direction delays the first available sample until the actual transition.
SHIFT = [
    (-202, -197, "Kingdom of Numidia|Carthage"),
    (-146, -144, "Carthage|Roman Republic|Kingdom of Numidia"),
    (-108, -91, "Gojoseon|Korean Jin|Han Dynasty|Mahan confederacy|Jinhan|Byeonhan confederacy|Dongye"),
    (-37, -36, "Goguryeo"),
    (-30, -27, "Ptolemaic Kingdom|Roman Empire"),
    (9, 6, "Xin Dynasty|Han Dynasty"),
    (25, 30, "Xin Dynasty|Han Dynasty"),
    (220, 238, "Han Dynasty|Shu Han|Eastern Wu|Cao Wei|Xianbei|Goguryeo"),
    (260, 261, "Gallic Empire|Roman Empire"),
    (280, 283, "Western Jin|Eastern Wu"),
    (475, 476, "Baekje|Goguryeo"),
    (553, 555, "Baekje|Goguryeo|Silla"),
    (562, 567, "Silla|Kaya confederacy|Baekje"),
    (581, 587, "Sui Dynasty|Northern Zhou|Northern Qi"),
    (589, 592, "Sui Dynasty|Chen Dynasty|Later Western Liang"),
    (618, 623, "Tang Dynasty|Sui Dynasty|Gao Kaidao"),
    (660, 661, "Silla|Tang Dynasty|Baekje"),
    (668, 674, "Silla|Goguryeo|Tang Dynasty"),
    (676, 682, "Silla|Unified Silla|Tang Dynasty|Goguryeo"),
    (698, 705, "Balhae|Tang Dynasty"),
    (843, 850, "Kingdom of the Franks|West Franks|East Franks|Lotharingia|Carolingian Empire|Aquitaine"),
    (900, 892, "Hubaekje|Unified Silla"),
    (901, 911, "Taebong|Unified Silla|Hubaekje"),
    (951, 960, "Later Han|Later Zhou"),
    (918, 922, "Goryeo|Taebong"),
    (1127, 1126, "Great Jin|Liao Dynasty|Northern Song|Southern Song"),
    (
        1204,
        1206,
        "Byzantine Empire|Nicaean Empire|Latin Empire|Empire of Trebizond|Despotate of Epirus|Kingdom of Thessalonica",
    ),
    (1234, 1236, "Great Jin|Mongol Empire"),
    (1261, 1260, "Byzantine Empire|Latin Empire|Nicaean Empire"),
    (1368, 1375, "Yuan Dynasty|Ming Dynasty|Northern Yuan"),
    (1392, 1395, "Joseon|Goryeo"),
    (1428, 1429, "Aztec Triple Alliance|Tenochtitlan"),
    (1438, 1440, "Inca Empire|Cuzco"),
    (1443, 1440, "Ming Dynasty|Joseon"),
    (1521, 1521, "Aztec Triple Alliance"),
    (1533, 1540, "Inca Empire|Spanish Empire"),
    (1603, 1602, "Tokugawa Shogunate|Warring States Japan"),
    (1644, 1645, "Ming Dynasty|Qing Dynasty|Southern Ming|Later Jin Dynasty|Shun Dynasty"),
    (1701, 1702, "Brandenburg-Prussia|Kingdom of Prussia"),
    (1793, 1792, "Russian Empire|Polish-Lithuanian Commonwealth|Kingdom of Prussia"),
    (1795, 1794, "Russian Empire|Polish-Lithuanian Commonwealth|Kingdom of Prussia|Habsburg Monarchy"),
    (1807, 1809, "Duchy of Warsaw"),
    (1809, 1811, "Duchy of Warsaw"),
    (1858, 1859, "Mughal Empire|British East India Company|British Raj"),
    (1804, 1805, "First French Empire|French Consulate"),
    (1867, 1868, "North German Confederation|German Confederation|Kingdom of Prussia|Russian Empire"),
    (1897, 1898, "Korean Empire|Joseon"),
    (1910, 1911, "Empire of Japan|Korean Empire"),
    (1914, 1915, "Kingdom of Belgium|German Empire|French Third Republic"),
    (
        1918,
        1919,
        "Kingdom of Belgium|Austria-Hungary|Kingdom of Yugoslavia|Czechoslovakia|Republic of Austria|Hungary|Second Polish Republic|German Empire|Romania|Kingdom of Romania",
    ),
    (1923, 1924, "Ottoman Empire|Republic of Turkey"),
    (1933, 1936, "Weimar Republic|Nazi Germany"),
    (1937, 1938, "Republic of China|Empire of Japan|Communist Party of China"),
]
shifts = defaultdict(list)
for when, at, names in SHIFT:
    for name in names.split("|"):
        shifts[name].append((when, at))


def nominal(name, year):
    for when, at in shifts.get(name, ()):
        if when <= year < at:
            return at
        if at <= year < when:
            return at - 1
    return year


def select(year):
    # The later Clio series aggregates colonial and dependency units and
    # includes contemporary contested claims. Preserve the atlas' separate
    # country records and use targeted changes after World War II.
    result = {}
    if year < 1945:
        for name, samples in sources.items():
            t = nominal(name, year)
            if samples[0][0] <= t <= samples[-1][1]:
                g = source(name, t)
                if not g.is_empty:
                    result[name] = g
    return result


def remove(data, *names):
    for n in names:
        data.pop(n, None)


def combine(data, main, *names):
    values = [data.pop(n) for n in (main, *names) if n in data]
    if values:
        data[main] = s.union_all(values)


def assign(data, name, g):
    if not g.is_empty:
        data[name] = g


def postwar(y, key, data, titles, priority, suppressed):
    # Boundaries are sampled, not necessarily those on 1 January. Keep
    # separate areas for occupation or military control, not annexations.
    def put(name, g, ko=None, order=-5):
        if not g.is_empty:
            data[name] = clean(g)
            priority[name] = order
            if ko:
                titles[name] = ko

    def take(name, t, ko=None, order=-5):
        put(name, source(name, t), ko, order)

    if 1947 <= y <= 1948:
        # Accession of the princely states and the first Kashmir war.
        if y == 1947:
            take("Hyderabad State", 1947)
            take("Kashmir and Jammu", 1947, "잠무 카슈미르 번왕국")
        take("Republic of India", y, "인도")
        take("Islamic Republic of Pakistan", y, "파키스탄")
    if 1945 <= y <= 1953:
        # The 1945 base calls Dutch New Guinea Guiana in error.
        suppressed.add("네덜란드령 기아나")
        put("Netherlands New Guinea", base(key, "네덜란드령 기아나"), "네덜란드령 뉴기니")
    if 1954 <= y < 1963:
        west = base(1949, "네덜란드령 기아나")
        put(
            "Netherlands New Guinea" if y < 1962 else "UNTEA",
            west,
            "네덜란드령 뉴기니" if y < 1962 else "유엔 임시 통치령 서뉴기니",
        )
        # Keep Malaya and the British territories on Borneo separate until
        # the formation of Malaysia in September 1963.
        malaya = base(1960, "말라야 일대")
        borneo = s.union_all([p for p in pieces(malaya) if p.centroid.x > 108])
        put("British Borneo", borneo, "영국령 북보르네오와 사라왁")
        put("Malaya", malaya.difference(borneo), "말라야 연방" if y >= 1957 else "영국령 말라야")
    if 1946 <= y <= 1948:
        take("Communist Party of China", y)
        take("Republic of China", y)
    if 1949 <= y <= 1953:
        put("People's Republic of China", source("People's Republic of China", 1950))
    if y == 1950:
        # Early September 1950, before the Incheon landing. A schematic
        # Nakdong perimeter follows the Masan–Waegwan–Pohang sector.
        peninsula = data["Democratic People's Republic of Korea"].union(data["Republic of Korea"])
        perimeter = Polygon(
            [
                (128.36, 34.4),
                (128.4, 35.2),
                (128.18, 35.43),
                (128.37, 35.82),
                (128.4, 36.02),
                (128.72, 36.13),
                (129.07, 36.12),
                (129.55, 36.05),
                (130, 36.05),
                (130, 33),
                (128.36, 33),
            ]
        )
        islands = [g for g in pieces(data["Republic of Korea"]) if g.area < 1]
        south = peninsula.intersection(perimeter).union(s.union_all(islands))
        put("Republic of Korea", south)
        put("Democratic People's Republic of Korea", peninsula.difference(south))
    if 1954 <= y < 1990:
        take("Federal Republic of Germany", 1950 if y < 1957 else 1958)
        take("German Democratic Republic", 1950)
        if y < 1957:
            put("Saar Protectorate", base(1949, "자르 지역"), order=-6)
    if 1948 <= y <= 1991:
        # Internationally disputed. Territories occupied during the 1967
        # war are shown separately from the Israeli side of the Green Line.
        take("State of Israel", 1949 if y > 1948 else 1948)
        take("Palestinians", 1948)
        if 1967 <= y < 1982 or y == 1956:
            sinai = source("State of Israel", 1956).intersection(box(32.3, 27, 35, 31.35))
            sinai = sinai.difference(source("State of Israel", 1949)).difference(
                source("Palestinians", 1948)
            )
            put("Sinai under Israeli occupation", sinai)
        if 1967 <= y:
            put(
                "Occupied Golan Heights",
                source("Syrian Arab Republic", 1963)
                .difference(source("Syrian Arab Republic", 1967))
                .intersection(box(35.4, 32.6, 36, 33.4)),
            )
    if 1952 <= y < 1993:
        put("Ethiopia", base(key, "에티오피아").union(base(key, "에리트레아")))
    if 1967 <= y < 1990:
        take("Yemen Arab Republic", 1973)
        take("People's Democratic Republic of Yemen", 1973)
        suppressed.add("예멘")
    if 1974 <= y < 1992:
        take("Republic of Cyprus", 1976)
        take("Turkish Republic of Northern Cyprus", 1976, "키프로스 북부")
    if y == 1975:
        put("Socialist Republic of Vietnam", base(1976, "베트남"), "통일 과도기 베트남")
    if y == 1990:
        put("Iraqi occupation of Kuwait", base(1990, "쿠웨이트"))
    if y == 1991:
        # 26 December, after dissolution of the Soviet Union. Retain the
        # 1990 atlas for unrelated regions (notably Czechoslovakia).
        suppressed.add("소련")
        for n in (
            "러시아",
            "에스토니아",
            "라트비아",
            "리투아니아",
            "벨라루스",
            "우크라이나",
            "몰도바",
            "조지아",
            "아르메니아",
            "아제르바이잔",
            "카자흐스탄",
            "우즈베키스탄",
            "키르기스스탄",
            "투르크메니스탄",
            "타지키스탄",
            "슬로베니아",
            "크로아티아",
            "마케도니아",
        ):
            put("1991 " + n, base(1992, n), n)
    if 1992 <= y < 2006:
        put(
            "Serbia-Montenegro",
            base(key, "세르비아").union(base(key, "몬테네그로")),
            "유고슬라비아 연방 공화국" if y < 2003 else "세르비아·몬테네그로",
        )
    if 1999 <= y:
        put("Kosovo", source("Kosovo", 2014), "코소보" if y >= 2008 else "유엔 관리하의 코소보", -6)
    if 1976 <= y < 2002:
        put(
            "Indonesia with East Timor",
            base(key, "인도네시아").union(source("East Timor", 2006)),
            "인도네시아",
        )
    if y >= 2002:
        put("East Timor", source("East Timor", 2006))
    if y >= 2014:
        # Schematic control zones, always clipped to Ukrainian territory.
        # The sovereignty outline is unchanged (UN GA 68/262 and ES-11/4).
        # No contemporary front is inferred beyond the end of 2022.
        ua = base(2012, "우크라이나")
        crimea = Polygon(
            [
                (32, 44),
                (32, 45.9),
                (33.66, 46.17),
                (34.02, 46.15),
                (35.17, 45.77),
                (36.7, 45.65),
                (36.7, 44),
            ]
        )
        put("Occupied Crimea, Ukraine", ua.intersection(crimea), "러시아 점령하의 크림반도", -7)
        if 2015 <= y < 2022:
            donbas = Polygon(
                [
                    (37.7, 46.85),
                    (37.8, 47.38),
                    (37.52, 47.84),
                    (37.63, 48.13),
                    (38.17, 48.46),
                    (38.72, 48.74),
                    (39.45, 48.71),
                    (40.5, 48.9),
                    (40.5, 46.8),
                ]
            )
            put("Parts of the Donbas, Ukraine", ua.intersection(donbas), "돈바스 분리 세력 통제지")
        if y >= 2022:
            south_east = Polygon(
                [
                    (31.8, 45.6),
                    (32.39, 46.47),
                    (32.68, 46.59),
                    (33.46, 46.79),
                    (34.66, 47.53),
                    (35.04, 47.48),
                    (36.55, 47.72),
                    (37.49, 47.83),
                    (37.74, 48.22),
                    (38.08, 48.63),
                    (37.96, 49.04),
                    (38.06, 49.54),
                    (37.9, 50.08),
                    (40.7, 50.13),
                    (40.7, 45.6),
                ]
            )
            put(
                "Areas under Russian occupation in Ukraine, end of 2022",
                ua.intersection(south_east),
                "우크라이나 동·남부 점령지",
            )


def adapt(y, key):
    data = select(y)
    titles = {}
    # Edited regions are given priority over overlapping imperial aggregates.
    # A government can survive a loss of territory, e.g. Goryeo under the Yuan.
    priority = {}
    suppressed = set()
    if y >= -1199:
        remove(data, "Hittites")
    if y >= -1046:
        remove(data, "Shang Dynasty")
    if y <= -334:
        titles["Macedonian Empire"] = "마케도니아 왕국"
    if -333 <= y <= -324:
        combine(data, "Macedonian Empire", "Ptolemaic Kingdom")
    if -322 <= y < -301:
        titles["Macedonian Empire"] = "알렉산드로스의 후계 세력"
    if -221 <= y <= -207:
        if y < -218:
            remove(data, "Qin", "Qi")
            data["Qin Dynasty"] = source("Qin Dynasty", -218)
        if y == -207:
            data["Qin Dynasty"] = source("Qin Dynasty", -208)
    if -206 <= y:
        remove(data, "Qin Dynasty")
    if -36 <= y <= -28:
        titles["Roman Empire"] = "로마 공화국"
    if -194 <= y < -108:
        titles["Gojoseon"] = "위만조선"
    if -108 <= y < 313:
        remove(data, "Gojoseon")
    if -18 <= y < 347:
        titles["Mahan confederacy"] = "백제"
    if -57 <= y < 378:
        titles["Jinhan"] = "신라"
    if 9 <= y < 25:
        remove(data, "Han Dynasty")
        if y >= 23:
            titles["Xin Dynasty"] = "한 왕실 재건기"
    if 25 <= y < 220:
        titles["Han Dynasty"] = "후한"
    if y < 220 and "Eastern Wu" in data:
        titles["Eastern Wu"] = "손권 세력"
    if 220 <= y < 238:
        if y == 220:
            titles["Shu Han"] = "유비 세력"
        if y < 229:
            titles["Eastern Wu"] = "손권 세력"
    if 274 <= y <= 282:
        combine(data, "Roman Empire", "Gallic Empire")
    if 317 <= y:
        titles["Western Jin"] = "동진"
    if 551 <= y < 553:
        # The allies took the Han valley in 551, before Silla secured the
        # lower river in 553. Use the two neighboring territorial estimates.
        # The lower Han and its tributaries around Hanseong.
        lower = Polygon(
            [
                (125.8, 36.5),
                (127.3, 36.5),
                (127.72, 37.27),
                (127.49, 37.71),
                (127.37, 38.02),
                (126.5, 38.14),
                (125.8, 37.92),
            ]
        )
        belt = source("Silla", 555).difference(source("Silla", 534))
        data["Baekje"] = data["Baekje"].union(belt.intersection(lower))
        data["Silla"] = data["Silla"].union(belt.difference(lower))
        data["Goguryeo"] = data["Goguryeo"].difference(belt)
    if 618 <= y < 627:
        titles["Sui Dynasty"] = "수 말기 잔여 세력"
    if 668 <= y:
        remove(data, "Goguryeo")
    if 690 <= y < 705:
        titles["Tang Dynasty"] = "무주"
    if 901 <= y < 911:
        titles["Taebong"] = "후고구려"
    if 892 <= y < 936:
        titles["Unified Silla"] = "신라"
    if y == 935:
        combine(data, "Goryeo", "Unified Silla")
    if 1236 <= y < 1368:
        data["Goryeo"] = source("Goryeo", min(y, 1227) if y < 1363 else y)
        priority["Goryeo"] = -10
    if 1260 <= y < 1294:
        # Separate the major uluses where an aggregate Mongol polygon
        # otherwise labels all four realms as Yuan.
        for khan in ("Golden Horde", "Ilkhanate", "Chagatai Khanate"):
            assign(data, khan, source(khan, 1294).intersection(data["Mongol Empire"]))
        if y >= 1271:
            titles["Mongol Empire"] = "원"
    if 1368 <= y:
        remove(data, "Yuan Dynasty")
    if 476 <= y < 500:
        # After 476 the imperial office in the West was vacant. Keep
        # Italy distinct from Dalmatia and separate it again in 493.
        italian = source("Western Roman Empire", 475)
        italian = s.union_all([p for p in pieces(italian) if p.intersects(box(9, 37, 18, 46))])
        if y < 493:
            data["Odoacer in Italy"] = italian
        else:
            data["Ostrogothic Kingdom"] = source("Ostrogothic Kingdom", 500)
    if 1592 <= y <= 1599:
        # Schematic high water marks, followed by the withdrawal after
        # Noryang in December 1598. Keep the two coastlines complementary.
        japan = source("Warring States Japan", 1588)
        korea = source("Joseon", 1572)
        if y < 1598:
            reach = source("Warring States Japan", 1595).intersection(korea)
            if y == 1592:
                # Advance through Kaesong to Pyongyang before the retreat.
                corridor = Polygon(
                    [
                        (126.7, 37.43),
                        (126.41, 37.93),
                        (125.46, 38.7),
                        (125.6, 39.17),
                        (125.99, 39.15),
                        (126.97, 38.07),
                        (127.29, 37.4),
                    ]
                )
                reach = reach.union(korea.intersection(corridor))
            else:
                # The southern coastal footholds continued during talks.
                southern = Polygon(
                    [
                        (127.31, 34.59),
                        (127.87, 35.02),
                        (128.41, 35.28),
                        (129.05, 35.4),
                        (129.42, 35.56),
                        (129.69, 35.36),
                        (129.26, 34.3),
                    ]
                )
                if y == 1597:
                    southern = Polygon(
                        [
                            (126.09, 34.27),
                            (126.66, 35.46),
                            (127.12, 36.0),
                            (127.29, 36.33),
                            (127.77, 35.86),
                            (128.62, 35.69),
                            (129.5, 35.64),
                            (129.71, 34.32),
                        ]
                    )
                elif y == 1593:
                    southern = southern.buffer(0.13)
                reach = korea.intersection(southern) if y == 1597 else reach.intersection(southern)
            korea = korea.difference(reach)
            japan = japan.union(reach)
        data["Warring States Japan"] = japan
        data["Joseon"] = korea
        titles["Warring States Japan"] = "도요토미 정권"
    if 1636 <= y <= 1643:
        if 1637 < y < 1640:
            data["Joseon"] = source("Joseon", 1640)
            priority["Joseon"] = -10
        titles["Later Jin Dynasty"] = "청"
    if 1644 <= y:
        remove(data, "Ming Dynasty")
    if y == 1775:
        # Fill the gap left by the thirteen mainland colonies in the first
        # year of the war. The 1776 geometry starts with the declaration.
        data["British Colonial Empire"] = source("British Colonial Empire", 1772)
    if y == 1814:
        data["Duchy of Warsaw"] = source("Duchy of Warsaw", 1812)
        titles["Duchy of Warsaw"] = "러시아 점령기 바르샤바 공국"
    if 1807 <= y <= 1814:
        priority["Duchy of Warsaw"] = -3
    if 1807 <= y < 1867 and "Kingdom of Prussia" in data and data["Kingdom of Prussia"].area < 1:
        remove(data, "Kingdom of Prussia")
    if 1803 <= y < 1815:
        # In the US series the Clio outlines follow settlement in parts of
        # the west. Include the named purchase in the national footprint.
        data["United States of America"] = data["United States of America"].union(
            base(1800, "루이지애나")
        )
        suppressed.add("루이지애나")
        priority["United States of America"] = -3
    if 1836 <= y < 1848:
        texas = source("Republic of Texas", 1836)
        if y < 1845:
            data["Republic of Texas"] = texas
            priority["Republic of Texas"] = -4
        else:
            remove(data, "Republic of Texas")
            data["United States of America"] = data["United States of America"].union(texas)
            priority["United States of America"] = -4
    if 1848 <= y < 1871:
        if y >= 1865:
            combine(data, "United States of America", "Confederate States of America")
        west = base(1848, "미국").intersection(box(-130, 25, -96, 49))
        if "Confederate States of America" in data:
            west = west.difference(data["Confederate States of America"])
        data["United States of America"] = data["United States of America"].union(west)
        if y >= 1867:
            data["United States of America"] = data["United States of America"].union(
                base(1848, "러시아령 아메리카")
            )
            suppressed.add("러시아령 아메리카")
        priority["United States of America"] = -4
    if y == 1867:
        remove(data, "Austrian Empire")
        data["Austria-Hungary"] = source("Austria-Hungary", 1868)
    if 1910 <= y < 1945:
        # The occupied peninsula is a selectable colonial subdivision. The
        # imperial outline still changes in Manchuria, China and the Pacific.
        data["Colonial Korea"] = source("Korean Empire", 1905)
        priority["Colonial Korea"] = -10
    if y == 1918:
        data["French Third Republic"] = source("French Third Republic", 1919)
    if y == 1922:
        titles["Ottoman Empire"] = "술탄제 폐지기의 아나톨리아"
    if y == 1919:
        titles["German Empire"] = "바이마르 공화국"
    if y == 1939:
        # Partition of Poland following the September invasions. Use the
        # next sample just within pre-invasion Polish territory.
        poland = source("Second Polish Republic", 1939)
        remove(data, "Second Polish Republic")
        east = poland.intersection(source("Union of Soviet Socialist Republics", 1940))
        data["Nazi Germany"] = data["Nazi Germany"].union(poland.difference(east))
        data["Union of Soviet Socialist Republics"] = data["Union of Soviet Socialist Republics"].union(
            east
        )
    if y == 1941:
        # Approximate eastern reach before the Soviet winter offensive.
        line = Polygon(
            [
                (22, 46),
                (32, 46.6),
                (38.3, 47.2),
                (37.6, 48.7),
                (36.8, 49.9),
                (36.2, 51.8),
                (37.3, 53.2),
                (36.8, 55.7),
                (36.6, 56.4),
                (33.0, 57.7),
                (31.6, 59.2),
                (22, 59.3),
            ]
        )
        east = source("Nazi Germany", 1942).intersection(line)
        data["Nazi Germany"] = data["Nazi Germany"].union(east)
        data["Union of Soviet Socialist Republics"] = data[
            "Union of Soviet Socialist Republics"
        ].difference(east)
    if y == 1944:
        remove(data, "Kingdom of Italy")
        # Liberation of Paris and the west of France. Alsace and Lorraine
        # were not fully liberated at this stage.
        line = Polygon(
            [
                (-6, 42),
                (-6, 51.4),
                (5.8, 51.4),
                (5.69, 49.85),
                (6.01, 48.8),
                (6.7, 47.9),
                (6.51, 47.36),
                (7.6, 46.1),
                (7.91, 43.47),
                (4, 42),
            ]
        )
        liberated = source("French Third Republic", 1938).intersection(line)
        data["Free French"] = data["Free French"].union(liberated)
        data["Nazi Germany"] = data["Nazi Germany"].difference(liberated)
    if 1945 <= y < 1954:
        for n in ("Democratic People's Republic of Korea", "Republic of Korea"):
            data[n] = source(n, max(1948, y))
        if y < 1948:
            titles["Democratic People's Republic of Korea"] = "소련군정기 북한"
            titles["Republic of Korea"] = "미군정기 남한"
    if y >= 1945:
        postwar(y, key, data, titles, priority, suppressed)
    if -330 <= y <= -327:
        remove(data, "Achaemenid Empire")
        data["Macedonian Empire"] = source("Macedonian Empire", -323)
        priority["Macedonian Empire"] = -5
    if 420 <= y <= 425:
        titles["Western Jin"] = "유송"
    if 661 <= y <= 665:
        combine(data, "Umayyad Caliphate", "Rashidun Caliphate")
    if 750 <= y <= 756:
        combine(data, "Abbasid Caliphate", "Umayyad Caliphate")
    if y == 1098:
        # The Fatimids held Jerusalem again from 1098 until July 1099.
        data["Fatimid Caliphate"] = data["Fatimid Caliphate"].union(source("Kingdom of Jerusalem", 1099))
        priority["Fatimid Caliphate"] = -3
    if y == 960:
        remove(data, "Later Zhou")
        data["Northern Song"] = source("Northern Song", 961)
        priority["Northern Song"] = -5
    if 1127 <= y <= 1138:
        remove(data, "Northern Song")
        data["Southern Song"] = source("Southern Song", 1139)
        data["Great Jin"] = source("Great Jin", 1139)
    if 1261 <= y <= 1278:
        combine(data, "Nicaean Empire", "Latin Empire")
        titles["Nicaean Empire"] = "동로마 제국"
    if 1526 <= y < 1529:
        remove(data, "Lodi Dynasty")
        data["Mughal Empire"] = source("Mughal Empire", 1529)
        priority["Mughal Empire"] = -5
    if 1591 <= y:
        remove(data, "Songhai Empire")
    if 1645 <= y < 1649:
        titles["Commonwealth of England"] = "잉글랜드 의회파"
    if 1660 <= y <= 1661:
        combine(data, "Kingdom of England", "Commonwealth of England")
    if 1707 <= y < 1709:
        combine(data, "Kingdom of Great Britain", "Kingdom of England", "Kingdom of Scotland")
    if 1788 <= y < 1794:
        titles["Qajar Dynasty"] = "카자르 세력"
    if 1924 <= y < 1925:
        titles["Pahlavi Dynasty"] = "카자르 왕조"
    if 1910 <= y <= 1944:
        remove(
            data,
            "British Africa",
            "French Africa",
            "German Africa",
            "Italian Africa",
            "British Gold Coast",
        )
    if 1815 <= y < 1866:
        remove(data, "German Confederation")
    if 1866 <= y < 1867:
        titles["German Confederation"] = "프로이센"
    return data, titles, priority, suppressed


# Same name in older parts of the reader, or an era-specific title. Never
# identify a state with its successor just because two areas overlap.
aliases = {
    "신성 로마 제국 제후령": ["신성 로마 제국"],
    "티베트인": ["티베트"],
    "그라나다 토후국": ["그라나다"],
    "아라곤 연합왕국": ["아라곤"],
    "팔레르모": ["시칠리아"],
    "알바 왕국": ["스코틀랜드"],
    "부와이 왕조": ["부와이흐 왕조"],
    "시암": ["라타나코신 왕국"],
    "태국": ["시암"],
    "아일랜드": ["아일랜드 자유국"],
    "프랑스 왕국": ["프랑스", "왕정복고기 프랑스", "제정과 왕정복고기 프랑스"],
    "브라질 공화국": ["브라질"],
    "이탈리아 왕국": ["이탈리아"],
    "에티오피아": ["에티오피아 제국"],
    "맘루크 왕조": ["맘루크 술탄국"],
    "무함마드 알리 왕조": ["이집트"],
    "이집트 부왕령": ["이집트"],
    "프로이센 공국": ["프로이센"],
    "브란덴부르크·프로이센": ["프로이센"],
    "노브고로드 공화국": ["노브고로드"],
    "덴마크·노르웨이": ["덴마크 노르웨이"],
    "파티마 왕조": ["파티마 칼리프국"],
    "시칠리아 왕국": ["시칠리아"],
    "서하": ["탕구트 세력권"],
    "코르도바 토후국": ["후우마이야"],
    "신라": ["통일 신라"],
    "통일 신라": ["신라"],
    "오스트리아 제국": ["오스트리아"],
    "이집트 문명": ["이집트 고왕국"],
    "쿠시": ["메로에"],
    "아시리아": ["신아시리아 제국"],
    "마야 문명": ["마야 도시 국가들"],
    "바빌로니아": ["고바빌로니아 왕국"],
    "신바빌로니아 왕국": ["바빌로니아"],
    "메소포타미아 문명": ["우르 제3왕조"],
    "싱할라": ["아누라다푸라"],
    "티베트": ["토번"],
    "토번": ["티베트"],
    "동로마 제국": ["비잔티움 제국"],
    "후고구려": ["태봉"],
    "요": ["거란"],
    "송가이 제국": ["송가이"],
    "대리국": ["대리국 일대"],
    "일 칸국": ["일한국"],
    "노르웨이 왕국": ["노르웨이"],
    "헤이안 시대 일본": ["일본 헤이안 시대"],
    "위구르 카간국": ["위구르"],
    "튜턴 기사단": ["독일 기사단국"],
    "가즈나 왕조": ["가즈니 왕조"],
    "카스티야 연합왕국": ["카스티야"],
    "리투아니아 대공국": ["리투아니아"],
    "프랑스": ["프랑스 왕국"],
    "영국": ["그레이트브리튼 왕국"],
    "잉글랜드": ["플랜태저넷 왕조 잉글랜드", "잉글랜드와 아일랜드"],
    "조선": ["대한제국"],
    "에도 막부": ["도쿠가와 막부"],
    "남명": ["남명 세력권"],
    "일본 제국": ["메이지 시대 일본"],
    "네덜란드 공화국": ["네덜란드"],
    "헝가리": ["헝가리 왕국"],
    "폴란드 제2공화국": ["폴란드"],
    "프랑스 제2제국": ["프랑스"],
    "프랑스 제3공화국": ["프랑스"],
    "중화민국": ["중화민국 군벌 시대"],
    "오스트레일리아": ["호주"],
    "유고슬라비아": ["세르브·크로아트·슬로벤 왕국"],
    "러시아 공화국": ["혁명기 러시아", "소비에트 러시아"],
    "나치 독일": ["독일"],
    "영국령 골드코스트": ["골드코스트"],
    "부르고뉴 공국": ["부르고뉴"],
    "독일 제국": ["독일 제국과 공화정 전환기"],
}
# Intervals with no new upstream sample but a documented change to apply.
edits = {
    -221,
    -206,
    -194,
    -108,
    -37,
    -30,
    -27,
    -18,
    1,
    23,
    25,
    220,
    221,
    229,
    280,
    317,
    475,
    551,
    553,
    562,
    581,
    589,
    618,
    660,
    668,
    676,
    690,
    698,
    706,
    843,
    900,
    901,
    918,
    935,
    936,
    1127,
    1204,
    1234,
    1261,
    1271,
    1368,
    1392,
    1428,
    1438,
    1443,
    1533,
    1592,
    1594,
    1597,
    1599,
    1603,
    1638,
    1644,
    1701,
    1793,
    1795,
    1804,
    1867,
    1897,
    1910,
    1918,
    1933,
    1937,
    1948,
    1953,
}
edits.update(when for when, _, names in SHIFT)
edits.update(
    [
        -1199,
        -57,
        274,
        2014,
        2015,
        2022,
        1098,
        1775,
        1814,
        493,
        1962,
        1963,
        1593,
        1598,
        1845,
        -330,
        -327,
        24,
        420,
        661,
        750,
        960,
        1526,
        1591,
        1649,
        1660,
        1707,
        1794,
        1925,
        1946,
        1950,
        1951,
        1952,
        1956,
        1957,
        1967,
        1974,
        1975,
        1982,
        1991,
        1993,
        1999,
        2002,
        2003,
        2006,
        2008,
    ]
)


def bounds(entries, y):
    changed = {row["base"]: row["name"] for row in rules if row["from"] <= y <= row["to"]}
    return {changed.get(row["name"], row["name"]): code for code, row in entries.items()}


def reduce_fragments(g, minimum):
    # Remove unintentional coastline strips left by two surveys with
    # different resolutions, but keep islands of a small polity.
    return MultiPolygon(
        [p for p in pieces(g) if p.area >= minimum and p.area / p.length > min(0.018, minimum)]
    )


def clipped(g, occupied, index):
    # Using only spatial candidates avoids expensive world-wide unions.
    hits = sorted(int(i) for i in index.query(g, predicate="intersects") if i in occupied)
    for i in hits:
        cut = occupied[i]
        if not g.intersects(cut) or g.touches(cut):
            continue
        g = clean(g.difference(cut))
        if g.is_empty:
            break
    return g


def region_info(g, home):
    ps = sorted(pieces(g), key=lambda p: -p.area)
    main = ps[0]
    if home:
        pt = Point(home["center"])
        local = next((p for p in ps if p.contains(pt) and p.area > main.area * 0.045), None)
        if local is not None:
            main = local
    center = main.centroid
    if not main.contains(center):
        center = polylabel(main, tolerance=max(0.003, math.sqrt(main.area) * 0.012))
    left, bottom, right, top = main.bounds
    lon, lat = center.coords[0]
    extent = max(right - left, top - bottom)
    for p in ps:
        if p.area > 0.06 * main.area and p.distance(main) < extent * 0.6:
            a, b, c, d = p.bounds
            left, bottom, right, top = min(left, a), min(bottom, b), max(right, c), max(top, d)
    span = max(2 * max(lon - left, right - lon), 2 * max(lat - bottom, top - lat), 0.1)
    links = sorted(point_codes[i] for i in point_tree.query(g, predicate="contains"))
    return [round(lon, 4), round(lat, 4), round(span, 3), links]


def compose(y, key, entries, background_shapes, extra):
    data, names, rank, suppressed = adapt(y, key)
    available = bounds(entries, y)
    original = {row["name"]: code for code, row in entries.items()}
    grouped = defaultdict(list)
    order = {}
    for english, g in data.items():
        if g.is_empty or g.area < 0.00004:
            continue
        ko = names.get(english) or labels[english]
        targets = [ko] + aliases.get(ko, [])
        code = next((available[k] for k in targets if k in available), None)
        if (
            not code
            and ko in original
            and (
                english
                not in (
                    "Unified Silla",
                    "Mongol Empire",
                    "Tang Dynasty",
                    "Qing Dynasty",
                    "Goryeo",
                    "Xin Dynasty",
                )
            )
        ):
            code = original[ko]
        if code and entries[code].get("locator"):
            continue
        if not code:
            if ko not in extra:
                extra[ko] = [f"H{'bc' if key < 0 else ''}{abs(key)}-{identifiers[ko]}", english]
            code = extra[ko][0]
        grouped[code].append(g)
        order[code] = min(order.get(code, 0), rank.get(english, 0))
    candidates = []
    for code, vals in grouped.items():
        g = vals[0] if len(vals) == 1 else clean(s.union_all(vals))
        candidates.append((order[code], g.area, code, g, 1))
    for code, g in background_shapes.items():
        if code in grouped or entries[code]["name"] in suppressed:
            continue
        row = entries[code]
        # Retain named colonial subdivisions and islands in the background
        # layer, including for maritime empires with a single aggregate shape.
        x, z = row["center"]
        colonial = (
            y >= 1500
            and (
                row["subject"]
                or any(t in row["name"] for t in ["부왕령", "보호령", "만주국", "일본령 타이완"])
            )
            and (z < 35 or x > 100 or x < -45)
        )
        local = (
            1500 <= y
            and row["name"]
            in [
                "필리핀",
                "룩셈부르크",
                "홍콩",
                "뉴질랜드",
                "캐나다",
                "일본령 타이완",
                "이집트",
                "시칠리아",
                "남아프리카 연방",
                "오스트레일리아",
                "말라야",
                "브루나이",
                "실론",
                "타이완 원주민",
                "대만",
                "아일랜드",
                "포르투갈",
                "스페인",
                "라오스",
                "페루 부왕령",
                "라타나코신 왕국",
                "마오리",
                "뉴사우스웨일스",
            ]
        ) or (1807 <= y <= 1865 and row["name"] == "프로이센")
        if y >= 1945:
            colonial = False
            local = row["name"] == "대만"
        if y == 1932 and row["name"] == "만주":
            local = True
        if y < 1945 and row["name"] == "피지":
            local = True
        if y < 1945 and row["name"] == "이스라엘":
            local = True
        if row["name"] == "루이지애나" and y >= 1803:
            local = colonial = False
        if row.get("locator"):
            candidates.append((-20, g.area, code, g, 0))
        elif colonial or local:
            candidates.append((-1, g.area, code, g, 0))
        else:
            candidates.append((10, g.area, code, g, 0))
    candidates.sort()
    shapes = [item[3] for item in candidates]
    query = s.STRtree(shapes)
    occupied = {}
    result = {}
    for i, (level, area, code, g, kind) in enumerate(candidates):
        if not area:
            continue
        v = clipped(g, occupied, query) if level > -20 else g
        if v.is_empty:
            continue
        if level == 10 and v.area < 0.99 * area:
            if v.area < area * 0.25:
                continue
            v = reduce_fragments(v, min(area * 0.003, 0.025))
            if v.is_empty or v.area < 0.25 * area:
                continue
            kind = 2
        if v.area < area * 0.09:
            continue
        occupied[i] = v
        result[code] = (v, kind)
    return result


def build(job):
    start, key, end = job
    entries, shapes = background(key)
    extra = {}
    # Code + geometry hash, so two dates with identical boundaries share
    # both the geometry record and the metadata, including their label point.
    byhash = {}
    variants = []
    frames = []
    samples = sorted(
        {start} | {n for n in (years | edits) if start <= n <= end and n and (n <= 1953 or n in edits)}
    )
    for y in samples:
        state = compose(y, key, entries, shapes, extra)
        frame = []
        for code, (g, source_id) in sorted(state.items()):
            hashkey = code, source_id, g.wkb
            if hashkey not in byhash:
                row = entries.get(code)
                if source_id == 0:
                    info = [*row["center"], row["span"], row["links"]]
                else:
                    info = region_info(g, row)
                byhash[hashkey] = len(variants)
                shape_data = mapping(s.orient_polygons(g, exterior_cw=True))
                variants.append([code, source_id, info, shape_data])
            frame.append(byhash[hashkey])
        if not frames or frames[-1][1] != frame:
            frames.append([y, frame])
    additional = {code: {"name": name, "english": english} for name, (code, english) in extra.items()}
    for row in entries.values():
        row.pop("points", None)
    data = {"year": key, "entries": entries, "extra": additional, "variants": variants, "frames": frames}
    with tempfile.TemporaryDirectory() as temp:
        f = Path(temp) / "map.json"
        f.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
        subprocess.run(
            ["node", str(HERE / "pack-borders.mjs"), str(f), str(OUTPUT / f"{key}.json")], check=True
        )
    print(key, len(frames), "frames", len(variants), "shapes", flush=True)


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    load(Path(sys.argv[1]))
    keys = set(map(int, sys.argv[2:]))
    tasks = [
        (a, key, periods[i + 1][0] - 1 if i + 1 < len(periods) else 9999)
        for i, (a, key, *_) in enumerate(periods)
        if not keys or key in keys
    ]
    with ProcessPoolExecutor(max_workers=int(os.getenv("BORDER_JOBS", "3"))) as pool:
        list(pool.map(build, tasks))
