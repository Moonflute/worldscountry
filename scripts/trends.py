"""Export sparse WDI series for the country reader. Pass the download directory."""
import json, sys
from pathlib import Path
from urllib.request import urlopen
folder = Path(sys.argv[1])
folder.mkdir(parents=True, exist_ok=True)
root = Path(__file__).resolve().parents[1] / "public/data"
codes = {c["code"] for c in json.loads((root/"countries.json").read_text()).values()}
years = sorted(set(range(1960,2025,5)) | {1994,2024})
indicators = {"population":"SP.POP.TOTL","income":"NY.GDP.PCAP.CD","gdp":"NY.GDP.MKTP.CD","life":"SP.DYN.LE00.IN","birth":"SP.DYN.TFRT.IN","urban":"SP.URB.TOTL.IN.ZS"}
series = {}
for metric, name in indicators.items():
    path = folder / (name+".json")
    if not path.exists():
        url = f"https://api.worldbank.org/v2/country/all/indicator/{name}?format=json&date=1960:2024&per_page=20000"
        path.write_bytes(urlopen(url).read())
    header,rows=json.loads(path.read_text())
    assert header["pages"]==1
    for row in rows:
        code,year,value=row["countryiso3code"],int(row["date"]),row["value"]
        if code not in codes or year not in years or value is None:continue
        rounded=round(value) if metric in ["population","income","gdp"] else round(value,2)
        values=series.setdefault(code,{}).setdefault(metric,[None]*len(years))
        values[years.index(year)]=rounded
(root/"trends.json").write_text(json.dumps(dict(years=years,series=series),separators=(',',':')))
print(len(series),"country and territory series")
