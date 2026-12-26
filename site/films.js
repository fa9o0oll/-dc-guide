// قائمة أفلامي: شبكة تذاكر، بحث وتصفية، نافذة لكل فيلم (معلوماته، أين يُعرض في السعودية، ترتيب سلسلته أو عالمه، وأعماله المرتبطة)، وزر «أضف فيلماً».
// البيانات تُبنى في scripts/build-films.mjs، وخريطة العوالم في scripts/build-worlds.mjs (Wikidata). سجل المشاهدة يُحفظ في المتصفح بالمفتاح filmsg.progress.
import { initSync, touch as syncTouch, stamps } from './sync.js?v=__BUILD__';
import { compass, land } from './compass.js?v=__BUILD__'; // «التالي لك» (E115)
import { accInit, accMark, accMarks, accSync, accLink, accUnlink, accLinks, accState, accSetPass, accPass, accSent } from './accounts.js?v=__BUILD__';
import { cardStack } from './stack.js?v=__BUILD__'; // البطاقة المفتوحة من بطاقة خطوة فوقها، والرجوع إلى التي قبلها (E89)
import { ar } from './bidi.js?v=__BUILD__';
import { clock, spoken, left } from './count.js?v=__BUILD__';
import { miniDoor, portalBack } from './portal.js?v=__BUILD__';
import { prepare, find, fold } from './find.js?v=__BUILD__';
import './zoom.js?v=__BUILD__'; // البوسترات المشتركة بين البوابات: التكبير والقرص بإصبعين والميلان مع الجوال (data-zoom وdata-zoom-pinch)
import './rail.js?v=__BUILD__'; // الشرائط الأفقية: السحب بالماوس والسهمان على طرفيها
import { lift, awake } from './veil.js?v=__BUILD__'; // مشهد الدخول من القاعة: الستارة تنفتح بعد الرسم (E100)
import { genreCtx, listBtn, guideBtn, listBadge } from './genres.js?v=__BUILD__'; // قائمة الأنواع ودليلها بجانب «مزاج السهرة» (E97)
import { recapCtx, drawShelf, recapBtn, recapRefresh, recapOf } from './recap.js?v=__BUILD__'; // «لم تكتمل» و«ما فات» (E120)
import { rateAsk, rateChip, rateNum, rateAuto } from './rate.js?v=__BUILD__'; // تقييمك للفيلم من 5 (E122)
import { posMap, ord } from './pos.js?v=__BUILD__'; // خريطة «موقعه من سلسلته» والعدد الترتيبي
import { isOpen, setOpen, hides, covered, uncover, marks, markEl, showing, setShowing, drawEye, eyeBtn, cover, dockEye } from './adult.js?v=__BUILD__'; // فلتر +18 (E65)
import { parseMdl, splitMdl, seasonOf } from './mdl.js?v=__BUILD__'; // قائمة MyDramaList المنسوخة («دراماتي»، E116)
const BUILD = '__BUILD__', KEY = 'filmsg.progress', PEND = 'filmsg.pending', PASS = 'filmsg.pass', IMG = 'https://image.tmdb.org/t/p/';
// «دراماتي» (E116): الصفحة نفسها بوابةً ثانية (drama/index.html)، للمسلسلات الكورية. القائمة والسجل والمزامنة وTrakt واحدة (عمل واحد في TMDB)،
// والقسمة في العرض وحده: المسلسل الذي لغته الأصلية الكورية (برامج الواقع الكورية معه) في «دراماتي»، وكل ما سواه، والأفلام الكورية، في «قائمة أفلامي».
// ويُعرف العمل في الصفحتين كلتيهما (D.byId)، فبطاقته وسلسلته وروابطه تعمل من أي منهما، والقاعات تعرض أعمال بوابتها (D.films)
const DRAMA = document.documentElement.dataset.guide === 'drama', PORTAL = DRAMA ? 'drama' : 'films';
// وما تخالف لغتُه في TMDB مكانَه يُحسم في data/films/drama.json (kd من البناء: 1 يدخله «دراماتي» كـPachinko، و0 يخرجه منها)
const isKr = o => !!o && (o.kd != null ? !!o.kd : o.lang === 'ko'), kdrama = f => f?.kind === 'tv' && isKr(f), mine = f => DRAMA === kdrama(f), DATA = DRAMA ? '../films/data/' : 'data/';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GENRES = { 28: 'أكشن', 12: 'مغامرة', 16: 'رسوم متحركة', 35: 'كوميديا', 80: 'جريمة', 99: 'وثائقي', 18: 'دراما', 10751: 'عائلي', 14: 'فانتازيا', 36: 'تاريخي', 27: 'رعب', 10402: 'موسيقي', 9648: 'غموض', 10749: 'رومانسي', 878: 'خيال علمي', 10770: 'فيلم تلفزيوني', 53: 'إثارة', 10752: 'حربي', 37: 'ويسترن', 10759: 'أكشن ومغامرة', 10765: 'خيال علمي وفانتازيا', 10768: 'حرب وسياسة', 10762: 'أطفال', 10764: 'واقع' };
const LANGS = { en: 'الإنجليزية', ko: 'الكورية', ja: 'اليابانية', fr: 'الفرنسية', es: 'الإسبانية', it: 'الإيطالية', de: 'الألمانية', hi: 'الهندية', da: 'الدنماركية', pt: 'البرتغالية', zh: 'الصينية', cn: 'الكانتونية', sv: 'السويدية', ar: 'العربية', te: 'التيلوغو', id: 'الإندونيسية', ru: 'الروسية', tr: 'التركية', fa: 'الفارسية', no: 'النرويجية', nl: 'الهولندية', pl: 'البولندية', th: 'التايلندية' };
// تقييم الجمهور (E93): IMDb حيّاً من ملفاتها الرسمية اليومية إن كان له 20 صوتاً فأكثر، وإلا TMDB. وآراء النقاد من Rotten Tomatoes (بنسبته)
// وMetacritic (من 100) عبر OMDb وما لم يعده من Wikidata (E114)، وما لا رقم له لا يُكتب. D.rate من ratings.json: { رقم IMDb: [تقييم IMDb, أصواته, Rotten Tomatoes, Metacritic] }
const RX = f => f?.imdb && D.rate?.[f.imdb];
const aud = f => { const x = RX(f); return x && x[0] != null && x[1] >= 20 ? { v: x[0], n: x[1], name: 'IMDb' } : f?.rating ? { v: f.rating, n: f.votes || 0, name: 'TMDB' } : null; };
const audSort = f => { const r = aud(f); return r && r.n >= 50 ? r.v : 0; };
const critF = f => { const x = RX(f); return x ? [x[2] != null ? `<span class="rate">نقاد <bdi dir="ltr">Rotten Tomatoes ${x[2]}%</bdi></span>` : '', x[3] != null ? `<span class="rate">نقاد <bdi dir="ltr">Metacritic ${x[3]}</bdi></span>` : ''] : []; };
const XKIND = { tv: 'مسلسل', anime: 'أنمي', game: 'لعبة', short: 'فيلم قصير', book: 'كتاب', film: 'فيلم', comic: 'قصص مصورة' };
const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></symbol><symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></symbol><symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
<symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol><symbol id="i-back" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol><symbol id="i-mark" viewBox="0 0 24 24"><path d="M7 4.5h10v15l-5-3.5-5 3.5z"/></symbol><symbol id="i-play" viewBox="0 0 24 24"><path d="M8.5 6.3v11.4l9.2-5.7z"/></symbol>
<symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></symbol><symbol id="i-tv" viewBox="0 0 24 24"><rect x="3.5" y="6.5" width="17" height="11.5" rx="2"/><path d="M9 3.5l3 3 3-3M8 21h8"/></symbol>
<symbol id="i-film" viewBox="0 0 24 24"><rect x="4.5" y="3.5" width="15" height="17" rx="2"/><path d="M8.5 3.5v17M15.5 3.5v17M4.5 8h4M4.5 12h4M4.5 16h4M15.5 8h4M15.5 12h4M15.5 16h4"/></symbol><symbol id="i-chain" viewBox="0 0 24 24"><path d="M10 14a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M14 10a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1"/></symbol>
<symbol id="i-roll" viewBox="0 0 24 24"><path d="M4 7.5h3c2 0 3.2 1.2 4.5 4.5s2.5 4.5 4.5 4.5h4M4 16.5h3c1.1 0 1.9-.4 2.7-1.3M20 7.5h-4c-1.1 0-1.9.4-2.7 1.3M17.5 5L20 7.5 17.5 10M17.5 14l2.5 2.5-2.5 2.5"/></symbol></defs></svg>`;

// عدّ عربي: 1 فيلم واحد، 2 فيلمان، 3 إلى 10 أفلام، 11 فأكثر فيلماً
const count = (n, [one, two, few, many, sing]) => { const m = n % 100; return n === 1 ? one : n === 2 ? two : m >= 3 && m <= 10 ? `${n} ${few}` : m >= 11 ? `${n} ${many}` : `${n} ${sing}`; };
// منذ متى: «قبل دقيقة» و«قبل دقيقتين» و«قبل 3 دقائق» و«قبل 15 دقيقة»، وكذلك الساعات والأيام (نافذتا Letterboxd وTrakt)
const ago = t => { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'الآن' : 'قبل ' + (m < 60 ? count(m, ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة', 'دقيقة'])
  : m < 1440 ? count(Math.round(m / 60), ['ساعة', 'ساعتين', 'ساعات', 'ساعة', 'ساعة']) : count(Math.round(m / 1440), ['يوم', 'يومين', 'أيام', 'يوماً', 'يوم'])); };
const nFilms = n => count(n, ['فيلم واحد', 'فيلمان', 'أفلام', 'فيلماً', 'فيلم']), nParts = n => count(n, ['جزء واحد', 'جزءان', 'أجزاء', 'جزءاً', 'جزء']);
const rt = m => !m ? '' : m < 60 ? `${m}د` : `${Math.floor(m / 60)}س${m % 60 ? ` ${m % 60}د` : ''}`;
const today = new Date().toISOString().slice(0, 10);
const unreleased = f => f.kind === 'movie' && (!f.date || f.date > today);
const daysTo = d => Math.ceil((new Date(d + 'T00:00:00') - Date.now()) / 864e5);
const nDays = n => count(n, ['يوم واحد', 'يومان', 'أيام', 'يوماً', 'يوم']);
const dateAr = d => new Date(d + 'T00:00:00').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' });
// المسلسل الذي يُعرض الآن: موعد حلقته القادمة من TMDB
const nextEp = f => f.kind === 'tv' && f.next?.date && f.next.date >= today ? f.next : null;
// عمل لم يصدر (أو حلقة قادمة): لافتة سينما أسفل البوستر، بمصابيح تجري وعدّ حي تحرّكه count.js، أو «قريباً» إن لم يُعلن موعده
function marquee(f) { const n = nextEp(f); if (!n && !unreleased(f)) return '';
  const date = n ? n.date : f.date, now = !n ? 'يُعرض اليوم' : n.e === 1 ? 'يبدأ اليوم' : 'تُعرض اليوم';
  if (!date) return '<span class="mq tba" aria-hidden="true"><b>قريباً</b><small>لم يُعلن موعده</small></span>';
  return `<span class="mq" data-until="${date}" data-now="${now}"><small>${!n ? 'يُعرض بعد' : n.e === 1 ? `الموسم ${n.s} بعد` : `الحلقة ${n.e} بعد`}</small><span class="ck" aria-hidden="true">${clock(date, now)}</span><span class="sr sr-time">${spoken(date)}</span></span>`; }
// موعد الصدور في البطاقة: شريط العدّ في أول بكرات الأفلام القديمة، عقربه يدور مع الثواني وفي وسطه الأيام الباقية
function leader(date, note, now = 'يُعرض اليوم') { const t = date && left(date);
  return `<div class="leader${date ? '' : ' tba'}"${date ? ` data-until="${date}" data-now="${now}"` : ''}><span class="ld-dial" aria-hidden="true"><i class="ld-sweep" style="animation-delay:-${t ? 60 - t.s : 0}s"></i>${date ? '' : '<b class="ld-q">؟</b>'}</span>${date ? `<span class="ck" aria-hidden="true">${clock(date, now)}</span><span class="sr sr-time">${spoken(date)}</span>` : ''}<p class="note">${note}</p></div>`; }
// بلا بوستر بعد: لوح تصوير (كلاكيت) عليه اسم العمل وحالته، يُطبق ذراعه حين يمر عليه المؤشر
const slate = o => `<span class="ph slate" aria-hidden="true"><span class="sl-top"><i class="sl-arm"></i><i class="sl-base"></i></span><span class="sl-body"><bdi class="sl-t" dir="ltr">${esc(o.title || '')}</bdi><span class="sl-f"><span><small>الحالة</small><b>${!o.date || o.date > today ? 'قريباً' : 'صدر'}</b></span><span><small>الموعد</small><b>${o.date ? `<bdi>${o.date.slice(0, 4)}</bdi>` : 'لم يُعلن'}</b></span></span></span></span>`;
// cov: بوستر عمل +18 لم يُكشف بعد: مصغّرته وحدها مغطاة (cover في adult.js)
const poster = (p, sizes, cov, hint) => !p ? '' : cov ? cover(`<img loading="lazy" decoding="async" alt="" src="${IMG}w92${p}">`, hint) : `<img loading="lazy" decoding="async" alt="" src="${IMG}w342${p}" srcset="${IMG}w185${p} 185w, ${IMG}w342${p} 342w, ${IMG}w500${p} 500w" sizes="${sizes}">`;
const hid = f => !!f.adult && covered(f.id) && !!f.poster;

const D = { films: [], pool: new Map(), byId: new Map(), known: new Set(), byTmdb: new Map(), more: null, cols: {}, prov: {}, fr: {}, fx: {}, frOf: new Map(), recOf: new Map(), part: new Map(),
  // خريطة العوالم (worlds.json): العوالم وترتيبها، وعوالم كل عمل وأعماله المرتبطة، ومعلومات الأعمال خارج القائمة. wlive: البحث المباشر لعمل جديد
  worlds: {}, wworks: {}, winfo: {}, memberOf: new Map(), wok: false, wlive: new Map(), wres: new Map(),
  // ترتيب أحداث مجموعات TMDB (من محرّك الأحداث): { رقم المجموعة: { order, moved } أو { chk } }
  colChrono: {} };
let P = { films: {} };
try { P = { films: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { P.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(P)); } catch {} syncTouch('films'); dispatchEvent(new Event('films:saved')); };
const st = id => P.films[id] || '';
// ov: ترتيب عرض السلسلة في البطاقة (الأحداث أولاً، ويمكن التبديل إلى الصدور)
const ui = { q: '', status: 'todo', genre: '', decade: '', prov: '', sort: 'list', view: DRAMA ? 'tv' : 'grid', series: false, ov: 'chrono', tst: 'todo', tsort: 'recent', tvKey: '' };

// ---------- المسلسلات (E106): قاعة ثانية في القائمة نفسها، وكل مسلسل «تذكرة موسم» تُخرم ثقوبها حلقةً حلقة.
// سجل الحلقات P.eps[المسلسل] = { 'الموسم-الحلقة': 1 } (والمسلسل tرقمه في TMDB)، يزامَن بين الأجهزة (sync.js: e|المسلسل|م-ح) ومع Trakt حلقةً حلقة
// (tvرقم|م-ح، المحور series في scripts/lib-trakt.mjs). و«سأشاهده» على المسلسل كله (P.films = next كـ«التالي» في الأفلام، قائمة المشاهدة في Trakt؛
// اسمه في هذه القاعة «سأشاهده» لا «التالي» فلا يختلط بـ«حلقتك التالية»، E108). و«أشاهده» قبل أن تخرم حلقة (P.films = now، E119): تشاهده الآن
// وحلقتك التالية أولاه؛ في Trakt قائمة المشاهدة كـ«سأشاهده» (لا «أشاهده» هناك بلا حلقة)، والمحور يحمله باسمه (l = 2) فلا ينقلب على جهاز آخر.
// وكلاهما يسقط بأول حلقة تخرمها، والتراجع عنها يعيده.
// وP.lw[المسلسل]: آخر ما شاهدت منه على هذا الجهاز (لترتيب «آخر ما شاهدته»). ومن البناء f.sa: لكل موسم [رقمه، حلقاته، ما عُرض منها، أول حلقة إن لم تكن 1].
// حاله من حلقاته: لم تبدأه (أو «التالي»)، تشاهده (بعد آخر حلقة شاهدتها حلقة معروضة، أو علّمته «أشاهده» وعُرض منه شيء)، لحقت عليه (يُعرض وما بعد آخر ما شاهدت لم يُعرض بعد)، أكملته (انتهى عرضه)
const isTv = f => f?.kind === 'tv';
const epsOf = id => P.eps?.[id] || {};
const nEps = n => count(n, ['حلقة واحدة', 'حلقتان', 'حلقات', 'حلقة', 'حلقة']), nSeasons = n => count(n, ['موسم واحد', 'موسمان', 'مواسم', 'موسماً', 'موسم']);
const nShows = n => count(n, ['مسلسل واحد', 'مسلسلان', 'مسلسلات', 'مسلسلاً', 'مسلسل']), inSeasons = n => count(n, ['موسم واحد', 'موسمين', 'مواسم', 'موسماً', 'موسم']);
const ended = f => f.status === 'Ended' || f.status === 'Canceled';
const airedTv = f => !!(f.date && f.date <= today) || ended(f);   // عُرض أوله (لمسلسل لم تُبنَ حلقاته بعد)
// ما عُرض من حلقاته بترتيبها، والحلقة القادمة إن حلّ موعدها بعد آخر بناء
function airedKeys(f) { const out = []; for (const [s, , a, b = 1] of f.sa || []) for (let i = 0; i < a; i++) out.push(`${s}-${b + i}`);
  const n = f.next; if (n && n.date <= today && !out.includes(`${n.s}-${n.e}`)) out.push(`${n.s}-${n.e}`); return out; }
const totalEps = f => (f.sa || []).reduce((t, x) => t + x[1], 0) || f.episodes || 0;
function tvProg(f) { const keys = airedKeys(f), e = epsOf(f.id), seen = keys.filter(k => e[k]).length, last = keys.findLastIndex(k => e[k]);
  const next = keys.slice(last + 1).find(k => !e[k]) || null, missed = last > 0 ? keys.slice(0, last).filter(k => !e[k]).length : 0;
  const v = P.films[f.id], now = v === 'now' && (keys.length > 0 || airedTv(f));   // «أشاهده» بلا حلقة: لما لم يُعرض «سأشاهده»
  const state = !seen ? (v === 'next' || v === 'now' && !now ? 'next' : now ? 'watching' : !keys.length && v === 'watched' ? 'done' : '') : next ? 'watching' : ended(f) ? 'done' : 'caught';
  const nx = next ? next.split('-').map(Number) : null, lastK = last >= 0 ? keys[last].split('-').map(Number) : null;
  return { seen, aired: keys.length, total: totalEps(f), next: nx, last: lastK, missed, state, season: nx?.[0] ?? (lastK ? (f.next && f.next.s > lastK[0] ? f.next.s : lastK[0]) : f.sa?.[0]?.[0] ?? 1) }; }
// حال المسلسل للتصفية والعدّ: «شاهدته» في قاعة الأفلام يعني أكملته
const tvState = f => tvProg(f).state;
const doneOf = f => isTv(f) ? tvState(f) === 'done' : st(f.id) === 'watched';
// سجل قديم: «شاهدته» على المسلسل كله قبل أن تُعرف حلقاته يصير حلقاته المعروضة كلها (بصمت: Trakt عرفه حينها بالمسلسل كله)
function migrateTv() { let n = 0; for (const f of D.pool.values()) if (isTv(f) && P.films[f.id] === 'watched' && f.sa?.length) {
    const m = (P.eps ||= {})[f.id] ||= {}; if (!Object.keys(m).length) for (const k of airedKeys(f)) m[k] = 1; delete P.films[f.id]; n++; }
  if (n) save(); }

// ---------- قائمة الأنواع ودليلها (E97): بجانب «مزاج السهرة»، تُسجَّل قبل رسم الصفحة. أنواع الأفلام في TMDB باسمها الإنجليزي ووصف قصير
const GENRE_EN = { 28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction', 10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western' };
const GENRE_ABOUT = { 28: 'معارك ومطاردات وانفجارات', 12: 'رحلة إلى المجهول وغايات بعيدة', 16: 'أفلام مرسومة أو مصنوعة بالحاسوب', 35: 'الضحك أولاً', 80: 'مجرمون ولصوص ومحققون', 99: 'أحداث وأناس حقيقيون', 18: 'صراعات ومشاعر إنسانية',
  10751: 'يناسب العائلة كلها', 14: 'سحر وعوالم خيالية', 36: 'أحداث وحقب من التاريخ', 27: 'خوف وتوتر ومشاهد مفزعة', 10402: 'الموسيقى والغناء في قلب القصة', 9648: 'لغز يُكشف شيئاً فشيئاً', 10749: 'قصة حب في قلب الأحداث',
  878: 'علم وتقنية ومستقبل', 10770: 'صُنع للعرض على التلفزيون', 53: 'خطر وتوتر يتصاعدان حتى النهاية', 10752: 'حروب وجنود وساحات معارك', 37: 'الغرب الأمريكي ورعاة البقر' };
genreCtx('mood', { look: 'films', noun: 'نوع', nouns: 'الأنواع', any: 'أي نوع', title: 'دليل الأنواع', note: 'الأعداد مما لم تشاهده من أفلام قائمتك',
  hint: 'المس نوعاً أو أكثر، فيأتي الاقتراح مما يجمعها.', go: 'اعرض الاقتراح', count: n => nFilms(n), total: () => D.films.filter(tonightOk).length,
  // كل نوع في أفلام قائمتك، وما لا يصلح منه الليلة يقال لماذا
  items: () => { const ok = D.films.filter(tonightOk), mv = D.films.filter(f => f.kind === 'movie'), n = {}, seen = new Set();
    for (const f of ok) for (const g of f.genres) if (GENRE_EN[g]) n[g] = (n[g] || 0) + 1;
    for (const f of mv) for (const g of f.genres) if (GENRE_EN[g]) seen.add(g);
    return [...seen].map(g => { const c = n[g] || 0, left = mv.filter(f => f.genres.includes(g) && st(f.id) !== 'watched');
      return { k: String(g), name: GENRES[g], en: GENRE_EN[g], n: c, on: moods.includes(String(g)), about: GENRE_ABOUT[g] || '',
        why: c ? '' : !left.length ? 'شاهدت كل ما في قائمتك منه' : left.every(unreleased) ? 'ما بقي منه لم يُعرض بعد' : 'ما بقي منه تنقصه صورته، فلا يدخل الاقتراح',
        thumbs: c ? ok.filter(f => !f.adult && f.poster && f.genres.includes(g)).sort((a, b) => (aud(b)?.v || 0) - (aud(a)?.v || 0)).slice(0, 3).map(f => IMG + 'w92' + f.poster) : [] }; }); },
  toggle: k => setMood(k),
  match: () => D.films.filter(f => tonightOk(f) && moods.every(m => f.genres.includes(+m))).length,
  say: (m, k) => !m ? 'لا فيلم في قائمتك يجمعها كلها، فيأتي الاقتراح بأقربها.' : k > 1 ? (m === 1 ? 'يجمعها كلها فيلم واحد، وهو الاقتراح.' : `يجمعها كلها ${nFilms(m)}، ومنها الاقتراح.`) : m === 1 ? 'فيلم واحد، وهو الاقتراح.' : `الاقتراح من بين ${nFilms(m)}.`,
  show: () => { const t = $('#tonight'); if (t && !t.hidden) t.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } });

document.body.insertAdjacentHTML('beforeend', `${SPRITE}
<header class="top"><a class="home" href="../" aria-label="العودة إلى البوابات">${miniDoor}<span>البوابات</span></a>${DRAMA ? '<h1 class="dr-h1"><span class="dr-name">دراماتي</span></h1>' : '<h1>قائمة <span class="flip" aria-hidden="true"><b>أفلامي</b><b>مسلسلاتي</b></span><span class="sr" id="h1w">أفلامي</span></h1>'}
  ${eyeBtn()}${DRAMA ? '<button class="btn sec mdl-b" data-act="mdl" aria-label="استيراد قائمتي من MyDramaList"><bdi dir="ltr">MyDramaList</bdi></button><button class="btn sec lbx-b" data-act="acct" aria-label="حسابي في Trakt"><i class="tk-dot" data-s="off" aria-hidden="true"></i><bdi dir="ltr">Trakt</bdi></button>' : '<button class="btn sec lbx-b" data-act="acct" aria-label="حسابي في Letterboxd"><bdi dir="ltr">Letterboxd</bdi></button>'}<button class="btn pri add" data-act="add">${ic('plus')}<span class="add-t">${DRAMA ? 'أضف دراما' : 'أضف فيلماً'}</span><span class="sr add-t">${DRAMA ? 'أضف دراما' : 'أضف فيلماً'}</span></button><p class="tally" id="tally"></p></header>
<section class="tonight" id="tonight" hidden><div class="bd"></div><p class="lbl">اقتراح الليلة</p><h2 dir="ltr"></h2><p class="meta"></p>
  <div class="acts"><button class="btn pri" data-act="open-tonight">افتح بطاقته</button><button class="btn sec" data-act="reroll">${ic('roll')}اقتراح آخر</button></div>
  <div class="mood" role="group" aria-labelledby="mood-l"><span class="mood-l" id="mood-l">مزاج السهرة</span>${guideBtn('mood')}<div class="gt-rail">${listBtn('mood')}<div class="mood-c" id="mood" data-drag></div></div></div><p class="mood-hint" id="mood-hint" hidden></p></section>
<section class="tonight nexteps" id="nexteps" hidden aria-labelledby="ne-h"><div class="bd"></div><div class="ne-in" id="ne-in"></div></section>
<section id="unf" hidden aria-label="لم تكتمل"></section>
<nav class="bar" aria-label="البحث والتصفية"><div class="row"><a class="gate" href="../" aria-label="العودة إلى البوابات" aria-hidden="true" tabindex="-1"><span class="gate-em">${miniDoor}</span><span class="gate-t">البوابات</span></a><label class="search">${ic('search')}<span class="sr">ابحث في القائمة</span><input id="q" type="search" placeholder="${DRAMA ? 'ابحث: اسم الدراما أو سنتها' : 'ابحث: فيلم، مخرج، سنة'}" autocomplete="off" enterkeyhint="search"></label>
  <div class="tabs" role="group" aria-label="القاعة وطريقة العرض">${DRAMA ? '' : `<button data-act="view" data-v="grid" aria-pressed="true" title="الأفلام">${ic('film')}<span class="tl">الأفلام</span></button>`}<button data-act="view" data-v="tv" aria-pressed="${DRAMA}" title="${DRAMA ? 'الدرامات' : 'المسلسلات'}">${ic('tv')}<span class="tl">${DRAMA ? 'الدرامات' : 'المسلسلات'}</span></button><button data-act="view" data-v="series" aria-pressed="false" title="السلاسل">${ic('chain')}<span class="tl">السلاسل</span></button></div><button class="cp-bar" id="cp" data-act="cp" hidden></button>${eyeBtn(true)}</div>
  <div class="chips" id="chips"></div></nav>
<p class="count" id="count" aria-live="polite"></p>
<main><div class="grid" id="grid"><p class="load">تُحمَّل القائمة…</p></div><div class="series" id="series" hidden></div></main>
<footer class="foot"><p>البوسترات وبيانات الأفلام من <a href="https://www.themoviedb.org/" target="_blank" rel="noopener"><bdi dir="ltr">TMDB</bdi></a>، وبيانات أماكن العرض من <a href="https://www.justwatch.com/" target="_blank" rel="noopener"><bdi dir="ltr">JustWatch</bdi></a>. <a class="tmdb-logo" href="https://www.themoviedb.org/" target="_blank" rel="noopener" aria-label="TMDB"><img src="https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg" alt="TMDB" loading="lazy" decoding="async"></a> <bdi dir="ltr">This product uses the TMDB API but is not endorsed or certified by TMDB.</bdi> تقييمات الجمهور من <a href="https://www.imdb.com/" target="_blank" rel="noopener"><bdi dir="ltr">IMDb</bdi></a> (<bdi dir="ltr">Information courtesy of IMDb (https://www.imdb.com). Used with permission.</bdi>)، وآراء النقاد من <bdi dir="ltr">Rotten Tomatoes</bdi> و<bdi dir="ltr">Metacritic</bdi> عبر <a href="https://www.omdbapi.com/" target="_blank" rel="noopener"><bdi dir="ltr">OMDb</bdi></a> و<a href="https://www.wikidata.org/" target="_blank" rel="noopener"><bdi dir="ltr">Wikidata</bdi></a>.</p>
  <p><button class="syncb" data-sync-open><span data-sync-label></span></button></p></footer>
<dialog id="sheet" aria-label="بطاقة الفيلم"><button class="close" data-act="close" aria-label="إغلاق">${ic('x')}</button><button class="close sback" data-act="sback" aria-label="رجوع إلى البطاقة السابقة" hidden>${ic('back')}</button><div class="scroll" id="sheet-body"></div></dialog>
<dialog id="add" aria-labelledby="add-h"><button class="close" data-act="close-add" aria-label="إغلاق">${ic('x')}</button>
  <form id="add-form"><h2 id="add-h">${DRAMA ? 'أضف دراما' : 'أضف فيلماً'}</h2>
  <label for="add-q">${DRAMA ? 'اسم الدراما بالإنجليزي أو بالعربي أو بالكوري (والسنة إن أردت)' : 'اسم الفيلم أو المسلسل، بالعربي أو بالإنجليزي (والسنة إن أردت)'}</label>
  <div class="sugbox"><input id="add-q" dir="auto" placeholder="${DRAMA ? 'Kingdom، Vincenzo 2021، 오징어 게임…' : 'جون ويك، Heat 1995…'}" autocomplete="off" autocapitalize="off" spellcheck="false" required role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="add-sug">
  <ul class="sug" id="add-sug" role="listbox" aria-label="اقتراحات" hidden></ul></div>
  <label id="add-pass-wrap">كلمة السر (تُطلب مرة واحدة على هذا الجهاز)<input id="add-pass" type="password" autocomplete="current-password"></label>
  <button class="btn pri" type="submit">ابحث عنه</button><p class="msg" id="add-msg" aria-live="polite"></p><div class="cands" id="cands"></div>
  <p class="hint">${DRAMA ? 'تظهر هنا فوراً، وتصل إلى بقية أجهزتك خلال دقائق. مواسمها وحلقاتها تُجلب آلياً من <bdi dir="ltr">TMDB</bdi>. والأفلام الكورية مكانها «قائمة أفلامي».' : 'الفيلم يظهر هنا فوراً، ويصل إلى بقية أجهزتك خلال دقائق. سلسلته وعالمه وأعماله المرتبطة تُجلب آلياً من <bdi dir="ltr">TMDB</bdi> و<bdi dir="ltr">Wikidata</bdi>.'}</p></form></dialog>
<dialog id="lbx" aria-labelledby="lbx-h"><button class="close" data-act="close-lbx" aria-label="إغلاق">${ic('x')}</button><div class="lbx-in" id="lbx-body"></div></dialog>
<dialog id="trk" aria-labelledby="trk-h"><button class="close" data-act="close-trk" aria-label="إغلاق">${ic('x')}</button><div class="lbx-in" id="trk-body"></div></dialog>${DRAMA ? `
<dialog id="mdl" aria-labelledby="mdl-h"><button class="close" data-act="close-mdl" aria-label="إغلاق">${ic('x')}</button><div class="lbx-in" id="mdl-body"></div></dialog>` : ''}
<div class="toast" id="toast" role="status"></div>`);
portalBack(PORTAL);

// الإشعار يُنقل إلى النافذة المفتوحة (الطبقة العليا) فيُرى زرّ تراجعه ويُلمس فوقها، كما في «أنمياتي»
const toast = (t, undo, say = 'تراجع') => { const el = $('#toast'), host = $$('dialog[open]').pop() || document.body; if (el.parentNode !== host) host.append(el); el.textContent = t; if (undo) { const b = Object.assign(document.createElement('button'), { textContent: say, onclick: () => { el.classList.remove('on', 'act'); el.textContent = ''; undo(); } }); el.append(b); }
  el.classList.toggle('act', !!undo); el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => { el.classList.remove('on', 'act'); setTimeout(() => { if (!el.classList.contains('on')) el.textContent = ''; }, 300); }, undo ? 5000 : 2600); };
const get = (f) => fetch(`${DATA}${f}?v=${BUILD}`).then(r => { if (!r.ok) throw new Error(f); return r.json(); });

// pool: كل ما عُرف من الأعمال. byId وbyTmdb: ما يظهر منها الآن (أعمال +18 تدخلها حين يُرفع الفلتر وحده، hides)، وfilms: ما يظهر منها في قاعات هذه البوابة (mine).
// relist تعيد بناءها عند التبديل. known: لتنظيف المحفوظ محلياً
const admit = f => { if (hides(f) || D.byId.has(f.id)) return; D.byId.set(f.id, f); if (f.kind === 'movie') D.byTmdb.set(f.tmdb, f); if (mine(f)) D.films.push(f); };
function register(f, heavy) { D.known.add(f.id); if (heavy) (D.more ||= {})[f.id] = heavy; if (D.pool.has(f.id)) return; D.pool.set(f.id, f); admit(f); }
function relist() { D.films.length = 0; D.byId.clear(); D.byTmdb.clear(); for (const f of D.pool.values()) admit(f); stale(); }
// العين (site/adult.js) ترفع الفلتر أو تعيده في مكانها، بلا إعادة تحميل: الشبكة والسلاسل والأعداد تُرسم من جديد
function toggleEye() { setOpen(!isOpen()); relist(); drawEye(); if (sheet.open && openId && !D.byId.has(openId)) sheet.close(); renderGrid(); if (ui.view === 'series') $('#series').innerHTML = seriesHTML();
  moodChips(); if (!D.byId.has(tonightId)) { tonightId = null; reroll(false); }   // الاقتراح بما يظهر الآن (E78)
  toast(isOpen() ? 'رُفع الفلتر: تظهر الأعمال كلها.' : 'عاد الفلتر.'); }
const HEAVY = ['overviewEn', 'overviewAr', 'cast', 'countries', 'arSource', 'titleAr', 'arx', 'directors'];
const split = full => { const light = {}, heavy = {}; for (const [k, v] of Object.entries(full)) (HEAVY.includes(k) ? heavy : light)[k] = v; return [light, heavy]; };

// ---------- البطاقة ----------
function whereHTML(f) { const p = f.prov; if (!p) return '';
  const s = [...new Set([...p.stream, ...p.free])];
  if (s.length) return s.slice(0, 4).map(id => D.prov[id]?.logo ? `<img loading="lazy" alt="${esc(D.prov[id].name)}" title="${esc(D.prov[id].name)}" src="${IMG}w92${D.prov[id].logo}">` : '').join('') + (s.length > 4 ? `<span>+${s.length - 4}</span>` : '');
  return p.rent.length || p.buy.length ? '<span>إيجار أو شراء</span>' : ''; }
// وسم التذكرة: «بداية الأحداث» لجزء صدر لاحقاً وتبدأ به القصة، ثم «اختياري/تجاوزه»، ثم موضعه في ترتيب سلسلته
function partTag(f) { const g = groupOf(f), i = g ? g.order.findIndex(s => isHere(f, s)) : -1;
  if (g?.view && i === 0 && firstReleased(g) !== 0) return '<span class="tag start">بداية الأحداث</span>';
  const r = D.recOf.get(f.id); if (r === 'skip' || r === 'optional') return `<span class="tag">${r === 'skip' ? 'تجاوزه' : 'اختياري'}</span>`;
  return g && i >= 0 && g.order.length > 1 ? `<span class="tag"><bdi dir="ltr">${i + 1}/${g.order.length}</bdi></span>` : ''; }
const tagOf = f => f.fresh ? '<span class="tag new">جديد</span>' : isTv(f) ? tvTag(f, tvProg(f)) : partTag(f); // موعد ما لم يصدر في لافتته أسفل البوستر
// وسم تذكرة الموسم: ما فاتك قبل آخر ما شاهدت (حلقات بلا علامة)، وإلا لا وسم (القاعة كلها مسلسلات)
const tvTag = (f, p) => p.missed ? `<span class="tag">فاتتك ${nEps(p.missed)}</span>` : '';
// خريطة العوالم تصل بعد رسم القائمة وقد تغيّر ترتيب سلسلة (عالم آلي أو ترتيب أحداث مجموعة)، فتُحدَّث الوسوم التي تغيّرت فقط
function retag() { for (const f of D.films) { const el = document.querySelector(`#f-${f.id} .poster`); if (!el) continue; const old = el.querySelector(':scope > .tag'), html = tagOf(f);
  if ((old?.outerHTML || '') === html) continue; old?.remove(); if (html) el.querySelector('.stamp').insertAdjacentHTML('beforebegin', html); } }
// ---------- تذكرة الموسم (E106): بوستر المسلسل وكعبه، وفي الكعب ثقوب حلقات موسمه الجاري: المخرومة شاهدتها، والمحاطة بالبرتقالي حلقتك التالية،
// والباهتة لم تُعرض بعد. والموسم الطويل نافذة من عشر حلقات حول التالية. وزر الخرّامة مكان «شاهدته»: لمسة تخرم حلقتك التالية
const TVCLS = { done: 'watched', next: 'next', watching: 'watching', caught: 'caught' };
function holesHTML(f, p, W = 10) { const row = (f.sa || []).find(x => x[0] === p.season); if (!row) return '';
  const [s, tot, a0, b = 1] = row, e = epsOf(f.id), nx = p.next?.[0] === s ? p.next[1] : null, aired = a0 + (f.next && f.next.s === s && f.next.date <= today && f.next.e >= b + a0 ? 1 : 0);
  let from = b, to = b + tot - 1;
  if (tot > W) { let lastOn = 0; for (let n = b; n < b + tot; n++) if (e[`${s}-${n}`]) lastOn = n; const c = nx ?? (lastOn || b); from = Math.max(b, Math.min(c - 4, b + tot - W)); to = from + W - 1; }
  let h = from > b ? '<i class="mo" aria-hidden="true"></i>' : '';
  for (let n = from; n <= to; n++) h += `<i class="${e[`${s}-${n}`] ? 'on' : n === nx ? 'nx' : n >= b + aired ? 'fut' : ''}" data-k="${s}-${n}"></i>`;
  return h + (to < b + tot - 1 ? '<i class="mo" aria-hidden="true"></i>' : ''); }
function tvLine(f, p) { const row = (f.sa || []).find(x => x[0] === p.season), multi = (f.sa || []).length > 1, sn = multi ? `الموسم ${p.season}: ` : '';
  if (p.state === 'done') return p.seen ? `أكملته: ${nEps(p.seen)}` : 'أكملته';
  if (!f.sa?.length && airedTv(f)) return f.episodes ? `${nEps(f.episodes)}${f.seasons > 1 ? ` في ${inSeasons(f.seasons)}` : ''}` : '';
  if (p.state === 'caught') return f.next && f.next.date > today ? `لحقت عليه، ${f.next.e === 1 ? `والموسم ${f.next.s} قادم` : `والحلقة ${f.next.e} قادمة`}` : 'لحقت عليه، وبانتظار حلقات أخرى';
  if (p.state === 'watching' && !p.seen) return 'تشاهده الآن من أوله';
  if (p.state === 'watching' && row) { const seenS = Object.keys(epsOf(f.id)).filter(k => k.startsWith(p.season + '-')).length; return `${sn}شاهدت ${seenS} من ${row[1]}`; }
  if (!p.aired) return f.next ? `يبدأ بعد ${nDays(Math.max(0, daysTo(f.next.date)))}` : 'لم يُعرض بعد';
  return `${nEps(p.total)}${multi ? ` في ${inSeasons(f.sa.length)}` : ''}`; }
const epName = (s, e) => `الحلقة ${e} من الموسم ${s}`;
function punchBtn(f, p) { const t = esc(f.title);
  if (p.next) return `<button class="seen punch" data-act="punch" aria-label="شاهدت ${epName(...p.next)}: ${t}">${ic('plus')}</button>`;
  if (p.state !== 'done' && !f.sa?.length && airedTv(f)) return `<button class="seen wait" data-act="open" aria-label="افتح بطاقة ${t}">${ic('tv')}</button>`;
  return p.state === 'done' ? `<button class="seen" data-act="open" aria-label="أكملته: افتح بطاقة ${t}">${ic('check')}</button>`
    : `<button class="seen wait" data-act="open" aria-label="${p.aired ? 'لحقت عليه' : 'لم يُعرض بعد'}: افتح بطاقة ${t}">${ic('clock')}</button>`; }
function tvCard(f) { const p = tvProg(f), c = TVCLS[p.state];
  return `<article class="tk tv${c ? ' ' + c : ''}" id="f-${f.id}" data-id="${f.id}"${marks(f.id, f.adult)}>
<button class="poster${hid(f) ? ' x18' : ''}" data-act="open" ${f.poster && !hid(f) ? `data-zoom-pinch data-zoom-title="${esc(f.title)}" ` : ''}aria-label="افتح بطاقة ${esc(f.title)}">${poster(f.poster, '(max-width:520px) 45vw, 180px', hid(f)) || slate(f)}${f.fresh ? '<span class="tag new">جديد</span>' : tvTag(f, p)}${marquee(f)}<span class="stamp" aria-hidden="true">أكملته</span></button>
<div class="stub"><h3>${esc(f.title)}</h3><p class="meta">${f.year ? `<bdi>${f.year}</bdi>` : '<span>بلا موعد</span>'}${aud(f) ? `<span class="rate"><bdi dir="ltr">${aud(f).v.toFixed(1)}</bdi></span>` : ''}${f.seasons ? `<span>${nSeasons(f.seasons)}</span>` : ''}</p>
${punchBtn(f, p)}<div class="holes" aria-hidden="true">${holesHTML(f, p)}</div><p class="hl">${tvLine(f, p)}</p><div class="where">${whereHTML(f)}</div></div></article>`; }
function card(f) { if (isTv(f)) return tvCard(f); const s = st(f.id);
  return `<article class="tk${s ? ' ' + s : ''}" id="f-${f.id}" data-id="${f.id}"${marks(f.id, f.adult)}>
<button class="poster${hid(f) ? ' x18' : ''}" data-act="open" ${f.poster && !hid(f) ? `data-zoom-pinch data-zoom-title="${esc(f.title)}" ` : ''}aria-label="افتح بطاقة ${esc(f.title)}">${poster(f.poster, '(max-width:520px) 45vw, 180px', hid(f)) || slate(f)}${tagOf(f)}${marquee(f)}<span class="stamp" aria-hidden="true">شوهد</span></button>
<div class="stub"><h3>${esc(f.title)}</h3><p class="meta">${f.year ? `<bdi>${f.year}</bdi>` : '<span>بلا موعد</span>'}${aud(f) ? `<span class="rate"><bdi dir="ltr">${aud(f).v.toFixed(1)}</bdi></span>` : ''}${f.runtime ? `<span>${rt(f.runtime)}</span>` : f.seasons ? `<span>${count(f.seasons, ['موسم واحد', 'موسمان', 'مواسم', 'موسماً', 'موسم'])}</span>` : ''}</p>
<button class="seen" data-act="seen" aria-pressed="${s === 'watched'}" aria-label="شاهدته: ${esc(f.title)}">${ic('check')}</button><div class="where">${whereHTML(f)}</div></div></article>`; }

// ---------- التصفية والترتيب ----------
// ترتيب قائمتي: أجزاء السلسلة الواحدة متجاورة بترتيب أحداثها، في موضع أقدم جزء منها في القائمة، مهما كان ترتيب إضافتها
const listKey = f => f._lk ??= (() => { const g = groupOf(f), i = g ? g.order.findIndex(s => isHere(f, s)) : -1; if (i < 0 || g.order.length < 2) return [f.ord, 0];
  return [Math.min(...g.order.map(listedOf).filter(Boolean).map(m => m.ord)), i]; })();
const SORTS = { list: ['ترتيب قائمتي', (a, b) => { const x = listKey(a), y = listKey(b); return x[0] - y[0] || x[1] - y[1] || a.ord - b.ord; }], new: ['الأحدث صدوراً', (a, b) => (b.date || '0').localeCompare(a.date || '0')], old: ['الأقدم صدوراً', (a, b) => (a.date || '9').localeCompare(b.date || '9')],
  rate: ['الأعلى تقييماً', (a, b) => audSort(b) - audSort(a)], short: ['الأقصر مدة', (a, b) => (a.runtime || 9999) - (b.runtime || 9999)], az: ['أبجدياً', (a, b) => a.title.localeCompare(b.title, 'en')] };
const hay = f => f._h ??= ' ' + fold([f.title, f.orig, f.year, ...(D.more?.[f.id]?.directors || []), D.more?.[f.id]?.titleAr, D.more?.[f.id]?.arx, f.col && D.cols[f.col]?.name, D.fr[D.frOf.get(f.id)]?.name, ...worldIds(f.id).map(id => D.worlds[id].name)].filter(Boolean).join(' '));
// البحث في القائمة: كل كلمة مكتوبة جزء من بيانات الفيلم (بعد توحيد الهمزات والتاء المربوطة وعلامات الترقيم)، وإن لم يطابق
// المكتوب أي فيلم حرفياً تظهر الأقرب إليه بالصوت أو الإملاء (site/find.js) ومعها «هل تقصد…؟»
let FP = null, fz = null;
const literal = (f, ws) => ws.every(w => hay(f).includes(w));
function fuzzyFor(q) { if (fz?.q === q) return fz; const ws = fold(q).split(' ').filter(Boolean);
  if (!ws.length || D.films.some(f => literal(f, ws))) return fz = { q, ws, ids: null };
  const r = find(FP ??= prepare(D.films, f => [f.title, f.orig, D.more?.[f.id]?.titleAr, D.more?.[f.id]?.arx]), q, { limit: 6, min: 55, spread: 8 });
  return fz = { q, ws, ids: new Set(r.hits.map(h => h.id)), meant: r.hits[0] || null }; }
// القاعة أولاً (E106): الأفلام في قاعتها والمسلسلات في قاعتها، ولكلٍّ أحوالها
const TVST = { todo: s => s !== 'done', watching: s => s === 'watching' || s === 'caught', next: s => s === 'next', done: s => s === 'done', all: () => true };
function match(f) { if (ui.view === 'tv') { if (!isTv(f) || (!(TVST[ui.tst] || TVST.all)(tvState(f)) && !(ui.tst === 'todo' && ui.q))) return false; return common(f); }
  if (isTv(f)) return false; const s = st(f.id);
  if (ui.status === 'soon' ? !unreleased(f) : ui.status === 'todo' ? s === 'watched' && !ui.q : ui.status !== 'all' && s !== ui.status) return false;
  return common(f); }
function common(f) { if (ui.genre && !f.genres.includes(+ui.genre)) return false;
  if (ui.decade && Math.floor((f.year || 0) / 10) * 10 !== +ui.decade) return false;
  if (ui.prov && !(ui.prov === 'any' ? f.prov && (f.prov.stream.length || f.prov.free.length) : f.prov && [...f.prov.stream, ...f.prov.free].includes(+ui.prov))) return false;
  if (ui.series && !groupOf(f)) return false;
  if (ui.q) { const z = fuzzyFor(ui.q); if (z.ids ? !z.ids.has(f.id) : !literal(f, z.ws)) return false; }
  return true; }
function chipsHTML() { const tv = ui.view === 'tv', L = D.films.filter(f => isTv(f) === tv), c = (k, v, t) => `<button class="chip" data-act="${k === 'tst' ? 'tst' : 'status'}" data-v="${v}" aria-pressed="${ui[k] === v}">${t}</button>`;
  const sel = (k, label, opts) => `<select class="pick${ui[k] ? ' on' : ''}" data-k="${k}" aria-label="${label}"><option value="">${label}</option>${opts.map(([v, t]) => `<option value="${v}"${String(ui[k]) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const provs = {}; for (const f of L) for (const id of new Set([...(f.prov?.stream || []), ...(f.prov?.free || [])])) provs[id] = (provs[id] || 0) + 1;
  const genres = {}; for (const f of L) for (const g of f.genres) genres[g] = (genres[g] || 0) + 1;
  const decades = [...new Set(L.map(f => Math.floor((f.year || 0) / 10) * 10).filter(Boolean))].sort((a, b) => b - a);
  const nSeen = L.filter(doneOf).length, n = k => L.filter(f => tvState(f) === k).length, w = tv ? n('watching') + n('caught') : 0;
  const status = tv ? c('tst', 'todo', 'لم أكمله') + (w ? c('tst', 'watching', `أشاهده <bdi>${w}</bdi>`) : '') + (n('next') ? c('tst', 'next', 'سأشاهده') : '') + c('tst', 'done', `أكملته${nSeen ? ` <bdi>${nSeen}</bdi>` : ''}`) + c('tst', 'all', 'الكل')
    : c('status', 'todo', 'لم أشاهده') + c('status', 'next', 'التالي') + c('status', 'watched', `شاهدته${nSeen ? ` <bdi>${nSeen}</bdi>` : ''}`) + c('status', 'all', 'الكل مع ما شاهدته') + (L.some(unreleased) ? c('status', 'soon', 'لم يصدر بعد') : '');
  const [sk, SS] = tv ? ['tsort', TSORTS] : ['sort', SORTS];
  return status
    + sel('prov', 'أين يُعرض', [['any', 'متاح باشتراك أو مجاناً'], ...Object.entries(provs).sort((a, b) => b[1] - a[1]).map(([id]) => [id, D.prov[id]?.name || id])])
    + sel('genre', 'النوع', Object.entries(genres).sort((a, b) => b[1] - a[1]).map(([g]) => [g, GENRES[g] || g]))
    + sel('decade', 'العقد', decades.map(d => [d, `${d} – ${d + 9}`]))
    + (tv ? '' : `<button class="chip" data-act="only-series" aria-pressed="${ui.series}">ضمن سلسلة</button>`)
    + `<select class="pick on" data-k="${sk}" aria-label="الترتيب">${Object.entries(SS).map(([k, [t]]) => `<option value="${k}"${ui[sk] === k ? ' selected' : ''}>${t}</option>`).join('')}</select>`; }
const filtered = () => (ui.view === 'tv' ? ui.tst !== 'todo' : ui.status !== 'todo' || ui.series) || ui.genre || ui.decade || ui.prov || ui.q;
// ترتيب قاعة المسلسلات: «آخر ما شاهدته» يبدأ بما تشاهده (أحدثه أولاً)، ثم ما لحقت عليه، ثم «التالي»، ثم ما لم تبدأه، وآخرها ما أكملته
const TRANK = { watching: 0, caught: 1, next: 2, '': 3, done: 4 }, lw = f => P.lw?.[f.id] || 0;
const airKey = f => { const p = tvProg(f); return p.next ? '0' : f.next?.date ? '1' + f.next.date : '9'; };
const TSORTS = { recent: ['آخر ما شاهدته', (a, b) => TRANK[tvState(a)] - TRANK[tvState(b)] || lw(b) - lw(a) || SORTS.list[1](a, b)], air: ['الحلقة القادمة أقرب', (a, b) => airKey(a).localeCompare(airKey(b)) || lw(b) - lw(a)],
  list: SORTS.list, new: SORTS.new, rate: SORTS.rate, az: SORTS.az };
const cmp = () => ui.view === 'tv' ? (TSORTS[ui.tsort] || TSORTS.recent)[1] : SORTS[ui.sort][1];
function apply(resort) { const grid = $('#grid'); cpSoon();   // البوصلة (E115)
  if (resort) { const sorted = [...D.films].sort(cmp()), frag = document.createDocumentFragment(); for (const f of sorted) { const el = document.getElementById('f-' + f.id); if (el) frag.append(el); } grid.append(frag); }
  let shown = 0; for (const f of D.films) { const el = document.getElementById('f-' + f.id); if (!el) continue; const ok = match(f); el.hidden = !ok; if (ok) shown++; }
  const inTv = ui.view === 'tv', L = D.films.filter(f => isTv(f) === inTv), hid = L.filter(doneOf).length;
  const none = inTv && !L.length ? (DRAMA ? 'لا دراما في قائمتك بعد. أضفها بزر «أضف دراما»، أو استورد قائمتك كلها من <button data-act="mdl"><bdi dir="ltr">MyDramaList</bdi></button>، فتصير كل دراما هنا تذكرة موسم تُخرم حلقةً حلقة.'
    : 'لا مسلسل في قائمتك بعد. أضفه بزر «أضف مسلسلاً»، فيصير هنا تذكرة موسم تُخرم حلقةً حلقة.') : 'لا شيء يطابق هذه التصفية. جرّب إزالة أحد الشروط.';
  const empty = $('.empty', grid); if (shown) empty?.remove(); else if (empty) empty.innerHTML = none; else grid.insertAdjacentHTML('beforeend', `<p class="empty">${none}</p>`);
  const z = ui.q && fuzzyFor(ui.q), meant = z?.ids && z.meant ? `هل تقصد <button data-act="meant" data-q="${esc(z.meant.title)}"><bdi>${esc(z.meant.title)}</bdi></button>؟ ` : '';
  // ما يطابق البحث في القاعة الأخرى يقال، وزرّه ينقل إليها
  const other = ui.q && !z?.ids ? D.films.filter(f => isTv(f) !== inTv && literal(f, z.ws)).length : 0, there = other ? ` <button data-act="view" data-v="${inTv ? 'grid' : 'tv'}">${inTv ? (other === 1 ? 'وفيلم يطابقه في قاعة الأفلام' : `و${nFilms(other)} تطابقه في قاعة الأفلام`) : (other === 1 ? 'ومسلسل يطابقه في قاعة المسلسلات' : `و${nShows(other)} تطابقه في قاعة المسلسلات`)}</button>` : '';
  // وما يطابقه في البوابة الأخرى (E116): الدراما الكورية في «دراماتي»، والأفلام والمسلسلات الأخرى في «قائمة أفلامي»
  const away = ui.q && !z?.ids ? [...D.byId.values()].filter(f => !mine(f) && literal(f, z.ws)).length : 0, far2 = away ? ` <a href="${OTHER.href}">${away === 1 ? `وعمل يطابقه في «${OTHER.name}»` : `و${nWorks(away)} تطابقه في «${OTHER.name}»`}</a>` : '';
  const doneW = inTv ? 'أكملته' : 'شاهدته', allOnly = (inTv ? ui.tst : ui.status) === 'all' && !(ui.genre || ui.decade || ui.prov || ui.series || ui.q);
  $('#count').innerHTML = ui.view === 'series' ? '' : filtered() ? `${meant}يظهر ${shown} من ${L.length}${there}${far2} <button data-act="reset">${allOnly ? `أخفِ ما ${doneW}` : 'أزل التصفية'}</button>` : hid ? `ما ${doneW} مخفي (${hid}) <button data-act="show-all">أظهر الكل</button>` : '';
  // سطر الأعداد لكل قاعة: أفلامها وما شاهدته منها، أو مسلسلاتها وما تشاهده وما أكملته (كشرائحها)
  const tvL = D.films.filter(isTv), mv = D.films.length - tvL.length;
  if (inTv) { const st = tvL.map(tvState), w = st.filter(s => s === 'watching' || s === 'caught').length, d = st.filter(s => s === 'done').length;
    $('#tally').textContent = tvL.length ? `${nShows(tvL.length)}${w ? ` · أشاهد ${w}` : ''}${d ? ` · أكملت ${d}` : ''}` : 'لا مسلسلات في قائمتك بعد'; }
  else { const seen = D.films.filter(f => !isTv(f) && doneOf(f)).length; $('#tally').textContent = `${nFilms(mv)}${seen ? ` · شاهدت ${seen} · بقي ${mv - seen}` : ''}`; }
  const wc = $(inTv ? '[data-act=tst][data-v=done]' : '[data-act=status][data-v=watched]'); if (wc) wc.innerHTML = `${doneW}${hid ? ` <bdi>${hid}</bdi>` : ''}`; }
function renderGrid() { $('#grid').innerHTML = [...D.films].sort(cmp()).map(card).join(''); $('#chips').innerHTML = chipsHTML(); apply(false); }

// ---------- اقتراح الليلة ----------
// «مزاج السهرة»: تختار نوعاً أو أكثر (أكشن، كوميديا…) فيأتي الاقتراح وكل «اقتراح آخر» منها، ويُحفظ اختيارك. لمسة تضيف النوع ولمسة ثانية ترفعه،
// و«أي نوع» يرفعها كلها. يُقدَّم ما يجمع الأنواع المختارة كلها، فإن لم يوجد فما يجمع أكثرها، فلا يبقى الاقتراح فارغاً.
// الأنواع المعروضة هي ما في قائمتك فعلاً من أفلام لم تشاهدها، مرتبة بعددها، وبجانب كل نوع كم فيلماً ينتظرك فيه.
let tonightId = null, moods = [];
try { moods = (localStorage.getItem('films.mood') || '').split(',').filter(Boolean); } catch {}
// أفلام +18 تدخل الاقتراح والعين مفتوحة، وتخرج منه حين تُغلق (E78)، وخلفيتها لا تظهر حتى تُكشف (tonightBd)
const tonightOk = f => (!f.adult || isOpen()) && f.backdrop && f.kind === 'movie' && !unreleased(f) && st(f.id) !== 'watched';
const fits = (gs, ms) => ms.filter(m => gs.includes(m)).length;
// لمسة تضيف النوع ولمسة ترفعه، و«أي نوع» ('') يرفعها كلها؛ من الشريط ومن قائمة الأنواع ودليلها (E97)
function setMood(g) { moods = !g ? [] : moods.includes(g) ? moods.filter(x => x !== g) : [...moods, g]; try { localStorage.setItem('films.mood', moods.join()); } catch {} moodChips(); tonightId = null; reroll(false); }
function moodChips() { const n = {}; for (const f of D.films) if (tonightOk(f)) for (const g of f.genres) if (GENRES[g]) n[g] = (n[g] || 0) + 1;
  moods = moods.filter(g => n[g]);
  const all = D.films.filter(tonightOk).length, chip = (g, t, c) => `<button type="button" class="chip" data-act="mood" data-g="${g}" aria-pressed="${String(g ? moods.includes(g) : !moods.length)}">${t}<small>${c}</small></button>`;
  // المختار أولاً، فلا يبقى منه شيء خارج الشريط لا يُرى (E76)، ثم البقية بأعدادها
  $('#mood').innerHTML = chip('', 'أي نوع', all) + [...moods.map(g => [g, n[g]]), ...Object.entries(n).filter(([g]) => !moods.includes(g)).sort((a, b) => b[1] - a[1])].map(([g, c]) => chip(g, GENRES[g], c)).join(''); listBadge('mood', moods.length); }
function tonightBd() { const f = D.byId.get(tonightId), bd = $('#tonight .bd'); if (!f || !bd) return; if (f.adult && covered(f.id)) { bd.replaceChildren(); return; }
  const src = IMG + (innerWidth * devicePixelRatio > 1000 ? 'w1280' : 'w780') + f.backdrop; if (bd.querySelector('img')?.src === src) return;
  const img = new Image(); img.alt = ''; img.decoding = 'async'; img.src = src; img.onload = () => { if (D.byId.get(tonightId) !== f) return; bd.replaceChildren(img); requestAnimationFrame(() => img.classList.add('in')); }; }
function reroll(first) { const ok = f => tonightOk(f) && f.id !== tonightId, ms = moods.map(Number);
  let pool = D.films.filter(f => ok(f) && match(f)); if (!pool.length) pool = D.films.filter(ok);
  let best = 0; if (ms.length) { for (const f of pool) best = Math.max(best, fits(f.genres, ms)); if (best) pool = pool.filter(f => fits(f.genres, ms) === best); }
  const hint = $('#mood-hint'); hint.hidden = ms.length < 2;
  const box = $('#tonight'); if (!pool.length) { if (ms.length >= 2) hint.textContent = 'لا فيلم في قائمتك من هذه الأنواع.'; if (first || !tonightId) box.hidden = true; return; }
  const next = pool.filter(f => st(f.id) === 'next'), strong = pool.filter(f => (aud(f)?.v || 0) >= 7 && (aud(f)?.n || 0) >= 500);
  const from = first && next.length ? next : strong.length >= 5 ? strong : pool, f = from[Math.floor(Math.random() * from.length)];
  // وأقرب ما وُجد حين لا فيلم يجمعها كلها: يقال ما فيه منها وما ليس فيه بأسمائها (E76)
  if (ms.length >= 2) { const has = ms.filter(g => f.genres.includes(g)), miss = ms.filter(g => !has.includes(g));
    hint.textContent = best === ms.length ? `فيلم يجمع ${ms.map(g => GENRES[g]).join(' و')}.` : best ? `لا فيلم في قائمتك يجمعها كلها، فهذا أقربها: يجمع ${best} من ${ms.length}، فيه ${has.map(g => GENRES[g]).join(' و')} وليس فيه ${miss.map(g => GENRES[g]).join(' ولا ')}.` : 'لا فيلم في قائمتك من هذه الأنواع.'; }
  tonightId = f.id; box.hidden = hall === 'tv'; $('h2', box).textContent = f.title;
  // أنواع المزاج المختارة أولاً (فيظهر ما جمعه الفيلم منها)، ثم غيرها حتى نوعين، وثلاثة إن جمع ثلاثة مما اخترت
  const hit = f.genres.filter(g => moods.includes(String(g))), gs = [...hit, ...f.genres.filter(g => !moods.includes(String(g)))].filter(g => GENRES[g]).slice(0, Math.min(3, Math.max(2, hit.length)));
  $('.meta', box).textContent = [f.year, rt(f.runtime), gs.map(g => GENRES[g]).join('، '), aud(f) ? `تقييم ${aud(f).name} ${aud(f).v.toFixed(1)}` : ''].filter(Boolean).join(' · ');
  tonightBd();
  if (!first) { box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap'); } }

// ---------- ملفات الحلقات (E106): site/films/data/episodes/<المسلسل>.json، تُطلب حين تلزم (البطاقة و«حلقتك التالية») وتُحفظ للجلسة
const EPS = new Map();
const getEps = id => { if (!EPS.has(id)) EPS.set(id, get(`episodes/${id}.json`).catch(() => { EPS.delete(id); return null; })); return EPS.get(id); };
const epOf = (file, s, e) => file?.seasons?.find(x => x.n === s)?.episodes.find(x => x.n === e) || null;
const epTitle = ep => ep?.nameAr ? esc(ep.nameAr) : ep?.name ? `<bdi dir="ltr">${esc(ep.name)}</bdi>` : '';

// ---------- الخرم: تعليم الحلقات وإزالتها. كل حلقة تصل Trakt وحدها (tvرقم|م-ح)، وأول حلقة تُخرج المسلسل من «التالي» (قائمة المشاهدة هناك).
// quiet: ما وصل من Trakt أو من سجل قديم لا يُعاد إرساله
function markEps(f, keys, on, quiet) { const all = P.eps ||= {}, m = all[f.id] ||= {}, done = [];
  for (const k of keys) { if (!!m[k] === on) continue; if (on) m[k] = 1; else delete m[k]; done.push(k); if (!quiet) accMark(`tv${f.tmdb}|${k}`, { on }); }
  if (!Object.keys(m).length) delete all[f.id]; if (!done.length) return done;
  if (on && (P.films[f.id] === 'next' || P.films[f.id] === 'now')) { delete P.films[f.id]; if (!quiet) accMark(f.id, { s: null }); }
  if (on && !quiet) { (P.lw ||= {})[f.id] = Date.now(); touched(f.id); }
  save(); tvRedraw(f, on ? done : []); return done; }
// زر الخرّامة: حلقتك التالية (بعد آخر ما شاهدت)
function punch(id) { const f = D.byId.get(id); if (!f) return; const p = tvProg(f); if (!p.next) return openFilm(id);
  const [s, e] = p.next, k = `${s}-${e}`, was = P.films[id]; markEps(f, [k], true);
  const left = tvProg(f); toast(left.state === 'done' ? `أكملته: آخر حلقة خُرمت` : left.state === 'caught' ? `شاهدت ${epName(s, e)}، ولحقت عليه` : `شاهدت ${epName(s, e)}`, () => unpunch(f, [k], was)); }
// التراجع يعيد ما كان كله: الحلقات، و«سأشاهده» أو «أشاهده» إن أخرجه منه الخرم (was: حاله قبل الخرم)
function unpunch(f, keys, was) { markEps(f, keys, false); if ((was === 'next' || was === 'now') && !Object.keys(epsOf(f.id)).length && P.films[f.id] !== was) { P.films[f.id] = was; save(); accMark(f.id, { s: was }); tvRedraw(f); } }
// بعد كل تعديل: التذكرة في مكانها (والمخروم الآن يسقط قرصه)، وأعداد الشرائح، و«حلقتك التالية»، وبطاقته إن كانت مفتوحة
function tvRedraw(f, punched = []) { const el = document.getElementById('f-' + f.id);
  if (el) { const was = el.hidden; el.outerHTML = tvCard(f); const nw = document.getElementById('f-' + f.id); nw.hidden = was;
    for (const k of punched) nw.querySelector(`.holes i[data-k="${k}"]`)?.classList.add('pop');
    if (!nw.hidden && !match(f) && !calm) { nw.classList.add('leaving'); setTimeout(() => { nw.classList.remove('leaving'); apply(false); }, 850); } else apply(false); }
  if (hall === 'tv') { const c = $('#chips'), x = c.scrollLeft; c.innerHTML = chipsHTML(); c.scrollLeft = x; }
  drawHero(punched.length > 0); if (openId === f.id) drawTv(f); }

// ---------- «حلقتك التالية» (E106): رأس قاعة المسلسلات مكان «اقتراح الليلة». صورة حلقتك التالية في مسلسل تشاهده (آخر ما شاهدت أولاً) واسمها،
// و«شاهدتها» يخرمها فتأتي التي بعدها، وشريط بمسلسلاتك الجارية للتنقل بينها. وإن لم تكن تشاهد شيئاً: أقرب حلقة قادمة لمسلسل لحقت عليه،
// وإلا مسلسل تبدأه («التالي» أولاً)
let heroId = null, heroSeq = 0;
function heroPick() { const L = D.films.filter(isTv), w = L.filter(f => tvState(f) === 'watching').sort((a, b) => lw(b) - lw(a) || SORTS.list[1](a, b));
  if (w.length) return { mode: 'next', f: w.find(x => x.id === heroId) || w[0], w };
  const up = L.filter(f => tvState(f) === 'caught' && f.next?.date).sort((a, b) => a.next.date.localeCompare(b.next.date));
  if (up.length) return { mode: 'soon', f: up.find(x => x.id === heroId) || up[0], w: up };
  const fresh = L.filter(f => !tvState(f) || tvState(f) === 'next'), nx = fresh.filter(f => tvState(f) === 'next'), from = nx.length ? nx : fresh;
  return from.length ? { mode: 'start', f: from.find(x => x.id === heroId) || from[Math.floor(Math.random() * from.length)], w: [] } : null; }
const progShort = f => { const p = tvProg(f); return p.next ? `م${p.next[0]} · ح${p.next[1]}` : p.state === 'caught' && f.next ? `بعد ${nDays(Math.max(0, daysTo(f.next.date)))}` : ''; };
async function drawHero(swap) { const box = $('#nexteps'), seq = ++heroSeq; drawUnf(); if (hall !== 'tv') { box.hidden = true; return; }
  const h = heroPick(); if (!h) { box.hidden = true; return; } const { mode, f, w } = h, p = tvProg(f); heroId = f.id; box.hidden = false; box.dataset.mode = mode;
  const [s, e] = mode === 'soon' ? [f.next.s, f.next.e] : p.next || [p.season, (f.sa || []).find(x => x[0] === p.season)?.[3] || 1];
  const paint = (file, first) => { if (seq !== heroSeq) return; const ep = epOf(file, s, e), t = epTitle(ep);
    const meta = mode === 'soon' ? [f.next.date <= today ? 'تُعرض اليوم' : `بعد ${nDays(daysTo(f.next.date))}`, dateAr(f.next.date)] : mode === 'start' ? [p.total ? nEps(p.total) : '', f.sa?.length > 1 ? `في ${inSeasons(f.sa.length)}` : '', f.year] : [ep?.date ? dateAr(ep.date) : '', ep?.runtime ? rt(ep.runtime) : '', ep?.rating ? `<span class="rate">★ <bdi dir="ltr">${ep.rating.toFixed(1)}</bdi></span>` : ''];
    const acts = mode === 'soon' ? `<button class="btn pri" data-act="open" data-id="${f.id}">افتح بطاقته</button>`
      : `<button class="btn pri" data-act="punch" data-id="${f.id}">${ic('plus')}${mode === 'start' ? 'شاهدت الحلقة الأولى' : 'شاهدتها'}</button><button class="btn sec" data-act="open" data-id="${f.id}">افتح بطاقته</button>${mode === 'start' ? `<button class="btn sec" data-act="hero-other">${ic('roll')}${DRAMA ? 'دراما أخرى' : 'مسلسل آخر'}</button>` : ''}`;
    const rail = w.length > 1 ? `<div class="ne-rail" role="group" aria-label="${mode === 'soon' ? 'مسلسلات لحقت عليها' : 'مسلسلاتك الجارية'}" data-drag>${w.map(x => `<button type="button" class="ne-s" data-act="hero" data-id="${x.id}" aria-pressed="${x.id === f.id}"${marks(x.id, x.adult)}><span class="ne-p">${x.poster && !hid(x) ? `<img alt="" loading="lazy" decoding="async" src="${IMG}w154${x.poster}">` : ''}</span><b dir="ltr">${esc(x.title)}</b><small>${progShort(x)}</small></button>`).join('')}</div>` : '';
    $('#ne-in').innerHTML = `<p class="lbl">${mode === 'next' ? 'حلقتك التالية' : mode === 'soon' ? 'لحقت على مسلسلاتك، والقادم منها' : 'ابدأ الليلة'}</p><h2 id="ne-h" dir="ltr">${esc(f.title)}</h2>
<p class="ne-ep"><b>${mode === 'start' && !p.seen ? 'من أوله: ' : ''}الموسم ${s} · الحلقة ${e}</b>${t ? `<span class="ne-t">${t}</span>` : ''}</p><p class="meta">${meta.filter(Boolean).join(' · ')}</p>
<div class="holes big" aria-hidden="true">${holesHTML(f, mode === 'soon' ? { ...p, season: s } : p, 16)}</div><div class="acts">${acts}</div>${rail}`;
    if (first && swap && !calm) { box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap'); }
    const still = ep?.still, bdp = f.adult && covered(f.id) ? null : still ? IMG + (innerWidth * devicePixelRatio > 1000 ? 'original' : 'w780') + still : f.backdrop ? IMG + (innerWidth * devicePixelRatio > 1000 ? 'w1280' : 'w780') + f.backdrop : null, bd = $('.bd', box);
    if (!bdp) { bd.replaceChildren(); return; } if (bd.querySelector('img')?.src === bdp) return;
    const img = new Image(); img.alt = ''; img.decoding = 'async'; img.src = bdp; img.onload = () => { if (seq !== heroSeq) return; bd.replaceChildren(img); requestAnimationFrame(() => img.classList.add('in')); }; };
  paint(null, true); paint(await getEps(f.id), false); }

// ---------- «لم تكتمل» (E120): مسلسل شاهدت منه ولم تلحق عليه وتوقفت عنه أسبوعين فأكثر، وسلسلة أفلام أكملت منها ما قبل الذي ينتظرك.
// ولكلٍّ «ما فات» (site/recap.js): ملخص كل موسم شاهدته، وما تحتاج أن تتذكره قبل الذي ينتظرك. «لن أكمله» يُخرجه منها (P.skip، يُزامَن كالتجاوز)
const UNF_IDLE = 14;
function tvItem(f, any) { if (!f || !isTv(f) || hides(f)) return null; const p = tvProg(f); if (!p.seen || !p.next || (!any && P.skip?.[f.id])) return null;
  const idle = lw(f) ? (Date.now() - lw(f)) / 864e5 : null; if (!any && idle != null && idle < UNF_IDLE) return null;
  const [N, E] = p.next, rows = (f.sa || []).filter(x => x[0] >= 1), first = rows.find(x => x[0] === N)?.[3] || 1, mid = E > first, y = f.year;
  const parts = rows.filter(x => x[0] < N).map(x => ({ n: `الموسم ${ord(x[0])}`, short: `الموسم ${x[0]}`, meta: nEps(x[1]), src: f.id, sk: 's' + x[0] }));
  if (mid) parts.push({ n: `الموسم ${ord(N)} حتى الحلقة ${E - 1}`, short: `الموسم ${N}`, meta: `${nEps(E - first)} من ${rows.find(x => x[0] === N)?.[1] || '؟'}`, src: f.id, sk: 's' + N, part: { upto: E - 1, from: first } });
  if (!parts.length) return null;
  const nrow = rows.find(x => x[0] === N), last = rows.filter(x => x[0] < N).pop();
  return { key: f.id, f, title: f.title, img: f.poster && !hid(f) ? IMG + 'w342' + f.poster : null, bd: f.backdrop && !(f.adult && covered(f.id)) ? IMG + (innerWidth * devicePixelRatio > 1000 ? 'w1280' : 'w780') + f.backdrop : null,
    attrs: marks(f.id, f.adult), ad: !!f.adult, idle, prog: p.aired ? p.seen / p.aired : 0, parts,
    where: mid ? `توقفت عند الحلقة ${E - 1} من الموسم ${ord(N)}` : last ? `توقفت بعد الموسم ${ord(last[0])}` : `توقفت قبل الموسم ${ord(N)}`,
    next: { n: mid ? `الحلقة ${E} من الموسم ${ord(N)}` : `الموسم ${ord(N)}`, short: mid ? `الحلقة ${E}` : `الموسم ${N}`, meta: nrow ? nEps(nrow[1]) : '', src: f.id, pk: N > 1 ? 'p' + N : '', mid, cta: mid ? `أكمل من الحلقة ${E}` : `أكمل من الموسم ${ord(N)}` } }; }
function sagaItem(g) { const n = frNext(g); if (!n.started || !['next', 'gap'].includes(n.how) || !n.x?.s?.m) return null;
  // كل ما شاهدته منها بترتيبها، قبل ما ينتظرك وبعده: من شاهد أكثر سلسلة وفاته جزء في وسطها («اختياري» أو جزء أحداثه بين جزأين) يتذكرها كلها
  const at = g.order.indexOf(n.x.s), done = g.order.filter(s => s !== n.x.s && s.m && listedOf(s) && doneF(listedOf(s)) && !passed(s)), gap = done.some(s => g.order.indexOf(s) > at);
  if (!done.length) return null; const o = infoOf(n.x.s), when = Math.max(0, ...done.map(s => +stamps('films')[`f|${listedOf(s).id}`]?.[1] || 0));
  const lastF = listedOf(done[done.length - 1]);
  return { key: 'g:' + g.key, g, x: n.x, title: g.name, kicker: 'في الأجزاء السابقة', img: o.poster ? IMG + 'w342' + o.poster : lastF?.poster ? IMG + 'w342' + lastF.poster : null,
    bd: (lastF?.backdrop || o.backdrop) ? IMG + 'w1280' + (lastF?.backdrop || o.backdrop) : null, idle: when ? (Date.now() - when) / 864e5 : null, prog: n.total ? n.done / n.total : 0,
    parts: done.map(s => { const f = listedOf(s); return { n: f.title, short: f.title, t: f.title, meta: [f.year, f.runtime ? rt(f.runtime) : ''].filter(Boolean).join(' · '), src: 'm' + s.m, sk: 's' }; }),
    where: `شاهدت ${count(done.length, ['جزءاً واحداً', 'جزأين', 'أجزاء', 'جزءاً'])} منها`,
    next: { n: o.title || 'الجزء التالي', short: o.title || 'التالي', t: o.title, meta: o.year || '', src: 'm' + n.x.s.m, pk: 'p', after: done.map(s => 'm' + s.m), cut: gap ? 'وهذا ما فاتك' : undefined, cta: `افتح بطاقة ${o.title || 'الجزء التالي'}` } }; }
const unfTv = () => D.films.map(f => tvItem(f)).filter(Boolean);
const unfSagas = () => DRAMA ? [] : grs().map(sagaItem).filter(Boolean);
const drawUnf = () => drawShelf($('#unf'));
recapCtx({ portal: PORTAL, skin: DRAMA ? 'drama' : 'films', pass: () => pass(),
  items: () => hall === 'tv' ? unfTv() : unfSagas(),
  item: key => key.startsWith('g:') ? null : tvItem(D.byId.get(key), true),
  noun: () => hall !== 'tv' ? ['سلسلة واحدة', 'سلسلتان', 'سلاسل', 'سلسلة'] : DRAMA ? ['دراما واحدة', 'درامتان', 'درامات', 'دراما'] : ['مسلسل واحد', 'مسلسلان', 'مسلسلات', 'مسلسلاً'],
  cont: it => { if (it.f) openFilm(it.f.id); else if (it.x) { const l = listedOf(it.x.s); if (l) openFilm(l.id); else openPreview(it.x.s.m, 'movie'); } },
  drop: it => { const steps = it.f ? [{ t: it.f.tmdb }] : it.g.order.slice(it.g.order.indexOf(it.x.s)).filter(s => !(listedOf(s) && doneF(listedOf(s))));
    setPass(steps, true); drawUnf(); toast(`لن ${it.f ? 'يظهر' : 'تظهر'} في «لم تكتمل»`, () => { setPass(steps, false); drawUnf(); }); },
  eps: async (it, p) => { if (!it.f) return []; const file = await getEps(it.f.id), se = file?.seasons?.find(x => x.n === +p.sk.slice(1)); if (!se) return [];
    return se.episodes.filter(e => !p.part || e.n <= p.part.upto).filter(e => epsOf(it.f.id)[`${se.n}-${e.n}`] || !p.part).map(e => ({ n: e.n, t: e.nameAr || e.name, ov: e.overviewAr || e.overviewEn, still: e.still })); } });

// ---------- السلاسل والعوالم ----------
// مجموعة العرض بالأولوية: ترتيب مراجَع يدوياً (توصيات ومسلسلات مرتبطة ومصادر)، ثم عالم من «خريطة العوالم» (Wikidata) إن ضمّ أجزاء مجموعة TMDB كلها،
// ثم مجموعة TMDB كما هي (أفلام فقط بترتيب الصدور). العالم الآلي بلا توصيات، ويُذكر مصدره.
const REC = { watch: 'شاهده', optional: 'اختياري', skip: 'تجاوزه', soon: 'قادم' };
const WKIND = { series: 'سلسلة', universe: 'عالم مشترك', franchise: 'امتياز إعلامي', chain: 'أعمال متتالية' };
const SRCK = { novel: 'رواية', novels: 'سلسلة روايات', book: 'كتاب', manga: 'مانغا', comic: 'قصص مصورة', game: 'لعبة فيديو', games: 'سلسلة ألعاب فيديو', toy: 'خط ألعاب', musical: 'مسرحية موسيقية', teleplay: 'تمثيلية تلفزيونية', play: 'مسرحية',
  epic: 'ملحمة', tale: 'حكاية', story: 'قصة قصيرة', article: 'مقال', song: 'أغنية', tvshow: 'مسلسل', films: 'سلسلة أفلام', film: 'فيلم' };
const RELN = { original: 'الأصل', derived: 'اقتُبس عنه', sibling: 'اقتباس آخر' };
const nWorks = n => count(n, ['عمل واحد', 'عملان', 'أعمال', 'عملاً', 'عمل']);
const whenOf = o => o.date && o.date > today ? 'بعد ' + nDays(daysTo(o.date)) : o.year || 'لم يُعلن موعده';
const keyOf = f => f.id || (f.kind === 'tv' ? 't' : 'm') + f.tmdb;
const stepOf = k => k[0] === 't' ? { t: +k.slice(1) } : { m: +k.slice(1) };
const keyOfStep = s => s.m ? 'm' + s.m : s.t ? 't' + s.t : null;
const ext = (name, url) => `<a href="${esc(url)}" target="_blank" rel="noopener"><bdi dir="ltr">${esc(name)}</bdi></a>`;
function mergeWorlds(w) { if (!w?.worlds) return;
  Object.assign(D.worlds, w.worlds); Object.assign(D.winfo, w.info || {}); Object.assign(D.colChrono, w.cols || {}); for (const [k, v] of Object.entries(w.works || {})) D.wworks[k] = { ...D.wworks[k], ...v };
  for (const [id, x] of Object.entries(w.worlds)) for (const k of x.order) { const a = D.memberOf.get(k) || D.memberOf.set(k, []).get(k); if (!a.includes(id)) a.push(id); }
  stale(); retag(); }
// ما يُحسب من السلاسل (البحث وموضع التذكرة في ترتيب القائمة) يُعاد حسابه حين تتغير البيانات
const stale = () => { for (const f of D.films) { delete f._h; delete f._lk; } FP = fz = null; };
// عوالم عمل: ما حدده البناء له (الأخص أولاً)، أو لعمل خارج القائمة العوالم التي تضمه
const RANK = { series: 0, universe: 1, franchise: 2, chain: 3 };
const worldIds = k => { const own = D.wworks[k]; if (own?.worlds) return own.worlds.filter(id => D.worlds[id]);
  return (D.memberOf.get(k) || []).filter(id => D.worlds[id]).sort((a, b) => D.worlds[a].order.length - D.worlds[b].order.length || RANK[D.worlds[a].kind] - RANK[D.worlds[b].kind]); };
const colOf = f => { const c = f.col && D.cols[f.col]; return c && c.parts.length > 1 ? c : null; };
const autoOf = f => { const c = colOf(f), parts = c ? c.parts.map(p => 'm' + p.tmdb) : [];
  return worldIds(keyOf(f)).find(id => { const o = D.worlds[id].order; return o.length > 1 && parts.every(p => o.includes(p)); }) || null; };
// العالم الآلي ومجموعة TMDB: إن وجد محرّك الأحداث دليلاً على جزء يسبق القصة صار الترتيب ترتيب الأحداث، والمُوصى به للمشاهدة الأولى الصدور
const chronoOf = c => c?.order ? { view: 'release', chrono: c } : c?.chk ? { chk: true } : {};
const worldGroup = id => { const w = D.worlds[id]; return { key: 'w:' + id, auto: true, id, name: w.name, kind: w.kind, by: w.by, wd: w.wd, wiki: w.wiki, order: (w.chrono?.order || w.order).map(stepOf).filter(seenStep), ...chronoOf(w.chrono || (w.chk && { chk: 1 })) }; };
// سلسلة العمل كما تظهر الآن: أعمال +18 فيها (من القائمة أو خارجها) تظهر حين يُرفع الفلتر وحده (E75)
const groupOf = f => vis(groupRaw(f));
const groupRaw = f => { const k = D.frOf.get(keyOf(f)); if (k) return { key: k, curated: true, ...D.fr[k] }; const id = autoOf(f); if (id) return worldGroup(id);
  const c = colOf(f); if (!c) return null; const parts = c.parts.map(p => 'm' + p.tmdb), w = worldIds(keyOf(f)).map(id => D.worlds[id]).find(x => x.order.every(k => parts.includes(k)));
  const cc = D.colChrono[c.id]; return { key: 'c' + c.id, name: c.name, order: (cc?.order || parts).map(stepOf), wiki: w?.wiki || null, ...chronoOf(cc) }; };
const listedOf = s => s.m ? D.byTmdb.get(s.m) : s.t ? D.byId.get('t' + s.t) : null;
const infoOf = s => listedOf(s) || (s.m ? D.fx['m' + s.m] || D.part.get(s.m) || D.winfo['m' + s.m] : s.t ? D.fx['t' + s.t] || D.winfo['t' + s.t] : s) || {};
// عمل في ترتيب أو بين الأعمال المرتبطة: هل هو +18؟ ما في القائمة من سجله ولو كان مخفياً، وما خارجها من أجزاء مجموعته ومعلومات العوالم (E75).
// يُخفى والفلتر قائم، وصورته مغطاة بعين البوابة حتى تُكشف؛ والسلسلة بما يظهر منها وحده
const poolOf = s => s.m ? D.pool.get('m' + s.m) : s.t ? D.pool.get('t' + s.t) : null;
const adultStep = s => !!(poolOf(s)?.adult || infoOf(s).adult), seenStep = s => isOpen() || !adultStep(s), veilStep = s => adultStep(s) && covered(keyOfStep(s));
const vis = g => g && { ...g, order: g.order.filter(seenStep) };
// عمل خارج القائمة له رقم في TMDB: زره يفتح بطاقة اطلاع مباشرة بدل البحث
const outRef = s => s.m ? ` data-tmdb="${s.m}" data-kind="movie"` : s.t ? ` data-tmdb="${s.t}" data-kind="tv"` : '';
// نوع العمل في الترتيب: مسلسل، أنمي، فيلم رسوم، فيلم قصير (٤٠ دقيقة فأقل). الفيلم الحي بلا وصف
const kindOf = s => { if (s.x) return XKIND[s.x] || ''; const o = infoOf(s), w = D.winfo[keyOfStep(s)] || {}, g = o.genres || w.genres || [], anim = g.includes(16), ja = (o.lang || w.lang) === 'ja', run = o.runtime || w.runtime;
  if (s.t) return anim ? (ja ? 'أنمي' : 'مسلسل رسوم') : 'مسلسل';
  if (run && run <= 40) return 'فيلم قصير';
  return anim ? (ja ? 'فيلم أنمي' : 'فيلم رسوم') : ''; };
// سلاسل كل بوابة (E116) ما فيه عمل منها: في «دراماتي» ما فيه مسلسل كوري، وفي «قائمة أفلامي» ما فيه غيره (والمختلطة في الاثنتين)
const krStep = s => !!s.t && isKr(listedOf(s) || poolOf(s) || infoOf(s)), ofHere = g => g.order.some(s => krStep(s) === DRAMA);
function groups() { const out = new Map(Object.entries(D.fr).map(([key, fr]) => [key, vis({ key, curated: true, ...fr })]));
  for (const f of D.films) { if (D.frOf.has(f.id)) continue; const g = groupOf(f); if (g && !out.has(g.key)) out.set(g.key, g); }
  return [...out.values()].filter(g => g.order.length >= 2 && ofHere(g)).sort((a, b) => a.name.localeCompare(b.name, 'en')); }
// «السلاسل» في «دراماتي» تظهر حين يكون فيها سلسلة، ومعها شريط القاعتين (قاعة واحدة لا تحتاجه)
function tabsD() { if (!DRAMA) return; const has = grs().length > 0; $('.tabs').hidden = !has; if (!has && ui.view === 'series') setView('tv', true); }
function seriesHTML() { GR = null; const gs = grs().filter(g => !ui.q || g.name.toLowerCase().includes(ui.q) || g.order.some(s => (infoOf(s).title || '').toLowerCase().includes(ui.q)));
  if (!gs.length) return '<p class="empty">لا سلسلة تطابق البحث.</p>';
  return gs.map(g => { const mine = g.order.map(listedOf).filter(Boolean), seen = mine.filter(f => st(f.id) === 'watched').length;
    return `<section class="fr" data-k="${esc(g.key)}"><header><h3 dir="ltr">${esc(g.name)}</h3><span>${nWorks(g.order.length)}${seen ? ` · شاهدت ${seen}` : ''}${mine.length < g.order.length ? ` · ${mine.length} في قائمتك` : ''}${g.curated ? ` · بتوصيات الدليل${g.view ? '، بترتيب الأحداث' : ''}` : g.auto ? ` · ${WKIND[g.kind]}، مرتّب آلياً${g.chrono ? ' حسب الأحداث' : ''}` : g.chrono ? ' · مرتّب آلياً حسب الأحداث' : ''}</span><button class="fr-back" data-act="unpass" data-k="${esc(g.key)}" hidden></button></header>${g.note ? `<p class="fr-note">${ar(g.note)}</p>` : ''}<div class="reel">${
      g.order.map((s, i) => { const f = listedOf(s), o = infoOf(s), k = kindOf(s), v = veilStep(s) && !!o.poster; return `<button class="part${f ? '' : ' out'}${f && st(f.id) === 'watched' ? ' watched' : ''}${s.rec ? ' r-' + s.rec : ''}" data-act="${f ? 'open' : 'add-part'}" data-id="${f ? f.id : ''}"${f ? '' : outRef(s)} data-q="${esc(o.title || '')}${o.year ? ' ' + o.year : ''}"${marks(keyOfStep(s) || '', adultStep(s))}>
<span class="p${v ? ' x18' : ''}"${o.poster && !v ? ` data-zoom-pinch data-zoom-title="${esc(o.title || '')}"` : ''}>${poster(o.poster, '118px', v) || slate(o)}<span class="n">${i + 1}</span>${s.rec && s.rec !== 'watch' ? `<span class="rc ${s.rec}">${REC[s.rec]}</span>` : ''}</span><b>${esc(o.title || '')}</b><small>${[k, whenOf(o), f ? '' : 'خارج قائمتك'].filter(Boolean).join(' · ')}</small></button>`; }).join('')}</div></section>`; }).join(''); }
// القاعات (E106): الأفلام والمسلسلات في شبكة واحدة تصفّيها القاعة، والسلاسل عرض آخر. والقاعة تُحفظ في هذا المتصفح، فتعود إليها.
// وفي قاعة المسلسلات: العنوان «قائمة مسلسلاتي» (تنقلب كلمته كلوحة مواعيد)، و«حلقتك التالية» مكان «اقتراح الليلة»، وزر الإضافة «أضف مسلسلاً»، وحسابها Trakt
// أول دخول إلى قاعة المسلسلات بعد «دراماتي» على كل جهاز (E116): المسلسلات الكورية انتقلت إلى بوابتها
function dramaNote() { if (![...D.pool.values()].some(kdrama)) return; try { if (localStorage.getItem('films.drama')) return; localStorage.setItem('films.drama', '1'); } catch { return; }
  toast('المسلسلات الكورية انتقلت إلى بوابتها «دراماتي»', () => { location.href = OTHER.href; }, 'افتحها'); }
// وفي «دراماتي» (E116) قاعة واحدة للدرامات بلا قاعة أفلام، و«السلاسل» إن كان فيها سلسلة، والعنوان والإضافة والحساب (Trakt) ثابتة
let hall = DRAMA ? 'tv' : 'grid';
const HALL = DRAMA ? 'drama.hall' : 'films.hall';
function setView(v, quiet) { if (DRAMA && v === 'grid') v = 'tv'; const was = ui.view; ui.view = v; try { localStorage.setItem(HALL, v); } catch {}
  $$('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); $('#grid').hidden = v === 'series'; $('#series').hidden = v !== 'series'; $('#chips').hidden = v === 'series';
  if (v !== 'series') hall = v; const tv = hall === 'tv'; document.body.classList.toggle('tvhall', tv);
  if (!DRAMA) { const fl = $('.top .flip'), word = tv ? 'مسلسلاتي' : 'أفلامي'; $('#h1w').textContent = word; document.title = `قائمة ${word}`;
    if (fl.classList.contains('on') !== tv) { fl.classList.toggle('on', tv); if (!quiet && !calm) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); } }
    $$('.add-t').forEach(x => { x.textContent = tv ? 'أضف مسلسلاً' : 'أضف فيلماً'; });
    const ab = $('.lbx-b'); ab.innerHTML = `${tv ? '<i class="tk-dot" data-s="off" aria-hidden="true"></i>' : ''}<bdi dir="ltr">${tv ? 'Trakt' : 'Letterboxd'}</bdi>`; ab.setAttribute('aria-label', `حسابي في ${tv ? 'Trakt' : 'Letterboxd'}`); drawAcct(); }
  $('#tonight').hidden = tv || !tonightId; drawHero();
  if (!DRAMA && v === 'tv' && !quiet) dramaNote();
  if (v === 'series') { $('#series').innerHTML = seriesHTML(); return; }
  if (was !== v) { Object.assign(ui, { genre: '', decade: '', prov: '', series: false }); $('#chips').innerHTML = chipsHTML(); }
  apply(was !== v); }

// ---------- «التالي لك» (E115): البوصلة بجانب القاعات (site/compass.js): أول ما لم تشاهده بترتيب السلسلة التي أمامك في «السلاسل»، وإلا
// (أعلاها، أو في الأفلام والمسلسلات) فسلسلتك الحالية: آخر سلسلة علّمت فيها شيئاً (هذا الجهاز يحفظها، وطوابع المزامنة تأتي بما علّمته
// على غيره) ما دام فيها ما يليك؛ والضغط من القاعتين ينقلك إلى «السلاسل» عندها. التالي بالترتيب الصارم: أول ما لم تشاهده ولم تتجاوزه
// مما عُرض بترتيبها، ولو شاهدت ما بعده («فاتك»)، بلا ما توصي السلسلة بتجاوزه ولا الاختياري، فإن انتهى فأول اختياري، ثم أول قادم.
// والتجاوز: حين توصلك البوصلة يعرض الإشعار «تجاوزه»، فيُحفظ (P.skip بمفتاح الخطوة m<رقم> أو t<رقم>، ويُزامَن بالعلامة s|المفتاح)
// وتنتقل إلى ما بعده، وعلى ملصقه «تجاوزته»، وزر في رأس سلسلته يعيد ما تجاوزته منها
const FHOW = { watching: 'تشاهده الآن', next: 'التالي لك', gap: 'فاتك', start: 'ابدأ هنا', extra: 'التالي (اختياري)', soon: 'أكملت ما عُرض', done: 'أكملت السلسلة' }, FHERE = DRAMA ? 'drama.here' : 'films.here';
let GR = null, GRk = '', frIn = '';
const grs = () => { const k = `${D.films.length}|${isOpen()}|${Object.keys(D.worlds).length}`; if (!GR || k !== GRk) { GR = groups(); GRk = k; } return GR; };
const doneF = f => isTv(f) ? ['done', 'caught'].includes(tvState(f)) : st(f.id) === 'watched';
const passed = s => !!P.skip?.[keyOfStep(s)];
function setPass(steps, on) { for (const s of steps) { const k = keyOfStep(s); if (!k) continue; if (on) (P.skip ||= {})[k] = 1; else if (P.skip) delete P.skip[k]; } if (P.skip && !Object.keys(P.skip).length) delete P.skip; save(); }
// vs (E125): محطات جولة البوصلة (مواضع الخطوات) تُحسب كأنها شوهدت
function frNext(g, vs = null) {
  // في ترتيب مراجَع: كل خطواته بتوصياتها؛ وفي العوالم والمجموعات الآلية: ما في قائمتك منها وحده (فيها ما لم تقصده من أفلام قصيرة ووثائقيات)
  const steps = g.order.map((s, i) => { const f = listedOf(s), o = infoOf(s); return { s, i, f, o, soon: s.rec === 'soon' || (o.date ? o.date > today : !o.year), done: !!f && doneF(f), now: !!f && isTv(f) && tvState(f) === 'watching', skip: s.rec === 'skip', opt: s.rec === 'optional', pass: passed(s) }; }).filter(x => g.curated || x.f);
  const rel = steps.filter(x => !x.soon), done = rel.filter(x => x.done).length, base = { done, total: rel.length }, open = x => !x.done && !x.pass && !vs?.has(String(x.i));
  const started = done > 0 || rel.some(x => x.now || x.pass), main = rel.filter(x => !x.skip && !x.opt), i = main.findIndex(open);
  if (i >= 0) { const x = main[i]; return { ...base, x, started, how: x.now ? 'watching' : !started ? 'start' : main.slice(i + 1).some(y => y.done || y.now) ? 'gap' : 'next' }; }
  const ex = rel.find(x => x.opt && open(x)); if (ex) return { ...base, x: ex, started, how: 'extra' };
  const soon = steps.find(x => x.soon && !vs?.has(String(x.i))); return { ...base, x: soon || null, started, how: soon ? 'soon' : 'done' };
}
const groupKeyOf = id => { const f = D.byId.get(id); return f ? D.frOf.get(f.id) || groupOf(f)?.key || '' : ''; };
function touched(id) { const k = groupKeyOf(id); if (k) try { localStorage.setItem(FHERE, JSON.stringify({ k, t: Date.now() })); } catch {} }
function journeyF(gs) { const by = new Map(gs.map(g => [g.key, g])), when = new Map(), up = (id, t) => { if (id && t > (when.get(id) || 0)) when.set(id, t); };
  for (const [k, v] of Object.entries(stamps('films'))) { const m = /^(?:f|e)\|([^|]+)/.exec(k); if (m && v?.[0]) up(m[1], +v[1] || 0); }
  for (const [id, t] of Object.entries(P.lw || {})) up(id, +t || 0);
  let here = null; try { here = JSON.parse(localStorage.getItem(FHERE) || 'null'); } catch {}
  const live = g => { if (!g) return false; const n = frNext(g); return n.started && ['watching', 'next', 'gap', 'extra'].includes(n.how); };
  // الأحدث أولاً، وتكفي آخر الأعمال التي علّمتها (سلسلة كل عمل تُحسب حين يُسأل عنه)
  const recent = [...when].sort((a, b) => b[1] - a[1]).slice(0, 60);
  if (here?.k && by.has(here.k) && !(recent[0]?.[1] > here.t) && live(by.get(here.k))) return by.get(here.k);
  for (const [id] of recent) { const g = by.get(groupKeyOf(id)); if (live(g)) return g; }
  return gs.find(g => frNext(g).how === 'watching') || gs.find(live) || null; }
// المحطات (E125): «السابق» قبل البوصلة، فظهوره يضيّق البحث ولا يزيح القرص؛ وفي «دراماتي» المحطات دراماتك الجارية واحدةً بعد أخرى
const CP = compass($('#cp'), { inset: () => $('.bar').getBoundingClientRect().bottom, back: () => CP.go(DRAMA ? cpBackD : cpBack), redo: () => cpSoon() });
const frTop = () => scrollY < ($('#series').offsetTop || 0) + innerHeight * .2;
function cpFilms() { if (!D.films.length) return CP.set(null);
  const gs = grs(), series = ui.view === 'series';
  const a = CP.show((vs, base) => { const g = base?.g || (series && !frTop() && gs.find(x => x.key === frIn)) || journeyF(gs); if (!g) return null;
    const n = frNext(g, vs), t = n.x ? infoOf(n.x.s).title || '' : g.name, i = n.x?.i;
    const sec = () => $(`#series section.fr[data-k="${CSS.escape(g.key)}"]`), el = n.x && series ? () => sec()?.querySelectorAll('.reel > .part')[i] || null : null;
    return { how: n.how, k1: 'var(--acc)', p: n.total ? n.done / n.total : 0, cap: FHOW[n.how], title: t, g, n, sec, el, dir: el ? '' : 'fwd', ctx: 'g|' + g.key, key: n.x ? String(i) : '', where: `في ${g.name}`,
      label: n.how === 'done' ? `أكملت كل ما عُرض من ${g.name}` : n.how === 'soon' ? `أكملت ما عُرض من ${g.name}. القادم: ${t}` : `${FHOW[n.how]} في ${g.name}: ${t}` }; });
  if (series) markFr(a); }
// العلامة في «السلاسل»: على ما يليك في كل سلسلة بدأتها، وعلى السلسلة التي تشير إليها البوصلة ولو لم تبدأها؛ و«تجاوزته» على ما تجاوزته، وزر إعادته في رأسها
function markFr(a) { for (const e of $$('#series :is([data-nx],[data-ps])')) { delete e.dataset.nx; delete e.dataset.ps; }
  const by = new Map(grs().map(g => [g.key, g]));
  for (const sec of $$('#series section.fr[data-k]')) { const g = by.get(sec.dataset.k); if (!g) continue; const parts = sec.querySelectorAll('.reel > .part'), back = $('.fr-back', sec);
    const ps = P.skip ? g.order.map((s, i) => passed(s) ? i : -1).filter(i => i >= 0) : [];
    for (const i of ps) { const el = parts[i], p = el && $('.p', el); if (el) el.dataset.ps = 1; if (p) p.dataset.ps = 'تجاوزته'; }
    if (back) { back.hidden = !ps.length; back.textContent = ps.length === 1 ? 'تجاوزت عملاً واحداً · أرجِعه' : `تجاوزت ${nWorks(ps.length)} · أرجِعها`; }
    const n = g === a?.g ? a.n : frNext(g); if (!n.x || n.how === 'soon' || n.how === 'done' || (!n.started && g !== a?.g)) continue;
    const el = parts[n.x.i], p = el && $('.p', el); if (!el) continue; el.dataset.nx = n.how; if (p) p.dataset.nx = FHOW[n.how]; } }
const hereF = g => { try { localStorage.setItem(FHERE, JSON.stringify({ k: g.key, t: Date.now() })); } catch {} };
// الضغط محطة في جولة البوصلة (E125): تنتقل إلى ما بعدها وأنت في الطريق، و«السابق» يعيدك إلى ما قبلها
async function cpGo() { const a = CP.cur; if (!a) return; if (!a.n.x) { toast(a.label); return; }
  frIn = a.g.key; if (!CP.step(a)) CP.spin(); await goFr(a, true); }
async function cpBack() { const s = CP.prev(); if (s) { frIn = s.g.key; await goFr(s, false); } }
async function goFr(a, say) { if (ui.view !== 'series') { setView('series'); await new Promise(r => requestAnimationFrame(r)); }
  const sec = $(`#series section.fr[data-k="${CSS.escape(a.g.key)}"]`), el = sec?.querySelectorAll('.reel > .part')[a.n.x.i]; if (!el) return;
  frIn = a.g.key; cpFilms(); await land(el, { sec, reduce: calm, bg: getComputedStyle(document.body).getPropertyValue('--bg').trim() });
  el.classList.remove('cp-hit'); void el.offsetWidth; el.classList.add('cp-hit'); setTimeout(() => el.classList.remove('cp-hit'), 1700); frIn = a.g.key; cpFilms();
  // وصلت: وما لا تريده تتجاوزه من الإشعار فتنتقل البوصلة إلى ما بعده
  if (say && a.n.how !== 'soon') { const g = a.g, st = a.n.x.s, t = `\u2068${a.title}\u2069`; toast(`${a.station > 1 ? `المحطة ${a.station}` : FHOW[a.n.how]}: ${t}`, () => { setPass([st], true); hereF(g); frIn = g.key; cpFilms(); toast(`تجاوزت ${t}`, () => { setPass([st], false); cpFilms(); }); }, 'تجاوزه'); } }
function unpass(key) { const g = grs().find(x => x.key === key); if (!g) return; const back = g.order.filter(passed); if (!back.length) return; setPass(back, false); hereF(g); cpFilms();
  toast(back.length === 1 ? 'عاد إلى ترتيب السلسلة' : `عادت ${nWorks(back.length)} إلى ترتيب السلسلة`, () => { setPass(back, true); cpFilms(); }); }
// ---------- «التالي لك» في «دراماتي» (E116): على حلقات الدراما التي تشاهدها، بالترتيب الصارم نفسه (E115): أول حلقة معروضة لم تشاهدها قبل آخر ما شاهدت
// («فاتتك»)، وإلا التي بعده («حلقتك التالية»). والدراما: آخر ما علّمت فيه حلقة (هذا الجهاز، وطوابع المزامنة لما علّمته على غيره) ما بقي فيها ما يليك،
// وإلا أول ما في «سأشاهده» عُرض منه شيء («ابدأ هنا»). والضغط يوصلك إلى تذكرتها، والإشعار يعرض «شاهدتها» فتُخرم الحلقة وتمضي البوصلة إلى ما بعدها
const DHOW = { gap: 'فاتتك', next: 'حلقتك التالية', start: 'ابدأ هنا' };
function dNext(f) { const keys = airedKeys(f), e = epsOf(f.id), last = keys.findLastIndex(k => e[k]), gap = last > 0 ? keys.slice(0, last).find(k => !e[k]) : null;
  const k = gap || keys.slice(last + 1).find(k => !e[k]) || null, seen = keys.filter(x => e[x]).length;
  return { how: !k ? '' : gap ? 'gap' : seen || P.films[f.id] === 'now' ? 'next' : 'start', k, ep: k ? k.split('-').map(Number) : null, seen, aired: keys.length }; }
// vs (E125): دراما مررت بها في جولة البوصلة عند حلقتها (المفتاح الدراما وحلقتها التالية)، فالتالي الدراما الجارية التي بعدها؛
// وإن خرمت تلك الحلقة تغيّر مفتاحها فعادت الدراما وانتهت الجولة، وتعود البوصلة إلى حلقتك التالية فيها
const dAt = (f, n = dNext(f)) => `${f.id}|${n.k || ''}`;
function journeyD(vs = null) { const by = new Map(D.films.map(f => [f.id, f])), when = new Map(), up = (id, t) => { if (by.has(id) && t > (when.get(id) || 0)) when.set(id, t); };
  for (const [k, v] of Object.entries(stamps('films'))) { const m = /^e\|([^|]+)/.exec(k) || (v?.[0] === 'now' && /^f\|([^|]+)$/.exec(k)); if (m && v?.[0]) up(m[1], +v[1] || 0); }   // وعلامة «أشاهده» (E119)
  for (const [id, t] of Object.entries(P.lw || {})) up(id, +t || 0);
  const live = f => { if (!f) return false; const n = dNext(f); return ['gap', 'next'].includes(n.how) && !vs?.has(dAt(f, n)); };
  return [...when].sort((a, b) => b[1] - a[1]).map(([id]) => by.get(id)).find(live) || D.films.filter(f => !f.adult || isOpen()).find(live)
    || D.films.filter(f => P.films[f.id] === 'next').sort(SORTS.list[1]).find(f => { const n = dNext(f); return n.how === 'start' && !vs?.has(dAt(f, n)); }) || null; }
function cpDrama() { const inTv = ui.view === 'tv';
  const a = CP.show(vs => { const f = journeyD(vs); if (!f) return null;
    const n = dNext(f), [s, e] = n.ep, el = () => { const x = document.getElementById('f-' + f.id); return x && !x.hidden ? x : null; };
    return { how: n.how, k1: 'var(--acc)', p: n.aired ? n.seen / n.aired : 0, cap: DHOW[n.how], title: f.title, f, n, el: inTv ? el : null, sec: inTv ? el : null, dir: 'fwd', ctx: 'drama', key: dAt(f, n),
      label: `${DHOW[n.how]} في ${f.title}: ${epName(s, e)}` }; });
  markD(a); }
// العلامة على تذكرة الدراما التي تشير إليها البوصلة، وعلى ثقب حلقتها إن كان في نافذة الثقوب
function markD(a) { for (const x of $$('#grid [data-nx]')) delete x.dataset.nx; for (const x of $$('#grid .holes .nxk')) x.classList.remove('nxk');
  const el = a && document.getElementById('f-' + a.f.id); if (!el) return; el.dataset.nx = a.how; const p = $('.poster', el); if (p) p.dataset.nx = a.cap;
  el.querySelector(`.holes i[data-k="${a.n.k}"]`)?.classList.add('nxk'); }
async function cpGoD() { const a = CP.cur; if (!a) return; if (!CP.step(a)) CP.spin(); cpDrama(); await goD(a, true); }
async function cpBackD() { const s = CP.prev(); if (s) { cpDrama(); await goD(s, false); } }
async function goD(a, say) { const f = a.f, n = dNext(f), [s, e] = n.ep || [], k = n.k;
  if (ui.view !== 'tv') { setView('tv'); await new Promise(r => requestAnimationFrame(r)); }
  let el = document.getElementById('f-' + f.id); if (!el) return;
  if (el.hidden) { Object.assign(ui, { q: '', tst: 'todo', genre: '', decade: '', prov: '' }); $('#q').value = ''; $('#chips').innerHTML = chipsHTML(); apply(false); el = document.getElementById('f-' + f.id); if (!el || el.hidden) return; }
  await land(el, { reduce: calm, bg: getComputedStyle(document.body).getPropertyValue('--bg').trim() });
  el.classList.remove('cp-hit'); void el.offsetWidth; el.classList.add('cp-hit'); setTimeout(() => el.classList.remove('cp-hit'), 1700);
  // وصلت: والإشعار يخرم الحلقة إن شاهدتها، فتمضي البوصلة إلى ما بعدها
  if (say && k) toast(`${DHOW[n.how]}: \u2068${f.title}\u2069، ${epName(s, e)}`, () => { if (markEps(f, [k], true).length) toast(`شاهدت ${epName(s, e)}`, () => markEps(f, [k], false)); }, 'شاهدتها'); }
// السلسلة التي أمامك، وكل رسم لـ«السلاسل» وكل حفظ يحدّثان البوصلة
let cpT = 0; const cpSoon = () => { cancelAnimationFrame(cpT); cpT = requestAnimationFrame(DRAMA ? cpDrama : cpFilms); };
{ let io = null; const soon = cpSoon;
  new MutationObserver(() => { io?.disconnect(); io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { frIn = e.target.dataset.k; soon(); } }, { rootMargin: '-35% 0px -55% 0px' });
    $$('#series section.fr[data-k]').forEach(x => io.observe(x)); soon(); }).observe($('#series'), { childList: true });
  addEventListener('films:saved', soon); let top = null; addEventListener('scroll', () => { if (ui.view !== 'series') return; const v = frTop(); if (v !== top) { top = v; soon(); } }, { passive: true }); }

// ---------- نافذة الفيلم ----------
const sheet = $('#sheet'), addDlg = $('#add');
let openId = null;
const isHere = (f, s) => { const l = listedOf(s); return l ? l.id === f.id : (s.m && f.kind === 'movie' && s.m === f.tmdb) || (s.t && f.kind === 'tv' && s.t === f.tmdb); };
// سبب تقدّم جزء على ما صدر قبله، من دليل محرّك الأحداث: «قبل «Predator»، عام 1719 · مؤكد من مصدرين»
const titleOfKey = k => infoOf(stepOf(k)).title || '';
// زمن القصة بالعربية: سنة، أو حقبة من Wikidata (عقد، قرن، حرب…) باسمها العربي إن عُرف، وإلا باسمها الإنجليزي
const DECADES = { 1920: 'العشرينيات', 1930: 'الثلاثينيات', 1940: 'الأربعينيات', 1950: 'الخمسينيات', 1960: 'الستينيات', 1970: 'السبعينيات', 1980: 'الثمانينيات', 1990: 'التسعينيات' };
const CENTS = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرين', 'الحادي والعشرين'];
const ERAS = { 'world war i': 'الحرب العالمية الأولى', 'world war ii': 'الحرب العالمية الثانية', 'american civil war': 'الحرب الأهلية الأمريكية', 'vietnam war': 'حرب فيتنام', 'cold war': 'الحرب الباردة', 'korean war': 'الحرب الكورية',
  'great depression': 'الكساد الكبير', 'middle ages': 'العصور الوسطى', 'ancient egypt': 'مصر القديمة', 'ancient rome': 'روما القديمة', 'ancient greece': 'اليونان القديمة', 'victorian era': 'العصر الفيكتوري', 'prehistory': 'ما قبل التاريخ', 'wild west': 'الغرب الأمريكي القديم' };
const yearText = m => { const l = String(m.yl || '').trim(); let d;
  if (l) { if ((d = l.match(/^(\d{3})0s$/))) return 'في ' + (DECADES[+d[1] * 10] || `عقد ${d[1]}0`); if ((d = l.match(/^(\d{1,2})(?:st|nd|rd|th) century( BC| BCE)?$/i))) return `في القرن ${CENTS[+d[1]] || d[1]}${d[2] ? ' قبل الميلاد' : ''}`;
    return ERAS[l.toLowerCase()] ? 'في ' + ERAS[l.toLowerCase()] : `في <bdi dir="ltr">${esc(l)}</bdi>`; }
  return m.y == null ? '' : m.y < 0 ? `عام ${-m.y} ق.م` : `عام ${m.y}`; };
const movedNote = (m, bare) => { if (!m) return ''; const t = k => `«<bdi dir="ltr">${esc(titleOfKey(k))}</bdi>»`, r = m.ref || [], y = yearText(m);
  const head = m.w === 'between' && r.length >= 2 ? `بين ${t(r[0])} و${t(r[r.length - 1])}` : m.w === 'year' ? (y ? `أحداثه ${y}` : 'أقدم أحداثاً') : r.length ? `قبل ${t(r[0])}` : 'قبل القصة';
  return head + (m.w !== 'year' && y ? `، ${y}` : '') + (bare ? '' : m.src?.length >= 2 ? ' · مؤكد من مصدرين' : m.src?.length === 1 ? ` · مصدره <bdi>${SRCN[m.src[0]] || esc(m.src[0])}</bdi> فقط` : ''); };
// مصادر التقديم في الدليل: «مؤكد من ثلاثة مصادر: …» أو «مصدر واحد: …»
const srcLine = src => { const n = src?.length || 0, l = (src || []).map(x => `<bdi>${SRCN[x] || esc(x)}</bdi>`).join(' · ');
  return !n ? '' : n === 1 ? `مصدر واحد: ${l}` : `مؤكد من ${n === 2 ? 'مصدرين' : (['', '', '', 'ثلاثة', 'أربعة'][n] || n) + ' مصادر'}: ${l}`; };
const row = (f, s, i, opt, far) => { const l = listedOf(s), o = infoOf(s), w = l && st(l.id) === 'watched', here = isHere(f, s), k0 = kindOf(s), k = k0 && s.note?.includes(k0) ? '' : k0;
  const rec = s.rec || (opt?.auto && (o.date ? o.date > today : !o.year) ? 'soon' : ''), mv = opt?.moved?.[keyOfStep(s)];
  const v = veilStep(s) && !!o.poster;
  return `<li data-n="${i + 1}" class="${[here ? 'here' : '', w ? 'watched' : '', rec ? 'r-' + rec : '', far ? 'far' : ''].filter(Boolean).join(' ')}"${marks(keyOfStep(s) || '', adultStep(s))}><span class="th${v ? ' x18' : ''}"${o.poster && !v ? ` data-zoom-pinch data-zoom-title="${esc(o.title || '')}"` : ''}>${o.poster ? v ? cover(`<img loading="lazy" alt="" src="${IMG}w92${o.poster}">`) : `<img loading="lazy" alt="" src="${IMG}w92${o.poster}">` : esc(k0)}</span>
<span class="t"><b>${esc(o.title || '')}</b><small>${[k, whenOf(o), o.rating ? `<bdi dir="ltr">${o.rating.toFixed(1)}</bdi>` : '', s.note ? ar(s.note) : '', mv ? movedNote(mv) : ''].filter(Boolean).join(' · ')}</small></span>
<span class="st">${rec ? `<i class="rc ${rec}">${REC[rec]}</i>` : ''}<small>${here ? 'هذا العمل' : w ? 'شاهدته' : l ? 'في قائمتك' : 'خارج قائمتك'}</small></span>${here ? '' : s.x && !s.url ? '' : s.x ? `<a class="go" href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="${esc(o.title || '')}"></a>` : `<button class="go" data-act="${l ? 'open' : 'add-part'}" data-id="${l ? l.id : ''}"${outRef(s)} data-q="${esc(o.title || '')}${o.year ? ' ' + o.year : ''}" aria-label="${l ? 'افتح' : 'اعرض'} ${esc(o.title || '')}"></button>`}</li>`; };
// ترتيب طويل (أكثر من ١٤ عملاً) يُختصر إلى نافذة حول هذا العمل، وزر يعرضه كاملاً
const rowsHTML = (f, order, opt) => { const n = order.length, at = Math.max(0, order.findIndex(s => isHere(f, s))), clip = n > 14, lo = Math.max(0, Math.min(at - 4, n - 9)), hi = lo + 8;
  return `<ol class="order${clip ? ' clip' : ''}">${order.map((s, i) => row(f, s, i, opt, clip && (i < lo || i > hi))).join('')}</ol>${clip ? `<button class="more" data-act="more" aria-expanded="false">اعرض الترتيب كاملاً (${n})</button>` : ''}`; };
// ما وجده محرّك الأحداث: الترتيب حسب الأحداث ودليله مطوي تحته، أو أن المصادر لا تذكر جزءاً يسبق القصة، أو أنه لم يُفحص بعد
const SRCN = { wikipedia: 'Wikipedia', tmdb: 'TMDB', wikidata: 'Wikidata', title: 'العنوان' };
const chronoTail = g => g.chrono ? '، ثم رتّبه حسب أحداث القصة مما تذكره <bdi dir="ltr">Wikipedia</bdi> و<bdi dir="ltr">TMDB</bdi> و<bdi dir="ltr">Wikidata</bdi> عن كل جزء، والمعتاد للمشاهدة الأولى ترتيب الصدور. لم يُراجَع يدوياً بعد، فلا توصيات فيه.'
  : g.chk ? '. لم يُراجَع يدوياً بعد، فلا توصيات فيه. وقد فُحصت مقدمات <bdi dir="ltr">Wikipedia</bdi> وكلمات <bdi dir="ltr">TMDB</bdi> لكل أجزائه، فلم يُذكر فيها جزء تسبق أحداثه ما صدر قبله، فبقي بترتيب الصدور.'
  : '. لم يُراجَع يدوياً بعد، فلا توصيات فيه، وقد يختلف عن ترتيب الأحداث إن كان بينها جزء يسبق القصة.';
const evidenceHTML = c => c ? `<details class="why"><summary>كيف رُتّب حسب الأحداث؟</summary><ul>${Object.entries(c.moved).map(([k, m]) => `<li><b dir="ltr">${esc(titleOfKey(k))}</b> ${movedNote(m, true)}<small>${srcLine(m.src)}</small>${
  (m.q || []).map(q => `<blockquote dir="ltr" lang="en">${esc(q.t)} ${q.u ? `<a href="${esc(q.u)}" target="_blank" rel="noopener">${SRCN[q.s] || q.s}</a>` : `<cite>${SRCN[q.s] || q.s}</cite>`}</blockquote>`).join('')}</li>`).join('')}</ul></details>` : '';
const autoNote = g => `<p class="note">${g.kind === 'chain'
  ? `رتّبه الدليل آلياً حسب تاريخ الصدور، من روابط «يسبقه» و«يليه» بين هذه الأعمال في ${ext('Wikidata', 'https://www.wikidata.org/wiki/' + g.wd)}، ومعلوماتها من <bdi dir="ltr">TMDB</bdi>`
  : `رتّبه الدليل آلياً ${g.by === 'ord' ? 'برقم كل جزء في السلسلة' : 'حسب تاريخ الصدور'}، من بيانات ${ext('Wikidata', 'https://www.wikidata.org/wiki/' + g.wd)} و<bdi dir="ltr">TMDB</bdi>${g.wiki ? `، وتفصيله في ${ext('Wikipedia', g.wiki)}` : ''}`}${chronoTail(g)}</p>${evidenceHTML(g.chrono)}`;
const noteOf = g => g.curated ? `<p class="note">الترتيب والتوصيات من إعداد الدليل، مبنية على ترابط القصة وتقييم <bdi dir="ltr">TMDB</bdi> الظاهر بجانب كل عمل${g.sources?.length ? `. المصادر: ${g.sources.map(x => ext(x.name, x.url)).join('، ')}` : ''}.</p>`
  : g.auto ? autoNote(g) : `<p class="note">الأجزاء من مجموعة <bdi dir="ltr">TMDB</bdi> وتشمل الأفلام فقط${g.wiki ? `، وتفصيل السلسلة في ${ext('Wikipedia', g.wiki)}` : ''}. رتّبها الدليل آلياً حسب تاريخ الصدور${chronoTail(g)}</p>${evidenceHTML(g.chrono)}`;
// عوالم أوسع يقع فيها العمل (لغير الترتيب المراجَع): كل واحد يضيف أعمالاً لم تظهر، مطويّاً، واثنان على الأكثر
function widerHTML(f, g) { if (g.curated) return ''; const have = new Set(g.order.map(keyOfStep)); let out = '', n = 0;
  for (const id of worldIds(keyOf(f))) { const w = D.worlds[id], wg = worldGroup(id), o = wg.order.map(keyOfStep); if ('w:' + id === g.key || n >= 2 || o.length < 2 || !o.some(x => !have.has(x))) continue; o.forEach(x => have.add(x)); n++;
    out += `<details class="wider"><summary><b>${WKIND[w.kind]} أوسع</b><bdi dir="ltr">${esc(w.name)}</bdi><small>${nWorks(o.length)}</small></summary>${rowsHTML(f, wg.order, { auto: true, moved: w.chrono?.moved })}${autoNote(wg)}</details>`; }
  return out; }
// العمل نفسه في دليل DC أو Fate: رابط إلى بطاقته هناك
const DOORS = { dc: 'DC', marvel: 'Marvel', fate: 'Fate' };
const xdoorHTML = gd => gd && DOORS[gd.door] ? `<a class="xdoor" href="../${gd.door}/#w=${encodeURIComponent(gd.id)}"><span><b>في دليل <bdi dir="ltr">${DOORS[gd.door]}</bdi> أيضاً</b><small>افتح بطاقته هناك، وترتيبه ضمن عالمه في الدليل</small></span></a>` : '';
const aloneText = f => { const k = keyOf(f), live = D.wlive.get(k);
  if (live === 'wait') return '<span class="wait">أبحث عن سلسلته وعالمه في <bdi dir="ltr">Wikidata</bdi>…</span>';
  const both = live === 'done' || (D.wok && D.byId.has(k) && !D.byId.get(k).fresh), src = both ? '<bdi dir="ltr">TMDB</bdi> و<bdi dir="ltr">Wikidata</bdi>' : '<bdi dir="ltr">TMDB</bdi>';
  return f.kind === 'tv' ? `مسلسل لا تجمعه سلسلة ولا عالم مشترك بأعمال أخرى في ${src}.` : `فيلم مستقل: لا أجزاء أخرى له ولا عالم مشترك في ${src}.`; };
// ترتيب الصدور: حسب التاريخ، وما لا موعد له آخراً. السلسلة المراجَعة مرتبة حسب أحداثها، وview يذكر المُوصى به للمشاهدة الأولى
// (release: ترتيب الصدور كما أرادها صنّاعها، either: يصح الترتيبان، chrono: الأحداث). يظهر التبديل حين يختلف الترتيبان
const dateKey = s => { const o = infoOf(s); return o.date || (o.year ? o.year + '-12-31' : '9999'); };
const byRelease = order => order.map((s, i) => [s, i]).sort((a, b) => dateKey(a[0]).localeCompare(dateKey(b[0])) || a[1] - b[1]).map(x => x[0]);
const firstReleased = g => g.order.indexOf(byRelease(g.order)[0]);
function viewsHTML(f, g) { const rel = byRelease(g.order);
  const opt = { auto: g.auto, moved: g.chrono?.moved };
  if (!g.view || rel.every((s, i) => s === g.order[i])) return rowsHTML(f, g.order, opt);
  // ملاحظة السلسلة فوق التبديل تشرح لماذا يختلف الترتيبان وأيهما المُوصى به، فلا يتكرر الشرح هنا
  const tab = (v, t) => `<button data-act="ordv" data-v="${v}" aria-pressed="${ui.ov === v}">${t}${g.view === v ? '<small>المُوصى به</small>' : ''}</button>`;
  return `<div class="ordv" role="group" aria-label="ترتيب العرض">${tab('chrono', 'ترتيب الأحداث')}${tab('release', 'ترتيب الصدور')}</div>
<div data-ov="chrono"${ui.ov === 'chrono' ? '' : ' hidden'}>${rowsHTML(f, g.order, opt)}</div><div data-ov="release"${ui.ov === 'release' ? '' : ' hidden'}>${rowsHTML(f, rel, opt)}</div>`; }
function orderHTML(f) { const g = groupOf(f), door = xdoorHTML(D.wworks[keyOf(f)]?.guide);
  if (!g) return `<section class="sec"><h3>السلسلة وترتيب المشاهدة</h3>${door}<p>${aloneText(f)}</p></section>`;
  return `<section class="sec"><h3>ترتيب المشاهدة: <bdi dir="ltr">${esc(g.name)}</bdi>${g.auto ? ` <span class="wk">${WKIND[g.kind]}</span>` : ''}</h3>${door}${g.note ? `<p>${ar(g.note)}</p>` : ''}${viewsHTML(f, g)}${noteOf(g)}${widerHTML(f, g)}</section>`; }
// أعمال مرتبطة: الأصل وما اقتُبس عنه واقتباسات أخرى للمصدر نفسه، والمصدر نفسه إن كان كتاباً أو لعبة. ما ظهر في الترتيب لا يتكرر هنا
const relCard = r => { const s = stepOf(r.k), l = listedOf(s), o = infoOf(s), v = veilStep(s) && !!o.poster;
  return `<button class="part${l && st(l.id) === 'watched' ? ' watched' : ''}" data-act="${l ? 'open' : 'add-part'}" data-id="${l ? l.id : ''}"${l ? '' : outRef(s)} data-q="${esc(o.title || '')}${o.year ? ' ' + o.year : ''}"${marks(r.k, adultStep(s))}>
<span class="p${v ? ' x18' : ''}"${o.poster && !v ? ` data-zoom-pinch data-zoom-title="${esc(o.title || '')}"` : ''}>${poster(o.poster, '100px', v) || slate(o)}<span class="rl ${r.r}">${RELN[r.r]}</span></span><b>${esc(o.title || '')}</b><small>${[kindOf(s), o.year, r.r === 'sibling' && r.via ? `عن <bdi dir="ltr">${esc(r.via)}</bdi>` : '', l ? 'في قائمتك' : ''].filter(Boolean).join(' · ')}</small></button>`; };
function relatedHTML(f) { const w = D.wworks[keyOf(f)]; if (!w) return '';
  const shown = new Set((groupOf(f)?.order || []).map(keyOfStep)), rel = (w.rel || []).filter(r => !shown.has(r.k) && infoOf(stepOf(r.k)).title && seenStep(stepOf(r.k)));
  const src = (w.src || []).map(x => { const t = `مقتبس عن ${SRCK[x.kind] || 'عمل'} «<bdi dir="ltr">${esc(x.label)}</bdi>»${x.year ? ` <bdi>(${x.year})</bdi>` : ''}`;
    return `<li>${x.wiki ? `<a href="${esc(x.wiki)}" target="_blank" rel="noopener">${t}</a>` : `<span>${t}</span>`}</li>`; }).join('');
  if (!rel.length && !src) return '';
  return `<section class="sec"><h3>أعمال مرتبطة</h3>${src ? `<ul class="srcs">${src}</ul>` : ''}${rel.length ? `<div class="reel rels">${rel.map(relCard).join('')}</div>` : ''}
<p class="note">العلاقات آلية من ${ext('Wikidata', 'https://www.wikidata.org/wiki/' + (w.q || ''))}: الأصل الذي اقتُبس منه العمل، وما اقتُبس عنه من ريميك أو مسلسل، واقتباسات أخرى للمصدر نفسه.</p></section>`; }
const worldHTML = f => orderHTML(f) + relatedHTML(f);
// ---------- «موقعه من سلسلته» تحت العنوان (E53، E58): لافتة تقول بجملة واضحة ما هذا العمل من سلسلته (الجزء الثاني: تكملة السلسلة بعد…) وما قبله
// وما بعده، وفوقها خريطة السلسلة بنقاط (site/pos.js): ما شاهدته ممتلئ وموضع هذا العمل مضيء. والعمل الذي لا سلسلة له لافتته «فيلم منفرد».
// الصياغة بقدر ما نعرف: «بداية السلسلة» لأولها، و«تكملة السلسلة بعد…» لسلسلة بترتيب صدورها، و«أحداثه بعد…» لما رتّبه محرّك الأحداث بدليل،
// وملاحظة الدليل نفسها لما راجعناه يدوياً (ريبوت منفصل، تكملة مباشرة…)، و«يأتي بعد…» لعالم مشترك أو امتياز لا يلزم أن يكمل كل عمل فيه ما قبله.
// ثم أصله إن كان إعادة صنع لعمل آخر أو مقتبساً عنه (من Wikidata). كل اسم فيها يفتح بطاقته، وآخرها يأخذك إلى الترتيب كاملاً أسفل البطاقة
// y: تُذكر السنة مع الاسم حين يتكرر الاسم نفسه حوله (Aladdin بعد Aladdin وقبل Aladdin)
const chainLink = (s, y) => { const l = listedOf(s), o = infoOf(s), t = esc(o.title || '') + (y && o.year ? ` (${o.year})` : ''); if (!o.title) return '';
  return l ? `<button type="button" class="ch-l" data-act="open" data-id="${l.id}" dir="ltr">${t}</button>` : s.m || s.t ? `<button type="button" class="ch-l" data-act="add-part"${outRef(s)} data-q="${esc(o.title)}${o.year ? ' ' + o.year : ''}" dir="ltr">${t}</button>` : `<bdi dir="ltr">${t}</bdi>`; };
const nth = k => k <= 99 ? ord(k) : `رقم ${k}`;
// ما ليس من أجزاء السلسلة المرقّمة: مسلسل أو عمل خارجي، أو ما تصفه ملاحظة الدليل بأنه فرعي أو مستقل أو ريبوت أو ريميك أو فيلم قصير أو نسخة أخرى…
const SIDE = /فرعي|جانبي|مستقل|منفصل|ريبوت|ريميك|قصير|مختارات|بديل|النسخة|اقتباس|الأصلي|الأصل الكلاسيكي|كلاسيكية|إعادة|مرافق|تقاطع|خط خاص|عن شخصية|بداية جديدة|خلفية/;
const sideStep = s => !!(s.t || s.x) || !!(s.note && SIDE.test(s.note));
// رقم الجزء إن قاله الاسم نفسه: «Saw X» و«Ip Man 4: The Finale» و«Rambo III». لا يُعدّ ما بعد Part وVol وChapter وEpisode (جزء من قصة لا من السلسلة) ولا أول كلمة
const ROMAN = { II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
const titleNo = t => { const m = /(Part |Vol\. |Chapter |Episode )?\b(\d{1,2}|I{2,3}|IV|VI{0,3}|IX|X)(?:\.0)?\s*(?::|-|–|$)/.exec(String(t || '').replace(/^\s*\S+/, '')); return m && !m[1] ? ROMAN[m[2]] || +m[2] : 0; };
function placeHTML(f, g, o, i) { const n = o.length, me = o[i], rel = byRelease(o), ri = rel.indexOf(me), differs = o.some((s, k) => s !== rel[k]), wide = !!g.auto && g.kind !== 'series', basis = g.curated ? 'ترتيب الدليل' : 'ترتيب الأحداث';
  const nm = s => infoOf(s).title || '', unborn = s => { const x = infoOf(s); return x.date ? x.date > today : !x.year; }, dup = s => o.filter(x => nm(x) === nm(s)).length > 1;
  const L = s => { const l = s && chainLink(s, dup(s)); return l ? l + (unborn(s) ? ' (لم يصدر بعد)' : '') : ''; }, tip = s => g.curated && s?.note && s.note.length <= 34 ? ` (${ar(s.note)})` : '';
  const done = k => { const l = listedOf(o[k]); return !!l && st(l.id) === 'watched'; }, map = posMap({ n, at: i, done });
  const head = (b, sub) => `${map}<p class="ch-m"><b class="ch-k">${b}</b>${sub ? `<span class="ch-s">${sub}</span>` : ''}</p>`, line = t => t ? `<p class="ch-t">${t.trim()}</p>` : '';
  const a = L(o[i - 1]), b = L(o[i + 1]), around = a ? `بعد ${a}${b ? ` وقبل ${b}` : ''}` : b ? `قبل ${b}` : '', note = g.curated && me.note ? `${ar(me.note)}. ` : '';
  // عالم مشترك أو امتياز: ترتيبه كما هو، ولا يلزم أن يكمل كل عمل ما قبله
  if (wide) return head(`العمل ${nth(i + 1)}`, `من ${n}`) + line(i === 0 ? `بداية هذا العالم: أول أعماله${b ? `، ويليه ${b}` : ''}.` : `يأتي ${around} في هذا العالم.`);
  // عمل خارج ترقيم الأجزاء: شارته ملاحظة الدليل إن قصرت، وجملته موضعه في الترتيب
  if (sideStep(me)) { const short = me.note && me.note.length <= 26 && !/[،:.]/.test(me.note);
    return head(short ? ar(me.note) : me.t ? 'مسلسل من السلسلة' : me.x ? `${XKIND[me.x] || 'عمل'} من السلسلة` : 'عمل مرتبط بالسلسلة', `خارج ترقيم الأجزاء`) + line(`${short ? '' : note}${around ? `في ${g.curated ? 'ترتيب الدليل' : 'الترتيب'} ${around}.` : ''}`); }
  // جزء مرقّم: رقمه من اسمه إن قاله، وإلا فترتيب صدوره بين الأجزاء. وما قبله وما بعده أقرب جزأين مرقّمين في الترتيب الظاهر
  const mains = o.filter(s => !sideStep(s)), byRel = rel.filter(s => !sideStep(s)), r = byRel.indexOf(me) + 1, t = titleNo(nm(me)), k = t > 1 && t <= mains.length + 2 ? t : r, at = mains.indexOf(me);
  if (mains.length < 2) return head(`${nth(i + 1)} في ${g.curated ? 'ترتيب الدليل' : 'الترتيب'}`, `من ${n}`) + line(`${note}${b ? `يليه ${b}${tip(o[i + 1])}.` : a ? `بعد ${a}${tip(o[i - 1])}.` : ''}`);
  const P = mains[at - 1], N = mains[at + 1], pl = L(P), nl = N ? L(N) + tip(N) : '', early = P && rel.indexOf(P) < ri, off = at + 1 !== k;
  let say;
  if (!P) say = k === 1 ? `${/^(البداية|الأصل)$/.test(me.note || '') ? '' : note}بداية السلسلة: منه تبدأ القصة${nl ? `، ويليه ${nl}` : ''}.` : `${note}يبدأ به ${basis} مع أنه صدر ${nth(r)}${nl ? `، ويليه ${nl}` : ''}.`;
  else if (early) say = `${note}تكملة السلسلة بعد ${pl}${nl ? `، ويليه ${nl}` : '، وهو آخر أجزائها حتى الآن'}.`;
  else say = `${note}${k === 1 ? 'أول ما صدر من السلسلة، و' : ''}في ${basis} بعد ${pl}${nl ? ` وقبل ${nl}` : ''}.`;
  const mv = g.chrono?.moved?.[keyOfStep(me)]; if (mv && !g.curated) say += ` ${mv.w === 'year' ? '' : 'أحداثه '}${movedNote(mv, true)}.`;
  return head(`الجزء ${nth(k)}${off ? ' صدوراً' : ''}`, [`من ${mains.length}`, off ? `${nth(at + 1)} في ${basis}` : ''].filter(Boolean).join(' · ')) + line(say); }
function chainHTML(f) { const g = groupOf(f), o = g?.order || [], i = o.findIndex(s => isHere(f, s)), inSeries = i >= 0 && o.length > 1, solo = !g || o.length < 2; let body = '', foot = '';
  if (inSeries) { body = placeHTML(f, g, o, i);
    foot = `<button type="button" class="ch-n" data-act="to-order"><span>${i + 1} من ${o.length} في <bdi dir="ltr">${esc(g.name)}</bdi>، ${g.curated ? 'بترتيب المشاهدة الذي يوصي به الدليل' : g.chrono ? 'بترتيب الأحداث' : 'بترتيب الصدور'}</span><b>الترتيب كاملاً</b></button>`; }
  else if (solo) body = `${posMap({ solo: true })}<p class="ch-m"><b class="ch-k">${f.kind === 'tv' ? 'مسلسل منفرد' : 'فيلم منفرد'}</b></p><p class="ch-t">${D.wlive.get(keyOf(f)) === 'wait' ? '<span class="wait">أبحث عن سلسلته وعالمه…</span>'
    : `قائم بذاته: ${f.kind === 'tv' ? 'لا تجمعه سلسلة ولا عالم مشترك بأعمال أخرى' : 'لا أجزاء أخرى له ولا عالم مشترك بأعمال أخرى'}.`}</p>`;
  const orig = (D.wworks[keyOf(f)]?.rel || []).find(r => r.r === 'original' && infoOf(stepOf(r.k)).title && seenStep(stepOf(r.k))); let from = '';
  if (orig) { const s = stepOf(orig.k), y = infoOf(s).year, same = (s.t ? 'tv' : 'movie') === f.kind;
    from = `<p class="ch-m ch-o"><b class="ch-k">${same ? 'إعادة صنع' : 'مقتبس'}</b><span>${same ? (f.kind === 'tv' ? 'لمسلسل' : 'لفيلم') : s.t ? 'عن مسلسل' : 'عن فيلم'} ${chainLink(s)}${y ? ` <bdi>(${y})</bdi>` : ''}</span></p>`; }
  return body || from ? `<nav class="chain${inSeries ? '' : solo ? ' solo' : ' bare'}" aria-label="موقعه من سلسلته">${body}${from}${foot}</nav>` : ''; }
// يعيد رسم قسم العالم وسطر الموقع في البطاقة المفتوحة (بعد وصول خريطة العوالم أو نتيجة البحث المباشر)
const slotOf = { k: null, f: null };
const refreshSlot = () => { const el = $('#wslot'), ch = $('#chslot'); if (!sheet.open || !slotOf.f) return;
  if (el && el.dataset.k === slotOf.k) el.innerHTML = worldHTML(slotOf.f); if (ch && ch.dataset.k === slotOf.k) ch.innerHTML = chainHTML(slotOf.f); };
// عمل جديد أو بطاقة اطلاع: سلسلته وعالمه من Wikidata عبر الخادم، مرة واحدة لكل عمل. الفشل يُبقي ما لدينا (مجموعة TMDB أو «مستقل»)
function liveWorlds(f) { const k = keyOf(f); if (!pass() || D.wlive.has(k)) return;
  D.wlive.set(k, 'wait'); refreshSlot();
  api({ action: 'worlds', tmdb: f.tmdb, kind: f.kind }, pass()).then(r => { mergeWorlds(r); D.wres.set(k, r); D.wlive.set(k, 'done'); keepPending(k); })
    .catch(() => D.wlive.set(k, 'fail')).finally(() => { refreshSlot(); if (ui.view === 'series') $('#series').innerHTML = seriesHTML(); }); }
// عالم عمل مضاف يُحفظ مع إضافته المعلّقة، فيبقى ظاهراً حتى يصل البناء القادم
function keepPending(k) { const r = D.wres.get(k); if (!r) return; try { const p = JSON.parse(localStorage.getItem(PEND) || '[]'), e = p.find(x => x?.film?.id === k); if (e && !e.worlds) { e.worlds = r; localStorage.setItem(PEND, JSON.stringify(p)); } } catch {} }
function whereSec(f) { const p = f.prov, g = (t, ids) => ids.length ? `<div class="wgroup"><b>${t}</b><div class="wlist">${ids.map(id => `<a href="${esc(p.link || '#')}" target="_blank" rel="noopener">${D.prov[id]?.logo ? `<img alt="" src="${IMG}w92${D.prov[id].logo}">` : ''}${esc(D.prov[id]?.name || id)}</a>`).join('')}</div></div>` : '';
  const body = p ? g('باشتراك', p.stream) + g('مجاناً', p.free) + g('إيجار', p.rent) + g('شراء', p.buy) : '';
  return `<section class="sec"><h3>أين تشاهده في السعودية</h3>${body || `<p>${unreleased(f) ? 'لم يصدر بعد.' : 'غير متاح على منصات السعودية حالياً حسب بيانات <bdi dir="ltr">JustWatch</bdi>.'}</p>`}${body ? '<p class="note">الأزرار تفتح صفحة أماكن العرض على <bdi dir="ltr">TMDB</bdi>، ومنها إلى المنصة. البيانات من <bdi dir="ltr">JustWatch</bdi> وتتحدث يومياً.</p>' : ''}</section>`; }
function linksSec(f) { const ua = navigator.userAgent, ww = /android/i.test(ua) ? 'https://play.google.com/store/apps/details?id=com.whattawatch' : /iphone|ipad|ipod/i.test(ua) ? 'https://apps.apple.com/app/id6444618445' : 'https://whattawatch.com/';
  const a = (href, name, sub) => `<a href="${href}" target="_blank" rel="noopener"><b>${name}</b><small>${sub}</small></a>`;
  return `<section class="sec"><h3>صفحته في المواقع</h3><div class="links">${f.imdb ? a(`https://www.imdb.com/title/${f.imdb}/`, 'IMDb', 'التقييم والطاقم') : ''}${f.kind === 'movie' ? a(`https://letterboxd.com/tmdb/${f.tmdb}`, 'Letterboxd', 'المراجعات والقوائم') : ''}${a(`https://www.themoviedb.org/${f.kind}/${f.tmdb}`, 'TMDB', 'مصدر البيانات')}
<a href="${ww}" target="_blank" rel="noopener" data-act="ww" data-t="${esc(f.title)}"><b>WhattaWatch</b><small>يفتح التطبيق وينسخ اسم الفيلم للبحث</small></a></div></section>`; }
// pv: بطاقة اطلاع لعمل ليس في القائمة (من TMDB مباشرة): معلوماته الكاملة، وبدل أزرار الحالة زر «أضفه إلى قائمتي»
async function sheetHTML(f, pv = null) { await Promise.race([D.worldsReady, new Promise(r => setTimeout(r, 2500))]);
  const m = pv?.more || (await D.moreReady)?.[f.id] || {}, s = st(f.id), un = unreleased(f); slotOf.k = keyOf(f); slotOf.f = f;
  const ov = m.overviewAr ? `<p>${ar(m.overviewAr)}</p>${m.arSource === 'guide' ? '' : '<p class="note">نبذة <bdi dir="ltr">TMDB</bdi> العربية كما هي، لم نراجعها بعد.</p>'}` : m.overviewEn ? `<p dir="ltr" lang="en" style="text-align:left">${esc(m.overviewEn)}</p><p class="note">النبذة بالإنجليزية، والترجمة قيد الإعداد.</p>` : '<p>لا توجد نبذة.</p>';
  return `<div class="sh-hero">${f.backdrop && !(f.adult && covered(f.id)) ? `<img alt="" src="${IMG}w780${f.backdrop}" srcset="${IMG}w780${f.backdrop} 780w, ${IMG}w1280${f.backdrop} 1280w" sizes="(max-width:880px) 100vw, 880px">` : ''}</div>
<div class="sh-head">${hid(f) ? `<button type="button" class="poster x18" data-act="bare" data-id="${f.id}" aria-label="أظهر صورة ${esc(f.title)}">${poster(f.poster, '170px', true, 'اضغط لإظهارها')}</button>`
  : f.poster ? `<button type="button" class="poster" data-zoom="" data-zoom-title="${esc(f.title)}" aria-label="تكبير بوستر ${esc(f.title)}">${poster(f.poster, '170px')}</button>` : `<div class="poster">${slate(f)}</div>`}<div class="txt"><h2>${esc(f.title)}</h2>${f.orig ? `<p class="orig">${esc(f.orig)}</p>` : ''}
<p class="facts">${[f.kind === 'tv' ? 'مسلسل' : '', f.year ? `<bdi>${f.year}</bdi>` : '', rt(f.runtime), f.seasons ? count(f.seasons, ['موسم واحد', 'موسمان', 'مواسم', 'موسماً', 'موسم']) : '', f.cert ? `<bdi dir="ltr">${esc(f.cert)}</bdi>` : '', LANGS[f.lang] ? 'اللغة ' + LANGS[f.lang] : '', aud(f) ? `<span class="rate">تقييم <bdi dir="ltr">${aud(f).name} ${aud(f).v.toFixed(1)}</bdi></span>` : '', ...critF(f)].filter(Boolean).map(x => `<span>${x}</span>`).join('')}</p>
<div class="tags">${f.genres.map(g => GENRES[g] ? `<span>${GENRES[g]}</span>` : '').join('')}</div></div></div>
<div id="chslot" data-k="${keyOf(f)}">${chainHTML(f)}</div>${pv ? f.anime ? `<p class="note">هذا أنمي، ومكانه «أنمياتي»، فلا يُضاف هنا.</p><div class="sh-acts"><a class="btn pri" href="${animeAdd(f.adult ? '' : f.title)}">${ic('plus')}أضفه في «أنمياتي»</a></div>` : `<div class="sh-acts"><button class="btn pri" data-act="preview-add" data-tmdb="${f.tmdb}" data-kind="${f.kind}">${ic('plus')}${mine(f) ? 'أضفه إلى قائمتي' : `أضفه إلى «${OTHER.name}»`}</button></div>
<section class="sec"><p class="ask">ليس في قائمتك. هذه بطاقة للاطلاع، ومعلوماتها آلية من <bdi dir="ltr">TMDB</bdi>.</p></section>`
  : isTv(f) ? `<div id="tvacts">${tvActs(f)}</div><div id="tvnext">${tvNextHTML(f, null)}</div>`
  : `<div class="sh-acts"><button class="btn sec" data-act="set" data-v="watched" aria-pressed="${s === 'watched'}">${ic('check')}شاهدته</button><button class="btn sec nx" data-act="set" data-v="next" aria-pressed="${s === 'next'}">${ic('mark')}التالي في المشاهدة</button>${filmRecap(f)}</div><div class="myrate" data-myrate="${f.id}">${myRate(f)}</div>`}
${f.ask ? `<section class="sec"><p class="ask">${esc(f.ask)}</p></section>` : ''}${f.src === 'added' ? `<section class="sec"><p class="ask">أُضيف بزر «${kdrama(f) ? 'أضف دراما' : isTv(f) ? 'أضف مسلسلاً' : 'أضف فيلماً'}»: معلوماته آلية من <bdi dir="ltr">TMDB</bdi> ولم تُراجَع يدوياً.</p></section>`
  : f.src === 'tknew' ? '<section class="sec"><p class="ask">وصل من مكتبتك في <bdi dir="ltr">Trakt</bdi> للتو: معلوماته آلية من <bdi dir="ltr">TMDB</bdi>، وأسماء حلقاته وصورها تصل مع تحديث الموقع القادم.</p></section>' : ''}
<section class="sec"><h3>القصة</h3>${ov}</section>${un ? `<section class="sec"><h3>موعد الصدور</h3>${f.date ? leader(f.date, `يصدر في <bdi>${dateAr(f.date)}</bdi> حسب <bdi dir="ltr">TMDB</bdi>، والموعد قابل للتغيير.`) : leader(null, 'معلن، ولم يُحدَّد موعد صدوره بعد.')}</section>` : ''}${nextEp(f) ? (n => `<section class="sec"><h3>${n.e === 1 ? 'الموسم القادم' : 'الحلقة القادمة'}</h3>${leader(n.date, `${n.e === 1 ? `الموسم ${n.s} يبدأ` : `الموسم ${n.s}، الحلقة ${n.e}: تُعرض`} في <bdi>${dateAr(n.date)}</bdi> حسب <bdi dir="ltr">TMDB</bdi>، والموعد قابل للتغيير.`, n.e === 1 ? 'يبدأ اليوم' : 'تُعرض اليوم')}</section>`)(nextEp(f)) : ''}
${isTv(f) && !pv ? `<div id="tvx">${tvxHTML(f, null)}</div>` : ''}${whereSec(f)}<div id="wslot" data-k="${keyOf(f)}">${worldHTML(f)}</div>
${(m.directors?.length || m.cast?.length) ? `<section class="sec"><h3>الطاقم</h3><p class="people">${m.directors?.length ? `<b>${f.kind === 'tv' ? 'صنّاع المسلسل' : 'الإخراج'}:</b> <bdi dir="ltr">${m.directors.map(esc).join(', ')}</bdi><br>` : ''}${m.cast?.length ? `<b>التمثيل:</b> <bdi dir="ltr">${m.cast.map(esc).join(', ')}</bdi>` : ''}</p></section>` : ''}
${linksSec(f)}`; }
// ---------- بطاقة المسلسل (E106): «سأشاهده» و«أشاهده» (E119: تشاهده الآن ولم تخرم حلقة بعد، لما عُرض منه شيء) قبل أن تبدأه، و«شاهدته من قبل/شاهدت كل ما عُرض» بتأكيد (لما شاهدته قبل أن يكون هنا: يصل Trakt
// بتواريخ عرضها لا بتاريخ اليوم). ثم «حلقتك التالية» بصورتها واسمها وزرّها، وقسم «الحلقات»: المواسم، وكل حلقة بموعدها ومدتها وتقييمها، تُعلَّم وحدها
// أو الموسم كله، وتنفتح فتظهر صورها كلها من TMDB (تكبر بلمسة) وملخصها ورابطها. وتعليم حلقة قبلها حلقات معروضة بلا علامة يسأل عنها في مكانه
const TX = { id: null, s: null, open: null, ask: null, all: null };
function tvActs(f) { const p = tvProg(f), left = p.aired - p.seen, v = P.films[f.id];
  return `<div class="sh-acts tv-acts">${p.seen || p.state === 'done' ? '' : `<button class="btn sec nx" data-act="set" data-v="next" aria-pressed="${v === 'next'}">${ic('mark')}سأشاهده</button>${p.aired || airedTv(f) ? `<button class="btn sec now" data-act="set" data-v="now" aria-pressed="${v === 'now'}">${ic('play')}أشاهده</button>` : ''}`}
${left > 0 ? (TX.all === f.id ? `<p class="tv-conf" role="group" aria-label="تأكيد">تعلّم ${nEps(left)} مشاهَدة؟ <button class="btn pri" data-act="tv-all-yes">نعم، شاهدتها</button><button class="btn sec" data-act="tv-all-no">لا</button></p>`
  : `<button class="btn sec" data-act="tv-all">${ic('check')}${p.seen ? 'شاهدت كل ما عُرض' : 'شاهدته من قبل'}</button>`) : ''}</div>`; }
const ovHTML = ep => ep?.overviewAr ? `<p class="ov">${ar(ep.overviewAr)}</p>` : ep?.overviewEn ? `<p class="ov en" dir="ltr" lang="en">${esc(ep.overviewEn)}</p><p class="note">الملخص بالإنجليزية، والترجمة قيد الإعداد.</p>` : '';
const whenEp = ep => !ep?.date ? 'لم يُحدَّد موعدها' : ep.date > today ? `تُعرض بعد ${nDays(daysTo(ep.date))}، ${dateAr(ep.date)}` : dateAr(ep.date);
function tvNextHTML(f, file) { const p = tvProg(f), all = (f.sa || []).filter(x => x[2] > 0).length > 1 ? `، و${p.seen} من ${p.aired} معروضة كلها` : '';
  if (p.state === 'done' && !p.seen) return `<section class="sec tn"><h3>أكملته</h3><p>علّمته مشاهَداً كله، وحلقاته تظهر بعد تحديث الموقع القادم.</p></section>`;
  if (p.state === 'done') return `<section class="sec tn"><h3>أكملته</h3><p>شاهدت ${nEps(p.seen)}${p.missed ? `، وفاتتك ${nEps(p.missed)} قبل آخر ما شاهدت (بلا علامة في «الحلقات»)` : ''}.</p></section>`;
  if (p.state === 'caught') return `<section class="sec tn"><h3>لحقت عليه</h3><p>شاهدت كل ما عُرض منه بعد آخر حلقة علّمتها${p.missed ? `، وفاتتك ${nEps(p.missed)} قبلها` : ''}.${f.next ? ' وموعد القادم تحته.' : ''}</p></section>`;
  if (!p.aired) return '';
  const [s, e] = p.next || [p.season, (f.sa || []).find(x => x[0] === p.season)?.[3] || 1];
  const ep = epOf(file, s, e), row = (f.sa || []).find(x => x[0] === s), seenS = Object.keys(epsOf(f.id)).filter(k => k.startsWith(s + '-')).length;
  const img = ep?.still && !(f.adult && covered(f.id)) ? `<button type="button" class="tn-i" data-zoom="${IMG}original${ep.still}" data-zoom-title="${esc(`${f.title}: ${epName(s, e)}`)}" aria-label="كبّر صورة الحلقة"><img alt="" decoding="async" src="${IMG}w300${ep.still}" srcset="${IMG}w300${ep.still} 300w, ${IMG}w780${ep.still} 780w" sizes="(max-width:560px) 92vw, 300px"></button>` : '<span class="tn-i ph" aria-hidden="true"></span>';
  const ov = ep && (ep.overviewAr || ep.overviewEn) ? `<div class="tn-ov shield" data-act="unshield" title="المسه للكشف">${ovHTML(ep)}<span class="lbl">الملخص مخفي لتفادي الحرق. المسه للكشف.</span></div>` : '';
  return `<section class="sec tn"><h3>${p.seen || p.state === 'watching' ? 'حلقتك التالية' : 'ابدأ من أوله'}</h3><div class="tn-b">${img}<div class="tn-t"><b>الموسم ${s} · الحلقة ${e}</b>${epTitle(ep) ? `<span class="tn-n">${epTitle(ep)}</span>` : file ? '' : '<span class="tn-n sk" aria-hidden="true"></span>'}
<small>${[ep ? whenEp(ep) : '', ep?.runtime ? rt(ep.runtime) : '', ep?.rating ? `<span class="rate">★ <bdi dir="ltr">${ep.rating.toFixed(1)}</bdi></span>` : ''].filter(Boolean).join(' · ')}</small>${ov}</div></div>
<div class="tn-a"><button class="btn pri" data-act="punch" data-id="${f.id}">${ic('plus')}${p.seen ? 'شاهدتها' : 'شاهدت الحلقة الأولى'}</button>${tvItem(f, true) ? recapBtn(f.id) : ''}${p.seen && row ? `<span class="tn-p">شاهدت ${seenS} من ${row[1]} في الموسم ${s}${all}</span>` : ''}</div></section>`; }
// الحلقات: تبويب لكل موسم (والخاصة آخراً، لا تدخل العدّ)، والموسم المختار يبقى ما دامت البطاقة مفتوحة
function tvxHTML(f, file) { if (!file) return `<section class="sec tvx"><h3>الحلقات</h3><p class="tvx-load"${(f.sa || []).length ? ' aria-busy="true"' : ''}>${(f.sa || []).length ? 'تُحمَّل الحلقات…' : airedTv(f) ? 'حلقاته لم تُبنَ بعد، وتظهر بعد تحديث الموقع القادم.' : 'لم تُعلن حلقاته بعد.'}</p></section>`;
  const p = tvProg(f), ss = file.seasons, e0 = epsOf(f.id); if (TX.id !== f.id) Object.assign(TX, { id: f.id, s: null, open: null, ask: null, all: null });
  const cur = ss.find(x => x.n === TX.s) || ss.find(x => x.n === p.season) || ss[0]; TX.s = cur.n;
  const done = x => x.episodes.filter(e => e0[`${x.n}-${e.n}`]).length, airedOf = x => x.episodes.filter(e => e.date && e.date <= today).length;
  const tabs = ss.length > 1 ? `<div class="sstabs" role="tablist" aria-label="المواسم" data-drag>${ss.map(x => { const d = done(x), a = airedOf(x), full = x.n && a && d >= a;
    return `<button type="button" role="tab" data-act="tv-s" data-s="${x.n}" aria-selected="${x === cur}"${full ? ' class="full"' : ''}>${x.n ? `الموسم ${x.n}` : 'خاصة'}<small>${full ? ic('check') : !a ? 'قادم' : `${d}/${x.episodes.length}`}</small></button>`; }).join('')}</div>` : '';
  const airedC = airedOf(cur), allOn = airedC && cur.episodes.filter(e => e.date && e.date <= today).every(e => e0[`${cur.n}-${e.n}`]);
  const y = cur.episodes.find(e => e.date)?.date?.slice(0, 4), nx = p.next ? p.next.join('-') : '';
  const rows = cur.episodes.map(ep => { const k = `${cur.n}-${ep.n}`, on = !!e0[k], fut = !ep.date || ep.date > today, op = TX.open === k;
    return `<li class="er${on ? ' done' : ''}${k === nx ? ' nx' : ''}${fut ? ' fut' : ''}" data-k="${k}"><span class="en" aria-hidden="true">${ep.n}</span>
<button type="button" class="eb" data-act="tv-open" data-k="${k}" aria-expanded="${op}"><span class="et">${epTitle(ep) || `الحلقة ${ep.n}`}</span>${ep.nameAr && ep.name ? `<span class="ee" dir="ltr">${esc(ep.name)}</span>` : ''}
<span class="em">${[whenEp(ep), ep.runtime ? rt(ep.runtime) : '', ep.rating && !fut ? `★ <bdi dir="ltr">${ep.rating.toFixed(1)}</bdi>` : ''].filter(Boolean).join(' · ')}</span>${ep.still && !op && !(f.adult && covered(f.id)) ? `<img class="ei" loading="lazy" decoding="async" alt="" src="${IMG}w185${ep.still}">` : ''}</button>
${fut ? '<span class="ek-none"></span>' : `<button type="button" class="ek" data-act="tv-ep" data-k="${k}" aria-pressed="${on}" aria-label="${on ? `شاهدت ${epName(cur.n, ep.n)}. المس لإزالة العلامة` : `شاهدت ${epName(cur.n, ep.n)}`}">${ic('check')}</button>`}
${TX.ask?.k === k ? `<p class="ask-b" role="group" aria-label="ما قبلها">قبلها ${nEps(TX.ask.before.length)} معروضة بلا علامة. <button class="btn pri" data-act="tv-before">علّمها معها</button><button class="btn sec" data-act="tv-ask-no">هذه وحدها</button></p>` : ''}
${op ? `<div class="ed">${galHTML(f, cur.n, ep)}<div>${ovHTML(ep) || '<p class="note">لا ملخص لهذه الحلقة في المصدر.</p>'}<p class="note"><a href="https://www.themoviedb.org/tv/${f.tmdb}/season/${cur.n}/episode/${ep.n}" target="_blank" rel="noopener">صفحة الحلقة في <bdi dir="ltr">TMDB</bdi></a></p></div></div>` : ''}</li>`; }).join('');
  return `<section class="sec tvx"><h3>الحلقات<small>${p.aired ? `شاهدت ${p.seen} من ${p.aired} معروضة` : ''}${p.total > p.aired ? `، و${nEps(p.total - p.aired)} لم تُعرض` : ''}</small></h3>${tabs}
<div class="ssbar"><span>${cur.n ? `الموسم ${cur.n}` : 'حلقات خاصة خارج ترقيم المواسم'}${cur.name ? `: <bdi dir="ltr">${esc(cur.name)}</bdi>` : ''} · ${nEps(cur.episodes.length)}${y ? ` · <bdi>${y}</bdi>` : ''}</span>${cur.n && airedC ? `<button type="button" class="btn sec" data-act="tv-season">${allOn ? 'ألغِ تعليم الموسم' : 'علّم الموسم كله'}</button>` : ''}</div>
<ol class="eps">${rows}</ol>${trTvHTML(f, file)}</section>`; }
// «ترجم لي حلقاته» (E110): ملخصات الحلقات تُترجم وحدها مع الوقت (الترجمة التلقائية المجدولة)، والطلب يقدّم هذا المسلسل على غيره. يصل المترجم عبر فرع
// requests في المستودع (/api/anime-ask بكلمة سر «أضف فيلماً»، tv)، ولا يُرسل من سجلّك شيء: رقم المسلسل واسمه (وعمل +18 برقمه وحده)
const ASKF = 'films.ask', askedTv = () => { try { return JSON.parse(localStorage.getItem(ASKF) || '{}') || {}; } catch { return {}; } };
function trTvHTML(f, file) { const all = file.seasons.flatMap(x => x.episodes.filter(e => e.overviewEn)), n = all.filter(e => !e.overviewAr).length, m = askedTv();
  if (!n) { if (m[f.id]) { delete m[f.id]; try { localStorage.setItem(ASKF, JSON.stringify(m)); } catch {} } return ''; }
  const left = n === all.length ? 'ملخصات حلقاته بالإنجليزية بعد' : n === 1 ? 'ملخص حلقة واحدة من حلقاته بالإنجليزية بعد' : `ملخصات بعض حلقاته بالإنجليزية بعد (${nEps(n)})`;
  return `<div class="tr-tv" data-id="${f.id}"><p class="note">${left}، و${n === 1 ? 'يُترجم وحده' : 'تُترجم وحدها'} مع الوقت.</p>${m[f.id]
    ? `<p class="tr-ok">${ic('check')}<span>وصل طلبك: تُترجم حلقاته قبل غيرها في الترجمة التلقائية القادمة، وتظهر بالعربية بعد تحديث الموقع اليومي.</span></p>`
    : `<div class="tr-act"><button type="button" class="btn sec" data-act="tv-tr">ترجم لي حلقاته</button></div>`}</div>`; }
async function askTv(f, box) { const act = box.querySelector('.tr-act'), pw = act.querySelector('input')?.value || pass();
  if (!pw) { act.innerHTML = `<label class="pass-wrap">كلمة سر «أضف فيلماً» مرة في هذا المتصفح<input type="password" autocomplete="current-password"></label><button type="button" class="btn sec" data-act="tv-tr">أرسل الطلب</button>`; act.querySelector('input').focus(); return; }
  const b = act.querySelector('[data-act=tv-tr]'), label = b.textContent; b.disabled = true; b.textContent = 'يُرسل الطلب…';
  try { const r = await fetch('/api/anime-ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw, tv: f.tmdb, what: 'eps', ...(f.adult ? { ad: 1 } : { title: f.title }) }) }), j = await r.json().catch(() => ({}));
    if (r.status === 401) { denied(); throw new Error('كلمة السر غير صحيحة.'); }
    if (r.status === 404 || r.status === 405) throw new Error('الطلب يعمل من نسخة الموقع على Netlify فقط.');
    if (!r.ok) throw new Error(j.error || 'تعذّر إرسال الطلب الآن. حاول بعد قليل.');
    try { localStorage.setItem(PASS, pw); const m = askedTv(); m[f.id] = Date.now(); localStorage.setItem(ASKF, JSON.stringify(m)); } catch {}
    drawTv(f); }
  catch (e) { b.disabled = false; b.textContent = label; toast(e instanceof TypeError ? 'تعذّر الاتصال. تأكد من الإنترنت وحاول ثانية.' : e.message); } }
// تحديث أجزاء بطاقة المسلسل المفتوحة في مكانها، بلا إعادة رسم البطاقة كلها (فلا يقفز موضع القراءة)
async function drawTv(f) { const file = await getEps(f.id); if (openId !== f.id) return;
  const a = $('#tvacts'), n = $('#tvnext'), x = $('#tvx'); if (a) a.innerHTML = tvActs(f); if (n) n.innerHTML = tvNextHTML(f, file); if (x) x.innerHTML = tvxHTML(f, file); wantStills(f); }
// صور الحلقة المفتوحة كلها من TMDB (/api/stills، دالة anime-stills نفسها)، كما في «أنمياتي» (E105)
const STILLS = new Map();
function galHTML(f, s, ep) { const v = STILLS.get(`${f.tmdb}/${s}/${ep.n}`), more = Array.isArray(v) ? v : null, first = ep.still && (more?.find(x => x[0] === ep.still) || [ep.still]);
  const all = [...(first ? [first] : []), ...(more || []).filter(x => x[0] !== ep.still)], n = all.length; if (!n || (f.adult && covered(f.id))) return '';
  const name = esc(`${f.title}: ${epName(s, ep.n)}`), tile = (x, i) => `<button type="button" class="${i ? 'xgs' : 'xgm'}" data-zoom="${IMG}original${x[0]}" data-zoom-title="${name}" aria-label="${n > 1 ? `كبّر الصورة ${i + 1} من ${n}` : 'كبّر صورة الحلقة'}"${x[1] ? ` style="--r:${x[1]}/${x[2]}"` : ''}><img ${i ? 'loading="lazy" ' : ''}decoding="async" alt="" src="${IMG}${i ? 'w185' : 'w300'}${x[0]}"${i ? '' : ` srcset="${IMG}w300${x[0]} 300w, ${IMG}w780${x[0]} 780w" sizes="(max-width:560px) 92vw, 300px"`}></button>`;
  const note = !more ? '' : n > 1 ? `${n === 2 ? 'صورتان' : n <= 10 ? n + ' صور' : n + ' صورة'} للحلقة من <bdi dir="ltr">TMDB</bdi>، تكبر بلمسة` : 'لا صور أخرى لهذه الحلقة في <bdi dir="ltr">TMDB</bdi>';
  return `<div class="xg" data-zoom-set>${tile(all[0], 0)}${n > 1 ? `<div class="xgt">${all.slice(1).map((x, i) => tile(x, i + 1)).join('')}</div>` : ''}${note ? `<p class="note">${note}</p>` : ''}</div>`; }
function wantStills(f, retry) { const k = TX.id === f.id && TX.open; if (!k) return; const [s, e] = k.split('-').map(Number), key = `${f.tmdb}/${s}/${e}`, v = STILLS.get(key);
  if (v === 'x' && retry) STILLS.delete(key); else if (STILLS.has(key)) return; STILLS.set(key, 'wait');
  fetch(`/api/stills?tv=${f.tmdb}&s=${s}&e=${e}`).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .then(j => { const seen = new Set(); STILLS.set(key, (Array.isArray(j?.st) ? j.st : []).filter(x => Array.isArray(x) && /^\/[\w-]+\.(?:jpe?g|png|webp)$/.test(x[0]) && !seen.has(x[0]) && seen.add(x[0])).map(x => +x[1] > 0 && +x[2] > 0 ? [x[0], +x[1], +x[2]] : [x[0]])); }, () => STILLS.set(key, 'x'))
    .then(async () => { if (openId !== f.id || TX.open !== k) return; const ed = $(`#tvx .er[data-k="${k}"] .ed`), file = await getEps(f.id), ep = epOf(file, s, e); if (!ed || !ep) return;
      const g = galHTML(f, s, ep), old = ed.querySelector('.xg'); if (!g) return; if (!old) { ed.insertAdjacentHTML('afterbegin', g); return; }
      const t = document.createElement('div'); t.innerHTML = g; for (const x of old.querySelectorAll('.xgt, .note')) x.remove(); for (const x of [...t.firstElementChild.children].slice(1)) old.append(x); }); }
async function openFilm(id, push = true) { const f = D.byId.get(id); if (!f) return; if (push && sheet.open && openId === id) return;   // البطاقة نفسها
  const from = push && sheet.open ? FS.leave() : null; reopen(); openId = id; if (isTv(f) && TX.id !== id) Object.assign(TX, { id, s: null, open: null, ask: null, all: null });
  markEl($('#sheet-body'), id, f.adult); $('#sheet-body').innerHTML = await sheetHTML(f); $('#sheet-body').scrollTop = 0; if (f.fresh && !D.wworks[id]?.q) liveWorlds(f); if (isTv(f)) drawTv(f);
  if (!sheet.open) { sheet.showModal(); $('#sheet-body').scrollTop = 0;   // بعد العرض: المتصفح يعيد للنافذة موضع تمرير البطاقة السابقة حين تُعرض، وتصفيره وهي مخفية لا يؤثر
    if (!calm) sheet.animate(innerWidth <= 640 ? { transform: ['translateY(6%)', 'none'], opacity: [0, 1] } : { transform: ['scale(.97)', 'none'], opacity: [0, 1] }, { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  } if (push) FS.open({ film: id }, '#' + id, from); else if (!FS.depth()) FS.swap({ film: id }, '#' + id); else FS.sync(); }   // من رابط مباشر: أول بطاقة في الستاك
const redrawSheet = () => { if (!sheet.open) return; if (openId) openFilm(openId, false); else if (pvOpen) openPreview(pvOpen.tmdb, pvOpen.kind, null, false); };
// × يغلق البطاقات كلها (الستاك كله)، وfromPop: السجل رجع إلى ما قبلها فتُغلق وحدها
// إغلاق جارٍ تلغيه بطاقة تُفتح قبل أن ينتهي (وإلا أغلقها مؤقّته الاحتياطي بعد أن فُتحت)
let closeTok = 0, closeAnim = null; const reopen = () => { closeTok++; if (closeAnim) { closeAnim.cancel(); closeAnim = null; } };
function closeFilm(fromPop) { if (!sheet.open) return; if (!fromPop) return FS.closeAll(); openId = null; pvOpen = null; const tok = ++closeTok, done = () => { if (tok === closeTok && sheet.open) { closeAnim = null; sheet.close(); } };
  if (calm) done(); else { const a = closeAnim = sheet.animate({ opacity: [1, 0], transform: ['none', innerWidth <= 640 ? 'translateY(5%)' : 'scale(.98)'] }, { duration: 160, easing: 'ease-in' }); a.onfinish = done; setTimeout(done, 300); }
  if (location.hash && D.byId.has(location.hash.slice(1)) && !history.state?.film) history.replaceState(null, '', location.pathname + location.search); }
const FS = cardStack({ key: 'film', body: $('#sheet-body'), btn: $('#sheet .sback'), isOpen: () => sheet.open, close: () => closeFilm(true),
  title: () => $('#sheet-body h2')?.textContent.trim() || '',
  show: async (s, y) => { if (s.film === 'preview') await openPreview(s.pv.tmdb, s.pv.kind, null, false); else if (D.byId.has(s.film)) await openFilm(s.film, false); else return closeFilm(true); $('#sheet-body').scrollTop = y; } });
// الرجوع (زر المتصفح وإيماءة الجوال) يعيد البطاقة التي قبلها، وEsc مثله خطوةً خطوة، و× والنقر خارج البطاقة يغلقانها كلها
addEventListener('popstate', () => { const id = location.hash.slice(1); if (id && !history.state?.film && D.byId.has(id)) { if (!mine(D.byId.get(id))) { location.href = OTHER.href + '#' + id; return; } return openFilm(id, false); } FS.pop(); });   // ورابط عمل مكانه البوابة الأخرى إليها (E116)
sheet.addEventListener('cancel', e => { e.preventDefault(); FS.back(); });
sheet.addEventListener('click', e => { if (e.target === sheet) closeFilm(); });
addDlg.addEventListener('click', e => { if (e.target === addDlg) addDlg.close(); });

// ---------- تقييمك للفيلم من 5 بأنصاف النجوم (E122، site/rate.js): يُسأل عنه حين تضغط «شاهدته» على فيلم، ويُغيَّر من زره في بطاقته.
// في السجل P.rate[mرقم] = { r: 1..10، d: يوم المشاهدة }، ويُرسل مع حاله إلى محور الأفلام، ويحمله ملف الاستيراد إلى Letterboxd (Rating وWatchedDate)
const canRate = f => f && f.kind === 'movie' && st(f.id) === 'watched';
const myRate = f => canRate(f) ? rateChip(P.rate?.[f.id]?.r || 0, `data-act="rate" data-id="${f.id}"`) : '';
function drawMyRate(id) { const f = D.byId.get(id) || D.pool?.get(id); for (const el of $$(`[data-myrate="${id}"]`)) el.innerHTML = myRate(f); }
function askRate(id, auto) { const f = D.byId.get(id) || D.pool?.get(id); if (!canRate(f) || (auto && !rateAuto())) return; const o = P.rate?.[id] || {};
  rateAsk({ title: f.title, r: o.r || 0, d: o.d || '', save: v => setRate(id, v) }); }
function setRate(id, v, quiet) { const r = Math.max(0, Math.min(10, (v?.r || 0) | 0)), d = /^\d{4}-\d{2}-\d{2}$/.test(v?.d || '') ? v.d : '';
  if (r || d) (P.rate ||= {})[id] = { ...(r ? { r } : {}), ...(d ? { d } : {}) }; else if (P.rate) delete P.rate[id];
  if (quiet) return; touched(id); save(); accMark(id, { s: st(id) || null, r, d }); drawMyRate(id); }
// «اقرأ ملخصه»: الفيلم في سلسلة لم تكتمل (E121)
const filmRecap = f => { const r = f.tmdb ? recapOf('m' + f.tmdb) : null; return r ? recapBtn(r.key, 'اقرأ ملخصه', r.at) : ''; };
function setStatus(id, v) { const cur = st(id); if (cur === v) delete P.films[id]; else P.films[id] = v; if (st(id) === 'now') (P.lw ||= {})[id] = Date.now();   // «أشاهده»: أحدث ما تشاهده، فإليه «حلقتك التالية» والبوصلة
  const unrate = cur === 'watched' && st(id) !== 'watched' && P.rate?.[id]; if (unrate) delete P.rate[id];   // لم تعد شاهدته: لا تقييم (E122)
  touched(id); save(); accMark(id, { s: st(id) || null, ...(unrate ? { r: 0, d: '' } : {}) }); moodChips(); drawMyRate(id);
  if (st(id) === 'watched') askRate(id, true);
  { const f = D.byId.get(id); if (isTv(f)) { tvRedraw(f); return; } }
  const el = document.getElementById('f-' + id); if (el) { el.classList.add('stamping'); el.classList.toggle('watched', st(id) === 'watched'); el.classList.toggle('next', st(id) === 'next'); $('.seen', el).setAttribute('aria-pressed', st(id) === 'watched'); setTimeout(() => el.classList.remove('stamping'), 400); }
  if (openId === id) $$('.sh-acts [data-act=set]').forEach(b => b.setAttribute('aria-pressed', st(id) === b.dataset.v));
  if (ui.view === 'series') $('#series').innerHTML = seriesHTML();
  const f = D.byId.get(id); if (el && !el.hidden && f && !match(f) && !calm) { el.classList.add('leaving'); setTimeout(() => { el.classList.remove('leaving'); apply(false); }, 850); } else apply(false); }

// ---------- Letterboxd (E86): يومياتك فيه تصل هنا وحدها، وما تعلّمه هنا يُجهَّز لك في ملف استيراد ترفعه إليه بنفسك
// (Letterboxd لا يسمح لأي موقع أن يكتب في حسابك). الخادم (/api/accounts) يقرأ يومياتك العامة ويحفظ ما يعرفه Letterboxd، فلا يُعاد في ملف
const LB = { msg: '', imp: null };
// أعمال +18 (موسومة للبالغين في TMDB) لا تدخل الملف ولا عدّه في أي حال: Letterboxd يرفض استيرادها («marked as adult content and was not imported»)،
// فلا فائدة من ظهور أسمائها في ملفك وصفحة الاستيراد، والفلتر قائم لا تظهر في عدّاد
// وما قيّمته هنا ولا يعرف Letterboxd تقييمك له (lb.r: ما في يومياتك هناك وما نزّلته في ملف، E122) يعود في الملف بتقييمه
const lbPending = () => { const lb = accState().lb, known = new Set(lb?.known || []), wl = new Set(lb?.wl || []), lr = lb?.r || {}, o = { watched: [], next: [] };
  for (const [k, v] of Object.entries(P.films)) { const m = /^m(\d+)$/.exec(k); if (!m || D.pool.get(k)?.adult) continue; const rr = P.rate?.[k]?.r || 0;
    if (v === 'watched' && (!known.has(+m[1]) || (rr && +lr[m[1]] !== rr))) o.watched.push(+m[1]); if (v === 'next' && !wl.has(+m[1]) && !known.has(+m[1])) o.next.push(+m[1]); }
  return o; };
function lbxHTML() { const st = accState(), l = st.links?.letterboxd, on = !!l?.on, pend = on ? lbPending() : null, user = l?.user || '';
  const passF = st.pass || !accPass() ? `<form class="lbx-pass"><label>كلمة سر الموقع مرة واحدة في هذا المتصفح (نفسها في «أضف فيلماً»)<input type="password" autocomplete="current-password" required></label><button class="btn pri" type="submit">تم</button></form>` : '';
  const err = on && l.err ? `<p class="msg">${l.err === 'gone' ? 'لم تعد صفحتك في Letterboxd بهذا الاسم: افصله واربطه باسمك الجديد.' : 'تعذّر الوصول إلى يومياتك في آخر قراءة، ويُعاد وحده.'}</p>` : '';
  const file = (k, n, label, open, href) => `<div class="lbx-row lbx-due"><p><b>${n ? nFilms(n) : 'لا شيء'}</b> ${label}</p>${n ? `<button class="btn pri" data-act="lbx-file" data-k="${k}">نزّل الملف</button>` : ''}<a class="btn sec" href="${href}" target="_blank" rel="noopener">${open}</a></div>`;
  return `<h2 id="lbx-h"><bdi dir="ltr">Letterboxd</bdi></h2>
    <p class="hint">ما تسجّله في يومياتك هناك (Log بتاريخ مشاهدة) يصير هنا «شاهدته» وحده، وتقييمك فيه يصير تقييمك هنا، أما علامة «شاهدته» بلا تسجيل فلا يعطيها Letterboxd لأي موقع. ولا يسمح لأي موقع أن يكتب في حسابك، فما تعلّمه هنا يُجهَّز لك في ملف ترفعه إليه بضغطتين، ومعه تقييمك ويوم مشاهدتك إن اخترت «شاهدته اليوم» فيدخل يومياتك.</p>
    ${passF || (on ? `<p class="lbx-on">مربوط بصفحتك <bdi dir="ltr">letterboxd.com/${esc(user)}</bdi> ✓${l.at ? ` · آخر قراءة ${ago(l.at)}` : ''}</p>${err}
      <div class="lbx-row lbx-old"><p><b>سجلّك كله هناك</b>: صفحة Watched وقائمة المشاهدة وتقييماتك القديمة ويوم كل مشاهدة في يومياتك لا يعطيها Letterboxd لأي موقع إلا في ملف «تصدير بياناتك». نزّله من إعداداته (تبويب <bdi dir="ltr">Data</bdi>، من متصفح الكمبيوتر)، ثم اختره هنا كما نزل. وما قيّمته هنا يبقى تقييمك.</p>
        <a class="btn sec" href="https://letterboxd.com/settings/data/" target="_blank" rel="noopener">افتح صفحة التصدير</a>${LB.imp ? `<p class="lbx-imp" role="status">${esc(LB.imp)}</p>` : '<label class="btn pri lbx-pick">اختر الملف<input type="file" class="lbx-file-in" accept=".zip,.csv,application/zip,text/csv"></label>'}</div>
      ${file('watched', pend.watched.length, 'مما شاهدته أو قيّمته هنا ولم يصل Letterboxd', 'افتح صفحة الاستيراد', 'https://letterboxd.com/import/')}
      ${file('next', pend.next.length, 'مما في «سأشاهده» هنا وليس في قائمة المشاهدة هناك', 'افتح قائمة المشاهدة', `https://letterboxd.com/${encodeURIComponent(user)}/watchlist/`)}
      <p class="hint">بعد أن تنزّل الملف: افتح الصفحة، اختر الملف، ثم «Import». وما في الملف لا يعود في الملف التالي. وأفلام دليلَي <bdi dir="ltr">DC</bdi> ومارفل تدخله أيضاً، وما تعلّمه منها هنا أو في يومياتك يظهر فيهما.</p>
      <div class="acts"><button class="btn sec" data-act="lbx-sync"${st.busy ? ' disabled' : ''}>${st.busy ? 'يقرأ…' : 'اقرأ يومياتي الآن'}</button><button class="btn sec" data-act="lbx-unlink">افصل</button></div>`
    : `<form class="lbx-link"><label>اسمك في Letterboxd، أو رابط صفحتك<input dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="letterboxd.com/…" required></label><button class="btn pri" type="submit">اربط</button></form>`)}
    ${LB.msg ? `<p class="msg" role="alert">${LB.msg}</p>` : ''}${st.err ? `<p class="msg">${esc(st.err)}</p>` : ''}`; }
function drawLbx() { const b = $('#lbx-body'); if (b) b.innerHTML = lbxHTML(); }
function openLbx() { LB.msg = ''; drawLbx(); const d = $('#lbx'); if (!d.open) d.showModal(); if (accPass()) accLinks().then(() => { drawLbx(); accSync(); }); }   // رُبط من جهاز آخر؟ تبدأ المزامنة الآن
// ملف الاستيراد بصيغة Letterboxd: رقم الفيلم في TMDB يطابقه تماماً، والاسم والسنة للقراءة (letterboxd.com/about/importing-data)
// وفي ملف «شاهدته» تقييمك (Rating من نصف نجمة إلى 5) ويوم مشاهدته (WatchedDate، فيدخل يومياتك) لما لم يعرفه Letterboxd بعد (E122)
function lbxFile(k) { const ids = lbPending()[k], q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, known = new Set(accState().lb?.known || []), W = k !== 'next';
  const rows = ids.map(id => { const f = D.byId.get('m' + id) || D.pool?.get('m' + id), x = W ? P.rate?.['m' + id] : null; return [id, q(f?.title || ''), f?.year || '', ...(W ? [x?.r ? rateNum(x.r) : '', x?.d && !known.has(id) ? x.d : ''] : [])].join(','); });
  const rates = W ? Object.fromEntries(ids.map(id => [id, P.rate?.['m' + id]?.r || 0]).filter(([, r]) => r)) : {};
  const u = URL.createObjectURL(new Blob([(W ? 'tmdbID,Title,Year,Rating,WatchedDate' : 'tmdbID,Title,Year') + '\n' + rows.join('\n') + '\n'], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: u, download: `letterboxd-${k === 'next' ? 'watchlist' : 'watched'}-${new Date().toISOString().slice(0, 10)}.csv` }).click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  accSent(k, ids, rates).then(() => { LB.msg = `نزل ملف فيه ${nFilms(ids.length)}. ارفعه من صفحة ${k === 'next' ? 'قائمة المشاهدة' : 'الاستيراد'} في Letterboxd.`; drawLbx(); }, e => { LB.msg = esc(e.message); drawLbx(); }); }
// ما وصل من يومياتك في Letterboxd: يصير «شاهدته» هنا ولا يُعاد إرساله. ومن Trakt (E87) للمسلسلات (tرقم): ما اكتمل هناك «شاهدته»،
// وقائمة المشاهدة «سأشاهده» (لا تنزل بمسلسل شاهدته)، والخروج منها يخرجه من «سأشاهده» وحدها
// ومن دليلَي DC ومارفل (E90) أفلامهما بحالها: «سأشاهده» لا ينزل بـ«شاهدته»، ولا تنتقل منهما إزالة أكثر من ثلاثة أفلام دفعة واحدة
// tkNew: مسلسلات وصلت من مكتبة Trakt للتو (tkFresh) وقيل ذلك في إشعارها: حلقاتها التي تصل بعدها لا يُنبَّه لها مرة ثانية (quiet)
const tkNew = new Set();
function accApply(changes) { let n = 0, tv = 0, quiet = 0, lw = false, tk = 0; const gs = [], gone = [], rated = [];
  for (const c of changes) { const cur = st(c.id);
    if (/^t\d+$/.test(c.id)) { const f = D.pool.get(c.id); let n = 0;
      if (f) { const keys = new Set(f.sa?.length ? airedKeys(f) : []); n += markEps(f, (c.e || []).filter(k => /^\d+-\d+$/.test(k)), true, true).length + markEps(f, (c.x || []).filter(k => /^\d+-\d+$/.test(k)), false, true).length;
        if (c.done && keys.size) n += markEps(f, [...keys], true, true).length;
        if (c.w > ((P.lw ||= {})[c.id] || 0) && Object.keys(epsOf(c.id)).length) { P.lw[c.id] = c.w; lw = true; } }   // آخر مشاهدة منه في Trakt (E108): تُحفظ ولا يُنبَّه لها
      else if (c.done && cur !== 'watched') { P.films[c.id] = 'watched'; n++; }   // مسلسل لم يصل البناء بعد: حاله كله كما كان
      // l: 1 «سأشاهده» (قائمة المشاهدة)، و2 «أشاهده» بلا حلقة (E119)، و0 خرج منها. وما فيه حلقات حاله منها
      const seen = Object.keys(epsOf(c.id)).length, to = (c.l === 1 || c.l === 2) && !seen && cur !== 'watched' ? (c.l === 2 ? 'now' : 'next') : c.l === 0 && (cur === 'next' || cur === 'now') ? null : P.films[c.id] || '';
      if ((to || '') !== (P.films[c.id] || '')) { if (to) P.films[c.id] = to; else delete P.films[c.id]; n++; }
      if (n) { if (tkNew.delete(c.id)) quiet++; else tv++; } continue; }
    if ('r' in c && /^m\d+$/.test(c.id)) { const o = P.rate?.[c.id] || {}, r = +c.r || 0, d = c.d || ''; if ((o.r || 0) !== r || (o.d || '') !== d) { setRate(c.id, { r, d }, true); rated.push(c.id); } }   // تقييمك (E122)
    if (c.s ? cur === c.s : !cur) continue;
    if (c.src === 'dc' || c.src === 'marvel') { if (c.s === 'next' && cur === 'watched') continue; (c.s ? gs : gone).push(c); continue; }
    if (c.s) P.films[c.id] = c.s; else delete P.films[c.id]; if (c.src === 'trakt') tk++; else n++; }   // أفلامك في Trakt (E124)
  for (const c of [...gs, ...(gone.length <= 3 ? gone : [])]) if (c.s) P.films[c.id] = c.s; else delete P.films[c.id];
  const g = gs.length + (gone.length <= 3 ? gone.length : 0), from = [...new Set([...gs, ...gone].map(c => c.src === 'dc' ? 'دليل DC' : 'دليل مارفل'))].join(' و');
  if (rated.length) { save(); for (const id of rated) drawMyRate(id); }
  if (!n && !tv && !g && !quiet && !tk) { if (lw) { save(); if (hall === 'tv') { apply(false); drawHero(); } } if (rated.length && !n) toast(rated.length === 1 ? 'وصل تقييمك لفيلم' : `وصل تقييمك لـ${nFilms(rated.length)}`); return; } save(); renderGrid(); moodChips(); if (ui.view === 'series') $('#series').innerHTML = seriesHTML();
  const say = [n ? `وصل من يومياتك في Letterboxd: ${nFilms(n)}` : '', tk ? `وصل من سجلك في Trakt: ${nFilms(tk)}` : '', g ? `وصل من ${from}: ${nFilms(g)}` : '', tv ? `وصل من Trakt تحديث ${tv === 1 ? 'مسلسل واحد' : tv === 2 ? 'مسلسلين' : tv <= 10 ? tv + ' مسلسلات' : tv + ' مسلسلاً'}` : ''].filter(Boolean).join('، و');
  if (say) toast(say); }
// ---------- Trakt للمسلسلات (E87، E106): يُربط مرة من أي بوابة (موافقة في صفحة Trakt ثم الرجوع إلى هنا)، فتتزامن حلقات مسلسلات القائمة بالاتجاهين:
// كل حلقة تخرمها هنا تصل سجل المشاهدة هناك، وما تشاهده هناك يُخرم هنا، و«التالي في المشاهدة» قائمة المشاهدة. ومسلسلات دليلَي DC ومارفل معها
const TK = { msg: '' };
// حال التبادل على زر الحساب (E118): نقطة قبل اسمه. off: لم يُربط، go: يُرسل الآن أو ينتظر الإرسال، bad: انتهى الربط أو تعذّرت آخر مزامنة، ok: مربوط
const TKSAY = { off: 'لم يُربط بعد', go: 'يُرسل ما علّمته الآن', bad: 'تعذّرت آخر مزامنة', ok: 'مربوط ويتبادل التغييرات' };
function tkDot() { const st = accState(), l = st.links?.trakt || {}; return !l.on && !l.dead ? 'off' : l.dead || l.err === 'auth' ? 'bad' : st.busy || st.pending ? 'go' : l.err ? 'bad' : 'ok'; }
function drawAcct() { const d = $('.top .lbx-b .tk-dot'); if (!d) return; const s = tkDot(); if (d.dataset.s !== s) d.dataset.s = s; d.parentNode.setAttribute('aria-label', `حسابي في Trakt: ${TKSAY[s]}`); }
// وفي نافذته: ما ينتظر أن يتأكد في سجلّك هناك وما لم يعرفه Trakt، بأسماء مسلسلاته (الخادم يعطي أرقامها وأعدادها، links.trakt.q).
// كل مسلسل في سطره (اسمه اللاتيني لا يختلط بالجملة العربية)، ومعه عدد حلقاته إن زاد على واحدة؛ وما لا اسم له هنا (من دليلَي DC ومارفل) يُعدّ «تعديلات»
const nEdits = n => count(n, ['تعديل واحد', 'تعديلان', 'تعديلات', 'تعديلاً', 'تعديل']), nEditsObj = n => count(n, ['تعديلاً واحداً', 'تعديلين', 'تعديلات', 'تعديلاً', 'تعديل']);
function tkStatus(st, l) { const q = l.q; if (!q) return '';
  const names = a => { const got = (a || []).map(([id, n]) => { const f = D.pool.get('t' + id); return f ? `<li><bdi dir="ltr">${esc(f.title)}</bdi>${n > 1 ? `<small>${nEps(n)}</small>` : ''}</li>` : ''; }).filter(Boolean);
    return got.length ? `<ul class="tk-nm">${got.slice(0, 4).join('')}${got.length > 4 || got.length < (a || []).length ? '<li>وغيرها</li>' : ''}</ul>` : ''; }, w = names(q.w), x = names(q.x);
  return (st.busy || st.pending ? '<p class="tk-st go" role="status">يُرسل الآن ما علّمته…</p>'
    : q.wait ? (w ? `<div class="tk-st go" role="status"><p>في الطريق إلى <bdi dir="ltr">Trakt</bdi>، ويتأكد وصوله بعد قليل:</p>${w}</div>` : `<p class="tk-st go" role="status">في الطريق إلى <bdi dir="ltr">Trakt</bdi> ${nEdits(q.wait)}، ويتأكد وصولها بعد قليل.</p>`)
    : '<p class="tk-st ok" role="status">كل ما علّمته هنا في سجلّك هناك.</p>')
    + (!q.nf ? '' : x ? `<div class="tk-st no"><p>لم يعرفه <bdi dir="ltr">Trakt</bdi> فيبقى هنا وحده (ترقيم الحلقات هناك يخالف ما هنا):</p>${x}</div>`
      : `<p class="tk-st no">لم يعرف <bdi dir="ltr">Trakt</bdi> ${nEditsObj(q.nf)}، فتبقى هنا وحدها (ترقيم الحلقات هناك يخالف ما هنا).</p>`)
    + (q.gap ? `<p class="tk-st no">غاب من <bdi dir="ltr">Trakt</bdi> دفعة واحدة ما في ${nShows(q.gap)} مما هنا، فلم يُنقل إلى هنا: غياب كثير معاً يُعدّ خللاً هناك لا إزالة منك.</p>` : ''); }
function trkHTML() { const st = accState(), l = st.links?.trakt || {}, msg = TK.msg ? `<p class="msg" role="status">${TK.msg}</p>` : '';
  // MyDramaList في «دراماتي»: بلا مزامنة (لا واجهة مفتوحة له)، فاستيراده من هنا أيضاً (زرّه في الرأس على الشاشة العريضة وحدها)
  const mdl = DRAMA ? '<div class="lbx-row tk-mdl"><p><b><bdi dir="ltr">MyDramaList</bdi></b>: لا مزامنة له، فقائمتك هناك تُستورد باللصق. وما تستورده يصل <bdi dir="ltr">Trakt</bdi> من هنا.</p><button class="btn sec" data-act="mdl">استوردها</button></div>' : '';
  const live = '<p class="hint tk-live">التبادل مباشر: ما تعلّمه هنا يصل هناك خلال ثوانٍ، وما تغيّره هناك يصل هنا حين تفتح الصفحة، وخلال نصف دقيقة وهي أمامك.</p>';
  const head = `<h2 id="trk-h"><bdi dir="ltr">Trakt</bdi></h2><p class="hint">${DRAMA ? 'كل حلقة تخرمها في تذكرة دراما هنا تصل سجل مشاهدتك في <bdi dir="ltr">Trakt</bdi>، وما تشاهده هناك يُخرم هنا وحده. و«سأشاهده» قائمة المشاهدة هناك، وكذلك «أشاهده» قبل أن تخرم منه حلقة (لا «أشاهده» في <bdi dir="ltr">Trakt</bdi> بلا حلقة). وكل مسلسل كوري تشاهده هناك أو تضعه في قائمة مشاهدتك يظهر هنا وحده، وما سواه في «قائمة أفلامي». والربط واحد للبوابتين: ما ربطته في إحداهما مربوط في الأخرى.'
    : 'كل حلقة تخرمها في تذكرة مسلسل هنا تصل سجل مشاهدتك في Trakt، وما تشاهده هناك يُخرم هنا وحده. و«سأشاهده» قائمة المشاهدة هناك، وكذلك «أشاهده» قبل أن تخرم منه حلقة (لا «أشاهده» في <bdi dir="ltr">Trakt</bdi> بلا حلقة). وكل مسلسل تشاهده هناك أو تضعه في قائمة مشاهدتك يظهر في هذه القاعة وحده، إلا الأنمي فمكانه «أنمياتي» والكوري فمكانه «دراماتي». ومسلسلات دليلَي <bdi dir="ltr">DC</bdi> ومارفل معها: ما تعلّمه في أحدها يصل الآخر إن كان المسلسل نفسه.'}</p>`;
  if (st.pass || !accPass()) return head + `<form class="lbx-pass trk-pass"><label>كلمة سر الموقع مرة واحدة في هذا المتصفح (نفسها في «${DRAMA ? 'أضف دراما' : 'أضف فيلماً'}»)<input type="password" autocomplete="current-password" required></label><button class="btn pri" type="submit">تم</button></form>${msg}${mdl}`;
  if (l.dead) return head + `<p class="msg">انتهى الربط: افصله واربطه من جديد.</p><div class="acts"><button class="btn sec" data-act="trk-unlink">افصل</button></div>${msg}${mdl}`;
  const err = l.on && l.err ? `<p class="msg">${l.err === 'net' ? 'تعذّر الاتصال به في آخر مزامنة، ويُعاد وحده.' : l.err === 'auth' ? 'انتهى الربط: افصله واربطه من جديد.' : 'لم يقبل آخر تحديث، ويُعاد وحده.'}</p>` : '';
  const imp = l.on && l.imp?.n ? `<p class="hint">أُضيف من مكتبتك هناك ${nShows(l.imp.n)} ${ago(l.imp.at)}${Date.now() - l.imp.at < 3600e3 ? '، وتظهر في القاعة بعد تحديث الموقع خلال دقائق' : ''}.</p>` : '';
  return head + (l.on ? `<p class="lbx-on">مربوط ✓${l.at ? ` · آخر مزامنة ${ago(l.at)}` : ''}</p>${tkStatus(st, l)}${imp}${err}${live}<div class="acts"><button class="btn sec" data-act="trk-sync"${st.busy ? ' disabled' : ''}>${st.busy ? 'يزامن…' : 'زامن الآن'}</button><button class="btn sec" data-act="trk-unlink">افصل</button></div>`
    : l.ready === false ? '<p class="hint">يُجهَّز قريباً.</p>' : `<div class="acts"><button class="btn pri" data-act="trk-link"${l.waiting ? ' disabled' : ''}>اربط حسابك في Trakt</button></div>`) + msg + (st.err ? `<p class="msg">${esc(st.err)}</p>` : '') + mdl; }
function drawTrk() { const b = $('#trk-body'); if (b) b.innerHTML = trkHTML(); }
// دفعة جديدة من مكتبتك في Trakt أُضيفت إلى القائمة (E108): تنبيه مرة واحدة على كل جهاز، ما دامت حديثة
function impNote() { const m = accState().links?.trakt?.imp; if (!m?.n || Date.now() - m.at > 3600e3) return; let seen = 0; try { seen = +localStorage.getItem('films.imp') || 0; } catch {}
  if (m.at <= seen) return; try { localStorage.setItem('films.imp', String(m.at)); } catch {}
  toast(DRAMA ? `أُضيف من مكتبتك في Trakt ${nShows(m.n)}، وتظهر بعد تحديث الموقع خلال دقائق: الكورية منها هنا، وما سواها في «قائمة أفلامي»` : `أُضيف من مكتبتك في Trakt ${nShows(m.n)} إلى قاعة المسلسلات، ويظهر بعد تحديث الموقع خلال دقائق`); }
function openTrk() { TK.msg = ''; drawTrk(); const d = $('#trk'); if (!d.open) d.showModal(); if (accPass()) accLinks().then(() => { drawTrk(); accSync(); }); }
// مسلسل جديد في مكتبتك في Trakt (E118): الخادم يقول رقمه (fresh) قبل أن تحمله دفعته إلى الملف ويُبنى، فتُجلب بطاقته من TMDB (preview) ويظهر الآن،
// ويُحفظ كالمضاف بالزر حتى يصل في البناء (src: tknew). ثم تُرسل الصفحة رقمه (extra) فتصلها حلقاته وحاله. ستة في المرة.
// والأنمي مكانه «أنمياتي» (E109) وأعمال +18 تأتي مع البناء: يُتخطيان، وما تُخطّي أو تعذّر لا يُسأل عنه مرة أخرى في هذا المتصفح (TKSKIP)
const TKSKIP = 'filmsg.tkskip'; let tkBusy = false;
async function tkFresh(list) { if (tkBusy || !pass()) return; let skip = {}; try { skip = JSON.parse(localStorage.getItem(TKSKIP) || '{}') || {}; } catch {}
  const todo = (list || []).filter(x => x?.tmdb > 0 && !D.pool.has('t' + x.tmdb) && !skip[x.tmdb]).slice(0, 6); if (!todo.length) return; tkBusy = true; const got = [], n0 = Object.keys(skip).length;
  try { for (const x of todo) { let r; try { r = await api({ action: 'preview', tmdb: x.tmdb, kind: 'tv' }, pass()); } catch (e) { if (e.j) skip[x.tmdb] = 1; if (!pass()) break; continue; }
      if (!r?.film || r.film.anime || r.film.adult) { skip[x.tmdb] = 1; continue; }
      const rec = { film: { ...r.film, src: 'tknew', addedAt: new Date().toISOString() }, providers: r.providers }; if (adopt(rec, true)) got.push(rec); }
    if (Object.keys(skip).length !== n0) try { localStorage.setItem(TKSKIP, JSON.stringify(skip)); } catch {}
    if (!got.length) return;
    try { const p = JSON.parse(localStorage.getItem(PEND) || '[]'); p.push(...got); localStorage.setItem(PEND, JSON.stringify(p)); } catch {}
    if (DRAMA) tabsD(); const here = got.filter(r => mine(r.film)), far = got.length - here.length;
    toast(got.length === 1 ? `وصل من مكتبتك في Trakt: «${got[0].film.title}»${far ? `، ومكانه «${OTHER.name}»` : ''}`
      : `وصل من مكتبتك في Trakt ${nShows(got.length)}${!far ? '' : far === got.length ? `، ومكانها «${OTHER.name}»` : `: ${here.length} هنا و${far} في «${OTHER.name}»`}`,
      far === got.length ? () => { location.href = OTHER.href + (got.length === 1 ? '#' + got[0].film.id : ''); } : null, got.length === 1 ? 'افتحه هناك' : 'افتحها هناك');
    for (const r of got) tkNew.add(r.film.id); accSync(); }   // أرقامها إلى الخادم (extra)، فتعود حلقاتها وحالها (بلا إشعار ثانٍ)
  finally { tkBusy = false; } }
// الرجوع من صفحة موافقة Trakt (?linked=trakt): تُفتح نافذته بما جرى
function trkBack(svc, fail) { if (svc !== 'trakt') return; setView('tv', true);
  TK.msg = fail ? (fail === 'denied' ? 'لم توافق على الربط في Trakt.' : 'تعذّر الربط، جرّبه مرة أخرى.') : 'رُبط Trakt ✓ وتبدأ مزامنة الحلقات الآن.'; drawTrk(); const d = $('#trk'); if (!d.open) d.showModal(); }

// ---------- سجلّك كله في Letterboxd (E88): صفحة Watched وقائمة المشاهدة لا يعطيهما Letterboxd لأي موقع إلا في ملف «تصدير بياناتك»
// (letterboxd.com/settings/data). يُختار هنا كما نزل (ZIP، أو watched.csv وحده) مرة واحدة: كل فيلم شاهدته هناك يصير «شاهدته» هنا، وما ليس في
// القائمة يُضاف إليها (بإيداع واحد في /api/add-film، ويظهر بعد تحديث الموقع بدقائق)، وقائمة المشاهدة «سأشاهده». المطابقة بالاسم والسنة:
// في القائمة أولاً، ثم TMDB (مطابقة واثقة وحدها). وما جاء منه معروف له، فلا يعود في ملف الاستيراد إليه
// وتقييماتك القديمة ويوم كل مشاهدة (E123): من ratings.csv (تقييمك اليوم في Letterboxd) وdiary.csv (يومياتك كلها، لا آخرها وحده كما في RSS).
// ما في الملف من تقييم أو يوم يُملأ حيث لا تقييم ولا يوم هنا، وما قيّمته هنا يبقى كما هو (ويعود إلى Letterboxd في ملف الاستيراد التالي إن اختلف)
const lbNorm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9؀-ۿ]+/g, ' ').replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();
// ملف ZIP بلا مكتبة: الفهرس المركزي في آخره، وكل ملف مخزَّن أو مضغوط بـdeflate (DecompressionStream في المتصفح)
async function zipTexts(buf, want) { const u8 = new Uint8Array(buf), dv = new DataView(buf), dec = new TextDecoder(), out = {};
  let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('الملف ليس ZIP سليماً.');
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
  for (let i = 0; i < n && dv.getUint32(p, true) === 0x02014b50; i++) { const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true); if (!want(name)) continue;
    const at = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u8.subarray(at, at + size);
    out[name] = method === 0 ? dec.decode(raw) : method === 8 ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : ''; }
  return out; }
// CSV بصيغة Letterboxd (Date,Name,Year,Letterboxd URI، وفي ratings وdiary عمود Rating من نصف نجمة إلى 5، وفي diary عمود Watched Date):
// الحقول بين علامتي تنصيص، والفاصلة داخلها. r أنصاف النجوم من 1 إلى 10 كتقييمك هنا، وwd يوم المشاهدة
function lbCsv(text) { const rows = []; let row = [], f = '', q = false; text = String(text || '').replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...rest] = rows.filter(r => r.some(x => x.trim())); if (!h) return []; const ix = k => h.findIndex(x => x.trim().toLowerCase() === k), N = ix('name'), Y = ix('year'), R = ix('rating'), WD = ix('watched date'); if (N < 0) return [];
  return rest.map(r => { const wd = (r[WD] || '').trim(); return { name: (r[N] || '').trim(), year: +(r[Y] || '') || null, r: R < 0 ? 0 : Math.max(0, Math.min(10, Math.round(+(r[R] || '') * 2) || 0)), wd: WD >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(wd) ? wd : '' }; }).filter(r => r.name); }
async function lbxFiles(file) { const name = file.name.toLowerCase(), buf = await file.arrayBuffer();
  // ملف CSV وحده من التصدير: نوعه من اسمه (watchlist وratings وdiary)، وإلا فمن أعمدته (Watched Date يومياتك، وRating تقييماتك)، وإلا فهو watched
  if (!name.endsWith('.zip')) { const t = new TextDecoder().decode(buf), h = (t.replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '').toLowerCase();
    return /watchlist/.test(name) ? { watchlist: t } : /ratings/.test(name) ? { ratings: t } : /diary/.test(name) || /watched date/.test(h) ? { diary: t } : /(^|,)"?rating"?(,|$)/.test(h) ? { ratings: t } : { watched: t }; }
  // في الملف مجلد deleted/ لما حذفته، وorphaned/ لما لم يعد في Letterboxd، ولا يُؤخذ منهما شيء
  const all = await zipTexts(buf, n => /(^|\/)(watched|watchlist|ratings|diary)\.csv$/i.test(n) && !/(^|\/)(deleted|orphaned)\//i.test(n)), pick = k => Object.entries(all).filter(([n]) => new RegExp(`(^|/)${k}\\.csv$`, 'i').test(n)).sort((a, b) => a[0].length - b[0].length)[0]?.[1] || '';
  return { watched: pick('watched'), watchlist: pick('watchlist'), ratings: pick('ratings'), diary: pick('diary') }; }
async function lbxImport(file) { const pw = accPass(), step = t => { LB.imp = t; LB.msg = ''; drawLbx(); }; if (!pw) { LB.msg = 'اكتب كلمة سر الموقع أولاً.'; return drawLbx(); }
  try { step('يقرأ الملف…'); const f = await lbxFiles(file), W = lbCsv(f.watched), WL = lbCsv(f.watchlist), RT = lbCsv(f.ratings), DI = lbCsv(f.diary);
    if (!W.length && !WL.length && !RT.length && !DI.length) throw new Error('لم أجد في الملف أفلاماً. اختر ملف «تصدير بياناتك» من Letterboxd كما نزل (ZIP)، أو watched.csv أو ratings.csv أو diary.csv منه.');
    // كل فيلم مرة واحدة (في اليوميات يتكرر بإعادة مشاهدته): ما في Watched أو تقييماتك أو يومياتك «شاهدته»، وقائمة المشاهدة «سأشاهده».
    // تقييمه ما في ratings.csv (تقييمك اليوم هناك)، وبلا ratings.csv تقييم أحدث مشاهدة قيّمتها في اليوميات؛ ويوم مشاهدته أحدث يوم في اليوميات
    const films = new Map(), one = (r, s) => { const k = r.name + '|' + (r.year || ''); let o = films.get(k); if (!o) films.set(k, o = { name: r.name, year: r.year, s, r: 0, d: '', dr: 0, rd: '' }); if (s === 'watched') o.s = s; return o; };
    for (const r of W) one(r, 'watched'); for (const r of WL) one(r, 'next');
    for (const r of RT) { const o = one(r, 'watched'); if (r.r) o.r = r.r; }
    for (const r of DI) { const o = one(r, 'watched'); if (r.wd > o.d) o.d = r.wd; if (!RT.length && r.r && (r.wd || '0') >= (o.rd || '0')) { o.dr = r.r; o.rd = r.wd || '0'; } }
    for (const o of films.values()) o.r ||= o.dr;
    // في القائمة أولاً: الاسم والسنة، أو السنة التي قبلها أو بعدها (كما يطابق البناء)
    const idx = new Map(); for (const x of D.pool.values()) if (x.kind === 'movie' && x.year) { const k = lbNorm(x.title); for (const y of [x.year, x.year - 1, x.year + 1]) if (!idx.has(k + '|' + y)) idx.set(k + '|' + y, x); }
    const rows = [...films.values()], hit = new Map(), miss = [], ask = [];
    for (const r of rows) { const x = r.year && idx.get(lbNorm(r.name) + '|' + r.year); if (x) hit.set(r, { id: x.id, tmdb: x.tmdb, have: true }); else ask.push(r); }
    // والباقي من TMDB، ثلاثون في الطلب
    for (let i = 0; i < ask.length; i += 30) { step(`يطابق مع TMDB: ${Math.min(i + 30, ask.length)} من ${ask.length}…`);
      const part = ask.slice(i, i + 30), j = await api({ action: 'match', items: part.map(r => ({ name: r.name, year: r.year })) }, pw), by = new Map((j.items || []).map(m => [m.name + '|' + (m.year || ''), m]));
      for (const r of part) { const m = by.get(r.name.slice(0, 200) + '|' + (r.year || '')); if (m?.tmdb) hit.set(r, { id: 'm' + m.tmdb, tmdb: m.tmdb, title: m.title, year: m.y, have: D.pool.has('m' + m.tmdb) }); else miss.push(r); } }
    const add = [...new Map([...hit.values()].filter(h => !h.have).map(h => [h.tmdb, { tmdb: h.tmdb, title: h.title, year: h.year }])).values()];
    let added = 0; if (add.length) { step(`يضيف إلى قائمتك ${nFilms(add.length)}…`); added = (await api({ action: 'import', items: add }, pw)).added || 0; }
    // «شاهدته» يغلب «سأشاهده»، ولا ينزل فيلم شاهدته إلى «سأشاهده»
    let nw = 0, nn = 0, nr = 0, nd = 0, kept = 0; const sw = new Set(), sn = new Set(), lr = {}, rated = [], mk = [];
    // وكل ما تغيّر يصل الخادم أيضاً (E95)، فيصل دليلَي DC ومارفل ما فيهما من أفلام، ومعه تقييمك ويوم مشاهدتك (E123)
    for (const [r, h] of hit) if (r.s === 'watched') { sw.add(h.tmdb); if (r.r) lr[h.tmdb] = r.r; const was = P.films[h.id] !== 'watched'; if (was) { P.films[h.id] = 'watched'; nw++; }
      // التقييم واليوم يُملآن حيث لا شيء هنا، وما قيّمته هنا يبقى
      const o = P.rate?.[h.id] || {}, v = { r: o.r || r.r || 0, d: o.d || r.d || '' }; if (o.r && r.r && o.r !== r.r) kept++;
      const rc = v.r !== (o.r || 0) || v.d !== (o.d || ''); if (rc) { if (v.r !== (o.r || 0)) nr++; if (v.d !== (o.d || '')) nd++; setRate(h.id, v, true); rated.push(h.id); }
      if (was || rc) mk.push([h.id, { s: 'watched', ...(rc ? v : {}) }]); }
    for (const [r, h] of hit) if (r.s === 'next' && !sw.has(h.tmdb)) { sn.add(h.tmdb); if (!P.films[h.id]) { P.films[h.id] = 'next'; mk.push([h.id, { s: 'next' }]); nn++; } }
    accMarks(mk);
    save(); renderGrid(); moodChips(); if (ui.view === 'series') $('#series').innerHTML = seriesHTML(); for (const id of rated) drawMyRate(id);
    // وما فيه من تقييم يعرفه Letterboxd (lb.r)، فلا يعود في ملف الاستيراد إلا ما قيّمته هنا بغيره
    if (sw.size) await accSent('watched', [...sw], lr).catch(() => {}); if (sn.size) await accSent('next', [...sn]).catch(() => {});
    const onN = n => n === 2 ? 'فيلمين' : nFilms(n), parts = [nw ? `عُلّم «شاهدته» على ${onN(nw)}` : '', nn ? `و«سأشاهده» على ${onN(nn)}` : ''].filter(Boolean);   // بعد «على» المثنى مجرور
    const rs = [nr ? `وصل تقييمك إلى ${onN(nr)}` : '', nd ? `${nr ? 'و' : 'وصل '}يوم مشاهدتك إلى ${onN(nd)}` : ''].filter(Boolean).join('، '),
      keep = kept ? ` وفي ${onN(kept)} تقييمك هنا غير تقييمك هناك، فبقي كما هو، ويعود إلى <bdi dir="ltr">Letterboxd</bdi> في ملف الاستيراد التالي.` : '';
    LB.imp = null; LB.msg = ((parts.length ? parts.join('، ') + '.' : rs ? '' : 'كل ما في الملف معلَّم هنا من قبل.') + (rs ? ' ' + rs + '.' : '')).trim() + keep + (added ? ` وأُضيف منها إلى قائمتك ${nFilms(added)}، وتظهر بعد تحديث الموقع بدقائق.` : '')
      + (miss.length ? ` ولم أتعرّف بثقة على ${onN(miss.length)}: ${miss.slice(0, 8).map(r => `<bdi dir="ltr">${esc(r.name)}${r.year ? ' (' + r.year + ')' : ''}</bdi>`).join('، ')}${miss.length > 8 ? '…' : ''}، وتُضاف بزر «أضف فيلماً».` : '');
    drawLbx(); }
  catch (err) { LB.imp = null; LB.msg = esc(err.message || 'تعذّر الاستيراد.'); drawLbx(); } }
document.addEventListener('change', e => { const t = e.target; if (t.matches?.('.lbx-file-in') && t.files?.[0]) lbxImport(t.files[0]); });
document.addEventListener('submit', async e => { const f = e.target;
  if (f.matches?.('.lbx-pass')) { e.preventDefault(); accSetPass(f.querySelector('input').value); await accLinks(); drawLbx(); drawTrk(); return; }
  if (f.matches?.('.lbx-link')) { e.preventDefault(); const v = f.querySelector('input').value, b = f.querySelector('button'); b.disabled = true; LB.msg = '';
    try { await accLink('letterboxd', { user: v }); LB.msg = 'رُبط Letterboxd، وتُقرأ يومياتك الآن.'; } catch (err) { LB.msg = esc(err.message); } drawLbx(); } });

// ---------- قائمة MyDramaList (E116): لا تصدير لها ولا واجهة مفتوحة، فتُنسخ صفحتها وتُلصق هنا مرة (site/mdl.js يقرؤها). والكوري مما ليس فيلماً
// يُطابق بمسلسله في القائمة أولاً (الاسم والسنة، ولاحقة الموسم: «Kingdom 2» الموسم الثاني من Kingdom)، ثم في TMDB بموسمه (/api/add-film: mdl)،
// وما ليس في القائمة يُضاف بإيداع واحد (import) ويظهر هنا فوراً بمواسمه (ويصل بقية الأجهزة مع البناء). وحلقاته تُعلَّم: «Completed» حلقات موسمه كلها،
// و«Watching» و«On-hold» و«Dropped» ما شاهدته (12/16: أول 12 حلقة من موسمه، ويمضي إلى الموسم التالي إن جمع MyDramaList المواسم في عمل)،
// و«Plan to Watch» «سأشاهده». ولا يُزال شيء علّمته هنا، وكل ما يتغيّر يصل Trakt وبقية الأجهزة كأي تعليم. وما لم يُعرف بثقة يُختار من «أضف دراما»
// فتُعلَّم حلقاته حين تضيفه أو تختاره (MD.fix)
const MD = { items: null, busy: '', msg: '', miss: [], fix: null };
const MST = { watching: 'أشاهده', completed: 'أكملته', plan: 'سأشاهده', hold: 'متوقف', dropped: 'تركته', no: 'غير مهتم' };
const nDramas = n => count(n, ['دراما واحدة', 'درامتان', 'درامات', 'دراما', 'دراما']);
function mdlHTML() { const head = `<h2 id="mdl-h">قائمتي في <bdi dir="ltr">MyDramaList</bdi></h2>`;
  if (MD.busy) return head + `<p class="lbx-imp" role="status">${esc(MD.busy)}</p>`;
  const msg = MD.msg ? `<p class="msg" role="status">${MD.msg}</p>` : '';
  const miss = MD.miss.length ? `<div class="md-miss"><p>لم أتعرّف بثقة على ${nDramas(MD.miss.length)}. المس اسمها فتختار مسلسلها من «أضف دراما»، وتُعلَّم حلقاتها كما في قائمتك هناك:</p><div class="md-chips">${MD.miss.map((x, i) => `<button class="chip" data-act="mdl-find" data-i="${i}"><bdi dir="ltr">${esc(x.title)}</bdi>${x.year ? ` <small>${x.year}</small>` : ''}</button>`).join('')}</div></div>` : '';
  if (MD.items) { const sp = splitMdl(MD.items), by = k => sp.kr.filter(x => x.status === k).length;
    const st = ['watching', 'completed', 'plan', 'hold', 'dropped'].map(k => by(k) ? `${MST[k]} <bdi>${by(k)}</bdi>` : '').filter(Boolean).join(' · ');
    const left = [sp.films.length ? `${count(sp.films.length, ['فيلماً واحداً', 'فيلمين', 'أفلام', 'فيلماً', 'فيلم'])} (مكانها «قائمة أفلامي»)` : '', sp.other.length ? `${sp.other.length} من بلدان أخرى` : '', sp.no.length ? `${sp.no.length} في «Not Interested»` : ''].filter(Boolean);
    return head + (sp.kr.length ? `<p class="md-sum">وجدت <b>${nDramas(sp.kr.length)} كورية</b>: ${st}.${left.length ? ` وتُترك ${left.join('، و')}.` : ''}</p>
      <ul class="md-list">${sp.kr.map(x => `<li><bdi dir="ltr">${esc(x.title)}</bdi><small>${[x.year, MST[x.status], x.status === 'plan' ? '' : x.total ? `${x.seen}/${x.total}` : x.seen ? String(x.seen) : ''].filter(Boolean).join(' · ')}</small></li>`).join('')}</ul>
      ${pass() ? '' : '<label class="md-pass">كلمة سر الموقع (نفسها في «أضف دراما»)<input id="md-pw" type="password" autocomplete="current-password"></label>'}
      <div class="acts"><button class="btn pri" data-act="mdl-go">استوردها</button><button class="btn sec" data-act="mdl-reset">الصق صفحة أخرى</button></div>`
      : `<p class="msg">لم أجد في ما لصقته دراما كورية${MD.items.length ? `: فيه ${MD.items.length} من غيرها` : ''}. تأكد أنك نسخت صفحة القائمة نفسها (<bdi dir="ltr">Dramalist</bdi>) كلها.</p><div class="acts"><button class="btn sec" data-act="mdl-reset">الصق مرة أخرى</button></div>`) + msg + miss; }
  return head + `<p class="hint">لا يعطي <bdi dir="ltr">MyDramaList</bdi> أي موقع قائمتك: لا ملف تصدير ولا واجهة مفتوحة. فتُنسخ صفحتها كما هي مرة واحدة، فتصير كل دراما فيها هنا بحلقاتها، ومن بعدها تتابع هنا (ومع <bdi dir="ltr">Trakt</bdi> إن ربطته).</p>
    <ol class="md-steps"><li>افتح قائمتك هناك على متصفح الكمبيوتر: <bdi dir="ltr">My Dramalist</bdi> من قائمة حسابك، بأقسامها كلها.</li><li>حدّد الصفحة كلها (<kbd dir="ltr">Ctrl+A</kbd>، أو <kbd dir="ltr">⌘A</kbd> على الماك) وانسخها.</li><li>الصقها هنا.</li></ol>
    <form class="md-form"><textarea id="md-text" dir="ltr" rows="6" placeholder="الصق صفحة القائمة هنا…" spellcheck="false" required></textarea><div class="acts"><button class="btn pri" type="submit">اقرأ القائمة</button><a class="btn sec" href="https://mydramalist.com/" target="_blank" rel="noopener">افتح <bdi dir="ltr">MyDramaList</bdi></a></div></form>${msg}${miss}`; }
// والمزامنة مع Trakt تحتها: حاله هنا وزرّه يفتح نافذته (وزرّه في رأس «دراماتي» أيضاً، E118)
function mdlTrk() { const l = accState().links?.trakt || {}, on = !!l.on;
  return `<div class="lbx-row md-trk"><p><b><bdi dir="ltr">Trakt</bdi></b>: ${on ? `مربوط ✓${l.at ? `، آخر مزامنة ${ago(l.at)}` : ''}. كل حلقة تخرمها هنا تصل سجل مشاهدتك هناك، وما تشاهده هناك يُخرم هنا.` : 'اربطه فتصل كل حلقة تخرمها هنا إلى سجل مشاهدتك هناك، وما تشاهده هناك يُخرم هنا.'}</p><button class="btn sec" data-act="acct">${on ? 'افتحه' : 'اربطه'}</button></div>`; }
function drawMdl() { const b = $('#mdl-body'); if (b) b.innerHTML = mdlHTML() + (MD.busy ? '' : mdlTrk()); }
function openMdl() { if (!DRAMA) return; if (!MD.busy) MD.msg = ''; drawMdl(); const d = $('#mdl'); if (!d.open) d.showModal(); }
// حلقات المسلسل بترتيبها من الموسم s0: ما عُرض منها (sa من البناء)، وإلا حلقات مواسمه من TMDB (أول حلقة 1)
const mdlKeys = (f, s0, seasons) => f?.sa?.length ? airedKeys(f).filter(k => +k.split('-')[0] >= s0)
  : (seasons || []).filter(([n]) => n >= s0).flatMap(([n, c, , a = c]) => Array.from({ length: a }, (_, i) => `${n}-${i + 1}`));
// حال العمل هنا من حاله هناك: «أكملته»، أو «سأشاهده» (Plan to Watch، وما في On-hold ولم تشاهد منه حلقة)، أو ما شاهدته من حلقاته،
// و«أشاهده» لما في Watching ولم تشاهد منه حلقة (0/16، E119؛ كان «سأشاهده» حين لم يكن «أشاهده» بلا حلقة)
const mdlKind = x => x.status === 'completed' ? 'done' : x.status === 'plan' || (!x.seen && x.status === 'hold') ? 'next' : 'now';
// يعلّم ما في MyDramaList على مسلسل: الحلقات (لا يُزال شيء)، أو «سأشاهده» أو «أشاهده»؛ ويعيد ما تغيّر
// وما قسمه MyDramaList أجزاءً من موسم واحد («The Glory Part 2»، 8 حلقات): ما قبل جزئه مشاهَد معه (الأجزاء السابقة بقدره)
function mdlApply(x, f, s0, seasons, at) { const id = f.id, keys = mdlKeys(f, s0, seasons), own = x.status === 'completed' ? (x.total || keys.filter(k => +k.split('-')[0] === s0).length) : x.seen;
  const all = own ? own + ((seasonOf(x.title)?.part || 1) - 1) * (x.total || 0) : 0;
  const want = keys.slice(0, all).length ? keys.slice(0, all) : x.status === 'completed' || !all ? [] : Array.from({ length: all }, (_, i) => `${s0}-${i + 1}`);
  const m = (P.eps ||= {})[id] ||= {}; let n = 0; for (const k of want) if (!m[k]) { m[k] = 1; n++; accMark(`tv${f.tmdb}|${k}`, { on: true }); }
  if (!Object.keys(m).length) delete P.eps[id];
  if (n && (P.films[id] === 'next' || P.films[id] === 'now')) { delete P.films[id]; accMark(id, { s: null }); }
  const to = mdlKind(x) === 'next' ? 'next' : x.status === 'watching' && !x.seen ? 'now' : '';
  if (to && !Object.keys(epsOf(id)).length && !P.films[id]) { P.films[id] = to; accMark(id, { s: to }); n++; }
  if (n && x.status === 'watching' && !(P.lw?.[id] > at)) (P.lw ||= {})[id] = at;
  return n; }
async function mdlImport() { const pw = pass() || $('#md-pw')?.value || ''; if (!pw) { MD.msg = 'اكتب كلمة سر الموقع أولاً.'; return drawMdl(); }
  const kr = splitMdl(MD.items || []).kr, step = t => { MD.busy = t; drawMdl(); }; MD.msg = ''; MD.miss = [];
  try { // في القائمة أولاً: الاسم (أو الأصلي) والسنة أو التي تجاورها، ولاحقة الموسم بالمسلسل الأصل
    const tv = [...D.pool.values()].filter(f => f.kind === 'tv'), nm = s => lbNorm(s), byName = new Map();
    for (const f of tv) for (const t of [f.title, f.orig, D.more?.[f.id]?.titleAr, D.more?.[f.id]?.arx]) if (t) { const k = nm(t); if (k && !byName.has(k)) byName.set(k, []); if (k) byName.get(k).push(f); }
    const near = (k, y) => (byName.get(k) || []).find(f => kdrama(f) && (!y || !f.year || Math.abs(f.year - y) <= 1)), hit = [], ask = [];
    kr.forEach((x, i) => { let f = near(nm(x.title), x.year), s0 = 1; const sx = !f && seasonOf(x.title); if (sx) { f = (byName.get(nm(sx.base)) || []).find(kdrama); s0 = sx.n; if (f?.sa?.length && !f.sa.some(r => r[0] === s0)) f = null; }
      if (f) hit.push({ x, f, s0 }); else ask.push({ x, k: i }); });
    // والباقي من TMDB: اثنا عشر في الطلب
    const found = [];
    for (let i = 0; i < ask.length; i += 12) { step(`يطابق مع TMDB: ${Math.min(i + 12, ask.length)} من ${ask.length}…`);
      const part = ask.slice(i, i + 12), j = await api({ action: 'mdl', items: part.map(a => ({ k: a.k, title: a.x.title, year: a.x.year })) }, pw); try { localStorage.setItem(PASS, pw); } catch {}
      const by = new Map((j.items || []).map(m => [m.k, m])); for (const a of part) { const m = by.get(a.k); if (m?.tmdb) found.push({ x: a.x, m }); else MD.miss.push(a.x); } }
    // ما ليس في القائمة يُضاف بإيداع واحد، ويظهر هنا فوراً بمواسمه (ويُحفظ حتى يصل في البناء، كما يُحفظ ما يُضاف بالزر)
    const fresh = [...new Map(found.filter(o => !D.pool.has('t' + o.m.tmdb)).map(o => [o.m.tmdb, o.m])).values()]; let added = 0;
    if (fresh.length) { step(`يضيف إلى قائمتك ${nDramas(fresh.length)}…`); added = (await api({ action: 'import', from: 'mydramalist', items: fresh.map(m => ({ tmdb: m.tmdb, title: m.title, year: m.year })) }, pw)).added || 0;
      const at = new Date().toISOString(), pend = (() => { try { return JSON.parse(localStorage.getItem(PEND) || '[]'); } catch { return []; } })();
      for (const m of fresh) { const r = { film: { id: 't' + m.tmdb, tmdb: m.tmdb, kind: 'tv', title: m.title, year: m.year, src: 'added', addedAt: at, ...(m.film || {}) } }; if (adopt(r, false)) pend.push(r); }
      try { localStorage.setItem(PEND, JSON.stringify(pend)); } catch {} }
    // الحلقات: الأحدث في قائمتك هناك أولاً في «آخر ما شاهدته»
    const t0 = Date.now(); let n = 0, done = 0, now = 0, next = 0;
    [...hit.map(h => ({ ...h, seasons: null })), ...found.map(o => ({ x: o.x, f: D.pool.get('t' + o.m.tmdb), s0: o.m.season, seasons: o.m.seasons }))].forEach((h, i) => { if (!h.f) return;
      const c = mdlApply(h.x, h.f, h.s0, h.seasons, t0 - i * 1000); if (!c) return; n += c; const kind = mdlKind(h.x); if (kind === 'done') done++; else if (kind === 'next') next++; else now++; });
    save(); renderGrid(); drawHero(); cpSoon(); tabsD();
    MD.busy = ''; MD.items = null;
    const obj = n => n === 2 ? 'درامتين' : nDramas(n);   // بعد الفعل وحرف الجر: المثنى منصوب ومجرور
    MD.msg = [done || now || next ? `عُلّم ما في قائمتك هناك: ${[done ? `أكملت ${obj(done)}` : '', now ? `وبدأت ${obj(now)}` : '', next ? `و«سأشاهده» على ${obj(next)}` : ''].filter(Boolean).join('، ').replace(/^و/, '')}.` : 'كل ما في قائمتك هناك معلَّم هنا من قبل.',
      added ? `وأُضيف منها إلى قائمتك ${nDramas(added)}، تظهر هنا الآن وعلى بقية أجهزتك بعد تحديث الموقع بدقائق.` : ''].filter(Boolean).join(' ');
    drawMdl(); }
  catch (err) { MD.busy = ''; MD.msg = esc(err.message || 'تعذّر الاستيراد.'); drawMdl(); } }
// ما لم يُعرف بثقة: يُختار من «أضف دراما» (المسلسل الذي تضيفه أو تفتحه منها)، فتُعلَّم حلقاته من موسمه بلاحقة اسمه هناك
function mdlFind(i) { const x = MD.miss[i]; if (!x) return; MD.fix = x; $('#mdl').close(); openAdd(`${seasonOf(x.title)?.base || x.title}${x.year && !seasonOf(x.title) ? ' ' + x.year : ''}`); }
function mdlFixed(f) { const x = MD.fix; MD.fix = null; if (!x || !f || !kdrama(f)) return; const s0 = seasonOf(x.title)?.n || 1, c = mdlApply(x, f, s0, f.sa?.length ? null : [[s0, x.total || x.seen, null]], Date.now());
  MD.miss = MD.miss.filter(y => y !== x); save(); tvRedraw(f); if (c) toast(`عُلّم «${f.title}» كما في قائمتك هناك`); }
document.addEventListener('submit', e => { const f = e.target; if (!f.matches?.('.md-form')) return; e.preventDefault(); const t = $('#md-text').value;
  MD.items = parseMdl(t); MD.msg = MD.items.length ? '' : 'لم أتعرّف على صفوف القائمة في ما لصقته. انسخ صفحة القائمة كلها كما هي، بأعمدتها: البلد والسنة والنوع.'; if (!MD.items.length) MD.items = null; drawMdl(); });

// ---------- أضف فيلماً ----------
// كلمة سر الموقع واحدة، فما حفظه هذا المتصفح منها في بوابة أخرى («أضف أنمي» أو «أضف لعبة» أو ربط الحسابات: accPass) يُجرَّب هنا قبل أن تُطلب (E116)،
// ويُحفظ هنا حين يقبله الخادم. وإن رفضه (401: كلمة الألعاب مفردة عن كلمة الأفلام) لا يُعاد في هذه الزيارة وتُطلب كلمة السر
let noBorrow = false;
const denied = () => { noBorrow = true; try { localStorage.removeItem(PASS); } catch {} };
const pass = () => { try { return localStorage.getItem(PASS) || (noBorrow ? '' : accPass()) || ''; } catch { return ''; } };
async function api(body, password) { let r; try { r = await fetch('/api/add-film', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, ...(isOpen() ? { adult: true } : {}), password }) }); } catch { throw new Error('تعذّر الاتصال. تأكد من الإنترنت وحاول ثانية.'); }   // adult: الفلتر مرفوع، فيعود البحث بأعمال +18 أيضاً
  if (r.status === 401) { denied(); $('#add-pass-wrap').hidden = false; throw new Error('كلمة السر غير صحيحة.'); }
  if (r.status === 404 || r.status === 405) throw new Error('الإضافة تعمل من نسخة الموقع على Netlify فقط.');
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'حدث خطأ في الخادم. حاول بعد قليل.'), { j, status: r.status }); return j; }
// الأنمي مكانه «أنمياتي» (E109): رابط «أضف أنمي» هناك بالاسم نفسه
const animeAdd = q => `../anime/#add=${encodeURIComponent(q || '')}`;
// البوابة الأخرى على القائمة نفسها (E116)، وهل مكان هذه النتيجة هناك (lang من الخادم، وما لا تُعرف لغته يبقى هنا)
const OTHER = DRAMA ? { name: 'قائمة أفلامي', href: '../films/' } : { name: 'دراماتي', href: '../drama/' };
const far = c => !!c.lang && (c.kind === 'tv' && c.lang === 'ko') !== DRAMA;
function openAdd(q = '') { titles(); drawSug([]); $('#add-q').value = q; $('#add-msg').textContent = ''; $('#cands').innerHTML = ''; $('#add-pass-wrap').hidden = !!pass(); if (!addDlg.open) addDlg.showModal(); (pass() || !q ? $('#add-q') : $('#add-pass')).focus(); if (q && pass()) $('#add-form').requestSubmit(); }
$('#add-form').addEventListener('submit', async e => { e.preventDefault(); const q = $('#add-q').value.trim(), pw = $('#add-pass').value || pass(), msg = $('#add-msg'); if (!q) return; sugN++; drawSug([]);
  if (!pw) { msg.textContent = 'اكتب كلمة السر أولاً.'; $('#add-pass-wrap').hidden = false; $('#add-pass').focus(); return; }
  msg.textContent = 'أبحث…'; $('#cands').innerHTML = '';
  try { const r = await api({ action: 'search', q, ...(DRAMA ? { prefer: 'tv' } : {}) }, pw); try { localStorage.setItem(PASS, pw); } catch {} $('#add-pass-wrap').hidden = true; $('#add-pass').value = '';
    if (!r.candidates.length) { const m = find(await titles(), q, { limit: 1, min: 52 }).hits[0];
      msg.innerHTML = `لم أجد عملاً باسم «${esc(r.parsed.title)}»${r.parsed.year ? ` وسنة ${r.parsed.year}` : ''}.` + (m ? ` هل تقصد <button type="button" class="meant-btn" data-act="meant-add" data-q="${esc(m.title + (m.y ? ' ' + m.y : ''))}"><bdi>${esc(m.title)}</bdi>${m.y ? ` (${m.y})` : ''}</button>؟` : ' تأكد من الإملاء أو السنة.'); return; }
    msg.textContent = r.parsed.year ? `فهمت: «${r.parsed.title}»، سنة ${r.parsed.year}. اختر المقصود:` : `فهمت: «${r.parsed.title}» بلا سنة. اختر المقصود:`;
    // كل عمل في بوابته (E116): المسلسل الكوري في «دراماتي» وما سواه في «قائمة أفلامي»، والقائمة واحدة فيُضاف من أي منهما، والزر يقول أين يظهر.
    // وفي «دراماتي» الدراما الكورية أولاً
    const cs = DRAMA ? [...r.candidates].sort((a, b) => far(a) - far(b)) : r.candidates;
    $('#cands').innerHTML = cs.map(c => { const id = (c.kind === 'tv' ? 't' : 'm') + c.tmdb, has = D.byId.has(id), x = has ? !mine(D.byId.get(id)) : far(c);   // وما في القائمة بمكانه فيها (drama.json)
      return `<div class="cand"${marks(id, c.adult)}><span class="th"${c.poster ? ` data-zoom-pinch data-zoom-title="${esc(c.title)}"` : ''}>${c.poster ? `<img alt="" src="${IMG}w92${c.poster}">` : ''}</span><span><b>${esc(c.title)}</b><small>${[(c.kind === 'tv' ? 'مسلسل' : 'فيلم') + (c.lang === 'ko' ? ' كوري' : ''), c.year, c.collection ? `من سلسلة ${esc(c.collection)}` : ''].filter(Boolean).join(' · ')}</small></span>
<span class="cbtns">${has ? (x ? `<small>في «${OTHER.name}»</small><a class="btn sec" href="${OTHER.href}#${id}">افتحه هناك</a>` : `<small>في قائمتك</small><button class="btn sec" type="button" data-act="cand-open" data-id="${id}">افتح بطاقته</button>`)
  : `<button class="btn sec" type="button" data-act="preview" data-tmdb="${c.tmdb}" data-kind="${c.kind}">التفاصيل</button><button class="btn pri" type="button" data-act="add-pick" data-tmdb="${c.tmdb}" data-kind="${c.kind}">${x ? `أضفه إلى «${OTHER.name}»` : 'أضفه'}</button>`}</span></div>`; }).join('');
  } catch (err) { msg.textContent = err.message; } });
// ---------- اقتراحات أثناء الكتابة، قبل Enter: من فهرس أشهر الأعمال (data/titles.json) بالبحث المتسامح، فيُفهم «جون ويك»
// و«intersteller» و«the dark kn»، ثم من بحث TMDB نفسه لما ليس في الفهرس (الجديد والمغمور) إن كانت كلمة السر محفوظة
let TI = null; const titles = () => TI ??= get('titles.json').then(j => prepare(j.items.map(r => ({ id: (r[1] ? 't' : 'm') + r[0], tmdb: r[0], kind: r[1] ? 'tv' : 'movie', y: r[2], v: r[3], title: r[4], ar: r[5] || '', names: r.slice(4) }))))
  .catch(() => { TI = null; return []; });
const addQ = $('#add-q'), sugEl = $('#add-sug'); let sug = [], sugAt = -1, sugT = 0, sugN = 0;
function drawSug(list = [], meant = null) { sug = list; sugAt = -1; addQ.removeAttribute('aria-activedescendant');
  sugEl.innerHTML = list.map((x, i) => `<li role="option" id="sg-${i}" data-i="${i}" aria-selected="false" class="${x === meant ? 'meant' : ''}${x.srv && !list[i - 1]?.srv && i ? ' srv' : ''}">${x === meant ? '<span class="sg-k">هل تقصد</span>' : ''}<b>${esc(x.title)}</b><small>${[x.ar && `<bdi>${esc(x.ar)}</bdi>`, x.kind === 'tv' ? 'مسلسل' : 'فيلم', x.y || '', D.byId.has(x.id) ? 'في قائمتك' : ''].filter(Boolean).join(' · ')}</small></li>`).join('');
  sugEl.hidden = !list.length; addQ.setAttribute('aria-expanded', String(!!list.length)); }
function moveSug(d) { sugAt = sugAt + d > sug.length - 1 ? -1 : sugAt + d < -1 ? sug.length - 1 : sugAt + d;
  $$('li', sugEl).forEach((li, i) => li.setAttribute('aria-selected', String(i === sugAt)));
  if (sugAt < 0) addQ.removeAttribute('aria-activedescendant'); else { addQ.setAttribute('aria-activedescendant', 'sg-' + sugAt); $('#sg-' + sugAt).scrollIntoView({ block: 'nearest' }); } }
function pickSug(i) { const x = sug[i]; if (!x) return; addQ.value = `${x.title}${x.y ? ' ' + x.y : ''}`; drawSug([]); $('#add-form').requestSubmit(); }
async function suggest() { const q = addQ.value.trim(), n = ++sugN; if (fold(q).length < 2) return drawSug([]);
  const P = await titles(); if (n !== sugN) return;
  const r = find(P, q, { limit: 6, min: 52 }); drawSug(r.hits, r.meant);
  // والفلتر مرفوع يُسأل الخادم دائماً: أعمال +18 ليست في فهرس الصفحة، وما عاد منها يتقدم ما سواه من نتائج الخادم
  if ((r.hits.length >= 4 && !isOpen()) || !pass() || fold(q).length < 3) return;
  await new Promise(ok => setTimeout(ok, 280)); if (n !== sugN) return;
  const s = await api({ action: 'suggest', q }, pass()).catch(() => null); if (n !== sugN || !s?.items?.length) return;
  const have = new Set(r.hits.map(h => h.id)), more = s.items.map(x => ({ ...x, id: (x.kind === 'tv' ? 't' : 'm') + x.tmdb, y: x.year, srv: 1, ad: x.adult ? 1 : 0 })).filter(x => !have.has(x.id)).sort((a, b) => b.ad - a.ad);
  drawSug([...r.hits.slice(0, more.some(x => x.ad) ? 5 : 6), ...more].slice(0, 8), r.meant); }
addQ.addEventListener('input', () => { clearTimeout(sugT); sugT = setTimeout(suggest, 110); });
addQ.addEventListener('keydown', e => {
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && sug.length) { e.preventDefault(); moveSug(e.key === 'ArrowDown' ? 1 : -1); }
  else if (e.key === 'Enter' && sugAt >= 0) { e.preventDefault(); pickSug(sugAt); }
  else if (e.key === 'Escape' && !sugEl.hidden) { e.preventDefault(); e.stopPropagation(); drawSug([]); } });
sugEl.addEventListener('pointerdown', e => e.preventDefault());   // يبقى التركيز في الحقل حين تُلمس القائمة
sugEl.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) pickSug(+li.dataset.i); });
addQ.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== addQ) drawSug([]); }, 160));
addDlg.addEventListener('cancel', e => { if (!sugEl.hidden) { e.preventDefault(); drawSug([]); } });
addDlg.addEventListener('close', () => { if (MD.fix && !sheet.open) { MD.fix = null; if (DRAMA) openMdl(); } });   // اختيار ما لم يُعرف من MyDramaList (E116): أُغلقت بلا اختيار فتعود قائمته
// يضيف العمل إلى القائمة (في الخادم ثم هنا فوراً) ويفتح بطاقته
async function addFilm(tmdb, kind, btn, label) { const msg = $('#add-msg'); btn.disabled = true; btn.textContent = 'يُضاف…';
  try { const r = await api({ action: 'add', tmdb, kind }, pass()); adopt(r, true);
    try { const p = JSON.parse(localStorage.getItem(PEND) || '[]'); p.push(r); localStorage.setItem(PEND, JSON.stringify(p)); } catch {}
    keepPending(r.film.id); if (MD.fix) mdlFixed(D.byId.get(r.film.id)); if (addDlg.open) addDlg.close();
    // مكانه البوابة الأخرى (E116): يظهر هناك من الحفظ المحلي فوراً، والإشعار يفتحه هناك
    if (!mine(r.film)) { if (sheet.open) closeFilm(); toast(`أُضيف «${r.film.title}» إلى «${OTHER.name}»`, () => { location.href = OTHER.href + '#' + r.film.id; }, 'افتحه هناك'); return; }
    toast(`أُضيف «${r.film.title}»`); const inPlace = sheet.open; await openFilm(r.film.id, !inPlace); if (inPlace) FS.swap({ film: r.film.id, pv: undefined }, '#' + r.film.id);   // بطاقة الاطلاع صارت بطاقته في مكانها
  } catch (err) { btn.disabled = false; btn.innerHTML = label;
    if (err.j?.anime) { msg.innerHTML = `${esc(err.message)} <a class="lnk" href="${animeAdd(err.j.q)}">افتح «أضف أنمي»</a>`; if (!addDlg.open) toast(err.message); return; }
    if (addDlg.open) msg.textContent = err.message; else toast(err.message); } }
const addPick = btn => addFilm(+btn.dataset.tmdb, btn.dataset.kind, btn, btn.innerHTML);
// بطاقة اطلاع: يجلب العمل كاملاً من TMDB عبر الخادم دون إضافته. تُحفظ في الذاكرة فلا يتكرر الطلب.
// تُفتح فوق نافذة البحث (فإغلاقها يعيدك إلى النتائج) أو مكان البطاقة المفتوحة، وزر الرجوع في الجوال يغلقها.
const previews = new Map(); let pvOpen = null;   // بطاقة الاطلاع المفتوحة، ليُعاد رسمها حين تُكشف صورتها
async function openPreview(tmdb, kind, btn, push = true) { const id = (kind === 'tv' ? 't' : 'm') + tmdb; if (D.byId.has(id)) { if (addDlg.open) addDlg.close(); return openFilm(id, push); }
  if (!pass()) return openAdd(btn?.dataset.q || '');
  const label = btn?.innerHTML; if (btn) { btn.disabled = true; btn.textContent = 'يجهّز…'; }
  try { let r = previews.get(id); if (!r) { r = await api({ action: 'preview', tmdb, kind }, pass()); previews.set(id, r); }
    Object.assign(D.prov, r.providers || {}); if (r.collection && !D.cols[r.collection.id]) { D.cols[r.collection.id] = r.collection; for (const p of r.collection.parts) if (!D.part.has(p.tmdb)) D.part.set(p.tmdb, p); }
    const [light, heavy] = split(r.film), k = keyOf(light), from = push && sheet.open ? FS.leave() : null; reopen(); openId = null;
    D.winfo[k] ||= { title: light.title, date: light.date, year: light.year, poster: light.poster, rating: light.rating, votes: light.votes, genres: light.genres, lang: light.lang, runtime: light.runtime };
    markEl($('#sheet-body'), id, light.adult); $('#sheet-body').innerHTML = await sheetHTML(light, { more: heavy }); $('#sheet-body').scrollTop = 0; liveWorlds(light); pvOpen = { tmdb, kind };
    if (!sheet.open) { sheet.showModal(); $('#sheet-body').scrollTop = 0; if (!calm) sheet.animate({ opacity: [0, 1], transform: [innerWidth <= 640 ? 'translateY(6%)' : 'scale(.97)', 'none'] }, { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    if (push) FS.open({ film: 'preview', pv: { tmdb, kind } }, location.pathname + location.search, from); else FS.sync();
  } catch (err) { if (addDlg.open) $('#add-msg').textContent = err.message; else toast(err.message); }
  finally { if (btn) { btn.disabled = false; btn.innerHTML = label; } } }
// يُدخل فيلماً عاد من الخادم (أو محفوظاً بانتظار وصوله في البناء القادم) في القائمة المعروضة
function adopt(r, draw) { if (!r?.film || D.pool.has(r.film.id)) return false; const [light, heavy] = split(r.film); light.fresh = true; light.ord = -Date.now(); stale(); Object.assign(D.prov, r.providers || {}); if (r.worlds) { mergeWorlds(r.worlds); D.wlive.set(light.id, 'done'); }
  if (r.collection && !D.cols[r.collection.id]) { D.cols[r.collection.id] = r.collection; for (const p of r.collection.parts) D.part.set(p.tmdb, p); } register(light, heavy);
  if (draw && mine(light) && D.byId.has(light.id)) { $('#grid').insertAdjacentHTML('afterbegin', card(light)); $('#chips').innerHTML = chipsHTML(); apply(false); } return true; }

// ---------- أحداث بطاقة المسلسل (E106)
function tvAct(act, t) { const f = D.byId.get(openId); if (act === 'unshield') { t.classList.remove('shield'); t.removeAttribute('data-act'); t.removeAttribute('title'); return; } if (!f || !isTv(f)) return;
  if (act === 'tv-tr') return askTv(f, t.closest('.tr-tv'));
  const k = t.dataset.k, keys = airedKeys(f), seasonKeys = n => keys.filter(x => x.startsWith(n + '-'));
  if (act === 'tv-all') TX.all = f.id;
  else if (act === 'tv-all-no') TX.all = null;
  // «شاهدته من قبل»: حلقاته المعروضة كلها هنا، ويصل Trakt المسلسل كله فيكتب ما لم يُسجَّل فيه بتواريخ عرضها (t رقم بحال watched، كما كان)
  else if (act === 'tv-all-yes') { TX.all = null; const add = keys.filter(x => !epsOf(f.id)[x]); markEps(f, add, true, true); accMark(f.id, { s: 'watched' }); if (P.films[f.id] === 'next' || P.films[f.id] === 'now') { delete P.films[f.id]; save(); }
    (P.lw ||= {})[f.id] = Date.now(); save(); tvRedraw(f); toast(`عُلّمت ${nEps(add.length)}`); return; }
  else if (act === 'tv-s') Object.assign(TX, { s: +t.dataset.s, open: null, ask: null });
  else if (act === 'tv-open') { TX.open = TX.open === k ? null : k; TX.ask = null; drawTv(f).then(() => { wantStills(f, true); if (TX.open) $(`#tvx .er[data-k="${k}"]`)?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); }); return; }
  else if (act === 'tv-ep') { const on = !epsOf(f.id)[k]; TX.ask = null; markEps(f, [k], on);
    if (on) { const i = keys.indexOf(k), before = i > 0 ? keys.slice(0, i).filter(x => !epsOf(f.id)[x]) : []; if (before.length) { TX.ask = { k, before }; drawTv(f); } }
    return; }
  else if (act === 'tv-before') { const b = TX.ask?.before || []; TX.ask = null; const done = markEps(f, b, true); toast(`عُلّمت ${nEps(done.length)} قبلها`, () => markEps(f, done, false)); return; }
  else if (act === 'tv-ask-no') TX.ask = null;
  else if (act === 'tv-season') { const ks = seasonKeys(TX.s), on = !ks.every(x => epsOf(f.id)[x]), was = P.films[f.id], done = markEps(f, ks, on);
    toast(on ? `عُلّم الموسم ${TX.s}: ${nEps(done.length)}` : `أُزيلت علامات الموسم ${TX.s}`, () => on ? unpunch(f, done, was) : markEps(f, done, true)); return; }
  drawTv(f); }

// ---------- الأحداث ----------
document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (!t) return; const act = t.dataset.act, id = t.dataset.id || t.closest('[data-id]')?.dataset.id;
  if (act === 'open') openFilm(id);
  else if (act === 'punch') punch(id);   // زر الخرّامة: حلقتك التالية (E106)
  else if (act === 'acct') { if (DRAMA) $('#mdl')?.close(); hall === 'tv' ? openTrk() : openLbx(); }
  else if (act === 'mdl') { if (addDlg.open) addDlg.close(); if ($('#trk').open) $('#trk').close(); openMdl(); }   // استيراد قائمة MyDramaList (E116)، من الرأس أو من نافذة Trakt (E118)
  else if (act === 'close-mdl') $('#mdl').close();
  else if (act === 'mdl-go') mdlImport();
  else if (act === 'mdl-reset') { MD.items = null; MD.msg = ''; drawMdl(); $('#md-text')?.focus(); }
  else if (act === 'mdl-find') mdlFind(+t.dataset.i);
  else if (act === 'tst') { ui.tst = t.dataset.v; $$('[data-act=tst]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ui.tst)); apply(false); }
  else if (act === 'hero') { heroId = id; drawHero(true); }
  else if (act === 'hero-other') { const L = D.films.filter(f => isTv(f) && (!tvState(f) || tvState(f) === 'next') && f.id !== heroId); if (L.length) heroId = L[Math.floor(Math.random() * L.length)].id; drawHero(true); }
  else if (act?.startsWith('tv-') || act === 'unshield') tvAct(act, t);
  else if (act === 'seen') { setStatus(id, 'watched'); if (st(id) === 'watched') toast(ui.status === 'todo' && !ui.q ? 'شوهد، وانتقل إلى «شاهدته»' : 'خُتمت التذكرة: شوهد', () => setStatus(id, 'watched')); }
  else if (act === 'set') setStatus(openId, t.dataset.v);
  else if (act === 'rate') askRate(t.dataset.id);   // تقييمك (E122)
  else if (act === 'close') closeFilm();
  else if (act === 'sback') FS.back();   // البطاقة السابقة (E89)
  else if (act === 'close-add') addDlg.close();
  else if (act === 'lbx') openLbx();
  else if (act === 'close-lbx') $('#lbx').close();
  else if (act === 'close-trk') $('#trk').close();
  else if (act === 'trk-link') { TK.msg = ''; t.disabled = true; accLink('trakt', { from: PORTAL }).then(r => { if (!r?.away) drawTrk(); }, e => { TK.msg = esc(e.message); drawTrk(); }); }
  else if (act === 'trk-sync') accSync({ force: true }).then(drawTrk);
  else if (act === 'trk-unlink') accUnlink('trakt').then(() => { TK.msg = 'فُصل Trakt: لا تتزامن الحلقات بعد الآن، وسجلّك هنا وهناك باقٍ.'; drawTrk(); }, e => { TK.msg = esc(e.message); drawTrk(); });
  else if (act === 'lbx-file') lbxFile(t.dataset.k);
  else if (act === 'lbx-unlink') accUnlink('letterboxd').then(() => { LB.msg = 'فُصل Letterboxd: لا تُقرأ يومياتك بعد الآن.'; drawLbx(); }, e => { LB.msg = esc(e.message); drawLbx(); });
  else if (act === 'lbx-sync') accSync({ force: true });
  else if (act === 'status') { ui.status = t.dataset.v; $$('[data-act=status]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ui.status)); apply(false); }
  else if (act === 'only-series') { ui.series = !ui.series; t.setAttribute('aria-pressed', ui.series); apply(false); }
  else if (act === 'show-all') { ui[hall === 'tv' ? 'tst' : 'status'] = 'all'; $('#chips').innerHTML = chipsHTML(); apply(false); }
  else if (act === 'meant-add') { $('#add-q').value = t.dataset.q; $('#add-form').requestSubmit(); }
  else if (act === 'meant') { $('#q').value = t.dataset.q; ui.q = t.dataset.q.toLowerCase(); apply(false); $('#q').focus(); }
  else if (act === 'reset') { Object.assign(ui, { q: '', status: 'todo', tst: 'todo', genre: '', decade: '', prov: '', series: false }); $('#q').value = ''; $('#chips').innerHTML = chipsHTML(); apply(false); }
  else if (act === 'view') setView(t.dataset.v);
  else if (act === 'cp') CP.go(DRAMA ? cpGoD : cpGo);   // «التالي لك» (E115، وفي «دراماتي» على الحلقات؛ ومحطاتها E125)
  else if (act === 'unpass') unpass(t.dataset.k);
  else if (act === 'reroll') reroll(false);
  else if (act === 'to-order') $('#wslot')?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  else if (act === 'mood') setMood(t.dataset.g);
  else if (act === 'open-tonight') openFilm(tonightId);
  else if (act === 'add') openAdd();
  else if (act === 'room') toggleEye();   // العين: ترفع الفلتر أو تعيده (site/adult.js)
  else if (act === 'room-show') { setShowing(!showing()); drawEye(); renderGrid(); redrawSheet(); tonightBd(); }                                 // أغلفة أعمال +18 كلها: تُكشف أو تُغطى
  else if (act === 'bare') { uncover(t.dataset.id); const el = document.getElementById('f-' + t.dataset.id), f = D.byId.get(t.dataset.id); if (el && f) { el.outerHTML = card(f); apply(false); } redrawSheet(); tonightBd(); }   // صورة هذا العمل وحده (والتذكرة الجديدة تأخذ ظهورها من التصفية)
  else if (act === 'add-part') { if (t.dataset.tmdb && pass()) openPreview(+t.dataset.tmdb, t.dataset.kind, t); else { if (sheet.open) closeFilm(); openAdd(t.dataset.q); } }
  else if (act === 'preview') openPreview(+t.dataset.tmdb, t.dataset.kind, t);
  else if (act === 'preview-add') addFilm(+t.dataset.tmdb, t.dataset.kind, t, t.innerHTML);
  else if (act === 'cand-open') { if (MD.fix) mdlFixed(D.byId.get(t.dataset.id)); addDlg.close(); openFilm(t.dataset.id); }
  else if (act === 'ordv') { ui.ov = t.dataset.v; const box = t.closest('.sec'); $$('[data-act=ordv]', box).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === ui.ov))); $$('[data-ov]', box).forEach(el => { el.hidden = el.dataset.ov !== ui.ov; }); }
  else if (act === 'more') { const ol = t.previousElementSibling, clip = ol.classList.toggle('clip'); t.setAttribute('aria-expanded', String(!clip)); t.textContent = clip ? `اعرض الترتيب كاملاً (${ol.children.length})` : 'اختصر الترتيب'; }
  else if (act === 'add-pick') addPick(t);
  else if (act === 'ww') { try { navigator.clipboard?.writeText(t.dataset.t).then(() => toast('نُسخ اسم الفيلم، الصقه في بحث التطبيق')); } catch {} } });
document.addEventListener('change', e => { const s = e.target.closest('select[data-k]'); if (!s) return; ui[s.dataset.k] = s.value; s.classList.toggle('on', !!s.value || s.dataset.k === 'sort'); apply(s.dataset.k === 'sort'); });
let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { ui.q = e.target.value.trim().toLowerCase(); if (ui.view === 'series') $('#series').innerHTML = seriesHTML(); apply(false); }, 140); });

// ---------- الإقلاع ----------
try {
  const [films, prov, cols, fr, rate] = await Promise.all([get('films.json'), get('providers.json'), get('collections.json'), get('franchises.json').catch(() => ({})), get('ratings.json').catch(() => ({}))]);
  D.prov = prov; D.cols = cols; D.fr = fr.items || {}; D.fx = fr.extras || {}; D.rate = rate.r || {}; for (const f of films.films) register(f);
  for (const c of Object.values(cols)) for (const p of c.parts) D.part.set(p.tmdb, p);
  for (const [k, g] of Object.entries(D.fr)) for (const st of g.order) { const id = st.m ? 'm' + st.m : st.t ? 't' + st.t : null; if (id) { D.frOf.set(id, k); D.recOf.set(id, st.rec); } }
  D.moreReady = get('more.json').then(m => { D.more = { ...m, ...(D.more || {}) }; for (const f of D.films) delete f._h; return D.more; }).catch(() => (D.more ||= {}));
  // خريطة العوالم بعد القائمة: لا تؤخر الرسم الأول. حين تصل يُعاد رسم ما يعتمد عليها
  D.worldsReady = get('worlds.json').then(w => { mergeWorlds(w); D.wok = true; refreshSlot(); tabsD(); if (ui.view === 'series') $('#series').innerHTML = seriesHTML(); apply(ui.sort === 'list'); }).catch(() => {});
  // ما أُضيف بالزر ولم يصل البناء بعد يبقى ظاهراً من الحفظ المحلي، ويُحذف منه عند وصوله
  // وما وصل من مكتبة Trakt (tknew، E118) ولم يُبنَ بعد ثلاثة أيام يُترك: أزلته هناك قبل أن تحمله دفعته إلى الملف
  try { const pend = JSON.parse(localStorage.getItem(PEND) || '[]'), keep = pend.filter(r => r?.film && !D.known.has(r.film.id) && !(r.film.src === 'tknew' && Date.now() - Date.parse(r.film.addedAt) > 3 * 86400e3)); D.more ||= {}; keep.forEach(r => adopt(r, false)); localStorage.setItem(PEND, JSON.stringify(keep)); } catch {}
  migrateTv();   // «شاهدته» القديم على مسلسل صار حلقاته المعروضة (E106)
  // رابط مباشر لعمل مكانه البوابة الأخرى (E116): الدراما الكورية في «دراماتي» وما سواها في «قائمة أفلامي»
  { const deep = location.hash.slice(1), x = /^[mt]\d+$/.test(deep) && D.pool.get(deep); if (x && !mine(x)) { location.replace(OTHER.href + '#' + deep); await new Promise(() => {}); } }
  // القاعة التي تركتها في هذا المتصفح، أو قاعة المسلسلات لرابط مسلسل مباشر
  { let h = ''; try { h = localStorage.getItem(HALL) || ''; } catch {} const deep = location.hash.slice(1); if (/^t\d+$/.test(deep) && D.byId.has(deep)) h = 'tv';
    if (h === 'tv' || h === 'series') { ui.view = h; hall = DRAMA || h === 'tv' ? 'tv' : 'grid'; } }
  renderGrid(); moodChips(); reroll(true); setView(ui.view, true); tabsD(); lift();   // والاقتراح لا يختار عمل +18 (tonightOk)

  // حين تغيب الترويسة ينزل زر البوابات إلى أول الشريط الثابت
  { const bar = $('.bar'), g = bar.querySelector('.gate'); new IntersectionObserver(([e]) => { const on = !e.isIntersecting; bar.classList.toggle('docked', on); g.tabIndex = on ? 0 : -1; g.setAttribute('aria-hidden', String(!on)); dockEye(on); }).observe($('.top')); }
  // تغيير وصل من جهاز آخر: نعيد قراءة السجل ونرسم
  // الأفلام مع Letterboxd، والمسلسلات (tرقم) مع Trakt (E87): سجلّها كله أول مرة، وأرقام مسلسلاتها في TMDB
  awake(() => { // ما يتصل بالخارج لا يبدأ في صفحة يجهّزها المتصفح في الخلفية حتى تُفتح
  // والمسلسلات حلقةً حلقة (E106): tvرقم|م-ح { on }، وسجلها كله tvرقم { e: حلقاتها، l } بجانب حال المسلسل
  // onState: النافذة المفتوحة تُرسم من جديد إلا وأنت تكتب في حقل منها (المزامنة تتكرر والمتابعة حيّة، E118)، ونافذة MyDramaList سطر Trakt فيها وحده (لا يُمحى ما لصقته)
  accInit({ guide: 'films', svcs: ['letterboxd', 'trakt'], build: BUILD, apply: accApply, emptyOk: true, onLinked: trkBack, live: 30e3, liveIf: l => !!l?.trakt?.on, grow: true, fresh: tkFresh,
    onState: () => { if ($('#lbx').open && !$('#lbx input:focus')) drawLbx(); if ($('#trk').open && !$('#trk input:focus')) drawTrk(); const row = DRAMA && $('#mdl').open && $('#mdl .md-trk'); if (row) row.outerHTML = mdlTrk(); drawAcct(); impNote(); },
    pack: m => m && 'on' in m ? { on: m.on ? 1 : 0 } : { s: m?.s || null, ...('r' in m ? { r: +m.r || 0, d: m.d || '' } : {}) },
    full: () => { const o = Object.fromEntries(Object.entries(P.films).filter(([k, v]) => /^[mt]\d+$/.test(k) && (v === 'watched' || v === 'next' || v === 'now' && k[0] === 't')));
      for (const f of D.pool.values()) if (isTv(f)) { const e = Object.keys(epsOf(f.id)); if (e.length) o['tv' + f.tmdb] = { e, l: P.films[f.id] === 'next' ? 1 : 0 }; } return o; },   // «التالي» وحده يكفيه tرقم
    // known: مسلسلات القائمة (وما أضفته للتو ولم يُبنَ بعد). extra: ما وصل من مكتبة Trakt وتعرضه الصفحة قبل أن يُبنى، فليس من القائمة بعد (E118)
    known: () => [...D.pool.values()].filter(f => f.kind === 'tv' && f.src !== 'tknew').map(f => f.tmdb), extra: () => [...D.pool.values()].filter(f => f.kind === 'tv' && f.src === 'tknew').map(f => f.tmdb) });
  drawAcct();
  initSync(id => { if (id !== 'films') return; try { P = { films: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {} renderGrid(); if (ui.view === 'series') $('#series').innerHTML = seriesHTML(); });
  });
  // ‎#add=اسم وسنة: من بوابة أخرى (ألعابي تقترح إضافة فيلم اقتُبس من لعبة) يفتح «أضف فيلماً» بالبحث عنه
  const h = location.hash.slice(1); if (h && D.byId.has(h)) openFilm(h, false);
  else if (h === 'letterboxd') { history.replaceState(null, '', location.pathname + location.search); openLbx(); }   // من «سجلّي» في دليلَي DC ومارفل (E90)
  else if (h.startsWith('add=')) { history.replaceState(null, '', location.pathname + location.search); openAdd(decodeURIComponent(h.slice(4)).slice(0, 120)); }
  else if (DRAMA && h === 'mdl') { history.replaceState(null, '', location.pathname + location.search); openMdl(); }   // استيراد MyDramaList (E116)
} catch (err) { $('#grid').innerHTML = '<p class="load">تعذّر تحميل القائمة. حدّث الصفحة.</p>'; lift(); console.error(err); }
