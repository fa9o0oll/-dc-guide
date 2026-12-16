// الهيكل المشترك لكل دليل: الأيقونات، الترويسة، أشرطة التنقل، النافذة المنبثقة. يُحقن مرة واحدة قبل تشغيل الواجهة.
import { miniDoor } from './portal.js?v=__BUILD__';
// G.home: الدليل الذي يسكن داخل بوابة أخرى (Fate داخل أنمياتي) يعود إليها لا إلى القاعة
export const shell = (G, H = G.home || { href: '../', label: 'البوابات', aria: 'العودة إلى البوابات' }) => `<svg hidden aria-hidden="true"><defs>
<symbol id="i-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></symbol>
<symbol id="i-ring" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5"/></symbol>
<symbol id="i-play" viewBox="0 0 24 24"><path fill="currentColor" stroke-width="1.6" d="M8.5 6v12l10-6z"/></symbol>
<symbol id="i-mark" viewBox="0 0 24 24"><path d="M7 4.5h10v15l-5-3.5-5 3.5z"/></symbol>
<symbol id="i-skip" viewBox="0 0 24 24"><path d="M6 6.5l7 5.5-7 5.5zM17.5 6v12"/></symbol>
<symbol id="i-line" viewBox="0 0 24 24"><path d="M12 3v4.5M12 16.5V21M12 7.5l4.5 4.5-4.5 4.5L7.5 12z"/></symbol>
<symbol id="i-eps" viewBox="0 0 24 24"><path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/></symbol>
<symbol id="i-ext" viewBox="0 0 24 24"><path d="M8 16l8-8M9.5 8H16v6.5"/></symbol>
<symbol id="i-lock" viewBox="0 0 24 24"><path d="M8 11V8a4 4 0 018 0v3M6 11h12v9H6z"/></symbol>
<symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3.5l7 2.8v5.2c0 4.3-2.9 7.3-7 9-4.1-1.7-7-4.7-7-9V6.3z"/></symbol>
<symbol id="i-pick" viewBox="0 0 24 24"><path d="M4 7.5h3c2 0 3.2 1.2 4.5 4.5s2.5 4.5 4.5 4.5h4M4 16.5h3c1.1 0 1.9-.4 2.7-1.3M20 7.5h-4c-1.1 0-1.9.4-2.7 1.3M17.5 5L20 7.5 17.5 10M17.5 14l2.5 2.5-2.5 2.5"/></symbol>
<symbol id="i-log" viewBox="0 0 24 24"><path d="M6.5 4h11v16h-11zM9.5 8.5h5M9.5 12h5M9.5 15.5h3"/></symbol><symbol id="i-back" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
<symbol id="i-book" viewBox="0 0 24 24"><path d="M4 6c2.8-1.1 5.4-.9 8 .7 2.6-1.6 5.2-1.8 8-.7v12.5c-2.8-1.1-5.4-.9-8 .7-2.6-1.6-5.2-1.8-8-.7zM12 6.7v12.5"/></symbol>
</defs></svg>
<div class="atmo" aria-hidden="true"><div class="scene"><div class="scene-img"></div><div class="motif"></div></div><div class="scene"><div class="scene-img"></div><div class="motif"></div></div></div>
<header class="top" id="top">
  <div class="brand">
    <a class="logo" href="${H.href}" aria-label="${H.aria}">${G.logo}</a>
    <div><h1>${G.name}</h1><p id="statsLine">جارٍ التحميل…</p></div>
  </div>
  <a class="home" href="${H.href}">${miniDoor}<span>${H.label}</span></a>
</header>
<div class="stick" id="stick">
<div class="controls">
  <a class="gate" href="${H.href}" aria-label="${H.aria}" aria-hidden="true" tabindex="-1"><span class="gate-em">${miniDoor}</span><span class="gate-t">${H.label}</span></a>
  <nav class="views" aria-label="طرق العرض">
    <button data-act="view" data-view="cards" class="on">البطاقات</button>
    <button data-act="view" data-view="timeline">الخط الزمني</button>
    ${G.order ? `<button data-act="view" data-view="arrow">${G.order.label}</button>` : ''}
  </nav>
  <div class="tools">
    <button data-act="shield" id="shieldBtn">درع الحرق</button>
    <button data-act="tonight"><svg class="ic" aria-hidden="true"><use href="#i-pick"/></svg><span>ماذا أشاهد؟</span></button>
    <button data-act="backup"><svg class="ic" aria-hidden="true"><use href="#i-log"/></svg><span>سجلّي</span></button>
    <button data-act="guide"><svg class="ic" aria-hidden="true"><use href="#i-book"/></svg><span>الدليل</span></button>
  </div>
</div>
<div class="dock" id="dock">
  <button class="dock-index" data-act="jump">الفهرس</button>
  <button class="dock-next" id="cp" data-act="next" hidden></button>
  <div class="unibar" id="unibar" aria-label="${G.barLabel}"></div>
  <div class="dock-here" id="dockHere" hidden><span>${G.order?.here || ''}</span></div>
</div>
</div>
<div class="filters" id="filters">
  <input id="q" type="search" placeholder="ابحث باسم العمل…" aria-label="بحث">
  <select id="fType" aria-label="النوع">${G.typeFilter.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
  <select id="fStatus" aria-label="حالة المشاهدة"><option value="">كل الحالات</option><option value="none">لم أشاهده</option><option value="watched">شاهدته</option><option value="watching">أشاهده</option><option value="list">قائمتي</option><option value="skip">تجاوزته</option><option value="upcoming">قادم</option></select>
</div>
<section id="unf" hidden aria-label="لم تكتمل"></section>
<main id="main" tabindex="-1"></main>
<footer class="foot">
  <p>${G.credit}</p>
  <p id="builtAt"></p>
</footer>
<div class="sheet-backdrop" id="backdrop" hidden></div>
<aside class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" hidden>
  <div class="sheet-head"><h2 id="sheetTitle"></h2><button class="close" data-act="close" aria-label="إغلاق">✕</button><button class="close sback" data-act="sback" aria-label="رجوع إلى البطاقة السابقة" hidden><svg class="ic" aria-hidden="true"><use href="#i-back"/></svg></button></div>
  <div class="sheet-body" id="sheetBody"></div>
</aside>
<div class="toast" id="toast" role="status" hidden></div>`;
