// المسلسلات ↔ Trakt (E87): حلقات المسلسلات في دليلَي DC ومارفل، ومسلسلات «قائمة أفلامي»، تتزامن بالاتجاهين مع حسابك في Trakt.
// - المحور series (في مخزن accounts نفسه): لكل مسلسل برقمه في TMDB حلقاته، لكل حلقة «الموسم-الحلقة» آخر حالها [1 شوهدت أو 0 أُزيلت، متى، من أين، rev]،
//   وقائمة المشاهدة l بالصيغة نفسها. كل حلقة تُحسم وحدها بالأحدث، فلا تمحو حلقةٌ عُلّمت هنا حلقةً عُلّمت هناك في الوقت نفسه.
// - ظلّ Trakt (sh): ما نعرف أنه فيه. السحب يقارن به: حلقة جديدة هناك تدخل المحور بوقت مشاهدتها، وحلقة غابت (من سحب كامل) أُزيلت هناك،
//   ولا تُنقل إزالة من أكثر من ثلاثة مسلسلات في مرة (غياب كثير دفعة واحدة خلل لا قرار منك). والدفع يرسل ما يخالف فيه المحورُ الظلَّ.
// - ما أُرسل ولم يظهر في Trakt بعد ربع ساعة لا يعرفه Trakt (ترقيم مختلف، أو حلقة خاصة لا يعيدها): يُترك فلا يُعاد كل مرة، ولا يُحسب إزالةً منك.
// - أول مزامنة تجمع ولا تمحو: ما شوهد في أحدهما يصير مشاهَداً في الاثنين. وما يُرسل بلا وقت معروف يأخذ تاريخ عرض الحلقة (released).
// - «شاهدته» على مسلسل في قائمة أفلامي يُرسل حلقاته المعروضة التي لم تُشاهد في Trakt (فلا تتكرر مشاهدة مسجّلة)، و«سأشاهده» قائمة المشاهدة،
//   وإزالة «شاهدته» من القائمة لا تمحو سجل Trakt. وما يكتمل في Trakt يصير «شاهدته» في القائمة.
// - المحور لا يحمل إلا مسلسلات الموقع (known: أرقامها في كل بوابة)، فلا يُسحب من Trakt ما ليس هنا.
// - مكتبتك في Trakt (E108، lib): كل مسلسل شاهدت منه شيئاً أو في قائمة مشاهدتك، برقمه واسمه وسنته وحدها. وما ليس منها في «قائمة أفلامي»
//   يُضاف إليها (traktImport: إيداع واحد في data/films/added.json بـfrom: 'trakt'، والبناء يتخطى الأنمي منها فمكانه «أنمياتي»)،
//   فيصير معروفاً لها وتصلها حلقاته. ولا يُضاف مسلسل مرتين (imp: ما أُضيف مرة لا يعود ولو أزلته)، ولا دفعة قبل ثلاث ساعات من سابقتها (كل إيداع بناء ونشر).
// - واجهة Trakt منذ يوليو 2026 (trakt-api #775 و#681): سجل المشاهدة وقائمة المشاهدة صفحات، والحلقات لا تأتي إلا مع extended=progress (100 في الصفحة).
//   والكتابة طلب في الثانية على الأكثر.
// - الربط (developer.trakt.tv/docs/pkce): تطبيقنا watch-guide-sync من نوع PKCE بلا رمز سري. الموافقة في auth.trakt.tv ثم الرجوع إلى
//   /api/accounts/callback/trakt (كما سُجّل في التطبيق حرفاً بحرف)، والرمز يُبدَّل بالمتحقق S256 بلا سر. والرمز يعيش 7 أيام، ورمز التجديد لمرة واحدة:
//   كل تجديد يعطي زوجاً جديداً يُحفظ في الحال.
import { createHash } from 'node:crypto';
const API = 'https://api.trakt.tv', AUTH = 'https://auth.trakt.tv', UA = 'watch-guide/1.0', T = 9000;
const now = () => Date.now(), J = x => JSON.stringify(x), sleep = ms => new Promise(r => setTimeout(r, ms)), GAP = () => +process.env.TRAKT_GAP_MS || 1100;   // بين طلبات الكتابة (الاختبار يقصّرها)
const fail = (code, msg) => Object.assign(new Error(msg || code), { code });
// رقم التطبيق يلصقه صاحب الموقع في Netlify (TRAKT_CLIENT_ID)، ولا يُكتب في ملف. ولا رمز سرياً لتطبيق PKCE
export const traktId = () => process.env.TRAKT_CLIENT_ID || '';
export const traktRedirect = () => (process.env.URL || 'https://soft-gingersnap-fb1f77.netlify.app').replace(/\/$/, '') + '/api/accounts/callback/trakt';
const keep = (j, old) => ({ access: j.access_token, refresh: j.refresh_token || old?.refresh || null, exp: now() + (+j.expires_in || 7 * 86400) * 1000, scope: j.scope || '', at: old?.at || now() });
const s256 = v => createHash('sha256').update(v).digest('base64url');

// stop: آخر وقت لنداء قراءة خفيف (سؤال last_activities في النظرة الخفيفة وبعد الإرسال، E118)، فلا يتأخر الرد بسؤال عالق. والكتابة وصفحات السحب بمهلتها كلها (T):
// كتابة تُقطع من عندنا قد تكون تمّت عندهم، فيُعاد إرسالها وتتكرر المشاهدة في حسابك
async function call(path, { method = 'GET', body, tok, base = API, stop = 0 } = {}) { let r;
  try { r = await fetch(base + path, { method, body: body ? J(body) : undefined, signal: AbortSignal.timeout(stop ? Math.max(1200, Math.min(T, stop - now())) : T),
    headers: { 'content-type': 'application/json', 'trakt-api-version': '2', 'trakt-api-key': traktId(), 'user-agent': UA, ...(tok ? { authorization: 'Bearer ' + tok.access } : {}) } }); }
  catch { throw fail('net', 'تعذّر الاتصال بـTrakt'); }
  const text = await r.text(); let j = null; try { j = text ? JSON.parse(text) : null; } catch {}
  return { ok: r.ok, status: r.status, j, pages: +(r.headers.get('x-pagination-page-count') || 0) }; }
// سجل المشاهدة بصيغتيه (الصيغة القديمة، وextended=progress: كل حلقة معروضة وcompleted). يعيد { رقم TMDB: { e: { 'م-ح': وقت }, u: [معروضة لم تُشاهد], n: عدد المعروض } }
export function parseWatched(list) { const items = {};
  for (const it of list || []) { const show = it.show || it, id = +show?.ids?.tmdb; if (!id) continue; const e = {}, u = [], t0 = Date.parse(it.last_watched_at) || 1;
    for (const s of it.seasons || []) for (const ep of s.episodes || []) { const sn = +s.number, en = +ep.number; if (!Number.isInteger(sn) || !Number.isInteger(en)) continue;
      const seen = ep.completed === true || (ep.completed === undefined && (+ep.plays > 0 || !!ep.last_watched_at));
      if (seen) e[`${sn}-${en}`] = Date.parse(ep.last_watched_at) || t0; else if (ep.completed === false) u.push(`${sn}-${en}`); }
    items[id] = { e, u, n: +(show.aired_episodes ?? it.aired_episodes ?? 0) || 0, nm: String(show.title || ''), y: +show.year || 0 }; }
  return items; }

export const TRAKT = { name: 'Trakt', kind: 'code', ready: () => !!traktId(),
  authUrl: (p, redirect) => `${AUTH}/oauth/authorize?${new URLSearchParams({ response_type: 'code', client_id: traktId(), redirect_uri: redirect, state: p.state, code_challenge: s256(p.verifier), code_challenge_method: 'S256' })}`,
  async exchange(code, p, redirect) { const { ok, j } = await call('/oauth/token', { base: AUTH, method: 'POST', body: { code, client_id: traktId(), redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: p.verifier } });
    if (!ok || !j?.access_token) throw fail('auth', j?.error_description || j?.error || 'Trakt رفض الربط'); return keep(j); },
  // رمز التجديد لمرة واحدة: رفضه (400 أو 401) انتهاء ربط، وغيره عطل عابر يُعاد بعده
  async refresh(t) { const { ok, status, j } = await call('/oauth/token', { base: AUTH, method: 'POST', body: { refresh_token: t.refresh, client_id: traktId(), redirect_uri: traktRedirect(), grant_type: 'refresh_token' } });
    if (ok && j?.access_token) return keep(j, t); throw fail(status === 400 || status === 401 ? 'auth' : 'net', 'Trakt ' + status); },
  // آخر نشاط في الحساب (last_activities.all): إن لم يتغير منذ آخر سحب كامل فلا يُطلب السجل
  async act(tok, stop = 0) { const a = await call('/sync/last_activities', { tok, stop }); if (a.status === 401) throw fail('auth', 'انتهى الربط'); if (!a.ok) throw fail('svc', 'Trakt ' + a.status); return String(a.j?.all || ''); },
  // السجل وقائمة المشاهدة صفحةً صفحة (E118). m: آخر نشاط الآن. until: لا تبدأ صفحة بعده.
  // part: سحب لم يكتمل في طلب سابق { m, wp, lp, w, wl } (wp وlp: الصفحة التالية، وصفر حين تنتهي): يُكمل من صفحته ما دام Trakt لم يتغير منذ بدأ (m نفسه)، وإلا يبدأ من أوله.
  // والسحب لا يُحسب كاملاً إلا إن بقي النشاط كما كان حتى آخر صفحة: تغيّرٌ والصفحات تُسحب قد ينقل مسلسلاً بين صفحتين فيغيب عنهما، وغيابه يُقرأ إزالةً منك.
  // وعطل في صفحة بعد أن وصلت صفحات في هذا الطلب لا يضيّعها: يعود ناقصاً ليُكمل، وإن تعطلت أول صفحة يُرمى الخطأ فيقال.
  // يعيد { items, complete, mark, part, n: صفحات هذا الطلب }. والناقص يحمل ما وصل حتى الآن كله
  // والأفلام التي شاهدتها (E124، mv: { رقم TMDB: آخر مشاهدة }) بعد المسلسلات وقائمة مشاهدتها: تُضاف «شاهدته» إلى محور الأفلام ولا تُزال منه،
  // وعطلها وحدها لا يُفسد سحب المسلسلات (لا يُحسب به السحب ناقصاً): تُترك هذه المرة وتُعاد في السحب التالي
  async pull(tok, m, until = 0, part = null) { const P = part && m && part.m === m ? part : { m, wp: 1, lp: 1, mp: 1, w: {}, wl: {}, mv: {} }; let n = 0;
    P.mp ??= 1; P.mv ||= {};   // سحب بدأ قبل E124 يُكمل ومعه الأفلام
    const walk = async (path, limit, key, each) => { for (let p = P[key]; p <= 80; p++) { if (until && now() > until) return;
        const { ok, status, j, pages } = await call(`${path}${path.includes('?') ? '&' : '?'}page=${p}&limit=${limit}`, { tok });
        if (status === 401) throw fail('auth', 'انتهى الربط'); if (!ok) throw fail('svc', 'Trakt ' + status);
        const a = Array.isArray(j) ? j : []; n++; each(a); P[key] = !a.length || (pages && p >= pages) ? 0 : p + 1; if (!P[key]) return; } P[key] = 81; };
    try { if (P.wp) await walk('/sync/watched/shows?extended=progress', 100, 'wp', a => Object.assign(P.w, parseWatched(a)));
      if (!P.wp && P.lp) await walk('/sync/watchlist/shows', 250, 'lp', a => { for (const x of a) { const id = +x.show?.ids?.tmdb; if (id) P.wl[id] = [Date.parse(x.listed_at) || 1, String(x.show.title || ''), +x.show.year || 0]; } }); }
    catch (e) { if (!n || e.code === 'auth') throw e; }
    if (!P.wp && !P.lp && P.mp) try { await walk('/sync/watched/movies', 100, 'mp', a => { for (const x of a) { const id = +x.movie?.ids?.tmdb; if (id) P.mv[id] = Math.max(P.mv[id] || 0, Date.parse(x.last_watched_at) || 1); } }); }
      catch (e) { if (e.code === 'auth') throw e; P.mp = 0; }
    const items = {}; for (const [id, r] of Object.entries(P.w)) items[id] = { ...r };
    for (const [id, [at, nm, y]] of Object.entries(P.wl)) (items[id] ||= { e: {}, u: [], n: 0, nm, y }).l = at;
    const mv = { ...P.mv };
    if (P.wp || P.lp || P.mp) return { items, mv, complete: false, mark: '', part: P.wp > 80 || P.lp > 80 || P.mp > 80 ? null : P, n };
    const m2 = m ? await this.act(tok).catch(() => null) : '';   // بلا ختم نشاط (m فارغ) لا شيء يُقارن به: كامل كما كان
    if (m2 === null) return { items, mv, complete: false, mark: '', part: P, n };   // تعذّر السؤال الأخير وحده: الصفحات محفوظة ويُعاد السؤال
    return m2 === m ? { items, mv, complete: true, mark: m, part: null, n } : { items, mv, complete: false, mark: '', part: null, n }; },
  // ops: [[المسار، الجسم، الوسم]]. يعيد ما تمّ [{ tag, nf }] (nf: ما لم يعرفه Trakt)، ويتوقف عند deadline
  async push(tok, ops, deadline = 0) { const done = [];
    for (const [path, body, tag] of ops) { if (deadline && now() > deadline) break; if (done.length) await sleep(GAP());
      const { ok, status, j } = await call(path, { method: 'POST', body, tok });
      if (status === 401 || status === 403) throw Object.assign(fail('auth', 'لم يقبل الكتابة بهذا الربط'), { done });
      if (status === 429) break; if (!ok) throw Object.assign(fail('svc', 'Trakt ' + status), { done });
      done.push({ tag, nf: j?.not_found || {} }); }
    return done; } };

// ---------- المحور
// sh: ظل Trakt، وshOk: سُحب منه سحب كامل مرة (قبله لا يُرسل شيء: سحب ناقص قد يوهم أن حلقات مشاهدة هناك ليست فيه، فتتكرر مشاهدتها)
// mine (E118): آخر نشاط في Trakt بعد إرسالنا نحن. part: سحب لم يكتمل يُكمل في الطلب التالي. kx: مسلسلات وصلت من مكتبتك هناك وتعرضها الصفحة قبل أن تُبنى
// pl: آخر سحب [مدته بالملّي ثانية، صفحاته، 1 إن اكتمل، متى]. okAt: متى رأينا Trakt كاملاً آخر مرة، وrm: حلقات أزلناها منه نحن بعدها (ومتى)
export const seriesBlank = () => ({ rev: 0, items: {}, sh: null, shOk: 0, pend: {}, nf: {}, pa: {}, known: {}, kb: {}, boot: {}, mark: '', mine: '', part: null, kx: {}, pl: null, okAt: 0, rm: {}, gap: null, err: '', at: 0, lib: null, imp: {}, impAt: 0, impLast: null });
// f: «م-ح» أو l. الأحدث يغلب، وما لم يُعرف لا يُزال
export function sPut(st, id, f, v, t, src) { const it = st.items[id] ||= { e: {} }, cur = f === 'l' ? it.l : it.e[f];
  if (cur && cur[1] > t) return false; if (cur && cur[0] === v) { if (t > cur[1]) cur[1] = t; return false; }
  if (!cur && !v) return false; const x = [v, t, src, ++st.rev]; if (f === 'l') it.l = x; else it.e[f] = x; return true; }
const EP = /^\d+-\d+$/;
// سجل البوابة كله أول مرة: دليلا DC ومارفل { tvرقم: { e: [حلقات]، l } }، وقائمة أفلامي { tرقم: watched أو next أو now }. يجمع ولا يمحو
// وl في المحور: 1 «سأشاهده» (قائمة المشاهدة في Trakt)، و2 «أشاهده» قبل أن تخرم حلقة (E119: في Trakt قائمة المشاهدة أيضاً، فلا «أشاهده» هناك بلا حلقة،
// والمحور يحمله باسمه فيصل الأجهزة الأخرى «أشاهده» لا «سأشاهده»)، و0 خارجها
export function bootFrom(st, g, full) { for (const [k, v] of Object.entries(full || {})) { let m = /^tv(\d+)$/.exec(k);
    if (m && v && typeof v === 'object') { for (const ep of v.e || []) if (EP.test(ep)) sPut(st, m[1], ep, 1, 0, g); if (v.l) sPut(st, m[1], 'l', 1, 0, g); continue; }
    if ((m = /^t(\d+)$/.exec(k))) { if (v === 'watched') st.pa[m[1]] ||= 1; else if (v === 'next' || v === 'now') sPut(st, m[1], 'l', v === 'now' ? 2 : 1, 0, g); } } }
// تعديل من الصفحة: tvرقم|م-ح أو tvرقم|l مع on، أو tرقم مع s (قائمة أفلامي)
export function applyEdit(st, g, e) { const k = String(e?.id || ''), t = +e?.t || now(); let m;
  if ((m = /^tv(\d+)\|(\d+-\d+|l)$/.exec(k))) return sPut(st, m[1], m[2], e.on ? 1 : 0, t, g);
  if ((m = /^t(\d+)$/.exec(k))) { if (e.s === 'watched') st.pa[m[1]] = t; else delete st.pa[m[1]]; sPut(st, m[1], 'l', e.s === 'next' ? 1 : e.s === 'now' ? 2 : 0, t, g); } }
const knownAll = st => new Set([...Object.values(st.known).flat().map(String), ...Object.keys(st.kx || {})]);
// السحب الناقص (انتهى وقته) يُدخل ما وصل من إضافات وحدها: لا إزالة، ولا حكم على مسلسل لم يصل
// ومسلسل لم يدخل الظل بعد (أول مزامنة له) يجمع ولا يمحو: ما شوهد في Trakt يصير مشاهَداً ولو أُزيلت علامته هنا قبل الربط
export function sMerge(st, R) { const K = knownAll(st), sh = st.sh ||= { e: {}, l: {} }, gone = [], t1 = now();
  for (const id of K) { const r = R.items[id]; if (!r && !R.complete) continue; const first = !sh.e[id], re = r?.e || {}, se = sh.e[id] ||= {};
    if (r) { const it = st.items[id] ||= { e: {} }; it.n = r.n || it.n || 0; it.u = r.u || []; } else if (st.items[id]) delete st.items[id].u;   // لا سجل له في Trakt: يُرسل كاملاً
    // حلقة ظهرت في Trakt وعلامتها مُزالة هنا (E118): لم تكن فيه حين رأيناه آخر مرة (آخر سحب كامل okAt، أو إزالتنا نحن لها rm)، فأُضيفت هناك بعد ذلك
    // مهما كان تاريخ مشاهدتها (من يصحّح تاريخاً في Trakt يزيل المشاهدة ثم يعيدها بتاريخ قديم): لا تغلبها إزالة أقدم من آخر ما رأيناه فتُمحى من حسابك
    for (const [k, t] of Object.entries(re)) { delete st.pend[id + '|' + k]; delete st.nf[id + '|' + k]; if (se[k]) continue; se[k] = 1;
      const cur = st.items[id]?.e?.[k], off = cur && !cur[0]; sPut(st, id, k, 1, first && off ? cur[1] + 1 : off ? Math.max(t, st.okAt || 0, st.rm?.[id + '|' + k] || 0) : t, 'trakt'); }
    for (const k of Object.keys(se)) if (!re[k]) gone.push([id, k]);
    // و«أشاهده» (2) في قائمة المشاهدة هناك كما ينبغي: لا يصير «سأشاهده» بظهوره فيها (لو فات تسجيلُ إرساله في الظل)
    if (r?.l && !sh.l[id]) { sh.l[id] = 1; const cur = st.items[id]?.l; if (cur?.[0] !== 2) sPut(st, id, 'l', 1, first && cur && !cur[0] ? cur[1] + 1 : r.l, 'trakt'); }
    else if (!r?.l && sh.l[id]) gone.push([id, 'l']); }
  // ما أُرسل ولم يظهر بعد ربع ساعة: لا يعرفه Trakt. والسحب الناقص لا يحكم على مسلسل لم تصل صفحته بعد (E118)
  for (const [key, t] of Object.entries(st.pend)) { const [id, k] = key.split('|'); if (R.items[id]?.e?.[k]) delete st.pend[key]; else if ((R.complete || R.items[id]) && t1 - t > 15 * 60e3) { delete st.pend[key]; st.nf[key] = 1; } }
  const shows = new Set(gone.map(([id]) => id)), total = Object.values(sh.e).filter(o => Object.keys(o).length).length;
  const few = R.complete && Object.keys(R.items).length && shows.size <= Math.min(3, Math.max(1, Math.floor(total / 10)));
  if (few) for (const [id, k] of gone) { if (k === 'l') delete sh.l[id]; else delete sh.e[id][k]; sPut(st, id, k, 0, t1, 'trakt'); }
  // gap (E118): ما غاب من Trakt دفعة واحدة فلم يُنقل [عدد مسلسلاته، متى]: يقال في حال التبادل، فلا يبقى فرق صامت بين ما هنا وما هناك
  if (R.complete) { st.shOk = 1; st.okAt = t1; st.rm = {}; st.gap = gone.length && !few ? [shows.size, t1] : null; } }
// ما يُرسل إلى Trakt: ما يخالف فيه المحورُ الظلَّ، وطلبات «شاهدته» من قائمة أفلامي. cap: أكثر الحلقات في المرة
export function sOps(st, cap = 500) { const sh = st.sh, add = new Map(), rem = new Map(), plan = { add: [], rem: [], wa: [], wr: [], all: [], part: [] }, A = (m, id) => m.get(id) || m.set(id, []).get(id);
  const watchedHere = (id, se) => Object.keys(se).filter(k => !k.startsWith('0-')).length;
  // مسلسل لا يُعرف حاله في Trakt بعد (لم يدخل الظل من سحب) لا يُرسل له شيء، فلا تتكرر مشاهدة مسجّلة هناك
  for (const id of Object.keys(st.pa)) { const it = st.items[id], se = sh.e[id]; if (!se) continue;
    if (it?.n && watchedHere(id, se) >= it.n) { delete st.pa[id]; continue; }   // مكتمل في Trakt أصلاً
    if (it?.u?.length) { for (const k of it.u) if (!se[k] && !st.pend[id + '|' + k] && !st.nf[id + '|' + k]) { A(add, id).push([k, 1]); plan.add.push([id, k]); } plan.part.push(id); }
    else if (!st.nf[id + '|all']) plan.all.push(id); else delete st.pa[id]; }
  const whole = new Set(plan.all); let n = 0;
  for (const [id, it] of Object.entries(st.items)) { const se = sh.e[id]; if (!se) continue;
    for (const [k, v] of Object.entries(it.e)) { const key = id + '|' + k; if (n >= cap || st.nf[key] || st.pend[key]) continue;
      if (v[0] && !se[k] && !whole.has(id) && !plan.add.some(([a, b]) => a === id && b === k)) { A(add, id).push([k, v[1]]); plan.add.push([id, k]); n++; }
      else if (!v[0] && se[k]) { A(rem, id).push([k]); plan.rem.push([id, k]); n++; } }
    if (it.l && !st.nf[id + '|l']) { if (it.l[0] && !sh.l[id]) plan.wa.push(id); else if (!it.l[0] && sh.l[id]) plan.wr.push(id); } }
  const seasons = eps => { const by = new Map(); for (const [k, t] of eps) { const [s, e] = k.split('-').map(Number); A(by, s).push(t === undefined ? { number: e } : { number: e, watched_at: t > 1e12 ? new Date(t).toISOString() : 'released' }); }
    return [...by].sort((a, b) => a[0] - b[0]).map(([number, episodes]) => ({ number, episodes })); };
  const ids = id => ({ ids: { tmdb: +id } }), ops = [];
  if (add.size || plan.all.length) ops.push(['/sync/history', { shows: [...[...add].map(([id, eps]) => ({ ...ids(id), seasons: seasons(eps) })), ...plan.all.map(id => ({ ...ids(id), watched_at: 'released' }))] }, 'add']);
  if (rem.size) ops.push(['/sync/history/remove', { shows: [...rem].map(([id, eps]) => ({ ...ids(id), seasons: seasons(eps) })) }, 'rem']);
  if (plan.wa.length) ops.push(['/sync/watchlist', { shows: plan.wa.map(ids) }, 'wa']);
  if (plan.wr.length) ops.push(['/sync/watchlist/remove', { shows: plan.wr.map(ids) }, 'wr']);
  return { ops, plan }; }
// بعد الإرسال: ما أُضيف ينتظر ظهوره في السحب القادم (pend)، وما لم يعرفه Trakt يُترك (nf)
export function sDone(st, plan, done) { const t1 = now();
  for (const { tag, nf } of done) { const no = new Set((nf?.shows || []).map(x => String(x?.ids?.tmdb || '')));
    if (tag === 'add') { for (const [id, k] of plan.add) { if (no.has(id)) st.nf[id + '|' + k] = 1; else st.pend[id + '|' + k] = t1; }
      for (const id of [...plan.all, ...plan.part]) { delete st.pa[id]; if (no.has(id)) st.nf[id + '|all'] = 1; } }
    if (tag === 'rem') for (const [id, k] of plan.rem) { delete st.sh.e[id]?.[k]; (st.rm ||= {})[id + '|' + k] = t1; }   // rm: أزلناها نحن الآن، حتى السحب الكامل التالي
    if (tag === 'wa') for (const id of plan.wa) { if (no.has(id)) st.nf[id + '|l'] = 1; else st.sh.l[id] = 1; }
    if (tag === 'wr') for (const id of plan.wr) delete st.sh.l[id]; } }
// «أكملته»: حلقاته المعروضة كلها (بلا الخاصة) مشاهَدة
const isDone = it => !!it?.n && Object.entries(it.e).filter(([k, v]) => v[0] && !k.startsWith('0-')).length >= it.n;
// ما تغيّر لبوابة بعد since من غيرها: { id، e: حلقات شوهدت، x: حلقات أُزيلت، l، done، w: آخر مشاهدة منه بوقتها (E108: ترتيب «آخر ما شاهدته») }.
// قائمة أفلامي بمفاتيحها (tرقم)
// own (E134): ما كتبته هذه الصفحة في طلبها نفسه [أول رقم مراجعة، آخره] لا يعود إليها، وما عُلّم في البوابة نفسها على جهاز آخر يصلها.
// ومن البداية (since صفر) لا تصل إزالة مما مصدره بوابتها، ولا أي إزالة إلى الدليلين، فلا تمحو إعادةُ إرساله علامةً في جهاز
export function sChanges(st, g, since, [a, b] = [0, 0]) { const ok = v => v[3] > since && (since > 0 || !!v[0] || (g === 'films' && v[2] !== g)) && (v[2] !== g || !(v[3] > a && v[3] <= b));
  const K = new Set([...(st.known[g] || []).map(String), ...(g === 'films' ? Object.keys(st.kx || {}) : [])]), out = [];
  for (const [id, it] of Object.entries(st.items)) { if (!K.has(id)) continue; const e = [], x = []; let l = null, any = false, w = 0;
    for (const [k, v] of Object.entries(it.e)) { if (ok(v)) { (v[0] ? e : x).push(k); any = true; } if (v[0] && v[1] > 1e12 && v[1] > w) w = v[1]; }
    if (it.l && ok(it.l)) { l = it.l[0]; any = true; }
    if (any) out.push({ id: g === 'films' ? 't' + id : +id, e, x, l, done: isDone(it), ...(w ? { w } : {}) }); }
  return out; }
// حال التبادل (E118)، لمسلسلات الموقع وحدها: wait ما علّمته هنا (أو أزلته) ولم يتأكد في Trakt بعد (لم يُرسل، أو أُرسل وينتظر ظهوره في سحب)،
// وnf ما لم يعرفه Trakt (ترقيم مختلف هناك). والحلقات الخاصة لا تُعدّ في أيهما بعد إرسالها: Trakt يقبلها ولا يعيدها في سجله. w وx: أكثر المسلسلات [رقم TMDB، العدد]
export function sStatus(st) { const K = knownAll(st), sh = st.sh, nf = st.nf || {}, w = new Map(), x = new Map(), up = (m, id) => m.set(id, (m.get(id) || 0) + 1);
  for (const [id, it] of Object.entries(st.items || {})) { if (!K.has(id)) continue; const se = sh?.e?.[id];
    for (const [k, v] of Object.entries(it.e || {})) { if (nf[id + '|' + k]) { if (v[0] && !k.startsWith('0-')) up(x, id); } else if ((v[0] ? !se?.[k] : !!se?.[k]) && !(k.startsWith('0-') && st.pend?.[id + '|' + k])) up(w, id); }
    if (it.l) { if (nf[id + '|l']) { if (it.l[0]) up(x, id); } else if (it.l[0] ? !sh?.l?.[id] : !!sh?.l?.[id]) up(w, id); } }
  for (const id of Object.keys(st.pa || {})) if (K.has(id) && !w.has(id)) up(w, id);
  const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => [+id, n]), sum = m => [...m.values()].reduce((a, b) => a + b, 0);
  return { wait: sum(w), nf: sum(x), w: top(w), x: top(x), gap: st.gap?.[0] || 0 }; }

// مكتبتك في Trakt من السحب: السحب الكامل يعيد بناءها، والناقص يضيف إليها فقط. { رقم TMDB: [الاسم، السنة] }
// أفلامك في Trakt (E124): تُجمع ولا تُستبدل (الإزالة هناك لا تنتقل)، وmvRev وقت آخر جديد فيها فيقرؤها محور الأفلام (syncFilms) مرة لكل جديد
export function mvFrom(st, R) { const mv = st.mv ||= {}; let got = 0;
  for (const [id, at] of Object.entries(R.mv || {})) if (/^\d+$/.test(id) && +at > (mv[id] || 0)) { mv[id] = +at; got++; }
  if (got) st.mvRev = Math.max(now(), (st.mvRev || 0) + 1); return got; }
export function libFrom(st, R) { const lib = R.complete ? {} : { ...(st.lib || {}) };
  for (const [id, r] of Object.entries(R.items || {})) if (Object.keys(r.e || {}).length || r.l) lib[id] = [String(r.nm || '').slice(0, 200), +r.y || 0];
  if (R.complete || st.lib) st.lib = lib; }
// ما يُضاف إلى «قائمة أفلامي» الآن: مسلسلات مكتبتك التي ليست فيها ولم تُضف قبل. لا شيء قبل أول سحب كامل، ولا قبل أن تعرف القائمة مسلسلاتها
// (known.films من صفحتها)، ولا قبل ثلاث ساعات من الدفعة السابقة
export const IMPORT_GAP = 3 * 3600e3;
export function importPlan(st, t = now()) { if (!st.lib || !st.shOk || !Array.isArray(st.known?.films)) return [];
  if (st.impAt && t - st.impAt < IMPORT_GAP) return [];
  const K = new Set(st.known.films.map(String)), imp = st.imp || {};
  return Object.entries(st.lib).filter(([id]) => !K.has(id) && !imp[id]).slice(0, 1000).map(([id, [nm, y]]) => ({ tmdb: +id, kind: 'tv', title: nm, year: y || null, from: 'trakt' })); }
// commit(entries): يضيفها إلى ملف القائمة ويعيد عدد ما أُضيف فعلاً (ما كان فيه لا يُعاد). يعيد { n } أو null إن لم يكن شيء. imp: متى أُضيف (والقديم 1)
export async function traktImport(S, commit, t = now()) { const st = await S.get('series'); if (!st) return null; const plan = importPlan(st, t); if (!plan.length) return null;
  const n = await commit(plan); st.imp ||= {}; for (const e of plan) st.imp[e.tmdb] = t; st.impAt = t; if (n) st.impLast = { n, at: t }; await S.set('series', st); return { n }; }
// الجديد في مكتبتك هناك ولم يدخل القائمة المبنية بعد (E118): الصفحة تعرضه في الحال ببطاقته من TMDB، فلا ينتظر دفعة الإضافة (كل ثلاث ساعات) ثم البناء.
// ما لم يُضف إلى الملف بعد، وما أُضيف قبل أقل من ست ساعات (لم يُبنَ بعد). وما أُضيف قبلها ولم يدخل القائمة تخطّاه البناء (أنمي) أو أزلته أنت: لا يعود
export const FRESH_TTL = 6 * 3600e3;
export function sFresh(st, t = now()) { if (!st.lib || !st.shOk || !Array.isArray(st.known?.films)) return [];
  const K = new Set(st.known.films.map(String)), imp = st.imp || {};
  return Object.entries(st.lib).filter(([id]) => !K.has(id) && (!imp[id] || (imp[id] > 1 && t - imp[id] < FRESH_TTL))).slice(0, 40).map(([id, [nm, y]]) => ({ tmdb: +id, title: nm, year: y || null })); }

// tok: { get() الرمز بعد تجديده إن لزم، kill(t) انتهى الربط }. guide: dc أو marvel أو films، أو لا شيء (المزامنة الدورية)
// extra (E118): مسلسلات تعرضها الصفحة من مكتبتك في Trakt قبل أن تُبنى (kx): يُتابَع حالها كمسلسلات القائمة، ولا تُحسب منها
const KX_TTL = 30 * 86400e3;
export async function syncSeries(S, tok, { guide = '', edits = [], full = null, known = null, extra = null, build = '', since = 0, pull = true, deadline = 0, force = false } = {}) {
  const st = Object.assign(seriesBlank(), await S.get('series') || {}), g = guide, own = [st.rev, st.rev]; st.kx ||= {};
  // مسلسلات جديدة على المحور تُسحب حالها من Trakt قبل أي إرسال (السحب لا يكتفي بأن Trakt لم يتغير).
  // وفي البناء نفسه تُجمع القائمة ولا تُستبدل (E118): ما أضفته الآن من جهاز (ولم يُبنَ بعد) لا يمحوه جهاز آخر لم يره، والبناء الجديد يبدأ بقائمته
  if (g) { if (Array.isArray(known)) { const was = new Set(st.known[g] || []), got = [...new Set(known.map(Number).filter(n => n > 0))], now_ = st.kb[g] === build ? [...new Set([...was, ...got])] : got;
      if (now_.some(n => !was.has(n))) st.mark = ''; st.known[g] = now_; st.kb[g] = build; }
    if (g === 'films' && Array.isArray(extra)) { const K = knownAll(st); for (const n of [...new Set(extra.map(Number).filter(n => n > 0))].slice(0, 500)) { if (!K.has(String(n))) st.mark = ''; st.kx[n] = now(); } }
    // سجل كل جهاز يُجمع مرة لكل ربط (الصفحة ترسله): بوقت صفر لا يغلب تعديلاً صريحاً بعده، فلا ضرر من تكراره، ولا يضيع ما في جهاز لم يكن أول من زامن
    if (full) { bootFrom(st, g, full); st.boot[g] ||= now(); }
    for (const e of edits) applyEdit(st, g, e); own[1] = st.rev; }
  { const built = new Set((st.known.films || []).map(String)); for (const [id, at] of Object.entries(st.kx)) if (built.has(id) || now() - at > KX_TTL) delete st.kx[id]; }
  const t = await tok.get(); if (!g && !t) return { rev: st.rev, changes: [] };   // المزامنة الدورية وTrakt غير مربوط: لا شيء يُكتب
  if (t?.dead) st.err = 'auth';
  else if (t) { try { if (!st.lib || !st.mv) st.mark = '';   // المكتبة (E108) وأفلامك فيه (E124) تحتاجان سحباً كاملاً مرة، ولو لم يتغير شيء في Trakt
      if ((pull || !st.sh) && knownAll(st).size) { const tA = now(), A = await TRAKT.act(t), t0 = now();
        // السحب يسبق الدفع (accounts.mjs)، إلا حين يكون ما تغيّر في Trakt منذ آخر نظرة تعديلَنا نحن وحده (mine) وعندنا ما يُرسل (E118):
        // يُرسل في الحال، وسحب التأكيد في مزامنة بعدها بلا تعديل. فخرم حلقة بعد حلقة لا ينتظر كل مرة سحب مكتبتك كلها. والمزامنة الدورية (بلا بوابة) تسحب دائماً
        const ours = !force && !!g && !!A && A === st.mine && !!st.sh && !!st.shOk && !!st.lib && !!st.mark && sOps(st).ops.length > 0;
        // stale: ما أُرسل ولم يظهر بعد في سحب (سجل Trakt قد يتأخر عن كتابته لحظات): يُسحب مرة أخرى ولو لم يتغير ختمه، بعد دقيقة من آخر سحب.
        // و«زامن الآن» (force) يسحب دائماً: من ضغطه يريد أن تُقرأ مكتبته هناك الآن، لا أن يُكتفى بأن ختمها لم يتغير
        const stale = force || (Object.keys(st.pend).some(k => !/\|0-/.test(k)) && now() - (st.pl?.[3] || 0) > 60e3);
        if (A && st.sh && A === st.mark && !stale) st.okAt = Math.max(st.okAt || 0, tA);   // لم يتغير منذ آخر سحب كامل: ما نعرفه عنه صحيح حتى هذه اللحظة
        else if (!ours) { const R = await TRAKT.pull(t, A, deadline ? deadline - 2500 : 0, st.part);
          sMerge(st, R); libFrom(st, R); mvFrom(st, R); st.mark = R.mark; st.part = R.part; st.pl = [now() - t0, R.n, R.complete ? 1 : 0, now()]; } }
      if (st.shOk) { const { ops, plan } = sOps(st); if (ops.length) { let done; try { done = await TRAKT.push(t, ops, deadline); } catch (e) { sDone(st, plan, e.done || []); throw e; } sDone(st, plan, done);
          if (done.length) st.mine = await TRAKT.act(t, now() + 3000).catch(() => ''); } }
      st.err = ''; st.at = now(); }
    catch (e) { const dead = e.code === 'auth' && t.exp > now();   // رمز انتهى وقته وتعذّر تجديده الآن: عطل عابر لا انتهاء ربط
      st.err = dead ? 'auth' : e.code === 'auth' || e.code === 'net' ? 'net' : String(e.message || 'خطأ').slice(0, 120); if (dead) await tok.kill(t); } }
  await S.set('series', st);
  // رأس المحور (E118): ما تحتاجه النظرة الخفيفة (peekSeries) وحده، فلا تقرأ المحور كله كل نصف دقيقة. pend: شيء أُرسل وينتظر أن يظهر في سحب
  await S.set('head/series', { mark: st.mark, rev: st.rev, more: st.part ? 1 : 0, pend: Object.keys(st.pend).some(k => !/\|0-/.test(k)) ? 1 : 0, at: now() });
  return { rev: st.rev, changes: g ? sChanges(st, g, +since || 0, own) : [], needAll: !!g && !st.boot[g], needKnown: !!g && st.kb[g] !== build, more: !!st.part, ...(g === 'films' ? { fresh: sFresh(st) } : {}) }; }
// نظرة خفيفة (E118): هل تغيّر شيء في حسابك في Trakt، أو في المحور بعد since (جهاز آخر)، أو بقي سحب لم يكتمل؟ بلا قفل ولا كتابة:
// الرمز ورأس المحور ونداء last_activities وحده. والمزامنة الكاملة تطلبها الصفحة حين يُقال لها dirty
export async function peekSeries(S, since = 0) { const t = await S.get('tok/trakt'); if (!t || t.dead) return { dirty: false };
  if (t.refresh && t.exp - now() < 10 * 60e3) return { dirty: true };   // الرمز يُجدَّد في المزامنة الكاملة وحدها (رمز التجديد لمرة واحدة)
  // وما أُرسل ولم يتأكد بعد يُسأل عنه بعد دقيقة من آخر مزامنة (فيُسحب له، انظر stale)، لا أن يبقى «في الطريق» حتى المزامنة الدورية
  const h = await S.get('head/series'); if (!h || h.rev > since || h.more || (h.pend && now() - (h.at || 0) > 60e3)) return { dirty: true };
  try { return { dirty: await TRAKT.act(t, now() + 4000) !== h.mark }; } catch (e) { return { dirty: e.code === 'auth' }; } }
