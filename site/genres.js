// أدوات شرائط التصنيفات (E97) في كل بوابة فيها «مزاجك الليلة» (أنمياتي والأفلام والألعاب ودليل Fate)، وفي شريط تصنيفات «أنمياتي»:
// • زر ثابت على يمين الشريط يسرد تصنيفاته قائمةً تحت بعضها بأعدادها (والعدد شريط خفيف بلون التصنيف)، فلا يُبحث عن تصنيف بسحب الشريط.
// • «دليل التصنيفات» فوق شريط المزاج: صفحة بالتصنيفات كلها أسرةً أسرة، لكل تصنيف وصفه وعدد ما ينتظرك منه وأغلفة من أعماله،
//   وما لا يصلح الليلة يبقى فيه باهتاً ويقال لماذا (كما يقوله البحث في E85)، فيُختار منه ما كان غائباً عن البال.
// الاختيار فيهما هو الاختيار في الشريط (لمسة تضيف ولمسة ترفع، و«أي تصنيف» يرفعها كلها)، والشريط يبقى كما هو يُسحب يميناً ويساراً.
// تسجّل البوابة سياقاً لكل شريط (genreCtx): items() تصنيفاته { k, name, en, n, on, hue, fam, about, why, thumbs }، وtoggle(k) ('' يرفعها كلها)،
// وmatch() عدد ما يجمع المختار كله، وsay(m, k) جملته، وshow() يعيد إلى ما يُختار له، ونصوصه: noun وnouns وany وtitle وnote وhint وgo وcount(n) وlook.
// النافذتان خطوة في سجل المتصفح كالبطاقات: الرجوع وEsc و× والضغط خارجهما يغلقها، والتركيز يعود إلى الزر الذي فتحها.
// وأعمال +18 لا تدخل أغلفة الدليل، والتصنيف الذي لا يحمله غيرها لا يظهر والعين مغلقة: البوابة لا تعطيه في items()، كما في شريطها.
import { fold } from './find.js?v=__BUILD__';

const C = new Map(), narrow = matchMedia('(max-width: 560px)');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = n => Number(n).toLocaleString('en-US');
const gfold = s => fold(s || '').replace(/(^| )ال(?=\S)/g, '$1');   // بلا «ال» ولا فرق همزات، كبحث شريط «أنمياتي» (E83)
const hueOf = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const hue = i => i.hue ?? hueOf(i.en || i.name);
const hit = (i, q) => [i.name, i.en || ''].some(x => gfold(x).includes(q));
const byN = (a, b) => (b.n || 0) - (a.n || 0) || String(a.name).localeCompare(String(b.name), 'ar');
const ic = d => `<svg class="gt-ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  list: ic('<path d="M10 6.5h9.5M10 12h9.5M10 17.5h9.5"/><circle cx="5.2" cy="6.5" r="1.4" class="gt-f"/><circle cx="5.2" cy="12" r="1.4" class="gt-f"/><circle cx="5.2" cy="17.5" r="1.4" class="gt-f"/>'),
  book: ic('<path d="M12 6.8C10.2 5.4 7.6 4.7 4 4.7v13.1c3.6 0 6.2.7 8 2.1 1.8-1.4 4.4-2.1 8-2.1V4.7c-3.6 0-6.2.7-8 2.1z"/><path d="M12 6.8v13.1"/>'),
  x: ic('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  check: ic('<path d="M5.5 12.5l4 4 9-9"/>'),
  search: ic('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/>')
};

export function genreCtx(k, cfg) { C.set(k, cfg); }
// زر القائمة على يمين الشريط، وعلى طرفه عدد ما اخترت
export function listBtn(k, on = 0) { const c = C.get(k), t = c ? `${c.nouns} في قائمة` : 'القائمة';
  return `<button type="button" class="gt-lb" data-gt="list" data-k="${esc(k)}" aria-haspopup="dialog" aria-expanded="${cur?.kind === 'list' && cur.k === k}" aria-label="${esc(t)}" title="${esc(t)}">${IC.list}${on ? `<b aria-hidden="true">${on}</b>` : ''}</button>`; }
// زر الدليل فوق الشريط
export function guideBtn(k) { const c = C.get(k);
  return `<button type="button" class="gt-gb" data-gt="guide" data-k="${esc(k)}" aria-haspopup="dialog">${IC.book}<span>${esc(c?.title || 'دليل التصنيفات')}</span></button>`; }
// عدد المختار على زر القائمة، لشريط لا يُعاد رسم زره معه
export function listBadge(k, on) { for (const b of document.querySelectorAll(`.gt-lb[data-k="${CSS.escape(k)}"]`)) { let s = b.querySelector('b'); if (!on) { s?.remove(); continue; } if (!s) { s = document.createElement('b'); s.setAttribute('aria-hidden', 'true'); b.append(s); } s.textContent = on; } }
// تعيد رسم النافذة المفتوحة (تغيّرت البيانات تحتها)
export function genresRefresh() { if (cur) cur.kind === 'list' ? fillList() : fillGuide(); }

// ---------- النافذتان
let cur = null, LD = null, GD = null, skip = false;   // cur: { kind: 'list'|'guide', k, q, sel: محدِّد الزر الذي فتحها }
function dlg() { const d = document.createElement('dialog'); document.body.append(d);
  d.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  d.addEventListener('click', onClick); d.addEventListener('input', onInput); d.addEventListener('keydown', onKey); return d; }
// لون البوابة وخلفيتها من حيث فُتحت (في دليل Fate لون العالم على بطاقة الاقتراح نفسها)
const VARS = ['--gt-a', '--gt-on', '--acc', '--c1', '--c2', '--ac', '--bg', '--bg2'];
function vars(d, from) { for (const v of VARS) d.style.removeProperty(v); if (!from) return; const cs = getComputedStyle(from); for (const v of VARS) { const x = cs.getPropertyValue(v).trim(); if (x) d.style.setProperty(v, x); } }
const expanded = (k, v) => document.querySelectorAll(`.gt-lb[data-k="${CSS.escape(k)}"]`).forEach(b => b.setAttribute('aria-expanded', String(v)));
// خطوة في السجل: تُفتح فوق الصفحة، والانتقال من القائمة إلى الدليل في الخطوة نفسها
function step(swap) { if (swap && history.state?.gt) history.replaceState({ gt: cur.kind }, ''); else history.pushState({ gt: cur.kind }, ''); }
function shut(viaPop = false) { if (!cur) return; const o = cur, d = o.kind === 'list' ? LD : GD; cur = null; if (d.open) d.close(); expanded(o.k, false);
  if (!viaPop && history.state?.gt) { skip = true; history.back(); }
  document.querySelector(o.sel)?.focus({ preventScroll: true }); }
// يُسجَّل قبل مستمعي البوابة (تستوردها البوابة أولاً)، فالرجوع يغلق النافذة وحدها ولا يصل إلى بطاقات البوابة
addEventListener('popstate', e => { if (skip) { skip = false; e.stopImmediatePropagation(); return; }
  if (cur) { e.stopImmediatePropagation(); shut(true); return; }
  if (history.state?.gt) { e.stopImmediatePropagation(); skip = true; history.back(); } });
if (history.state?.gt) history.replaceState(null, '');   // إعادة تحميل والنافذة مفتوحة: لا خطوة تعيدها

document.addEventListener('click', e => { const b = e.target.closest?.('[data-gt]'); if (!b) return; const k = b.dataset.k;
  if (b.dataset.gt === 'list') openList(k, b); else if (b.dataset.gt === 'guide') openGuide(k, b); });

function onClick(e) { const d = e.currentTarget, t = e.target; if (t === d) return shut();   // الضغط خارجها (على خلفيتها)
  if (t.closest('[data-gt-x]')) return shut();
  if (t.closest('[data-gt-go]')) { const c = C.get(cur.k); shut(); c.show?.(); return; }
  const b = t.closest('[data-key]'); if (!b || b.getAttribute('aria-disabled') === 'true') return;
  const key = b.dataset.key; C.get(cur.k).toggle(key); refill(b.classList.contains('gt-tok') ? null : key); }
function onInput(e) { if (!e.target.matches('[data-gt-q]') || !cur) return; cur.q = e.target.value; cur.kind === 'list' ? fillList() : fillGuide(); }
function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); return; }   // الإغلاق من حدث cancel، ولا يصل Esc إلى البوابة
  const d = e.currentTarget, inQ = e.target.matches?.('[data-gt-q]');
  if (e.key === 'Enter' && inQ) { e.preventDefault(); d.querySelector('.gt-row:not(.gt-any), .gt-card:not(.gt-off)')?.click(); return; }
  if (cur?.kind !== 'list') return; const rows = [...d.querySelectorAll('.gt-row')], i = rows.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); rows[i < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus(); }
  else if ((e.key === 'Home' || e.key === 'End') && !inQ) { e.preventDefault(); rows[e.key === 'Home' ? 0 : rows.length - 1]?.focus(); } }
// بعد الاختيار: يبقى موضع التمرير، والتركيز على ما لُمس (أو أول ما في النافذة)
function refill(key) { const d = cur.kind === 'list' ? LD : GD, sc = d.querySelector(cur.kind === 'list' ? '.gt-rows' : '.gt-body'), y = sc.scrollTop, inQ = document.activeElement?.matches?.('[data-gt-q]');
  cur.kind === 'list' ? fillList() : fillGuide(); sc.scrollTop = y;
  if (!inQ) (key != null && d.querySelector(`[data-key="${CSS.escape(key)}"]:not(.gt-tok)`) || d.querySelector('[data-key]'))?.focus({ preventScroll: true }); }

// ---------- القائمة: التصنيفات التي في الشريط، الأكثر أولاً، وفوقها «أي تصنيف»
function openList(k, from) { const c = C.get(k); if (!c) return; if (cur) shut(true);
  const d = LD ||= dlg(); cur = { kind: 'list', k, q: '', sel: `.gt-lb[data-k="${CSS.escape(k)}"]` };
  d.className = `gt-d gt-l gt-${c.look || 'x'}`; d.setAttribute('aria-label', c.nouns); vars(d, from);
  d.innerHTML = `<div class="gt-lh"><div><b>${esc(c.nouns)}</b>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div><button type="button" class="gt-x" data-gt-x aria-label="أغلق">${IC.x}</button></div>
    <div class="gt-q"></div><div class="gt-rows" role="group" aria-label="${esc(c.nouns)}"></div>
    <button type="button" class="gt-more" data-gt="guide" data-k="${esc(k)}">${IC.book}<span>${esc(c.title)} كاملاً</span></button>`;
  fillList(); d.showModal(); place(); step(false); expanded(k, true);
  const on = d.querySelector('.gt-row[aria-pressed=true]:not(.gt-any)'); (on || d.querySelector('.gt-row'))?.focus({ preventScroll: true }); on?.scrollIntoView({ block: 'center' }); }
function fillList() { const c = C.get(cur.k), d = LD, all = c.items(), q = gfold(cur.q).trim();
  // المختار بلا عدد أولاً (في فرز «أنمياتي» عدده سطر العدّ)، ثم الأكثر
  const av = all.filter(i => i.n > 0 || i.on).sort((a, b) => (b.on && b.n == null) - (a.on && a.n == null) || (a.rank || 0) - (b.rank || 0) || byN(a, b));
  const max = Math.max(1, ...av.map(i => i.n || 0)), shown = q ? av.filter(i => hit(i, q)) : av;
  if (av.length > 12 && !d.querySelector('[data-gt-q]')) d.querySelector('.gt-q').innerHTML = `<label class="gt-s">${IC.search}<input type="search" data-gt-q enterkeyhint="search" autocomplete="off" placeholder="ابحث عن ${esc(c.noun)}" aria-label="ابحث عن ${esc(c.noun)}"></label>`;
  // ما بُحث عنه وليس في الشريط يقال سببه (تصنيف موجود لا يصلح الآن)، أو أنه لا تصنيف بهذا الاسم
  const gone = q && !shown.length ? all.filter(i => !(i.n > 0) && hit(i, q)).slice(0, 2) : [];
  d.querySelector('.gt-rows').innerHTML = (q ? '' : row({ k: '', name: c.any, n: c.total?.(), on: !all.some(i => i.on), any: true }, max)) + shown.map(i => row(i, max)).join('')
    + (q && !shown.length ? `<p class="gt-none">${gone.length ? gone.map(i => `«${esc(i.name)}»: ${esc(i.why || 'لا يصلح الآن')}`).join('<br>') : `لا ${esc(c.noun)} بهذا الاسم هنا`}</p>` : ''); }
const row = (i, max) => `<button type="button" class="gt-row${i.any ? ' gt-any' : ''}" data-key="${esc(i.k)}" aria-pressed="${!!i.on}"${i.any ? '' : ` style="--gh:${hue(i)};--w:${i.n ? Math.max(4, Math.round(i.n / max * 100)) : 0}%"`}><i class="gt-dot">${IC.check}</i><span class="gt-rn">${esc(i.name)}${i.en && i.en !== i.name ? `<bdi dir="ltr">${esc(i.en)}</bdi>` : ''}</span>${i.n != null ? `<b>${num(i.n)}</b>` : ''}</button>`;
// تحت زرها على الكمبيوتر واللوحي (أو فوقه إن ضاق ما تحته)، وورقة من أسفل الشاشة على الجوال
function place() { const d = LD; if (!cur || cur.kind !== 'list' || !d?.open) return; const S = d.style;
  if (narrow.matches) { for (const p of ['top', 'bottom', 'left', 'right', 'maxHeight']) S[p] = ''; return; }
  const b = document.querySelector(cur.sel); if (!b) return; const r = b.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, w = Math.min(360, vw - 24);
  const below = vh - r.bottom - 14, above = r.top - 14, down = below >= 300 || below >= above, room = Math.max(220, Math.min(580, (down ? below : above) - 8));
  const right = Math.min(Math.max(12, vw - r.right), vw - w - 12);
  Object.assign(S, { left: 'auto', right: right + 'px', maxHeight: room + 'px', top: down ? r.bottom + 8 + 'px' : 'auto', bottom: down ? 'auto' : vh - r.top + 8 + 'px' }); }
addEventListener('resize', place); addEventListener('scroll', place, { passive: true });

// ---------- الدليل: كل التصنيفات أسرةً أسرة، وما لا يصلح الآن باهت في آخر أسرته بسببه
function openGuide(k, from) { const c = C.get(k); if (!c) return; let sel = `.gt-gb[data-k="${CSS.escape(k)}"]`, swap = false;
  if (cur?.kind === 'list') { sel = cur.sel; swap = true; LD.close(); expanded(cur.k, false); cur = null; } else if (cur) shut(true);
  const d = GD ||= dlg(); cur = { kind: 'guide', k, q: '', sel };
  d.className = `gt-d gt-g gt-${c.look || 'x'}`; d.setAttribute('aria-label', c.title); vars(d, document.querySelector(sel) || from);
  d.innerHTML = `<header class="gt-gh"><div><h2 tabindex="-1">${esc(c.title)}</h2><p class="gt-gn"></p></div><button type="button" class="gt-x" data-gt-x aria-label="أغلق">${IC.x}</button></header>
    <div class="gt-bar"><label class="gt-s">${IC.search}<input type="search" data-gt-q enterkeyhint="search" autocomplete="off" placeholder="ابحث عن ${esc(c.noun)}" aria-label="ابحث عن ${esc(c.noun)}"></label><div class="gt-sel" aria-live="polite"></div></div>
    <div class="gt-body"></div><footer class="gt-gf"><button type="button" class="gt-go" data-gt-go>${esc(c.go)}</button></footer>`;
  fillGuide(); d.showModal(); step(swap); d.querySelector('h2').focus({ preventScroll: true }); }
function fillGuide() { const c = C.get(cur.k), d = GD, all = c.items(), q = gfold(cur.q).trim(), on = all.filter(i => i.on), ok = all.filter(i => i.n > 0).length;
  d.querySelector('.gt-gn').innerHTML = `${c.note ? `${esc(c.note)} · ` : ''}<b>${num(ok)}</b> من ${num(all.length)} يصلح الآن`;
  d.querySelector('.gt-sel').innerHTML = on.length ? `<div class="gt-toks">${on.map(i => `<button type="button" class="gt-tok" data-key="${esc(i.k)}" style="--gh:${hue(i)}" aria-label="ارفع ${esc(i.name)}"><span>${esc(i.name)}</span>${IC.x}</button>`).join('')}${on.length > 1 ? `<button type="button" class="gt-tok gt-clr" data-key="">${esc(c.any)}</button>` : ''}</div><p class="gt-say">${esc(c.say(c.match(), on.length))}</p>` : `<p class="gt-say">${esc(c.hint)}</p>`;
  const fams = [...(c.fams || [])], known = new Set(fams.map(f => f.k)), famOf = i => known.has(i.fam) ? i.fam : '';
  if (all.some(i => !known.has(i.fam))) fams.push({ k: '', name: fams.length ? 'أخرى' : '' });
  const card = i => { const off = !(i.n > 0) && !i.on, ct = off ? esc(i.why || '') : i.n != null ? esc(c.count(i.n)).replace(/^[\d,]+/, '<b>$&</b>') : '';
    return `<button type="button" class="gt-card${off ? ' gt-off' : ''}" data-key="${esc(i.k)}" aria-pressed="${!!i.on}"${off ? ' aria-disabled="true"' : ''} style="--gh:${hue(i)}"><span class="gt-nm"><b>${esc(i.name)}</b>${i.en && i.en !== i.name ? `<bdi dir="ltr">${esc(i.en)}</bdi>` : ''}</span>${i.about ? `<span class="gt-ab">${esc(i.about)}</span>` : ''}<span class="gt-ct">${ct}</span>${!off && i.thumbs?.length ? `<span class="gt-fan" aria-hidden="true">${i.thumbs.slice(0, 3).map(u => `<img loading="lazy" decoding="async" alt="" src="${esc(u)}">`).join('')}</span>` : ''}<i class="gt-ck" aria-hidden="true">${IC.check}</i></button>`; };
  d.querySelector('.gt-body').innerHTML = fams.map(f => { const its = all.filter(i => famOf(i) === f.k && (!q || hit(i, q))).sort((a, b) => (b.n > 0 || b.on) - (a.n > 0 || a.on) || byN(a, b)); if (!its.length) return '';
    return `<section class="gt-fam">${f.name ? `<h3>${esc(f.name)}<small>${num(its.filter(i => i.n > 0).length)}</small></h3>${f.about ? `<p>${esc(f.about)}</p>` : ''}` : ''}<div class="gt-grid">${its.map(card).join('')}</div></section>`; }).join('')
    || `<p class="gt-none">لا ${esc(c.noun)} بهذا الاسم</p>`; }

// ---------- الشكل: مشترك بين البوابات بألوانها وخطوطها، ولكل بوابة لمستها (gt-anime، gt-films، gt-games، gt-fate)
const CSS_ = `
.gt-ic{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.gt-ic .gt-f{fill:currentColor;stroke:none}
.gt-rail{display:flex;align-items:center;gap:8px;min-width:0}.gt-rail>:not(.gt-lb){flex:1 1 auto;min-width:0}
button.gt-lb{--s:var(--gt-h,40px);flex:none;position:relative;display:grid;place-items:center;width:var(--s);height:var(--s);min-width:0;min-height:0;padding:0;margin:0;border-radius:50%;border:1px solid var(--gt-lb-line,rgba(255,255,255,.24));background:var(--gt-lb-bg,rgba(10,12,30,.6));color:var(--gt-lb-ink,var(--ink,#fff));box-shadow:none;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:border-color .2s ease,background-color .2s ease,color .2s ease,transform .15s ease}
button.gt-lb .gt-ic{width:19px;height:19px}
button.gt-lb b{position:absolute;top:-4px;inset-inline-end:-4px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;font:700 .68rem/19px var(--body,inherit);text-align:center;background:var(--gt-a,var(--acc,var(--c1,#7fd4ff)));color:var(--gt-on,#0b0b0b);box-shadow:0 0 0 2px rgba(0,0,0,.55)}
button.gt-lb[aria-expanded=true]{background:var(--gt-a,var(--acc,var(--c1,#7fd4ff)));color:var(--gt-on,#0b0b0b);border-color:transparent}
@media (hover:hover){button.gt-lb:hover{border-color:var(--gt-a,var(--acc,var(--c1,#7fd4ff)));color:var(--ink,#fff)}}
button.gt-lb:active{transform:scale(.94)}
button.gt-gb{display:inline-flex;align-items:center;gap:6px;min-height:40px;min-width:0;margin:0;padding:0 2px;border:0;border-radius:8px;background:none;box-shadow:none;color:var(--gt-gb-ink,var(--gt-a,var(--acc,var(--c1,#7fd4ff))));font:inherit;font-size:.8rem;font-weight:600;line-height:1.2;white-space:nowrap;cursor:pointer}
button.gt-gb .gt-ic{width:17px;height:17px}
@media (hover:hover){button.gt-gb:hover span{text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}}
dialog.gt-d{--gt-acc:var(--gt-a,var(--acc,var(--c1,#7fd4ff)));--gt-bgc:var(--gt-b,var(--bg2,var(--bg,#14162e)));--gt-ink:var(--ink,#f4f1ea);--gt-dim:var(--dim,#bfc3d9);--gt-mute:var(--mute,#8d93b3);--gt-ln:var(--line,var(--hair,rgba(255,255,255,.14)));--gt-sat:76%;
  position:fixed;border:0;padding:0;margin:auto;max-width:none;max-height:none;color:var(--gt-ink);background:var(--gt-bgc);font-family:var(--body,inherit);line-height:1.5;overflow:hidden;overscroll-behavior:contain}
dialog.gt-d[open]{display:flex;flex-direction:column}
dialog.gt-d button{font:inherit;color:inherit;cursor:pointer;min-width:0;box-shadow:none;letter-spacing:normal;text-transform:none}
dialog.gt-d .gt-ic{width:18px;height:18px}
dialog.gt-d :focus-visible{outline:2px solid var(--gt-acc);outline-offset:2px}
dialog.gt-d .gt-x{flex:none;width:40px;height:40px;min-height:0;padding:0;margin:0;display:grid;place-items:center;border-radius:50%;border:1px solid var(--gt-ln);background:rgba(255,255,255,.04);color:var(--gt-dim)}
@media (hover:hover){dialog.gt-d .gt-x:hover{color:var(--gt-ink);border-color:var(--gt-ink)}}
.gt-s{display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;border:1px solid var(--gt-ln);background:rgba(255,255,255,.045);color:var(--gt-mute);cursor:text}
.gt-s:focus-within{border-color:var(--gt-acc)}
.gt-s input{flex:1;min-width:0;height:42px;padding:0;border:0;outline:0;background:none;color:var(--gt-ink);font:inherit;font-size:.9rem}
.gt-s input::placeholder{color:var(--gt-mute)}.gt-s input::-webkit-search-cancel-button{-webkit-appearance:none;display:none}
.gt-none{padding:18px 10px;color:var(--gt-dim);font-size:.86rem;line-height:1.7;text-align:center}
dialog.gt-l{width:min(360px,calc(100vw - 24px));max-height:min(72vh,580px);border-radius:18px;border:1px solid color-mix(in srgb,var(--gt-acc) 30%,var(--gt-ln));box-shadow:0 30px 80px -26px #000,inset 0 1px 0 rgba(255,255,255,.05)}
dialog.gt-l::backdrop{background:rgba(0,0,0,.28)}
dialog.gt-l[open]{animation:gt-drop .18s ease-out}
@keyframes gt-drop{from{opacity:0;transform:translateY(-6px)}}
.gt-lh{flex:none;display:flex;align-items:flex-start;gap:10px;padding:14px 16px 10px 12px}
.gt-lh>div{flex:1;min-width:0;display:grid;gap:2px;padding-top:3px}.gt-lh b{font-size:1.02rem}.gt-lh small{font-size:.74rem;line-height:1.45;color:var(--gt-mute)}
.gt-q:not(:empty){flex:none;padding:0 12px 8px}
.gt-rows{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 8px 10px;display:flex;flex-direction:column;gap:2px;scrollbar-width:thin}
dialog.gt-d .gt-row{flex:none;display:flex;align-items:center;gap:10px;width:100%;min-height:46px;margin:0;padding:0 12px;border:0;border-radius:11px;text-align:start;font-size:.9rem;font-weight:600;background:linear-gradient(to left,hsl(var(--gh,220) var(--gt-sat) 66% / .8),hsl(var(--gh,220) var(--gt-sat) 66% / .3)) right bottom 5px/var(--w,0%) 2px no-repeat content-box border-box;transition:background-color .15s ease}
@media (hover:hover){dialog.gt-d .gt-row:hover{background-color:rgba(255,255,255,.055)}}
dialog.gt-d .gt-row[aria-pressed=true]{background-color:hsl(var(--gh,220) var(--gt-sat) 64% / .12);box-shadow:inset 0 0 0 1.5px hsl(var(--gh,220) var(--gt-sat) 68% / .9)}
dialog.gt-d .gt-row.gt-any[aria-pressed=true]{background-color:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1.5px var(--gt-ink)}
.gt-dot{flex:none;width:20px;height:20px;display:grid;place-items:center;border-radius:50%}
.gt-dot::before{content:"";width:9px;height:9px;border-radius:50%;background:hsl(var(--gh,220) var(--gt-sat) 68%);box-shadow:0 0 0 3px hsl(var(--gh,220) var(--gt-sat) 68% / .2)}
.gt-any .gt-dot::before{background:transparent;box-shadow:inset 0 0 0 1.5px var(--gt-dim)}
dialog.gt-d .gt-dot .gt-ic{display:none;width:13px;height:13px;stroke-width:3}
.gt-row[aria-pressed=true] .gt-dot{background:hsl(var(--gh,220) var(--gt-sat) 70%);color:#0b0d26}.gt-row.gt-any[aria-pressed=true] .gt-dot{background:var(--gt-ink)}
.gt-row[aria-pressed=true] .gt-dot::before{content:none}dialog.gt-d .gt-row[aria-pressed=true] .gt-dot .gt-ic{display:block}
.gt-rn{flex:1;min-width:0;display:flex;align-items:baseline;gap:8px;overflow:hidden;white-space:nowrap}
.gt-rn bdi{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:.74rem;font-weight:400;color:var(--gt-mute)}
.gt-row>b{flex:none;font-size:.8rem;font-weight:400;color:var(--gt-dim);font-variant-numeric:tabular-nums}
dialog.gt-d .gt-more{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;margin:0;padding:0 14px;border:0;border-top:1px solid var(--gt-ln);border-radius:0;background:color-mix(in srgb,var(--gt-acc) 9%,transparent);color:var(--gt-acc);font-weight:700;font-size:.88rem}
@media (hover:hover){dialog.gt-d .gt-more:hover{background:color-mix(in srgb,var(--gt-acc) 16%,transparent)}}
@media (max-width:560px){dialog.gt-l{inset:auto 0 0 0;width:100%;max-height:min(80dvh,680px);margin:0;border-radius:22px 22px 0 0;border-width:1px 0 0;padding-bottom:env(safe-area-inset-bottom)}
  dialog.gt-l::backdrop{background:rgba(0,0,0,.55)}dialog.gt-l[open]{animation:gt-up .24s cubic-bezier(.2,.8,.2,1)}
  .gt-lh{position:relative;padding-top:24px}.gt-lh::before{content:"";position:absolute;top:9px;left:50%;width:42px;height:4px;margin-left:-21px;border-radius:2px;background:var(--gt-ln)}}
@keyframes gt-up{from{transform:translateY(100%)}}
dialog.gt-g{width:min(1120px,calc(100vw - 32px));height:min(90dvh,940px);border-radius:24px;border:1px solid color-mix(in srgb,var(--gt-acc) 26%,var(--gt-ln));box-shadow:0 40px 100px -30px #000}
dialog.gt-g::backdrop{background:rgba(2,3,10,.74);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
dialog.gt-g[open]{animation:gt-rise .26s cubic-bezier(.2,.8,.2,1)}
@keyframes gt-rise{from{opacity:0;transform:translateY(14px) scale(.985)}}
.gt-gh{flex:none;position:relative;isolation:isolate;display:flex;align-items:flex-start;gap:12px;padding:22px 24px 14px}
.gt-gh>div{flex:1;min-width:0;display:grid;gap:4px}
.gt-gh h2{font-family:var(--display,inherit);font-weight:700;font-size:clamp(1.6rem,3.6vw,2.3rem);line-height:1.15;outline:0}
.gt-gn{font-size:.82rem;color:var(--gt-dim)}.gt-gn b{color:var(--gt-ink);font-variant-numeric:tabular-nums}
.gt-bar{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:0 24px 14px;border-bottom:1px solid var(--gt-ln)}
.gt-bar .gt-s{flex:1 1 240px;max-width:380px}
.gt-sel{flex:999 1 300px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;min-height:42px}
.gt-toks{display:flex;flex-wrap:wrap;gap:6px}
dialog.gt-d .gt-tok{display:inline-flex;align-items:center;gap:6px;min-height:40px;margin:0;padding:0 12px 0 10px;border:0;border-radius:999px;background:hsl(var(--gh,220) var(--gt-sat) 72%);color:#0b0d26;font-weight:700;font-size:.82rem}
dialog.gt-d .gt-tok .gt-ic{width:14px;height:14px;stroke-width:2.6}
dialog.gt-d .gt-tok.gt-clr{padding:0 14px;background:none;color:var(--gt-dim);box-shadow:inset 0 0 0 1px var(--gt-ln)}
.gt-say{font-size:.84rem;line-height:1.55;color:var(--gt-dim)}
.gt-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 24px 30px;scrollbar-width:thin}
.gt-fam h3{display:flex;align-items:center;gap:10px;margin:18px 0 2px;font-family:var(--display,inherit);font-weight:700;font-size:1.2rem;line-height:1.3}
.gt-fam h3 small{font:600 .74rem/1 var(--body,inherit);padding:4px 8px;border-radius:999px;background:rgba(255,255,255,.07);color:var(--gt-dim);font-variant-numeric:tabular-nums}
.gt-fam h3::after{content:"";flex:1;height:1px;background:linear-gradient(to left,var(--gt-ln),transparent)}
.gt-fam>p{margin:0 0 12px;font-size:.8rem;color:var(--gt-mute)}
.gt-fam:first-child h3{margin-top:12px}.gt-fam>.gt-grid:first-child{margin-top:16px}
.gt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(214px,1fr));gap:10px}
dialog.gt-d .gt-card{position:relative;display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto 1fr auto;align-items:start;gap:6px 10px;min-height:150px;margin:0;padding:14px 14px 12px;border-radius:16px;text-align:start;font-weight:400;
  border:1px solid color-mix(in srgb,hsl(var(--gh) 70% 62%) 26%,var(--gt-ln));background:radial-gradient(130% 100% at 100% 0%,hsl(var(--gh) var(--gt-sat) 55% / .22),transparent 62%),color-mix(in srgb,var(--gt-bgc) 72%,#000);
  transition:border-color .2s ease,box-shadow .2s ease,transform .2s ease}
.gt-card .gt-nm{grid-column:1/-1;display:grid;gap:1px;padding-inline-end:30px}
.gt-card .gt-nm b{font-size:1.04rem;line-height:1.35;font-weight:700}.gt-card .gt-nm bdi{font-size:.72rem;color:var(--gt-mute);text-align:start}
.gt-card .gt-ab{grid-column:1/-1;font-size:.78rem;line-height:1.6;color:var(--gt-dim)}
.gt-card .gt-ct{grid-column:1;grid-row:3;align-self:end;font-size:.78rem;line-height:1.5;color:var(--gt-mute)}
.gt-card .gt-ct b{font-size:1.15rem;font-weight:700;color:hsl(var(--gh) 88% 78%);font-variant-numeric:tabular-nums}
.gt-fan{grid-column:2;grid-row:3;align-self:end;position:relative;width:64px;height:50px;pointer-events:none}
.gt-fan img{position:absolute;bottom:0;width:30px;height:44px;object-fit:cover;border-radius:5px;border:1px solid rgba(255,255,255,.3);box-shadow:0 6px 14px -6px #000;background:color-mix(in srgb,var(--gt-bgc) 60%,#fff 6%);transform-origin:50% 100%}
.gt-fan img:nth-child(1){left:0;transform:rotate(-12deg)}.gt-fan img:nth-child(2){left:17px;bottom:4px;z-index:2}.gt-fan img:nth-child(3){left:34px;transform:rotate(12deg);z-index:1}
.gt-ck{position:absolute;top:12px;inset-inline-end:12px;width:26px;height:26px;display:grid;place-items:center;border-radius:50%;background:hsl(var(--gh) var(--gt-sat) 70%);color:#0b0d26;opacity:0;transform:scale(.5);transition:opacity .18s ease,transform .18s ease}
dialog.gt-d .gt-ck .gt-ic{width:15px;height:15px;stroke-width:3}
dialog.gt-d .gt-card[aria-pressed=true]{border-color:hsl(var(--gh) var(--gt-sat) 68%);box-shadow:0 0 0 1px hsl(var(--gh) var(--gt-sat) 68%),0 14px 34px -16px hsl(var(--gh) var(--gt-sat) 55% / .8)}
.gt-card[aria-pressed=true] .gt-ck{opacity:1;transform:none}
@media (hover:hover){dialog.gt-d .gt-card:not(.gt-off):hover{transform:translateY(-2px);border-color:hsl(var(--gh) var(--gt-sat) 66% / .75)}}
dialog.gt-d .gt-card.gt-off{cursor:default;border-style:dashed;background:color-mix(in srgb,var(--gt-bgc) 80%,#000)}
.gt-card.gt-off .gt-nm,.gt-card.gt-off .gt-ab{opacity:.6}.gt-card.gt-off .gt-ct{grid-column:1/-1;color:var(--gt-dim)}
.gt-gf{flex:none;display:flex;align-items:center;gap:12px;padding:12px 24px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--gt-ln);background:color-mix(in srgb,var(--gt-bgc) 86%,#000)}
dialog.gt-d .gt-go{min-height:46px;margin:0;padding:0 26px;border:0;border-radius:999px;background:var(--gt-acc);color:var(--gt-on,#0b0b0b);font-weight:700;font-size:.92rem}
@media (max-width:640px){dialog.gt-g{width:100%;height:100dvh;border-radius:0;border:0}
  .gt-gh{padding:18px 16px 12px}.gt-bar{padding:0 16px 12px}.gt-body{padding:2px 16px 26px}.gt-gf{padding-inline:16px}.gt-bar .gt-s{max-width:none}
  .gt-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}dialog.gt-d .gt-card{min-height:146px;padding:12px 11px 11px;border-radius:14px}
  .gt-card .gt-nm b{font-size:.96rem}.gt-card .gt-ab{font-size:.75rem}.gt-fan{width:52px;height:42px}.gt-fan img{width:25px;height:37px}.gt-fan img:nth-child(2){left:13px}.gt-fan img:nth-child(3){left:27px}}
@media (max-width:340px){.gt-grid{grid-template-columns:minmax(0,1fr)}}
@media (prefers-reduced-motion:reduce){dialog.gt-d[open]{animation:none}dialog.gt-d .gt-card,.gt-ck{transition:none}}
/* أنمياتي: سماء الليل ونجومها فوق الدليل، والتصنيفات خرز ملوّن كما في شريطها */
dialog.gt-anime{--gt-bgc:#171a3d}
.gt-anime .gt-gh{background:radial-gradient(1px 1px at 12% 28%,#fff 50%,transparent),radial-gradient(1px 1px at 31% 64%,#fffc 50%,transparent),radial-gradient(1.4px 1.4px at 47% 22%,#fff 50%,transparent),radial-gradient(1px 1px at 63% 52%,#fffa 50%,transparent),radial-gradient(1.2px 1.2px at 78% 18%,#fff 50%,transparent),radial-gradient(1px 1px at 89% 61%,#fffb 50%,transparent),linear-gradient(180deg,#2b2368 0%,#3a2470 55%,rgba(255,111,145,.18) 100%)}
.gt-anime .gt-gh::after{content:"";position:absolute;inset:auto 0 0;height:1px;background:linear-gradient(to left,transparent,rgba(255,196,107,.45),transparent)}
/* الأفلام: شريط فيلم على حافة الدليل، وكل نوع تذكرة سينما بثقبين وخط مقصوص */
dialog.gt-films{--gt-sat:58%}
.gt-films .gt-gh{padding-top:34px;background:linear-gradient(180deg,rgba(255,159,67,.14),transparent)}
.gt-films .gt-gh::before{content:"";position:absolute;inset:0 0 auto;height:18px;background:repeating-linear-gradient(to left,transparent 0 10px,rgba(255,230,190,.16) 10px 22px,transparent 22px 32px) center/100% 8px no-repeat,#0b0805}
dialog.gt-films .gt-card{grid-template-rows:auto 1fr 50px;padding-bottom:10px;border-radius:12px;-webkit-mask:radial-gradient(circle 9px at 0 calc(100% - 63px),transparent 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 9px at 100% calc(100% - 63px),transparent 98%,#000) right/51% 100% no-repeat;mask:radial-gradient(circle 9px at 0 calc(100% - 63px),transparent 98%,#000) left/51% 100% no-repeat,radial-gradient(circle 9px at 100% calc(100% - 63px),transparent 98%,#000) right/51% 100% no-repeat}
dialog.gt-films .gt-card::after{content:"";position:absolute;inset-inline:14px;bottom:63px;border-top:1px dashed rgba(255,226,184,.28);pointer-events:none}
.gt-films .gt-card .gt-ct{align-self:center}
/* الألعاب: عنوان بخط الصالات، وخطوط شاشة قديمة، وكل نوع خرطوشة بزوايا مقصوصة ومؤشر ▶ على المختار */
.gt-games .gt-gh h2{font-size:clamp(2rem,4.6vw,2.9rem);font-weight:600;letter-spacing:.01em;color:var(--au,#ffc94d);text-shadow:0 0 18px rgba(255,201,77,.35)}
.gt-games .gt-gh{background:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px),linear-gradient(180deg,rgba(167,139,255,.18),transparent)}
dialog.gt-games .gt-card{border-radius:0;clip-path:polygon(12px 0,calc(100% - 12px) 0,100% 12px,100% calc(100% - 12px),calc(100% - 12px) 100%,12px 100%,0 calc(100% - 12px),0 12px)}
dialog.gt-games .gt-card[aria-pressed=true]{box-shadow:inset 0 0 0 2px hsl(var(--gh) var(--gt-sat) 68%),inset 0 0 26px -6px hsl(var(--gh) var(--gt-sat) 60% / .7)}
.gt-games .gt-card[aria-pressed=true] .gt-nm b::before{content:"▶";display:inline-block;margin-inline-end:6px;font-size:.7em;color:hsl(var(--gh) var(--gt-sat) 72%);animation:gt-blink 1.1s steps(2,start) infinite}
@keyframes gt-blink{to{visibility:hidden}}
@media (prefers-reduced-motion:reduce){.gt-games .gt-card[aria-pressed=true] .gt-nm b::before{animation:none}}
/* Fate: إطار ذهبي كبطاقات الخدّام، ودائرة سحر خافتة خلف العنوان */
dialog.gt-fate{--gt-bgc:color-mix(in srgb,var(--bg,#14110c) 88%,#000)}
.gt-fate .gt-gh{background:repeating-radial-gradient(circle at 12% -40%,transparent 0 22px,color-mix(in srgb,var(--c1,#e6c27a) 12%,transparent) 22px 23px),linear-gradient(180deg,color-mix(in srgb,var(--c1,#e6c27a) 14%,transparent),transparent)}
dialog.gt-fate .gt-card{border-radius:6px;border-color:color-mix(in srgb,var(--c1,#e6c27a) 34%,transparent);box-shadow:inset 0 0 0 4px rgba(0,0,0,.35),inset 0 0 0 5px color-mix(in srgb,var(--c1,#e6c27a) 16%,transparent)}
dialog.gt-fate .gt-card[aria-pressed=true]{border-color:var(--c1,#e6c27a);box-shadow:inset 0 0 0 4px rgba(0,0,0,.35),inset 0 0 0 5px var(--c1,#e6c27a),0 12px 30px -14px color-mix(in srgb,var(--c1,#e6c27a) 70%,transparent)}
dialog.gt-fate .gt-ck{background:var(--c1,#e6c27a)}
`;
document.head.append(Object.assign(document.createElement('style'), { id: 'gt-css', textContent: CSS_ }));
