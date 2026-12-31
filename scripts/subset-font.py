"""Rebuild the Korean webfont after adding names or UI copy. Requires fonttools[woff]."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
sources = list((root / 'src').rglob('*.ts*'))
sources.extend(root / 'public/data' / name for name in ('cities.json', 'countries.json'))
sources.extend((root / "public/history").glob("*.json"))
sources.extend((root / "scripts/history").glob("*.json"))
text = ''.join(path.read_text(encoding='utf8') for path in sources)
codes = {ord(c) for c in text if '가' <= c <= '힣'} | set(range(0x3131, 0x3165))
font = TTFont(root / 'node_modules/@fontsource-variable/pretendard/files/pretendard-korean-wght-normal.woff2',recalcTimestamp=False)
options = subset.Options()
options.name_IDs = ['*']
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=codes)
subsetter.subset(font)
for record in font['name'].names:
    name = record.toUnicode().replace('Pretendard Variable','Atlas Sans KR').replace('PretendardVariable','AtlasSansKR')
    record.string = name.encode(record.getEncoding())
font.save(root / 'public/fonts/atlas-kr.woff2')
