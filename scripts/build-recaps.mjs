// يبني ملخصات «ما فات» (E120) للبوابات من data/recaps (scripts/lib-recaps.mjs): ملف لكل عمل في بيانات بوابته
// (site/films/data/recaps/t<رقم>.json وm<رقم>.json للمسلسلات والأفلام، تقرؤها «قائمة أفلامي» و«دراماتي» ودليلا DC ومارفل؛
//  وsite/anime/data/recaps/a<رقم>.json لـ«أنمياتي» ودليل Fate؛ وsite/games/data/recaps/g<رقم>.json لـ«ألعابي»)،
// وفهرس في كل منها (recaps.json) بما كُتب، فلا تطلب الصفحة ملفاً لا وجود له. ملف فيه خطأ لا يُنشر، ويُطبع خطؤه (والبناء يكمل).
// ومع كل ملخص صوره ومقاطعه («ابيك ترفق صور بالملخصات … او حتى المقاطع المرفقه الداعمه للملخص»):
//   لقطات الحلقات التي يرويها كل مشهد: من ملفات الحلقات المبنية (site/films/data/episodes وsite/anime/data/eps)، وإلا من TMDB
//   ومقاطع رسمية لكل جزء شاهدته (ملخص رسمي أولاً، ثم الإعلان): TMDB للمسلسلات والأفلام، وإعلان MyAnimeList (Jikan) للأنمي، وIGDB للألعاب
//   وصور الأفلام والألعاب لمشاهدها بترتيبها، ورسوم شخصيات الأنمي لقائمة «تذكّر» (Jikan). لا صور لممثلين: شخصيات العمل الحي بالحرف الأول
// وما جُلب من الشبكة يُحفظ في data/generated/recaps/media.json، فإن تعذّرت الشبكة بقي ما سبق. ومقاطع الجزء الذي ينتظرك لا تُجلب (تحرق).
//   node scripts/build-recaps.mjs            (RECAPS_OFFLINE=1: بلا شبكة، من الملفات المبنية والمحفوظ وحده)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRecaps, slim, PORTAL } from './lib-recaps.mjs';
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
// AniList بأرقام MyAnimeList حين يتعطل Jikan (تعطل يوم 16 ديسمبر 2026 فلم يصل إعلان ولا رسم شخصية): الإعلان والشخصيات الرئيسية والمساندة
async function anilist(id) { const query = 'query($id:Int){Media(idMal:$id,type:ANIME){trailer{id site}characters(sort:[ROLE,RELEVANCE],perPage:50){edges{role node{name{full}image{large}}}}}}';
  const r = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { ...UA, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ query, variables: { id } }), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('anilist ' + r.status); await wait(700); return (await r.json())?.data?.Media || null; }
const AL = new Map(), alOf = id => { if (!AL.has(id)) AL.set(id, anilist(id).catch(() => null)); return AL.get(id); };
async function jikan(p) { for (let i = 0; i < 3; i++) { const r = await fetch(`https://api.jikan.moe/v4${p}`, { headers: UA, signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { await wait(1500 * (i + 1)); continue; } if (!r.ok) throw new Error('jikan ' + r.status); await wait(400); return r.json(); } throw new Error('jikan 429'); }
const tm = (p, q) => hasKey() ? tmdb(p, q) : Promise.reject(new Error('no key'));

// ---------- المسلسل: لكل موسم فيه ملخص: لقطات حلقاته وملصق الموسم ومقطعاه
async function tvMedia(r) { const id = r.id, ep = read(`site/films/data/episodes/t${id}.json`), out = { s: {} };
  for (const [n, p] of Object.entries(r.doc.s || {})) { if (!p?.sum && !p?.pre) continue; const m = {};
    if (p.sum) { const se = ep?.seasons?.find(x => x.n === +n);
      let eps = se?.episodes?.map(e => [e.n, e.still || '', e.nameAr || e.name || '']) || null, poster = se?.poster || '';
      if (!eps?.some(e => e[1])) { const d = await net(`t${id}/s${n}`, async () => { const j = await tm(`/tv/${id}/season/${n}`); return { po: j.poster_path || '', e: (j.episodes || []).map(e => [e.episode_number, e.still_path || '', e.name || '']) }; });
        if (d) { eps = d.e; poster ||= d.po; } }
      if (eps) { m.st = {}; for (const [k, st, nm] of eps) if (st) m.st[k] = [st, nm]; if (!Object.keys(m.st).length) delete m.st; }   // لقطات الموسم كلها: لمشاهده ولقائمة حلقاته
      if (poster) m.po = poster;
      const v = await net(`t${id}/s${n}/v`, async () => pickVids((await tm(`/tv/${id}/season/${n}/videos`, { include_video_language: 'en,ar,null' })).results)); if (v?.length) m.v = v; }
    if (Object.keys(m).length) out.s[n] = m; }
  return out; }
// ---------- الفيلم: صوره لمشاهده بترتيبها (بلا كتابة عليها أولاً) ومقطعه
async function movieMedia(r) { const id = r.id, m = {};
  const img = await net(`m${id}/img`, async () => { const j = await tm(`/movie/${id}/images`, { include_image_language: 'null,en' });
    return (j.backdrops || []).sort((a, b) => (a.iso_639_1 ? 1 : 0) - (b.iso_639_1 ? 1 : 0) || (b.vote_average || 0) - (a.vote_average || 0)).slice(0, 14).map(x => x.file_path); });
  const films = read('site/films/data/films.json'), f = (films?.films || films || []).find?.(x => x.id === 'm' + id);
  m.img = [...new Set([...(img || []), f?.backdrop].filter(Boolean))]; if (!m.img.length) delete m.img;
  const v = r.doc.sum ? await net(`m${id}/v`, async () => pickVids((await tm(`/movie/${id}/videos`, { include_video_language: 'en,ar,null' })).results)) : null; if (v?.length) m.v = v;
  return m; }
// ---------- الأنمي: لقطات حلقاته من ملف حلقاته، وإعلانه، ورسوم شخصياته
const ANIME = read('site/anime/data/catalog.json'), ABY = new Map((ANIME?.anime || []).map(a => [a.id, a]));
async function animeMedia(r) { const id = r.id, m = {}, e = read(`site/anime/data/eps/${id}.json`);
  if (e?.eps?.length) { m.st = {}; for (const x of e.eps) if (x.st) m.st[x.n] = [x.st, x.ta || x.t || '']; if (!Object.keys(m.st).length) delete m.st; }
  if (r.doc.sum) { const t = await net(`a${id}/v`, async () => { let k = null;
      try { k = (await jikan(`/anime/${id}`))?.data?.trailer?.youtube_id || null; } catch { const a = await alOf(id); if (!a) throw new Error('no source'); k = a.trailer?.site === 'youtube' ? a.trailer.id : null; }
      return k && /^[\w-]{6,20}$/.test(k) ? [{ k, n: 'Trailer', y: 'Trailer' }] : []; }); if (t?.length) m.v = t; }
  if (r.doc.pre?.who?.length || r.doc.sum) { const ch = await net(`a${id}/ch`, async () => { let l;
      try { l = ((await jikan(`/anime/${id}/characters`))?.data || []).filter(c => c.role === 'Main' || c.role === 'Supporting').map(c => [c.character?.name || '', c.character?.images?.webp?.image_url || c.character?.images?.jpg?.image_url || '']); }
      catch { const a = await alOf(id); if (!a) throw new Error('no source'); l = (a.characters?.edges || []).filter(e => e.role === 'MAIN' || e.role === 'SUPPORTING').map(e => [e.node?.name?.full || '', e.node?.image?.large || '']); }
      return Object.fromEntries(l.slice(0, 60).filter(([n, u]) => n && /^https:\/\/(cdn\.myanimelist\.net|s4\.anilist\.co)\//.test(u) && !/questionmark|default\.jpg/.test(u))); });
    if (ch && Object.keys(ch).length) m.ch = ch; }
  const a = ABY.get(id); if (a?.tm?.k === 'tv') m.tv = [a.tm.id, a.tm.s || 1, a.tm.o || 0];   // مسلسله في TMDB ومن أين تبدأ حلقاته فيه (للقطات المزيد)
  // فيلم الأنمي بلا حلقات: صوره في TMDB لمشاهده بترتيبها، كالأفلام (بلا كتابة عليها أولاً)، ثم خلفيته في الكتالوج
  if (r.doc.sum && !m.st && a?.tm?.k === 'movie') { const img = await net(`am${id}/img`, async () => { const j = await tm(`/movie/${a.tm.id}/images`, { include_image_language: 'null,en,ja' });
      return (j.backdrops || []).sort((x, y) => (x.iso_639_1 ? 1 : 0) - (y.iso_639_1 ? 1 : 0) || (y.vote_average || 0) - (x.vote_average || 0)).slice(0, 14).map(x => x.file_path); });
    m.img = [...new Set([...(img || []), a.bd].filter(Boolean))]; if (!m.img.length) delete m.img; }
  return m; }
// ---------- اللعبة: لقطاتها وفنها ومقاطعها من ملف «ألعابي»
const GAMES = read('site/games/data/games.json'), GBY = new Map((Array.isArray(GAMES) ? GAMES : GAMES?.games || []).map(g => [g.id, g]));
async function gameMedia(r) { const g = GBY.get(r.id), m = {}; if (!g) return m;
  m.img = [g.art, ...(g.shots || [])].filter(Boolean).slice(0, 16); if (!m.img.length) delete m.img;
  const v = (g.videos || []).filter(x => /^[\w-]{6,20}$/.test(x.id || '')).slice(0, 2).map(x => ({ k: x.id, n: String(x.name || 'Trailer').slice(0, 90), y: 'Trailer' })); if (r.doc.sum && v.length) m.v = v;
  return m; }

const index = { films: {}, anime: {}, games: {} };
for (const p of Object.keys(index)) { const d = path.join(root, 'site', p, 'data', 'recaps'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
let media = 0;
for (const r of good) { const p = PORTAL[r.kind]; index[p][r.key] = r.tokens.join(' ');
  let m = {}; try { m = r.kind === 'tv' ? (r.doc.anth ? {} : await tvMedia(r)) : r.kind === 'movie' ? await movieMedia(r) : r.kind === 'anime' ? await animeMedia(r) : await gameMedia(r); } catch (e) { console.log(`RECAP media ${r.key}: ${e.message}`); }
  if (JSON.stringify(m).length > 2) media++;
  fs.writeFileSync(path.join(root, 'site', p, 'data', 'recaps', r.key + '.json'), JSON.stringify(slim(r.kind, r.doc, m))); }
for (const [p, ix] of Object.entries(index)) fs.writeFileSync(path.join(root, 'site', p, 'data', 'recaps.json'), JSON.stringify(ix));
if (!OFF) { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify({ ...cache, ...Object.fromEntries(Object.entries(fresh).filter(([, v]) => v != null)) })); }
for (const r of bad) for (const e of r.errs) console.log(`RECAP ✗ ${e}`);
console.log(`RECAPS ${good.length} مكتوبة (مسلسلات ${good.filter(r => r.kind === 'tv').length}، أفلام ${good.filter(r => r.kind === 'movie').length}، أنمي ${good.filter(r => r.kind === 'anime').length}، ألعاب ${good.filter(r => r.kind === 'game').length})، بصورها ${media}${bad.length ? `، و${bad.length} فيها خطأ فلم تُنشر` : ''}${notes.net ? ` · الشبكة ${notes.net - notes.fail}/${notes.net}` : ''}`);
