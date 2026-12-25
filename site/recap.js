// «لم تكتمل» و«ما فات» (E120) في كل البوابات: رفٌّ في أعلى البوابة بالأعمال التي توقفت في منتصفها (مسلسل شاهدت مواسم منه ولم تكمله،
// سلسلة أنمي أو ألعاب أو أفلام أكملت أجزاء منها وينتظرك ما بعدها، عالم متسلسل في دليلَي DC ومارفل…)، ولكل عمل قارئ «ما فات»:
// ملخص كل جزء شاهدته بترتيبه، ثم علامة موضعك، ثم «قبل أن تكمل» (أين توقفت القصة، ومن تحتاج أن تتذكره، وما زال معلّقاً)، ثم «أكمل».
// الملخصات من data/recaps يكتبها Claude بالبحث في المصادر (scripts/lib-recaps.mjs)، وتقف عند آخر ما شاهدته: لا شيء مما بعده.
// وما لم يُكتب بعد يُطلب وحده دفعة واحدة (/api/recap-ask، بكلمة السر المحفوظة على أجهزة صاحب الموقع)، وإلى أن يجهز تُعرض حلقات
// الجزء كما شاهدتها إن أعطتها البوابة.
// كل بوابة بهويتها (data-skin): أفلامي تذكرة وشريط فيلم، ودراماتي ختم أحمر، وأنمياتي «يُتبع»، وألعابي ملف حفظ وآخر نقطة حفظ،
// ودليلا DC ومارفل مربعات تعليق القصص المصورة، وFate دائرة السحر. والحركة transform وopacity وحدها (E102)، ولا لون فاقع يملأ الشاشة.
// تسجّل البوابة سياقها مرة: recapCtx({ portal, skin, items(), cont(item), drop(item), pass(), eps(item, part), kicker, noun }).
// items(): [{ key, title, img, bd, attrs (سمات +18)، vars (ألوان العالم)، parts: [{ n, meta, src, sk, part: { upto, of } }],
//   next: { n, meta, src, pk, cta, after: [مفاتيح ما قبله] }، where، idle (أيام)، fresh، prog (0..1)، ad }]
// والقارئ خطوة في سجل المتصفح كبطاقات البوابات (history.state.rc): الرجوع وEsc و× تغلقه، والقائمة كلها خطوة تحته.
import { ar } from './bidi.js?v=__BUILD__';

const BUILD = '__BUILD__', DIRS = { t: 'films', m: 'films', a: 'anime', g: 'games' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let C = null, styled = false;
// العدد والمعدود: [مفرد، مثنى، جمع 3-10، مفرد منصوب 11 فأكثر]
export const count = (n, [one, two, few, many]) => n === 1 ? one : n === 2 ? two : `${n.toLocaleString('en-US')} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
// منذ متى: «اليوم»، «قبل 3 أيام»، «قبل شهرين»، «قبل 9 سنوات»
export function ago(d) { if (d == null) return ''; if (d < 1) return 'اليوم'; if (d < 2) return 'أمس';
  if (d < 30) return 'قبل ' + count(Math.round(d), ['يوم', 'يومين', 'أيام', 'يوماً']);
  if (d < 365) { const m = Math.max(1, Math.round(d / 30.4)); return 'قبل ' + count(m, ['شهر', 'شهرين', 'أشهر', 'شهراً']); }
  const y = Math.max(1, Math.round(d / 365.25)); return 'قبل ' + count(y, ['سنة', 'سنتين', 'سنوات', 'سنة']); }
const SKIN = {
  films: { k: 'في الحلقات السابقة', cut: 'توقفت هنا', saga: 'في الأجزاء السابقة' },
  drama: { k: 'في الحلقات السابقة', cut: 'توقفت هنا' },
  anime: { k: 'ما سبق', cut: 'يُتبع…' },
  games: { k: 'القصة حتى الآن', cut: 'آخر نقطة حفظ' },
  dc: { k: 'في الأعداد السابقة', cut: 'يُتبع…' }, marvel: { k: 'في الأعداد السابقة', cut: 'يُتبع…' },
  fate: { k: 'ما سبق', cut: 'توقفت هنا' } };

// ---------- البيانات: فهرس كل بوابة (ما كُتب) وملف كل عمل
const IX = {}, DOC = new Map();
const dirOf = src => `../${DIRS[src[0]]}/data/`;
function index(dir) { return IX[dir] ||= fetch(`../${dir}/data/recaps.json?v=${BUILD}`).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(ix => (IX[dir + ':'] = ix, ix)); }
const toks = src => new Set(String(IX[DIRS[src[0]] + ':']?.[src] || '').split(' ').filter(Boolean));
const has = (src, t) => !!src && (toks(src).has(t) || toks(src).has('x'));
function doc(src) { if (!DOC.has(src)) DOC.set(src, has(src, 'x') || [...toks(src)].length ? fetch(`${dirOf(src)}recaps/${src}.json?v=${BUILD}`).then(r => r.ok ? r.json() : null).catch(() => null) : Promise.resolve(null)); return DOC.get(src); }
// ما كُتب ولم يُبنَ بعد (يكتبه المرور الآلي بإيداع [skip ci] ويُبنى في بناء الليل): نصه من المستودع نفسه في الحال، ومقاطعه وصوره المبنية تلحقه.
// ولقطات حلقاته حتى يُبنى من ملفات الحلقات (C.eps)
const RAW = 'https://raw.githubusercontent.com/fa9o0oll/-dc-guide/main/data/recaps/', KIND = { t: 'tv', m: 'movie', a: 'anime', g: 'game' }, RAWD = new Map();
const rawDoc = src => { if (!RAWD.has(src)) RAWD.set(src, fetch(`${RAW}${KIND[src[0]]}/${src.slice(1)}.json?t=${Math.floor(Date.now() / 3e5)}`).then(r => r.ok ? r.json() : null).catch(() => null)); return RAWD.get(src); };
function merge(d, r) { if (!r) return d; if (!d) return r; const o = { ...d }, u = (a, b) => [...new Set([...(a || []), ...(b || [])])];
  if (r.s) { o.s = { ...(d.s || {}) }; for (const [n, x] of Object.entries(r.s)) { const b = o.s[n] || {}; o.s[n] = { ...b, ...(!b.sum && x.sum ? { sum: x.sum, ...(x.rem ? { rem: x.rem } : {}) } : {}), ...(!b.pre && x.pre ? { pre: x.pre } : {}), src: u(b.src, x.src) }; } }
  else { if (!d.sum && r.sum) { o.sum = r.sum; if (r.rem) o.rem = r.rem; } if (!d.pre && r.pre) o.pre = r.pre; o.src = u(d.src, r.src); }
  if (r.anth) o.anth = r.anth; return o; }
const bit = (d, src, t) => { if (!d) return null; if (src[0] === 't') { const s = d.s?.[t.slice(1)]; return t[0] === 's' ? s?.sum : s?.pre; } return t === 's' ? d.sum : d.pre; };
const srcs = (d, src, t) => { if (!d) return []; if (src[0] === 't') return d.s?.[t.slice(1)]?.src || []; return d.src || []; };
const ready = () => Promise.all([...new Set(Object.values(DIRS))].map(index));
// صور الجزء ومقاطعه كما بناها build-recaps.mjs: للمسلسل في موسمه، ولغيره في الملف نفسه
const remOf = (d, src, t) => (!d ? null : src[0] === 't' ? d.s?.[t.slice(1)]?.rem : d.rem) || null;
const media = (d, src, t) => !d ? {} : src[0] === 't' ? (d.s?.[t.slice(1)] || {}) : d;
const TM = 'https://image.tmdb.org/t/p/', pic = (src, x, size = 'w780') => !x ? '' : src[0] === 'g' ? `https://images.igdb.com/igdb/image/upload/t_${size === 'w300' ? 'screenshot_med' : '720p'}/${x}.jpg` : TM + size + x;
// اسم الشخصية كما كُتب («Rudeus Greyrat») وكما في MyAnimeList («Greyrat, Rudeus»): حروفه بلا ترتيب
// اسم الشخصية مفتاحاً للمطابقة بين ما كتبناه وما في MyAnimeList وAniList: بلا ترتيب الاسم ولا علامات، وحروف المد في الرومنة اليابانية واحدة (Tanjirou = Tanjiro، Giyuu = Giyu)
const nkey = n => String(n || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ou\b|ou(?=[^aeiou])/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o').split(/[\s,.'’-]+/).filter(Boolean).sort().join(' ');

// ---------- الطلب: ما ينقص الأعمال الأولى في الرف دفعة واحدة، ولا يُعاد طلب جزء خلال ثلاثة أيام
const ASKED = 'recap.asked', AGAIN = 3 * 864e5;
const asked = () => { try { return JSON.parse(localStorage.getItem(ASKED) || '{}') || {}; } catch { return {}; } };
function needs(items) { const by = new Map(), add = (src, t, it, after, title) => { if (!src || has(src, t)) return; const e = by.get(src) || by.set(src, { k: src, need: new Set(), title: title || it.title, ad: it.ad, after: null }).get(src); e.need.add(t); if (after) e.after = after; };
  for (const it of items) { const ps = it.parts.filter(p => p.src); for (const p of it.askLast ? ps.slice(-it.askLast) : ps) add(p.src, p.sk, it, null, p.t); if (it.next?.src && it.next.pk) add(it.next.src, it.next.pk, it, it.next.after, it.next.t); }
  return [...by.values()]; }
let asking = null;
async function ask(items, now = false) { const pw = C?.pass?.(); if (!pw || asking) return; const A = asked(), t = Date.now();
  const list = needs(items).map(e => ({ ...e, need: [...e.need].filter(n => now || !(t - (A[`${e.k}|${n}`] || 0) < AGAIN)) })).filter(e => e.need.length);
  if (!list.length) return;
  // كل ما في الرف (لا أوله وحده)، والخادم يقبل أربعين في الطلب: دفعات متتالية
  const one = part => fetch('/api/recap-ask', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: pw, portal: C.portal, ask: part.map(e => ({ k: e.k, need: e.need, ...(e.after?.length ? { after: e.after } : {}), ...(e.ad ? { ad: 1 } : { title: e.title }) })) }) })
    .then(r => { if (!r.ok) return false; for (const e of part) for (const n of e.need) A[`${e.k}|${n}`] = t; try { localStorage.setItem(ASKED, JSON.stringify(A)); } catch {} return true; });
  asking = (async () => { for (let i = 0; i < list.length; i += 40) if (!(await one(list.slice(i, i + 40)))) break; })().catch(() => {}).finally(() => { asking = null; }); await asking; }

// ---------- الترتيب: ما وصل جزؤه الذي ينتظرك حديثاً أولاً، ثم الأقرب مشاهدةً
const sorted = l => l.map((it, i) => ({ it, i })).sort((a, b) => (b.it.fresh ? 1 : 0) - (a.it.fresh ? 1 : 0) || (a.it.idle ?? 1e9) - (b.it.idle ?? 1e9) || a.i - b.i).map(x => x.it);
let ITEMS = [];
const items = () => (ITEMS = sorted(C?.items?.() || []));
const find = key => ITEMS.find(x => x.key === key) || (C?.items?.() || []).find(x => x.key === key) || C?.item?.(key) || null;
const forms = () => (typeof C?.noun === 'function' ? C.noun() : C?.noun) || ['عمل واحد', 'عملان', 'أعمال', 'عملاً'];

// ---------- الرف
const IC = { x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>', back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.3v11.4l9.2-5.7z" fill="currentColor" stroke="none"/></svg>', down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 9.5l5.5 5.5 5.5-5.5"/></svg>',
  flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4.5M6 5h11l-2.5 4L17 13H6"/></svg>' };
const holes = it => { const n = it.parts.length, of = Math.min(12, n + (it.next ? 1 : 0)); let h = ''; for (let i = 0; i < of; i++) h += `<i${i < n ? (it.parts[i].part ? ' class="half"' : ' class="on"') : ''}></i>`; return `<span class="rc-holes" aria-hidden="true">${h}</span>`; };
function cardHTML(it, i) { const s = C.skin;
  const art = it.img ? `<img alt="" loading="lazy" decoding="async" src="${esc(it.img)}">` : `<span class="rc-ph">${esc((it.title || '?').replace(/^(the|an?)\s+/i, '')[0] || '?')}</span>`;
  const deco = s === 'drama' ? '<span class="rc-seal" aria-hidden="true">لم تكتمل</span>' : s === 'anime' ? '<span class="rc-ribbon" aria-hidden="true">يُتبع</span>' : s === 'games' ? `<span class="rc-slot" aria-hidden="true">ملف ${i + 1}</span>` : s === 'dc' || s === 'marvel' ? '<span class="rc-cap" aria-hidden="true">يُتبع…</span>' : '';
  return `<button type="button" class="rc-c" data-rc-open="${esc(it.key)}"${it.attrs || ''} style="--p:${(it.prog || 0).toFixed(3)}${it.vars ? ';' + esc(it.vars) : ''}" aria-label="ما فات من ${esc(it.title)}: ${esc(it.where || '')}">
<span class="rc-ci">${art}${deco}</span><span class="rc-cb"><b dir="auto">${esc(it.title)}</b><small>${ar(it.where || '')}</small>${it.next ? `<span class="rc-cn">${it.fresh ? '<em>جديد</em>' : ''}${ar(it.next.n)} ينتظرك</span>` : ''}
${holes(it)}<span class="rc-cw">${esc(it.idle != null ? 'آخر مشاهدة ' + ago(it.idle) : '')}</span></span><span class="rc-cg">ما فات</span></button>`; }
// يرسم الرف في host (يُخفى إن لم يكن شيء). title وsub من البوابة إن شاءت
export function drawShelf(host) { if (!host || !C) return; style(); const l = items();
  if (!l.length) { host.hidden = true; host.innerHTML = ''; return; }
  host.hidden = false; host.classList.add('rcap', 'rc-shelf'); host.dataset.skin = C.skin;
  const n = count(l.length, forms());
  host.innerHTML = `<header class="rc-sh"><h2>لم تكتمل</h2><p>${n} توقفت في منتصفها، وملخص ما فات ينتظرك قبل أن تكمل</p>${l.length > 3 ? `<button type="button" class="rc-all" data-rc-all>الكل <b>${l.length}</b></button>` : ''}</header>
<div class="rc-rail rail" data-drag>${l.slice(0, 24).map(cardHTML).join('')}</div>`;
  ready().then(() => ask(l)); }
// زر «ما فات» في بطاقة عمل (إن كان في الرف أو تعرفه البوابة)
export const recapBtn = (key, label = 'ذكّرني بما فات', at = '') => `<button type="button" class="btn sec rc-open" data-rc-open="${esc(key)}"${at ? ` data-rc-at="${esc(at)}"` : ''}>${label}</button>`;
// أين ملخص عمل في «ما فات»: أول عمل لم يكتمل فيه جزء منه (src: mرقم الفيلم أو tرقم المسلسل في TMDB، وsk موسمه إن شئت) → { key, at } أو null.
// «اقرأ ملخصه» في بطاقة العمل نفسه، فلا يُبحث عن ملخصه في الرف (صاحب الموقع: «هذا الفلم انا شفته … وين الملخص؟»)
export function recapOf(src, sk = '') { if (!C) return null; for (const it of C.items?.() || []) if (it.parts.some(p => p.src === src && (!sk || p.sk === sk))) return { key: it.key, at: sk ? `${src}#${sk}` : src };
  return null; }
export function recapCtx(cfg) { C = { kicker: SKIN[cfg.skin]?.k, ...cfg }; }
export function recapRefresh() { if (D?.open && mode?.startsWith('r:')) { const it = find(mode.slice(2)); if (it) fill(it); else shut(); } else if (D?.open && mode === 'l') fillList(); }

// ---------- القارئ والقائمة: نافذة واحدة بخطوة في سجل المتصفح
let D = null, mode = '', from = null, skip = false, then = null;
function dlg() { style(); D = document.createElement('dialog'); D.className = 'rcap rc-d'; D.setAttribute('aria-labelledby', 'rc-t'); document.body.append(D);
  D.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  D.addEventListener('click', e => { if (e.target === D) return shut(); const t = e.target;
    if (t.closest('[data-rc-x]')) return shut();
    if (t.closest('[data-rc-back]')) return history.back();
    const o = t.closest('[data-rc-open]'); if (o) return openRecap(o.dataset.rcOpen, true, o.dataset.rcAt);
    const h = t.closest('.rc-ph2'); if (h) { const li = h.closest('.rc-p'), on = h.getAttribute('aria-expanded') !== 'true'; h.setAttribute('aria-expanded', String(on)); li.classList.toggle('open', on); return; }
    if (t.closest('[data-rc-every]')) { const on = !D.querySelector('.rc-p:not(.open)') ? false : true; for (const li of D.querySelectorAll('.rc-p')) { li.classList.toggle('open', on); li.querySelector('.rc-ph2')?.setAttribute('aria-expanded', String(on)); } t.closest('[data-rc-every]').textContent = on ? 'اطوِ الأجزاء' : 'افتح الأجزاء كلها'; return; }
    const to = t.closest('[data-rc-to]'); if (to) { const v = to.dataset.rcTo, el = D.querySelector(v === 'pre' ? '#rc-pre' : `#rc-p${v}`); if (el) { if (v !== 'pre' && !el.classList.contains('open')) el.querySelector('.rc-ph2')?.click(); el.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); } return; }
    const yt = t.closest('[data-rc-yt]'); if (yt) { const k = yt.dataset.rcYt; yt.outerHTML = `<div class="rc-vid on"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(k)}?autoplay=1&rel=0&playsinline=1" title="${esc(yt.getAttribute('aria-label') || '')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>`; return; }
    if (t.closest('[data-rc-go]')) { const it = find(mode.slice(2)); shut(() => it && C.cont?.(it)); return; }
    if (t.closest('[data-rc-drop]')) { const it = find(mode.slice(2)); shut(() => { if (it) C.drop?.(it); }); return; } });
  D.addEventListener('scroll', () => { if (!rafS) rafS = requestAnimationFrame(readBar); }, { passive: true, capture: true }); }
let rafS = 0;
function readBar() { rafS = 0; const sc = D?.querySelector('.rc-in'), b = D?.querySelector('.rc-read i'); if (!sc || !b) return; const max = sc.scrollHeight - sc.clientHeight; b.style.transform = `scaleX(${max > 0 ? Math.min(1, sc.scrollTop / max) : 1})`; }
function step(m, push) { const st = { ...(history.state || {}), rc: m }; if (push) history.pushState(st, ''); else history.replaceState(st, ''); }
// at: جزء يُفتح ويُنزل إليه حين يُرسم (src، أو src#sk لموسم بعينه؛ وآخر ما يطابقه إن تعدد: أحدث موسم شاهده)
export function openRecap(key, inside = false, at = '') { if (!C) return; const it = find(key); if (!it) return;
  if (!D) dlg(); const was = D.open; if (!was) from = document.activeElement;
  D.dataset.skin = C.skin; mode = 'r:' + key; step(mode, !was || inside); const done = Promise.resolve(fill(it));
  if (!was) { D.showModal(); enter(); }
  if (at) { const [src, sk] = String(at).split('#'), i = it.parts.map((p, j) => p.src === src && (!sk || p.sk === sk) ? j : -1).filter(j => j >= 0).pop();
    if (i != null) done.then(() => { const el = D.querySelector(`#rc-p${i}`); if (!el || mode !== 'r:' + key) return; if (!el.classList.contains('open')) el.querySelector('.rc-ph2')?.click(); setTimeout(() => el.scrollIntoView({ block: 'start', behavior: 'auto' }), 60); }); } }
function openList(btn) { if (!C) return; if (!D) dlg(); from = btn || document.activeElement; D.dataset.skin = C.skin; mode = 'l'; step('l', true); fillList(); D.showModal(); enter(); }
function shut(after) { if (!D?.open) { after?.(); return; } if (history.state?.rc) { then = after || null; skip = 'close'; history.go(-depth()); return; } close(); after?.(); }
// عدد خطوات القارئ فوق الصفحة: القائمة ثم عمل منها خطوتان
let stack = [];
const depth = () => Math.max(1, stack.length);
function close() { mode = ''; stack = []; if (D?.open) D.close(); from?.focus?.({ preventScroll: true }); from = null; }
// يُسجَّل قبل مستمعي البوابة (تستورده أولاً)، فالرجوع يغلق القارئ وحده ولا يصل إلى بطاقاتها
addEventListener('popstate', e => {
  if (skip === 'close') { if (history.state?.rc) return e.stopImmediatePropagation(); skip = false; e.stopImmediatePropagation(); close(); const a = then; then = null; a?.(); return; }
  if (!D?.open) { if (history.state?.rc) { e.stopImmediatePropagation(); history.replaceState({ ...history.state, rc: undefined }, ''); } return; }
  e.stopImmediatePropagation(); const m = history.state?.rc;
  if (!m) return close();
  mode = m; stack = stack.slice(0, -1); if (m === 'l') fillList(); else { const it = find(m.slice(2)); if (it) fill(it); else close(); } });
const _push = history.pushState.bind(history);
// كل خطوة يضيفها القارئ تُحسب، فالإغلاق يرجع بعددها مرة واحدة
history.pushState = function (st, ...rest) { if (st?.rc) stack.push(st.rc); return _push(st, ...rest); };
if (history.state?.rc) history.replaceState({ ...history.state, rc: undefined }, '');   // إعادة تحميل والقارئ مفتوح: لا خطوة تعيده
document.addEventListener('click', e => { const o = e.target.closest?.('[data-rc-open]'); if (o && !D?.contains(o)) { e.preventDefault(); openRecap(o.dataset.rcOpen, false, o.dataset.rcAt); return; }
  const a = e.target.closest?.('[data-rc-all]'); if (a) openList(a); });

function enter() { if (calm.matches) return; const s = C.skin, el = D.querySelector('.rc-in');
  const K = { games: [{ transform: 'scaleY(.012)', opacity: .4 }, { transform: 'scaleY(1)', opacity: 1 }], anime: [{ transform: 'translateX(-7%) skewX(5deg)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    films: [{ transform: 'scale(1.035)', opacity: 0 }, { transform: 'none', opacity: 1 }], drama: [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    fate: [{ transform: 'scale(.965)', opacity: 0 }, { transform: 'none', opacity: 1 }] }[s] || [{ transform: 'translateX(-5%) rotate(-.6deg)', opacity: 0 }, { transform: 'none', opacity: 1 }];
  el.animate(K, { duration: s === 'games' ? 340 : 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  const w = D.querySelector('.rc-wipe'); if (w) w.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-105%)' }], { duration: 560, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }); }

const paras = t => String(t || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => `<p>${ar(p)}</p>`).join('');
const words = t => String(t || '').split(/\s+/).filter(Boolean).length;
// اسم المصدر: صفحة ويكيبيديا باسمها، وغيرها باسم موقعه (وصفحته إن كان موسوعة معجبين)
const host = u => { try { const x = new URL(u), h = x.hostname.replace(/^www\./, ''), last = decodeURIComponent(x.pathname.split('/').filter(Boolean).pop() || '').replace(/_/g, ' ');
  return /wikipedia\.org$/.test(h) && last ? last : /fandom\.com$/.test(h) && last ? `${h.split('.')[0]}: ${last}` : h; } catch { return u; } };
async function fill(it) { const sk = SKIN[C.skin] || SKIN.films, kicker = it.kicker || C.kicker || sk.k, key = it.key;
  const head = `<div class="rc-read"><i aria-hidden="true"></i><button type="button" class="rc-x" data-rc-x aria-label="إغلاق">${IC.x}</button>${stack.length > 1 ? `<button type="button" class="rc-x rc-bk" data-rc-back aria-label="رجوع إلى «لم تكتمل»">${IC.back}</button>` : ''}</div>`;
  const hd = `<header class="rc-hd">${it.bd || it.img ? `<span class="rc-bd"><img alt="" decoding="async" src="${esc(it.bd || it.img)}"></span>` : ''}<span class="rc-wipe" aria-hidden="true"></span>
<p class="rc-k">${esc(kicker)}</p><h2 id="rc-t"><bdi dir="auto">${esc(it.title)}</bdi></h2><p class="rc-m">${[it.where, it.idle != null ? 'آخر مشاهدة ' + ago(it.idle) : ''].filter(Boolean).map(ar).join(' · ')}</p>
<p class="rc-safe">كل ما شاهدته بلا تحفظ، ولا شيء مما بعده<span class="rc-rt"></span></p><div class="rc-bar" style="--p:${(it.prog || 0).toFixed(3)}"><i></i></div></header>`;
  const box = D.querySelector('.rc-in') || Object.assign(document.createElement('div'), { className: 'rc-in' }); if (!box.parentNode) D.append(box);
  if (it.vars) box.setAttribute('style', it.vars); else box.removeAttribute('style');
  box.toggleAttribute('data-ad', /data-ad\b/.test(it.attrs || '')); box.toggleAttribute('data-r18-bare', /data-r18-bare/.test(it.attrs || ''));
  const nav = it.parts.length > 1 ? `<nav class="rc-nav rail" aria-label="الأجزاء" data-drag>${it.parts.map((p, i) => `<button type="button" data-rc-to="${i}">${ar(p.short || p.n)}</button>`).join('')}${it.next ? `<button type="button" data-rc-to="pre" class="rc-nx">${ar(it.next.short || it.next.n)}</button>` : ''}</nav>` : '';
  const skel = it.parts.map((p, i) => `<li class="rc-p${i === it.parts.length - 1 || it.parts.length < 3 ? ' open' : ''}" data-i="${i}" id="rc-p${i}"><button type="button" class="rc-ph2" aria-expanded="${i === it.parts.length - 1 || it.parts.length < 3}"><span class="rc-po" aria-hidden="true"></span><span class="rc-pt"><span class="rc-pn">${ar(p.n)}</span><span class="rc-pm">${ar(p.meta || '')}</span></span>${IC.down}</button><div class="rc-pb"><p class="rc-wait">يُحمَّل…</p></div></li>`).join('');
  box.innerHTML = head + hd + nav + `<ol class="rc-tl">${skel}<li class="rc-cut"><span>${C.skin === 'games' ? IC.flag : ''}${esc(it.next?.cut || sk.cut)}</span></li></ol><section class="rc-pre" id="rc-pre" aria-labelledby="rc-pre-h"></section>
<div class="rc-acts">${it.next ? `<button type="button" class="rc-go" data-rc-go>${IC.play}<span>${ar(it.next.cta || 'أكمل: ' + it.next.n)}</span></button>` : ''}${C.drop ? '<button type="button" class="rc-drop" data-rc-drop>لن أكمله</button>' : ''}</div><footer class="rc-src"></footer>`;
  box.scrollTop = 0; readBar();
  await ready(); if (mode !== 'r:' + key) return;
  const docs = new Map(await Promise.all([...new Set([...it.parts.map(p => p.src), it.next?.src].filter(Boolean))].map(async s => [s, await doc(s)]))); if (mode !== 'r:' + key) return;
  const want = [...it.parts.map(p => [p.src, p.sk]), ...(it.next?.src && it.next.pk ? [[it.next.src, it.next.pk]] : [])].filter(([s]) => s);
  const lack = [...new Set(want.filter(([s, t]) => !bit(docs.get(s), s, t) && !docs.get(s)?.anth).map(([s]) => s))];
  if (lack.length) { await Promise.all(lack.map(async s => { const r = await rawDoc(s); if (r) { const m2 = merge(docs.get(s), r); docs.set(s, m2); DOC.set(s, Promise.resolve(m2)); } })); if (mode !== 'r:' + key) return; }
  const anth = it.parts.some(p => p.src && docs.get(p.src)?.anth); let total = 0, missing = 0; const sources = new Set(), chars = new Map(), X = { seen: new Set(), names: new Map(), chars };
  const preRem = !!(it.next?.pk && !anth && !it.next.mid && bit(docs.get(it.next.src), it.next.src, it.next.pk)?.rem?.length);
  for (const [i, p] of it.parts.entries()) { const li = box.querySelector(`.rc-p[data-i="${i}"]`), pb = li?.querySelector('.rc-pb'); if (!pb) continue; const d = docs.get(p.src); let m = media(d, p.src, p.sk);
    for (const [n, u] of Object.entries(m.ch || {})) chars.set(nkey(n), u);
    if (m.po) li.querySelector('.rc-po').innerHTML = `<img alt="" loading="lazy" decoding="async" src="${esc(pic(p.src, m.po, 'w154'))}">`;
    if (anth) { pb.innerHTML = i === it.parts.length - 1 ? '<p class="rc-note">حلقاته مستقلة، كل حلقة قصة قائمة بذاتها: أكمل من حيث شئت ولن يفوتك شيء.</p>' : ''; if (!pb.innerHTML) li.remove(); continue; }
    // الجزء الذي توقفت في منتصفه: مشاهد ملخصه التي حلقاتها كلها مما شاهدته وحدها (ولا مقطع له: إعلان الموسم يكشف ما بعد)، وما بعد آخرها حتى حيث توقفت حلقاتٍ
    const t0 = bit(d, p.src, p.sk), t = p.part ? cut(t0, p.part) : t0;
    if (t && !m.st && C.eps && p.src[0] !== 'm' && p.src[0] !== 'g') { const list = await C.eps(it, { ...p, part: null }).catch(() => []); if (mode !== 'r:' + key) return;
      const st = {}; for (const e of list || []) if (e.still) st[e.n] = [e.still, e.t || '']; if (Object.keys(st).length) m = { ...m, st }; }
    if (t) { for (const u of srcs(d, p.src, p.sk)) sources.add(u); const r = beats(t, p, m, it, X), rem = p.part || (preRem && i === it.parts.length - 1) ? null : remOf(d, p.src, p.sk); total += r.words + remWords(rem);   // جزء توقفت في منتصفه: لا «تذكّر» له (يكشف بقيته)، وآخر جزء تجمعه «قبل أن تكمل»
      pb.innerHTML = r.html + (p.part ? '' : vids(m.v, p, t)) + (rem ? `<section class="rc-remb"><h4 class="rc-remt">تذكّر</h4>${remHTML(rem, chars, e => m.st?.[e]?.[0] ? pic(p.src, m.st[e][0]) : '')}</section>` : '');
      const got = p.part ? Math.max(0, ...t.flatMap(b => b.e || [])) : 0;
      if (p.part && got < p.part.upto && C.eps) C.eps(it, p).then(list => { const rest = (list || []).filter(e => e.n > got && e.n <= p.part.upto); if (mode !== 'r:' + key || !rest.length) return;
        pb.insertAdjacentHTML('beforeend', `<p class="rc-note sm">وما بعدها حتى حيث توقفت:</p>${epsList(rest)}`); }).catch(() => {});
      continue; }
    if (!t0) missing++;
    pb.innerHTML = p.part ? '<p class="rc-note">شاهدت جزءاً منه، وهذه حلقاته حتى حيث توقفت:</p>' : `<p class="rc-note">${C.pass?.() ? 'ملخص هذا الجزء يُكتب الآن، ويظهر هنا خلال ساعات.' : 'لم يُكتب ملخص هذا الجزء بعد.'}</p>`;
    if (C.eps) C.eps(it, p).then(list => { if (mode !== 'r:' + key || !list?.length) return;
      pb.insertAdjacentHTML('beforeend', `${p.part ? '' : '<p class="rc-note sm">وإلى أن يجهز، هذه حلقاته كما شاهدتها:</p>'}${epsList(list.slice(-60))}`); }).catch(() => {}); }
  const nd = it.next ? docs.get(it.next.src) : null, pre = it.next?.pk && !anth ? bit(nd, it.next.src, it.next.pk) : null, ps = box.querySelector('.rc-pre');
  for (const [n, u] of Object.entries(media(nd, it.next?.src || 't', it.next?.pk || 'p0').ch || {})) chars.set(nkey(n), u);
  const preBody = (h) => `<h3 id="rc-pre-h">${h}</h3><h4>أين توقفت القصة</h4>${paras(pre.at)}
${pre.rem?.length ? `<section class="rc-remb"><h4 class="rc-remt">تذكّر</h4>${remHTML(pre.rem, chars, e => { const [k, n] = [].concat(e), src = typeof k === 'string' ? k : it.next.src, st = (typeof k === 'string' ? docs.get(k) : nd?.s?.[k])?.st?.[n]?.[0]; return st ? pic(src, st) : ''; })}</section>` : ''}
${pre.who?.length ? `<h4>${pre.rem?.length ? 'وأين صار كل واحد' : 'تذكّر'}</h4><ul class="rc-who">${pre.who.map(([n, d]) => { const u = chars.get(nkey(n)); return `<li><span class="rc-av"${u ? '' : ` data-l="${esc((n.match(/\p{L}/u) || ['؟'])[0].toUpperCase())}"`} aria-hidden="true">${u ? `<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(u)}">` : ''}</span><span><b><bdi dir="ltr">${esc(n)}</bdi></b><span>${ar(d)}</span></span></li>`; }).join('')}</ul>` : ''}
${pre.open?.length ? `<h4>ما زال معلّقاً</h4><ul class="rc-open">${pre.open.map(x => `<li>${ar(x)}</li>`).join('')}</ul>` : ''}`;
  // موضعك في منتصف جزء: ما قبل الجزء أول ذلك الجزء (حيث بدأ)، ثم حلقاته كما شاهدتها، فلا يأتي «قبله» بعد ما شاهدته منه
  const midPart = it.next?.mid ? box.querySelector(`.rc-p[data-i="${it.parts.length - 1}"] .rc-pb`) : null;
  if (pre) { total += words(pre.at) + remWords(pre.rem) + words((pre.who || []).flat().join(' ')) + words((pre.open || []).join(' ')); for (const u of srcs(nd, it.next.src, it.next.pk)) sources.add(u);
    if (midPart) { midPart.insertAdjacentHTML('afterbegin', `<div class="rc-pre rc-pre-in">${preBody(`حيث بدأ <span>${ar(it.parts[it.parts.length - 1].short || '')}</span>`)}</div>`); ps.remove(); }
    else ps.innerHTML = preBody(`قبل أن تكمل <span>${ar(it.next.n)}</span>`); }
  else if (it.next?.pk && !anth && !midPart) { missing++; ps.innerHTML = `<h3 id="rc-pre-h">قبل أن تكمل <span>${ar(it.next.n)}</span></h3><p class="rc-note">${C.pass?.() ? 'ما تحتاج أن تتذكره قبله يُكتب الآن، ويظهر هنا خلال ساعات.' : 'لم يُكتب بعد ما تحتاج أن تتذكره قبله.'}</p>`; }
  else { if (midPart && it.next.pk) missing++; ps.remove(); }
  const rt = box.querySelector('.rc-rt'); if (total > 60) rt.textContent = ` · يُقرأ في ${count(Math.max(1, Math.round(total / 170)), ['دقيقة', 'دقيقتين', 'دقائق', 'دقيقة'])}`;
  if (it.parts.length > 2) box.querySelector('.rc-tl').insertAdjacentHTML('beforebegin', '<button type="button" class="rc-every" data-rc-every>افتح الأجزاء كلها</button>');
  box.querySelector('.rc-src').innerHTML = sources.size ? `<b>المصادر</b> ${[...sources].map(u => `<a href="${esc(u)}" target="_blank" rel="noopener"><bdi dir="ltr">${esc(host(u))}</bdi></a>`).join('')}` : '';
  if (missing) ask([it]); }   // ما لم يُطلب بعد (عمل خارج أول الرف مثلاً)، ولا يُعاد ما طُلب قريباً
// ما شاهدته من جزء توقفت في منتصفه: المشاهد التي حلقاتها كلها حتى آخر ما شاهدته (ومشهد بلا أرقام حلقات لا يُعرف موضعه فلا يُعرض)، أو لا شيء
const cut = (t, part) => { const l = Array.isArray(t) ? t.filter(b => b.e?.length && b.e.every(e => e <= part.upto)) : []; return l.length ? l : null; };
const epsList = list => `<ol class="rc-eps">${list.map(e => `<li>${e.still ? `<button type="button" class="rc-es" data-zoom data-zoom-title="${esc(e.t || 'الحلقة ' + e.n)}"><img alt="" loading="lazy" decoding="async" src="${esc(TM + 'w300' + e.still)}"></button>` : ''}<b>${esc(e.n)}</b><span><em dir="auto">${esc(e.t || '')}</em>${e.ov ? ar(e.ov) : '<i>بلا ملخص</i>'}</span></li>`).join('')}</ol>`;
// ---------- في المشهد نفسه (E121، «تعطي صورة للشخصية هذه وانت قاعد تتكلم عنها، ونفس الشيء بالنسبة للمقاطع بما يناسب الحدث»):
// رسم كل شخصية عند أول ذكر لها في القارئ بالصيغة «الاسم العربي» (Latin Name)، ومعه من سمّاهم المشهد في c للحظاتهم المهمة (خطف، موت، عودة)،
// كلٌّ باسمه العربي، ومجموعتها في المكبّر وحدها. وصور موسوعات Fandom تُطلب بلا Referer (معه تعيد صورة بديلة 300×171 بدل الصورة)
const NAMES = /«([^«»]{1,40})»\s*\(([^()]{2,60})\)/g;
// والرسم الواحد مرة: اسم آخر لشخصية ظهرت («Quagmire» لرودِيوس) لا يكرر رسمها، ونسخ شخصية واحدة في مشهد (نسخ Hantengu) رسم واحد
function faces(b, m, X) { const ch = m.ch || {}, out = [];
  const add = (la, an, force) => { const k = nkey(la), u = ch[la] || X.chars.get(k); if (!u || out.some(f => f.k === k || f.u === u) || (!force && (X.seen.has(k) || X.seen.has(u)))) return; X.seen.add(k); X.seen.add(u); out.push({ k, la, an: an || X.names.get(k) || '', u }); };
  for (const [, an, la] of String(b.p || '').matchAll(NAMES)) { X.names.set(nkey(la), an.trim()); add(la.trim(), an.trim(), false); }
  for (const la of b.c || []) add(la, '', true);
  return out.length ? `<ul class="rc-faces" data-zoom-set aria-label="في هذا المشهد">${out.slice(0, 6).map(f => `<li><button type="button" class="rc-face" data-zoom data-zoom-title="${esc(f.an ? `${f.an} (${f.la})` : f.la)}"><img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(f.u)}"></button><b>${f.an ? ar(f.an) : `<bdi dir="ltr">${esc(f.la)}</bdi>`}</b></li>`).join('')}</ul>` : ''; }
// مقطع حدث المشهد بعد نصه: ما اختاره الملخص، أو ما سمّى حلقته (a). وفي الجزء الذي توقفت في منتصفه لا إعلان على آخر حلقة شاهدتها (قد يلمّح بما بعدها)
const vlab = (y, ep, end) => y === 'Recap' ? 'ملخص رسمي' : y === 'PV' ? 'إعلان ترويجي' : /Featurette|Behind/.test(y || '') ? 'من الكواليس' : y === 'Opening Credits' ? 'الشارة'
  : end ? (y === 'Teaser' ? 'إعلان تشويقي' : y === 'Clip' ? 'مقطع' : 'الإعلان الرسمي') : y === 'Clip' || !y ? (ep ? 'مقطع من الحلقة' : 'مقطع من المشهد') : ep ? 'إعلان الحلقة' : 'من الإعلان الرسمي';
const vidBtn = (x, lab) => `<button type="button" class="rc-vid" data-rc-yt="${esc(x.k)}" aria-label="شغّل: ${esc(x.n || lab)}"><img alt="" loading="lazy" decoding="async" src="https://i.ytimg.com/vi/${esc(x.k)}/hqdefault.jpg"><span class="rc-vp" aria-hidden="true">${IC.play}</span><span class="rc-vn"><small>${lab}</small>${x.n ? `<bdi dir="ltr">${esc(x.n)}</bdi>` : ''}</span></button>`;
function beatVids(b, p) { const last = p.part && (b.e || []).includes(p.part.upto);
  const v = [].concat(b.v || []).map(x => typeof x === 'string' ? { k: x } : x).filter(x => x?.k && !(last && x.a && x.y !== 'Clip'));
  return v.length ? `<div class="rc-vids rc-bv">${v.map(x => vidBtn(x, vlab(x.y, !!b.e?.length))).join('')}</div>` : ''; }
// مشاهد جزء: كل مشهد بعنوانه وحلقاته ولقطتها (ولقطات حلقاته الأخرى صغيرة تحتها)، وللأفلام (وأفلام الأنمي) والألعاب صور العمل بترتيبها
// «تذكّر» (E130، «يشكل ابداعي وابتكاري وجميل للعين»): ما يثبت في الذاكرة من الجزء (بعد مشاهده)، أو من كل ما سبق («قبل أن تكمل»). كل معلومة لوحة:
// لقطتها ممتدة تحت عنوانها وذائبة فيه، ونوعها بعلامته، والخيط الآتي من عمل سابق معقود باسمه. وتتناوب اللوحات العريضة والجانبية (أول كل ثلاث عريضة، ولا تبقى جانبية وحدها)
const RK = { power: ['قدرة', '<path d="M13 2 4 14h6l-1 8 9-12h-6z"/>'], weak: ['نقطة ضعف', '<path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6zM13 6l-3 6h4l-3 6"/>'], secret: ['سر', '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4 20 20 4"/>'],
  why: ['لماذا؟', '<path d="M9 9a3 3 0 1 1 4.6 2.5c-1 .7-1.6 1.3-1.6 2.5M12 17.5v.5M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z"/>'], vow: ['عهد', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>'], item: ['في يد من؟', '<path d="m12 2 8 5v10l-8 5-8-5V7zM4 7l8 5 8-5M12 12v10"/>'],
  bond: ['ما بينهما', '<path d="M8 4a5 5 0 1 0 0 10A5 5 0 0 0 8 4zM16 10a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>'], link: ['خيط من', '<path d="M4 6a2 2 0 1 0 0 .1M20 18a2 2 0 1 0 0 .1M6 6c8 0 2 12 12 12"/>'] };
const smart = (u, w, h) => String(u).replace(/\/revision\/latest(?:\/scale-to-width-down\/\d+)?(?=\?|$)/, `/revision/latest/smart/width/${w}/height/${h}`);
function remHTML(l, chars, still) { const n = l.length;
  return `<p class="rc-remn">${count(n, ['شيء واحد يبقى معك', 'شيئان يبقيان معك', 'أشياء تبقى معك', 'شيئاً يبقى معك'])}</p><ul class="rc-rem" data-zoom-set>${l.map((x, i) => { const wide = i % 3 === 0 || (i === n - 1 && i % 3 === 1), wk = /^https:\/\/static\.wikia\.nocookie\.net\//.test(x.u || '') ? x.u : '', st = !wk && x.e != null ? still(x.e) : '', face = !wk && !st && x.c ? chars.get(nkey(x.c)) : '', u = wk ? smart(wk, wide ? 760 : 460, wide ? 400 : 560) : st || face, [lab, ic] = RK[x.k] || RK.secret;
    return `<li class="rc-mem${wide ? ' w' : ''}${u ? '' : ' nu'}${face ? ' fc' : ''}" data-k="${esc(x.k || '')}">${u ? `<button type="button" class="rc-mi" data-zoom${wk ? `="${esc(wk)}"` : ''} data-zoom-title="${esc(x.h)}"><img alt="" loading="lazy" decoding="async"${st ? '' : ' referrerpolicy="no-referrer"'} src="${esc(u)}"></button>` : `<span class="rc-mi" aria-hidden="true"><svg viewBox="0 0 24 24">${ic}</svg></span>`}
<div class="rc-mt"><span class="rc-mk"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>${lab}${x.k === 'link' && x.f ? ` <bdi dir="ltr">${esc(x.f)}</bdi>` : ''}</span><h5>${ar(x.h)}</h5><p>${ar(x.p)}</p>${x.f && x.k !== 'link' ? `<span class="rc-mf">من <bdi dir="ltr">${esc(x.f)}</bdi></span>` : ''}</div></li>`; }).join('')}</ul>`; }
const remWords = l => words((l || []).map(x => x.h + ' ' + x.p).join(' '));
function beats(t, p, m, it, X = { seen: new Set(), names: new Map(), chars: new Map() }) { const list = typeof t === 'string' ? [{ p: t }] : t, st = m.st || {}, img = m.img || []; let w = 0, k = 0, html = '';
  const ep = e => p.src[0] === 't' ? `الحلقة ${e}` : `الحلقة ${e}`;
  for (const [i, b] of list.entries()) { w += words(b.p) + words(b.h);
    const own = [].concat(b.i || []).filter(u => /^https:\/\/static\.wikia\.nocookie\.net\//.test(u));   // لقطات الحدث نفسه (E129)، من موسوعة الفيلم
    const es = (b.e || []).filter(e => st[e]?.[0]), main = own.length ? null : es[0] != null ? st[es[0]] : !b.e && img.length && (p.src[0] === 'm' || p.src[0] === 'g' || p.src[0] === 'a') ? [img[k++ % img.length], ''] : null;
    const cap = es.length ? es.map(e => `${ep(e)}${st[e][1] ? ': ' + st[e][1] : ''}`)[0] : '';
    const range = b.e?.length ? (b.e.length === 1 ? ep(b.e[0]) : `الحلقات ${Math.min(...b.e)}–${Math.max(...b.e)}`) : '';
    const shot = main ? `<figure class="rc-fig"><button type="button" class="rc-shot" data-zoom data-zoom-title="${esc(cap || it.title)}"><img alt="" loading="lazy" decoding="async" src="${esc(pic(p.src, main[0]))}"></button>${es.length > 1 ? `<span class="rc-thumbs">${es.slice(1, 4).map(e => `<button type="button" class="rc-th" data-zoom data-zoom-title="${esc(ep(e) + (st[e][1] ? ': ' + st[e][1] : ''))}"><img alt="" loading="lazy" decoding="async" src="${esc(pic(p.src, st[e][0], 'w300'))}"></button>`).join('')}</span>` : ''}${cap ? `<figcaption dir="auto">${ar(cap)}</figcaption>` : ''}</figure>` : '';
    const evt = own.length ? `<figure class="rc-fig rc-evt"><button type="button" class="rc-shot" data-zoom data-zoom-title="${esc(b.h || it.title)}"><img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(own[0])}"></button>${own.length > 1 ? `<span class="rc-thumbs">${own.slice(1, 3).map(u => `<button type="button" class="rc-th" data-zoom data-zoom-title="${esc(b.h || it.title)}"><img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(u)}"></button>`).join('')}</span>` : ''}</figure>` : '';
    html += `<article class="rc-beat${main || evt ? '' : ' np'}">${b.h || range ? `<h4>${b.h ? `<span>${ar(b.h)}</span>` : ''}${range ? `<small>${esc(range)}</small>` : ''}</h4>` : ''}${evt || shot}${faces(b, m, X)}${paras(b.p)}${beatVids(b, p)}</article>`; }
  return { html: `<div class="rc-beats" data-zoom-set>${html}</div>`, words: w }; }
// مقاطع رسمية للجزء الذي شاهدته: صورته وزر تشغيل، والمشغّل لا يُحمَّل إلا حين تضغط. وما التحق بمشهد لا يتكرر هنا
function vids(v, p, t) { const used = new Set((Array.isArray(t) ? t : []).flatMap(b => [].concat(b.v || []).map(x => typeof x === 'string' ? x : x?.k))), l = (v || []).filter(x => !used.has(x.k)); if (!l.length) return '';
  return `<div class="rc-vids">${l.map(x => vidBtn(x, vlab(x.y, false, true))).join('')}</div>`; }
function fillList() { const l = items(), n = count(l.length, forms());
  const box = D.querySelector('.rc-in') || Object.assign(document.createElement('div'), { className: 'rc-in' }); if (!box.parentNode) D.append(box); box.removeAttribute('style');
  box.innerHTML = `<div class="rc-read"><i aria-hidden="true"></i><button type="button" class="rc-x" data-rc-x aria-label="إغلاق">${IC.x}</button></div>
<header class="rc-hd rc-lh"><p class="rc-k">${esc(C.kicker || '')}</p><h2 id="rc-t">لم تكتمل</h2><p class="rc-m">${n} توقفت في منتصفها. اختر عملاً تقرأ ما فاتك منه قبل أن تكمله.</p></header>
<div class="rc-grid">${l.map(cardHTML).join('')}</div>`; box.scrollTop = 0; readBar(); }

// ---------- الشكل
function style() { if (styled) return; styled = true; document.head.insertAdjacentHTML('beforeend', `<style id="rc-css">${CSS}</style>`); }
const CSS = `
.rcap{--rc-a:var(--acc,var(--rose,var(--c1,#7fd4ff)));--rc-b:var(--acc2,var(--amber,var(--c2,#ffc46b)));--rc-bg:var(--bg2,var(--bg,#101320));--rc-card:var(--card,rgba(255,255,255,.05));--rc-line:var(--line,var(--hair,rgba(255,255,255,.14)));
  --rc-ink:var(--ink,#f3efe6);--rc-dim:var(--dim,#b9b3a8);--rc-mute:var(--mute,#8a8f9e);--rc-on:var(--on-acc,var(--on,#111));--rc-disp:var(--display,"Plex",Tahoma,sans-serif);--rc-body:var(--body,Plex,"Segoe UI",Tahoma,sans-serif)}
.rcap[data-skin=anime]{--rc-a:var(--rose,#ff6f91);--rc-b:var(--cel,#7fd4ff);--rc-on:#2a0b16}
.rcap[data-skin=games]{--rc-a:var(--cy,#35e0ff);--rc-b:var(--vi,#a78bff);--rc-on:#04121a}
.rcap[data-skin=drama]{--rc-seal:var(--seal,#e0524a)}
.rcap[data-skin=dc],.rcap[data-skin=marvel],.rcap[data-skin=fate]{--rc-a:var(--c1,#57abff);--rc-b:var(--c2,#ffc46b);--rc-bg:#0c0d12;--rc-card:rgba(255,255,255,.055)}
.rcap[data-skin=marvel]{--rc-cap:#e62429;--rc-capi:#fff}.rcap[data-skin=dc]{--rc-cap:#ffd400;--rc-capi:#111}
/* الرف */
.rc-shelf{margin:clamp(14px,3vw,26px) 0 6px;padding:0 var(--pad,16px)}
.rc-shelf[hidden]{display:none}
.rc-sh{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin-bottom:10px}
.rc-sh h2{font-family:var(--rc-disp);font-size:clamp(1.15rem,2.6vw,1.5rem);line-height:1.2;color:var(--rc-ink);margin:0}
.rc-sh p{flex:1 1 16em;min-width:0;margin:0;color:var(--rc-dim);font-size:.86rem}
.rc-all{margin-inline-start:auto;min-height:40px;padding:6px 14px;border-radius:999px;border:1px solid var(--rc-line);background:color-mix(in srgb,var(--rc-a) 10%,transparent);color:var(--rc-ink);font:inherit;font-size:.86rem;cursor:pointer}
.rc-all b{color:var(--rc-a);font-weight:700}
.rc-rail{display:flex;gap:12px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;padding:4px 2px 14px;margin:0 -2px;scrollbar-width:none}
.rc-rail::-webkit-scrollbar{display:none}
.rc-c{position:relative;flex:none;scroll-snap-align:start;display:grid;grid-template-columns:86px minmax(0,1fr);grid-template-rows:1fr auto;gap:0 12px;width:min(78vw,330px);min-height:142px;padding:10px;border:1px solid var(--rc-line);border-radius:12px;
  background:linear-gradient(160deg,color-mix(in srgb,var(--rc-a) 9%,var(--rc-card)),var(--rc-card));color:var(--rc-ink);text-align:start;font:inherit;cursor:pointer;transition:transform .2s cubic-bezier(.2,.8,.2,1),border-color .2s}
.rc-c:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--rc-a) 55%,var(--rc-line))}
.rc-c:focus-visible{outline:2px solid var(--rc-a);outline-offset:3px}
.rc-ci{position:relative;grid-row:1/3;aspect-ratio:2/3;border-radius:8px;overflow:hidden;background:color-mix(in srgb,var(--rc-a) 14%,#000)}
.rc-ci img{width:100%;height:100%;object-fit:cover;display:block}
.rc-ph{display:grid;place-items:center;width:100%;height:100%;font-family:var(--rc-disp);font-size:2rem;color:var(--rc-a)}
.rc-cb{display:grid;align-content:start;gap:3px;min-width:0}
.rc-cb b{font-size:.98rem;font-weight:600;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.rc-cb small{color:var(--rc-dim);font-size:.8rem;line-height:1.4}
.rc-cn{font-size:.8rem;color:var(--rc-a);font-weight:600;line-height:1.4}
.rc-cn em{font-style:normal;display:inline-block;margin-inline-end:6px;padding:0 7px;border-radius:999px;background:var(--rc-a);color:var(--rc-on);font-size:.7rem;line-height:1.6}
.rc-cw{color:var(--rc-mute);font-size:.74rem}
.rc-holes{display:flex;flex-wrap:wrap;gap:4px;margin:3px 0 1px}
.rc-holes i{width:9px;height:9px;border-radius:50%;border:1.5px solid color-mix(in srgb,var(--rc-a) 70%,transparent)}
.rc-holes i.on{background:var(--rc-a);border-color:var(--rc-a)}
.rc-holes i.half{background:linear-gradient(90deg,transparent 50%,var(--rc-a) 50%)}
.rc-cg{align-self:end;justify-self:start;display:inline-flex;align-items:center;gap:6px;margin-top:6px;padding:5px 12px;border-radius:999px;background:var(--rc-a);color:var(--rc-on);font-weight:700;font-size:.8rem}
/* أفلامي: تذكرة مثقوبة الحافة */
.rcap[data-skin=films] .rc-c{border-radius:6px;-webkit-mask:radial-gradient(circle 7px at calc(100% - 107px) 0,#0000 98%,#000) top/100% 51% no-repeat,radial-gradient(circle 7px at calc(100% - 107px) 100%,#0000 98%,#000) bottom/100% 51% no-repeat;mask:radial-gradient(circle 7px at calc(100% - 107px) 0,#0000 98%,#000) top/100% 51% no-repeat,radial-gradient(circle 7px at calc(100% - 107px) 100%,#0000 98%,#000) bottom/100% 51% no-repeat}
.rcap[data-skin=films] .rc-c::before{content:"";position:absolute;inset:12px auto 12px 0;inset-inline-start:107px;border-inline-start:2px dashed color-mix(in srgb,var(--rc-a) 30%,transparent)}
.rcap[data-skin=films] .rc-cb{padding-inline-start:8px}
/* دراماتي: ختم أحمر */
.rcap[data-skin=drama] .rc-sh h2{font-weight:700}
.rc-seal{position:absolute;inset-block-end:6px;inset-inline-start:6px;padding:3px 5px;border:2px solid var(--rc-seal);border-radius:4px;color:#fff;background:color-mix(in srgb,var(--rc-seal) 88%,transparent);font-family:var(--rc-disp);font-size:.72rem;line-height:1.2;transform:rotate(-7deg);box-shadow:0 2px 8px -2px #000}
/* أنمياتي: شريط «يُتبع» */
.rc-ribbon{position:absolute;inset-block-start:10px;inset-inline-end:-26px;width:100px;padding:2px 0;text-align:center;background:var(--rc-a);color:var(--rc-on);font-family:var(--rc-disp);font-size:.72rem;font-weight:700;transform:rotate(-38deg);box-shadow:0 3px 10px -4px #000}
.rcap[data-skin=anime] .rc-c{border-radius:16px}
/* ألعابي: ملف حفظ */
.rcap[data-skin=games] .rc-c{border-radius:4px;border:2px solid color-mix(in srgb,var(--rc-a) 40%,var(--rc-line));box-shadow:inset 0 0 0 1px #0008,0 0 0 1px #0006;background:linear-gradient(180deg,color-mix(in srgb,var(--rc-b) 10%,var(--rc-card)),var(--rc-card))}
.rcap[data-skin=games] .rc-sh h2,.rc-slot,.rcap[data-skin=games] .rc-cg{font-family:var(--rc-disp);letter-spacing:.02em}
.rc-slot{position:absolute;inset-block-start:0;inset-inline-start:0;padding:1px 6px;background:#000c;color:var(--rc-a);font-size:.82rem}
.rcap[data-skin=games] .rc-holes{gap:2px}.rcap[data-skin=games] .rc-holes i{width:14px;height:7px;border-radius:1px}
.rcap[data-skin=games] .rc-cg{border-radius:3px;font-size:1rem;padding:2px 12px}
/* DC ومارفل: مربع تعليق القصص المصورة */
.rcap[data-skin=dc] .rc-c,.rcap[data-skin=marvel] .rc-c{border-radius:3px;border:2px solid #000;box-shadow:4px 4px 0 #000;background:radial-gradient(circle,color-mix(in srgb,var(--rc-a) 22%,transparent) 1px,transparent 1.6px) 0 0/7px 7px,linear-gradient(160deg,color-mix(in srgb,var(--rc-a) 14%,#15161d),#15161d)}
.rc-cap{position:absolute;inset-block-end:6px;inset-inline-start:-2px;padding:2px 7px;background:var(--rc-cap);color:var(--rc-capi);font-family:var(--rc-disp);font-size:.74rem;font-weight:800;border:2px solid #000;transform:rotate(-2deg)}
/* Fate: زوايا مقصوصة */
.rcap[data-skin=fate] .rc-c{border-radius:0;clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px);border-color:color-mix(in srgb,var(--rc-a) 45%,transparent)}
.rcap[data-skin=fate] .rc-cg{border-radius:0;clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%);padding-inline:16px}
/* القارئ */
.rc-d{position:fixed;inset:0;width:100%;max-width:none;height:100%;max-height:none;margin:0;padding:0;border:0;background:transparent;color:var(--rc-ink);overflow:hidden}
.rc-d::backdrop{background:#000b}
.rc-in{position:relative;height:100%;width:min(100%,760px);margin-inline:auto;overflow-y:auto;overscroll-behavior:contain;background:var(--rc-bg);padding:0 0 calc(28px + env(safe-area-inset-bottom));transform-origin:50% 50%;box-shadow:0 0 0 1px var(--rc-line)}
.rc-read{position:sticky;top:0;z-index:6;height:3px;margin-bottom:-3px}
.rc-read i{position:relative;display:block;height:100%;background:linear-gradient(90deg,var(--rc-b),var(--rc-a));transform-origin:right;transform:scaleX(0)}
.rcap[data-skin=films] .rc-read{height:6px;margin-bottom:-6px}.rcap[data-skin=films] .rc-read::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,#000 0 6px,transparent 6px 11px)}
.rc-x{position:absolute;z-index:6;top:10px;left:12px;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;border:1px solid var(--rc-line);background:color-mix(in srgb,var(--rc-bg) 70%,transparent);color:var(--rc-ink);cursor:pointer;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.rc-x svg,.rc-ph2 svg,.rc-go svg,.rc-cut svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.rc-bk{left:auto;right:12px}
.rc-hd{position:relative;display:grid;gap:4px;padding:clamp(70px,16vw,120px) var(--pad,18px) 18px;overflow:hidden;isolation:isolate}
.rc-hd.rc-lh{padding-top:64px}
.rc-bd{position:absolute;inset:0;z-index:-1}
.rc-bd img{width:100%;height:100%;object-fit:cover;opacity:.42}
.rc-bd::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,color-mix(in srgb,var(--rc-bg) 30%,transparent),var(--rc-bg) 92%)}
.rc-wipe{position:absolute;inset:0;z-index:3;pointer-events:none;background:var(--rc-bg);transform:translateX(-105%)}
.rc-k{justify-self:start;font-family:var(--rc-disp);font-size:.9rem;color:var(--rc-a);letter-spacing:.01em}
.rc-hd h2{font-family:var(--rc-disp);font-size:clamp(1.7rem,6vw,2.6rem);line-height:1.12;margin:0;overflow-wrap:anywhere}
.rc-m{color:var(--rc-dim);font-size:.92rem}
.rc-safe{color:var(--rc-mute);font-size:.78rem}
.rc-bar{height:6px;margin-top:8px;border-radius:999px;background:color-mix(in srgb,var(--rc-ink) 12%,transparent);overflow:hidden}
.rc-bar i{display:block;height:100%;width:100%;background:var(--rc-a);transform-origin:right;transform:scaleX(var(--p))}
.rc-every{display:block;margin:4px var(--pad,18px) 0 auto;min-height:40px;padding:4px 12px;border:0;background:none;color:var(--rc-a);font:inherit;font-size:.86rem;cursor:pointer}
.rc-tl{list-style:none;margin:6px 0 0;padding:0 var(--pad,18px);position:relative}
.rc-tl::before{content:"";position:absolute;inset-block:10px 32px;inset-inline-start:calc(var(--pad,18px) + 7px);width:2px;background:linear-gradient(var(--rc-a),color-mix(in srgb,var(--rc-a) 30%,transparent))}
.rc-p{position:relative;padding-inline-start:30px;margin:0 0 6px}
.rc-p::before{content:"";position:absolute;inset-inline-start:0;top:13px;width:16px;height:16px;border-radius:50%;background:var(--rc-bg);border:2.5px solid var(--rc-a)}
.rc-p.open::before{background:var(--rc-a)}
.rc-ph2{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;width:100%;min-height:44px;padding:8px 0;border:0;background:none;color:var(--rc-ink);font:inherit;text-align:start;cursor:pointer}
.rc-pn{font-family:var(--rc-disp);font-size:1.08rem;line-height:1.3}
.rc-pm{color:var(--rc-mute);font-size:.8rem}
.rc-ph2 svg{margin-inline-start:auto;align-self:center;transition:transform .25s}
.rc-p.open .rc-ph2 svg{transform:rotate(180deg)}
.rc-pb{display:none;padding:2px 0 12px;color:color-mix(in srgb,var(--rc-ink) 90%,transparent);font-size:1rem;line-height:1.95}
.rc-p.open .rc-pb{display:block}
.rc-pb p{margin:0 0 .8em;max-width:62ch}
.rc-note{color:var(--rc-dim)!important;font-size:.9rem}.rc-note.sm{font-size:.82rem}
.rc-eps{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:8px}
.rc-eps li{display:grid;grid-template-columns:2.2em minmax(0,1fr);gap:8px;font-size:.88rem;line-height:1.75}
.rc-eps b{color:var(--rc-a);font-variant-numeric:tabular-nums}
.rc-eps em{display:block;font-style:normal;font-weight:600;color:var(--rc-ink)}
.rc-eps i{color:var(--rc-mute);font-style:normal}
.rc-cut{position:relative;margin:8px 0 18px;padding-inline-start:30px}
.rc-cut span{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;border:1.5px dashed var(--rc-a);color:var(--rc-a);font-weight:700;font-size:.86rem}
.rc-pre{margin:0 var(--pad,18px);padding:16px 16px 6px;border-radius:14px;border:1px solid color-mix(in srgb,var(--rc-a) 45%,var(--rc-line));background:linear-gradient(160deg,color-mix(in srgb,var(--rc-a) 12%,transparent),transparent 70%)}
.rc-pre h3{font-family:var(--rc-disp);font-size:1.2rem;line-height:1.3;margin:0 0 8px}
.rc-pre-in{margin:4px 0 14px}
.rc-pre h3 span{color:var(--rc-a)}
.rc-pre h4{margin:12px 0 4px;font-size:.84rem;color:var(--rc-a);font-weight:700}
.rc-pre p{margin:0 0 .7em;line-height:1.95;max-width:62ch}
.rc-who,.rc-open{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:7px}
.rc-who li{display:grid;gap:1px;padding:8px 10px;border-radius:10px;background:color-mix(in srgb,var(--rc-ink) 5%,transparent)}
/* «تذكّر» (E130) */
.rc-remb{container-type:inline-size;margin:22px 0 20px;position:relative}
.rc-remb .rc-remt,.rc-pre .rc-remt{display:flex;align-items:center;gap:12px;margin:0;font-family:var(--rc-disp);font-size:clamp(1.9rem,9cqi,2.7rem);line-height:1.25;font-weight:800;color:transparent;background:linear-gradient(100deg,var(--rc-a),var(--rc-b));-webkit-background-clip:text;background-clip:text}
.rc-remt::after{content:"";flex:1;height:12px;background:radial-gradient(circle at 6px 6px,var(--rc-a) 0 3px,#0000 3.5px) 0 0/28px 12px repeat-x,linear-gradient(var(--rc-a),var(--rc-a)) 0 5.5px/100% 1px no-repeat;opacity:.55;-webkit-mask:linear-gradient(to left,#000,#0000);mask:linear-gradient(to left,#000,#0000)}
.rc-remb .rc-remn{margin:0 0 12px;color:var(--rc-mute);font-size:.84rem;line-height:1.6}
.rc-rem{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.rc-mem{--mk:var(--rc-a);position:relative;isolation:isolate;overflow:hidden;min-height:178px;border-radius:16px;background:color-mix(in srgb,var(--mk) 9%,var(--rc-bg));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--mk) 34%,transparent)}
.rc-mem[data-k=weak],.rc-mem[data-k=vow],.rc-mem[data-k=link],.rc-mem[data-k=bond]{--mk:var(--rc-b)}
.rc-mi{position:absolute;z-index:-1;inset-block:0;inset-inline-end:0;width:46%;padding:0;border:0;background:none;cursor:zoom-in;-webkit-mask:linear-gradient(to left,#0000 0,#000 58%);mask:linear-gradient(to left,#0000 0,#000 58%)}
.rc-mi img{width:100%;height:100%;object-fit:cover;object-position:50% 25%;display:block}
.rc-mi[data-zoom]::after{display:none}
.rc-mt{display:grid;gap:6px;align-content:center;min-height:178px;box-sizing:border-box;padding:16px 16px 16px 0;padding-inline:16px 36%;pointer-events:none}
.rc-mk{display:inline-flex;align-items:center;gap:6px;justify-self:start;flex-wrap:wrap;color:var(--mk);font-size:.76rem;font-weight:700;line-height:1.5}
.rc-mk svg,.rc-mi svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.rc-mk bdi,.rc-mf bdi{font-weight:600}
.rc-mem[data-k=link] .rc-mk{padding-bottom:4px;border-bottom:1.5px dashed color-mix(in srgb,var(--mk) 65%,transparent)}
.rc-remb h5{margin:0;font-family:var(--rc-disp);font-size:1.2rem;line-height:1.45;font-weight:700;color:var(--rc-ink);text-wrap:balance}
.rc-remb .rc-mt p{margin:0;font-size:.9rem;line-height:1.8;color:color-mix(in srgb,var(--rc-ink) 80%,transparent);text-shadow:0 1px 6px var(--rc-bg)}
.rc-mf{justify-self:start;font-size:.74rem;color:var(--mk)}
.rc-mem.w .rc-mi{inset:0 0 auto;width:100%;height:auto;aspect-ratio:19/10;-webkit-mask:linear-gradient(#000 45%,#0000 98%);mask:linear-gradient(#000 45%,#0000 98%)}
.rc-mem.w .rc-mt{padding:34cqi 16px 18px;align-content:end}
.rc-mem.w h5{font-size:1.42rem}
.rc-mem.nu .rc-mi{display:grid;place-items:center;cursor:default;color:color-mix(in srgb,var(--mk) 42%,transparent)}
.rc-mem.nu .rc-mi svg{width:min(120px,70%);height:auto;stroke-width:1}
.rc-mem.nu.w .rc-mt{padding-top:16px;padding-inline-end:36%;align-content:center}.rc-mem.nu.w .rc-mi{inset:0;inset-inline-start:auto;width:46%;aspect-ratio:auto}
.rc-mem.fc.w .rc-mi{inset-block:0;inset-inline:auto 0;width:46%;height:100%;aspect-ratio:auto;-webkit-mask:linear-gradient(to left,#0000 0,#000 58%);mask:linear-gradient(to left,#0000 0,#000 58%)}
.rc-mem.fc.w .rc-mt{padding-top:16px;padding-inline-end:36%;align-content:center}
@container (min-width:600px){.rc-rem{grid-template-columns:1fr 1fr;gap:14px}.rc-mem.w{grid-column:1/-1}.rc-mem.w .rc-mi,.rc-mem.fc.w .rc-mi{inset-block:0;inset-inline:auto 0;width:68%;height:100%;aspect-ratio:auto;-webkit-mask:linear-gradient(to left,#0000 0,#000 52%);mask:linear-gradient(to left,#0000 0,#000 52%)}
  .rc-mem.w,.rc-mem.w .rc-mt{min-height:250px}.rc-mem.w .rc-mt{padding:22px;padding-inline-end:52%;align-content:center}.rc-mem.w h5{font-size:1.6rem}.rc-mem.fc.w .rc-mi{width:44%}}
.rcap[data-skin=films] .rc-mem{border-radius:6px}
.rcap[data-skin=films] .rc-mem::after{content:"";position:absolute;inset-block:0;inset-inline-start:0;width:9px;background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--mk) 75%,transparent) 0 2.2px,#0000 2.8px) 0 6px/9px 14px repeat-y}
.rcap[data-skin=films] .rc-mt{padding-inline-start:20px}
.rcap[data-skin=marvel] .rc-mem,.rcap[data-skin=dc] .rc-mem{border-radius:2px;box-shadow:0 0 0 2px #000,5px 5px 0 #000;background:radial-gradient(circle,color-mix(in srgb,var(--mk) 24%,transparent) 1px,transparent 1.7px) 0 0/8px 8px,#14151b}
.rcap[data-skin=marvel] .rc-mk,.rcap[data-skin=dc] .rc-mk{padding:1px 9px;background:var(--rc-cap);color:var(--rc-capi);border:0!important;transform:skewX(-6deg)}
.rcap[data-skin=anime] .rc-mem{border-radius:3px;clip-path:polygon(0 0,100% 10px,100% 100%,0 calc(100% - 10px))}
.rcap[data-skin=anime] .rc-mem:nth-child(even){clip-path:polygon(0 10px,100% 0,100% calc(100% - 10px),0 100%)}
.rcap[data-skin=games] .rc-mem{border-radius:2px;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px))}
.rcap[data-skin=fate] .rc-mem{border-radius:0;clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)}
.rc-who b{font-weight:600}
.rc-who span{color:var(--rc-dim);font-size:.9rem;line-height:1.7}
.rc-open li{position:relative;padding-inline-start:18px;line-height:1.8}
.rc-open li::before{content:"؟";position:absolute;inset-inline-start:0;color:var(--rc-a);font-weight:700}
.rc-acts{display:flex;flex-wrap:wrap;gap:10px;margin:20px var(--pad,18px) 0}
.rc-go{flex:1 1 15em;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:10px 18px;border:0;border-radius:12px;background:var(--rc-a);color:var(--rc-on);font:inherit;font-weight:700;cursor:pointer}
.rc-drop{min-height:50px;padding:10px 16px;border-radius:12px;border:1px solid var(--rc-line);background:none;color:var(--rc-dim);font:inherit;cursor:pointer}
.rc-src{margin:22px var(--pad,18px) 0;color:var(--rc-mute);font-size:.78rem;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}
.rc-src a{color:var(--rc-dim)}
.rc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;padding:0 var(--pad,18px)}
.rc-grid .rc-c{width:auto}
/* أفلامي: الخط شريط فيلم */
.rcap[data-skin=films] .rc-tl::before{width:14px;inset-inline-start:calc(var(--pad,18px) + 1px);background:repeating-linear-gradient(180deg,transparent 0 3px,color-mix(in srgb,var(--rc-a) 80%,transparent) 3px 7px,transparent 7px 10px) center/4px 100% no-repeat,color-mix(in srgb,var(--rc-a) 18%,#000);border-radius:2px}
.rcap[data-skin=films] .rc-p::before{border-radius:3px}
.rcap[data-skin=films] .rc-hd{border-bottom:6px solid #000}
/* دراماتي: عناوين Mirza وختم عند موضعك */
.rcap[data-skin=drama] .rc-cut span{border:2px solid var(--rc-seal);color:#fff;background:color-mix(in srgb,var(--rc-seal) 85%,transparent);border-radius:4px;transform:rotate(-3deg);font-family:var(--rc-disp)}
.rcap[data-skin=drama] .rc-p::before{border-color:var(--rc-b)}
/* أنمياتي: الأجزاء ألواح مانغا، و«يُتبع» سهم */
.rcap[data-skin=anime] .rc-p{padding:10px 12px 4px 12px;margin-inline-start:30px;padding-inline-start:12px;border:2px solid color-mix(in srgb,var(--rc-ink) 70%,transparent);border-radius:6px;background:color-mix(in srgb,var(--rc-ink) 3%,transparent);margin-bottom:12px}
.rcap[data-skin=anime] .rc-p:nth-child(even){transform:rotate(.35deg)}.rcap[data-skin=anime] .rc-p:nth-child(odd){transform:rotate(-.3deg)}
.rcap[data-skin=anime] .rc-p::before{inset-inline-start:-30px}
.rcap[data-skin=anime] .rc-cut span{border:0;border-radius:0;padding:6px 26px 6px 18px;background:var(--rc-a);color:var(--rc-on);font-family:var(--rc-disp);clip-path:polygon(16px 0,100% 0,100% 100%,16px 100%,0 50%)}
/* ألعابي: فصول، والموضع آخر نقطة حفظ */
.rcap[data-skin=games] .rc-k,.rcap[data-skin=games] .rc-pn,.rcap[data-skin=games] .rc-pre h3,.rcap[data-skin=games] .rc-cut span{font-family:var(--rc-disp);letter-spacing:.03em}
.rcap[data-skin=games] .rc-pn{font-size:1.3rem}
.rcap[data-skin=games] .rc-p::before{border-radius:2px;transform:rotate(45deg);width:13px;height:13px;top:15px;inset-inline-start:2px}
.rcap[data-skin=games] .rc-cut span{border-radius:3px;border-style:solid;background:color-mix(in srgb,var(--rc-a) 14%,transparent);font-size:1.05rem}
.rcap[data-skin=games] .rc-bar{border-radius:2px;background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--rc-ink) 14%,transparent) 0 10%,transparent 10% 10.6%)}
.rcap[data-skin=games] .rc-in{background:linear-gradient(transparent 50%,#0000000d 50%) 0 0/100% 4px,var(--rc-bg)}
/* DC ومارفل: مربعات التعليق */
.rcap[data-skin=dc] .rc-k,.rcap[data-skin=marvel] .rc-k{padding:3px 10px;background:var(--rc-cap);color:var(--rc-capi);border:2px solid #000;font-weight:800;transform:rotate(-1.2deg)}
.rcap[data-skin=dc] .rc-pre,.rcap[data-skin=marvel] .rc-pre{border-radius:3px;border:2px solid #000;box-shadow:5px 5px 0 #000;background:radial-gradient(circle,color-mix(in srgb,var(--rc-a) 16%,transparent) 1px,transparent 1.6px) 0 0/8px 8px,#14151b}
.rcap[data-skin=dc] .rc-cut span,.rcap[data-skin=marvel] .rc-cut span{border-radius:0;border:2px solid #000;background:var(--rc-cap);color:var(--rc-capi)}
.rcap[data-skin=dc] .rc-wipe,.rcap[data-skin=marvel] .rc-wipe{background:linear-gradient(105deg,var(--rc-a) 0 46%,#000 46% 48%,transparent 48%);transform:translateX(-105%)}
/* Fate: دوائر سحر على الخط */
.rcap[data-skin=fate] .rc-p::before{border-radius:50%;box-shadow:0 0 0 3px var(--rc-bg),0 0 0 4px color-mix(in srgb,var(--rc-a) 50%,transparent),0 0 14px color-mix(in srgb,var(--rc-a) 60%,transparent)}
.rcap[data-skin=fate] .rc-pre{border-radius:0;clip-path:polygon(16px 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%,0 16px)}
/* تنقّل بين الأجزاء: شريط لاصق تحت شريط القراءة */
.rc-nav{position:sticky;top:0;z-index:4;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:10px var(--pad,18px);margin-top:2px;background:color-mix(in srgb,var(--rc-bg) 88%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-bottom:1px solid var(--rc-line)}
.rc-nav::-webkit-scrollbar{display:none}
.rc-nav button{flex:none;min-height:36px;padding:4px 12px;border-radius:999px;border:1px solid var(--rc-line);background:color-mix(in srgb,var(--rc-ink) 5%,transparent);color:var(--rc-ink);font:inherit;font-size:.82rem;cursor:pointer;white-space:nowrap}
.rc-nav .rc-nx{border-color:color-mix(in srgb,var(--rc-a) 60%,var(--rc-line));color:var(--rc-a)}
.rc-nav{padding-left:66px}.rc-in:has(.rc-bk) .rc-nav{padding-right:66px}
.rc-ph2{gap:10px;align-items:center;flex-wrap:nowrap}
.rc-po{flex:none;width:0;height:0;overflow:hidden;border-radius:5px}
.rc-po:has(img){width:42px;height:63px;box-shadow:0 4px 12px -6px #000}
.rc-po img{width:100%;height:100%;object-fit:cover;display:block}
.rc-pt{display:grid;gap:1px;min-width:0}
/* المشاهد: عنوان وحلقاته، ثم لقطة الحلقة، ثم النص */
.rc-beats{display:grid;gap:18px;padding-top:4px}
.rc-beat h4{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px;margin:0 0 8px;font-family:var(--rc-disp);font-size:1.02rem;font-weight:600;line-height:1.35;color:var(--rc-ink)}
.rc-beat h4 small{font-family:var(--rc-body);font-size:.76rem;font-weight:600;color:var(--rc-a);letter-spacing:.01em}
.rc-fig{margin:0 0 10px}
.rc-shot{display:block;width:100%;padding:0;border:0;border-radius:10px;overflow:hidden;background:color-mix(in srgb,var(--rc-a) 12%,#000);aspect-ratio:16/9;cursor:zoom-in}
.rc-shot img{width:100%;height:100%;object-fit:cover;display:block}
.rc-evt .rc-shot,.rc-evt .rc-th{aspect-ratio:2/1}
.rcap[data-skin=films] .rc-evt .rc-thumbs{margin:13px -6px 0}
.rc-thumbs{display:flex;gap:6px;margin-top:6px}
.rc-th,.rc-es{flex:1 1 0;min-width:0;padding:0;border:0;border-radius:7px;overflow:hidden;aspect-ratio:16/9;background:#0006;cursor:zoom-in}
.rc-th img,.rc-es img{width:100%;height:100%;object-fit:cover;display:block}
.rc-fig figcaption{margin-top:5px;font-size:.78rem;color:var(--rc-mute);line-height:1.5}
.rc-beat p{margin:0 0 .75em;max-width:64ch}
.rc-eps li:has(.rc-es){grid-template-columns:92px 2.2em minmax(0,1fr)}
.rc-es{flex:none;width:92px}
/* المقاطع الرسمية: صورة وزر، والمشغّل حين تضغط */
.rc-vids{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin:14px 0 4px}
.rc-vid{position:relative;display:block;width:100%;padding:0;border:1px solid var(--rc-line);border-radius:10px;overflow:hidden;aspect-ratio:16/9;background:#000;color:#fff;font:inherit;text-align:start;cursor:pointer}
.rc-vid img{width:100%;height:100%;object-fit:cover;display:block;opacity:.8}
.rc-vp{position:absolute;inset:0;display:grid;place-items:center}
.rc-vp svg{width:58px;height:58px;padding:14px;border-radius:50%;background:color-mix(in srgb,var(--rc-a) 88%,#000);color:var(--rc-on);box-shadow:0 6px 20px -6px #000}
.rc-vn{position:absolute;inset:auto 0 0;display:grid;gap:0;padding:22px 10px 8px;background:linear-gradient(transparent,#000c);font-size:.82rem;line-height:1.35}
.rc-vn small{color:var(--rc-a);font-weight:700;font-size:.72rem}
.rc-vid.on iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.rc-bv{margin:10px 0 2px}
/* E121: من يذكره المشهد، برسمه واسمه العربي، بين لقطته ونصه */
.rc-faces{display:flex;flex-wrap:wrap;gap:10px 12px;margin:0 0 12px;padding:0;list-style:none}
.rc-faces li{display:grid;justify-items:center;align-content:start;gap:5px;width:62px}
.rc-face{display:block;width:54px;aspect-ratio:3/4;padding:0;border:0;border-radius:9px;overflow:hidden;background:color-mix(in srgb,var(--rc-a) 14%,#000);box-shadow:0 0 0 1.5px color-mix(in srgb,var(--rc-a) 70%,transparent);cursor:zoom-in}
.rc-face img{width:100%;height:100%;object-fit:cover;object-position:50% 16%;display:block}
.rc-face[data-zoom]::after{display:none}
.rc-faces b{font-size:.72rem;font-weight:600;line-height:1.25;text-align:center;color:var(--rc-ink);overflow-wrap:anywhere}
.rcap[data-skin=anime] .rc-face{border-radius:3px;box-shadow:0 0 0 2px color-mix(in srgb,var(--rc-ink) 80%,transparent)}
.rcap[data-skin=fate] .rc-face{border-radius:0;clip-path:polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px)}
.rcap[data-skin=games] .rc-face,.rcap[data-skin=dc] .rc-face,.rcap[data-skin=marvel] .rc-face{border-radius:3px}
/* «تذكّر»: صورة الشخصية (رسوم الأنمي) أو حرفها الأول */
.rc-who li{grid-template-columns:52px minmax(0,1fr);align-items:start;gap:10px}
.rc-who li>span:last-child{display:grid;gap:1px;min-width:0}
.rc-av{position:relative;width:52px;height:52px;border-radius:50%;overflow:hidden;background:linear-gradient(140deg,color-mix(in srgb,var(--rc-a) 55%,#000),color-mix(in srgb,var(--rc-b) 40%,#000));box-shadow:0 0 0 2px color-mix(in srgb,var(--rc-a) 50%,transparent)}
.rc-av img{width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block}
.rc-av[data-l]::after{content:attr(data-l);position:absolute;inset:0;display:grid;place-items:center;font-family:var(--rc-disp);font-size:1.35rem;color:#fff}
.rcap[data-skin=games] .rc-av,.rcap[data-skin=dc] .rc-av,.rcap[data-skin=marvel] .rc-av,.rcap[data-skin=fate] .rc-av{border-radius:6px}
.rcap[data-skin=dc] .rc-shot,.rcap[data-skin=marvel] .rc-shot{border-radius:2px;border:2px solid #000;box-shadow:4px 4px 0 #000}
.rcap[data-skin=anime] .rc-shot{border-radius:4px;border:2px solid color-mix(in srgb,var(--rc-ink) 75%,transparent)}
.rcap[data-skin=films] .rc-shot{border-radius:3px;box-shadow:0 0 0 5px #000,0 0 0 6px color-mix(in srgb,var(--rc-a) 30%,transparent)}
.rcap[data-skin=games] .rc-shot{border-radius:2px;box-shadow:0 0 0 2px color-mix(in srgb,var(--rc-a) 50%,transparent)}
.rcap[data-skin=fate] .rc-shot{border-radius:0;clip-path:polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)}
@media (min-width:761px){.rc-d .rc-in{border-inline:1px solid var(--rc-line)}}
@media (prefers-reduced-motion:reduce){.rcap *{transition:none!important;animation:none!important}}
`;
