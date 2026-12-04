#!/usr/bin/env python3
# يضيف نظام الكتابة العربي (arab) إلى جدولي GSUB وGPOS في خط عربي لا يحمله، بميزات DFLT نفسها.
# السبب (E112): Handjet من Google Fonts وFontsource 5.3.1 ميزاته العربية (init وmedi وfina وrlig) تحت DFLT وحده،
# وHarfBuzz (Chrome وAndroid وFirefox) يرجع إلى DFLT فتتصل الحروف، وCoreText (كل متصفح على iPhone، وSafari على Mac)
# لا يشكّل العربية إلا بـarab، فتظهر الحروف منفصلة. الاستعمال: python3 scripts/font-arab-script.py <المصدر> <الناتج>
import copy, sys
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables as ot

src, dst = sys.argv[1], sys.argv[2]
f = TTFont(src)
for tag in ('GSUB', 'GPOS'):
    if tag not in f: continue
    sl = f[tag].table.ScriptList
    if any(r.ScriptTag == 'arab' for r in sl.ScriptRecord): continue
    dflt = next(r for r in sl.ScriptRecord if r.ScriptTag == 'DFLT')
    rec = ot.ScriptRecord(); rec.ScriptTag = 'arab'; rec.Script = copy.deepcopy(dflt.Script)
    sl.ScriptRecord.append(rec); sl.ScriptRecord.sort(key=lambda r: r.ScriptTag); sl.ScriptCount = len(sl.ScriptRecord)
f.flavor = 'woff2'
f.save(dst)
print(dst, {t: [r.ScriptTag for r in f[t].table.ScriptList.ScriptRecord] for t in ('GSUB', 'GPOS') if t in f})
