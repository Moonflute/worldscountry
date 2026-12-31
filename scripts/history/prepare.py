"""Build the GPL-3.0 historical layers. Requires Python GDAL and mapshaper on PATH."""
from pathlib import Path
import json, zipfile, math, subprocess
from osgeo import ogr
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
for y in (1500,1600,1650,1700,1783,1815,1871):
    overrides.setdefault(y,{})["Korea"]="조선"
for y in (1900,1914):
    overrides[y]["United States Virgin Islands"]="덴마크령 서인도 제도"
translations={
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
def assemble(year):
    raw=read(year)
    if year==-3000:
        # Schematic cultural area around the middle and lower Yellow River.
        # Not a political boundary. See the layer notes for sites and limits.
        rim=[[106.6,34.7],[108.5,36.2],[111.6,37.4],[115,37.7],[118,37.1],[119.4,36.4],[118.2,35.1],[115,33.8],[111.8,33.5],[108.7,33.9],[106.6,34.7]]
        raw.append(dict(type="Feature",properties=dict(NAME="Lower Yellow River"),geometry=dict(type="MultiPolygon",coordinates=[[rim]])))
    if year==1279:
        # The original Great Khanate area subsumes a tributary kingdom.
        # Separate an approximate Goryeo study area using the 1000 layer.
        origin=next(a for a in read(1000) if a["properties"]["NAME"]=="Korea")
        for item in raw:
            if item["properties"].get("NAME")!="Great Khanate":continue
            g=geometry(item).MakeValid().Difference(geometry(origin).MakeValid())
            item["geometry"]=json.loads(ogr.ForceToMultiPolygon(g).ExportToJson())
        raw.append(origin)
    if year==1994:
        # The 1994 Swiss feature is degenerate. Use the prior layer for its outline.
        next(i for i in raw if i["properties"]["NAME"]=="Switzerland")["geometry"]=next(i for i in read(1960) if i["properties"]["NAME"]=="Switzerland")["geometry"]
    # The 1914 and 1920 sources group Korea and Taiwan with Japan. Use its own separate
    # polygon components, keeping the relationship to the empire explicit.
    if year in (1914,1920):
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
    labels=names | overrides.get(year,{})
    entries={}
    index={}
    shapes=[]
    out=[]
    def display(k):
        if labels[k] in translations: return translations[labels[k]]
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
    for c in current.values():
        code=locate(shapes,c['center'])
        if code: entries[code]['links'].append(c['code'])
    # Alternate label points for regional maps are matched to the actual
    # historical geometry. No modern name or border is used for placement.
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
        800:{"불가르족":[27.2275,43.7713],"마자르족":[29.332,46.0861],"아바르":[27,47]},
        1920:{"아제르바이잔":[47.5468,39.1319]},
        1994:{"리히텐슈타인":[9.5676,47.1448]},
    }
    for label,center in corrected.get(year,{}).items():
        entries[index[label]]["center"]=center
    if year==1945:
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
    for year,title,focus,summary in eras:
        assemble(year)
