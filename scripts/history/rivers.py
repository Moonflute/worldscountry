"""Extract reference watercourses from Natural Earth 1:10m river centerlines."""
import json
import sys
from pathlib import Path
from osgeo import ogr

src = ogr.Open("/vsizip/" + str(Path(sys.argv[1]).resolve()))
lines = []
for record in src.GetLayer():
    if record.GetField("name_en") not in [
        "Yellow", "Nile", "Indus", "Tigris", "Euphrates", "Shatt al-Arab"
    ]:
        continue
    geom = record.GetGeometryRef().Simplify(0.025)
    for line in ogr.ForceToMultiLineString(geom):
        lines.append([[round(x, 3), round(y, 3)] for x, y in line.GetPoints()])
Path(__file__).with_name("rivers.json").write_text(json.dumps(lines, separators=(",", ":"))+"\n")
