// شاشة الدخول إلى البوابات (E100، E102): مشهد لكل عالم (رسمه وحركاته في veil.css).
// - في القاعة (وفي «أنمياتي» إلى Fate): enter() يفتح البوابة قرصاً بلون عالمها يكبر من الباب نفسه وعليه اسمه، وننتقل وهو يكبر
//   (لا ننتظر انتهاءه)، ونترك للبوابة وقت الضغطة فتكمل حركات مشهدها من حيث وصلت.
// - في البوابة: سطر في رأس الصفحة يُظهر الستار نفسه من أول رسم (index.html)، وlift() يرفعه بحركة عالمه بعد أن تُرسم أعمالها تحته.
// - speculate(): يطلب من المتصفح تجهيز البوابة في الخلفية حين تلمس بابها (Chrome؛ ولا أثر له في غيره)، فتُفتح فوراً.
//   الصفحة المجهَّزة لا تبدأ المزامنة ولا ربط الحسابات حتى تُفتح فعلاً (awake).
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// عدد عناصر الحركة في كل مشهد (البرق والمطر، نقاط الطباعة وهالة السحر وموجته وشرره، النجوم والهلال والشهاب، ضوء القمر وظل الغصن والثلج…)،
// وقطع الكشف المرسومة سلفاً (نصفا دي سي، وشظايا مارفل، ودفّتا باب «دراماتي»)، وهي نفسها في ستار كل بوابة (veilHTML)
export const FX = { dc: 2, marvel: 4, anime: 7, films: 8, games: 7, fate: 9, drama: 9 }, PC = { dc: 2, marvel: 5, drama: 2 };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const inner = (t, s) => `<div class="v-in"><strong class="v-t" data-t="${esc(t)}">${esc(t)}</strong><bdi class="v-s" dir="ltr">${esc(s)}</bdi><span class="v-p"><i></i></span></div>`;
export const veilHTML = (w, t, s) => `<div class="v-sc"><i class="v-sky">${'<i class="v-pc"></i>'.repeat(PC[w] || 0)}</i><i class="v-fx">${'<i></i>'.repeat(FX[w] || 0)}</i>${inner(t, s)}</div>`;

// ما يُفعل حين تُفتح الصفحة فعلاً: فوراً، أو بعد أن تُعرض إن كانت مجهَّزة في الخلفية
export const awake = fn => document.prerendering ? document.addEventListener('prerenderingchange', () => fn(), { once: true }) : fn();

// تجهيز الصفحات التي تفتحها هذه الروابط لحظة الضغط (mousedown أو لمس الإصبع)، لا عند مرور المؤشر: الصفحة المجهَّزة تشارك الحالية
// خيطها الرئيسي فتتعثر حركتها وهي تُجهَّز (E102). على الكمبيوتر تُجهَّز كاملة (prerender)، وعلى اللمس تُطلب صفحتها وحدها (prefetch)،
// وما تحتاجه البوابة بعد صفحتها محفوظ في المتصفح (netlify.toml)
export function speculate(where) {
  if (!HTMLScriptElement.supports?.('speculationrules')) return;
  const s = document.createElement('script'); s.type = 'speculationrules';
  s.textContent = JSON.stringify({ [matchMedia('(hover: hover)').matches ? 'prerender' : 'prefetch']: [{ source: 'document', where: { selector_matches: where }, eagerness: 'conservative' }] });
  document.head.append(s);
}

// الدخول: قرص بلون العالم بقدر الباب في مكانه يكبر حتى يغطي الشاشة (طبقة صغيرة تُكبَّر على كرت الشاشة، لا مشهد يُرسم لحظة الضغطة)،
// وعليه اسم العالم وتقدمه حيث يكونان في البوابة، فتبدأ البوابة باللون نفسه ويطلع مشهدها منه. وننتقل والقرص يكبر (لا ننتظر انتهاءه)
export function enter(from, w, title, sub, href = from.href) {
  try { sessionStorage.setItem('portal', JSON.stringify({ g: w, t: Date.now() })); } catch {}
  if (calm.matches) { location.href = href; return; }
  const r = from.getBoundingClientRect(), W = innerWidth, H = innerHeight, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 30, r0 = Math.max(24, Math.min(r.width, r.height) / 2);
  const gate = document.createElement('div'); gate.className = 'v-gate'; gate.dataset.w = w; gate.setAttribute('aria-hidden', 'true');
  gate.innerHTML = `<i class="v-iris"></i>${inner(title, sub)}`;
  document.body.append(gate); addEventListener('pageshow', () => gate.remove(), { once: true });   // الرجوع بزر المتصفح يعيد الصفحة كما تُركت: بلا القرص
  // الغطاء مثبت بإطار التخطيط، وقد يزيح عن إطار العرض على الجوال (صفحة أعرض قليلاً من الشاشة)، فيُقاس موضعه ويُطرح
  const o = gate.getBoundingClientRect();
  gate.firstChild.style.cssText = `left:${Math.round(cx - o.left - r0)}px;top:${Math.round(cy - o.top - r0)}px;width:${Math.round(2 * r0)}px;height:${Math.round(2 * r0)}px`;
  gate.firstChild.animate({ transform: ['scale(.55)', `scale(${(R / r0).toFixed(3)})`] }, { duration: 440, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
  setTimeout(() => { location.href = href; }, 300);
}

// خطوط تمتد من نقطة (خط ضربة دي سي، وشقوق مارفل): بأطوالها وزواياها من مقاس الشاشة، وتتحرك بـtransform وحده (v-cut في veil.css)
const cuts = (v, lines) => v.insertAdjacentHTML('beforeend', lines.map(([x, y, len, a, from]) => `<i class="v-cut" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(len)}px;--a:${a.toFixed(4)}rad${from ? `;margin-left:${-Math.round(len)}px` : ''}"></i>`).join(''));
function strike(v) {
  const W = v.clientWidth, H = v.clientHeight;
  // دي سي: الضربة من الطرف الأيمن عند 45% من الارتفاع إلى الأيسر عند 57% (حد النصفين في veil.css)، تُرسم من اليمين
  if (v.dataset.w === 'dc') { const dx = W, dy = .12 * H; cuts(v, [[W, .45 * H, Math.hypot(dx, dy), -Math.atan2(dy, dx), true]]); }
  // مارفل: شقوق من قلب المشهد (50%، 46%) إلى حدود الشظايا، وموجة صدمة
  if (v.dataset.w === 'marvel') { const cx = .5 * W, cy = .46 * H;
    cuts(v, [[.22, 0], [1, .1], [1, .82], [.3, 1], [0, .62]].map(([x, y]) => { const dx = x * W - cx, dy = y * H - cy; return [cx, cy, Math.hypot(dx, dy), Math.atan2(dy, dx)]; }));
    v.insertAdjacentHTML('beforeend', '<i class="v-shock"></i>'); }
}

// رفع الستار بعد أن تُرسم الصفحة تحته: حركة العالم، ويُزال بعد مدتها
export function lift() {
  const v = document.getElementById('veil'); if (!v || v.hidden || v.dataset.out) return; v.dataset.out = '1';
  const go = () => {
    try { sessionStorage.removeItem('portal'); } catch {}
    if (calm.matches) { v.remove(); return; }
    // إطاران ثم مهلة قصيرة: يُرسم أول ما تحت الستار من الصفحة قبل أن ينكشف، فلا يُرى نصفه مرسوماً ولا تتعثر الحركة برسمه
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      strike(v);
      v.classList.add('lift');
      const ms = parseFloat(getComputedStyle(v).getPropertyValue('--out')) || 900;
      setTimeout(() => v.remove(), ms + 60);
    }, 80)));
  };
  awake(go);
}
