// منطق قائمة الأفلام المشترك بين بناء البيانات (build-films.mjs) ودالة «أضف فيلم» (netlify/functions/add-film.mjs):
// قراءة سطر مكتوب بحرّية، مطابقته في TMDB، وتشكيل بيانات الفيلم بالصيغة التي يقرؤها الموقع.
export const COUNTRY = 'SA';
const AR_DIGITS = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };
const isYear = s => /^(18|19|20)\d\d$/.test(s) && +s <= new Date().getFullYear() + 5;

// «the hunt (2012)» أو «2012 the hunt» أو «the hunt ٢٠١٢» → { title, year }. عنوان هو نفسه رقم سنة («2012») يبقى عنواناً.
export function parseLine(raw) {
  let s = String(raw || '').replace(/[٠-٩۰-۹]/g, d => AR_DIGITS[d]).replace(/[()\[\]{}"“”«»]/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/\b(movie|film)\b/gi, ' ').replace(/(^|\s)(فيلم|فلم|سنة|عام)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
  const t = s.split(' '); let year = null;
  if (t.length > 1 && isYear(t[t.length - 1])) year = +t.pop();
  else if (t.length > 1 && isYear(t[0]) && !t.slice(1).some(x => /^\d+$/.test(x))) year = +t.shift();
  return { title: t.join(' ').replace(/^[\s\-–:،,]+|[\s\-–:،,]+$/g, ''), year };
}

// والحروف الكورية واليابانية والصينية تبقى (E116): اسم أصلي بها كان يصير فارغاً فيطابق كل اسم مثله
export const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').normalize('NFC').replace(/&/g, ' and ').replace(/[^a-z0-9؀-ۿ\u1100-\u11ff\u3040-\u30ff\u3130-\u318f\u4e00-\u9fff\uac00-\ud7a3]+/g, ' ').replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();
const yearOf = c => +(c.release_date || c.first_air_date || '').slice(0, 4) || null;

// يرتّب مرشحي البحث: تطابق العنوان ثم قرب السنة ثم عدد الأصوات. sure = تطابق العنوان مع سنة في حدود ±1 (أو بلا سنة مطلوبة ومرشح واحد واضح).
export function rank(cands, title, year) {
  const want = norm(title);
  const scored = cands.map(c => {
    const names = [c.title, c.original_title, c.name, c.original_name].filter(Boolean).map(norm), y = yearOf(c);
    const exact = names.includes(want), starts = !exact && names.some(n => n.startsWith(want + ' ') || want.startsWith(n + ' '));
    const dy = year && y ? Math.abs(y - year) : null;
    const score = (exact ? 6 : starts ? 3 : 0) + (dy === 0 ? 4 : dy === 1 ? 3 : dy === null ? 0 : -Math.min(dy, 6)) + Math.log10(1 + (c.vote_count || 0)) + (c.popularity ? Math.min(c.popularity, 50) / 100 : 0);
    return { c, score, exact, dy };
  }).sort((a, b) => b.score - a.score);
  const top = scored[0];
  const sure = !!top && top.exact && (year ? top.dy !== null && top.dy <= 1 : (!scored[1] || top.score - scored[1].score > 1.5));
  return { scored, top: top?.c || null, sure };
}

// يبحث عن عمل بالعنوان والسنة. يجرّب السنة نفسها، ثم بلا سنة (لأن تاريخ TMDB قد يكون سنة العرض التجاري لا المهرجان).
// adult: الفلتر مرفوع (E65): يعود مع النتائج ما وسمه TMDB للبالغين أيضاً، وبدونه لا يعود شيء منه. TMDB يخلطه بغيره ويرتب بالشهرة، فيغيب عن الصفحة
// الأولى؛ فتُقرأ حينها خمس صفحات (ADULT_PAGES). والمستدعي يفرز الموسوم من غيره (c.adult)
export const ADULT_PAGES = [1, 2, 3, 4, 5];
export async function search(tmdb, kind, title, year, adult = false) {
  const yk = kind === 'tv' ? 'first_air_date_year' : 'year', seen = new Map();
  const run = async p => { for (const r of await Promise.all((adult ? ADULT_PAGES : [1]).map(page => tmdb('/search/' + kind, { query: title, include_adult: adult, ...(page > 1 ? { page } : {}), ...p }).catch(() => ({})))))
    for (const c of r.results || []) if (!seen.has(c.id) && (adult || !c.adult)) seen.set(c.id, c); };
  if (year) await run({ [yk]: year });
  if (!year || ![...seen.values()].some(c => [c.title, c.original_title, c.name, c.original_name].filter(Boolean).map(norm).includes(norm(title)))) await run({});
  return rank([...seen.values()], title, year);
}

const pickAr = tr => { const a = (tr?.translations || []).filter(t => t.iso_639_1 === 'ar'), by = c => a.find(t => t.iso_3166_1 === c);
  const t = by('SA') || by('AE') || a[0]; return t ? { title: (t.data.title || t.data.name || '').trim() || null, overview: (t.data.overview || '').trim() || null } : {}; };
const provIds = (list, dict) => (list || []).map(p => { dict[p.provider_id] = { name: p.provider_name, logo: p.logo_path }; return p.provider_id; });

export const detailPath = (kind, id) => `/${kind}/${id}`;
export const detailParams = kind => ({ language: 'en-US', append_to_response: kind === 'tv' ? 'external_ids,watch/providers,content_ratings,aggregate_credits,translations' : 'external_ids,watch/providers,release_dates,credits,translations' });

// يحوّل رد TMDB التفصيلي إلى سجلّ الفيلم في الموقع. providers قاموس مشترك يُملأ بأسماء المنصات وشعاراتها.
// أنمي؟ (E108، E109: «اي انمي يكون في بوابة الانميات اكيد، سواء فلم او مسلسل. اي نوع اخر من المسلسلات والافلام غيرها يكون في بوابة الافلام»):
// ما في «أنمياتي» نفسها (inAnime: رقمه في TMDB في كتالوجها، يحسبه البناء)، أو تصنيف Animation في TMDB ولغته الأصلية يابانية.
// لا بلد الإنتاج ولا المنشأ: Super Mario Bros. وTarzan وKorra وDevil May Cry فيها اليابان شريكاً (Nintendo وCapcom واستوديو ياباني)
// وهي كرتون غربي بالإنجليزية، مكانه هنا كالرسوم الكورية والصينية. f: العمل بصيغة shape
// «دراماتي» (E116): عمل من قائمة MyDramaList المنسوخة (اسمه وسنته كما هناك) بمسلسله الكوري في TMDB وموسمه. MyDramaList يجعل كل موسم عملاً وحده
// («Squid Game Season 2»، «Kingdom 2»)، وهو في TMDB موسم في المسلسل نفسه. والواثق وحده، وإلا null:
// 1) الاسم نفسه (بالإنجليزية أو الأصلي) لمسلسل كوري أوله في السنة نفسها أو التي تجاورها، أو مسلسل كوري واحد يعيده TMDB لهذا الاسم في هذه السنة
//    (يطابق TMDB الأسماء البديلة أيضاً، كـ«Goblin» لـGuardian: The Lonely and Great God)
// 2) وإلا لاحقة الموسم أو الجزء (seasonOf في site/mdl.js): المسلسل الأصل بالاسم نفسه، وموسمه برقمه أو الذي عُرض في سنته (والجزء من موسمه الأول)
// والموسم في الأول: الذي عُرض في سنته إن كان للمسلسل أكثر من موسم، وإلا الأول. ويعود بمواسمه [رقمه، حلقاته، سنته] لتُعلَّم حلقاته قبل أن يصل البناء
const KO = c => !!c && !c.adult && (c.original_language === 'ko' || (c.origin_country || []).includes('KR'));
export async function mdlMatch(tmdb, { title, year }, seasonOf) {
  const name = String(title || '').trim().slice(0, 200), y = +year || null, want = norm(name); if (!want) return null;
  const named = (c, w = want) => [c.name, c.original_name].filter(Boolean).map(norm).includes(w);
  const look = async (q, yy) => ((await tmdb('/search/tv', { query: q, include_adult: false, ...(yy ? { first_air_date_year: yy } : {}) }).catch(() => ({}))).results || []).filter(KO);
  // وبين عملين بالاسم نفسه في السنة نفسها المصوَّر قبل الأنميشن: MyDramaList بلا أنميشن (The Sound of Your Heart 2016: مسلسل، وأنميشن بمئات الحلقات)
  const live = c => !(c.genre_ids || []).includes(16), pick = (r, ok) => r.find(c => ok(c) && live(c)) || r.find(ok) || null;
  let hit = null, season = null;
  if (y) { const r = await look(name, y); hit = pick(r, c => named(c)) || (r.length === 1 ? r[0] : null); }
  if (!hit) hit = pick(await look(name), c => named(c) && (!y || Math.abs((yearOf(c) || y) - y) <= 1));
  const sx = !hit || !named(hit) ? seasonOf(name) : null;
  if (sx) { const b = pick(await look(sx.base), c => named(c, norm(sx.base))); if (b) { hit = b; season = sx.n; } }
  if (!hit) return null;
  const d = await tmdb('/tv/' + hit.id, { language: 'en-US' }), ss = (d.seasons || []).filter(x => x.season_number > 0 && x.episode_count > 0).map(x => [x.season_number, x.episode_count, +(x.air_date || '').slice(0, 4) || null]);
  if (season && !ss.some(x => x[0] === season)) { const by = y && ss.find(x => x[2] === y); if (!by) return null; season = by[0]; }
  if (!season) { const by = ss.length > 1 && y ? ss.find(x => x[2] === y) : null; season = by ? by[0] : ss[0]?.[0] || 1; }
  // وما يُرسم به هنا قبل أن يصل البناء (تذكرة موسمه وثقوبها): ما عُرض من كل موسم بآخر حلقة عُرضت، كـsa في البناء
  const last = d.last_episode_to_air, nx = d.next_episode_to_air, aired = ([n, c]) => !last ? 0 : n < last.season_number ? c : n === last.season_number ? Math.min(c, last.episode_number) : 0;
  const film = { orig: d.original_name && d.original_name !== d.name ? d.original_name : undefined, date: d.first_air_date || null, status: d.status || null, genres: (d.genres || []).map(g => g.id), lang: d.original_language || null,
    rating: d.vote_count ? Math.round(d.vote_average * 10) / 10 : null, votes: d.vote_count || 0, poster: d.poster_path || null, backdrop: d.backdrop_path || null,
    seasons: d.number_of_seasons || null, episodes: d.number_of_episodes || null, lastDate: d.last_air_date || null, ...(nx?.air_date ? { next: { s: nx.season_number, e: nx.episode_number, date: nx.air_date } } : {}),
    sa: ss.map(x => [x[0], x[1], aired(x)]) };
  return { tmdb: hit.id, title: d.name || hit.name, year: +(d.first_air_date || '').slice(0, 4) || null, season, seasons: ss.map(x => [...x, aired(x)]), film: JSON.parse(JSON.stringify(film)) };
}
export const isAnime = (f, inAnime = null) => !!f && (!!inAnime?.has(f.id) || ((f.genres || []).includes(16) && f.lang === 'ja'));
export function shape(kind, d, providers = {}) {
  const ar = pickAr(d.translations), wp = d['watch/providers']?.results?.[COUNTRY] || null;
  const date = (kind === 'tv' ? d.first_air_date : d.release_date) || null, title = kind === 'tv' ? d.name : d.title, orig = kind === 'tv' ? d.original_name : d.original_title;
  const us = kind === 'tv' ? (d.content_ratings?.results || []).find(r => r.iso_3166_1 === 'US')?.rating
    : (d.release_dates?.results || []).find(r => r.iso_3166_1 === 'US')?.release_dates.map(x => x.certification).find(Boolean);
  const crew = d.credits?.crew || [], cast = kind === 'tv' ? d.aggregate_credits?.cast || [] : d.credits?.cast || [];
  const o = { id: (kind === 'tv' ? 't' : 'm') + d.id, tmdb: d.id, kind, title, orig: orig && orig !== title ? orig : undefined, titleAr: ar.title && ar.title !== title ? ar.title : undefined,
    year: date ? +date.slice(0, 4) : null, date, status: d.status || null, runtime: kind === 'tv' ? undefined : d.runtime || null,
    genres: (d.genres || []).map(g => g.id), lang: d.original_language || null, countries: (d.production_countries || []).map(c => c.iso_3166_1).slice(0, 3),
    rating: d.vote_count ? Math.round(d.vote_average * 10) / 10 : null, votes: d.vote_count || 0, poster: d.poster_path || null, backdrop: d.backdrop_path || null,
    imdb: (kind === 'tv' ? d.external_ids?.imdb_id : d.imdb_id || d.external_ids?.imdb_id) || null, cert: us || undefined,
    directors: kind === 'tv' ? (d.created_by || []).map(p => p.name).slice(0, 3) : crew.filter(p => p.job === 'Director').map(p => p.name).slice(0, 3),
    cast: cast.slice(0, 5).map(p => p.name), overviewEn: (d.overview || '').trim() || null, overviewAr: ar.overview || undefined,
    col: d.belongs_to_collection?.id || undefined, adult: d.adult ? 1 : undefined,
    prov: wp ? { link: wp.link || undefined, stream: provIds(wp.flatrate, providers), free: provIds([...(wp.free || []), ...(wp.ads || [])], providers), rent: provIds(wp.rent, providers), buy: provIds(wp.buy, providers) } : null };
  if (kind === 'tv') { o.seasons = d.number_of_seasons || null; o.episodes = d.number_of_episodes || null; o.lastDate = d.last_air_date || null;
    const n = d.next_episode_to_air; if (n?.air_date) o.next = { s: n.season_number, e: n.episode_number, date: n.air_date }; } // الحلقة القادمة لمسلسل يُعرض الآن (لعدّادها)
  // عمل +18 (يخفيه فلتر العين في الصفحة) بمعلوماته كلها كغيره (E69، E75): طاقمه وسلسلته ومنصاته، وموسوم adult
  return JSON.parse(JSON.stringify(o));
}

// أجزاء السلسلة مرتبة بتاريخ الصدور. الأجزاء التي لم يُعلن تاريخها تأتي آخراً.
export const shapeCollection = c => ({ id: c.id, name: c.name.replace(/\s+Collection$/i, ''), poster: c.poster_path || null, backdrop: c.backdrop_path || null,
  parts: (c.parts || []).map(p => ({ tmdb: p.id, title: p.title, date: p.release_date || null, year: p.release_date ? +p.release_date.slice(0, 4) : null, poster: p.poster_path || null, rating: p.vote_count ? Math.round(p.vote_average * 10) / 10 : null, ...(p.adult ? { adult: 1 } : {}) }))
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999')) });

// السلاسل المراجَعة يدوياً (data/films/franchises.json): ترتيب مشاهدة يجمع أفلاماً من أكثر من مجموعة، ومسلسلات مرتبطة، وتوصية لكل عمل (watch | optional | skip).
// صيغ الخطوة في المصدر: { m: رقم فيلم } · { t: رقم مسلسل } · { c: رقم مجموعة, title } يُحوَّل إلى m · { f: عنوان, y: سنة } فيلم من القائمة يُحوَّل إلى m · { x: نوع, title, year } لما لا صفحة له في TMDB.
// get = { listed(kind, id), byTitle(title, year), movie(id), tv(id), collection(id) }. ما يتعذر حلّه يُحذف من الترتيب ويُكتب في problems.
export async function processFranchises(raw, get) {
  const items = {}, extras = {}, problems = [];
  for (const [key, fr] of Object.entries(raw)) {
    const order = [];
    // { all: رقم مجموعة, rec | watchFrom, set } يُدرج كل أجزاء المجموعة بترتيب صدورها. watchFrom يعطي «شاهده» لما تقييمه في TMDB يساويه أو يزيد و«اختياري» لما دونه، وما لم يصدر «قادم». set يخصّص جزءاً بعينه.
    const today = new Date().toISOString().slice(0, 10), steps = [];
    for (const st of fr.order || []) { if (!st.all) { steps.push(st); continue; }
      const col = await get.collection(st.all); if (!col) { problems.push(`${key}: المجموعة ${st.all} غير موجودة`); continue; }
      for (const p of col.parts) { const o = st.set?.[p.tmdb] || {};
        steps.push({ m: p.tmdb, rec: o.rec || (!p.date || p.date > today ? 'soon' : st.watchFrom ? (p.rating >= st.watchFrom ? 'watch' : 'optional') : st.rec), ...(o.note ? { note: o.note } : {}) }); } }
    for (const st of steps) { const s = { ...st };
      try {
        if (s.c) { const col = await get.collection(s.c), part = col?.parts.find(p => norm(p.title) === norm(s.title)); if (!part) throw new Error(`«${s.title}» ليس في المجموعة ${s.c}`); s.m = part.tmdb; delete s.c; delete s.title; }
        if (s.f) { const id = get.byTitle(s.f, s.y); if (!id) throw new Error(`«${s.f}» ليس في القائمة`); s.m = id; delete s.f; delete s.y; }
        if (s.m && !get.listed('movie', s.m)) { const d = await get.movie(s.m); if (!d) throw new Error(`فيلم ${s.m} غير موجود`); extras['m' + s.m] = d; }
        if (s.t && !get.listed('tv', s.t)) { const d = await get.tv(s.t); if (!d) throw new Error(`مسلسل ${s.t} غير موجود`); extras['t' + s.t] = d; }
        if (!['watch', 'optional', 'skip', 'soon'].includes(s.rec)) throw new Error('توصية غير معروفة: ' + s.rec);
        order.push(s);
      } catch (e) { problems.push(`${key}: ${e.message}`); }
    }
    if (order.length > 1) items[key] = { ...fr, order }; else problems.push(`${key}: أقل من عملين بعد الحل`);
  }
  return { items, extras, problems };
}
// النوع واللغة والمدة تصف العمل في الترتيب (فيلم رسوم، أنمي، فيلم قصير)
const kindBits = d => JSON.parse(JSON.stringify({ genres: d.genres?.length ? d.genres.map(g => g.id) : undefined, lang: d.original_language || undefined, runtime: d.runtime || undefined }));
export const basicMovie = d => ({ title: d.title, date: d.release_date || null, year: d.release_date ? +d.release_date.slice(0, 4) : null, poster: d.poster_path || null, rating: d.vote_count ? Math.round(d.vote_average * 10) / 10 : null, ...kindBits(d) });
export const basicTv = d => ({ title: d.name, date: d.first_air_date || null, year: d.first_air_date ? +d.first_air_date.slice(0, 4) : null, poster: d.poster_path || null, rating: d.vote_count ? Math.round(d.vote_average * 10) / 10 : null, seasons: d.number_of_seasons || null, tv: true, ...kindBits(d) });

// ---------- حلقات مسلسلات «قائمة أفلامي» (E106): مواسم المسلسل في TMDB بالإنجليزية والعربية، بصيغة حلقات دليلَي DC ومارفل (build-site-data) نفسها،
// فتعمل عليها أداة العناية بملخصات الحلقات (episodes-care) كما تعمل عليهما. الخاصة (الموسم 0) آخراً، ولا تدخل في عدّ المسلسل.
// يعيد { id, tmdb, seasons: [{ n, name?, poster?, episodes: [{ n, name, nameAr, date, runtime, still, rating, votes, overviewEn, overviewAr }] }] }
const arText = s => /[؀-ۿ]/.test(s || '') ? s.trim() : null;
export async function tvEpisodes(tmdb, id) {
  const d = await tmdb('/tv/' + id, { language: 'en-US' }), list = (d.seasons || []).filter(s => Number.isInteger(s.season_number) && (s.episode_count || 0) > 0);
  const order = [...list.filter(s => s.season_number > 0), ...list.filter(s => s.season_number === 0)];
  const seasons = (await Promise.all(order.map(async s => { const n = s.season_number;
    const [en, ar] = await Promise.all([tmdb(`/tv/${id}/season/${n}`, { language: 'en-US' }), tmdb(`/tv/${id}/season/${n}`, { language: 'ar' }).catch(() => null)]);
    const arBy = new Map((ar?.episodes || []).map(e => [e.episode_number, e]));
    const episodes = (en?.episodes || []).filter(e => Number.isInteger(e.episode_number)).map(e => { const a = arBy.get(e.episode_number) || {}, an = arText(a.name);
      return { n: e.episode_number, name: (e.name || '').trim() || null, nameAr: an && an !== e.name && !/^الحلقة\s*\d+$/.test(an) ? an : null, date: e.air_date || null, runtime: e.runtime || null,
        still: e.still_path || null, rating: e.vote_count >= 1 ? Math.round(e.vote_average * 10) / 10 : null, votes: e.vote_count || 0,
        overviewEn: (e.overview || '').trim() || null, overviewAr: arText(a.overview) }; });
    // اسم الموسم يُعرض إن قال شيئاً: لا «Season 2» ولا «Specials» ولا «Limited Series»، ولا اسم المسلسل نفسه بعده رقم («BLUE EYE SAMURAI 2»)
    const name = (s.name || '').trim(), low = name.toLowerCase(), show = (d.name || '').trim().toLowerCase();
    const generic = !name || /^(season|series|specials?|limited series|mini-?series)\s*\d*$/i.test(name) || [show, `${show} ${n}`, `${show} season ${n}`, `${show}: season ${n}`].includes(low);
    return episodes.length ? { n, ...(generic ? {} : { name }), ...(s.poster_path ? { poster: s.poster_path } : {}), episodes } : null; }))).filter(Boolean);
  return { id: 't' + d.id, tmdb: d.id, seasons };
}
// لكل موسم (بلا الخاصة): [رقمه، عدد حلقاته، ما عُرض منها حتى today، ورقم أول حلقة فيه إن لم يكن 1]. تذكرة الموسم في الصفحة تُرسم منه
// بلا ملف الحلقات (وحلقات الموسم متتالية من أولها في TMDB)
export const seasonsAired = (file, today) => (file?.seasons || []).filter(s => s.n > 0).map(s => { const f = s.episodes[0]?.n ?? 1;
  return [s.n, s.episodes.length, s.episodes.filter(e => e.date && e.date <= today).length, ...(f !== 1 ? [f] : [])]; });
