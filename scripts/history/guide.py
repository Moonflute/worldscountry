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
places = {}
maps = {}
changes = read(folder/'changes.json')
ranges = read(folder/'ranges.json')
regions=read(folder/'regions.json')
articles=read(folder/'articles.json')
regional={}
def label(year,base):
    return next((r for r in changes if r['base']==base and r['from']<=year<=r['to']),None)
def add_place(year,code,name):
    ref=next(y for start,y,*_ in reversed(ranges) if start<=year)
    entry=maps[ref][code]
    paths=regional[ref]
    # A regional reading path supplements a single modern geographic point.
    # It is independent of the physical location index and the succession graph.
    for iso in sorted(set(entry['links']) | {iso for iso,ids in paths.items() if code in ids}):
        if iso in paths and code not in paths[iso]:continue
        rows=places.setdefault(iso,[])
        row=[year,code,name]
        if row not in rows:rows.append(row)
for year, _, focus, _ in era_list:
    entries=read(dest/f'{year}.json')['entries']
    maps[year] = entries
    names={r['name']:k for k,r in entries.items()}
    assert focus in names,(year,focus)
    paths=regional[year]={}
    for iso,start,end,*labels in regions:
        assert iso in present,iso
        if start<=year<=end:
            choices=[names[n] for n in labels if n in names]
            if choices:
                assert iso not in paths,(iso,year)
                paths[iso]=choices
    for code,c in entries.items():
        name=c['name']
        change=label(year,name)
        actual=change['name'] if change else name
        if actual==name:index.setdefault(name,[code,year,name,c['english']])
        add_place(year,code,actual)
        keys=[key for key,(start,end,*labels) in groups.items() if start<=year<=end and actual in labels]
        assert len(keys)<=1,(year,name,keys)
        key = keys[0] if keys else None
        if not key and year>=1994:
            # Only explicitly selected present-day successor states of the USSR.
            key = next((iso for iso in successors if present[iso]==name), None)
        if key: states.setdefault(key,[]).append([code,year,actual])
# Alternate labels must lead to the requested year, even when they share a polygon.
for rule in changes:
    year=rule['from']
    ref=next(y for start,y,*_ in reversed(ranges) if start<=year)
    row=next(((k,r) for k,r in maps[ref].items() if r['name']==rule['base']),None)
    assert row,rule
    code,c=row
    name=rule['name']
    addr=(('bc'+str(-year) if year<0 else str(year))+'/') if year!=ref else ''
    index.setdefault(name,[addr+code,year,name,rule['english']])
    add_place(year,code,name)
    # A change can end between two maps, as for Goryeo and Joseon in 1392.
    after=rule['to']+1 or 1
    if rule['base']!=name and after<=max(maps) and not label(after,rule['base']):
        next_year=next(y for start,y,*_ in reversed(ranges) if start<=after)
        for k,other in maps[next_year].items():
            if other['name']==rule['base']:
                add_place(after,k,other['name'])
# Include the opening of dated readings even between reference maps.
for name,start,end,*_ in articles:
    if start is None:continue
    ref=next(y for first,y,*_ in reversed(ranges) if first<=start)
    for code,c in maps[ref].items():
        rule=label(start,c['name'])
        if name==(rule['name'] if rule else c['name']):
            add_place(start,code,name)
def address(name,year):
    ref=next(y for start,y,*_ in reversed(ranges) if start<=year)
    addr=(('bc'+str(-year) if year<0 else str(year))+'/') if year!=ref else ''
    for code,c in maps[ref].items():
        rule=label(year,c['name'])
        actual=rule['name'] if rule else c['name']
        if actual==name:
            return [addr+code,year,name,rule['english'] if rule else c['english']]
    raise ValueError(f"{name} not mapped in {year}")
# A ruler, a capital and the name of the country can lead to different years.
for name,year in read(folder/'search-years.json').items():
    match=address(name,year)
    add_place(year,match[0].split('/')[-1],name)
    index[name]=match
highlights={}
# A short-lived administration can fall entirely between two map dates.
# Keep local milestones accessible from it, without assigning a succession
# edge just because the same island is used to locate different governments.
local={}
for year,name,topic,*terms in sorted(read(folder/'moments.json')):
    path=address(name,year)[0]
    ref=next(y for start,y,*_ in reversed(ranges) if start<=year)
    locator=maps[ref][path.split('/')[-1]].get('locator')
    if locator:local.setdefault(locator,[]).append([path,year,topic])
    points=highlights.setdefault(name,[])
    assert not points or points[-1][1]<year,(year,name)
    points.append([path,year,topic])
    if len(index[name])==4:index[name].append([])
    index[name][4].append([path,year,topic,*terms])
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
save('guide.json',dict(states=states,events=sorted(events,key=lambda e:e[0]),highlights=highlights,local=local))
save('find.json',list(index.values()))
save('places.json',{iso:sorted(rows,reverse=True) for iso,rows in places.items()})
print(len(states),'linked entities,',len(events),'events,',len(index),'names')
