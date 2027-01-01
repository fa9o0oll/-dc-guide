// صور شخصيات الأعمال الحية والرسوم الغربية في «ما فات» (E121): من صفحة الشخصية في موسوعة العمل على Fandom.
// صاحب الموقع: «استبدل الصور بلقطات عن الشخصية عشان يكون الملخص مفهوم ومرتبط بكل نقطه»، و«اللقطه من عمل مو من حياته الشخصية».
// فالصورة لقطة الشخصية أو صورتها الترويجية من العمل نفسه كما في صندوق معلومات صفحتها، ولا صور الممثلين أنفسهم: لا يُبحث باسم ممثل،
// وما في اسم ملفه أثر مناسبة أو مقابلة أو لعبة أو قصة مصورة يُترك (BAD). والموسوعة لكل عمل في data/recaps/wikis.json.
// ولا حرق: صورة من موسم لم يشاهده لا تُستعمل. الموسم من عنوان التبويب أو اسم الملف («S5»، «Season 5»، «Part 3»، «2x04»، «509»، «Bonnie5»)
// أو من اسم حلقة فيه، وما لا دليل فيه على موسمه لا يُقبل إلا إن كان آخر تعديل للملف قبل عرض الموسم التالي (guard). وصندوق بتبويبات:
// أحدث موسم شاهده، وإلا أقدم ما رُفع (الشكل الأول للشخصية). وللأفلام والعوالم دليلها اسم العمل في الملف أو تصنيفات الصفحة (rankFilm).
export const UA = 'watch-guide-recaps (github.com/fa9o0oll/-dc-guide)';
export const BAD = /render|\bmk1\b|\bdmc ?\d|wild[ _-]hunt|witcher[ _-]?3|gwent|comic|mirage|charles[ _-]addams|premiere|comic-?con|red[ _-]carpet|\bpanel\b|interview|attends|arrives|festival|awards?\b|headshot|cosplay|\blego\b|funko|\btoy\b|action[ _-]figure|concept[ _-]art|\blogo\b|\bicon\b|signature|autograph|behind[ _-]the[ _-]scenes|\bbts\b/i;
// تصنيفات صفحة الشخصية (لا مكان ولا حلقة ولا أداة ولا منظمة)
const CHAR = /character|people|\bindividuals?\b|villain|\b(?:fe)?males?\b|\bhumans?\b|deceased|\bmembers\b|protagonist|antagonist|\bagents?\b|soldiers|police|officers|criminals|students|\bkids\b|\bstaff\b|residents|citizens|survivors|inmates|witches|demons|angels|hunters|\bmonsters\b|aliens|mutants|\bgods\b|warriors|mages|sorcerers|witchers|elves|dwarves|\bnobles?\b|royalty|kings|queens|princes|vampires|werewolves|ghosts|creatures|symbiotes|avengers|heroes|guardians|deities/i;
export const isChar = cats => (cats || []).some(c => CHAR.test(c));
// الموسم الذي تدل عليه تسمية ملف أو تبويب. القوي يكفي لقبولها («S5»، «Season 5»، «Part 3»، «2x04»)، والضعيف يكفي لردّها وحده
// (رمز حلقة بثلاثة أرقام أو أربعة «509» و«1303»، ورقم ملتصق بآخر الاسم «Bonnie5»: قد يكون ترقيماً، كـ«AzazelSamuel2» صورة من الموسم الرابع)
export function seasonEv(s) { const x = String(s || '').replace(/_/g, ' ').replace(/\.[a-z0-9]{2,5}$/i, ''); let m;
  const strong = (m = /(?:season|series|part)\s*-?\s*0*(\d{1,2})(?!\d)/i.exec(x) || /(?:^|[^a-z0-9])s0*(\d{1,2})(?:\s*e\d{1,3})?(?!\d)/i.exec(x) || /(?:^|\D)(\d{1,2})x\d{2}(?!\d)/i.exec(x)) ? +m[1] : null;
  let weak = null;
  // رمز الحلقة («509» الموسم 5، «1303» الموسم 13)، لا السنوات («1983»، «2015») ولا مقاسات الصور («300px»)
  for (const c of x.matchAll(/(?:^|\D)(\d{3,4})(?!\d|px)/gi)) { const n = c[1]; if (n.length === 4 && /^(?:19|20)/.test(n)) continue;
    const se = n.length === 3 ? +n[0] : +n.slice(0, 2), ep = +n.slice(-2); if (se >= 1 && se <= 15 && ep >= 1 && ep <= 30) { weak = se; break; } }
  if (weak == null && (m = /[a-z](\d{1,2})\s*-?\s*$/i.exec(x))) weak = +m[1];
  return { strong, weak }; }
export const seasonOf = s => { const e = seasonEv(s); return e.strong ?? e.weak; };
// أسماء الحلقات دليل على موسمها: { اسم مطبّع: الموسم }، ولا يُعدّ اسم قصير («Pilot»)
const flat = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
export const epTitles = seasons => { const out = {}; for (const s of seasons || []) for (const e of s.episodes || []) { const k = flat(e.name); if (k.length >= 8 && !(k in out)) out[k] = s.n; } return out; };
const titleSeason = (f, titles) => { const x = flat(f); let best = null; for (const [k, n] of Object.entries(titles || {})) if (x.includes(k) && (best == null || n > best)) best = n; return best; };
// أسماء الصفحة التي تُجرَّب للاسم: صيغ الموسوعة («{n} (Nolanverse)»، «{n}/Netflix series»)، والاسم مقلوب الترتيب للأسماء اليابانية (swap)
export const titlesFor = (name, cfg = {}) => { const ns = [String(name).trim()], t = ns[0].split(/\s+/); if (cfg.swap && t.length === 2) ns.push(`${t[1]} ${t[0]}`);
  return [...new Set((cfg.v || ['{n}']).flatMap(p => ns.map(n => p.replace('{n}', n))))]; };
// صور صندوق المعلومات بتبويباتها: [[عنوان التبويب، اسم الملف]]
export function boxImages(json) { const out = []; let j; try { j = typeof json === 'string' ? JSON.parse(json) : json; } catch { return out; }
  const walk = o => { if (Array.isArray(o)) return o.forEach(walk); if (o && typeof o === 'object') { if (o.type === 'image') for (const d of o.data || []) if (d?.name) out.push([String(d.caption || d.label || ''), String(d.name)]); for (const v of Object.values(o)) walk(v); } };
  walk(j); return out; }
export const fileKey = f => { const s = String(f || '').replace(/^(?:File|Image):/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
// اختيار الصورة للمسلسل. tabs: [[التبويب، الملف]]؛ upto: آخر موسم شاهده (أو null)؛ guard: يوم عرض ما لم يشاهده (YYYY-MM-DD أو null)؛
// info(ملف) → { first, latest } أوقات الرفع؛ titles: أسماء الحلقات بمواسمها؛ skip: ما يُترك في هذه الموسوعة؛ deny(ملف): ما يُترك أيضاً (اسم ممثل فيه)
// موسم صورة من تبويبها واسمها واسم حلقة فيها: { s: الدليل القوي، w: الضعيف }
export function fileSeason(cap, f, titles = null) { const a = seasonEv(cap), b = seasonEv(f), t = titles ? titleSeason(f, titles) : null, st = [a.strong, b.strong, t].filter(x => x != null), wk = [a.weak, b.weak].filter(x => x != null);
  return { s: st.length ? Math.max(...st) : null, w: wk.length ? Math.max(...wk) : null }; }
export function pickImage(tabs, { upto = null, guard = null, info = () => null, titles = null, skip = null, deny = null } = {}) {
  const ev = ([cap, f]) => fileSeason(cap, f, titles);
  let c = (tabs || []).filter(([cap, f]) => usable(f, cap, skip, deny));
  c = c.filter(x => { const e = ev(x); if (upto != null && (e.s > upto || e.w > upto)) return false; if (upto != null && e.s != null) return true; const i = info(x[1]); return !guard || (i?.latest && i.latest.slice(0, 10) < guard); });
  if (!c.length) return null;
  if (upto != null) { const ok = c.filter(x => ev(x).s != null); if (ok.length) return ok.sort((a, b) => ev(b).s - ev(a).s)[0][1]; }
  if (c.length === 1) return c[0][1];
  const t = x => info(x[1])?.first || '9999'; return [...c].sort((a, b) => String(t(a)).localeCompare(String(t(b))))[0][1]; }
// ما يصلح صورةً لشخصية: صورة، لا مناسبة ولا شعار ولا صورة هاتف ولا طاقم العمل
const NOPE = /\b(?:favicon|site-?logo|wordmark|banner|title ?card|cast|crew|on[ _-]?set|set[ _-]photo|tweet|screenshot of|article|magazine|cover)\b|^img[ _-]?\d/i;
const usable = (f, cap = '', skip = null, deny = null) => !!f && /\.(?:jpe?g|png|webp)$/i.test(f) && !BAD.test(f) && !BAD.test(cap) && !NOPE.test(f) && !(skip && (skip.test(f) || skip.test(cap))) && !(deny && deny(f));

// ---------- الأفلام والعوالم: من أي عمل الصورة؟
// اسم العمل في الملف علامته: «JL Wonder Woman.jpg» من Justice League، و«Steve Trevor - WW84.png» من Wonder Woman 1984، و«DKR Batman2.jpg»
// من The Dark Knight Rises، و«Mortal Kombat 2021 Scorpion character poster.jpg». العلامات: الاسم كاملاً بكلماته، وبلا أدوات التعريف والربط،
// والعنوان الفرعي بعد النقطتين، والحروف الأولى (والأرقام الرومانية أرقاماً)، والاسم بسنته. وما يشترك فيه عملان («mortalkombat» لفيلمي 1995
// و2021) لا يدل على أحدهما، ولا حروف أولى يبدأ بها اختصار عمل آخر («tmnt» و«tmntoots»، «tdk» و«tdkr»)، والأطول في الملف يغلب ما في داخله
// («Wonder Woman 1984» لا «Wonder Woman»، و«AvengersEndgame38» لا «Avengers»).
const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'at', 'to', 'for', 'from', 'with', 'vs', 'v']);
const HON = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'doctor', 'captain', 'king', 'queen', 'prince', 'princess', 'lord', 'lady', 'sir', 'general', 'agent', 'detective', 'officer', 'sergeant', 'uncle', 'aunt', 'professor', 'chief', 'young', 'old', 'little', 'big']);
const ROMAN = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', ix: '9' }, FILL = new Set(['vol', 'volume', 'chapter', 'part']), BRAND = new Set(['marvels', 'dcs']);
const words = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
// { full: الأسماء، ini: الحروف الأولى }
// الاسم بلا علامة الشركة في أوله («Marvel's Agent Carter» يُكتب «Agent Carter»)
const unbrand = w => BRAND.has(w[0]) && w.length > 1 ? w.slice(1) : w;
export function workTags(title, year = null) { const w0 = words(title), w = unbrand(w0), forms = [w0, w, w.filter(x => !STOP.has(x)), w.filter(x => !FILL.has(x))]; if (STOP.has(w[0])) forms.push(w.slice(1));
  for (const re of [/[:–—]\s*|\s-\s/, /\s(?:in|of) the\s/i]) { const sub = re.exec(String(title || '')); if (sub) { const x = words(String(title).slice(sub.index + sub[0].length)); forms.push(x, x.filter(y => !STOP.has(y))); } }
  const full = new Set(), ini = new Set();
  for (const f0 of forms) if (f0.length) for (const f of [f0, f0.map(x => ROMAN[x] || x)]) { const j = f.join(''); if (j.length >= 5) full.add(j);
    if (f.length >= 2) { const i = f.map(x => /^\d+$/.test(x) ? x : x[0]).join(''); if (/[a-z]/.test(i) && i.length >= 2) ini.add(i); const y = /^(.*?)((?:19|20)\d\d)$/.exec(i); if (y && y[1].length >= 2) ini.add(y[1] + y[2].slice(2)); } }
  if (year) { for (const j of [...full]) if (!/(?:19|20)\d\d$/.test(j)) full.add(j + year); for (const i of [...ini]) if (!/\d$/.test(i)) ini.add(i + year); }
  return { full: [...full], ini: [...ini] }; }
// works: [{ k, t, y, al, ... }] → { list: [{ ...work, tags }], byTag: Map(علامة → العمل)، pre }. والاسم الآخر (al) بكلماته وحدها، بلا حروفه الأولى («Snyder Cut» لا «sc»)
export function tagWorks(works) { const alias = new Set(); const all = works.map(w => { const tg = workTags(w.t, w.y); for (const a of w.al || []) { const x = workTags(a), j = words(a).join(''); tg.full.push(...x.full, ...(j.length >= 2 ? [j] : [])); if (j.length >= 2) alias.add(j); } return { ...w, tg: { full: [...new Set(tg.full)], ini: [...new Set(tg.ini)] } }; }), own = new Map(), inis = new Map();
  for (const w of all) { for (const t of [...w.tg.full, ...w.tg.ini]) (own.get(t) || own.set(t, new Set()).get(t)).add(w.k); for (const t of w.tg.ini) inis.set(t, w.k); }
  const byTag = new Map();
  for (const w of all) { const ok = t => own.get(t).size === 1; w.tags = [...w.tg.full.filter(ok), ...w.tg.ini.filter(t => ok(t) && ![...inis].some(([u, k]) => k !== w.k && u !== t && u.startsWith(t)))]; delete w.tg; for (const t of w.tags) byTag.set(t, w); }
  // اسم يبدأ به اسم عمل آخر («joker» و«jokerfolieadeux»، «wonderwoman» و«wonderwoman1984»): إن كان اسم شخصية أيضاً لم يدل وحده على عمله (rankFilm)
  const keys = [...byTag.keys()], pre = new Set(keys.filter(t => keys.some(u => u !== t && u.startsWith(t) && byTag.get(u) !== byTag.get(t))));
  // اسم عمل من كلمة واحدة («Joker»، «Venom»، «Jigsaw») اسم شخصية في الغالب
  const one = new Set(all.map(w => words(w.t)).map(x => STOP.has(x[0]) ? x.slice(1) : x).filter(x => x.length === 1).map(x => x[0]));
  return { list: all, byTag, pre, one, alias }; }
// كلمات الاسم كما في الملف: «AvengersEndgame38» ثلاث، و«WW84» اثنتان، و«Steve_Trevor-WW84.png» أربع
const toks = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/['’]/g, '').split(/[^A-Za-z0-9]+/)
  .flatMap(x => x.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2').replace(/(\d)([A-Za-z])/g, '$1 $2').split(' ')).filter(Boolean);
// علامات الأعمال في نص: [{ w: العمل، t: العلامة، i, j: موضعها بالكلمات، up: بحروف كبيرة؟ }]، بلا ما في داخل علامة أطول
export function tagsIn(s, byTag) { const T = toks(s), L = T.map(x => x.toLowerCase()), hit = [];
  for (let i = 0; i < L.length; i++) { let acc = '', up = true; for (let j = i; j < L.length && j < i + 10; j++) { acc += L[j]; up = up && !/[a-z]/.test(T[j]); if (acc.length > 70) break; const w = byTag.get(acc); if (w) hit.push({ w, t: acc, i, j: j + 1, up }); } }
  return hit.filter(h => !hit.some(o => o !== h && o.i <= h.i && h.j <= o.j && o.j - o.i > h.j - h.i)); }
const years = s => new Set(toks(s).filter(x => /^(?:19|20)\d\d$/.test(x)).map(Number));
// علامة يُعتمد عليها: الاختصار القصير (ثلاثة أحرف فأقل بلا سنة) بحروف كبيرة كما تُكتب الاختصارات («JL»، لا «am» في «I am Groot»)
const sure = h => h.up || h.t.replace(/\d/g, '').length > 3 || /(?:19|20)\d\d$/.test(h.t);
// واختصار قصير بجانبه اختصار لا نعرفه ليس دليلاً («TF&TWS» هو The Falcon and the Winter Soldier، لا The Winter Soldier)، ولا اختصار من حرفين
// إلا ما كُتب في alias («JL»، «CC»): «BW» في «Howard Stark BW» أبيض وأسود لا Black Widow
const ABBR = new Set(['hd', 'hq', 'uk', 'us', 'usa', 'tv', 'dvd', 'imax', 'cgi', 'vfx', 'ost', 'id', 'ep', 'ii', 'iii', 'iv', 'vi', 'vii', 'viii', 'ix', 'xl', 'dx', 'mr', 'dr', 'ms', 'jr', 'sr']);
const lone = (s, hits) => { const T = toks(s), used = new Set(hits.flatMap(h => Array.from({ length: h.j - h.i }, (_, k) => h.i + k)));
  return T.some((x, i) => !used.has(i) && x.length >= 2 && /^[A-Z]+$/.test(x) && !ABBR.has(x.toLowerCase())); };
// تصنيف عمل في الصفحة: «The Dark Knight Characters»، «Wonder Woman (film) Characters»، «Mortal Kombat (2021 film) Characters»، «Hawkeye (TV series) Characters»
export function catWork(c) { const s = String(c || '').trim(), m = /^(.*?)\s*(?:\(([^)]*)\))?\s+characters?$/i.exec(s) || /^characters?\s+(?:in|from)\s+(.*?)\s*(?:\(([^)]*)\))?$/i.exec(s); if (!m || !m[1]) return null;
  const p = (m[2] || '').toLowerCase(), y = /\b(?:19|20)\d\d\b/.exec(p)?.[0];
  return { w: words(m[1]), y: y ? +y : null, kind: /series|\btv\b|show/.test(p) ? 'series' : /film|movie/.test(p) ? 'film' : null }; }
const sameTitle = (a, b) => { const n = x => x.filter(y => !STOP.has(y)).join(''); return a.join('') === b.join('') || n(a) === n(b); };
const catHit = (c, works) => works.filter(w => [w.t, ...(w.al || [])].some(t => sameTitle(c.w, words(t)) || sameTitle(c.w, unbrand(words(t)))) && (!c.y || !w.y || Math.abs(c.y - w.y) <= 1) && (!c.kind || !w.kind || c.kind === w.kind));
export const catWorks = (cats, works) => (cats || []).map(catWork).filter(Boolean).flatMap(c => catHit(c, works));
// تصنيف «… Characters» لا يسمّي عملاً: وصف عام («Created»، «Deceased»، «Book»)، أو اسم السلسلة كلها في موسوعتها (gen في wikis.json: «Batman» في dcmovies)
const GENERIC = /^(?:created|original|main|minor|major|recurring|supporting|background|unnamed|unseen|mentioned|deceased|dead|male|female|humans?|non-?human|aliens?|robots?|book|comics?|novels?|video ?games?|games?|animated|live-?action|deleted|cut|alternate universe|alternate|lgbtqia|lgbtq|lgbt|multilingual|brainwashed|resurrected|neutral|evil|good|villainous|heroic|minor villain|one-?time|guest|featured|playable|non-?playable|other|article stubs?)$/;
// تصنيفات الصفحة: { works: الأعمال التي تسمّيها، bad: فيها ما لم يشاهده، trust: كلها أعمال معروفة شاهدها (فتكفي دليلاً) }
export function catInfo(cats, works, gen = null) { const out = { works: [], bad: false, trust: false }; let unknown = false;
  for (const c of (cats || []).map(catWork).filter(Boolean)) { const hit = catHit(c, works); if (hit.length) { out.works.push(...hit); if (hit.some(w => !w.seen)) out.bad = true; continue; }
    const j = c.w.join(' '); if (!GENERIC.test(j) && !(gen && gen.test(j))) unknown = true; }
  out.trust = out.works.length > 0 && !out.bad && !unknown; return out; }
// أسماء الممثلين في اسم الملف (من طاقم العمل في TMDB): صورة باسم ممثل قد تكون له لا لشخصيته، فتُترك. names: Set أسماء مطبّعة (كلمتان فأكثر، أو كلمة من ستة أحرف)
export function actorIn(f, names, me = null) { if (!names?.size) return false; const L = toks(f).map(x => x.toLowerCase());
  for (let i = 0; i < L.length; i++) { let acc = ''; for (let j = i; j < L.length && j < i + 4; j++) { acc += L[j]; if (names.has(acc) && !me?.has(acc)) return true; } }
  return false; }
export const nameKeys = n => { const w = words(String(n).replace(/\s*\([^)]*\)|\/.*$/g, '')); return [w.join(''), STOP.has(w[0]) ? w.slice(1).join('') : null].filter(x => x && x.length >= 3); };
export const actorKey = n => { const w = words(n); return w.length >= 2 || w.join('').length >= 6 ? w.join('') : null; };
// ترتيب صور صفحة الشخصية لجزء من فيلم أو عالم. page: { t, tabs, im, cats, rd }؛ names: أسماؤها المكتوبة؛ ctx: { cur: مفتاح الجزء، list، byTag، skip }
// → [{ f, s, box, need, catted }] الأحسن أولاً. s: 3 من الجزء نفسه، و2 من عمل آخر شاهده (الأقرب إليه قبله)، و1 صورة الصندوق بلا علامة
// (need: لا تُقبل إلا بـuntaggedOk)، ولا تُقبل صورة من الصفحة بلا علامة ولا ما لا يحمل اسم الشخصية. وما فيه علامة عمل لم يشاهده يُترك،
// إلا علامة هي اسم الشخصية نفسها («Hawkeye»، «Venom») فلا تُسقط إلا بسنة العمل أو بأنه مسلسل، ولا تدل على عمل شاهده؛ واسم عمل هو اسم
// شخصية (من الملخصات، أو كلمة واحدة: «Joker»، «Jigsaw») لا يدل على عمله إلا بسنته في الملف («Bruce Wayne Joker 2019»). وصورة الصندوق بلا علامة: في صفحة تسمّي تصنيفاتها أعمالاً شاهدها كلها (trust).
export function rankFilm(page, names, { cur, list, byTag, pre = new Set(), one = new Set(), alias = new Set(), chars = new Set(), skip = null, deny = null, gen = null } = {}) {
  const nm = x => String(x).replace(/\s*\([^)]*\)|\/.*$/g, ''), all = [page.t, ...(page.rd || []), ...names];
  // اسم الشخصية في ملف من صفحتها: اسمها الأول أو اسمها كاملاً، لا اسم العائلة وحده («Janet van Dyne» في صفحة Hope van Dyne)
  const me = new Set(all.map(x => words(nm(x)).join('')).filter(x => x.length >= 3)), nameToks = new Set(all.map(x => words(nm(x)).filter(y => !STOP.has(y) && !HON.has(y))[0]).filter(x => x && x.length >= 3));
  const cw = list.find(w => w.k === cur), ci = catInfo(page.cats, list, gen), out = [];
  const add = (f, cap, box) => { if (!usable(f, cap, skip, deny && (x => deny(x, me))) || out.some(x => x.f === f)) return; const s = `${cap} ${f}`, hits = tagsIn(s, byTag), ys = years(s);
    for (const h of hits) if (!h.w.seen && (!me.has(h.t) || (h.w.y && ys.has(h.w.y)) || (h.w.kind === 'series' && /series|season|episode|\btv\b|\bs\d{1,2}\b/i.test(s)))) return;
    const odd = lone(s, hits), pos = [...new Set(hits.filter(h => h.w.seen && !me.has(h.t) && (!(chars.has(h.t) || one.has(h.t)) || ys.has(h.w.y)) && sure(h) && (h.t.replace(/\d/g, '').length >= 3 || alias.has(h.t)) && !(odd && h.t.replace(/\d/g, '').length <= 4) && !(h.w.y && ys.size && !ys.has(h.w.y))).map(h => h.w))];
    let sc = 0;
    if (pos.some(w => w.k === cur)) sc = 3;
    else if (pos.length) { const d = Date.parse(cw?.d0 || '2100-01-01'); sc = 2 + 0.5 * Math.max(...pos.map(w => { const x = Date.parse(w.d0 || '2100-01-01'); return x <= d ? 1 - Math.min(1, (d - x) / 3e11) : 0.5 - Math.min(0.5, (x - d) / 6e11); })); }
    else if (box && !ci.bad) sc = 1;
    if (!sc) return;
    const named = toks(f).some(x => nameToks.has(x.toLowerCase())) || [...nameToks, ...me].some(x => x.length >= 5 && words(f).join('').includes(x));
    if (!box && !named) return;
    out.push({ f, s: sc + (box ? 0.2 : 0) + (named ? 0.1 : 0) + (/poster|promo|profile|still|portrait|infobox|character/i.test(f) ? 0.05 : 0), box, cap, cur: pos.some(w => w.k === cur), need: sc < 2, catted: ci.trust }); };
  for (const [cap, f] of page.tabs || []) add(f, cap, true);
  for (const f of page.im || []) add(f, '', false);
  return out.sort((a, b) => b.s - a.s); }
// حارس ما لا علامة فيه: آخر تعديل للملف قبل أن يُروَّج لعمل لم يشاهده (سنة قبل عرضه): guard لأقربها. وفي صفحة لها تصنيفات أعمال تكفي
// تصنيفاتها، فلا يُحرس إلا من الجديد الذي قد لا تلحقه التصنيفات (lag: ما عُرض في آخر 120 يوماً أو لم يُعرض بعد)
export function untaggedOk(c, info, { guard = null, lag = null } = {}) { const g = c.catted ? lag : guard; if (!g) return true; const l = info?.latest; return !!l && l.slice(0, 10) < g; }

// ---------- لقطات الفيلم لمشاهده (E129): «الصور والمقاطع اللي تشرح الشيء اللي انت قاعد تتكلم عنه في الحدث المعين». من معرض الفيلم في
// موسوعته («Iron Man (film)/Gallery» قسم Screenshots) أو صفحته، بترتيبها في الفيلم وأسمائها («Tony Stark Chest Wound.png») وشروحها،
// فيختار منها كاتب الملخص لقطة كل حدث (i في المشهد). ولا ملصق ولا كواليس ولا مشهد محذوف ولا اسم ممثل، ولا اسم لا يقول ما في الصورة
// («IMG 23»، «…-movie-screencaps.com-58»).
const SHOT_SEC = /poster|promo|publicity|marketing|behind|production|concept|\bart\b|merch|toys?\b|video|trailer|cast|crew|credit|release|premiere|home|sound|music|cover|logo|product|deleted|reception|trivia|link|reference|appearance|character/i;
const SHOT_BAD = /poster|promo|banner|deleted|title ?card|opening ?title|\bcredits?\b|wallpaper|teaser|trailer|collage|\blogo\b|\blgo\b|textless|\bposing\b/i, SHOT_JUNK = new Set(['movie', 'film', 'screencaps', 'screencap', 'screenshot', 'com', 'www', 'still', 'stills', 'scene', 'image', 'img', 'pic', 'photo', 'capture', 'png', 'jpg', 'jpeg', 'the', 'and', 'new', 'dsc']);
const plain = x => String(x || '').replace(/\{\{[^{}]*\}\}/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/<[^>]*>|'{2,}/g, '').replace(/^[|\s]+|[|\s]+$/g, '').replace(/\s+/g, ' ').slice(0, 120);
export function parseShots(text, { title = '', deny = null, skip = null, max = 1200 } = {}) { const out = [], seen = new Set(), stem = new Map(), own = new Set(words(title)); let sec = '', box = true;
  const add = (f0, cap0) => { const f = fileKey(f0), cap = plain(String(cap0 || '').replace(/^(?:\s*(?:thumb|left|right|center|none|frame|frameless|\d+px|\{\{[^{}]*\}\})\s*\|)+/i, '').replace(/^(?:thumb|left|right|center|none|frame|\d+px)$/i, ''));
    if (seen.has(f) || !usable(f, cap, skip, deny) || SHOT_BAD.test(f) || SHOT_BAD.test(cap)) return; seen.add(f);
    const w = words(f.replace(/\.[a-z]+$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2')).filter(x => x.length > 2 && /[a-z]/.test(x) && !SHOT_JUNK.has(x) && !(x.length >= 8 && /\d/.test(x)));
    if (!cap && !w.some(x => !own.has(x)) && w.length < 2) return; const k = w.join(' ') + '|' + cap, n = (stem.get(k) || 0) + 1; stem.set(k, n); if (n > 3) return;   // «… 1»، «… 2»: ثلاث من كل تسمية
    out.push(cap ? [f, cap] : [f]); };
  for (const line of String(text || '').split('\n')) { const h = /^(={2,5})\s*(.*?)\s*\1\s*$/.exec(line.trim()); if (h) { sec = h[2]; box = false; continue; }
    if (box || (SHOT_SEC.test(sec) && !/screen ?shot|still/i.test(sec))) continue;
    const inl = [...line.matchAll(/\[\[(?:File|Image):([^|\]]+\.(?:jpe?g|png|webp))((?:\|(?:[^\[\]]|\[\[[^\]]*\]\])*)?)\]\]/gi)];
    if (inl.length) { for (const m of inl) add(m[1], m[2].replace(/^\|/, '')); continue; }
    const g = /^\s*(?:(?:File|Image):)?([^|\[\]{}<>=*]+?\.(?:jpe?g|png|webp))\s*(?:\|(.*))?$/i.exec(line); if (g) add(g[1], g[2]); }
  return out.slice(0, max); }
// عناوين صفحة الفيلم التي تُجرَّب في موسوعته، ومعرض كل منها قبلها
// قصّ لقطة عريضة على الوجه فيها (خدمة صور Fandom تجده): بمقاس صورة الشخصية في القارئ
export const faceCrop = u => String(u).replace(/\/revision\/latest(?:\/scale-to-width-down\/\d+)?/, '/revision/latest/smart/width/300/height/400');
// صورة الشخصية من لقطات الفيلم نفسه: ملف اسمه اسمها وحده («James Rhodes (2008).png»، «Ho Yinsen.png»)، فلا يظهر ممثل آخر من فيلم بعده
export function ownFace(names, list, title = '') { const T = new Set(words(title)), ab = words(title).map(x => x[0]).join(''), nm = names.map(n => words(String(n).replace(/\s*\([^)]*\)|\/.*$/g, ''))).filter(w => w.length && !w.every(x => T.has(x)));
  const hit = l => { const w = words(l[0].replace(/\.[a-z]+$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2')); return nm.some(n => n.every(x => w.includes(x)) && w.every(x => n.includes(x) || T.has(x) || x === ab || x === 'film' || /^(?:19|20)\d\d$/.test(x))); };
  return (list || []).find(hit)?.[0] || null; }
export const filmTitles = (t, y, more = []) => [...new Set([...more, `${t} (film)`, ...(y ? [`${t} (${y} film)`, `${t} (${y})`] : []), t])];
// ---------- الشبكة (البناء وحده)
async function api(w, params) { const u = `https://${w}.fandom.com/api.php?` + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  for (let i = 0; i < 3; i++) { const r = await fetch(u, { headers: { 'User-Agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (r.status === 429 || r.status >= 500) { await new Promise(res => setTimeout(res, 2000 * (i + 1))); continue; } if (!r.ok) throw new Error(`wiki ${w} ${r.status}`); await new Promise(res => setTimeout(res, 150)); return r.json(); }
  throw new Error(`wiki ${w} busy`); }
// استعلام بصفحات كثيرة: يُكمَل ما قطعته حدود الواجهة (التصنيفات والصور والتحويلات لعشرين صفحة قد تتجاوز 500)
async function query(w, params) { const pages = new Map(), norm = {}, red = {}; let cont = {};
  for (let i = 0; i < 30; i++) { const r = await api(w, { ...params, ...cont });
    for (const x of r.query?.normalized || []) norm[x.from] = x.to; for (const x of r.query?.redirects || []) red[x.from] = x.to;
    for (const p of r.query?.pages || []) { const o = pages.get(p.title); if (!o) { pages.set(p.title, p); continue; }
      for (const k of ['categories', 'images', 'redirects']) if (p[k]) o[k] = [...(o[k] || []), ...p[k]]; if (p.pageprops && !o.pageprops) o.pageprops = p.pageprops; if (p.pageimage && !o.pageimage) o.pageimage = p.pageimage; }
    if (!r.continue) break; cont = r.continue; }
  return { pages, norm, red }; }
// صفحات الأسماء: { العنوان المطلوب: { t: عنوانها، ch: صفحة شخصية؟، cats، tabs، rd: أسماؤها الأخرى، im: صور الصفحة (keep يختار منها) } أو null }
export async function wikiPages(w, titles, { images = false, keep = null } = {}) { const out = {};
  for (let i = 0; i < titles.length; i += 20) { const ch = titles.slice(i, i + 20);
    const { pages, norm, red } = await query(w, { action: 'query', prop: 'pageprops|categories|pageimages|redirects' + (images ? '|images' : ''), ppprop: 'infoboxes', piprop: 'name', cllimit: 'max', clshow: '!hidden', rdlimit: 'max', rdnamespace: '0', ...(images ? { imlimit: 'max' } : {}), redirects: '1', titles: ch.join('|') });
    for (const t of ch) { let tt = norm[t] || t; tt = red[tt] || tt; const p = pages.get(tt); if (!p || p.missing || p.invalid) { out[t] = null; continue; }
      let tabs = boxImages(p.pageprops?.infoboxes); if (!tabs.length && p.pageimage) tabs = [['', p.pageimage]];
      const cats = (p.categories || []).map(c => c.title.replace(/^[^:]+:/, '')), o = { t: tt, ch: isChar(cats), cats: cats.slice(0, 80), tabs: tabs.map(([c, f]) => [c, fileKey(f)]), rd: (p.redirects || []).map(x => x.title).slice(0, 12) };
      if (images) o.im = [...new Set((p.images || []).map(x => fileKey(x.title)))].filter(f => usable(f) && (!keep || keep(f))).slice(0, 80);
      out[t] = o; } }
  return out; }
// الملفات: { الملف: [صورتها بعرض 400، أول رفع، آخر تعديل] }
export async function wikiFiles(w, files, width = 400) { const out = {};
  for (let i = 0; i < files.length; i += 25) { const ch = files.slice(i, i + 25);
    const r = await api(w, { action: 'query', prop: 'imageinfo', iiprop: 'timestamp|url', iiurlwidth: String(width), iilimit: '20', titles: ch.map(f => 'File:' + f).join('|') });
    for (const p of r.query?.pages || []) { const ii = p.imageinfo || []; if (!ii.length) continue; const ts = ii.map(x => x.timestamp).filter(Boolean).sort();
      out[fileKey(p.title)] = [ii[0].thumburl || ii[0].url, ts[0] || '', ts[ts.length - 1] || '']; } }
  return out; }
// لقطات فيلم: أول صفحة له فيها لقطات (معرضها ثم نصها). { t: الصفحة، l: [[الملف، شرحه]] } أو null
export async function wikiShots(w, titles, opt = {}) { const want = titles.flatMap(t => [`${t}/Gallery`, t]), { pages, norm, red } = await query(w, { action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: want.slice(0, 20).join('|') });
  const text = t => { let x = norm[t] || t; x = red[x] || x; const p = pages.get(x); return p && !p.missing ? [x, p.revisions?.[0]?.slots?.main?.content || ''] : null; };
  // «Suicide Squad (film)» تحويلة إلى «Suicide Squad»، ومعرض التحويلة غير موجود: معرض الصفحة التي وصلت إليها هو معرضه
  const miss = [...new Set(titles.filter(t => !text(`${t}/Gallery`)).map(t => text(t)?.[0]).filter(Boolean).map(x => `${x}/Gallery`).filter(x => !pages.has(x)))];
  if (miss.length) { const q = await query(w, { action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: miss.slice(0, 20).join('|') }); for (const [k, p] of q.pages) pages.set(k, p); Object.assign(norm, q.norm); Object.assign(red, q.red); }
  for (const t of titles) { const m = text(t), g = text(`${t}/Gallery`) || (m && text(`${m[0]}/Gallery`)); if (!g && !m) continue; const a = g ? parseShots(g[1], opt) : [], have = new Set(a.map(x => x[0])), l = [...a, ...(m ? parseShots(m[1], opt) : []).filter(x => !have.has(x[0]))];
    if (l.length) return { t: (g || m)[0], l }; }
  return null; }
