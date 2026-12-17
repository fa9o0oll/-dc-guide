// تقييمك للفيلم من 5 بأنصاف النجوم كما في Letterboxd (E122، صاحب الموقع: «اذا شاهدت عمل … خلى يسألني كم قيمته من 5 زي ما هو موجود في
// Letterboxd»). يُسأل عنه حين تضغط «شاهدته» على فيلم في دليلَي DC ومارفل وقائمة أفلامي، ويُغيَّر من بطاقته. يُحفظ في السجل
// (rate[المفتاح] = { r: أنصاف النجوم من 1 إلى 10، d: يوم المشاهدة إن اخترت «شاهدته اليوم» }) ويُزامَن بين الأجهزة (v| وy| في sync.js)،
// ويحمله محور الأفلام إلى ملف الاستيراد إلى Letterboxd (عمودا Rating وWatchedDate، letterboxd.com/about/importing-data)، ويعود منه
// ما تقيّمه في يومياتك هناك. نافذة حوارية (showModal) فتعلو بطاقة الفيلم المفتوحة، ويغلقها Esc وإيماءة الرجوع والنقر خارجها.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// يوم المشاهدة بتوقيت الرياض (YYYY-MM-DD)
export const rateDay = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
// «3.5 من 5»
export const rateNum = r => `${r % 2 ? (r / 2).toFixed(1) : r / 2}`;
export const rateSay = r => r ? `${rateNum(r)} من 5` : 'بلا تقييم';
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.95 6.1 6.65.85-4.9 4.65 1.25 6.6L12 17.35 6.05 20.6l1.25-6.6L2.4 9.35l6.65-.85z"/></svg>';
const FIVE = STAR.repeat(5);
// نجوم تقييمك للعرض: الممتلئ منها من اليمين بقدر التقييم
export const rateStars = (r, cls = '') => `<span class="rt-s${cls ? ' ' + cls : ''}" style="--v:${(r || 0) * 10}%" aria-hidden="true"><span class="rt-e">${FIVE}</span><span class="rt-f">${FIVE}</span></span>`;
// زر تقييمك في بطاقة الفيلم: النجوم ورقمها، أو «قيّمه» لما شاهدته ولم تقيّمه
export const rateChip = (r, attrs) => `<button type="button" class="rt-chip" ${attrs} aria-label="${r ? `تقييمك ${rateSay(r)}، غيّره` : 'قيّمه من 5'}">${r ? `<span class="rt-l">تقييمك</span>${rateStars(r)}<bdi dir="ltr" class="rt-n">${rateNum(r)}</bdi>` : `${rateStars(0)}<span class="rt-l">قيّمه</span>`}</button>`;

let D = null, cur = null;
const DAY = 'rate.day', ASK = 'rate.ask';   // آخر اختيار لـ«شاهدته اليوم» على هذا الجهاز، و«اسألني بعد كل «شاهدته»» (0: لا يُسأل وحده، وزر التقييم في البطاقة باقٍ)
const dayOn = () => { try { return localStorage.getItem(DAY) !== '0'; } catch { return true; } };
export const rateAuto = () => { try { return localStorage.getItem(ASK) !== '0'; } catch { return true; } };
function style() { if (document.getElementById('rt-css')) return; const s = document.createElement('style'); s.id = 'rt-css'; s.textContent = `
.rt-s{position:relative;display:inline-flex;direction:rtl;vertical-align:middle;line-height:0;color:var(--rt-c,var(--c1,var(--acc,#e8b84a)))}
.rt-s svg{width:1em;height:1em;flex:none;fill:currentColor}
.rt-e{display:inline-flex;opacity:.22}
.rt-f{position:absolute;inset-block:0;inset-inline-start:0;display:inline-flex;width:var(--v);overflow:hidden}
.rt-chip{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:6px 14px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:.9rem;cursor:pointer}
.rt-chip .rt-s{font-size:1.05rem}.rt-chip .rt-n{font-weight:700}.rt-chip .rt-l{opacity:.8}
.rt-chip:focus-visible{outline:2px solid var(--rt-c,var(--c1,var(--acc,#e8b84a)));outline-offset:2px}
.rt-d{width:min(420px,calc(100vw - 24px));margin:auto auto max(12px,env(safe-area-inset-bottom));padding:20px 20px 16px;border:1px solid rgba(255,255,255,.14);border-radius:18px;background:#16130f;color:#f6f1e7;box-shadow:0 18px 50px rgba(0,0,0,.55)}
.rt-d::backdrop{background:rgba(0,0,0,.55)}
.rt-d h2{margin:0 0 4px;font-size:1.05rem;font-weight:700;line-height:1.5}
.rt-d .rt-sub{margin:0 0 14px;color:#b9b3a8;font-size:.86rem;line-height:1.6}
.rt-in{display:flex;justify-content:center;padding:6px 0;touch-action:none;cursor:pointer;border-radius:12px}
.rt-in .rt-s{font-size:2.6rem}
.rt-in .rt-s svg{width:1.08em;height:1.08em}
.rt-in:focus-visible{outline:2px solid var(--rt-c,var(--c1,var(--acc,#e8b84a)));outline-offset:3px}
.rt-v{display:block;margin:4px 0 12px;text-align:center;font-weight:700;font-size:1rem;min-height:1.5em}
.rt-day{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:.92rem;line-height:1.5;cursor:pointer}
.rt-day input{width:20px;height:20px;flex:none;accent-color:var(--rt-c,var(--c1,var(--acc,#e8b84a)))}
.rt-day small{display:block;color:#b9b3a8;font-size:.8rem}
.rt-auto{margin-top:-6px;font-size:.86rem;color:#d8d2c6}
.rt-b{display:flex;gap:10px}
.rt-b button{flex:1;min-height:46px;border-radius:12px;font:inherit;font-weight:700;cursor:pointer;border:1px solid rgba(255,255,255,.16);background:transparent;color:inherit}
.rt-b .rt-ok{border:0;background:var(--rt-c,var(--c1,var(--acc,#e8b84a)));color:#120d06}
.rt-b button:focus-visible{outline:2px solid #fff;outline-offset:2px}
@media (prefers-reduced-motion:no-preference){.rt-d[open]{animation:rt-up .22s ease-out}@keyframes rt-up{from{transform:translateY(16px);opacity:0}}}`; document.head.append(s); }
style();   // زر التقييم يُرسم في البطاقات قبل أن يُفتح السؤال: هيئته من أول تحميل
function draw() { const r = cur.r, s = D.querySelector('.rt-in'); s.innerHTML = rateStars(r); s.setAttribute('aria-valuenow', String(r / 2)); s.setAttribute('aria-valuetext', rateSay(r)); D.querySelector('.rt-v').textContent = rateSay(r); }
function at(e) { const b = D.querySelector('.rt-in .rt-s').getBoundingClientRect(), f = (b.right - e.clientX) / b.width;   // من اليمين: أول نجمة يمين
  cur.r = Math.max(1, Math.min(10, Math.ceil(f * 10))); draw(); }
function build() { style(); D = document.createElement('dialog'); D.className = 'rt-d'; D.setAttribute('aria-labelledby', 'rt-t');
  D.innerHTML = `<h2 id="rt-t"></h2><p class="rt-sub">انقر النجوم أو اسحب عليها، ونصف النجمة من نصفها.</p>
<div class="rt-in" role="slider" tabindex="0" aria-label="تقييمك من 5" aria-valuemin="0" aria-valuemax="5"></div><output class="rt-v" aria-live="polite"></output>
<label class="rt-day"><input type="checkbox"><span>شاهدته اليوم<small>فيدخل يومياتك في Letterboxd بتاريخ اليوم</small></span></label>
<label class="rt-day rt-auto"><input type="checkbox"><span>اسألني بعد كل «شاهدته»<small>وإن لم تسألني فالتقييم من زره في بطاقة الفيلم</small></span></label>
<div class="rt-b"><button type="button" class="rt-ok">احفظ</button><button type="button" class="rt-no">ليس الآن</button></div>`;
  document.body.append(D);
  const s = D.querySelector('.rt-in'); let drag = false;
  s.addEventListener('pointerdown', e => { drag = true; s.setPointerCapture?.(e.pointerId); at(e); });
  s.addEventListener('pointermove', e => { if (drag) at(e); });
  s.addEventListener('pointerup', () => { drag = false; }); s.addEventListener('pointercancel', () => { drag = false; });
  s.addEventListener('keydown', e => { const k = e.key, d = k === 'ArrowUp' || k === 'ArrowLeft' ? 1 : k === 'ArrowDown' || k === 'ArrowRight' ? -1 : 0;
    if (d) cur.r = Math.max(0, Math.min(10, cur.r + d)); else if (k === 'Home') cur.r = 0; else if (k === 'End') cur.r = 10; else if (k === 'Delete' || k === 'Backspace') cur.r = 0; else return; e.preventDefault(); draw(); });
  D.querySelector('.rt-ok').addEventListener('click', () => { const day = D.querySelector('.rt-day input').checked; try { localStorage.setItem(DAY, day ? '1' : '0'); } catch {}
    const c = cur; cur = null; D.close(); c.save({ r: c.r, d: day ? rateDay() : (c.d0 || '') }); });
  D.querySelector('.rt-no').addEventListener('click', () => D.close());
  D.addEventListener('click', e => { if (e.target === D) D.close(); });
  D.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation(); });   // يغلقه حدث cancel وحده، ولا يصل Esc إلى البطاقة تحته (في الدليلين يغلقها مستمع الصفحة)
  D.querySelector('.rt-auto input').addEventListener('change', e => { try { localStorage.setItem(ASK, e.target.checked ? '1' : '0'); } catch {} });
  D.addEventListener('close', () => { const c = cur; cur = null; c?.skip?.(); }); }
// السؤال: title اسم الفيلم، وr وd تقييمه ويومه الآن (للتعديل)، وsave({ r, d }) حين تحفظ، وskip() إن أغلقت بلا حفظ
export function rateAsk({ title, r = 0, d = '', save, skip }) { if (!D) build(); if (D.open) D.close();
  cur = { r: r || 0, d0: d || '', save, skip }; D.querySelector('#rt-t').innerHTML = `كم تقيّم <bdi dir="auto">${esc(title)}</bdi>؟`;
  const box = D.querySelector('.rt-day input'); box.checked = d ? d === rateDay() : !r && dayOn(); D.querySelector('.rt-auto input').checked = rateAuto();
  draw(); D.showModal(); D.querySelector('.rt-in').focus({ preventScroll: true }); }
