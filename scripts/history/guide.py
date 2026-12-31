"""Compile an explicit entity index. Geography never supplies succession edges."""
from pathlib import Path
import json
folder = Path(__file__).resolve().parent
dest = folder.parents[1] / "public/history"
def read(p):
    return json.loads(p.read_text())
def save(name, obj):
    (dest/name).write_text(json.dumps(obj, ensure_ascii=False, separators=(',',':'))+'\n')
era_list = read(folder/'eras.json')
groups = read(folder/'continuity.json')
events = read(folder/'events.json')
current = read(dest.parent/'data/countries.json')
present = {c['code']:name for name,c in current.items()}
successors = "RUS UKR BLR EST LVA LTU MDA GEO ARM AZE UZB TKM KAZ KGZ TJK".split()
states = {}
index = {}
for year, _, focus, _ in era_list:
    entries=read(dest/f'{year}.json')['entries']
    assert focus in {v["name"] for v in entries.values()},(year,focus)
    for code,c in entries.items():
        name=c['name']
        index.setdefault(name,[code,year,name,c['english']])
        keys=[key for key,(start,end,*labels) in groups.items() if start<=year<=end and name in labels]
        assert len(keys)<=1,(year,name,keys)
        key = keys[0] if keys else None
        if not key and year==1994:
            # Only explicitly selected present-day successor states of the USSR.
            key = next((iso for iso in successors if present[iso]==name), None)
        if key: states.setdefault(key,[]).append([code,year,name])
for key in groups:
    if key not in states: raise ValueError("No mapped version for "+key)
for code,name in present.items():
    if code in states or any(code in row[1:3] for row in events):
        states.setdefault(code,[]).append([code,None,name])
for key,rows in states.items():
    assert len(set(r[1] for r in rows))==len(rows),(key,rows)
for year,origin,target,kind,detail in events:
    assert origin in states and target in states and origin!=target,(origin,target)
    assert states[origin][0][1]<=year,(origin,year)
    assert year != 0 and kind and detail
save('guide.json',dict(states=states,events=sorted(events,key=lambda e:e[0])))
save('find.json',list(index.values()))
print(len(states),'linked entities,',len(events),'events,',len(index),'names')
