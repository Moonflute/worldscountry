"""Subset the OFL Noto Serif KR variable font. Pass the original TTF path."""
from pathlib import Path
import json,sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
root=Path(__file__).resolve().parents[1]
names=list(json.loads((root/"public/data/countries.json").read_text()))
for path in (root/"public/history").glob("*.json"):
    if not path.stem.lstrip("-").isdigit(): continue
    names+= [v["name"] for v in json.loads(path.read_text())["entries"].values()]
for filename,field in (("changes","name"),("wars","title")):
    names+=[row[field] for row in json.loads((root / "scripts/history" / (filename+".json")).read_text())]
for filename,field in (("comparisons",3),("eras",1)):
    names+=[row[field] for row in json.loads((root / "scripts/history" / (filename+".json")).read_text())]
names+=[v[2] for v in json.loads((root/"public/history/frontier-names.json").read_text())]
font=TTFont(sys.argv[1],recalcTimestamp=False)
s=subset.Subsetter()
s.populate(text="".join(names))
s.subset(font)
font=instantiateVariableFont(font,{"wght":680},inplace=True)
font.flavor="woff2"
for rec in font["name"].names:
    if rec.nameID in [1,3,4,6,16]:
        rec.string=("AtlasSerif" if rec.nameID==6 else "Atlas Serif").encode(rec.getEncoding())
font.save(root/"public/fonts/atlas-serif.woff2")
