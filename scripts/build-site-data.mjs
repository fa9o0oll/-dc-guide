// المرحلة ٢: يسحب بيانات كل عمل مثبَّت المعرّف من TMDB ويكتب ملفات الموقع في site/data/.
// المصدر الوحيد للحقائق المتغيرة (بوستر، تواريخ، مواسم، حلقات، تقييم TMDB). ما لا يتوفر يُترك فارغاً ولا يُخمَّن.
import fs from 'node:fs';
import net from 'node:net';
// مهلة محاولة الاتصال الافتراضية في Node ربع ثانية لكل عنوان، وهي أقصر من زمن الوصول إلى خوادم بعيدة من مشغّلات GitHub (ETIMEDOUT).
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
import { tmdb, hasKey } from './lib-tmdb.mjs';
import { guide, root, rdSrc, OUT, GEN } from './lib-guide.mjs';
import { COUNTRY } from './lib-films.mjs';
import { nameWork, say, sayTitle } from './lib-names.mjs';
const works = rdSrc('works.json');
const outDir = OUT, epDir = new URL('episodes/', OUT);
fs.mkdirSync(epDir, { recursive: true });
const write = (u, d) => fs.writeFileSync(u, JSON.stringify(d) + '\n');
if (!hasKey()) { console.error('missing TMDB_API_KEY'); process.exit(1); }

const tr = (d, lang) => (d.translations?.translations || []).filter(t => t.iso_639_1 === lang).map(t => t.data || {});
const pickTr = (d, lang, field) => tr(d, lang).map(x => (x[field] || '').trim()).find(Boolean) || null;
const problems = [];
// أين يُشاهد العمل رسمياً في السعودية: منصات TMDB (بياناتها من JustWatch) كما في بوابة الأفلام. providers قاموس أسماء المنصات وشعاراتها
const providers = {}, provIds = list => [...new Set((list || []).map(p => { providers[p.provider_id] = { name: p.provider_name, logo: p.logo_path }; return p.provider_id; }))];
const PROV_KEYS = ['stream', 'free', 'rent', 'buy'];
const provOf = wp => wp ? { link: wp.link || undefined, stream: provIds(wp.flatrate), free: provIds([...(wp.free || []), ...(wp.ads || [])]), rent: provIds(wp.rent), buy: provIds(wp.buy) } : null;
const provSame = (a, b) => !a === !b && (!a || PROV_KEYS.every(k => a[k].join() === b[k].join()));

async function buildWork(w) {
  if (!w.ids?.tmdb) return { id: w.id, pending: true };
  const kind = w.ids.tmdbKind || (w.kind === 'series' ? 'tv' : 'movie'), tv = kind === 'tv';
  const d = await tmdb(`/${kind}/${w.ids.tmdb}`, { language: 'en-US', append_to_response: 'external_ids,translations,watch/providers' });
  const wp = d['watch/providers']?.results?.[COUNTRY];
  const o = { id: w.id, tmdb: d.id, imdb: d.imdb_id || d.external_ids?.imdb_id || w.ids.imdb || null,
    date: d.release_date || d.first_air_date || null, status: d.status || null,
    poster: d.poster_path || null, backdrop: d.backdrop_path || null,
    titleAr: pickTr(d, 'ar', tv ? 'name' : 'title'), overviewAr: pickTr(d, 'ar', 'overview'), overviewEn: (d.overview || '').trim() || null,
    tmdbRating: d.vote_count >= 10 ? Math.round(d.vote_average * 10) / 10 : null, tmdbVotes: d.vote_count || 0,
    prov: provOf(wp) };
  if (!tv) o.runtime = d.runtime || null;
  if (w.ids.imdb && o.imdb && w.ids.imdb !== o.imdb) problems.push(`${w.id}: معرّف IMDb المثبّت ${w.ids.imdb} يخالف TMDB ${o.imdb}`);
  if (tv) {
    o.lastAir = d.last_air_date || null; o.inProduction = !!d.in_production;
    o.nextEpisode = d.next_episode_to_air ? { season: d.next_episode_to_air.season_number, episode: d.next_episode_to_air.episode_number, date: d.next_episode_to_air.air_date } : null;
    const seasons = (d.seasons || []).filter(s => s.season_number > 0);
    o.seasons = seasons.map(s => ({ n: s.season_number, episodes: s.episode_count, date: s.air_date || null, poster: s.poster_path || null }));
    o.episodeCount = seasons.reduce((a, s) => a + (s.episode_count || 0), 0);
    const full = await Promise.all(seasons.map(async s => {
      const [en, ar] = await Promise.all([['en-US', 'watch/providers'], ['ar']].map(([language, append_to_response]) => tmdb(`/tv/${d.id}/season/${s.season_number}`, { language, append_to_response }).catch(() => null)));
      // منصات الموسم نفسه تُحفظ فقط إن خالفت منصات المسلسل (منصة عندها مواسم دون أخرى). null: الموسم بلا منصات في السعودية
      const sw = en?.['watch/providers']; if (sw) { const sp = provOf(sw.results?.[COUNTRY]); if (!provSame(sp, o.prov)) o.seasons.find(x => x.n === s.season_number).prov = sp; }
      const arBy = new Map((ar?.episodes || []).map(e => [e.episode_number, e]));
      return { n: s.season_number, episodes: (en?.episodes || []).map(e => { const a = arBy.get(e.episode_number) || {};
        const arName = (a.name || '').trim(), arOv = (a.overview || '').trim();
        return { n: e.episode_number, name: e.name || null, nameAr: arName && arName !== e.name && /[؀-ۿ]/.test(arName) && !/^الحلقة\s*\d+$/.test(arName) ? sayTitle(arName, e.name) : null,
          date: e.air_date || null, runtime: e.runtime || null, still: e.still_path || null,
          rating: e.vote_count >= 1 ? Math.round(e.vote_average * 10) / 10 : null, votes: e.vote_count || 0,
          overviewEn: (e.overview || '').trim() || null, overviewAr: /[؀-ۿ]/.test(arOv) ? say(arOv) : null }; }) };
    }));
    // الحلقات الخاصة (الموسم 0 في TMDB) تُضاف آخر الملف للأعمال الموسومة specials، ولا تدخل في عدد الحلقات
    if (w.specials && (d.seasons || []).some(s => s.season_number === 0)) { const sp = await tmdb(`/tv/${d.id}/season/0`, { language: 'en-US' }).catch(() => null);
      const eps = (sp?.episodes || []).map(e => ({ n: e.episode_number, name: e.name || null, nameAr: null, date: e.air_date || null, runtime: e.runtime || null, still: e.still_path || null,
        rating: e.vote_count >= 1 ? Math.round(e.vote_average * 10) / 10 : null, votes: e.vote_count || 0, overviewEn: (e.overview || '').trim() || null, overviewAr: null }));
      if (eps.length) { full.push({ n: 0, episodes: eps }); o.specials = eps.length; } }
    write(new URL(w.id + '.json', epDir), { id: w.id, tmdb: d.id, seasons: full });
    o.arabicEpisodeOverviews = full.flatMap(s => s.episodes).filter(e => e.overviewAr).length;
  }
  return o;
}

// عمل حذف TMDB صفحته (404) يبقى كما كان في آخر بناء، ويُذكر في التقرير ولا يوقف النشر (30 ديسمبر 2026: حُذفت صفحة Armor Wars فتوقف تحديث الموقع كله).
// وأكثر من خمسة معاً عطل في المصدر لا حذف، فيقف البناء كما كان
const GONE_MAX = 5, prevBuilt = (() => { try { const c = JSON.parse(fs.readFileSync(new URL('catalog.json', outDir))); return { works: new Map((c.works || []).map(w => [w.id, w])), providers: c.providers || {} }; } catch { return { works: new Map(), providers: {} }; } })();
const goneRow = w => { const p = prevBuilt.works.get(w.id); if (!p || p.tmdb !== w.ids.tmdb) return null;
  for (const x of [p.prov, ...(p.seasons || []).map(s => s.prov)]) for (const k of PROV_KEYS) for (const id of x?.[k] || []) if (prevBuilt.providers[id]) providers[id] ||= prevBuilt.providers[id];
  return { ...p }; };
let gone = 0;
const rows = await Promise.all(works.map(w => buildWork(w).catch(e => { const keep = e.status === 404 && goneRow(w);
  problems.push(`${w.id}: ${e.message}${keep ? ' (حُذف من TMDB، وتبقى بياناته السابقة)' : ''}`);
  if (keep) { gone++; return keep; } return { id: w.id, error: true }; })));
// روابط صفحات التقييم الدقيقة (روتن توميتوز/ميتاكريتيك) من ويكي‌داتا عبر معرّف IMDb
if (guide === 'dc' || guide === 'marvel') try {
  const ids = rows.map(r => r.imdb).filter(Boolean);
  const q = `SELECT ?imdb ?rt ?mc WHERE { VALUES ?imdb { ${ids.map(i => `"${i}"`).join(' ')} } ?item wdt:P345 ?imdb. OPTIONAL { ?item wdt:P1258 ?rt } OPTIONAL { ?item wdt:P1712 ?mc } }`;
  // وتعثّر الخادم المؤقت (5xx) يُعاد مرتين بعد مهلة
  let res; for (let i = 0; i < 3; i++) { res = await fetch('https://query.wikidata.org/sparql', { method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/sparql-results+json', 'User-Agent': 'dc-guide-build/1.0 (https://github.com/fa9o0oll/-dc-guide)' },
      body: 'query=' + encodeURIComponent(q) }).catch(() => ({ ok: false, status: 0 }));
    if (res.ok || (res.status && res.status < 500)) break; await new Promise(z => setTimeout(z, 4000 * (i + 1))); }
  if (!res.ok) throw new Error('Wikidata ' + res.status);
  const by = new Map();
  for (const b of (await res.json()).results.bindings) { const e = by.get(b.imdb.value) || {}; if (b.rt && !e.rt) e.rt = b.rt.value; if (b.mc && !e.mc) e.mc = b.mc.value; by.set(b.imdb.value, e); }
  for (const r of rows) { const e = by.get(r.imdb); if (e?.rt && /^(m|tv)\//.test(e.rt)) r.rt = e.rt; if (e?.mc) r.mc = e.mc; }
} catch (e) { problems.push('روابط التقييم من ويكي‌داتا: ' + e.message);
  // تعذّر Wikidata: تبقى الروابط السابقة من الكتالوج المبني (6 ديسمبر 2026 خلا كتالوج دي سي من روابط Rotten Tomatoes كلها لتعثّر واحد)
  try { const prev = new Map((JSON.parse(fs.readFileSync(new URL('catalog.json', outDir))).works || []).map(w => [w.id, w]));
    for (const r of rows) { const p = prev.get(r.id); if (p?.rt && !r.rt) r.rt = p.rt; if (p?.mc && !r.mc) r.mc = p.mc; } } catch {} }
// معرّف TVMaze لكل مسلسل (لنقل سجل الحلقات من النسخة القديمة)
for (const r of guide === 'dc' ? rows.filter(r => r.seasons && r.imdb) : []) {
  try { const res = await fetch('https://api.tvmaze.com/lookup/shows?imdb=' + r.imdb); if (res.ok) r.tvmaze = (await res.json()).id; } catch {}
  await new Promise(z => setTimeout(z, 600));
}
// تقييمات MyAnimeList وتصنيفاته لكل إدراج له رقم MAL. عند تعذّر السحب تبقى القيم السابقة.
const malIds = [...new Set(rdSrc('placements.json').map(p => p.mal).filter(Boolean))];
if (malIds.length) {
  const prevPath = new URL('mal.json', outDir), prev = fs.existsSync(prevPath) ? JSON.parse(fs.readFileSync(prevPath)).anime || {} : {}, anime = {};
  const UA = { 'User-Agent': 'watch-guide-build/1.0 (https://github.com/fa9o0oll/-dc-guide)' }, CLIENT = (process.env.MAL_CLIENT_ID || '').trim();
  // المصدر الأول واجهة MyAnimeList الرسمية إن وُجد مفتاحها (MAL_CLIENT_ID)، ثم Jikan بلا مفتاح. عند تعذّر الاثنين تبقى القيم السابقة كما هي.
  // g: تصنيفات العمل (الأنواع والثيمات والفئات بأسمائها في MyAnimeList)، لمزاج «اقتراح الليلة» في الدليل
  const withG = (o, names) => { const g = [...new Set(names.filter(Boolean))]; return g.length ? { ...o, g } : o; };
  const viaMal = async id => { const res = await fetch(`https://api.myanimelist.net/v2/anime/${id}?fields=mean,num_scoring_users,genres`, { headers: { ...UA, 'X-MAL-CLIENT-ID': CLIENT }, signal: AbortSignal.timeout(15000) }); if (!res.ok) throw new Error('MAL API ' + res.status);
    const a = await res.json(); return withG({ score: a.mean ?? null, votes: a.num_scoring_users ?? 0 }, (a.genres || []).map(x => x.name)); };
  const viaJikan = async id => { const res = await fetch(`https://api.jikan.moe/v4/anime/${id}`, { headers: UA, signal: AbortSignal.timeout(15000) }); if (!res.ok) throw new Error('Jikan ' + res.status);
    const a = (await res.json()).data; return withG({ score: a.score ?? null, votes: a.scored_by ?? 0 }, [...(a.genres || []), ...(a.themes || []), ...(a.demographics || [])].map(x => x.name)); };
  const sources = [...(CLIENT ? [['MAL API', viaMal]] : []), ['Jikan', viaJikan]], down = {};
  Object.assign(anime, prev);
  for (const id of malIds) {
    let got = null; const errs = [];
    for (const [name, fn] of sources) { if (got || down[name] >= 2) continue;
      try { got = await fn(id); down[name] = 0; } catch (e) { errs.push(`${name}: ${e.message}${e.cause ? ' (' + (e.cause.code || e.cause.message) + ')' : ''}`); down[name] = (down[name] || 0) + 1; } }
    if (got) anime[id] = got.g ? got : { ...got, ...(prev[id]?.g ? { g: prev[id].g } : {}) }; else if (errs.length) problems.push(`MAL ${id}: ${errs.join(' | ')}`);
    if (sources.every(([n]) => down[n] >= 2)) { problems.push(`MAL: لا مصدر متاح الآن (${sources.map(x => x[0]).join('، ')})، تبقى القيم السابقة`); break; }
    await new Promise(z => setTimeout(z, 700));
  }
  write(prevPath, { generatedAt: new Date().toISOString(), anime });
}
const cfg = await tmdb('/configuration');
for (const r of rows) if (r.tmdb) { nameWork(r, (r.seasons ? 't' : 'm') + r.tmdb); if (r.arSource !== 'guide') r.overviewAr = say(r.overviewAr); }   // الأسماء بنطقها (E132)
write(new URL('catalog.json', outDir), { generatedAt: new Date().toISOString(), imageBase: cfg.images.secure_base_url, country: COUNTRY, providers, works: rows });
const ok = rows.filter(r => r.tmdb), series = ok.filter(r => r.seasons);
const summary = { generatedAt: new Date().toISOString(), total: rows.length, enriched: ok.length, pending: rows.filter(r => r.pending).length, errors: rows.filter(r => r.error).length,
  withPoster: ok.filter(r => r.poster).length, withBackdrop: ok.filter(r => r.backdrop).length, withImdbId: ok.filter(r => r.imdb).length, withRtLink: ok.filter(r => r.rt).length,
  withArabicOverview: ok.filter(r => r.overviewAr).length, withArabicTitle: ok.filter(r => r.titleAr).length,
  withProviders: ok.filter(r => r.prov && PROV_KEYS.some(k => r.prov[k].length)).length, providers: Object.keys(providers).length, seasonsWithOwnProviders: series.reduce((a, r) => a + r.seasons.filter(s => s.prov !== undefined).length, 0),
  series: series.length, episodes: series.reduce((a, r) => a + r.episodeCount, 0), arabicEpisodeOverviews: series.reduce((a, r) => a + (r.arabicEpisodeOverviews || 0), 0), problems };
fs.mkdirSync(GEN, { recursive: true });
fs.writeFileSync(new URL('build-report.json', GEN), JSON.stringify(summary, null, 1) + '\n');
console.log(JSON.stringify(summary, null, 1));
if (summary.errors || gone > GONE_MAX) process.exit(1);
