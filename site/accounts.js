// ربط الحسابات من الصفحة (E84): الخادم (/api/accounts) يحمل رموز MyAnimeList وSIMKL (والأنمي) وTrakt (المسلسلات، E87) ويقرأ يوميات Letterboxd (E86)، ويزامن بالاتجاهين، والصفحة ترسل إليه
// تعديلاتك وتطبّق ما يصلها منه. تُربط الحسابات مرة واحدة من أي جهاز، وتعمل في كل الأجهزة، ولا رمز في المتصفح.
// - تعديلاتك تنتظر في هذا المتصفح (accounts.q) حتى تصل الخادم، فلا يضيع تعديل بلا اتصال. وما يصل من الخادم يُطبَّق ولا يُعاد إرساله.
// - المزامنة: حين تُفتح الصفحة، وبعد ثوانٍ من آخر تعديل، وكل عشر دقائق والصفحة ظاهرة، وحين يعود الاتصال أو تعود إلى الصفحة.
//   والمتابعة الحيّة (live، E118: مسلسلات قائمة أفلامي و«دراماتي» مع Trakt): والصفحة أمامك وأنت تستعملها تُسأل «نظرة خفيفة» (/peek) كل نصف دقيقة،
//   سؤالاً واحداً بلا قفل ولا كتابة في الخادم: هل تغيّر شيء في حسابك أو في المحور؟ والمزامنة الكاملة حين يتغيّر وحده.
//   ولا شيء من هذا قبل أن يُربط حساب: الصفحة لا تطلب الخادم وأنت لم تربط شيئاً، إلا سؤالاً عن الربط حين تُفتح، كل عشر دقائق على الأكثر وبكلمة السر المحفوظة.
// - كلمة السر نفسها التي تحفظها «أضف أنمي» أو «أضف فيلماً» أو «أضف لعبة» في هذا المتصفح، فلا تُطلب إلا إن لم تُحفظ.
const API = '/api/accounts', Q = 'accounts.q', REV = 'accounts.rev', ON = 'accounts.on', SENT = 'accounts.full', KN = 'accounts.known', PASSES = ['animeg.pass', 'filmsg.pass', 'gamesg.pass'];
// IDLE: بلا لمسة ولا مفتاح هذه المدة تتوقف النظرات الخفيفة (وأول لمسة بعدها تسأل في الحال). CONFIRM: مزامنة بلا تعديل بعد ما أُرسل، ليتأكد وصوله
const WAIT = 2500, WAIT_GONE = 8000, EVERY = 10 * 60e3, IDLE = 5 * 60e3, CONFIRM = 8000;
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };
const jget = (k, d) => { try { return JSON.parse(ls.get(k)) ?? d; } catch { return d; } };
let cx = null, timer = 0, busy = false, again = false, last = 0, tried = 0, acted = Date.now(), looked = 0, looking = false, dirty = 0, more = 0, follow = 0;
const saved = jget(ON, null), state = { links: saved?.links || null, err: '', pass: false, busy: false, lb: null };
export const accPass = () => { for (const k of PASSES) { const v = ls.get(k); if (v) return v; } return ''; };
// كلمة السر بلوحة مفاتيح عربية (E125: صاحب الموقع كتبها والكيبورد على العربي، فصار كل طلب «تعذّر الاتصال بالخادم»، لأن الحروف
// العربية لا تمرّ في ترويسة الطلب x-pass): لا تُحفظ ولا تُرسل، ويُنبَّه في الحقل نفسه وهو يكتب فلا يُرسل النموذج حتى تُكتب بحروف لاتينية.
// وما حُفظ منها قبلُ يُمحى عند أول طلب وتُطلب من جديد
const NONLAT = /[^\x00-\xff]/;
export const LAYOUT = 'لوحة المفاتيح على العربية: بدّلها إلى الإنجليزية (Alt+Shift) واكتب كلمة السر من جديد.';
document.addEventListener('input', e => { const i = e.target; if (i?.type !== 'password') return; const bad = NONLAT.test(i.value); if (bad === !!i.validationMessage) return; i.setCustomValidity(bad ? LAYOUT : ''); if (bad) i.reportValidity(); }, true);
export const accSetPass = pw => { if (NONLAT.test(pw)) { state.pass = true; return false; } ls.set('animeg.pass', pw); state.pass = false; return true; };
export const accState = () => ({ ...state, pending: Object.keys(jget(Q, {})[cx?.guide] || {}).length });
// الخدمات التي تخص هذه البوابة وحدها (svcs): «أنمياتي» لا تطلب الخادم لأن Letterboxd مربوط، ولا الأفلام لأن MAL مربوط
const anyOn = () => !!state.links && (cx?.svcs || Object.keys(state.links)).some(k => state.links[k]?.on || state.links[k]?.dead);
const tell = () => cx?.onState?.(accState());
// keep: الطلب يكمل ولو غادرت الصفحة (keepalive، وحدّه 64 كيلوبايت، فلا يُطلب لجسم أكبر)
async function call(path, body, keep = false) { let pass = accPass(); if (NONLAT.test(pass)) { for (const k of PASSES) if (NONLAT.test(ls.get(k) || '')) ls.del(k); pass = accPass(); }
  if (!pass) { state.pass = true; tell(); throw Object.assign(new Error('اكتب كلمة سر الموقع أولاً.'), { pass: true }); }
  const text = body ? JSON.stringify(body) : undefined;
  let r; try { r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'x-pass': pass, ...(body ? { 'content-type': 'application/json' } : {}) }, body: text, ...(keep && text.length < 48e3 ? { keepalive: true } : {}) }); }
  catch { throw Object.assign(new Error('تعذّر الاتصال بالخادم.'), { net: true }); }
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && j.pass) { state.pass = true; tell(); throw Object.assign(new Error(j.error || 'كلمة السر غير صحيحة.'), { pass: true }); }
  if (!r.ok && r.status !== 202) throw new Error(j.error || 'تعذّر الطلب.'); return { status: r.status, j }; }
const keepLinks = links => { if (!links) return; state.links = links; ls.set(ON, JSON.stringify({ links, at: Date.now() })); };

// نظرة خفيفة (E118). dirty: نظرات متتالية قالت «تغيّر» ولم تُنهِه المزامنة (عطل هناك): تتباعد إلى كل عشر دقائق حتى تقول «لا شيء»
async function look() { if (!cx?.live || !anyOn() || busy || looking || document.hidden || state.pass || !accPass() || (cx.liveIf && !cx.liveIf(state.links))) return; looking = true; looked = Date.now();
  try { const rev = jget(REV, {})[cx.guide], { j } = await call('/peek', { since: typeof rev === 'object' ? +rev?.s || 0 : +rev || 0 }); if (j.dirty) { dirty++; accSync(); } else dirty = 0; }
  catch {} finally { looking = false; } }
// guide: اسم البوابة، وsvcs: خدماتها. full(): سجلها كله. eps(): عدد حلقات كل عمل (والفيلم -1، للأنمي وحده). known(): أرقام مسلسلاتها في TMDB (لـTrakt)
// pack(m): صيغة التعديل في الانتظار (الأنمي والأفلام { s, p, r }، والمسلسلات { on }). apply(changes): تطبيق ما وصل. onState(st)
// (E118) live: المتابعة الحيّة، مدة ما بين نظرتين (وliveIf(links): حين تكون خدمتها مربوطة وحدها). grow: أرقام مسلسلاتها تزيد بين بناءين (ما يُضاف بالزر)، فتُرسل حين تزيد، ومعها extra():
// ما تعرضه من مكتبة Trakt قبل أن يُبنى. fresh(list): الجديد في مكتبتك هناك
export function accInit(o) { cx = o;
  const back = () => { if (document.hidden) return; acted = Date.now(); if (Date.now() - last > (cx.live ? 20e3 : 2 * 60e3)) accSync(); };
  // وما علّمته ثم غادرت الصفحة قبل أن يُرسل (خرمتَ حلقة وأغلقت التطبيق) يُرسل لحظة المغادرة، لا حين تعود (E118).
  // إلا وفي الانتظار إزالة: مهلتها (WAIT_GONE) باقية، فعلامة أُزيلت خطأً لا تمحو مشاهدة مسجّلة في حسابك قبل أن تتراجع
  const leave = () => { if (!cx.live || !anyOn()) return; const q = Object.values(jget(Q, {})[cx.guide] || {}); if (q.length && !q.some(e => e.s === null || e.on === 0)) accSync({ keep: true }); };
  addEventListener('online', () => accSync()); document.addEventListener('visibilitychange', () => document.hidden ? leave() : back()); addEventListener('pageshow', e => { if (e.persisted) back(); }); addEventListener('pagehide', leave);
  if (cx.live) for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { const was = Date.now() - acted > IDLE; acted = Date.now(); if (was) look(); }, { passive: true, capture: true });
  setInterval(() => { if (document.hidden || !anyOn()) return; const t = Date.now();
    if (t - Math.max(last, tried) >= EVERY) accSync();
    else if (cx.live && t - acted < IDLE && t - Math.max(last, tried, looked) >= (dirty > 3 ? EVERY : cx.live)) look(); }, 5000);
  // العودة من صفحة موافقة MyAnimeList (?linked=mal): يُنظَّف الرابط، وتُخبَر الصفحة بعد أن تُتم فتح نفسها
  const q = new URLSearchParams(location.search); if (q.get('linked')) { history.replaceState(history.state, '', location.pathname + location.hash); setTimeout(() => cx.onLinked?.(q.get('linked'), q.get('fail') || ''), 0); }
  // جهاز لم يعرف بعد هل رُبط حساب يسأل الخادم مرة، إن كانت كلمة السر محفوظة فيه: حين لا يعرف شيئاً، أو مضى على ما يعرفه نصف يوم،
  // أو لم يُربط عنده حساب من خدمات هذه البوابة ومضت عشر دقائق (رُبط من جهاز آخر، أو عرف حساباته من بوابة أخرى قبل ربطه)
  setTimeout(async () => { const age = Date.now() - (saved?.at || 0), off = (cx.svcs || []).some(k => !saved?.links?.[k]?.on);
    if (accPass() && (!saved || age > 12 * 3600e3 || (off && age > 10 * 60e3) || q.get('linked'))) await accLinks(); accSync(); }, q.get('linked') ? 300 : 1500); }
// تعديل منك على عمل: حاله بعد التعديل (أو لا شيء إن أزلته)
export function accMark(id, m) { accMarks([[id, m]]); }
// وتعديلات كثيرة دفعة واحدة ([[id, m], …]): قراءة الانتظار وكتابته مرة واحدة، فاستيراد سجلّ كامل لا يجمّد الصفحة (E123)
export function accMarks(list) { if (!cx || !anyOn() || !list?.length) return; const all = jget(Q, {}), q = all[cx.guide] ||= {}, t = Date.now();
  // يُجمع إلى ما ينتظر للعمل نفسه: تعديل حاله وحده لا يمحو تقييماً أُرسل معه قبله ولم يصل (E122)
  for (const [id, m] of list) q[id] = { ...(q[id] || {}), ...(cx.pack ? cx.pack(m) : { s: m?.s || null, p: +m?.p || 0, r: +m?.r || 0 }), t }; ls.set(Q, JSON.stringify(all));
  clearTimeout(timer); timer = setTimeout(() => accSync(), Object.values(q).some(e => e.s === null || e.on === 0) ? WAIT_GONE : WAIT); tell(); }
export async function accSync({ force = false, keep = false } = {}) { if (!cx || (!anyOn() && !force)) return; if (busy) { again = true; return; } busy = state.busy = true; clearTimeout(timer); clearTimeout(follow); tried = Date.now(); if (cx.live) tell();   // البوابة الحيّة تقول «يُرسل الآن» من أوله
  try { for (let i = 0; i < 4; i++) { const all = jget(Q, {}), q = all[cx.guide] || {}, edits = Object.entries(q).map(([id, e]) => ({ id: /^\d+$/.test(id) ? +id : id, ...e })), t0 = Date.now();
      const rev = jget(REV, {})[cx.guide] || 0, body = { guide: cx.guide, edits, since: rev, build: cx.build, ...(force ? { force: 1 } : {}) };
      // المسلسلات (known): كل جهاز يرسل سجلّه كله مرة لكل ربط، فيُجمع ما فيه ولو لم يكن أول جهاز زامن (الخادم يجمع ولا يمحو)
      // FULLV: رفع رقم بوابة يجعل كل جهاز يرسل سجلّها كله مرة أخرى (قائمة أفلامي 2: ما عُلّم باستيراد Letterboxd قبل أن يصل الخادم، E95؛
      // و3: حلقات مسلسلاتها، E106؛ و4: حالها كله من Trakt، E108؛ و5 والدليلان 1: ما عُلّم في البوابة نفسها على جهاز آخر، E134)
      const FULLV = { films: 5, dc: 1, marvel: 1 }, stamp = cx.known ? (FULLV[cx.guide] ? 'v' + FULLV[cx.guide] + '|' : '') + (cx.svcs || []).map(k => state.links?.[k]?.since || 0).join() : '', whole = !!stamp && jget(SENT, {})[cx.guide] !== stamp;
      // ومعه حال المسلسلات كلها من المحور لا ما تغيّر بعد آخر مزامنة (E108): ما وصل الصفحة قبل أن تحفظ الحلقات (قائمة أفلامي قبل E106) يصلها الآن. وكذلك الأفلام (E134)
      if (whole && rev && typeof rev === 'object') body.since = { ...rev, s: 0, f: 0 };
      // grow (E118): ما أضفته للتو (ولم يُبنَ بعد) يدخل المزامنة الآن لا بعد البناء. sig: بصمة الأرقام بلا ترتيب، تُحفظ بعد أن تصل
      const kn = cx.grow ? cx.known() : null, ex = cx.grow ? cx.extra?.() || [] : [], sig = kn ? [kn.length, kn.reduce((a, n) => (a + n) % 1e9, 0), kn.reduce((a, n) => a ^ n, 0), ex.slice().sort().join('.')].join(':') : '';
      if (sig && jget(KN, {})[cx.guide] !== sig) Object.assign(body, { known: kn, extra: ex });
      let { status, j } = await call('/sync', whole ? { ...body, full: cx.full(), known: cx.known() } : body, keep);
      if (status === 202) { await new Promise(r => setTimeout(r, 4000)); continue; }
      // أول مزامنة تبدأ من سجلّك كله، فلا تبدأ إلا من جهاز فيه سجلّ: جهاز فارغ لا يجعل الخادم يظن سجلّك فارغاً
      // emptyOk: بوابة لا يضرّ أن تبدأ من سجلّ فارغ (الأفلام: ما يصل من Letterboxd يُضاف ولا يمحو)
      if (j.needFull && !cx.emptyOk && !Object.keys(cx.full()).length) { state.err = 'سجلّك فارغ في هذا المتصفح: تبدأ المزامنة حين تفتح الموقع من جهاز فيه سجلّك.'; break; }
      // needAll: المسلسلات تبدأ من سجل البوابة ولو كان فارغاً (Trakt يجمع ولا يمحو)، وneedKnown: أرقام مسلسلاتها بعد بناء جديد
      if (j.needFull || j.needEps || j.needAll || j.needKnown) { ({ status, j } = await call('/sync', { ...body, full: j.needFull || j.needAll ? cx.full() : null, eps: cx.eps?.() || null, known: j.needAll || j.needKnown ? cx.known?.() || null : body.known || null }));
        if (status === 202) { await new Promise(r => setTimeout(r, 4000)); continue; } }
      if (whole) { const m = jget(SENT, {}); m[cx.guide] = stamp; ls.set(SENT, JSON.stringify(m)); }
      if (sig) { const m = jget(KN, {}); if (m[cx.guide] !== sig) { m[cx.guide] = sig; ls.set(KN, JSON.stringify(m)); } }
      keepLinks(j.links); if (j.lb !== undefined) state.lb = j.lb; const now = jget(Q, {}), mine = now[cx.guide] || {}; for (const e of edits) if (mine[e.id] && mine[e.id].t <= t0) delete mine[e.id]; ls.set(Q, JSON.stringify(now));
      if (j.changes?.length) cx.apply(j.changes); const revs = jget(REV, {}); revs[cx.guide] = j.rev || rev; ls.set(REV, JSON.stringify(revs)); state.err = ''; last = Date.now();
      // more (E118): سحب Trakt لم يكتمل في مهلة الطلب، فيُطلب في الحال مرة أخرى ليُكمل من حيث وقف (خمس مرات على الأكثر، والنظرة الخفيفة تتولى ما بعدها)
      if (j.more && more < 5) { more++; again = true; } else more = 0;
      if (j.fresh?.length) cx.fresh?.(j.fresh);
      if (edits.length && cx.live) follow = setTimeout(() => accSync(), CONFIRM);
      break; } }
  catch (e) { state.err = e.pass ? '' : e.message; }
  finally { busy = state.busy = false; tell(); if (again) { again = false; accSync(); } } }
export async function accLinks() { try { const { j } = await call(''); keepLinks(j.links); state.err = ''; } catch (e) { state.err = e.pass ? '' : e.message; } tell(); return state.links; }
// الربط: MyAnimeList ينتقل إلى صفحة موافقته ثم يعود إلى هنا، وSIMKL يعطي رمزاً تُوافق عليه في صفحته وتنتظره الصفحة
export async function accLink(svc, extra = {}) { const { j } = await call('/link', { svc, ...extra }); if (j.url && !j.code) { location.href = j.url; return { away: true }; }
  if (j.done) { await accLinks(); accSync({ force: true }); } return j; }
// Letterboxd (E86): ما نزّلته في ملف استيراد صار معروفاً له (kind: watched أو next)
// rates: { رقم الفيلم: تقييمه } لما في الملف من تقييمك (E122)، فيصير معروفاً لـLetterboxd ولا يُعاد
export async function accSent(kind, ids, rates = {}) { const { j } = await call('/films/sent', { kind, ids, r: rates }); const lb = state.lb; if (lb) { const set = kind === 'next' ? lb.wl : lb.known; for (const id of ids) if (!set.includes(+id)) set.push(+id); lb.r = { ...(lb.r || {}), ...rates }; } tell(); return j; }
export async function accPoll(svc) { const { j } = await call('/poll', { svc }); if (j.done) { await accLinks(); accSync({ force: true }); } return j; }
export async function accUnlink(svc) { const { j } = await call('/unlink', { svc }); keepLinks(j.links); tell(); return j; }
