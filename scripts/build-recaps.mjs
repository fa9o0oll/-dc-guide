// يبني ملخصات «ما فات» (E120) للبوابات من data/recaps (scripts/lib-recaps.mjs): ملف لكل عمل في بيانات بوابته
// (site/films/data/recaps/t<رقم>.json وm<رقم>.json للمسلسلات والأفلام، تقرؤها «قائمة أفلامي» و«دراماتي» ودليلا DC ومارفل؛
//  وsite/anime/data/recaps/a<رقم>.json لـ«أنمياتي» ودليل Fate؛ وsite/games/data/recaps/g<رقم>.json لـ«ألعابي»)،
// وفهرس في كل منها (recaps.json) بما كُتب، فلا تطلب الصفحة ملفاً لا وجود له. ملف فيه خطأ لا يُنشر، ويُطبع خطؤه (والبناء يكمل).
// ومع كل ملخص صوره ومقاطعه («ابيك ترفق صور بالملخصات … او حتى المقاطع المرفقه الداعمه للملخص»):
//   لقطات الحلقات التي يرويها كل مشهد: من ملفات الحلقات المبنية (site/films/data/episodes وsite/anime/data/eps)، وإلا من TMDB
//   ومقاطع رسمية لكل جزء شاهدته (ملخص رسمي أولاً، ثم الإعلان): TMDB للمسلسلات والأفلام، وإعلان MyAnimeList (Jikan) للأنمي، وIGDB للألعاب
//   وصور الأفلام والألعاب لمشاهدها بترتيبها، ورسوم شخصيات الأنمي لقائمة «تذكّر» (Jikan). لا صور لممثلين: شخصيات العمل الحي بالحرف الأول
//   وفي كل مشهد (E121): رسم الشخصية عند ذكرها (AniList بأسمائها الأخرى، charsFor في lib-recaps.mjs)، ومقطع حدثه الرسمي (beatClips أدناه)
// وما جُلب من الشبكة يُحفظ في data/generated/recaps/media.json، فإن تعذّرت الشبكة بقي ما سبق. ومقاطع الجزء الذي ينتظرك لا تُجلب (تحرق).
//   node scripts/build-recaps.mjs            (RECAPS_OFFLINE=1: بلا شبكة، من الملفات المبنية والمحفوظ وحده)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRecaps, slim, PORTAL, charsFor, clipEp, matchChar, namesOf } from './lib-recaps.mjs';
import { wikiPages, wikiFiles, pickImage, titlesFor, epTitles, tagWorks, tagsIn, rankFilm, untaggedOk, wikiShots, filmTitles, ownFace, faceCrop, actorIn, actorKey, nameKeys, fileSeason } from './lib-wiki.mjs';
import { tmdb, hasKey } from './lib-tmdb.mjs';

const root = process.env.RECAPS_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // RECAPS_ROOT: مجلد آخر (للفحص)
const OFF = process.env.RECAPS_OFFLINE === '1', CACHE = path.join(root, 'data/generated/recaps/media.json');
const all = loadRecaps(root), bad = all.filter(r => r.errs.length), good = all.filter(r => !r.errs.length);
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); } catch { return null; } };
let cache = {}; try { cache = JSON.parse(fs.readFileSync(CACHE, 'utf8')) || {}; } catch {}
const fresh = {}, notes = { net: 0, fail: 0 };
const UA = { 'User-Agent': 'watch-guide-recaps (github.com/fa9o0oll/-dc-guide)' };
const wait = ms => new Promise(r => setTimeout(r, ms));
// مرة لكل مفتاح: من الشبكة إن أمكن، وإلا المحفوظ
async function net(key, fn) { if (key in fresh) return fresh[key]; if (OFF) return (fresh[key] = cache[key] ?? null);
  try { notes.net++; const v = await fn(); fresh[key] = v ?? cache[key] ?? null; } catch { notes.fail++; fresh[key] = cache[key] ?? null; } return fresh[key]; }
const ORDER = ['Recap', 'Trailer', 'Teaser', 'Clip', 'Featurette', 'Opening Credits'];
const pickVids = list => (list || []).filter(v => v.site === 'YouTube' && /^[\w-]{6,20}$/.test(v.key || '') && ORDER.includes(v.type))
  .sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || (b.official ? 1 : 0) - (a.official ? 1 : 0) || String(b.published_at || '').localeCompare(String(a.published_at || '')))
  .slice(0, 2).map(v => ({ k: v.key, n: String(v.name || v.type).slice(0, 90), y: v.type }));
// ---------- مقاطع المشاهد (E121): قائمة مقاطع الجزء الرسمية كلها تُحفظ ([[رقمها، نوعها، اسمها، رسمي؟، تاريخها]]، المفتاح <العمل>/vl)،
// فيختار منها كاتب الملخص مقطع كل حدث (v في المشهد)، ويُتحقق هنا أن ما اختاره منها. وفي المسلسل يلتحق بمشهد الحلقة وحده
// المقطع الذي يسمّي حلقته («Season 2 Episode 6 Clip»): مقطع منها أولاً، ثم إعلانها
const listVids = list => (list || []).filter(v => v.site === 'YouTube' && /^[\w-]{6,20}$/.test(v.key || '') && v.type !== 'Bloopers')
  .map(v => [v.key, v.type || '', String(v.name || '').slice(0, 100), v.official ? 1 : 0, String(v.published_at || '').slice(0, 10)]);
const asTm = vl => (vl || []).map(([key, type, name, o, d]) => ({ site: 'YouTube', key, type, name, official: !!o, published_at: d }));
const AUTO = ['Clip', 'Trailer', 'Teaser'], clipNote = { bad: 0, auto: 0, set: 0 };
// مشاهد الجزء بمقاطعها: ما اختاره الكاتب (إن كان من مقاطع العمل، أو لا قائمة تُفحص بها)، ثم ما يسمّي حلقة المشهد. لا تغيير: null
function beatClips(sum, lists, { season, key } = {}) { if (!Array.isArray(sum)) return null; const all = lists.flat().filter(Boolean), by = new Map(all.map(x => [x[0], x])); let ch = 0;
  const out = sum.map(b => { let v = [];
    if (b.v != null) { for (const k of [].concat(b.v)) { const x = by.get(k); if (x || !all.length) { v.push(x ? { k, n: x[2], y: x[1] } : { k }); clipNote.set++; } else { clipNote.bad++; console.log(`RECAP ${key}: المقطع ${k} ليس من مقاطع العمل الرسمية، فلم يُعرض`); } } ch = 1; }
    else if (season && b.e?.length === 1) { const e = b.e[0], seen = new Set();
      const hit = [...(lists[0] || []).filter(x => clipEp(x[2], season) === e), ...(lists[1] || []).filter(x => clipEp(x[2], season, true) === e)]
        .filter(x => AUTO.includes(x[1]) && !seen.has(x[0]) && seen.add(x[0])).sort((a, b) => AUTO.indexOf(a[1]) - AUTO.indexOf(b[1]) || b[3] - a[3]);
      v = hit.slice(0, 2).map(x => ({ k: x[0], n: x[2], y: x[1], a: 1 })); if (v.length) { ch = 1; clipNote.auto += v.length; } }
    return v.length ? { ...b, v } : (b.v != null ? (({ v: _, ...r }) => r)(b) : b); });
  return ch ? out : null; }
// AniList بأرقام MyAnimeList حين يتعطل Jikan (تعطل يوم 16 ديسمبر 2026 فلم يصل إعلان ولا رسم شخصية): الإعلان والشخصيات الرئيسية والمساندة
async function anilist(id) { const query = 'query($id:Int){Media(idMal:$id,type:ANIME){trailer{id site}characters(sort:[ROLE,RELEVANCE],perPage:50){edges{role node{name{full}image{large}}}}}}';
  const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { ...UA, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ query, variables: { id } }), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('anilist ' + r.status); await wait(700); return (await r.json())?.data?.Media || null; }
const AL = new Map(), alOf = id => { if (!AL.has(id)) AL.set(id, anilist(id).catch(() => null)); return AL.get(id); };
// شخصيات العمل في AniList بأسمائها كلها (الكامل والأول والأخرى: «Saber» اسم آخر لـArtoria Pendragon، و«Rin Tohsaka» لـRin Toosaka)، صفحتان على الأكثر:
// [[الاسم الكامل، الأول، [الأسماء الأخرى]، الرسم]]. ولكل شخصية في الملخص صورتها عند ذكرها (E121)
// طلب إلى AniList، ومع «كثرة الطلبات» (429) انتظار ما يطلبه (دقيقة على الأكثر) ثم محاولة ثانية
let alBusy = 0;
async function alQuery(query, variables) { for (let i = 0; i < 2; i++) {
    const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { ...UA, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(15000) });
    if (r.status === 429 && i === 0) { alBusy++; await wait(Math.min(60, +r.headers.get('retry-after') || 30) * 1000 + 500); continue; }
    if (!r.ok) throw new Error('anilist ' + r.status); await wait(700); return (await r.json())?.data; }
  throw new Error('anilist 429'); }
const alChar = n => [String(n.name?.full || '').replace(/\s+/g, ' ').trim(), n.name?.first || '', [...(n.name?.alternative || []), ...(n.name?.alternativeSpoiler || [])].filter(Boolean).slice(0, 16), n.image?.large || ''];
const alOk = c => c[0] && /^https:\/\/s4\.anilist\.co\//.test(c[3]) && !/default\.jpg/.test(c[3]);
async function alChars(id) { const query = 'query($id:Int,$p:Int){Media(idMal:$id,type:ANIME){characters(sort:[ROLE,RELEVANCE],perPage:50,page:$p){pageInfo{hasNextPage}edges{node{name{full first alternative alternativeSpoiler}image{large}}}}}}';
  const out = []; for (let p = 1; p <= 2; p++) { const c = (await alQuery(query, { id, p }))?.Media?.characters; if (!c) break;
    for (const e of c.edges || []) { const x = alChar(e.node || {}); if (alOk(x)) out.push(x); }
    if (!c.pageInfo?.hasNextPage) break; }
  return out; }
const asChars = l => (l || []).map(([n, f, a, u]) => ({ n, f, a, u }));
// اسم لا تعرفه قائمة العمل (قوائم المواسم المتأخرة ناقصة: Endeavor وDabi وAll For One ليست في قائمة الموسم السابع من My Hero Academia):
// يُبحث عنه في AniList، ولا يُقبل إلا من ظهر في عمل من سلسلته نفسها في الكتالوج، وبقواعد المطابقة نفسها. وما بُحث عنه يُحفظ (null لما لم يوجد)
async function alFind(name, world) { const query = 'query($s:String){Page(perPage:8){characters(search:$s){name{full first alternative alternativeSpoiler}image{large}media(perPage:50){nodes{idMal}}}}}';
  const list = ((await alQuery(query, { s: name }))?.Page?.characters || []).filter(c => (c.media?.nodes || []).some(m => world.has(m.idMal))).map(alChar).filter(alOk);
  return matchChar(name, asChars(list))?.u || null; }
async function jikan(p) { for (let i = 0; i < 3; i++) { const r = await fetch(`https://api.jikan.moe/v4${p}`, { headers: UA, signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { await wait(1500 * (i + 1)); continue; } if (!r.ok) throw new Error('jikan ' + r.status); await wait(400); return r.json(); } throw new Error('jikan 429'); }
const tm = (p, q) => hasKey() ? tmdb(p, q) : Promise.reject(new Error('no key'));

// ---------- صور شخصيات الأعمال الحية والرسوم الغربية (E121، scripts/lib-wiki.mjs): من صفحاتها في موسوعة العمل (data/recaps/wikis.json)
const WIKIS = read('data/recaps/wikis.json'), WBY = new Map();
for (const g0 of WIKIS?.groups || []) { const g = { ...g0, skipRe: g0.skip ? new RegExp(g0.skip, 'i') : null, catRe: g0.cat ? new RegExp(g0.cat, 'i') : null, genRe: g0.gen ? new RegExp(g0.gen, 'i') : null }; for (const k of g.keys || []) WBY.set(k, g); }
// أسماء أخرى لأعمال تُكتب بها في أسماء الملفات («BvS»، «Snyder Cut»): alias في كل مجموعة، بمفتاح العمل
const ALIAS = new Map(); for (const g of WIKIS?.groups || []) for (const [k, a] of Object.entries(g.alias || {})) ALIAS.set(k, [...(ALIAS.get(k) || []), ...a]);
// طاقم العمل في TMDB: اسم ممثل في اسم ملف يُسقطه (قد تكون صورته هو لا صورة شخصيته)
async function castOf(k) { const id = +k.slice(1); return net(`${k}/cast`, async () => (k[0] === 't' ? (await tm(`/tv/${id}/aggregate_credits`)).cast || [] : (await tm(`/movie/${id}/credits`)).cast || []).slice(0, 80).map(c => c.name).filter(Boolean)); }
async function castSet(keys) { const out = new Set(); for (const k of keys) for (const n of (await castOf(k)) || []) { const x = actorKey(n); if (x) out.add(x); } return out; }
const wikiNote = { works: 0, faces: 0, fail: 0 }, wikiReport = {}, WOLD = new Map(), TODAY = new Date().toISOString().slice(0, 10);
// صفحات كل موسوعة وملفاتها، تُحفظ أسبوعين (w|<الموسوعة>: { v: 2, at, p: { العنوان: الصفحة أو 0 }, f: { الملف: [صورتها، أول رفع، آخر تعديل] أو 0 } })
function wikiStore(w) { const id = `w|${w}`; if (fresh[id]) return fresh[id]; const old = cache[id]?.v === 2 ? cache[id] : null; WOLD.set(w, old);
  return (fresh[id] = old && (OFF || Date.now() - Date.parse(old.at) < 14 * 864e5) ? { ...old, p: { ...old.p }, f: { ...old.f } } : { v: 2, at: TODAY, p: {}, f: {} }); }
// صفحة كل اسم: أول صيغة لعنوانه في الموسوعة هي صفحة شخصية (وفي تصنيفها cat إن طُلب). ctx: للأفلام، فتُجلب صور الصفحة أيضاً (ما فيه علامة عمل منها)
async function wikiPagesFor(g, names, ctx = null) { const d = wikiStore(g.w), old = WOLD.get(g.w), want = [...new Set(names.flatMap(n => titlesFor(n, g)))];
  const need = want.filter(t => !(t in d.p) || (ctx && d.p[t] && !d.p[t].im));
  if (need.length && !OFF) { try { const P = await wikiPages(g.w, need, { images: !!ctx, keep: ctx ? f => tagsIn(f, ctx.byTag).length > 0 : null }); for (const t of need) d.p[t] = P[t] || 0; }
    catch (e) { wikiNote.fail++; console.log(`RECAP wiki ${g.w}: ${e.message}`); for (const t of need) if (old?.p && t in old.p) d.p[t] = old.p[t]; } }
  const out = {}; for (const n of names) { const hit = titlesFor(n, g).map(t => d.p[t]).find(x => x && x.ch && (!g.catRe || x.cats?.some(c => g.catRe.test(c)))); if (hit) out[n] = hit; }
  return out; }
// صورة كل ملف وتاريخاه: (ملف) → { u, first, latest } أو null
async function wikiInfo(g, files) { const d = wikiStore(g.w), old = WOLD.get(g.w), need = [...new Set(files)].filter(f => f && !(f in d.f));
  if (need.length && !OFF) { try { const F = await wikiFiles(g.w, need); for (const f of need) d.f[f] = F[f] || 0; }
    catch (e) { wikiNote.fail++; console.log(`RECAP wiki ${g.w} files: ${e.message}`); for (const f of need) if (old?.f && f in old.f) d.f[f] = old.f[f]; } }
  return f => { const i = d.f[f]; return i ? { u: i[0], first: i[1], latest: i[2] } : null; }; }
// رسوم جزء: { الاسم كما كُتب: الصورة }، وpick(الصفحة، الاسم) يختار ملفها
function wikiFaces(key, part, pages, pick, info) { const out = {}, rep = wikiReport[key] ||= {};
  for (const n of namesOf(part)) { const pg = pages[n]; if (!pg) continue; const f = pick(pg, n), u = f && info(f)?.u;
    if (u) { out[n] = u; rep[n] = `${pg.t} :: ${f}`; } else rep[n] ||= `${pg.t} :: —`; }
  wikiNote.faces += Object.keys(out).length; return out; }
// أعمال سلسلة الفيلم أو عالمه: مجموعته في الموسوعة، وأجزاء مجموعاته في TMDB، وأعمال عوالمه في دليلَي DC ومارفل. وشاهده: له ملخص
const FILMS = read('site/films/data/films.json'), FBY = new Map((FILMS?.films || FILMS || []).map?.(x => [x.id, x]) || []);
async function filmDate(id) { const f = FBY.get('m' + id)?.date; if (f) return f; return net(`m${id}/rd`, async () => (await tm(`/movie/${id}`)).release_date || null); }
const GUIDE = new Map();
{ const add = (works, pls, pre) => { const by = new Map((works || []).map(w => [w.id, w]));
    for (const p of pls || []) { const w = by.get(p.work), id = w?.ids?.tmdb; if (!id) continue; const tv = w.ids.tmdbKind ? /tv/i.test(w.ids.tmdbKind) : w.kind === 'series', k = (tv ? 't' : 'm') + id;
      const o = GUIDE.get(k) || { t: w.title, y: w.year || null, kind: tv ? 'series' : 'film', u: new Set() }; o.u.add(pre + p.universe); GUIDE.set(k, o); } };
  const dw = read('data/works.json'), dp = read('data/placements.json'); add(dw?.works || dw, dp?.placements || dp, 'dc:'); add(read('data/marvel/works.json'), read('data/marvel/placements.json'), 'marvel:'); }
const seenKey = k => { const r = good.find(x => x.key === k)?.doc; return !!(r && (r.sum || Object.values(r.s || {}).some(p => p?.sum))); };
const GCTX = new Map();
async function groupCtx(g) { if (GCTX.has(g)) return GCTX.get(g); const m = new Map(), day = d => d ? String(d).slice(0, 10) : null;
  const put = (k, t, d, y, kind) => { if (!t) return; const o = m.get(k); if (o) { o.d ||= day(d); return; } m.set(k, { k, t, y: y || (d ? +String(d).slice(0, 4) : null), d: day(d), kind }); };
  for (const k of g.keys) { const f = FBY.get(k), gd = GUIDE.get(k); put(k, good.find(x => x.key === k)?.doc.t || f?.title || gd?.t, f?.date || (k[0] === 'm' ? await filmDate(+k.slice(1)) : null), gd?.y, k[0] === 'm' ? 'film' : 'series'); }
  for (const k of g.keys) if (k[0] === 'm') { const id = +k.slice(1), col = FBY.get(k)?.col || await net(`m${id}/col`, async () => (await tm(`/movie/${id}`)).belongs_to_collection?.id || 0); if (!col) continue;
    for (const [pid, t, d] of await net(`c${col}`, async () => ((await tm(`/collection/${col}`)).parts || []).map(p => [p.id, p.title, p.release_date || ''])) || []) put('m' + pid, t, d || null, null, 'film'); }
  const unis = new Set([...g.keys.flatMap(k => [...(GUIDE.get(k)?.u || [])]), ...(g.uni || [])]);   // uni: عوالم أخرى تغطيها موسوعته (موسوعة MCU فيها مسلسلات Marvel Television)
  for (const [k, w] of GUIDE) if ([...w.u].some(u => unis.has(u))) put(k, w.t, FBY.get(k)?.date || null, w.y, w.kind);
  const { list, byTag, pre, one, alias } = tagWorks([...m.values()].map(w => ({ ...w, al: ALIAS.get(w.k) || [], seen: seenKey(w.k), d0: w.d || (w.y ? `${w.y}-01-01` : null), d1: w.d || (w.y ? `${w.y}-12-31` : null) })));
  const un = list.filter(w => !w.seen), back = (d, n) => new Date(Date.parse(d) - n * 864e5).toISOString().slice(0, 10), soon = back(TODAY, 120);
  const first = ws => ws.length ? ws.map(w => back(w.d0 || TODAY, 365)).sort()[0] : null;
  // أسماء الشخصيات: في ملخصات المجموعة، وعناوين صفحاتها وأسماؤها الأخرى في الموسوعة، وما كان من أسماء أعمالها صفحةَ شخصية فيها أو صفحة توضيح
  // («Black Widow»، «Iron Man»): اسم عمل هو اسم شخصية لا يدل وحده على عمله (rankFilm)
  const names = [...new Set(g.keys.flatMap(k => { const d = good.find(x => x.key === k)?.doc; return d ? [d, ...Object.values(d.s || {})].flatMap(p => p ? namesOf(p) : []) : []; }))];
  const chars = new Set(names.flatMap(nameKeys)), cast = await castSet(g.keys);
  const ctx = { list, byTag, pre, one, alias, chars, cast, gen: g.genRe, guard: first(un), lag: first(un.filter(w => !w.d1 || w.d1 >= soon)) }; GCTX.set(g, ctx);
  for (const pg of Object.values(await wikiPagesFor(g, names, ctx))) for (const x of [pg.t, ...(pg.rd || [])].flatMap(nameKeys)) chars.add(x);
  const titles = [...new Set(list.flatMap(w => { const t = String(w.t).replace(/^(?:the|a|an)\s+/i, ''); return [w.t, t]; }))], d = wikiStore(g.w);
  await wikiPagesFor({ ...g, v: ['{n}'], catRe: null }, titles);
  for (const t of titles) { const p = d.p[t]; if (p && (p.ch || p.cats?.some(c => /disambiguation/i.test(c)))) for (const x of nameKeys(t)) chars.add(x); }
  return ctx; }
// رسوم جزء من فيلم أو عالم: من الجزء نفسه أولاً، ثم من عمل آخر شاهده، ثم صورة الصندوق التي لا علامة فيها إن أمنت (untaggedOk)
async function filmFaces(key, g, doc) { const names = namesOf(doc); if (!names.length) return null;
  const ctx = await groupCtx(g), pages = await wikiPagesFor(g, names, ctx); if (!Object.keys(pages).length) return null; wikiNote.works++;
  const by = new Map(); for (const [n, pg] of Object.entries(pages)) by.set(pg.t, [...(by.get(pg.t) || []), n]);
  for (const pg of Object.values(pages)) for (const x of [pg.t, ...(pg.rd || [])].flatMap(nameKeys)) ctx.chars.add(x);
  const deny = (f, me) => actorIn(f, ctx.cast, me);
  const ranked = Object.fromEntries(Object.entries(pages).map(([n, pg]) => [n, rankFilm(pg, by.get(pg.t), { cur: key, ...ctx, skip: g.skipRe, deny }).slice(0, 6)]));
  // لا صورة لها بعلامة هذا الفيلم: لقطتها فيه (E129)، مقصوصة على وجهها. وما لا يصيبه اسم الملف يُكتب في مجموعته: face: { "m1726": { "Ho Yinsen": "الملف" } }
  const l = shots[key]?.l, set = Object.fromEntries(Object.entries(g.face?.[key] || {}).filter(([n]) => names.includes(n))), own = { ...Object.fromEntries(Object.entries(pages).map(([n, pg]) => [n, ranked[n][0]?.cur ? null : ownFace([n, pg.t, ...(pg.rd || [])], l, doc.t)])), ...set };
  const info = await wikiInfo(g, [...Object.values(ranked).flatMap(r => r.map(c => c.f)), ...Object.values(own).filter(Boolean)]);
  const out = wikiFaces(key, doc, { ...Object.fromEntries(Object.keys(set).map(n => [n, { t: n }])), ...pages }, (pg, n) => (own[n] && info(own[n])?.u ? own[n] : null) || ranked[n]?.find(c => info(c.f)?.u && (!c.need || untaggedOk(c, info(c.f), ctx)))?.f || null, info);
  for (const n of Object.keys(out)) if (own[n] && info(own[n])?.u === out[n]) out[n] = faceCrop(out[n]);
  return out; }

// ---------- المسلسل: لكل موسم فيه ملخص: لقطات حلقاته وملصق الموسم ومقطعاه
async function tvMedia(r) { const id = r.id, ep = read(`site/films/data/episodes/t${id}.json`), out = { s: {} };
  // مقاطع المسلسل كله التي تسمّي موسمها وحلقتها («S2E6»، «Season 2 Episode 6»)، مرة للمسلسل
  const series = Object.values(r.doc.s || {}).some(p => p?.sum) ? await net(`t${id}/vl`, async () => listVids((await tm(`/tv/${id}/videos`, { include_video_language: 'en,ar,null' })).results)
    .filter(x => /\bS\d{1,2}\s*E\d|\b\d{1,2}x\d{1,3}\b|\b(?:Season|Series)\s+\d{1,2}\s*[,:\-–]?\s*(?:Episode|Ep)/i.test(x[2]))) : null;
  for (const [n, p] of Object.entries(r.doc.s || {})) { if (!p?.sum && !p?.pre) continue; const m = {};
    if (p.sum) { const se = ep?.seasons?.find(x => x.n === +n);
      let eps = se?.episodes?.map(e => [e.n, e.still || '', e.nameAr || e.name || '']) || null, poster = se?.poster || '';
      if (!eps?.some(e => e[1])) { const d = await net(`t${id}/s${n}`, async () => { const j = await tm(`/tv/${id}/season/${n}`); return { po: j.poster_path || '', e: (j.episodes || []).map(e => [e.episode_number, e.still_path || '', e.name || '']) }; });
        if (d) { eps = d.e; poster ||= d.po; } }
      if (eps) { m.st = {}; for (const [k, st, nm] of eps) if (st) m.st[k] = [st, nm]; if (!Object.keys(m.st).length) delete m.st; }   // لقطات الموسم كلها: لمشاهده ولقائمة حلقاته
      if (poster) m.po = poster;
      const vl = await net(`t${id}/s${n}/vl`, async () => listVids((await tm(`/tv/${id}/season/${n}/videos`, { include_video_language: 'en,ar,null' })).results));
      const sum = beatClips(p.sum, [vl, series], { season: +n, key: `t${id}/s${n}` }); if (sum) m.sum = sum;
      // مقطعا آخر الموسم: ملخص رسمي أو إعلان، غير ما التحق بمشاهده
      const used = new Set((sum || []).flatMap(b => (b.v || []).map(x => x.k))), v = (vl ? pickVids(asTm(vl.filter(x => !used.has(x[0])))) : cache[`t${id}/s${n}/v`]) || []; if (v.length) m.v = v; }
    if (Object.keys(m).length) out.s[n] = m; }
  // صور الشخصيات لكل موسم: ما شاهده حتى نهايته (أو ما قبل الموسم الذي ينتظره)، ولا صورة بعد عرض الموسم التالي.
  // ومسلسل من عالم في الدليلين (What If...?، Creature Commandos): موسوعته موسوعة العالم كله، فلا صورة فيها اسم عمل لم يشاهده منه (rankFilm)
  const g = WBY.get(`t${id}`);
  if (g) { const names = [...new Set(Object.values(r.doc.s || {}).flatMap(p => namesOf(p)))], uni = GUIDE.has(`t${id}`) ? await groupCtx(g) : null, pages = names.length ? await wikiPagesFor(g, names, uni) : {};
    if (Object.keys(pages).length) { wikiNote.works++; const cast = await castSet([`t${id}`]), titles = epTitles(ep?.seasons), prem = k => ep?.seasons?.find(x => x.n === k)?.episodes?.find(e => e.date)?.date || null;
      const parts = Object.entries(r.doc.s || {}).filter(([, p]) => p?.sum || p?.pre);
      if (!uni) { const info = await wikiInfo(g, Object.values(pages).flatMap(pg => pg.tabs.map(t => t[1])));
        for (const [n, p] of parts) { const upto = p.sum ? +n : +n - 1;
          const ch = wikiFaces(`t${id}`, p, pages, (pg, nm) => pickImage(pg.tabs, { upto, guard: prem(upto + 1), titles, skip: g.skipRe, info, deny: f => actorIn(f, cast, new Set([pg.t, nm, ...(pg.rd || [])].flatMap(nameKeys))) }), info); if (Object.keys(ch).length) (out.s[n] ||= {}).ch = ch; } }
      else { for (const pg of Object.values(pages)) for (const x of [pg.t, ...(pg.rd || [])].flatMap(nameKeys)) uni.chars.add(x);
        const by = new Map(); for (const [n, pg] of Object.entries(pages)) by.set(pg.t, [...(by.get(pg.t) || []), n]);
        const deny = (f, me) => actorIn(f, cast, me) || actorIn(f, uni.cast, me);
        const ranked = Object.fromEntries(Object.entries(pages).map(([n, pg]) => [n, rankFilm(pg, by.get(pg.t), { cur: `t${id}`, ...uni, skip: g.skipRe, deny }).slice(0, 8)]));
        const info = await wikiInfo(g, Object.values(ranked).flatMap(x => x.map(c => c.f)));
        for (const [n, p] of parts) { const upto = p.sum ? +n : +n - 1, guard = prem(upto + 1);
          // ما فيه موسم بعد آخر ما شاهده لا يُقبل؛ وما كان من المسلسل نفسه أو بلا علامة ولا موسم فيه: قبل عرض الموسم التالي
          const ok = c => { const e = fileSeason(c.cap, c.f, titles), i = info(c.f); if (!i?.u || e.s > upto || e.w > upto) return false; if (c.need && !untaggedOk(c, i, uni)) return false;
            return !((c.need || c.cur) && e.s == null && guard && !(i.latest && i.latest.slice(0, 10) < guard)); };
          const ch = wikiFaces(`t${id}`, p, pages, (pg, nm) => ranked[nm].find(ok)?.f || null, info); if (Object.keys(ch).length) (out.s[n] ||= {}).ch = ch; } } } }
  return out; }
// ---------- لقطة الحدث في مشهد الفيلم (E129): لقطات كل فيلم له ملخص من معرضه في موسوعته تُحفظ في data/generated/recaps/shots.json
// ({ المفتاح: { t، at، l: [[الملف، شرحه]]، u: { الملف: صورته } } })، وتُجدَّد كل ستين يوماً (وما قلّت لقطاته عن 15 يُعاد مرة بعد إصلاح معرض التحويلة: g). فيختار الكاتب لقطة كل حدث (i)، ويُتحقق هنا أنها منها.
// وصفحة الفيلم بغير اسمه المعتاد تُكتب في film بمجموعته («"m49521": "Man of Steel"»). وفيلم اختيرت لقطاته لا تظهر فيه صورة عامة
const SHOTS = path.join(root, 'data/generated/recaps/shots.json'), shots = read('data/generated/recaps/shots.json') || {}, shotNote = { films: 0, set: 0, bad: 0 };
async function filmShots(r) { const k = `m${r.id}`, g = WBY.get(k), old = shots[k]; if (!g) return old || null; const f = FBY.get(k), used = [...new Set([...(Array.isArray(r.doc.sum) ? r.doc.sum : []), ...(r.doc.rem || [])].flatMap(b => [].concat(b.i || [])).concat(PREI.get(k) || []))];
  if (!OFF) try { if (!old || Date.now() - Date.parse(old.at) > 60 * 864e5 || (!old.g && (old.l || []).length < 15)) { const cast = await castSet([k]), y = +String(f?.date || await filmDate(r.id) || '').slice(0, 4) || null;
      const s = await wikiShots(g.w, filmTitles(r.doc.t, y, [].concat(g.film?.[k] || [])), { title: r.doc.t, skip: g.skipRe, deny: x => actorIn(x, cast) }); shots[k] = { t: s?.t || null, at: TODAY, l: s?.l || old?.l || [], u: old?.u || {}, g: 1 }; }
    const need = used.filter(x => !shots[k].u[x] && shots[k].l.some(l => l[0] === x)); if (need.length) for (const [n, i] of Object.entries(await wikiFiles(g.w, need, 900))) shots[k].u[n] = i[0]; }
  catch (e) { notes.fail++; console.log(`RECAP shots ${k}: ${e.message}`); }
  if (shots[k]?.l?.length) shotNote.films++; return shots[k] || null; }
// «تذكّر» (E130) بلقطاته: i اسم ملف (وفي pre «m1726/الملف» من فيلم شاهده) ← u صورته مقصوصة على ما فيها
const PREI = new Map(); for (const r of good) for (const x of r.doc.pre?.rem || []) if (x.i) { const [k, ...f] = x.i.split('/'); PREI.set(k, [...(PREI.get(k) || []), f.join('/')]); }
async function remShots(list, key) { if (!list?.some(x => x.i)) return null; const out = [];
  for (const x of list) { if (!x.i) { out.push(x); continue; } const { i, ...rest } = x, own = /^m\d+\//.test(i), k = own ? i.split('/')[0] : key, f = own ? i.slice(k.length + 1) : i, src = good.find(r => r.key === k && r.doc.sum);
    const u = src && (shots[k]?.u?.[f] || (own ? (await filmShots(src))?.u?.[f] : null)); if (u) shotNote.set++; else { shotNote.bad++; console.log(`RECAP ${key}: لقطة «تذكّر» «${f}» ليست في معرض ${k}، فلم تُعرض`); } out.push(u ? { ...rest, u } : rest); }
  return out; }
// مشاهد الفيلم بلقطاتها: i أسماء ملفات ← روابطها، وما ليس من معرضه يسقط
function beatShots(sum, sh, key) { if (!Array.isArray(sum) || !sum.some(b => b.i)) return null;
  return sum.map(b => { if (!b.i) return b; const { i, ...rest } = b, u = [].concat(i).map(f => { const x = sh?.u?.[f]; if (x) shotNote.set++; else { shotNote.bad++; console.log(`RECAP ${key}: اللقطة «${f}» ليست في معرض الفيلم، فلم تُعرض`); } return x; }).filter(Boolean); return u.length ? { ...rest, i: u } : rest; }); }

// ---------- الفيلم: صوره لمشاهده بترتيبها (بلا كتابة عليها أولاً) ومقطعه
async function movieMedia(r) { const id = r.id, m = {};
  const img = await net(`m${id}/img`, async () => { const j = await tm(`/movie/${id}/images`, { include_image_language: 'null,en' });
    return (j.backdrops || []).sort((a, b) => (a.iso_639_1 ? 1 : 0) - (b.iso_639_1 ? 1 : 0) || (b.vote_average || 0) - (a.vote_average || 0)).slice(0, 14).map(x => x.file_path); });
  const f = FBY.get('m' + id);
  m.img = [...new Set([...(img || []), f?.backdrop].filter(Boolean))]; if (!m.img.length) delete m.img;
  if (r.doc.sum) { const vl = await net(`m${id}/vl`, async () => listVids((await tm(`/movie/${id}/videos`, { include_video_language: 'en,ar,null' })).results));
    const clips = beatClips(r.doc.sum, [vl], { key: `m${id}` }), sh = await filmShots(r), sum = beatShots(clips || r.doc.sum, sh, `m${id}`) || clips; if (sum) m.sum = sum;
    if (sum?.some(b => b.i)) delete m.img; const rem = await remShots(r.doc.rem, `m${id}`); if (rem) m.rem = rem;
    const used = new Set((sum || []).flatMap(b => (b.v || []).map(x => x.k))), v = (vl ? pickVids(asTm(vl.filter(x => !used.has(x[0])))) : cache[`m${id}/v`]) || []; if (v.length) m.v = v; }
  const pr = await remShots(r.doc.pre?.rem, `m${id}`); if (pr) m.pre = { ...r.doc.pre, rem: pr };
  // صور الشخصيات من موسوعة سلسلته أو عالمه: من فيلم شاهده، ولا علامة فيها لما لم يشاهده (filmFaces)
  const g = WBY.get(`m${id}`); if (g) { const ch = await filmFaces(`m${id}`, g, r.doc); if (ch && Object.keys(ch).length) m.ch = ch; }
  return m; }
// ---------- الأنمي: لقطات حلقاته من ملف حلقاته، وإعلانه، ورسوم شخصياته
const ANIME = read('site/anime/data/catalog.json'), ABY = new Map((ANIME?.anime || []).map(a => [a.id, a]));
async function animeMedia(r) { const id = r.id, m = {}, e = read(`site/anime/data/eps/${id}.json`);
  if (e?.eps?.length) { m.st = {}; for (const x of e.eps) if (x.st) m.st[x.n] = [x.st, x.ta || x.t || '']; if (!Object.keys(m.st).length) delete m.st; }
  if (r.doc.sum) { const t = await net(`a${id}/v`, async () => { let k = null;
      try { k = (await jikan(`/anime/${id}`))?.data?.trailer?.youtube_id || null; } catch { const a = await alOf(id); if (!a) throw new Error('no source'); k = a.trailer?.site === 'youtube' ? a.trailer.id : null; }
      return k && /^[\w-]{6,20}$/.test(k) ? [{ k, n: 'Trailer', y: 'Trailer' }] : []; }); if (t?.length) m.v = t; }
  // رسوم الشخصيات بأسمائها كما كُتبت في الملخص (E121): من قائمة AniList بأسمائها الأخرى، وإلا قائمة MyAnimeList كما كانت
  const chl = r.doc.pre?.who?.length || r.doc.sum ? await net(`a${id}/chl`, () => alChars(id)) : null, mine = chl?.length ? charsFor(r.doc, asChars(chl)) : null;
  // وما لم تعرفه قائمته يُبحث عنه في سلسلته (حتى ثمانين اسماً جديداً في البناء، وما بُحث عنه لا يُعاد؛ chx2 بقواعد المطابقة الأدق: لا «U.A.» ولا «EMIYA (Assassin)»)
  if (mine && OFF) Object.assign(mine, Object.fromEntries(Object.entries(cache[`a${id}/chx2`] || {}).filter(([n, u]) => u && namesOf(r.doc).includes(n))));
  else if (mine) { const wid = ABY.get(id)?.w, world = new Set(ANIME?.worlds?.find(w => w.id === wid)?.ids || [id]), had = { ...(cache[`a${id}/chx2`] || {}) }, got = {};
    for (const n of namesOf(r.doc).filter(n => !mine[n])) { if (n in had) { got[n] = had[n]; continue; } if (finds >= 80 || alBusy > 3) continue;
      try { finds++; got[n] = await alFind(n, world); } catch { notes.fail++; } }
    fresh[`a${id}/chx2`] = got; for (const [n, u] of Object.entries(got)) if (u) mine[n] = u; }
  if (mine && Object.keys(mine).length) m.ch = mine;
  else if (r.doc.pre?.who?.length || r.doc.sum) { const ch = await net(`a${id}/ch`, async () => { let l;
      try { l = ((await jikan(`/anime/${id}/characters`))?.data || []).filter(c => c.role === 'Main' || c.role === 'Supporting').map(c => [c.character?.name || '', c.character?.images?.webp?.image_url || c.character?.images?.jpg?.image_url || '']); }
      catch { const a = await alOf(id); if (!a) throw new Error('no source'); l = (a.characters?.edges || []).filter(e => e.role === 'MAIN' || e.role === 'SUPPORTING').map(e => [e.node?.name?.full || '', e.node?.image?.large || '']); }
      return Object.fromEntries(l.slice(0, 60).filter(([n, u]) => n && /^https:\/\/(cdn\.myanimelist\.net|s4\.anilist\.co)\//.test(u) && !/questionmark|default\.jpg/.test(u))); });
    if (ch && Object.keys(ch).length) m.ch = ch; }
  const a = ABY.get(id); if (a?.tm?.k === 'tv') m.tv = [a.tm.id, a.tm.s || 1, a.tm.o || 0];   // مسلسله في TMDB ومن أين تبدأ حلقاته فيه (للقطات المزيد)
  // فيلم الأنمي بلا حلقات: صوره في TMDB لمشاهده بترتيبها، كالأفلام (بلا كتابة عليها أولاً)، ثم خلفيته في الكتالوج
  if (r.doc.sum && !m.st && a?.tm?.k === 'movie') { const img = await net(`am${id}/img`, async () => { const j = await tm(`/movie/${a.tm.id}/images`, { include_image_language: 'null,en,ja' });
      return (j.backdrops || []).sort((x, y) => (x.iso_639_1 ? 1 : 0) - (y.iso_639_1 ? 1 : 0) || (y.vote_average || 0) - (x.vote_average || 0)).slice(0, 14).map(x => x.file_path); });
    m.img = [...new Set([...(img || []), a.bd].filter(Boolean))]; if (!m.img.length) delete m.img; }
  // مقاطع الجزء الرسمية لمشاهده: موسمه أو فيلمه في TMDB، وإعلاناته الترويجية في MyAnimeList (PV)
  if (r.doc.sum) { const vl = await net(`a${id}/vl`, async () => { const l = [];
      if (a?.tm?.k === 'tv') l.push(...listVids((await tm(`/tv/${a.tm.id}/season/${a.tm.s || 1}/videos`, { include_video_language: 'en,ja,ar,null' })).results));
      else if (a?.tm?.k === 'movie') l.push(...listVids((await tm(`/movie/${a.tm.id}/videos`, { include_video_language: 'en,ja,ar,null' })).results));
      try { for (const x of (await jikan(`/anime/${id}/videos`))?.data?.promo || []) { const k = x.trailer?.youtube_id; if (k && /^[\w-]{6,20}$/.test(k)) l.push([k, 'PV', String(x.title || 'PV').slice(0, 100), 1, '']); } } catch {}
      return l; });
    const sum = beatClips(r.doc.sum, [vl, m.v?.map(x => [x.k, x.y, x.n, 1, ''])], { key: `a${id}` });
    if (sum) { m.sum = sum; const used = new Set(sum.flatMap(b => (b.v || []).map(x => x.k))); m.v = (m.v || []).filter(x => !used.has(x.k)); if (!m.v.length) delete m.v; } }
  return m; }
// ---------- اللعبة: لقطاتها وفنها ومقاطعها من ملف «ألعابي»
const GAMES = read('site/games/data/games.json'), GBY = new Map((Array.isArray(GAMES) ? GAMES : GAMES?.games || []).map(g => [g.id, g]));
async function gameMedia(r) { const g = GBY.get(r.id), m = {}; if (!g) return m;
  m.img = [g.art, ...(g.shots || [])].filter(Boolean).slice(0, 16); if (!m.img.length) delete m.img;
  const gv = (g.videos || []).filter(x => /^[\w-]{6,20}$/.test(x.id || '')).map(x => [x.id, 'Trailer', String(x.name || 'Trailer').slice(0, 100), 1, '']);
  const sum = r.doc.sum ? beatClips(r.doc.sum, [gv], { key: `g${r.id}` }) : null; if (sum) m.sum = sum;
  const used = new Set((sum || []).flatMap(b => (b.v || []).map(x => x.k))), v = gv.filter(x => !used.has(x[0])).slice(0, 2).map(x => ({ k: x[0], n: x[2].slice(0, 90), y: 'Trailer' })); if (r.doc.sum && v.length) m.v = v;
  return m; }

const index = { films: {}, anime: {}, games: {} };
for (const p of Object.keys(index)) { const d = path.join(root, 'site', p, 'data', 'recaps'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
const ONLY = process.env.RECAPS_ONLY ? new Set(process.env.RECAPS_ONLY.split(',')) : null;   // للتجربة: أعمال بعينها وحدها («m1726,m10138»)
let media = 0, faces = 0, finds = 0;
for (const r of good) { const p = PORTAL[r.kind]; index[p][r.key] = r.tokens.join(' '); if (ONLY && !ONLY.has(r.key)) continue;
  let m = {}; try { m = r.kind === 'tv' ? (r.doc.anth ? {} : await tvMedia(r)) : r.kind === 'movie' ? await movieMedia(r) : r.kind === 'anime' ? await animeMedia(r) : await gameMedia(r); } catch (e) { console.log(`RECAP media ${r.key}: ${e.message}`); }
  if (JSON.stringify(m).length > 2) media++; faces += Object.keys(m.ch || {}).length;
  fs.writeFileSync(path.join(root, 'site', p, 'data', 'recaps', r.key + '.json'), JSON.stringify(slim(r.kind, r.doc, m))); }
for (const [p, ix] of Object.entries(index)) fs.writeFileSync(path.join(root, 'site', p, 'data', 'recaps.json'), JSON.stringify(ix));
if (!OFF) { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify({ ...Object.fromEntries(Object.entries(cache).filter(([k]) => !k.endsWith('/wk'))), ...Object.fromEntries(Object.entries(fresh).filter(([, v]) => v != null)) })); }   // /wk: صيغة الموسوعات القديمة (لكل عمل)، حلّت محلها w|<الموسوعة>
if (!OFF) { const keys = new Set(good.filter(r => r.kind === 'movie').map(r => r.key)); fs.writeFileSync(SHOTS, '{\n' + Object.entries(shots).filter(([k]) => keys.has(k)).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n'); }   // سطر لكل فيلم
for (const r of bad) for (const e of r.errs) console.log(`RECAP ✗ ${e}`);
console.log(`RECAPS ${good.length} مكتوبة (مسلسلات ${good.filter(r => r.kind === 'tv').length}، أفلام ${good.filter(r => r.kind === 'movie').length}، أنمي ${good.filter(r => r.kind === 'anime').length}، ألعاب ${good.filter(r => r.kind === 'game').length})، بصورها ${media}${bad.length ? `، و${bad.length} فيها خطأ فلم تُنشر` : ''}${notes.net ? ` · الشبكة ${notes.net - notes.fail}/${notes.net}` : ''}`);
if (!OFF || process.env.RECAPS_REPORT) fs.writeFileSync(process.env.RECAPS_REPORT || path.join(root, 'data/generated/recaps/wiki-report.json'), JSON.stringify(wikiReport, null, 1));   // RECAPS_REPORT: ملف التقرير بلا شبكة (للمراجعة)
console.log(`RECAPS صور شخصيات الأعمال الحية والرسوم الغربية: ${wikiNote.faces} في ${wikiNote.works} عملاً${wikiNote.fail ? `، وتعذّرت موسوعة ${wikiNote.fail}` : ''}`);
console.log(`RECAPS مقاطع المشاهد: ${clipNote.set} اختارها الملخص، و${clipNote.auto} بحلقتها${clipNote.bad ? `، و${clipNote.bad} ليست من مقاطع العمل فلم تُعرض` : ''} · رسوم الشخصيات ${faces}`);
console.log(`RECAPS لقطات الأحداث: معارض ${shotNote.films} فيلماً، و${shotNote.set} لقطة في مشاهدها${shotNote.bad ? `، و${shotNote.bad} ليست منها فلم تُعرض` : ''}`);
