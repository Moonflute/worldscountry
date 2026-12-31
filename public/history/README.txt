Historical boundaries of world countries and cultural regions
Copyright André Ourednik and contributors
https://github.com/aourednik/historical-basemaps/tree/2bc211ee968eef5706857a171e68c199ae47c80f
GNU General Public License v3. See COPYING.txt. No warranty.

World Atlas, 2026–2027 adaptation. The historical map data is distributed
under the same GPL v3. The 54 unmodified upstream GeoJSON layers and
upstream license are available in sources.zip. Korean labels, the dated
catalog and the editable conversion scripts are available at
https://github.com/Moonflute/worldscountry/tree/main/scripts/history

Each signed-year .json file contains a TopoJSON map, feature records and
map label coordinates. Negative years represent BCE, with no year zero.
The distribution build adds bounding boxes and approximate drawing areas.
We select named polygons, localize or qualify labels, dissolve components
and simplify the representation. A named area can be a cultural region,
empire, colony, occupation zone or state. Some layers are sparse. Blank
areas do not imply empty land. Boundaries, sites and dates are approximate
educational reconstructions. Different sources can disagree.

Annual navigation and coverage

The 66 reference maps cover intervals listed in scripts/history/ranges.json.
Each row gives the first year inclusive, reference map year and, where
needed, the main upstream year used for a composite map. The next row
starts a new interval. The atlas can change names, administrations,
profiles, historical links and events within an interval. A year selected
in the reader is distinct from the date of the underlying geometry.
Boundary changes may therefore precede or lag events by many years.
Original shape IDs remain stable. For the date-specific display, use the
app or the atlas_by_year view in data/countries.sqlite.

Selected editorial changes

* The 3000 BCE Yellow River region is a schematic illustration around
  the middle and lower river. The Indus area at that date represents
  the early Harappan phase. Political borders cannot be inferred.
* Early Korean and Japanese areas use nearby periods to illustrate
  Gojoseon, the peninsula's southern societies, Baekje, Gaya and the
  Jomon, Yayoi and Yamato periods. Ancient locations and dates, especially
  early foundation traditions, are uncertain.
* The 230, 270 and 350 CE maps use the 300 layer with approximate regions
  around the Sichuan basin, Qinling, Huai and Yangtze and, for 350, a
  supporting outline from 400. They illustrate the Three Kingdoms,
  the early Jin and the Eastern Jin and Sixteen Kingdoms period. The
  subdivision is schematic and omits many smaller polities.
* East Asian updates in 700 use outlines from 800. Goryeo is separated
  on the 1100, 1279 and 1300 maps using the 1000 layer. The Song and Jin
  areas in 1200 use a schematic Qinling–Huai division. The 1400 map uses
  outlines from 1492 for Ming and Joseon. The 1492 map supplements the
  Aztec and Inca areas from 1500. The 1530 map uses Korea from 1600.
* In 1500 the area called Chagatai Khanate by the source extends across
  Mongolia and into northeast Asia. We use a geographic label for the
  Inner Asian steppe to avoid suggesting a single ruling state.
* The 1825 and 1848 study maps combine parts of the Americas from 1871
  with the 1815 layer. Regional labels illustrate the independence era.
  Many boundaries were different or contested at the time.
* Korean and Taiwanese components are separated from the Japanese
  Empire on early 20th-century maps, retaining their colonial status.
  The 1933 layer incorporates Central European outlines from 1930 into
  the 1938 reference to retain pre-annexation Austria and Czechoslovakia.
  The 1938 layer draws on earlier data for Korea and Manchukuo.
* The 1947 and 1949 maps regroup the 1945 source components to show
  partition in South Asia, the changes in Korea and Germany and a change
  of government in mainland China. These do not trace shifting front lines.
* Maps for 1960 and 1971 illustrate the military division in Vietnam
  near the 17th parallel. The 1971, 1976 and 1990 layers reuse components
  of the 1960 map for Bangladesh and the reunifications of Vietnam and
  Germany. The 1992 layer combines Czech and Slovak areas from 1994.
* Anachronistic labels have been adjusted, including China in 1914,
  Soviet Russia in 1920, the Danish West Indies before 1917, and the
  British Indian subcontinent in 1945. A tiny remnant polygon for Ukraine
  is omitted in 1920. Late layers with a degenerate Swiss polygon use its
  1960 outline. Other source inaccuracies may remain.
* Small places missing or poorly represented in the generalised originals
  receive locators from Natural Earth, using the map units in public/detail.
  These cover BHR, MDV, MCO, SGP, FSM, CPV, STP, COM, SLB, MUS, VUT, SYC,
  PLW, MHL, NRU, KIR and TUV at selected dates. The reader marks them as
  location guides. Their outlines illustrate modern land only. Reclamation,
  smaller islands, historical territory, maritime limits and administration
  can differ considerably. Nan Madol uses Pohnpei alone in early periods.
  The Gilbert and Ellice islands have separate reading paths during their
  shared colonial administration. Existing IDs for the Gilbert and Ellice
  islands and New Hebrides have been retained for 1933 and 1938. A locator
  field in the map and database identifies these entries by current code.
* Background relief, coastlines and river paths use modern reference
  data from Natural Earth, public domain, https://www.naturalearthdata.com/
  River paths do not reconstruct the historical courses of these rivers.

Location links use point containment and separately curated regional
reading paths. Chronological identity, changes of rule, cultural influence
and events are edited independently. Links are selective and do not
imply automatic legal succession. Selected conflict markers indicate
representative battle and campaign locations during inclusive intervals.
Coalitions can change over time. These markers cannot establish military
fronts, territorial control or present-day operational conditions.

The app links to historical texts, translations, archaeological records
and secondary sources for its own Korean summaries. Consult each entry's
references or scripts/history/references.json for the original works.
