// ملخصات «ما فات» (E120): ما حدث في كل جزء شاهدته من عمل لم تكمله، وما تحتاج أن تتذكره قبل الجزء الذي ينتظرك.
// صاحب الموقع: «اهم شي لاتختصر وتضحي بالملخصات … خلني بعد ما اقرا الملخص احس نفسي كاني شفت العمل من بدايته، وابيك ترفق صور».
// يكتبها Claude بالبحث في المصادر (docs/GAMES-CARE.md، قسم «ملخصات ما فات»)، وتُحفظ في data/recaps بنوع العمل ورقمه:
//   tv/<رقم TMDB>.json     مسلسل: { t, at, s: { "<الموسم>": { sum, pre, src } }, anth }
//   movie/<رقم TMDB>.json   فيلم من سلسلة: { t, at, sum, pre, src }
//   anime/<رقم MyAnimeList>.json  جزء من سلسلة أنمي: { t, at, sum, pre, src }
//   game/<رقم IGDB>.json   لعبة من سلسلة: { t, at, sum, pre, src }
// sum: ما حدث في هذا الجزء وحده، بلا حرف مما بعده: مشاهد بترتيبها [{ h: عنوان المشهد، e: [أرقام حلقاته في هذا الجزء]، p: النص }]
//   (فقرات يفصلها سطر فارغ)، أو نص واحد. وصور كل مشهد لقطات حلقاته (يجلبها البناء)، ولغير المسلسل والأنمي صور العمل بترتيبها.
//   ولكل مشهد (E121، «تعطي صورة للشخصية هذه وانت قاعد تتكلم عنها، ونفس الشيء بالنسبة للمقاطع بما يناسب الحدث»):
//   v: مقطع رسمي لحدث المشهد نفسه (رقمه في YouTube من مقاطع العمل الرسمية التي يحفظها البناء: data/generated/recaps/media.json، المفتاح <العمل>/vl)،
//   i: لقطة الحدث في مشهد فيلم (E129): اسم ملفها (أو حتى ثلاثة) في معرض الفيلم من موسوعته (recaps-care.mjs shots يعرضها)،
//   c: [شخصيات تظهر صورتها في هذا المشهد بأسمائها اللاتينية كما كُتبت] للحظاتها المهمة (خطف، موت، عودة، كشف). وصورة كل شخصية
//   تظهر وحدها عند أول ذكر لها بالصيغة «الاسم العربي» (Latin Name)، إن كان لها رسم (الأنمي: AniList ثم MyAnimeList؛ لا صور لممثلين).
// rem: «تذكّر» (E130): ما يثبت في الذاكرة من هذا الجزء [{ k: نوعه (REM)، h: المعلومة نفسها في عنوان، p: سببها أو دليلها في سطرين،
//   f: اسم العمل السابق الذي جاء منه الخيط، وصورتها واحدة مما يلي: i: لقطة من معرض الفيلم (وفي pre: «m1726/اسم الملف»)، أو e: حلقة لقطتها
//   (رقمها في هذا الجزء، وفي pre: [الموسم أو مفتاح الجزء، رقمها])، وإلا c: صاحبها (اسم لاتيني) فصورته }].
//   وفي pre أيضاً (pre.rem): أهم ذلك من كل ما سبق، فيظهر في «قبل أن تكمل» فوق شخصياتها.
// pre: ما تحتاجه قبل هذا الجزء، بعد كل ما قبله: { at: أين توقفت القصة (فقرات)، who: [[الاسم بحروفه، من هو وأين يقف]]، open: [خيط معلّق] }.
//   في المسلسل: pre الموسم 5 يُقرأ قبل الموسم 5. وفي غيره: pre الجزء يُقرأ قبله.
// src: روابط المصادر (https). anth: 1 لمسلسل حلقاته مستقلة (لا يحتاج ملخصاً). at: يوم الكتابة.
// وفهرس كل بوابة (recaps.json في بياناتها) يقول ما كُتب: { "t60574": "s1 s2 p2 p3", "a5114": "s p", "t42009": "x" }
import fs from 'node:fs';
import path from 'node:path';

export const KINDS = { tv: 't', movie: 'm', anime: 'a', game: 'g' };
export const PORTAL = { tv: 'films', movie: 'films', anime: 'anime', game: 'games' };   // بيانات أي بوابة يُكتب فيها
const AR = /[؀-ۿ]/, TAG = /<[a-z/!]/i, URL_OK = /^https:\/\/[^\s"<>]+$/, YT = /^[\w-]{6,20}$/, IMG_FILE = /^[^<>|\[\]{}\/]{1,180}\.(?:jpe?g|png|webp)$/i;
const MAX = { sum: 250000, beat: 7000, beats: 400, at: 6000, who: 30, whoT: 500, open: 20, openT: 500, rem: 24, remH: 90, remT: 600 };
// «تذكّر» (E130): أنواع المعلومات
export const REM = ['power', 'weak', 'secret', 'why', 'vow', 'item', 'bond', 'link'];   // قدرة، نقطة ضعف، سر أو هوية، لماذا انتهى كما انتهى، وعد أو صفقة أو لعنة، شيء ومن يملكه، علاقة، خيط من عمل سابق
function rems(l, w, errs, kind, pre) { if (!Array.isArray(l) || !l.length || l.length > MAX.rem) return errs.push(`${w}: من معلومة إلى ${MAX.rem}`);
  l.forEach((x, i) => { const at = `${w}[${i}]`; if (!x || typeof x !== 'object' || Array.isArray(x)) return errs.push(`${at}: ليس كائناً`);
    const extra = Object.keys(x).filter(k => !['k', 'h', 'p', 'c', 'f', 'i', 'e'].includes(k)); if (extra.length) errs.push(`${at}: حقول غير معروفة ${extra.join(', ')}`);
    if (!REM.includes(x.k)) errs.push(`${at}.k: ${REM.join(' أو ')}`); if (x.k === 'link' && !x.f) errs.push(`${at}.f: الخيط باسم العمل الذي جاء منه`);
    if (x.i != null && (kind !== 'movie' || typeof x.i !== 'string' || !(pre ? /^m\d{1,8}\// : /^/).test(x.i) || !IMG_FILE.test(pre ? x.i.replace(/^m\d+\//, '') : x.i))) errs.push(`${at}.i: لقطة من معرض الفيلم${pre ? ' بمفتاحه («m1726/اسم الملف»)' : ''}`);
    if (x.e != null && !(pre ? Array.isArray(x.e) && x.e.length === 2 && (Number.isInteger(x.e[0]) || /^[tag]\d{1,8}$/.test(x.e[0])) && Number.isInteger(x.e[1]) : Number.isInteger(x.e))) errs.push(`${at}.e: ${pre ? '[الموسم أو مفتاح الجزء، رقم الحلقة]' : 'رقم حلقة'}`);
    if (typeof x.h !== 'string' || !AR.test(x.h) || x.h.length > MAX.remH || TAG.test(x.h)) errs.push(`${at}.h: المعلومة في عنوان عربي حتى ${MAX.remH} حرفاً`);
    if (typeof x.p !== 'string' || !AR.test(x.p) || x.p.trim().length < 40 || x.p.length > MAX.remT || TAG.test(x.p)) errs.push(`${at}.p: شرحها بالعربية من 40 إلى ${MAX.remT} حرف`);
    for (const k of ['c', 'f']) if (x[k] != null && (typeof x[k] !== 'string' || !/\p{Script=Latin}/u.test(x[k]) || x[k].length > 70 || TAG.test(x[k]))) errs.push(`${at}.${k}: ${k === 'c' ? 'اسم شخصية لاتيني واحد' : 'اسم عمل سابق بحروفه اللاتينية'}`); }); }

// يعيد قائمة الأخطاء في جزء واحد (sum وpre وsrc)
function part(p, where, errs, single, kind) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return errs.push(`${where}: ليس كائناً`);
  const keys = Object.keys(p).filter(k => !['sum', 'rem', 'pre', 'src', ...(single ? ['t', 'at', 'anth'] : [])].includes(k));
  if (keys.length) errs.push(`${where}: حقول غير معروفة ${keys.join(', ')}`);
  if (p.sum != null) {
    if (Array.isArray(p.sum)) {   // مشاهد بترتيبها
      if (!p.sum.length || p.sum.length > MAX.beats) errs.push(`${where}.sum: من مشهد إلى ${MAX.beats}`);
      let n = 0; p.sum.forEach((b, i) => { const w = `${where}.sum[${i}]`;
        if (!b || typeof b !== 'object' || Array.isArray(b)) return errs.push(`${w}: ليس كائناً`);
        const extra = Object.keys(b).filter(k => !['h', 'e', 'p', 'v', 'c', 'i'].includes(k)); if (extra.length) errs.push(`${w}: حقول غير معروفة ${extra.join(', ')}`);
        if (b.v != null && !(typeof b.v === 'string' ? YT.test(b.v) : Array.isArray(b.v) && b.v.length && b.v.length <= 2 && b.v.every(k => typeof k === 'string' && YT.test(k)))) errs.push(`${w}.v: رقم مقطع YouTube أو اثنان`);
        if (b.i != null && (kind !== 'movie' || ![].concat(b.i).length || [].concat(b.i).length > 3 || [].concat(b.i).some(f => typeof f !== 'string' || !IMG_FILE.test(f)))) errs.push(`${w}.i: اسم ملف لقطة من معرض الفيلم، أو حتى ثلاثة (للأفلام وحدها)`);
        if (b.c != null && (!Array.isArray(b.c) || !b.c.length || b.c.length > 8 || b.c.some(n => typeof n !== 'string' || !/\p{Script=Latin}/u.test(n) || n.length > 60 || TAG.test(n)))) errs.push(`${w}.c: [أسماء لاتينية] حتى 8`);
        if (typeof b.p !== 'string' || !AR.test(b.p) || b.p.trim().length < 40) errs.push(`${w}.p: نص عربي مطلوب`); else { n += b.p.length; if (b.p.length > MAX.beat || TAG.test(b.p)) errs.push(`${w}.p: طويل أو فيه وسم`); }
        if (b.h != null && (typeof b.h !== 'string' || !b.h.trim() || b.h.length > 140 || TAG.test(b.h))) errs.push(`${w}.h: عنوان قصير`);
        if (b.e != null && (!Array.isArray(b.e) || !b.e.length || b.e.length > 60 || b.e.some(x => !Number.isInteger(x) || x < 0 || x > 3000))) errs.push(`${w}.e: أرقام حلقات`); });
      if (n && n < 160) errs.push(`${where}.sum: قصير جداً (${n} حرفاً)`); if (n > MAX.sum) errs.push(`${where}.sum: أطول من ${MAX.sum}`);
    } else if (typeof p.sum !== 'string' || !AR.test(p.sum)) errs.push(`${where}.sum: نص عربي أو مشاهد`);
    else { if (p.sum.length < 160) errs.push(`${where}.sum: قصير جداً (${p.sum.length} حرفاً)`); if (p.sum.length > MAX.sum) errs.push(`${where}.sum: أطول من ${MAX.sum}`); if (TAG.test(p.sum)) errs.push(`${where}.sum: فيه وسم HTML`); } }
  if (p.rem != null) { if (p.sum == null) errs.push(`${where}.rem: «تذكّر» الجزء بلا ملخصه`); rems(p.rem, `${where}.rem`, errs, kind, false); }
  if (p.pre != null) { const r = p.pre;
    if (typeof r !== 'object' || Array.isArray(r)) errs.push(`${where}.pre: ليس كائناً`);
    else {
      const extra = Object.keys(r).filter(k => !['at', 'rem', 'who', 'open'].includes(k)); if (extra.length) errs.push(`${where}.pre: حقول غير معروفة ${extra.join(', ')}`);
      if (typeof r.at !== 'string' || !AR.test(r.at) || r.at.length < 80) errs.push(`${where}.pre.at: فقرة عربية مطلوبة`); else if (r.at.length > MAX.at || TAG.test(r.at)) errs.push(`${where}.pre.at: طويلة أو فيها وسم`);
      if (r.rem != null) rems(r.rem, `${where}.pre.rem`, errs, kind, true);
      if (r.who != null) { if (!Array.isArray(r.who) || r.who.length > MAX.who || r.who.some(x => !Array.isArray(x) || x.length !== 2 || typeof x[0] !== 'string' || !x[0].trim() || typeof x[1] !== 'string' || !AR.test(x[1]) || x[1].length > MAX.whoT || TAG.test(x.join(''))))
        errs.push(`${where}.pre.who: [[الاسم، وصفه بالعربية]] حتى ${MAX.who}`); }
      if (r.open != null) { if (!Array.isArray(r.open) || r.open.length > MAX.open || r.open.some(x => typeof x !== 'string' || !AR.test(x) || x.length > MAX.openT || TAG.test(x)))
        errs.push(`${where}.pre.open: جمل عربية حتى ${MAX.open}`); }
    } }
  if ((p.sum != null || p.pre != null) && (!Array.isArray(p.src) || !p.src.length || p.src.some(u => typeof u !== 'string' || !URL_OK.test(u)))) errs.push(`${where}.src: رابط مصدر واحد على الأقل (https)`);
  if (p.src != null && p.sum == null && p.pre == null) errs.push(`${where}: مصادر بلا ملخص`);
}

// يفحص ملفاً واحداً ويعيد { errs, tokens } (tokens: ما يدخل الفهرس)
export function checkRecap(kind, id, doc) {
  const errs = [], tokens = []; const where = `${kind}/${id}`;
  if (!KINDS[kind]) return { errs: [`${where}: نوع غير معروف`], tokens };
  if (!/^\d{1,8}$/.test(String(id))) errs.push(`${where}: الرقم غير صالح`);
  if (!doc || typeof doc !== 'object') return { errs: [...errs, `${where}: ليس JSON كائناً`], tokens };
  if (typeof doc.t !== 'string' || !doc.t.trim()) errs.push(`${where}.t: اسم العمل مطلوب`);
  if (doc.at != null && !/^\d{4}-\d{2}-\d{2}$/.test(doc.at)) errs.push(`${where}.at: YYYY-MM-DD`);
  if (kind === 'tv') {
    const extra = Object.keys(doc).filter(k => !['t', 'at', 's', 'anth'].includes(k)); if (extra.length) errs.push(`${where}: حقول غير معروفة ${extra.join(', ')}`);
    if (doc.anth != null && doc.anth !== 1) errs.push(`${where}.anth: 1 أو لا شيء`);
    if (doc.anth === 1) tokens.push('x');
    if (doc.s != null) { if (typeof doc.s !== 'object' || Array.isArray(doc.s)) errs.push(`${where}.s: كائن بأرقام المواسم`);
      else for (const [n, p] of Object.entries(doc.s)) { if (!/^\d{1,3}$/.test(n)) { errs.push(`${where}.s: «${n}» ليس رقم موسم`); continue; }
        part(p, `${where}.s.${n}`, errs, false, kind); if (p?.sum) tokens.push('s' + +n); if (p?.pre) tokens.push('p' + +n); if (+n === 1 && p?.pre) errs.push(`${where}.s.1.pre: لا شيء قبل الموسم الأول`);
        for (const x of p?.pre?.rem || []) if (Array.isArray(x?.e) && Number.isInteger(x.e[0]) && x.e[0] >= +n) errs.push(`${where}.s.${n}.pre.rem: «${x.h}» من الموسم ${x.e[0]}، وهذا يُقرأ قبل الموسم ${n} (حرق)`); } }
    if (!doc.anth && !tokens.length) errs.push(`${where}: لا ملخص فيه`);
  } else {
    part(doc, where, errs, true, kind); if (doc.sum) tokens.push('s'); if (doc.pre) tokens.push('p');
    if (!tokens.length) errs.push(`${where}: لا ملخص فيه`);
  }
  // ترتيب ثابت للفهرس: s ثم p ثم x، وبالأرقام
  tokens.sort((a, b) => a[0] === b[0] ? (+a.slice(1) || 0) - (+b.slice(1) || 0) : 'spx'.indexOf(a[0]) - 'spx'.indexOf(b[0]));
  return { errs, tokens };
}

// ---------- الكمال (E128): «خلّها كاملة». أقل طول لجزء شاهده بعدد حروفه، علامة تحذير لا هدف: المقياس الأول أن يُفهم ويغطي ما يحتاجه قبل الجزء التالي (docs/GAMES-CARE.md)
// ep وepLong وepShort: لكل حلقة، حسب طولها (35 دقيقة فأكثر، ودون 15)؛ وlong: لجزء أنمي فوق longFrom حلقة، وفيه مشهد لكل span حلقات على الأكثر، وما دونه مشهد لكل حلقة؛
// وfilm للفيلم، وfilmMid لما دون ساعة، وfilmShort لما دون 40 دقيقة
export const FULL = { ep: 450, epLong: 800, epShort: 250, long: 350, longFrom: 60, span: 3, film: 5000, filmMid: 2500, filmShort: 1000, game: 6000 };
// p: جزء (sum)، وmin: دقائق الحلقة أو الفيلم إن عُرفت. يعيد null لما لا مشاهد فيه، وإلا { n حروفه، want أقل ما يُقبل، eps، wide: مشاهد جمعت حلقات أكثر مما يُسمح }
export function fullness(kind, p, min = 0) {
  const bs = Array.isArray(p?.sum) ? p.sum : p?.sum ? [{ p: p.sum }] : []; if (!bs.length) return null;
  const n = bs.reduce((k, b) => k + (b.p || '').length, 0), eps = epsOf(p).length, big = kind === 'anime' && eps > FULL.longFrom, tiny = min > 0 && min < 15;
  const each = big ? FULL.long : min >= 35 ? FULL.epLong : tiny ? FULL.epShort : FULL.ep;
  const want = kind === 'tv' || eps > 1 ? Math.max(eps, 1) * each : kind === 'game' ? FULL.game : tiny ? FULL.epShort : min && min < 40 ? FULL.filmShort : min && min < 60 ? FULL.filmMid : FULL.film;
  return { n, want, eps, wide: bs.filter(b => (b.e || []).length > (big ? FULL.span : 1)).length }; }

// كل الملفات: [{ kind, id, key, file, doc, errs, tokens }]
export function loadRecaps(root) {
  const out = [], dir = path.join(root, 'data/recaps');
  for (const kind of Object.keys(KINDS)) { const d = path.join(dir, kind); if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).sort()) { if (!f.endsWith('.json')) continue; const id = f.slice(0, -5), file = path.join(d, f); let doc = null, bad = null;
      try { doc = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { bad = `${kind}/${f}: JSON غير صالح (${e.message})`; }
      const r = bad ? { errs: [bad], tokens: [] } : checkRecap(kind, id, doc);
      out.push({ kind, id: +id, key: KINDS[kind] + id, file, doc, ...r }); } }
  return out;
}
// نسخة البوابة من الملف: الحقول التي تعرضها الصفحة وحدها
// m: ما يجلبه البناء من صور ومقاطع (build-recaps.mjs): للمسلسل لكل موسم { st: { حلقة: [لقطة، اسمها] }, v: [{ k, n }] }، ولغيره { st, v, img, ch }
export const slim = (kind, doc, m = {}) => kind === 'tv'
  ? { t: doc.t, ...(doc.anth ? { anth: 1 } : {}), s: Object.fromEntries(Object.entries(doc.s || {}).map(([n, p]) => [n, { ...p, ...(m.s?.[n] || {}) }])) }
  : { t: doc.t, ...(doc.sum ? { sum: doc.sum } : {}), ...(doc.rem ? { rem: doc.rem } : {}), ...(doc.pre ? { pre: doc.pre } : {}), src: doc.src || [], ...m };
// أرقام الحلقات التي ذكرتها مشاهد جزء
export const epsOf = p => Array.isArray(p?.sum) ? [...new Set(p.sum.flatMap(b => b.e || []))].sort((a, b) => a - b) : [];

// ---------- صور الشخصيات (E121): الاسم كما كُتب في الملخص («Rin Tohsaka»، «Saber»، «Taiga») مطابقاً لشخصية في قائمة العمل
// الأسماء اللاتينية في المشاهد بالصيغة «الاسم العربي» (Latin Name): [[اللاتيني، العربي]] بترتيب ورودها
export const namesIn = text => [...String(text || '').matchAll(/«([^«»]{1,40})»\s*\(([^()]{2,60})\)/g)].map(m => [m[2].trim(), m[1].trim()]).filter(([l]) => /\p{Script=Latin}/u.test(l));
// مفتاح المطابقة: بلا علامات ولا ترتيب، وحروف المد في الرومنة اليابانية واحدة (Tohsaka = Toosaka = Tosaka، Souichirou = Soichiro)
// وما بين قوسين بحروف غير لاتينية يسقط («Saber (セイバー)» = Saber)، وما بحروف لاتينية يبقى جزءاً من الاسم («EMIYA (Assassin)» غير EMIYA)، والحرف الواحد لا يُعدّ كلمة («U.A.»)
const fold = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\(([^)]*)\)/g, (m, x) => /[a-z]/.test(x) ? ` ${x} ` : ' ').replace(/[’'`]/g, '')
  .replace(/ou/g, 'o').replace(/oh(?![aeiou])/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o').replace(/[^a-z0-9]+/g, ' ').trim();
const toks = s => fold(s).split(' ').filter(x => x.length > 1), nk = s => toks(s).sort().join(' ');
// list: [{ n: الاسم الكامل، f: الاسم الأول، a: [أسماء أخرى]، u: الرسم }]. المطابقة بدرجات، والدرجة لا تُقبل إلا بشخصية واحدة:
// الاسم الكامل، ثم اسم آخر له («Saber» لـArtoria Pendragon)، ثم الاسم الأول وحده («Taiga»)، ثم اسم من كلمتين فأكثر كله في اسمه الكامل،
// أو بترتيبه متصلاً في اسم آخر له («Present Mic» في «Voice Hero: Present Mic»، لا «All For One» في «Second Generation One For All User»).
// واسم العائلة وحده لا يُطابق («Emiya» اثنان، و«Ryuudou» معبد لا شخصية). واسم كُتب معه لقبه بين قوسين («Toya Todoroki (Dabi)») يُطابق بدونه أيضاً
export function matchChar(name, list) { const k = nk(name), t = toks(name); if (!k) return null;
  const one = f => { const hit = list.filter(f); return hit.length === 1 ? hit[0] : null; }, at = f => list.some(f);
  const all = s => t.every(x => toks(s).includes(x)), run = s => ` ${toks(s).join(' ')} `.includes(` ${t.join(' ')} `);
  for (const f of [c => nk(c.n) === k, c => (c.a || []).some(a => nk(a) === k), c => t.length === 1 && c.f && nk(c.f) === k,
    c => t.length > 1 && (all(c.n) || (c.a || []).some(run))]) if (at(f)) return one(f);
  const bare = String(name).replace(/\([^)]*\)/g, ' ').trim(); return bare && bare !== String(name).trim() ? matchChar(bare, list) : null; }
// كل اسم في نص الجزء يحتاج صورة (مشاهده و«تذكّر» وشخصيات c)، بترتيب وروده
export const namesOf = p => !p ? [] : [...new Set([...(Array.isArray(p.sum) ? p.sum.flatMap(b => [...namesIn(b.p).map(x => x[0]), ...(b.c || [])]) : namesIn(p.sum).map(x => x[0])),
  ...[...(p.rem || []), ...(p.pre?.rem || [])].map(x => x.c).filter(Boolean), ...namesIn(p.pre?.at).map(x => x[0]), ...(p.pre?.who || []).map(w => w[0])])];
// { الاسم كما كُتب: الرسم } من قائمة العمل
export function charsFor(p, list) { const out = {}; if (!list?.length || !p) return out;
  for (const n of namesOf(p)) { const c = matchChar(n, list); if (c?.u) out[n] = c.u; }
  return out; }

// ---------- مقاطع المشاهد (E121): الحلقة التي يسمّيها اسم المقطع («S2E6»، «2x06»، «Season 2 Episode 6»، «Series 2, Episode 6 Clip»، «Episode 206»)
// season: موسم القائمة (قائمة مقاطع الموسم تكفيها «Episode 6»)، وstrict: قائمة المسلسل كله فلا يُقبل إلا ما يسمّي الموسم أيضاً
export function clipEp(name, season, strict = false) { const s = String(name || ''), num = x => parseInt(x, 10);
  let m = /\bS(?:eason)?\s*0*(\d{1,2})\s*[,:\-–]?\s*E(?:p(?:isode)?)?\.?\s*0*(\d{1,3})\b/i.exec(s) || /\b0*(\d{1,2})x0*(\d{1,3})\b/i.exec(s) || /\b(?:Season|Series)\s+0*(\d{1,2})\s*[,:\-–]?\s*(?:Episode|Ep\.?)\s*0*(\d{1,3})\b/i.exec(s);
  if (m) return num(m[1]) === season ? num(m[2]) : null;
  if (strict) return null;
  m = /\b(?:Episode|Ep\.?)\s*#?\s*0*(\d{1,3})\b/i.exec(s); if (!m) return null; const e = num(m[1]);
  // «Episode 206» عند NBC: الموسم ثم الحلقة
  return e >= 100 ? (Math.floor(e / 100) === season && e % 100 > 0 && e % 100 <= 40 ? e % 100 : null) : e; }
