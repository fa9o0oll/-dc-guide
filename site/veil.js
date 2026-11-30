// شاشة الدخول إلى البوابات (E100): مشهد لكل عالم (رسمه وحركاته في veil.css).
// - في القاعة (وفي «أنمياتي» إلى Fate): enter() يفتح البوابة دائرةً تتسع من الباب نفسه وفيها مشهد العالم، وننتقل وهي تتسع
//   (لا ننتظر انتهاءها)، ونترك للبوابة وقت الضغطة فتكمل المشهد من حيث وصل.
// - في البوابة: سطر في رأس الصفحة يُظهر الستار نفسه من أول رسم (index.html)، وlift() يرفعه بحركة عالمه بعد أن تُرسم أعمالها تحته.
// - speculate(): يطلب من المتصفح تجهيز البوابة في الخلفية حين تلمس بابها (Chrome؛ ولا أثر له في غيره)، فتُفتح فوراً.
//   الصفحة المجهَّزة لا تبدأ المزامنة ولا ربط الحسابات حتى تُفتح فعلاً (awake).
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// عدد عناصر الحركة في كل مشهد (طبقتا المطر، الصفحات، النجوم والهلال والشهاب…)، وهو نفسه في ستار كل بوابة (veilHTML)
export const FX = { dc: 2, marvel: 3, anime: 7, films: 8, games: 7, fate: 9 };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const veilHTML = (w, t, s) => `<div class="v-sc"><i class="v-sky"></i><i class="v-fx">${'<i></i>'.repeat(FX[w] || 0)}</i><div class="v-in"><strong class="v-t" data-t="${esc(t)}">${esc(t)}</strong><bdi class="v-s" dir="ltr">${esc(s)}</bdi><span class="v-p"><i></i></span></div></div>`;

// ما يُفعل حين تُفتح الصفحة فعلاً: فوراً، أو بعد أن تُعرض إن كانت مجهَّزة في الخلفية
export const awake = fn => document.prerendering ? document.addEventListener('prerenderingchange', () => fn(), { once: true }) : fn();

// تجهيز الصفحات التي تفتحها هذه الروابط: على الكمبيوتر حين يقف المؤشر عليها، وعلى اللمس حين يلمسها الإصبع
export function speculate(where) {
  if (!HTMLScriptElement.supports?.('speculationrules')) return;
  const s = document.createElement('script'); s.type = 'speculationrules';
  s.textContent = JSON.stringify({ prerender: [{ source: 'document', where: { selector_matches: where }, eagerness: matchMedia('(hover: hover)').matches ? 'moderate' : 'conservative' }] });
  document.head.append(s);
}

// الدخول: دائرة بمركز الباب ونصف عرضه تتسع حتى أبعد زاوية في الشاشة، يظهر فيها المشهد بمقاس الشاشة نفسه (لا يتحرك ولا يُصغَّر،
// فينتهي حيث تبدأ البوابة)، وحافتها حلقة بلون العالم. والحلقة وحدها في غطاء بمقاس الشاشة يقصّها، فلا يصغّر متصفح الجوال الصفحة
export function enter(from, w, title, sub, href = from.href) {
  try { sessionStorage.setItem('portal', JSON.stringify({ g: w, t: Date.now() })); } catch {}
  if (calm.matches) { location.href = href; return; }
  const r = from.getBoundingClientRect(), W = innerWidth, H = innerHeight, cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
  const R = Math.ceil(Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy))) + 6, r0 = Math.max(28, Math.round(Math.min(r.width, r.height) / 2));
  const gate = document.createElement('div'), v = document.createElement('div'), ring = document.createElement('i');
  gate.className = 'v-gate'; gate.dataset.w = w;
  v.className = 'veil'; v.dataset.w = w; v.setAttribute('aria-hidden', 'true'); v.innerHTML = veilHTML(w, title, sub); v.style.clipPath = `circle(${r0}px at ${cx}px ${cy}px)`;
  ring.className = 'v-ring'; ring.style.cssText = `left:${cx - R}px;top:${cy - R}px;width:${2 * R}px;height:${2 * R}px;transform:scale(${r0 / R})`;
  gate.append(v, ring); document.body.append(gate);
  addEventListener('pageshow', () => gate.remove(), { once: true });   // الرجوع بزر المتصفح يعيد الصفحة من الذاكرة كما تُركت: بلا الدائرة
  const o = { duration: 460, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' };
  v.animate({ clipPath: [`circle(${r0}px at ${cx}px ${cy}px)`, `circle(${R}px at ${cx}px ${cy}px)`] }, o);
  ring.animate({ transform: [`scale(${r0 / R})`, 'none'] }, o);
  v.querySelector('.v-sc').animate({ transform: ['scale(1.1)', 'none'] }, { ...o, duration: 700 });
  setTimeout(() => { location.href = href; }, 270);
}

// نسخ من المشهد بحركاتها في لحظتها نفسها: كل نسخة قطعة منه (قصّها في veil.css) تتحرك وحدها
function pieces(v, n) {
  const a = v.querySelector('.v-sc'), A = a.getAnimations({ subtree: true });
  for (let k = 1; k < n; k++) { const b = a.cloneNode(true); v.append(b); b.getAnimations({ subtree: true }).forEach((x, i) => { if (A[i]) x.currentTime = A[i].currentTime; }); }
}
// دي سي: الضربة تشق المشهد نصفين، والضربة خط على حد الشق
function split(v) {
  pieces(v, 2);
  v.insertAdjacentHTML('beforeend', '<svg class="v-seam" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="100" y1="45" x2="0" y2="57" pathLength="100"/></svg>');
}
// مارفل: ضربة قوة من قلب المشهد تشقه خمس شظايا، وشقوقها خطوط خضراء تنطلق منه، وموجة صدمة. والشرر لا ينقسم: تذروه الضربة
function shatter(v) {
  v.querySelector('.v-fx')?.remove(); pieces(v, 5);
  v.insertAdjacentHTML('beforeend', `<svg class="v-crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[[22, 0], [100, 10], [100, 82], [30, 100], [0, 62]].map(([x, y]) => `<line x1="50" y1="46" x2="${x}" y2="${y}" pathLength="100"/>`).join('')}</svg><i class="v-shock"></i>`);
}

// رفع الستار بعد أن تُرسم الصفحة تحته: إطاران ثم حركة العالم، ويُزال بعد مدتها
export function lift() {
  const v = document.getElementById('veil'); if (!v || v.hidden || v.dataset.out) return; v.dataset.out = '1';
  const go = () => {
    try { sessionStorage.removeItem('portal'); } catch {}
    if (calm.matches) { v.remove(); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (v.dataset.w === 'dc') split(v); else if (v.dataset.w === 'marvel') shatter(v);
      v.classList.add('lift');
      const ms = parseFloat(getComputedStyle(v).getPropertyValue('--out')) || 900;
      setTimeout(() => v.remove(), ms + 60);
    }));
  };
  awake(go);
}
