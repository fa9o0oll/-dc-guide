// قائمة MyDramaList المنسوخة (E116): MyDramaList لا يعطي أي موقع قائمتك، فلا ملف تصدير ولا واجهة مفتوحة (واجهته الرسمية تجربة مغلقة)،
// فتُنسخ صفحة القائمة نفسها كما هي (تحديد الكل ثم نسخ) وتُقرأ هنا. ويُقرأ النسخ بأشكاله: صفحة القائمة كما هي اليوم (ديسمبر 2026: لكل حال
// عنوانها «Watching» و«Completed» و«Plan to Watch»… ثم جدولها بخلايا مجدولة، وجدول «Plan to Watch» بعمودي Episode وPriority بدل Score
// وProgress، وتحت كل جدول سطر إحصائه «DRAMAS6 TV SHOWS0…»، وفوقها شريط تصفية بأسماء الأحوال كلها)، والقديمة (تحت اسم العمل سطر مثل
// «Korean Drama»)، والجدول الواحد بعمود «Status» (وفي صفحتك أنت زرّا − و+ حول التقدم). والمرساة في كل صف ثلاثة حقول متتالية: البلد والسنة والنوع (South Korea 2021 Drama)، واسم العمل آخر نص قبلها
// (لا رقم صفه ولا حاله ولا سطر جنسيته)، وبعدها التقييم والتقدم (12/16). ونسخ بلا علامات جدولة (سطر واحد للصف) يُفك أيضاً.
// لا يعتمد على شيء في الصفحة، فيُفحص وحده في tests/drama.test.mjs.
const STATUS = [[/^(currently )?watching$/i, 'watching'], [/^completed$/i, 'completed'], [/^plan to watch$/i, 'plan'], [/^on[- ]?hold$/i, 'hold'], [/^dropped$/i, 'dropped'], [/^not interested$/i, 'no']];
const COUNTRY = 'South Korea|Korea|Japan|China|Taiwan|Hong Kong|Thailand|Philippines|Singapore|Malaysia|Vietnam|Indonesia|Myanmar|Cambodia|Mongolia|India|Laos|Macau';
const TYPE = 'Drama|Movie|TV Show|Special|Mini Drama|Web Drama|Mini-Drama|Variety Show';
const ANCHOR = new RegExp(`^(${COUNTRY})\\s+(\\d{4})\\s+(${TYPE})(?:\\s+(.*))?$`, 'i'), IS_COUNTRY = new RegExp(`^(${COUNTRY})$`, 'i'), IS_TYPE = new RegExp(`^(${TYPE})$`, 'i');
// سطر جنسية العمل تحت اسمه («Korean Drama»، «Thai Movie»…)، ورؤوس الأعمدة، وما حول التقدم
const LABEL = new RegExp(`^(korean|japanese|chinese|taiwanese|thai|hong kong|filipino|singaporean|malaysian|vietnamese|indonesian|mongolian|indian)\\s+(${TYPE}|series)$`, 'i');
const HEAD = /^(#|title|status|country|year|type|score|my score|mdl score|progress|episodes?|priority|genres?|tags|started( date)?|finished( date)?|watched( date)?|notes?|rewatched|last updated|airing)$/i;
const PROG = /^[−\-–]?\s*(\d+|\?)\s*\/\s*(\d+|\?)\s*\+?$/, NUM = /^\d+(\.\d+)?$/, PM = /^[−+\-–]$/;
const statusOf = t => { const x = t.replace(/\s*\(?\d+\)?$/, ''); return STATUS.find(([rx]) => rx.test(x))?.[1] || ''; };   // وقد يلحق العنوانَ عددُه

// النص المنسوخ حقولاً: كل سطر وكل خلية (علامة الجدولة) حقل، وصف منسوخ في سطر واحد يُفك إلى حقوله
function cells(text) {
  const out = [];
  for (const raw of String(text || '').replace(/\r\n?/g, '\n').replace(/[   ]/g, ' ').split(/[\n\t]/)) {
    const t = raw.replace(/\s+/g, ' ').trim(); if (!t) continue;
    const m = ANCHOR.exec(t);
    if (m) { out.push(m[1], m[2], m[3], ...(m[4] ? m[4].replace(/([−+])\s*(?=\d|\?)/g, '$1 ').replace(/(\d|\?)\s*([−+])$/, '$1 $2').split(' ') : [])); continue; }
    out.push(t);
  }
  return out;
}
const isTitle = t => !statusOf(t) && !HEAD.test(t) && !/^#\s/.test(t) && !NUM.test(t) && !PM.test(t) && !PROG.test(t) && !LABEL.test(t) && !/^(welcome to .* list|edit|share|ﾠ)$/i.test(t);

// items: { title, country, year, type, status, seen, total }. status: watching وcompleted وplan وhold وdropped وno (غير مهتم)
export function parseMdl(text) {
  const c = cells(text), items = []; let status = '', from = 0;
  for (let i = 0; i + 2 < c.length; i++) {
    if (!(IS_COUNTRY.test(c[i]) && /^\d{4}$/.test(c[i + 1]) && IS_TYPE.test(c[i + 2]))) continue;
    // ما قبل المرساة من آخر صف: حاله إن ذُكر، واسم العمل آخر نص فيه (ولصيق رقم صفه إن نُسخ بلا جدولة: «12 Signal»)
    let title = '', lastNum = false;
    for (let j = from; j < i; j++) { const t = c[j], s = statusOf(t); if (s) { status = s; lastNum = false; continue; }
      if (isTitle(t)) { let x = t.replace(/\s+airing$/i, ''); if (!lastNum && /^\d+\s+\S/.test(x)) x = x.replace(/^\d+\s+/, ''); if (x) title = x; }
      lastNum = /^\d+$/.test(t); }
    // بعد المرساة: التقييم والتقدم (وزرّا − و+)، أو عدد الحلقات في «Plan to Watch»
    let k = i + 3, seen = null, total = null;
    for (; k < c.length && k < i + 8; k++) { const t = c[k], p = PROG.exec(t);
      if (p) { seen = p[1] === '?' ? 0 : +p[1]; total = p[2] === '?' ? null : +p[2]; k++; break; }
      if (!(NUM.test(t) || PM.test(t) || /^(high|medium|low)$/i.test(t))) break;
      // جدول «Plan to Watch» بعمودي Episode وPriority بلا تقييم ولا تقدم: أول عدد صحيح عدد الحلقات، وما بعده رقم الصف التالي فلا يؤخذ
      // (وإلا صار عدد الحلقات رقم الصف التالي، والتصق رقم صفه باسمه: «18 Again» تصير «Again»). وعدد يليه تقدم تقييم لا عدد حلقات
      if (status === 'plan' && /^\d+$/.test(t) && +t > 0 && !PROG.test(c[k + 1] || '') && !PM.test(c[k + 1] || '')) { total = +t; k++; break; } }
    const year = +c[i + 1] || null, type = c[i + 2].replace(/\b\w/g, x => x.toUpperCase()).replace('Tv ', 'TV '), country = c[i].replace(/^korea$/i, 'South Korea');
    from = k; i = k - 1; if (!title) continue;
    items.push({ title, country, year: year > 1900 ? year : null, type, status: status || 'plan', seen: seen ?? 0, total });
  }
  // العمل المكرر (نُسخت الصفحة مرتين مثلاً) مرة واحدة
  const seenKey = new Set();
  return items.filter(x => { const key = `${x.title.toLowerCase()}|${x.year}|${x.type}`; if (seenKey.has(key)) return false; seenKey.add(key); return true; });
}

// ما يدخل «دراماتي»: الكوري مما ليس فيلماً (والبرامج الكورية معه)، إلا «غير مهتم»؛ والباقي يُعدّ ويُترك
export function splitMdl(items) {
  const kr = [], films = [], other = [], no = [];
  for (const x of items) (x.status === 'no' ? no : x.country !== 'South Korea' ? other : /movie/i.test(x.type) ? films : kr).push(x);
  return { kr, films, other, no };
}

// لاحقة الموسم في اسم MyDramaList: كل موسم عمل وحده هناك («Squid Game Season 2»، «Kingdom 2»، «The Uncanny Counter 2: Counter Punch»)،
// وهو موسم في المسلسل نفسه في TMDB. ولا يُعدّ رقم في وسط الاسم ولا سنة («Reply 1988»، «The 8 Show»، «18 Again»). وكذلك أجزاء الموسم الواحد (part)
export function seasonOf(title) {
  const t = String(title || '').trim();
  // «Part 2» جزء من الموسم نفسه لا موسم («Duty after School: Part 1»، «The Glory Part 2»): المسلسل الأصل وموسمه الأول، ورقم الجزء في part
  const p = /^(.+?)(?:\s*[:\-–]\s*|\s+)part\s*(\d)(?:\s*[:.\-–].*)?$/i.exec(t); if (p) return { base: p[1].trim(), n: 1, part: +p[2] };
  const m = /^(.+?)(?:\s*[:\-–]\s*|\s+)season\s*(\d{1,2})(?:\s*[:\-–].*)?$/i.exec(t) || /^(.+?)\s+(\d{1,2})(?:\s*[:\-–]\s*.+)?$/.exec(t);
  return m && +m[2] > 1 ? { base: m[1].trim(), n: +m[2] } : null;
}
