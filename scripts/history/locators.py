"""Supplement small places omitted by the generalised historical basemap.

These Natural Earth map units are locators only. Their extent is never
evidence of an administrative boundary, maritime claim or historical area.
"""
from functools import lru_cache
import json
from pathlib import Path
from osgeo import ogr

public = Path(__file__).resolve().parents[2] / "public"
# First reference layer, framing in degrees around a representative island.
# Keep the order stable: 800–816 is a separate ID range after the source IDs.
locations = {
    "BHR": (-2000, 1.2),
    "MDV": (1200, 5.8),
    "MCO": (1300, 0.22),
    "SGP": (1300, 0.72),
    "FSM": (1200, 1.2),
    "CPV": (1492, 5),
    "STP": (1500, 2.6),
    "COM": (1600, 3.7),
    "SLB": (1600, 9),
    "MUS": (1650, 1.35),
    "VUT": (1650, 7),
    "SYC": (1783, 1.1),
    "PLW": (1783, 2.4),
    "MHL": (1783, 5.5),
    "NRU": (1800, 0.19),
    "KIR": (1800, 2.5),
    "TUV": (1800, 2.3),
}
# Retain the existing public IDs for the two colonial polygons. Split the
# Gilbert and Ellice islands' shared administration into two reading paths.
prior = {"VUT": "뉴헤브리디스", "KIR": "길버트 엘리스 제도"}


@lru_cache(maxsize=None)
def islands(iso, pohnpei):
    source = ogr.Open(str(public / "detail" / (iso + ".json")))
    feature = next(iter(source.GetLayer(0)))
    shape = ogr.ForceToMultiPolygon(feature.GetGeometryRef().Clone())
    if pohnpei:
        shape = ogr.ForceToMultiPolygon(max(shape, key=lambda p: p.Area()).Clone())
    # Retain small islands, simplify the shoreline and keep it within the
    # precision of the output grid. Some reef islets can collapse on export.
    return ogr.ForceToMultiPolygon(shape.SimplifyPreserveTopology(0.007).MakeValid())


def add_locators(year, token, current, index, entries, out, shapes):
    records = {c['code']: (name, c) for name, c in current.items()}
    for i, (iso, (start, span)) in enumerate(locations.items()):
        if year < start:
            continue
        name, place = records[iso]
        version = index.pop(prior.get(iso), None)
        if version:
            out[:] = [f for f in out if f["properties"]["id"] != version]
            shapes[:] = [(code, g) for code, g in shapes if code != version]
        else:
            version = f"H{token(year)}-{800+i}"
            assert version not in entries
        assert name not in index, (year, iso, name)
        index[name] = version
        geom = islands(iso, iso == 'FSM' and year <= 1600)
        # Some coarse coastlines extend into Singapore or Monaco. Excise
        # overlaps before dissolving to keep map hit tests unambiguous.
        if iso in ("SGP", "MCO"):
            west, east, south, north = geom.GetEnvelope()
            for j, (key, shape) in enumerate(shapes):
                a, b, c, d = shape.GetEnvelope()
                if b < west or east < a or d < south or north < c:
                    continue
                if shape.Intersects(geom):
                    clipped = shape.MakeValid().Difference(geom)
                    assert not clipped.IsEmpty()
                    shapes[j] = key, clipped
                    out[j]["geometry"] = json.loads(clipped.ExportToJson())
        assert len(shapes) == len(out)
        # Tarawa is the Gilbert Islands administrative hub and the location of
        # the 1943 battle. The modern map's reference point is on Kiritimati.
        center = [173.12135, 1.36335] if iso == 'KIR' else place['center']
        dot = ogr.Geometry(ogr.wkbPoint)
        dot.AddPoint_2D(*center)
        if not geom.Contains(dot):
            # A detailed island may be narrower than a generalised label
            # point. Keep the anchor on the nearest actual patch of land.
            point = min(geom, key=lambda g: g.Distance(dot)).PointOnSurface()
            center = [round(v, 5) for v in point.GetPoint()[:2]]
        entries[version] = dict(name=name, english=place['english'], subject=None,
                                links=[iso], center=center, span=span, locator=iso, size=geom.Area())
        shapes.append((version, geom))
        out.append(dict(type="Feature", properties={"id": version},
                        geometry=json.loads(geom.ExportToJson())))
