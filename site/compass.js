// «التالي لك» (E115): بوصلة في أعلى كل بوابة تدلّك على أول ما لم تشاهده بترتيب الأحداث في العالم أو السلسلة التي أمامك.
// - حلقتها تقدّمك هناك بلون عالمه، وإبرتها تتجه إليه وأنت تمرّر: فوقك أو تحتك، وحين يظهر على الشاشة تستقر معيّناً (◆) كعُقد الخط الزمني.
// - الضغط يوصلك إليه: القريب بتمرير ناعم، والبعيد بخفوت لحظة على طبقة بقدر الشاشة ثم انتقال ثم كشف (لا نمرّ على أقسام لم تُرسم
//   فيتغير الطول تحتنا)، ثم تضيء البوابة ما وصلت إليه.
// - الحركة transform وopacity وحدها (E102). ويُقاس القسم أولاً، ولا يُقاس العمل نفسه إلا وقسمه على الشاشة: قياس عنصر في قسم بعيد
//   يجبر المتصفح على رسم قسمه كله (content-visibility).
// كل بوابة تعطيها ما تشير إليه: { how, k1, p, cap, title, label, el(), sec() } ومنطق «التالي» عندها، فترتيب كل بوابة غير ترتيب الأخرى.
// وما ليس في الصفحة (عالم تُفتح بوابته، أو سلسلة في عرض آخر) بلا el، وإبرته dir: 'fwd' إلى الأمام (يسار الصفحة العربية).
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
@keyframes cp-spin{to{transform:rotate(360deg)}}
@keyframes cp-pulse{from{opacity:.9;transform:scale(.55)}to{opacity:0;transform:scale(1.45)}}
@media (prefers-reduced-motion:reduce){.cp *,.cp-d::after{transition:none!important;animation:none!important}}`;
let styled = false;
const html = () => `<span class="cp-d" aria-hidden="true"><svg class="cp-r" viewBox="0 0 36 36"><circle class="t" cx="18" cy="18" r="${R}"/><circle class="v" cx="18" cy="18" r="${R}" stroke-dasharray="0 ${C.toFixed(1)}"/></svg>
<span class="cp-s"><svg class="cp-n" viewBox="0 0 24 24"><path class="h" d="M12 2.5l3.6 9.5H8.4z"/><path class="l" d="M8.4 12h7.2L12 21.5z"/></svg><svg class="cp-k" viewBox="0 0 24 24"><path d="M6 12.5l4 4L18 8"/></svg></span></span><span class="cp-t"><small></small><b dir="auto"></b></span>`;

// btn: الزر في مكانه. scroller: ما يُمرَّر (النافذة أو نافذة داخلها). inset(): أسفل الشريط اللاصق، فما تحته وحده «على الشاشة»
export function compass(btn, { scroller = window, inset = () => 0 } = {}) {
  if (!styled) { styled = true; document.head.insertAdjacentHTML('beforeend', `<style id="cp-css">${CSS}</style>`); }
  btn.classList.add('cp'); btn.innerHTML = html();
  const val = btn.querySelector('.v'), cap = btn.querySelector('small'), ttl = btn.querySelector('b');
  let cur = null, raf = 0, dir = '';
  const box = () => { if (scroller === window) return { top: inset(), bottom: innerHeight }; const r = scroller.getBoundingClientRect(); return { top: r.top + inset(), bottom: r.bottom }; };
  function point() { raf = 0; let d = ''; if (!cur?.el) return;   // ما ليس في الصفحة إبرته ثابتة (dir)
    { const v = box(), s = cur.sec?.(), rs = s?.getBoundingClientRect();
      if (rs && rs.bottom <= v.top) d = 'up'; else if (rs && rs.top >= v.bottom) d = 'down';
      else { const e = cur.el(), r = e?.getBoundingClientRect(); d = !r || (!r.width && !r.height) ? '' : r.bottom <= v.top + 12 ? 'up' : r.top >= v.bottom - 12 ? 'down' : 'here'; } }
    if (d !== dir) { dir = d; if (d) btn.dataset.dir = d; else delete btn.dataset.dir; } }
  const later = () => { if (!raf) raf = requestAnimationFrame(point); };
  scroller.addEventListener('scroll', later, { passive: true }); addEventListener('resize', later, { passive: true });
  return {
    get cur() { return cur; },
    point: later,
    // a: ما تشير إليه، أو null فيختفي الزر. el() وsec() تُستدعيان عند الحاجة فقط (العنصر قد يُرسم من جديد)
    set(a) { cur = a; btn.hidden = !a; if (!a) return;
      btn.style.setProperty('--k1', a.k1 || 'currentColor'); btn.dataset.how = a.how;
      val.setAttribute('stroke-dasharray', `${(C * Math.max(0, Math.min(1, a.p || 0))).toFixed(1)} ${C.toFixed(1)}`);
      if (cap.textContent !== a.cap) cap.textContent = a.cap; if (ttl.textContent !== (a.title || '')) ttl.textContent = a.title || '';
      btn.setAttribute('aria-label', a.label); btn.title = a.label;
      if (!a.el) { dir = a.dir || ''; if (dir) btn.dataset.dir = dir; else delete btn.dataset.dir; } else later(); },
    spin() { btn.classList.remove('go'); void btn.offsetWidth; btn.classList.add('go'); setTimeout(() => btn.classList.remove('go'), 700); },
  };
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
