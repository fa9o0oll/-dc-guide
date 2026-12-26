// تجربة: يطبّق أسماء النطق على بيانات الموقع المحفوظة كما سيفعل بناء الليل
import { readFileSync, writeFileSync } from 'node:fs'; import { nameWork, nameLinks, say } from '../scripts/lib-names.mjs';
const j = f => JSON.parse(readFileSync(f)), w = (f, d) => writeFileSync(f, JSON.stringify(d));
for (const g of ['dc', 'marvel', 'fate']) { const f = `site/${g}/data/catalog.json`, d = j(f), L = Array.isArray(d.works) ? d.works : Object.values(d.works); for (const r of L) if (r.tmdb) { nameWork(r, (r.seasons ? 't' : 'm') + r.tmdb); if (r.arSource !== 'guide') r.overviewAr = say(r.overviewAr); } w(f, d); }
{ const f = 'site/games/data/games.json', d = j(f); d.games.forEach(g => nameLinks(nameWork(g, 'g' + g.id))); w(f, d); }
{ const f = 'site/films/data/more.json', d = j(f); for (const [k, m] of Object.entries(d)) { nameWork(m, k); if (m.arSource !== 'guide' && m.overviewAr) m.overviewAr = say(m.overviewAr); } w(f, d); }
