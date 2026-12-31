"""Build the GPL-3.0 historical layers. Requires Python GDAL and mapshaper on PATH."""
from pathlib import Path
import json, zipfile, math, subprocess
from osgeo import ogr
from locators import add_locators
root = Path(__file__).resolve().parents[2]
dest = root / "public/history"
sources = zipfile.ZipFile(dest / "sources.zip")
names = json.loads(Path(__file__).with_name("names.json").read_text())
current = json.loads((root / "public/data/countries.json").read_text())
eras=json.loads(Path(__file__).with_name("eras.json").read_text())
overrides = {
    -3000: {"Egypt":"이집트 문명","Lower Yellow River":"황허 문명"},
    -2000: {"Egypt":"이집트 중왕국"},
    -1500: {"Egypt":"이집트 신왕국","Zhoa":"상나라","Greek city-states":"미케네 문화권"},
    -1000: {"Egypt":"이집트 제3중간기"},
    -500: {"Zhou states":"춘추 시대 제후국"},
    -323: {"Zhou states":"전국 시대 제후국"},
    100: {"Han":"후한"},
    400: {"Persia":"사산 왕조 페르시아"},
    800: {"Japan":"헤이안 시대 일본","Ghana":"가나 왕국"},
    1279: {"Korea":"고려","Mali":"말리 제국"},
    1000: {"Korea":"고려"},
    1500: {"Korea":"조선","Chagatai Khanate":"내륙아시아 초원 지대"},
    1783: {"Japan":"에도 막부","United Kingdom":"그레이트브리튼 왕국"},
    1815: {"Japan":"에도 막부","Austrian Empire":"오스트리아 제국"},
    1871: {"Germany":"독일 제국","Imperial Japan":"메이지 시대 일본"},
    1900: {"Korea":"대한제국","Germany":"독일 제국"},
    1914: {"Manchu Empire":"중화민국"},
    1920: {"USSR":"소비에트 러시아"},
    1945: {"Pakistan":"영국령 인도","Bangladesh":"영국령 인도","China":"중화민국","India":"영국령 인도","Malaysia":"말라야 일대","United Arab Emirates":"휴전 오만"},
    1960: {"Congo":"콩고", "China":"중화인민공화국","Vietnam":"분단기 베트남","Malaysia":"말라야 일대","United Arab Emirates":"휴전 오만"},
}
# Additional source dates use a separate dictionary to keep previously
# published IDs stable when adding names to older, sparsely indexed layers.
extra_names = json.loads(Path(__file__).with_name("extra-names.json").read_text())
extra={
    -700: {"Zhoa":"춘추 시대 제후국", "Egypt":"이집트 제25왕조", "Hittites":"아나톨리아 중부"},
    -400: {"Zhou states":"전국 시대 제후국"},
    -300: {"Zhou states":"전국 시대 제후국"},
    -100: {"Mauryan Empire":"슝가 왕조 일대","Kushan Empire":"인도·그리스계 왕국"},
    200: {"Han":"후한"},
    300: {"Jin":"서진","Parthian Empire":"사산 왕조 페르시아"},
    500: {"Franks":"프랑크 왕국","Empire of Ghana":"서아프리카 사헬 문화권"},
    700: {"Tang Empire":"무주", "Sasanian Empire":"이란 고원 일대", "Yamato":"아스카 시대 일본","Sui Empire":"무주","Ghana":"가나 왕국"},
    900: {"Silla":"통일 신라","Yamato":"헤이안 시대 일본","Ghana":"가나 왕국"},
    1100: {"Korea":"고려","Ghana":"가나 왕국","Mali":"만데계 여러 집단"},
    1200: {"Song Empire":"남송","Liao":"금나라","Ghana":"가나 왕국","Mali":"만데계 여러 집단","Imperial Japan (Fujiwara)":"가마쿠라 막부","Fatimid Caliphate":"아이유브 왕조","Buwayhid Emirates":"이라크·이란의 여러 세력"},
    1300: {"Korea":"고려","Mali":"말리 제국"},
    1400: {"Korea":"조선","Shogun Japan (Kamakura)":"무로마치 막부","Great Khanate":"북원·몽골 초원 세력","Mali":"말리 제국"},
    1492: {"Korea":"조선","Japan":"센고쿠 시대 일본","Chagatai Khanate":"내륙아시아 초원 지대","Mali":"말리 제국"},
    1530: {"Korea":"조선","Tsardom of Muscovy":"모스크바 대공국"},
    1715: {"Korea":"조선","United Kingdom":"그레이트브리튼 왕국"},
    1800: {"Korea":"조선","Japan":"에도 막부","United Kingdom":"그레이트브리튼 왕국"},
    1930: {"White Russia":"소련","Far Eastern SSR":"소련","Armenia":"소련","Azerbaijan":"소련","Georgia":"소련","East Prussia":"독일","United Kingdom of Great Britain and Ireland":"영국"},
    1938: {"Manchuria":"만주국","Chinese warlords":"중화민국","Mesopotamia (GB)":"이라크","Germany":"나치 독일","East Prussia":"나치 독일"},
    2000:{}, 2010:{}, 2012:{},
}
for y in (1872,1873,1878,1879,1880):
    extra[y]={"Korea":"조선","Germany":"독일 제국","Imperial Japan":"메이지 시대 일본"}
extra[1933]=extra[1938]
for y in extra:
    overrides[y] = extra_names | extra[y]
for y in (1500,1600,1650,1700,1783,1815,1871):
    overrides.setdefault(y,{})["Korea"]="조선"
for y in (1900,1914):
    overrides[y]["United States Virgin Islands"]="덴마크령 서인도 제도"
translations={
    "고조선":"Gojoseon","서진":"Western Jin","무주":"Wu Zhou","통일 신라":"Unified Silla","무로마치 막부":"Muromachi shogunate",
    "로마 제국":"Roman Empire","사산 왕조 페르시아":"Sasanian Empire","아스카 시대 일본":"Asuka period Japan",
    "나치 독일":"Nazi Germany","프랑크 왕국":"Frankish kingdom","남송":"Southern Song","금나라":"Jin dynasty (Jurchen)",
    "가마쿠라 막부":"Kamakura shogunate","아이유브 왕조":"Ayyubid dynasty","태평양":"Pacific Ocean",
    "아나톨리아 중부":"Central Anatolia","후한":"Eastern Han","명":"Ming dynasty","소련":"USSR",
    "모스크바 대공국":"Grand Duchy of Moscow","슝가 왕조 일대":"Shunga period","만데계 여러 집단":"Mande peoples",
    "북원·몽골 초원 세력":"Northern Yuan and steppe polities","내륙아시아 초원 지대":"Inner Asian steppe",
    "이라크·이란의 여러 세력":"Regional polities in Iraq and Iran","인도·그리스계 왕국":"Indo-Greek kingdoms",
    "고려":"Goryeo","조선":"Joseon","대한제국":"Korean Empire","상나라":"Shang","서주":"Western Zhou",
    "이집트 문명":"Ancient Egypt","메소포타미아 문명":"Mesopotamia","황허 문명":"Yellow River civilization",
    "독일 제국":"German Empire","중화민국":"Republic of China","에도 막부":"Tokugawa shogunate",
    "말라야 일대":"Malaya and neighbouring territories","휴전 오만":"Trucial States","소비에트 러시아":"Soviet Russia",
    "덴마크령 서인도 제도":"Danish West Indies","미케네 문화권":"Mycenaean culture","통일 신라":"Unified Silla",
    "영국령 인도":"British Raj","헤이안 시대 일본":"Heian Japan","원":"Yuan dynasty",
    "미군정기 남한":"Southern Korea under US administration","소련군정기 북한":"Northern Korea under Soviet administration",
}
def token(year):
    return str(year).replace("-","bc")
def read(year):
    return json.loads(sources.read(f"world_{token(year)}.geojson"))["features"]
def geometry(feature):
    return ogr.CreateGeometryFromJson(json.dumps(feature["geometry"]))
def point(pair):
    p=ogr.Geometry(ogr.wkbPoint)
    p.AddPoint_2D(*pair)
    return p
def locate(shapes, pair):
    p=point(pair)
    for item,g in shapes:
        a,b,c,d=g.GetEnvelope()
        if a<=pair[0]<=b and c<=pair[1]<=d and g.Contains(p):
            return item
    return None
def dump(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':'))
def topo(features):
    source=dump(dict(type="FeatureCollection",features=features)).encode()
    cmd=["mapshaper","-","-dissolve","id","-rename-layers","countries","-o","format=topojson","quantization=100000","id-field=id","-"]
    return json.loads(subprocess.run(cmd,input=source,capture_output=True,check=True).stdout)
def supporting_shapes(raw, original, origin_year, names, cut=()):
    # Use neighboring dated outlines for incomplete/obsolete source polygons.
    # Keep the restored areas disjoint from named surrounding territories.
    parts=[item for item in read(origin_year) if item['properties'].get('NAME') in names]
    assert parts, (origin_year,names)
    raw[:]=[item for item in raw if item["properties"].get("NAME") not in original]
    if cut:
        for item in raw:
            if item["properties"].get("NAME") not in cut:continue
            g=geometry(item).MakeValid()
            for part in parts:g=g.Difference(geometry(part).MakeValid())
            item["geometry"]=json.loads(ogr.ForceToMultiPolygon(g).ExportToJson())
    raw.extend(parts)

# Derived dates recombine documented territories of the original sources.
# Ranges are [first civil year, atlas layer, optional source layer].
derived={key:src for start,key,*rest in json.loads(Path(__file__).with_name("ranges.json").read_text()) for src in rest}
def american_parts(raw,year,source):
    # The dates of decolonization in the Americas differ from the European
    # map changes. Move entire polygon components, never interpolate coasts.
    for item in raw:
        if not item.get("geometry"):continue
        geom=geometry(item)
        if geom.GetGeometryName()=="POLYGON":geom=ogr.ForceToMultiPolygon(geom)
        if geom.GetGeometryName()!="MULTIPOLYGON":continue
        parts=[]
        for poly in geom:
            x,y=poly.PointOnSurface().GetPoint()[:2]
            if year==1825:replace=(-93<x<-31 and -57<y<12.8 and (x>-79 or y<8))
            else:replace=(-132<x<-28 and -57<y<54) or (-126<x<-69 and y<60)
            if (item["properties"].get("NAME") or "") in ["Canada","Greenland","Russian Empire"]:replace=False
            if source==1815 and year==1848 and x<-130 and y>51 and item["properties"].get("NAME")=="Russian Empire":
                yield dict(type="Feature",properties=dict(NAME="Russian America",SUBJECTO="Russian Empire"),geometry=json.loads(poly.ExportToJson()))
            elif replace==(source==1871):parts.append(json.loads(poly.ExportToJson())["coordinates"])
        if parts:
            yield dict(type="Feature",properties=item["properties"],geometry=dict(type="MultiPolygon",coordinates=parts))

def fragment(item, shape, name=None):
    props = dict(item['properties'])
    if name:
        props.update(NAME=name, SUBJECTO=None)
    return dict(type='Feature', properties=props,
                geometry=json.loads(ogr.ForceToMultiPolygon(shape).ExportToJson()))

def study_region(raw, template, name, mask=None, avoid=()):
    # Add a bounded study area within the coastlines of another open layer.
    # Retain outlines already on this map wherever two sources disagree.
    area = geometry(template).MakeValid()
    if mask: area=area.Intersection(ogr.CreateGeometryFromWkt(mask))
    for item in raw:
        if item['properties'].get('NAME') in avoid:
            area=area.Difference(geometry(item).MakeValid())
    raw.append(fragment(template, area, name))

def supplement_east_asia(raw, year):
    if year in (-500,-400,-323,-300,-200,-100):
        # The 400 BCE feature reaches far into Manchuria. Keep a conservative
        # study area around the Liao and Taedong river basins. The northern
        # and southern edges are schematic, not a claim of a fixed frontier.
        template=next(i for i in read(-400) if i['properties'].get('NAME')=='Gojoseon')
        rim='POLYGON ((120 37.8,124 37.8,126.9 37.95,128.6 39.6,128 41.8,125.3 42.3,120 42,120 37.8))'
        if year==-400:
            for i,item in enumerate(raw):
                if item['properties'].get('NAME')=='Gojoseon':
                    raw[i]=fragment(item,geometry(item).MakeValid().Intersection(ogr.CreateGeometryFromWkt(rim)))
        else:
            study_region(raw,template,'Gojoseon',rim,['Han Empire','Zhou states'])
        # Peninsula study area south of the northern kingdom. Its occupants
        # included multiple societies, not a single state.
        southern=next(i for i in read(-700) if i['properties'].get('NAME')=='Paleo-Koreans')
        study_region(raw,southern,'Southern Korean peninsula',
          'POLYGON ((124 32,130.5 32,130.5 37.8,124 37.8,124 32))',['Gojoseon'])
    if year in (-323,-300,-200,-100,-1,200):
        # Yayoi-period farming communities gradually spread to the northeast.
        source=-400 if year in (-323,-300) else 100
        supporting_shapes(raw,[],source,['Yayoi','Late Jomon culture'])
    if year in (230,270,300,350,400):
        supporting_shapes(raw,[],500,['Yamato'])
    if year==-1:
        # Show the traditional early Baekje focus on the Han River. The later
        # outline is limited to its northern section and clipped out of Silla.
        baek=next(i for i in read(100) if i['properties'].get('NAME')=='Paekche')
        study_region(raw,baek,'Paekche','POLYGON ((125 36.4,128 36.4,128 38,125 38,125 36.4))',['Koguryo'])
        for i,item in enumerate(raw):
            if item['properties'].get('NAME')=='Silla':
                raw[i]=fragment(item,geometry(item).MakeValid().Difference(geometry(raw[-1]).MakeValid()))
    if year==500:
        supporting_shapes(raw,[],400,['Gaya'],['Paekche','Silla'])
    if year in (230,270,350):
        # Schematic partitions of the 300 CE Jin footprint. For the third
        # century the study areas follow the Qinling / Han and Huai valleys,
        # separating the Sichuan basin from the middle and lower Yangtze.
        i=next(i for i,c in enumerate(raw) if c['properties'].get('NAME')=='Jin')
        template=raw[i]
        base=geometry(template).MakeValid()
        if year==350:
            south=geometry(next(f for f in read(400) if f['properties'].get('NAME')=='Jin')).MakeValid()
            raw[i]=fragment(template,base.Intersection(south),'Eastern Jin')
            raw.append(fragment(template,base.Difference(south),'Sixteen Kingdoms'))
            return
        # The lower Red River and the northern coast of present-day Vietnam
        # were in Jiaozhou, not the Shu-Han heartland. See Sanguozhi 49,
        # 60 and 48 and Jinshu 3. Single out the contested commanderies for
        # the later layer so that allegiance can vary in 263, 264 and 271.
        wu=ogr.CreateGeometryFromWkt(
          'POLYGON ((99 13,99 20,102.6 21.6,104.5 22.4,106.1 22.9,106.7 24.7,'
          '108.3 26.2,108.6 28.1,109.7 29.9,110.7 30.65,111.4 30.9,112.1 31.55,'
          '113 31.3,114.2 31.7,115 31.4,116.2 31.55,117.28 31.4,118.4 32.2,'
          '119.48 32.22,121 32.62,126 32.63,126 13,99 13))')
        remainder=base.Difference(wu)
        east=base.Intersection(wu)
        if year==230:
            raw.append(fragment(template,east,'Eastern Wu'))
            shu=ogr.CreateGeometryFromWkt(
                'POLYGON ((90 13,90 34.45,103 34.45,104.84 33.9,106.48 33.88,'
                '107.82 33.62,108.47 32.4,109.6 31.42,109.88 30,110.4 13,90 13))')
            raw.append(fragment(template,remainder.Intersection(shu),'Shu Han'))
            raw[i]=fragment(template,remainder.Difference(shu),'Cao Wei')
        else:
            raw[i]=fragment(template,remainder)
            delta=ogr.CreateGeometryFromWkt(
                'POLYGON ((99 13,99 23.3,106.1 22.9,107.7 21.55,107.6 19.9,110 13,99 13))')
            raw.append(fragment(template,east.Difference(delta),'Eastern Wu'))
            raw.append(fragment(template,east.Intersection(delta),'Jiaozhi region'))

def assemble(year):
    origin=derived.get(year,year)
    raw=read(origin)
    if year in (230,270,350):
        overrides[year]=overrides[300]|{"Cao Wei":"위나라","Shu Han":"촉한","Eastern Wu":"손오","Jiaozhi region":"교지 일대","Eastern Jin":"동진","Sixteen Kingdoms":"오호십육국"}
    supplement_east_asia(raw,year)
    if year in (1825,1848):
        raw=list(american_parts(raw,year,1815))+list(american_parts(read(1871),year,1871))
    if year==1960 or year==1971:
        # Approximate the temporary military demarcation in the vicinity of
        # the 17th parallel. This is not an international border.
        v=next(item for item in raw if item['properties'].get("NAME")=="Vietnam")
        shape=geometry(v).MakeValid()
        north=ogr.CreateGeometryFromWkt("POLYGON((96 17,105 17,106.75 16.93,107.2 17.04,115 17.04,115 28,96 28,96 17))")
        v['geometry']=json.loads(ogr.ForceToMultiPolygon(shape.Intersection(north)).ExportToJson())
        raw.append(dict(type="Feature",properties=dict(NAME="South Vietnam"),geometry=json.loads(ogr.ForceToMultiPolygon(shape.Difference(north)).ExportToJson())))
    if year in (1971,1976,1990):
        # Separate the already disjoint East and West Pakistan polygons.
        item=next(item for item in raw if item['properties'].get("NAME")=="Pakistan")
        coords=item["geometry"]["coordinates"]
        item["geometry"]["coordinates"]=[poly for poly in coords if poly[0][0][0]<85]
        east=[poly for poly in coords if poly[0][0][0]>85]
        assert east
        raw.append(dict(type="Feature",properties=dict(NAME="Bangladesh"),geometry=dict(type="MultiPolygon",coordinates=east)))
    if year in (1947,1949):
        overrides[year] = overrides[1945] | {"India":"인도","Pakistan":"파키스탄","Bangladesh":"파키스탄"}
    if year==1949:
        overrides[year].update({"China":"중화인민공화국","Korea (USSR)":"북한","Korea (USA)":"대한민국",
            "Germany (Soviet)":"동독",**{f"Germany ({power})":"서독" for power in ("UK","USA","France")}})
        for item in raw:
            if (item["properties"].get("NAME") or "").startswith(("Korea (","Germany (")):
                item["properties"]["SUBJECTO"]=None
    if year in (1971,1976,1990):
        overrides[year]=overrides[1960]|{"Bangladesh":"방글라데시","Vietnam":"베트남","Malaysia":"말레이시아","United Arab Emirates":"아랍에미리트"}
    if year in (1960,1971):
        overrides[year].update({"Vietnam":"북베트남","South Vietnam":"남베트남"})
    if year==1990:overrides[year].update({"East Germany":"독일","West Germany":"독일"})
    if year==1992:overrides[year]={"Czech Republic":"체코슬로바키아","Slovakia":"체코슬로바키아"}
    if year in (1825,1848):
        overrides[year]=overrides[1815] | {"Russian America":"러시아령 아메리카","Kingdom of Brazil":"브라질 제국"}
    if year in (1947,1949,1971,1976,1990,1992):
        for item in raw:
            if item["properties"].get("NAME") in ("Slovakia","Czech Republic","East Germany","West Germany","Bangladesh"):
                item["properties"]["SUBJECTO"]=None
    if year==-3000:
        # Schematic cultural area around the middle and lower Yellow River.
        # Not a political boundary. See the layer notes for sites and limits.
        rim=[[106.6,34.7],[108.5,36.2],[111.6,37.4],[115,37.7],[118,37.1],[119.4,36.4],[118.2,35.1],[115,33.8],[111.8,33.5],[108.7,33.9],[106.6,34.7]]
        raw.append(dict(type="Feature",properties=dict(NAME="Lower Yellow River"),geometry=dict(type="MultiPolygon",coordinates=[[rim]])))
    if year==700:
        supporting_shapes(raw,["Koguryo","Paekche","Silla","Sui Empire"],800,["Silia","Parhae","Tang Empire"],["Göktürks"])
    if year==1100:
        supporting_shapes(raw,["Korea"],1000,["Korea"],["Liao"])
    if year==1200:
        # The source repeats the pre-1127 Song outline. Split the study areas
        # along the Qinling–Huai zone, a schematic boundary, not a surveyed line.
        song=next(a for a in raw if a['properties'].get('NAME')=='Song Empire')
        north=ogr.CreateGeometryFromWkt("POLYGON ((92 32,102 32,106 33,111 33.5,116 32.7,124 33.5,124 44,92 44,92 32))")
        base=geometry(song).MakeValid()
        song['geometry']=json.loads(ogr.ForceToMultiPolygon(base.Difference(north)).ExportToJson())
        raw.append(dict(type="Feature",properties={"NAME":"Liao"},geometry=json.loads(ogr.ForceToMultiPolygon(base.Intersection(north)).ExportToJson())))
    if year==1400:
        supporting_shapes(raw,[],1492,["Korea","Ming Empire"],["Great Khanate"])
    if year==1492:
        supporting_shapes(raw,[],1500,["Aztec Empire","Inca Empire"])
    if year==1530:
        supporting_shapes(raw,["Korea"],1600,["Korea"],["Ming Chinese Empire"])
    if year in (1279,1300):
        # The original Great Khanate area subsumes a tributary kingdom.
        # Separate an approximate Goryeo study area using the 1000 layer.
        origin=next(a for a in read(1000) if a["properties"]["NAME"]=="Korea")
        for item in raw:
            if item["properties"].get("NAME")!="Great Khanate":continue
            g=geometry(item).MakeValid().Difference(geometry(origin).MakeValid())
            item["geometry"]=json.loads(ogr.ForceToMultiPolygon(g).ExportToJson())
        raw.append(origin)
    if year in (1992,1994,2000,2010,2012):
        # The 1994 Swiss feature is degenerate. Use the prior layer for its outline.
        next(i for i in raw if i["properties"]["NAME"]=="Switzerland")["geometry"]=next(i for i in read(1960) if i["properties"]["NAME"]=="Switzerland")["geometry"]
    # The 1914 and 1920 sources group Korea and Taiwan with Japan. Use its own separate
    # polygon components, keeping the relationship to the empire explicit.
    if year==1933:
        # Keep Austria, Danzig and pre-Munich Czechoslovakia distinct until
        # the 1938 layer. Their contiguous neighbours must move together.
        central=("Germany","East Prussia","Poland","Danzig","Austria",
                 "Czechoslovakia","Hungary","Romania","Lithuania")
        supporting_shapes(raw,central,1930,central)
    if year in (1933,1938):
        # The 1938 source unites the peninsula with Manchuria. Reuse the
        # distinct 1930 polygons to show both administrations and the empire.
        japan=next(a for a in raw if a["properties"]["NAME"]=="Empire of Japan")
        earlier=read(1930)
        parts=next(a for a in earlier if a["properties"]["NAME"]=="Empire of Japan")["geometry"]["coordinates"]
        islands=japan["geometry"]["coordinates"]
        islands[:]=[p for p in islands if min(x[0] for x in p[0])>118]
        islands.extend(p for p in parts if min(x[0] for x in p[0])<125 and max(x[1] for x in p[0])>41)
        manchuria=next(a for a in earlier if a["properties"]["NAME"]=="Manchuria")
        manchuria["properties"]["SUBJECTO"]="Empire of Japan"
        raw.append(manchuria)
    if year in (1914,1920,1930,1933,1938):
        japan=next(a for a in raw if a["properties"]["NAME"]=="Empire of Japan")
        parts={"Korea under Japanese rule":[],"Taiwan under Japanese rule":[]}
        keep=[]
        for poly in japan["geometry"]["coordinates"]:
            g=ogr.CreateGeometryFromJson(dump({"type":"Polygon","coordinates":poly}))
            x,y=g.PointOnSurface().GetPoint()[:2]
            if 123<x<131 and 33<y<43 and not (x>129 and y<35):
                parts["Korea under Japanese rule"].append(poly)
            elif 119<x<123 and 21<y<26:
                parts["Taiwan under Japanese rule"].append(poly)
            else:
                keep.append(poly)
        japan["geometry"]["coordinates"]=keep
        for key,coords in parts.items():
            raw.append(dict(type="Feature",properties=dict(NAME=key,SUBJECTO="Empire of Japan"),geometry=dict(type="MultiPolygon",coordinates=coords)))
    labels=names | overrides.get(year,{}) | {"Southern Korean peninsula":"한반도 남부의 여러 사회","Gojoseon":"고조선"}
    entries={}
    index={}
    shapes=[]
    out=[]
    def display(k):
        if year in derived:
            alias={"중화인민공화국":"People's Republic of China","인도":"India","파키스탄":"Pakistan","독일":"Germany","체코슬로바키아":"Czechoslovakia","서독":"West Germany","동독":"East Germany","대한민국":"South Korea","북한":"North Korea","브라질 제국":"Empire of Brazil"}
            if labels[k] in alias:return alias[labels[k]]
        if k=="Vietnam" and year in (1960,1971):return "North Vietnam"
        if year in extra and labels[k] in translations:return translations[labels[k]]
        if labels[k] in translations and labels[k] not in ("후한","명","사산 왕조 페르시아","소련","가마쿠라 막부","로마 제국","프랑크 왕국"): return translations[labels[k]]
        if year==1500 and k=="Chagatai Khanate":return "Inner Asian steppe"
        if year==1914 and k=="Manchu Empire":return "Republic of China"
        if year==1900 and k=="Germany":return "German Empire"
        return k
    for it in raw:
        p=it['properties']
        if not p.get("NAME") or not it.get("geometry"):continue
        k=p['NAME'].strip()
        if k not in labels or not k: continue
        if year<=-2000 and k in ("Ainu","Khoisan"):continue
        if year==-2000 and k=="Hittites":continue
        if year==-300 and k=="Italy":continue
        if year==500 and k in ("Western Roman Empire", "Tuʻi Tonga Empire"):continue
        if year==1200 and k=="Buyid dynasty": continue
        if year==-1500 and k in ("Phrygians","Kush"):continue
        if year==800 and k=="Toltec Empire":continue
        # Ukraine is reduced to a tiny sliver in this layer; omit it.
        if year==1920 and k=="Ukraine":continue
        label=labels[k]
        subject=labels.get((p.get("SUBJECTO") or "").strip())
        code=index.setdefault(label,f"H{token(year)}-{len(index):03}")
        g=geometry(it)
        if g.IsEmpty() or not g.Area():continue
        if g.GetGeometryName()=="POLYGON":
            g=ogr.ForceToMultiPolygon(g)
        shapes.append((code,g))
        entry=entries.setdefault(code,dict(name=label,english=display(k),subject=subject if subject!=label else None,links=[],size=0))
        for poly in g:
            if poly.Area()>entry["size"]:
                center=poly.PointOnSurface()
                a,b,c,d=poly.GetEnvelope()
                entry.update(size=poly.Area(),center=[round(x,5) for x in center.GetPoint()[:2]],span=round(min(150,max(1.2,(b-a)*0.88,(d-c)*1.5)),2))
        out.append(dict(type="Feature",properties=dict(id=code),geometry=it["geometry"]))
    add_locators(year,token,current,index,entries,out,shapes)
    for c in current.values():
        code=locate(shapes,c['center'])
        if code and c['code'] not in entries[code]['links']: entries[code]['links'].append(c['code'])
    # Alternate label points for regional maps are matched to the actual
    # historical geometry. Small modern locator shapes get no extra labels.
    landmarks = [(116.4,39.9),(116,35),(121.5,42),(134,45),(137.8,36.3),
                 (133.5,34.97),(131,32.8),(141.8,43.9)]
    for pair in landmarks+[(x,y) for x in range(-175,180,10) for y in range(-52,75,8)]:
        code=locate(shapes,pair)
        if code and entries[code]["span"]>10:
            entries[code].setdefault("points",[]).append(pair)
    places={c["code"]:c["center"] for c in current.values()}
    for entry in entries.values():
        x,y=entry["center"]
        def distance(code):
            lon,lat=places[code]
            return math.hypot((lon-x+180)%360-180, (lat-y)/max(.05,math.cos(math.radians(y))))
        entry["links"].sort(key=distance)
    # Points that move outside their polygons during topology cleaning.
    corrected={
        -2000:{"아파나시예보 문화":[95.3546,52.628]},
        700:{"마자르족":[37.17628,49.33798]},
        1492:{"칼루사":[-81.79894,27.34581],"아라파호":[-101.93445,37.42199]},
        800:{"불가르족":[27.2275,43.7713],"마자르족":[29.332,46.0861],"아바르":[27,47]},
        1920:{"아제르바이잔":[47.5468,39.1319]},
        1994:{"리히텐슈타인":[9.5676,47.1448]},
    }
    if year in (1992,2000,2010,2012):corrected[year]=corrected[1994]
    for label,center in corrected.get(year,{}).items():
        entries[index[label]]["center"]=center
    if year==1300:entries[index["원"]]["subject"]=None
    if year in (1933,1938):entries[index["만주국"]]["english"]="Manchukuo"
    if year in (1945,1947):
        entries[index["미군정기 남한"]]["subject"]="미국"
    topology=topo(out)
    geoms=topology['objects']['countries']['geometries']
    codes={g['id'] for g in geoms if g.get('arcs')}
    topology["objects"]["countries"]["geometries"]=[g for g in geoms if g['id'] in codes]
    for k in list(entries):
        if k not in codes: del entries[k]
        else: del entries[k]['size']
    topology['entries']=entries
    topology['year']=year
    (dest / f"{year}.json").write_text(dump(topology))
    print(year, len(entries),len(dump(topology)),[(code,v['name']) for code,v in entries.items() if 'KOR' in v['links']])
if __name__=="__main__":
    import sys
    selected = set(map(int,sys.argv[1:]))
    for year,title,focus,summary in eras:
        if not selected or year in selected: assemble(year)
