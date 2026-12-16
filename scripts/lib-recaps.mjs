// ملخصات «ما فات» (E120): ما حدث في كل جزء شاهدته من عمل لم تكمله، وما تحتاج أن تتذكره قبل الجزء الذي ينتظرك.
// صاحب الموقع: «اهم شي لاتختصر وتضحي بالملخصات … خلني بعد ما اقرا الملخص احس نفسي كاني شفت العمل من بدايته، وابيك ترفق صور».
// يكتبها Claude بالبحث في المصادر (docs/GAMES-CARE.md، قسم «ملخصات ما فات»)، وتُحفظ في data/recaps بنوع العمل ورقمه:
//   tv/<رقم TMDB>.json     مسلسل: { t, at, s: { "<الموسم>": { sum, pre, src } }, anth }
//   movie/<رقم TMDB>.json   فيلم من سلسلة: { t, at, sum, pre, src }
//   anime/<رقم MyAnimeList>.json  جزء من سلسلة أنمي: { t, at, sum, pre, src }
//   game/<رقم IGDB>.json   لعبة من سلسلة: { t, at, sum, pre, src }
// sum: ما حدث في هذا الجزء وحده، بلا حرف مما بعده: مشاهد بترتيبها [{ h: عنوان المشهد، e: [أرقام حلقاته في هذا الجزء]، p: النص }]
//   (فقرات يفصلها سطر فارغ)، أو نص واحد. وصور كل مشهد لقطات حلقاته (يجلبها البناء)، ولغير المسلسل والأنمي صور العمل بترتيبها.
// pre: ما تحتاجه قبل هذا الجزء، بعد كل ما قبله: { at: أين توقفت القصة (فقرات)، who: [[الاسم بحروفه، من هو وأين يقف]]، open: [خيط معلّق] }.
//   في المسلسل: pre الموسم 5 يُقرأ قبل الموسم 5. وفي غيره: pre الجزء يُقرأ قبله.
// src: روابط المصادر (https). anth: 1 لمسلسل حلقاته مستقلة (لا يحتاج ملخصاً). at: يوم الكتابة.
// وفهرس كل بوابة (recaps.json في بياناتها) يقول ما كُتب: { "t60574": "s1 s2 p2 p3", "a5114": "s p", "t42009": "x" }
import fs from 'node:fs';
import path from 'node:path';

export const KINDS = { tv: 't', movie: 'm', anime: 'a', game: 'g' };
export const PORTAL = { tv: 'films', movie: 'films', anime: 'anime', game: 'games' };   // بيانات أي بوابة يُكتب فيها
const AR = /[؀-ۿ]/, TAG = /<[a-z/!]/i, URL_OK = /^https:\/\/[^\s"<>]+$/;
const MAX = { sum: 90000, beat: 7000, beats: 160, at: 6000, who: 30, whoT: 500, open: 20, openT: 500 };

// يعيد قائمة الأخطاء في جزء واحد (sum وpre وsrc)
function part(p, where, errs, single) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return errs.push(`${where}: ليس كائناً`);
  const keys = Object.keys(p).filter(k => !['sum', 'pre', 'src', ...(single ? ['t', 'at', 'anth'] : [])].includes(k));
  if (keys.length) errs.push(`${where}: حقول غير معروفة ${keys.join(', ')}`);
  if (p.sum != null) {
    if (Array.isArray(p.sum)) {   // مشاهد بترتيبها
      if (!p.sum.length || p.sum.length > MAX.beats) errs.push(`${where}.sum: من مشهد إلى ${MAX.beats}`);
      let n = 0; p.sum.forEach((b, i) => { const w = `${where}.sum[${i}]`;
        if (!b || typeof b !== 'object' || Array.isArray(b)) return errs.push(`${w}: ليس كائناً`);
        const extra = Object.keys(b).filter(k => !['h', 'e', 'p'].includes(k)); if (extra.length) errs.push(`${w}: حقول غير معروفة ${extra.join(', ')}`);
        if (typeof b.p !== 'string' || !AR.test(b.p) || b.p.trim().length < 40) errs.push(`${w}.p: نص عربي مطلوب`); else { n += b.p.length; if (b.p.length > MAX.beat || TAG.test(b.p)) errs.push(`${w}.p: طويل أو فيه وسم`); }
        if (b.h != null && (typeof b.h !== 'string' || !b.h.trim() || b.h.length > 140 || TAG.test(b.h))) errs.push(`${w}.h: عنوان قصير`);
        if (b.e != null && (!Array.isArray(b.e) || !b.e.length || b.e.length > 60 || b.e.some(x => !Number.isInteger(x) || x < 0 || x > 3000))) errs.push(`${w}.e: أرقام حلقات`); });
      if (n && n < 160) errs.push(`${where}.sum: قصير جداً (${n} حرفاً)`); if (n > MAX.sum) errs.push(`${where}.sum: أطول من ${MAX.sum}`);
    } else if (typeof p.sum !== 'string' || !AR.test(p.sum)) errs.push(`${where}.sum: نص عربي أو مشاهد`);
    else { if (p.sum.length < 160) errs.push(`${where}.sum: قصير جداً (${p.sum.length} حرفاً)`); if (p.sum.length > MAX.sum) errs.push(`${where}.sum: أطول من ${MAX.sum}`); if (TAG.test(p.sum)) errs.push(`${where}.sum: فيه وسم HTML`); } }
  if (p.pre != null) { const r = p.pre;
    if (typeof r !== 'object' || Array.isArray(r)) errs.push(`${where}.pre: ليس كائناً`);
    else {
      const extra = Object.keys(r).filter(k => !['at', 'who', 'open'].includes(k)); if (extra.length) errs.push(`${where}.pre: حقول غير معروفة ${extra.join(', ')}`);
      if (typeof r.at !== 'string' || !AR.test(r.at) || r.at.length < 80) errs.push(`${where}.pre.at: فقرة عربية مطلوبة`); else if (r.at.length > MAX.at || TAG.test(r.at)) errs.push(`${where}.pre.at: طويلة أو فيها وسم`);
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
        part(p, `${where}.s.${n}`, errs, false); if (p?.sum) tokens.push('s' + +n); if (p?.pre) tokens.push('p' + +n); if (+n === 1 && p?.pre) errs.push(`${where}.s.1.pre: لا شيء قبل الموسم الأول`); } }
    if (!doc.anth && !tokens.length) errs.push(`${where}: لا ملخص فيه`);
  } else {
    part(doc, where, errs, true); if (doc.sum) tokens.push('s'); if (doc.pre) tokens.push('p');
    if (!tokens.length) errs.push(`${where}: لا ملخص فيه`);
  }
  // ترتيب ثابت للفهرس: s ثم p ثم x، وبالأرقام
  tokens.sort((a, b) => a[0] === b[0] ? (+a.slice(1) || 0) - (+b.slice(1) || 0) : 'spx'.indexOf(a[0]) - 'spx'.indexOf(b[0]));
  return { errs, tokens };
}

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
  : { t: doc.t, ...(doc.sum ? { sum: doc.sum } : {}), ...(doc.pre ? { pre: doc.pre } : {}), src: doc.src || [], ...m };
// أرقام الحلقات التي ذكرتها مشاهد جزء
export const epsOf = p => Array.isArray(p?.sum) ? [...new Set(p.sum.flatMap(b => b.e || []))].sort((a, b) => a - b) : [];
