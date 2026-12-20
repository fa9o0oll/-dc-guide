// «التالي لك» (E115): بوصلة في أعلى كل بوابة تدلّك على أول ما لم تشاهده بترتيب الأحداث في العالم أو السلسلة التي أمامك.
// - حلقتها تقدّمك هناك بلون عالمه، وإبرتها تتجه إليه وأنت تمرّر: فوقك أو تحتك، وحين يظهر على الشاشة تستقر معيّناً (◆) كعُقد الخط الزمني.
// - الضغط يوصلك إليه: القريب بتمرير ناعم، والبعيد بخفوت لحظة على طبقة بقدر الشاشة ثم انتقال ثم كشف (لا نمرّ على أقسام لم تُرسم
//   فيتغير الطول تحتنا)، ثم تضيء البوابة ما وصلت إليه.
// - الحركة transform وopacity وحدها (E102). ويُقاس القسم أولاً، ولا يُقاس العمل نفسه إلا وقسمه على الشاشة: قياس عنصر في قسم بعيد
//   يجبر المتصفح على رسم قسمه كله (content-visibility).
// كل بوابة تعطيها ما تشير إليه: { how, k1, p, cap, title, label, el(), sec() } ومنطق «التالي» عندها، فترتيب كل بوابة غير ترتيب الأخرى.
// وما ليس في الصفحة (عالم تُفتح بوابته، أو سلسلة في عرض آخر) بلا el، وإبرته dir: 'fwd' إلى الأمام (يسار الصفحة العربية).
// المحطات (E125، صاحب الموقع: «لو ضغطته اقين يوديني للي بعده .. ويصير فيه زر يوديني للي قبله»): الضغطة الأولى إلى أول ما لم تشاهده،
// وكل ضغطة بعدها إلى ما يليه كأنك تجاوزت ما قبله، ولا يُحفظ شيء ولا يتغير السجل ولا علامة «التالي لك». على القرص رقم المحطة التي تأخذك
// إليها الضغطة يتدحرج كعدّاد، وكلمتها «بعده»، والإبرة تتأرجح كإبرة حقيقية حين تنتقل. وزر «السابق» يخرج بجانبها في حلقة متقطعة (درب مشيته)
// برقم المحطة التي قبلها فيعيدك إليها، وبعد آخر محطة «من الأول». والجولة لعالمها أو سلسلتها: إن مررت بغيره عادت حين ترجع إليه، وتنتهي بعشر
// دقائق بلا ضغط أو بإعادة التحميل، وضغطة في عالم آخر تبدأ جولته. والزر لا يزيح القرص من تحت إصبعك حين يظهر (bk: قبله أو بعده بحسب الشريط).
// كل بوابة تعطي show() دالة make(vs, base): ما تشير إليه البوصلة لو كان ما في vs (مفاتيح المحطات) قد شوهد، وbase الأول نفسه فيبقى سياقه؛
// وفيما تعيده key (هوية المحطة) وctx (سياقها: عالم، سلسلة…) وwhere («في …» للتسمية). والوصول من الضغط ومن «السابق» يمرّ بـgo() فلا يتداخل.
const R = 15, C = 2 * Math.PI * R;
const CSS = `.cp{position:relative;display:inline-flex;align-items:center;gap:10px;flex:none;min-height:44px;margin:0;padding:4px 12px;border:0;border-radius:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cp[hidden]{display:none}
.cp-d{position:relative;flex:none;width:36px;height:36px}
.cp-d>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.cp-r{transform:rotate(-90deg)}
.cp-r circle{fill:none;stroke-width:2.6}
.cp-r .t{stroke:color-mix(in srgb,currentColor 18%,transparent)}
.cp-r .v{stroke:var(--k1,currentColor);stroke-linecap:round;transition:stroke-dasharray .8s cubic-bezier(.2,.8,.2,1)}
.cp-s{position:absolute;inset:7px}
.cp.go .cp-s{animation:cp-spin .65s cubic-bezier(.55,0,.2,1)}
.cp-n,.cp-k{position:absolute;inset:0;width:100%;height:100%;transition:transform .55s cubic-bezier(.3,1.35,.45,1),opacity .3s}
.cp-n .h{fill:var(--k1,currentColor)}
.cp-n .l{fill:color-mix(in srgb,currentColor 40%,transparent);transition:fill .35s}
.cp-k{opacity:0;transform:scale(.3);fill:none;stroke:var(--k1,currentColor);stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.cp[data-dir=down] .cp-n{transform:rotate(180deg)}
.cp[data-dir=fwd] .cp-n{transform:rotate(-90deg)}
.cp[data-dir=here] .cp-n{transform:scale(1.45,.56)}
.cp[data-dir=here] .cp-n .l{fill:var(--k1,currentColor)}
.cp[data-dir=here] .cp-d::after{content:"";position:absolute;inset:4px;border-radius:50%;border:2px solid var(--k1,currentColor);opacity:0;animation:cp-pulse 1.5s ease-out 2}
.cp[data-how=done] .cp-n{opacity:0;transform:scale(.3)}
.cp[data-how=done] .cp-k{opacity:1;transform:none}
.cp-t{display:grid;min-width:0;line-height:1.25}
.cp-t small{font-size:.72rem;font-weight:700;color:var(--k1,currentColor);white-space:nowrap}
.cp-t b{font-size:.86rem;font-weight:600;max-width:15em;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.cp-veil{position:fixed;inset:0;z-index:90;pointer-events:none;background:var(--cp-bg,#0b0d12);opacity:0;will-change:opacity}
.cp-o{position:absolute;z-index:1;inset-block-end:-5px;inset-inline-end:-7px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--k1,currentColor);color:#0b0b0b;font:800 11px/18px system-ui,sans-serif;font-variant-numeric:tabular-nums;text-align:center;overflow:hidden;pointer-events:none;opacity:0;transform:scale(.3);transition:opacity .2s,transform .45s cubic-bezier(.3,1.5,.45,1)}
.cp.tour .cp-o{opacity:1;transform:none}
.cp-o>span{display:block}
.cp-o i{display:block;height:18px;font-style:normal}
.cp-o svg{display:block;width:12px;height:18px;margin:auto;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.cp.sw .cp-s{animation:cp-sw .85s cubic-bezier(.3,.7,.4,1)}
.cp.sb .cp-s{animation:cp-sb .85s cubic-bezier(.3,.7,.4,1)}
.cp-bk{position:relative;flex:none;align-self:center;display:grid;place-items:center;width:40px;height:40px;margin:0;padding:0;border:0;border-radius:50%;background:none;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cp-bk[hidden]{display:none}
.cp-bk>svg{position:absolute;inset:3px;width:34px;height:34px;overflow:visible}
.cp-bk .rg{fill:none;stroke:var(--k1,currentColor);stroke-width:1.8;stroke-dasharray:3.4 3.2;opacity:.8;transition:opacity .2s}
.cp-bk .ar{fill:var(--k1,currentColor)}
.cp-bk b{position:relative;font:800 12px/1 system-ui,sans-serif;font-variant-numeric:tabular-nums}
.cp-bk:not([hidden]){animation:cp-bk .45s cubic-bezier(.3,1.4,.45,1)}
.cp-bk:hover .rg,.cp-bk:focus-visible .rg{opacity:1;stroke-dasharray:none}
.cp-bk:focus-visible{outline:2px solid var(--k1,currentColor);outline-offset:1px}
@keyframes cp-sw{22%{transform:rotate(-40deg)}50%{transform:rotate(20deg)}76%{transform:rotate(-8deg)}}
@keyframes cp-sb{22%{transform:rotate(40deg)}50%{transform:rotate(-20deg)}76%{transform:rotate(8deg)}}
@keyframes cp-bk{from{opacity:0;transform:scale(.35) rotate(-90deg)}}
@keyframes cp-spin{to{transform:rotate(360deg)}}
@keyframes cp-pulse{from{opacity:.9;transform:scale(.55)}to{opacity:0;transform:scale(1.45)}}
@media (prefers-reduced-motion:reduce){.cp *,.cp-d::after,.cp-bk,.cp-bk *{transition:none!important;animation:none!important}}`;
let styled = false;
const html = () => `<span class="cp-d" aria-hidden="true"><svg class="cp-r" viewBox="0 0 36 36"><circle class="t" cx="18" cy="18" r="${R}"/><circle class="v" cx="18" cy="18" r="${R}" stroke-dasharray="0 ${C.toFixed(1)}"/></svg>
<span class="cp-s"><svg class="cp-n" viewBox="0 0 24 24"><path class="h" d="M12 2.5l3.6 9.5H8.4z"/><path class="l" d="M8.4 12h7.2L12 21.5z"/></svg><svg class="cp-k" viewBox="0 0 24 24"><path d="M6 12.5l4 4L18 8"/></svg></span><span class="cp-o"><span></span></span></span><span class="cp-t"><small></small><b dir="auto"></b></span>`;

const IDLE = 10 * 60e3;
// «من الأول» على العدّاد، وزر «السابق»: حلقة متقطعة بسهم إلى الخلف (يمين الصفحة العربية) ورقم المحطة التي قبلك
const LOOP = '<svg viewBox="0 0 12 18"><path d="M9.3 9.2a3.4 3.4 0 1 1-1-2.5"/><path d="M9.5 4.4v2.4H7.1"/></svg>';
const BACK = '<svg viewBox="0 0 34 34" aria-hidden="true"><circle class="rg" cx="17" cy="17" r="14"/><path class="ar" d="M30.2 12.6l5.2 4.4-5.2 4.4z"/></svg><b></b>';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// btn: الزر في مكانه. scroller: ما يُمرَّر (النافذة أو نافذة داخلها). inset(): أسفل الشريط اللاصق، فما تحته وحده «على الشاشة».
// back(): ما يفعله زر «السابق» (بلا back لا زر ولا محطات)، وbk: يوضع قبل البوصلة أو بعدها، حيث لا يدفعها ظهوره. redo(): إعادة الحساب حين تنتهي
// الجولة وحدها. words: كلمات المحطات بلغة البوابة («بعدها» للعبة)
export function compass(btn, { scroller = window, inset = () => 0, back = null, bk = 'before', redo = null, words = {} } = {}) {
  if (!styled) { styled = true; document.head.insertAdjacentHTML('beforeend', `<style id="cp-css">${CSS}</style>`); }
  const W = { after: 'بعده', opt: 'بعده (اختياري)', soon: 'القادم', wrap: 'من الأول', ...words };
  btn.classList.add('cp'); btn.innerHTML = html();
  const val = btn.querySelector('.v'), cap = btn.querySelector('small'), ttl = btn.querySelector('b'), odo = btn.querySelector('.cp-o>span');
  let cur = null, raf = 0, dir = '', tour = null, idleT = 0, shown = 0, busy = false, queued = null, animT = 0;
  const prevB = back ? Object.assign(document.createElement('button'), { type: 'button', className: 'cp-bk', hidden: true, innerHTML: BACK }) : null;
  if (prevB) { btn.insertAdjacentElement(bk === 'after' ? 'afterend' : 'beforebegin', prevB); prevB.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); back(); }); }
  const box = () => { if (scroller === window) return { top: inset(), bottom: innerHeight }; const r = scroller.getBoundingClientRect(); return { top: r.top + inset(), bottom: r.bottom }; };
  function point() { raf = 0; let d = ''; if (!cur?.el) return;   // ما ليس في الصفحة إبرته ثابتة (dir)
    { const v = box(), s = cur.sec?.(), rs = s?.getBoundingClientRect();
      if (rs && rs.bottom <= v.top) d = 'up'; else if (rs && rs.top >= v.bottom) d = 'down';
      else { const e = cur.el(), r = e?.getBoundingClientRect(); d = !r || (!r.width && !r.height) ? '' : r.bottom <= v.top + 12 ? 'up' : r.top >= v.bottom - 12 ? 'down' : 'here'; } }
    if (d !== dir) { dir = d; if (d) btn.dataset.dir = d; else delete btn.dataset.dir; } }
  const later = () => { if (!raf) raf = requestAnimationFrame(point); };
  scroller.addEventListener('scroll', later, { passive: true }); addEventListener('resize', later, { passive: true });
  // حركة القرص: دورة كاملة لأول الجولة، وتأرجح إلى الأمام أو الخلف بين المحطات
  const anim = c => { btn.classList.remove('go', 'sw', 'sb'); void btn.offsetWidth; btn.classList.add(c); clearTimeout(animT); animT = setTimeout(() => btn.classList.remove(c), 900); };
  // العدّاد: الرقم الجديد يدفع القديم صعوداً حين تتقدم، ونزولاً حين ترجع. و-1 «من الأول»
  function roll(n) { const was = shown; if (was === n) return; shown = n; const face = v => v < 0 ? LOOP : String(v);
    if (was <= 0 || n < 0 || calm()) { odo.innerHTML = `<i>${face(n)}</i>`; return; }
    const up = n > was; odo.innerHTML = up ? `<i>${was}</i><i>${n}</i>` : `<i>${n}</i><i>${was}</i>`;
    const an = odo.animate(up ? [{ transform: 'translateY(0)' }, { transform: 'translateY(-18px)' }] : [{ transform: 'translateY(-18px)' }, { transform: 'translateY(0)' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    an.finished.then(() => { if (shown === n) odo.innerHTML = `<i>${n}</i>`; an.cancel(); }, () => {}); }
  const arm = () => { clearTimeout(idleT); idleT = setTimeout(() => { tour = null; redo?.(); }, IDLE + 50); };
  const api = {
    get cur() { return cur; },
    point: later,
    // a: ما تشير إليه، أو null فيختفي الزر. el() وsec() تُستدعيان عند الحاجة فقط (العنصر قد يُرسم من جديد).
    // a.station: رقم المحطة التي تأخذك إليها الضغطة (في جولة)، وa.wrap: «من الأول»
    set(a) { cur = a; btn.hidden = !a; if (!a) { if (prevB) prevB.hidden = true; return; }
      btn.style.setProperty('--k1', a.k1 || 'currentColor'); btn.dataset.how = a.how;
      val.setAttribute('stroke-dasharray', `${(C * Math.max(0, Math.min(1, a.p || 0))).toFixed(1)} ${C.toFixed(1)}`);
      if (cap.textContent !== a.cap) cap.textContent = a.cap; if (ttl.textContent !== (a.title || '')) ttl.textContent = a.title || '';
      btn.setAttribute('aria-label', a.label); btn.title = a.label;
      const on = !!a.station; btn.classList.toggle('tour', on); btn.classList.toggle('wrap', !!a.wrap);
      if (on) roll(a.wrap ? -1 : a.station); else shown = 0;
      if (prevB) { const k = tour?.st.length || 0, p = on && k >= 2 ? tour.st[k - 2] : null; prevB.hidden = !p;
        if (p) { prevB.style.setProperty('--k1', a.k1 || 'currentColor'); prevB.querySelector('b').textContent = k - 1; const l = `السابق، المحطة ${k - 1}: ${p.title}`; prevB.setAttribute('aria-label', l); prevB.title = l; } }
      if (!a.el) { dir = a.dir || ''; if (dir) btn.dataset.dir = dir; else delete btn.dataset.dir; } else later(); },
    // ما تشير إليه بالجولة إن كانت في سياقه: المحطة التالية، وإلا الأول نفسه. يعيد الأول (للعلامات وما يتبعه)
    show(make) { const a = make(null, null);
      if (tour && (Date.now() - tour.t > IDLE || (a?.ctx === tour.ctx && !a.key))) api.end();
      if (!tour || !a?.key || a.ctx !== tour.ctx) { api.set(a); return a; }
      const k = tour.st.length, b = make(new Set(tour.st.map(x => x.key)), a);
      // صارت المحطات كلها مشاهدة أو متجاوزة (أو رجعت عن علامة قبلها): الجولة لا تغيّر شيئاً، فتنتهي ويعود الأول بكلمته
      if (b?.key && b.key === a.key) { api.end(); api.set(a); return a; }
      if (b?.key && b.how !== 'done') { const c = b.how === 'extra' ? W.opt : b.how === 'soon' ? W.soon : W.after;
        api.set({ ...b, station: k + 1, cap: c, label: `${c}، المحطة ${k + 1}${b.where ? ' ' + b.where : ''}: ${b.title}` }); }
      else api.set({ ...a, station: 1, wrap: true, cap: W.wrap, label: `${W.wrap}${a.where ? ' ' + a.where : ''}: ${a.title}` });
      return a; },
    // وصلت إلى a بالضغط: تُضاف محطةً (و«من الأول» أو سياق آخر يبدأ جولة جديدة)
    step(a) { if (!back || !a?.key || !a.ctx) return false;
      if (a.wrap || !tour || tour.ctx !== a.ctx || Date.now() - tour.t > IDLE) tour = { ctx: a.ctx, st: [] };
      const { station, wrap, ...s } = a; if (tour.st.at(-1)?.key !== s.key) tour.st.push(s);
      tour.t = Date.now(); arm(); anim(tour.st.length > 1 ? 'sw' : 'go'); return true; },
    // «السابق»: تُترك المحطة التي أنت فيها، ويعاد ما قبلها لتصل إليه
    prev() { if (!tour || tour.st.length < 2) return null; tour.st.pop(); tour.t = Date.now(); arm(); anim('sb'); return tour.st.at(-1); },
    end() { tour = null; clearTimeout(idleT); },
    get stations() { return tour?.st.length || 0; },
    // وصول واحد في كل مرة: ضغطة أثناء الطريق تنتظر وصوله ثم تمضي (ضغطتان سريعتان محطتان)
    async go(fn) { if (busy) { queued = fn; return; } busy = true; try { await fn(); } finally { busy = false; } if (queued) { const f = queued; queued = null; await api.go(f); } },
    spin() { anim('go'); },
  };
  return api;
}

// الوصول إلى العنصر: القريب (قسمه على الشاشة وهو في حدود شاشتين) بتمرير ناعم، والبعيد بخفوت لحظة ثم انتقال ثم كشف
export async function land(el, { scroller = window, sec = null, reduce = false, bg = '' } = {}) {
  const win = scroller === window, vh = win ? innerHeight : scroller.clientHeight, vt = win ? 0 : scroller.getBoundingClientRect().top;
  const rs = (sec || el).getBoundingClientRect(), shown = rs.bottom > vt - vh && rs.top < vt + vh * 2;
  const near = shown && (r => Math.abs(r.top + r.height / 2 - (vt + vh / 2)) < vh * 1.8)(el.getBoundingClientRect());
  if (reduce) { el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); return; }
  if (near) { el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); await settle(scroller); return; }
  const veil = document.createElement('div'); veil.className = 'cp-veil'; if (bg) veil.style.setProperty('--cp-bg', bg);
  (win ? document.body : scroller.parentElement).append(veil); if (!win) veil.style.position = 'absolute';
  await veil.animate([{ opacity: 0 }, { opacity: .92 }], { duration: 140, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
  await veil.animate([{ opacity: .92 }, { opacity: 0 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).finished.catch(() => {});
  veil.remove();
}
// نهاية التمرير الناعم: scrollend حيث يُدعم، وإلا فحين يثبت الموضع
// (وإن لم يتحرك شيء خلال لحظة فقد كان في مكانه)
function settle(sc) { return new Promise(ok => { const pos = () => sc === window ? scrollY : sc.scrollTop, p0 = pos(); let t = 0, done = false, last = p0, n = 0;
  const end = () => { if (done) return; done = true; clearTimeout(t); sc.removeEventListener('scrollend', end); ok(); };
  if ('onscrollend' in window) { sc.addEventListener('scrollend', end); t = setTimeout(() => { if (pos() === p0) end(); else t = setTimeout(end, 1300); }, 140); return; }
  const tick = () => { const p = pos(); if (p === last && ++n > 3) return end(); if (p !== last) n = 0; last = p; t = setTimeout(tick, 50); }; tick(); }); }
