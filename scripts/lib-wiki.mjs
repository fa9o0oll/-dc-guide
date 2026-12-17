// صور شخصيات الأعمال الحية والرسوم الغربية في «ما فات» (E121): من صفحة الشخصية في موسوعة العمل على Fandom.
// صاحب الموقع: «استبدل الصور بلقطات عن الشخصية عشان يكون الملخص مفهوم ومرتبط بكل نقطه»، و«اللقطه من عمل مو من حياته الشخصية».
// فالصورة لقطة الشخصية أو صورتها الترويجية من العمل نفسه كما في صندوق معلومات صفحتها، ولا صور الممثلين أنفسهم: لا يُبحث باسم ممثل،
// وما في اسم ملفه أثر مناسبة أو مقابلة أو لعبة أو قصة مصورة يُترك (BAD). والموسوعة لكل عمل في data/recaps/wikis.json.
// ولا حرق: صورة من موسم لم يشاهده لا تُستعمل. الموسم من عنوان التبويب أو اسم الملف («S5»، «Season 5»، «Part 3»، «2x04»، «509»، «Bonnie5»)
// أو من اسم حلقة فيه، وما لا دليل فيه على موسمه لا يُقبل إلا إن كان آخر تعديل للملف قبل أول ما لم يشاهده (guard: عرض الموسم التالي،
// أو للأفلام آخر فيلم شاهده من الموسوعة نفسها). وصندوق بتبويبات: أحدث موسم شاهده، وإلا أقدم ما رُفع (الشكل الأول للشخصية).
export const UA = 'watch-guide-recaps (github.com/fa9o0oll/-dc-guide)';
export const BAD = /render|\bmk1\b|\bdmc ?\d|wild[ _-]hunt|witcher[ _-]?3|gwent|comic|mirage|charles[ _-]addams|premiere|comic-?con|red[ _-]carpet|\bpanel\b|interview|attends|arrives|festival|awards?\b|headshot|cosplay|\blego\b|funko|\btoy\b|action[ _-]figure|concept[ _-]art|\blogo\b|\bicon\b|signature|autograph|behind[ _-]the[ _-]scenes|\bbts\b/i;
// تصنيفات صفحة الشخصية (لا مكان ولا حلقة ولا أداة ولا منظمة)
const CHAR = /character|people|\bindividuals?\b|villain|\b(?:fe)?males?\b|\bhumans?\b|deceased|\bmembers\b|protagonist|antagonist|\bagents?\b|soldiers|police|officers|criminals|students|\bkids\b|\bstaff\b|residents|citizens|survivors|inmates|witches|demons|angels|hunters|\bmonsters\b|aliens|mutants|\bgods\b|warriors|mages|sorcerers|witchers|elves|dwarves|\bnobles?\b|royalty|kings|queens|princes|vampires|werewolves|ghosts|creatures|symbiotes|avengers|heroes|guardians|deities/i;
export const isChar = cats => (cats || []).some(c => CHAR.test(c));
// الموسم الذي تدل عليه تسمية ملف أو تبويب، أو null
export function seasonOf(s) { const x = String(s || '').replace(/_/g, ' ').replace(/\.[a-z0-9]{2,5}$/i, '');
  let m = /(?:season|series|part)\s*-?\s*0*(\d{1,2})(?!\d)/i.exec(x) || /(?:^|[^a-z0-9])s0*(\d{1,2})(?:\s*e\d{1,3})?(?!\d)/i.exec(x) || /(?:^|\D)(\d{1,2})x\d{2}(?!\d)/i.exec(x);
  if (m) return +m[1];
  // رمز الحلقة بثلاثة أرقام أو أربعة («509» الموسم 5، «1303» الموسم 13)، لا السنوات («1983»، «2015») ولا مقاسات الصور («300px»)
  for (const c of x.matchAll(/(?:^|\D)(\d{3,4})(?!\d|px)/gi)) { const n = c[1]; if (n.length === 4 && /^(?:19|20)/.test(n)) continue;
    const se = n.length === 3 ? +n[0] : +n.slice(0, 2), ep = +n.slice(-2); if (se >= 1 && se <= 15 && ep >= 1 && ep <= 30) return se; }
  if ((m = /[a-z](\d{1,2})\s*-?\s*$/i.exec(x))) return +m[1];   // «Bonnie5» و«peaky2-»: رقم ملتصق بآخر الاسم
  return null; }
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
// اختيار الصورة. tabs: [[التبويب، الملف]]؛ upto: آخر موسم شاهده (للمسلسل، أو null)؛ guard: يوم أول ما لم يشاهده (YYYY-MM-DD أو null)؛
// info(ملف) → { first, latest } أوقات الرفع؛ titles: أسماء الحلقات بمواسمها؛ skip: تعبير لما يُترك في هذه الموسوعة
export function pickImage(tabs, { upto = null, guard = null, info = () => null, titles = null, skip = null } = {}) {
  const ev = ([cap, f]) => { const a = [seasonOf(cap), seasonOf(f), titles ? titleSeason(f, titles) : null].filter(x => x != null); return a.length ? Math.max(...a) : null; };
  let c = (tabs || []).filter(([cap, f]) => f && /\.(?:jpe?g|png|webp|gif)$/i.test(f) && !BAD.test(f) && !BAD.test(cap) && !(skip && (skip.test(f) || skip.test(cap))));
  c = c.filter(x => { const s = ev(x); if (upto != null && s != null) return s <= upto; const i = info(x[1]); return !guard || (i?.latest && i.latest.slice(0, 10) < guard); });
  if (!c.length) return null;
  if (upto != null) { const ok = c.filter(x => ev(x) != null); if (ok.length) return ok.sort((a, b) => ev(b) - ev(a))[0][1]; }
  if (c.length === 1) return c[0][1];
  const t = x => info(x[1])?.first || '9999'; return [...c].sort((a, b) => String(t(a)).localeCompare(String(t(b))))[0][1]; }

// ---------- الشبكة (البناء وحده)
async function api(w, params) { const u = `https://${w}.fandom.com/api.php?` + new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  for (let i = 0; i < 3; i++) { const r = await fetch(u, { headers: { 'User-Agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (r.status === 429 || r.status >= 500) { await new Promise(res => setTimeout(res, 2000 * (i + 1))); continue; } if (!r.ok) throw new Error(`wiki ${w} ${r.status}`); await new Promise(res => setTimeout(res, 150)); return r.json(); }
  throw new Error(`wiki ${w} busy`); }
// صفحات الأسماء: { العنوان المطلوب: { t: عنوانها، ch: صفحة شخصية؟، tabs } أو null }
export async function wikiPages(w, titles) { const out = {};
  for (let i = 0; i < titles.length; i += 20) { const ch = titles.slice(i, i + 20);
    const r = await api(w, { action: 'query', prop: 'pageprops|categories|pageimages', ppprop: 'infoboxes', piprop: 'name', cllimit: 'max', clshow: '!hidden', redirects: '1', titles: ch.join('|') });
    const norm = {}, red = {}, pages = {}; for (const x of r.query?.normalized || []) norm[x.from] = x.to; for (const x of r.query?.redirects || []) red[x.from] = x.to; for (const p of r.query?.pages || []) pages[p.title] = p;
    for (const t of ch) { let tt = norm[t] || t; tt = red[tt] || tt; const p = pages[tt]; if (!p || p.missing || p.invalid) { out[t] = null; continue; }
      let tabs = boxImages(p.pageprops?.infoboxes); if (!tabs.length && p.pageimage) tabs = [['', p.pageimage]];
      const cats = (p.categories || []).map(c => c.title.replace(/^[^:]+:/, '')); out[t] = { t: tt, ch: isChar(cats), cats: cats.slice(0, 40), tabs: tabs.map(([c, f]) => [c, fileKey(f)]) }; } }
  return out; }
// الملفات: { الملف: [صورتها بعرض 400، أول رفع، آخر تعديل] }
export async function wikiFiles(w, files) { const out = {};
  for (let i = 0; i < files.length; i += 25) { const ch = files.slice(i, i + 25);
    const r = await api(w, { action: 'query', prop: 'imageinfo', iiprop: 'timestamp|url', iiurlwidth: '400', iilimit: '20', titles: ch.map(f => 'File:' + f).join('|') });
    for (const p of r.query?.pages || []) { const ii = p.imageinfo || []; if (!ii.length) continue; const ts = ii.map(x => x.timestamp).filter(Boolean).sort();
      out[fileKey(p.title)] = [ii[0].thumburl || ii[0].url, ts[0] || '', ts[ts.length - 1] || '']; } }
  return out; }
