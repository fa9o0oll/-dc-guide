// يبني بيانات «قائمة أفلامي»: يقرأ data/films/list.txt (القائمة المنظَّفة) و data/films/added.json (ما أُضيف بزر «أضف فيلم»)،
// يطابق كل سطر في TMDB، يسحب تفاصيل كل فيلم (بوستر، تقييم، أين يُعرض في السعودية) وأجزاء سلسلته، ويكتب site/films/data/.
// التثبيت اليدوي في data/films/pins.json يتقدم على المطابقة الآلية. ما لا يتطابق بثقة يُكتب في تقرير ولا يُخمَّن بصمت.
import fs from 'node:fs';
import { tmdb, hasKey } from './lib-tmdb.mjs';
import { search, shape, shapeCollection, detailPath, detailParams, COUNTRY, processFranchises, basicMovie, basicTv, tvEpisodes, seasonsAired, isAnime } from './lib-films.mjs';
import { nameWork, say, sayTitle } from './lib-names.mjs';
if (!hasKey()) { console.error('missing TMDB_API_KEY'); process.exit(1); }
const root = new URL('../', import.meta.url), SRC = new URL('data/films/', root), OUT = new URL('site/films/data/', root), GEN = new URL('data/generated/films/', root);
const rd = (u, fb) => fs.existsSync(u) ? JSON.parse(fs.readFileSync(u)) : fb;
for (const d of [OUT, GEN]) fs.mkdirSync(d, { recursive: true });

const lines = fs.readFileSync(new URL('list.txt', SRC), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map((l, i) => {
  const [title, year, type = '', note = ''] = l.split('|').map(x => x.trim()); return { ord: (i + 1) * 100, key: `${title} | ${year}${type === 'tv' ? ' | tv' : ''}`, title, year: +year || null, type, note: note.replace(/^؟\s*/, ''), ask: note.startsWith('؟') }; });
const pins = rd(new URL('pins.json', SRC), {}), added = rd(new URL('added.json', SRC), []), removed = new Set(rd(new URL('removed.json', SRC), []));
const prevResolved = rd(new URL('resolved.json', GEN), {}), resolved = {}, report = { guesses: [], missing: [], ask: [], seriesWithoutCollection: [] };

// 1) مطابقة كل سطر: تثبيت يدوي ← مطابقة سابقة واثقة ← بحث
const brief = c => ({ id: c.id, title: c.title || c.name, date: c.release_date || c.first_air_date || null, votes: c.vote_count });
await Promise.all(lines.map(async l => {
  const kind = l.type === 'tv' ? 'tv' : 'movie';
  if (pins[l.key]) return void (resolved[l.key] = { id: pins[l.key], kind, how: 'pin' });
  if (prevResolved[l.key]?.how === 'sure') return void (resolved[l.key] = prevResolved[l.key]);
  const r = await search(tmdb, kind, l.title, l.year);
  if (!r.top) return void report.missing.push(l.key);
  resolved[l.key] = { id: r.top.id, kind, how: r.sure ? 'sure' : 'guess' };
  if (!r.sure) report.guesses.push({ line: l.key, chosen: brief(r.top), others: r.scored.slice(1, 4).map(x => brief(x.c)) });
}));

// 2) تفاصيل الأعمال، ثم السلاسل، ثم بقية أجزاء السلاسل المطلوبة كاملة
const providers = {}, films = new Map(), collections = {};
const load = async (kind, id, meta) => { const fid = (kind === 'tv' ? 't' : 'm') + id; if (films.has(fid)) { Object.assign(films.get(fid), { ...meta, ...films.get(fid) }); return films.get(fid); }
  const slot = {}; films.set(fid, slot);
  try { Object.assign(slot, shape(kind, await tmdb(detailPath(kind, id), detailParams(kind)), providers), meta); } catch (e) { films.delete(fid); report.missing.push(`${kind} ${id}: ${e.message}`); return null; }
  return slot; };
await Promise.all(lines.map(l => resolved[l.key] && load(resolved[l.key].kind, resolved[l.key].id, { src: 'list', ord: l.ord, ...(l.ask ? { ask: l.note } : {}), ...(resolved[l.key].how === 'guess' ? { unsure: true } : {}) })));
await Promise.all(added.map((a, i) => load(a.kind === 'tv' ? 'tv' : 'movie', a.tmdb, { src: 'added', ord: 1e6 + i, addedAt: a.at || null, ...(a.from === 'trakt' ? { from: 'trakt' } : {}) })));
const loadCol = async id => { if (collections[id]) return collections[id]; return collections[id] = tmdb('/collection/' + id, { language: 'en-US' }).then(shapeCollection).catch(() => null); };
await Promise.all([...films.values()].filter(f => f.col).map(f => loadCol(f.col)));
for (const id of Object.keys(collections)) { collections[id] = await collections[id]; if (!collections[id]) delete collections[id]; }
for (const l of lines.filter(l => l.type === 'series')) { const f = resolved[l.key] && films.get('m' + resolved[l.key].id), c = f?.col && collections[f.col];
  if (!c) { report.seriesWithoutCollection.push(l.key); continue; }
  await Promise.all(c.parts.map((p, i) => load('movie', p.tmdb, { src: 'list', ord: l.ord + i + 1, via: l.key }))); }
for (const l of lines.filter(l => l.ask)) report.ask.push({ line: l.key, note: l.note });

// 2ب) الأنمي مكانه «أنمياتي» (E109: «اي انمي يكون في بوابة الانميات اكيد، سواء فلم او مسلسل»): لا يدخل القائمة فيلماً ولا مسلسلاً من أي مصدر
// (قائمتك الأولى، وزر الإضافة، وLetterboxd، ومكتبة Trakt). وما في كتالوج «أنمياتي» (رقمه في TMDB هناك) أنمي أياً كانت لغته. وما خرج من هنا
// وليس في قائمة «أنمياتي» يُكتب في data/generated/films/anime-out.json ليُضاف إليها برقمه في MyAnimeList (الترجمة التلقائية تتولاه، E110)
const AC = rd(new URL('site/anime/data/catalog.json', root), { anime: [] }), inAnime = new Set(), myAnime = new Set();
for (const a of AC.anime || []) if (a.tm?.id) { const k = (a.tm.k === 'movie' ? 'm' : 't') + a.tm.id; inAnime.add(k); if (a.ord != null) myAnime.add(k); }
report.trakt = { added: 0, anime: 0 }; report.anime = { out: 0, notInAnime: [] };
for (const [fid, f] of films) if (isAnime(f, inAnime)) { films.delete(fid); report.anime.out++; if (f.from === 'trakt') report.trakt.anime++;
  if (!myAnime.has(fid)) report.anime.notInAnime.push({ id: fid, ...(f.adult ? { adult: 1 } : { title: f.title, year: f.year || null }), kind: f.kind }); }
for (const a of added) if (a.from === 'trakt' && films.has('t' + a.tmdb)) report.trakt.added++;
fs.writeFileSync(new URL('anime-out.json', GEN), JSON.stringify(report.anime.notInAnime, null, 1) + '\n');

// 3) ترجماتنا العربية للنبذات تتقدم على ترجمة TMDB
const tr = rd(new URL('translations.json', SRC), {});
const list = [...films.values()].filter(f => f.id && !removed.has(f.id));
// «دراماتي» (E116): المسلسل الذي لغته الأصلية الكورية فيها آلياً، وdata/films/drama.json يحسم ما تخالف لغتُه في TMDB مكانَه: in يُدخل إليها
// (Pachinko: دراما كورية في MyDramaList ولغتها في TMDB الإنجليزية)، وout يُخرج منها إلى «قائمة أفلامي». المفتاح رقم المسلسل في TMDB والقيمة السبب
const dramaCfg = rd(new URL('drama.json', SRC), {}); report.drama = { in: 0, out: 0, unknown: [] };
for (const [k, v] of [['in', 1], ['out', 0]]) for (const id of Object.keys(dramaCfg[k] || {})) { const f = list.find(x => x.id === 't' + id); if (f) { f.kd = v; report.drama[k]++; } else report.drama.unknown.push(id); }
for (const f of list) if (tr[f.id]) { f.overviewAr = tr[f.id]; f.arSource = 'guide'; }   // ونبذات أعمال +18 تُترجم كغيرها (E69)
list.sort((a, b) => (a.ord ?? 9e9) - (b.ord ?? 9e9) || a.title.localeCompare(b.title, 'en'));

// 3ب) حلقات المسلسلات (E106): ملف لكل مسلسل في site/films/data/episodes/ بمواسمه وحلقاته، وعدد حلقات كل موسم وما عُرض منها (sa) في سجله.
// ترجماتنا لملخصات الحلقات (data/films/translations/episodes/<المسلسل>.json: { "م-ح": "الملخص" }) تتقدم على TMDB العربية.
// وإن تعذّر جلب مسلسل بقي ملفه السابق (وعُدّ ما عُرض منه بتاريخ اليوم)، وملف مسلسل خرج من القائمة يُحذف
const EPD = new URL('episodes/', OUT), TRE = new URL('translations/episodes/', SRC), today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
fs.mkdirSync(EPD, { recursive: true }); report.episodes = { series: 0, episodes: 0, arabic: 0, ours: 0, failed: [] };
const tvs = list.filter(f => f.kind === 'tv');
await Promise.all(tvs.map(async f => { const u = new URL(f.id + '.json', EPD); let file = null;
  try { file = await tvEpisodes(tmdb, f.tmdb); } catch (e) { report.episodes.failed.push(`${f.adult ? '+18 #' + f.tmdb : f.id}: ${e.message}`); file = rd(u, null); }
  if (!file?.seasons?.length) return;
  const tr = rd(new URL(f.id + '.json', TRE), {});
  for (const x of file.seasons) for (const e of x.episodes) { const k = `${x.n}-${e.n}`; if (tr[k]) { e.overviewAr = tr[k]; e.arSource = 'guide'; report.episodes.ours++; } else { delete e.arSource; e.overviewAr = say(e.overviewAr); } e.nameAr = sayTitle(e.nameAr, e.name);   // الأسماء بنطقها (E132)
    report.episodes.episodes++; if (e.overviewAr) report.episodes.arabic++; }
  fs.writeFileSync(u, JSON.stringify(file) + '\n'); f.sa = seasonsAired(file, today); report.episodes.series++; }));
for (const x of fs.readdirSync(EPD)) if (x.endsWith('.json') && !tvs.some(f => f.id + '.json' === x)) fs.unlinkSync(new URL(x, EPD));
console.log('FILMS episodes ' + JSON.stringify(report.episodes));
// على فروع العمل: سطر لكل مسلسل في سجل البناء (ملفات البناء لا تُنزَّل في جلسات Claude)، وعمل +18 برقمه بلا اسم ولا أسماء مواسمه
if (/^refs\/heads\/(?!main$)/.test(process.env.GITHUB_REF || '')) for (const f of tvs) { const x = rd(new URL(f.id + '.json', EPD), null), all = (x?.seasons || []).flatMap(s => s.episodes);
  console.log(`FILMS ep ${f.adult ? '+18 #' + f.tmdb : f.id + ' ' + f.title} | ${f.status} | sa ${JSON.stringify(f.sa || null)} | next ${JSON.stringify(f.next || null)} | seasons ${(x?.seasons || []).map(s => s.n + (s.name && !f.adult ? ' «' + s.name + '»' : '') + ':' + s.episodes.length + (s.episodes[0] && s.episodes[0].n !== 1 ? '@' + s.episodes[0].n : '')).join(', ')} | stills ${all.filter(e => e.still).length}/${all.length} | ar ${all.filter(e => e.overviewAr).length} | nameAr ${all.filter(e => e.nameAr).length} | no-date ${all.filter(e => !e.date).length}`); }

// 4) الكتابة: films.json للبطاقات، more.json للتفاصيل التي تُحمَّل عند الحاجة
for (const f of list) { nameWork(f, f.id); if (f.arSource !== 'guide') f.overviewAr = say(f.overviewAr); }   // الأسماء بنطقها (E132)
const heavy = ['overviewEn', 'overviewAr', 'cast', 'countries', 'arSource', 'titleAr', 'arx', 'directors'];
const light = list.map(f => Object.fromEntries(Object.entries(f).filter(([k]) => !heavy.includes(k))));
const more = Object.fromEntries(list.map(f => [f.id, Object.fromEntries(heavy.filter(k => f[k] !== undefined).map(k => [k, f[k]]))]));
const inList = new Set(list.filter(f => f.kind === 'movie').map(f => f.tmdb));
const usedCols = Object.fromEntries(Object.values(collections).filter(c => c.parts.some(p => inList.has(p.tmdb))).map(c => [c.id, c]));
const write = (u, d) => fs.writeFileSync(u, JSON.stringify(d) + '\n');
write(new URL('films.json', OUT), { generatedAt: new Date().toISOString(), country: COUNTRY, imageBase: 'https://image.tmdb.org/t/p/', films: light });
write(new URL('more.json', OUT), more);
write(new URL('collections.json', OUT), usedCols);
write(new URL('providers.json', OUT), providers);
const fr = await processFranchises(rd(new URL('franchises.json', SRC), {}), {
  listed: (kind, id) => list.some(f => f.kind === kind && f.tmdb === id), byTitle: (t, y) => list.find(f => f.kind === 'movie' && f.title === t && (!y || f.year === y))?.tmdb || null,
  movie: id => { for (const c of Object.values(collections)) { const p = c?.parts?.find(p => p.tmdb === id); if (p) return { title: p.title, date: p.date, year: p.year, poster: p.poster, rating: p.rating }; } return tmdb('/movie/' + id, { language: 'en-US' }).then(basicMovie).catch(() => null); },
  tv: id => tmdb('/tv/' + id, { language: 'en-US' }).then(basicTv).catch(() => null), collection: async id => (collections[id] = await loadCol(id)) });
write(new URL('franchises.json', OUT), { items: fr.items, extras: fr.extras });
report.franchiseProblems = fr.problems;
fs.writeFileSync(new URL('resolved.json', GEN), JSON.stringify(resolved, null, 1) + '\n');
report.counts = { lines: lines.length, films: list.filter(f => f.kind === 'movie').length, tv: list.filter(f => f.kind === 'tv').length, added: list.filter(f => f.src === 'added').length,
  collections: Object.keys(usedCols).length, franchises: Object.keys(fr.items).length, withProviders: list.filter(f => f.prov && (f.prov.stream.length || f.prov.free.length || f.prov.rent.length || f.prov.buy.length)).length,
  adult: list.filter(f => f.adult).length, arabicOverviews: list.filter(f => f.overviewAr).length, ourArabic: list.filter(f => f.arSource === 'guide').length, noPoster: list.filter(f => !f.poster).length };
fs.writeFileSync(new URL('report.json', GEN), JSON.stringify(report, null, 1) + '\n');
console.log('FILMS counts ' + JSON.stringify(report.counts));
console.log('FILMS drama ' + JSON.stringify(report.drama));   // ما حسمه data/films/drama.json، وما فيه وليس في القائمة (unknown)
console.log('FILMS trakt ' + JSON.stringify(report.trakt));   // مسلسلات مكتبتك في Trakt (E108): ما دخل القائمة، وما تُخطّي لأنه أنمي (أعداد بلا أسماء)
console.log('FILMS anime ' + JSON.stringify({ out: report.anime.out, notInAnime: report.anime.notInAnime.map(x => x.adult ? '+18 #' + x.id : `${x.id} ${x.title}`) }));   // E109
for (const g of report.guesses) console.log('FILMS guess ' + JSON.stringify(g));
for (const m of report.missing) console.log('FILMS missing ' + m);
for (const m of report.seriesWithoutCollection) console.log('FILMS series-without-collection ' + m);
for (const m of fr.problems) console.log('FILMS franchise-problem ' + m);
