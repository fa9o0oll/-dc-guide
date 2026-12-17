// اختبار الواجهة في متصفح حقيقي: كمبيوتر (ماوس)، جوال (لمس)، وشاشتا Galaxy Z Fold6 الخارجية والداخلية.
// مقاسا الفولد محسوبان من الدقة الرسمية (968×2376 و1856×2160) على كثافة 2.625، ومعهما أضيق عرض ممكن مع تكبير العرض (÷3).
// التشغيل: node tests/ui.test.mjs [مجلد اللقطات]   — يفشل بخروج 1 عند أي خلل.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // يُحل من التثبيت العام عبر NODE_PATH
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const siteDir = path.resolve(new URL('../site', import.meta.url).pathname), shots = process.argv[2];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((q, r) => { const f = path.join(siteDir, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }), r.end(b))); }).listen(0);
const url = `http://127.0.0.1:${server.address().port}/dc/`;
const hues = [8, 28, 205, 262, 150, 340, 45, 190];
const ph = (w, h, seed) => { const a = hues[seed % 8], b = hues[(seed * 3 + 2) % 8];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${a} 70% 46%)"/><stop offset=".55" stop-color="hsl(${b} 55% 22%)"/><stop offset="1" stop-color="#05070c"/></linearGradient><radialGradient id="s" cx=".3" cy=".3" r=".5"><stop offset="0" stop-color="hsl(${a} 90% 78%)" stop-opacity=".85"/><stop offset="1" stop-color="hsl(${a} 90% 60%)" stop-opacity="0"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#s)"/><path d="M0 ${h} L${w * .2} ${h * .55} L${w * .34} ${h * .7} L${w * .52} ${h * .38} L${w * .7} ${h * .66} L${w * .86} ${h * .5} L${w} ${h * .72} V${h}z" fill="#04060b" opacity=".8"/></svg>`; };
const fails = []; const check = (name, ok, extra = '') => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (extra ? ' — ' + extra : '')); if (!ok) fails.push(name); };
const legacy = Buffer.from(JSON.stringify({ trackerState: { w_2: 'watched', w_6: 'watching', w_21: 'watched', w_30: 'watched', w_45: 'watchlist' }, epState: {} })).toString('base64');

const browser = await chromium.launch();
for (const [name, viewport, mobile] of [['desktop', { width: 1440, height: 900 }, false], ['mobile', { width: 390, height: 844 }, true], ['fold-cover', { width: 369, height: 905 }, true], ['fold-cover-zoom', { width: 323, height: 792 }, true], ['fold-main', { width: 707, height: 823 }, true], ['fold-main-zoom', { width: 619, height: 720 }, true], ['fold-main-landscape', { width: 823, height: 707 }, true]].filter(x => !process.env.SIZES || process.env.SIZES.split(',').includes(x[0]))) {
  const phone = viewport.width <= 560;
  console.log(`\n== ${name} ${viewport.width}×${viewport.height}`);
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: shots ? 2 : 1, locale: 'ar-SA' });
  // سؤال التقييم بعد «شاهدته» (E122) لا يظهر وحده في هذا المتصفح إلا حيث يُفحص (rate.ask = 0)
  await ctx.addInitScript(() => { try { if (localStorage.getItem('rate.ask') == null) localStorage.setItem('rate.ask', '0'); } catch {} });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await page.route(/image\.tmdb\.org|www\.themoviedb\.org\/assets|images\.igdb\.com|store-images\.s-microsoft\.com/, r => { const u = r.request().url(), seed = [...u].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
    const wide = /\/(w300|w1280)\//.test(u) || (/\/w780\//.test(u) && r.request().resourceType() !== 'image');
    return r.fulfill({ contentType: 'image/svg+xml', body: wide ? ph(640, 360, seed) : ph(342, 513, seed) }); });
  // بيانات مُعدَّلة للاختبار فقط: مسلسل له حلقة قادمة بعد 5 أيام
  await page.route(/data\/catalog\.json/, async r => { const res = await r.fetch(), j = await res.json(), w = j.works.find(x => x.id === 'lanterns-2026');
    w.nextEpisode = { season: 1, episode: 9, date: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4 + 5 * 864e5).toISOString().slice(0, 10) };   // بعد خمسة أيام بالتاريخ المحلي (تاريخ UTC يسبقه بيوم بين منتصف الليل والثالثة فجراً في الرياض، فيصير العدّاد 3 أيام)
    // «أين تشاهده»: منصات محقونة لخمس حالات (اشتراك وإيجار وشراء، إيجار وشراء فقط، لا شيء في السعودية، موسم له منصته، وباقي الأعمال بلا الحقل كبيانات قبل الميزة)
    const P = (stream = [], free = [], rent = [], buy = []) => ({ link: 'https://www.themoviedb.org/movie/155/watch?locale=SA', stream, free, rent, buy }), set = (id, v) => { j.works.find(x => x.id === id).prov = v; };
    // بيانات البناء الحقيقية فيها منصات لكل عمل وتتغير كل يوم، فتُنزع أولاً ليبقى الفحص على الحالات الخمس وحدها
    for (const x of j.works) { delete x.prov; for (const se of x.seasons || []) delete se.prov; }
    j.country = 'SA'; j.providers = { 8: { name: 'Netflix', logo: '/n.jpg' }, 629: { name: 'OSN+', logo: '/o.jpg' }, 2: { name: 'Apple TV', logo: '/a.jpg' }, 3: { name: 'Google Play Movies', logo: '/g.jpg' } };
    set('the-dark-knight-2008', P([8, 629], [], [2], [2, 3])); set('batman-begins-2005', P([], [], [2, 3], [2])); set('the-dark-knight-rises-2012', null); set('peacemaker-2022', P([629]));
    j.works.find(x => x.id === 'peacemaker-2022').seasons[1].prov = P([8]);
    return r.fulfill({ response: res, json: j }); });
  // العنصر الذي دخل الشاشة للتو يتحرك نصف ثانية؛ ننتظر استقراره قبل الضغط كما يفعل المستخدم
  const settle = l => l.evaluate(async el => { await new Promise(r => setTimeout(r, 80)); const host = el.closest('.card,.node,.step'); if (host) await Promise.all(host.getAnimations().map(a => a.finished.catch(() => {}))); });
  const tap = async sel => { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded(); await settle(l); return mobile ? l.tap() : l.click(); };
  const snap = async n => { if (shots) await page.screenshot({ path: `${shots}/${name}-${n}.png` }); };
  const overflow = async label => { await page.waitForTimeout(600); const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth,
      out: [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.unibar,.seasons,.controls,.atmo,.tile,.opener-img,.rc-rail,[hidden]'); }).map(e => e.tagName + '.' + e.className) }));
    check(`${label}: بلا تمدد أفقي`, o.sw <= o.iw && o.out.length === 0, `عرض الصفحة ${o.sw}/${o.iw}، عناصر خارجة ${o.out.length} ${o.out.slice(0, 3).join(' ')}`);
    const spill = await page.evaluate(() => [...document.querySelectorAll('.card,.step,.row,.node,.ep,.rates a,.status button,.tag,.top button,.unibar button,.facts,.tile-text,.hit,.dock')].filter(e => e.getBoundingClientRect().width > 0 && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2)).map(e => e.className + ':' + e.textContent.trim().slice(0, 18)));
    check(`${label}: لا محتوى يخرج من إطاره`, spill.length === 0, spill.slice(0, 4).join(' | '));
    // الأقسام البعيدة عن الشاشة لا تُرسم (content-visibility، E100) وحجمها المحجوز تقدير يفيض عنه ما بداخلها إن قيس وهي مطوية؛
    // فتُفتح كلها للقياس ثم تعود، ليبقى الفحص على الصفحة كلها كما يراها من ينزل فيها
    const lap = await page.evaluate(() => { const st = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '#main section.uni{content-visibility:visible!important}' }));
      const b = [...document.querySelectorAll('.card,.step,.node,.ep')].map(e => e.getBoundingClientRect()).filter(r => r.width); st.remove(); let n = 0; for (let i = 1; i < b.length; i++) if (b[i].top < b[i - 1].bottom - 1 && b[i].left < b[i - 1].right - 1 && b[i].right > b[i - 1].left + 1 && b[i].top >= b[i - 1].top + 1) n++; return n; });
    check(`${label}: لا عناصر متراكبة`, lap === 0, String(lap)); };

  await page.goto(url); await page.waitForSelector('.card');
  // الأعداد من البيانات المبنية نفسها (تتغير بإضافة الأعمال، E91)
  const DCB = JSON.parse(fs.readFileSync(path.join(siteDir, 'dc/data/base.json'))), NP = DCB.placements.length, NU = DCB.universes.length;
  check(`تحميل البطاقات: ${NP} بطاقة في ${NU} عالماً`, await page.locator('.card').count() === NP && await page.locator('section.uni').count() === NU);
  { const g = () => page.evaluate(() => { const x = document.querySelector('#stick .gate'), r = x.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { shown: getComputedStyle(x).opacity === '1' && r.width >= 40, hit: !!h?.closest('.gate'), tab: x.tabIndex, href: x.getAttribute('href') }; });
    const g0 = await g(); await page.evaluate(() => scrollTo(0, 1600)); await page.waitForTimeout(800); const g1 = await g(); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(700); const g2 = await g();
    check('زر البوابات ينزل إلى الشريط الثابت عند النزول ويعود عند الصعود', !g0.shown && g0.tab === -1 && g1.shown && g1.hit && g1.tab === 0 && g1.href === '../' && !g2.shown, JSON.stringify([g0, g1, g2])); }
  await overflow('البطاقات'); await snap('1-cards');
  const small = await page.evaluate(() => [...document.querySelectorAll('button,a,select,input,summary')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 40 || r.width < 40) && !e.closest('.foot,.canon,[hidden]'); }).map(e => (e.textContent || e.id).trim().slice(0, 20)));
  check('أهداف اللمس ≥ 40px', small.length === 0, small.slice(0, 5).join(' | '));
  check('عمل في عالمين له سجل واحد', await page.evaluate(() => document.querySelectorAll('[data-k="the-suicide-squad-2021"]').length === 2));
  check('أعمال معلنة في آخر عالمها: بتاريخ أو بلا تاريخ', await page.evaluate(() => { const c = [...document.querySelectorAll('#u-dcu .card')], soon = c.map(x => !!x.querySelector('.tag.soon') && !x.querySelector('.status')), first = soon.indexOf(true); return first > 0 && soon.slice(first).every(Boolean) && c[first].id === 'c-dcu-man-of-tomorrow-2027' && document.querySelector('#c-dcu-wonder-woman-tba .pm.tba').textContent.includes('قيد التطوير') && !!document.querySelector('#c-dcu-wonder-woman-tba .pm a.src[href^="https://"]'); }));
  // العدّاد بهوية العالم: لوحة بنقش العالم (m-*)، والأيام بخانة كبيرة باسمها، ثم ساعات:دقائق:ثوانٍ
  // أول فيلم قادم بموعد معلن أياً كان (كان العمل مكتوباً باسمه فصار يُعرض ويسقط عدّاده: Batman: Knightfall Part 2 عُرض في 15 ديسمبر 2026)
  check('عمل قادم بعدّاد حي بنقش عالمه: أيام ثم ساعات ودقائق وثوانٍ', await page.evaluate(() => { const pm = [...document.querySelectorAll('.pm[data-until]')].find(p => p.querySelector('.pm-cap')?.textContent === 'العرض الأول');
    return !!pm && [...pm.classList].some(c => /^m-/.test(c)) && pm.querySelectorAll('.ck .dg').length === 4 && !!pm.querySelector('.motif') && /^باقٍ /.test(pm.querySelector('.sr-time').textContent); }));
  // العمل الذي بلا بوستر يتبدل مع البيانات (Wonder Woman نال بوستره في TMDB)، فيُفحص أول عمل قادم بلا بوستر في عالم DCU أياً كان. وإن نالت كلها بوستراتها فلا شيء يُفحص
  check('بوستر لم يُعلن: ملصق تشويقي بحرف العمل و«قريباً»', await page.evaluate(() => { const tz = [...document.querySelectorAll('#u-dcu .card .poster .tz')].find(x => x.querySelector('.tz-s')?.textContent === 'قريباً'); if (!tz) return true;
    const letter = (tz.querySelector('.tz-t').textContent.replace(/^(the|an?)\s+/i, '').match(/[A-Za-z0-9]/)?.[0] || '؟').toUpperCase(); return tz.querySelector('.tz-l').textContent === letter && tz.classList.contains('m-rays') && !!tz.querySelector('.motif'); }));
  { const sg = await page.$$eval('#c-dcu-lanterns-2026 .pm .ck .dg', e => e.map(x => x.textContent)), word = await page.textContent('#c-dcu-lanterns-2026 .pm .ck-d i');
    check('حلقة قادمة: عدّاد حي بالأيام والساعات والدقائق والثواني، ووسم «يُعرض الآن»', sg.length === 4 && ['4', '5'].includes(sg[0]) && word === 'أيام' && sg.slice(1).every(n => /^\d\d$/.test(n)) && (await page.textContent('#c-dcu-lanterns-2026 .pm-cap')).includes('الحلقة 9') && (await page.textContent('#c-dcu-lanterns-2026 .tags')).includes('يُعرض الآن'), JSON.stringify([sg, word]));
    // ثانيتان لا ثانية: الصفحة بعد قياس أقسامها كلها قد تؤخر نبضة واحدة (fold-main-zoom)، والعدّاد يتحرك كل ثانية على أي حال
    const s0 = await page.textContent('#c-dcu-lanterns-2026 .ck-t .dg:last-of-type'); await page.waitForTimeout(2100); check('العدّاد يتحرك كل ثانية', s0 !== await page.textContent('#c-dcu-lanterns-2026 .ck-t .dg:last-of-type'));
    // لا رقم ينكسر على سطرين ولا خانة تتجاوز حدود اللوحة، في كل العدّادات الظاهرة
    check('أرقام العدّادات على سطر واحد وداخل حدودها', await page.evaluate(() => [...document.querySelectorAll('.pm')].filter(c => c.offsetParent).every(c => { const r = c.getBoundingClientRect();
      return [...c.querySelectorAll('.dg')].every(b => { const q = b.getBoundingClientRect(), lh = parseFloat(getComputedStyle(b).lineHeight) || parseFloat(getComputedStyle(b).fontSize) * 1.2; return q.height <= lh * 1.4 && q.left >= r.left - 1 && q.right <= r.right + 1; }); }))); }
  check('موسم معلن بلا موعد يظهر على البطاقة', (t => t.includes('الموسم 2') && t.includes('معلن'))(await page.textContent('#c-dcu-creature-commandos-2024 .pm.tba')));
  // حالة المشاهدة تنعكس في العالمين
  await tap('#c-dcu-the-suicide-squad-2021 [data-s=watched]');
  check('«شاهدته» تنعكس على نفس العمل في العالم الآخر', await page.getAttribute('#c-dceu-the-suicide-squad-2021 [data-s=watched]', 'aria-pressed') === 'true');
  // نافذة فيلم
  check('دليل DC بلا «اقتراح الليلة»: يُشاهد بترتيب أحداثه (E62)', await page.locator('#pick').count() === 0);
  await tap('#c-nolan-the-dark-knight-2008 [data-act=open]'); await page.waitForSelector('#sheet:not([hidden])');
  check('نافذة الفيلم: نبذة عربية وروابط دقيقة', await page.locator('#sheet .ov').count() === 1 && (await page.getAttribute('#sheet .rates a[href*="imdb.com/title/tt0468569"]', 'href')) !== null && (await page.$$eval('#sheet .rates a[href*="rottentomatoes.com/m/"]', as => new Set(as.map(a => a.href)).size)) === 1);   // رابط Rotten Tomatoes ورقم نقاده (E114) إلى الصفحة نفسها
  check('نافذة الفيلم: أين تشاهده في السعودية بصفوف الإتاحة', await page.evaluate(() => { const w = document.querySelector('#sheet .where'); if (!w) return false;
    const rows = [...w.querySelectorAll('.wrow')].map(r => r.querySelector('b').textContent + ':' + [...r.querySelectorAll('a')].map(a => a.textContent).join('+'));
    return w.querySelector('h4').textContent === 'أين تشاهده في السعودية' && rows.join(' | ') === 'باشتراك:Netflix+OSN+ | إيجار:Apple TV | شراء:Apple TV+Google Play Movies' && [...w.querySelectorAll('a')].every(a => a.href === 'https://www.themoviedb.org/movie/155/watch?locale=SA' && a.target === '_blank' && a.querySelector('img')) && /JustWatch/.test(w.querySelector('.lbl').textContent); }));
  // سطر موقعه تحت العنوان (E53): رقمه في خط زمن عالمه، وما قبله وما بعده أزرار تفتح بطاقتيهما في العالم نفسه
  check('نافذة الفيلم: لافتة موقعه «العمل الثاني: يأتي بعد Batman Begins وقبل The Dark Knight Rises» وخريطتها بنقطته، و«2 من 3 في ثلاثية فارس الظلام» (E53، E58)', await page.evaluate(() => { const c = document.querySelector('#sheet .dw-top + .chain'); if (!c) return false;
    return c.querySelector('.ch-k').textContent === 'العمل الثاني' && c.querySelector('.ch-t').textContent === 'يأتي بعد Batman Begins وقبل The Dark Knight Rises.' && [...c.querySelectorAll('.ch-l')].map(x => x.textContent + '@' + x.dataset.uni).join('|') === 'Batman Begins@nolan|The Dark Knight Rises@nolan'
      && c.querySelectorAll('.pos-map .d, .pos-map .here').length === 3 && c.querySelectorAll('.pos-map .here').length === 1 && c.querySelector('.ch-n').textContent === '2 من 3 في ثلاثية فارس الظلام، بترتيب المشاهدة'; }), await page.evaluate(() => document.querySelector('#sheet .chain')?.textContent));
  await overflow('نافذة الفيلم'); await snap('2-film');
  // تكبير البوستر (zoom.js المشترك بين البوابات)
  await tap('#sheet [data-zoom]'); await page.waitForSelector('dialog.pz[open]'); await page.waitForTimeout(950);
  check('البوستر يُكبَّر من مكانه: الأصل مرفوع، والعنوان تحته، والصورة الكبيرة بدقة أعلى', await page.evaluate(() => { const d = document.querySelector('dialog.pz'), t = document.querySelector('#sheet [data-zoom]'), r = d.querySelector('.pz-card').getBoundingClientRect();
    return t.classList.contains('pz-lifted') && d.querySelector('.pz-cap').textContent === 'The Dark Knight' && /\/(w500|w780|original)\//.test(d.querySelector('.pz-hi').src) && r.width > 200 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }));
  await overflow('البوستر المكبّر'); await snap('2b-zoom');
  await page.goBack(); await page.waitForSelector('dialog.pz', { state: 'hidden' }); await page.waitForTimeout(350);
  check('الرجوع يغلق البوستر المكبّر فقط ويعيده مكانه', await page.isVisible('#sheet') && !(await page.$('.pz-lifted')));
  await tap('#sheet [data-zoom]'); await page.waitForSelector('dialog.pz[open]'); await page.waitForTimeout(400); await page.keyboard.press('Escape');
  await page.waitForSelector('dialog.pz', { state: 'hidden' }); await page.waitForTimeout(350); check('Esc يغلق البوستر المكبّر وحده', await page.isVisible('#sheet'));
  { await page.evaluate(() => { document.getElementById('sheetBody').scrollTop = 99999; }); const y = await page.evaluate(() => document.getElementById('sheetBody').scrollTop);
    await page.goBack(); await page.waitForSelector('#sheet', { state: 'hidden' }); check('الرجوع يغلق النافذة', await page.isHidden('#sheet'));
    await tap('#c-nolan-the-dark-knight-2008 [data-act=open]'); await page.waitForSelector('#sheet:not([hidden])'); await page.waitForTimeout(300);
    check('نافذة تُفتح بعد أخرى أُغلقت وهي ممرَّرة تبدأ من أعلاها', y > 0 && await page.evaluate(() => document.getElementById('sheetBody').scrollTop) === 0, y);
    await page.goBack(); await page.waitForSelector('#sheet', { state: 'hidden' }); }
  // نافذة مسلسل + حلقات
  await tap('#c-dcu-peacemaker-2022-s2 [data-act=open]'); await page.waitForSelector('.ep:not(.skel)');
  check('نافذة المسلسل تفتح على الموسم الصحيح', (await page.textContent('#seasonTabs .on')).includes('2') && await page.locator('.ep').count() === 8);
  check('نافذة المسلسل تفتح من أعلاها: توسيط تبويب الموسم لا ينزل بالنافذة إلى التبويبات', await page.evaluate(() => document.getElementById('sheetBody').scrollTop) === 0, await page.evaluate(() => document.getElementById('sheetBody').scrollTop));
  { const wh = () => page.evaluate(() => { const w = document.querySelector('#sheet .where'); return w && w.querySelector('h4').textContent + ':' + [...w.querySelectorAll('.wl a')].map(a => a.textContent).join('+'); });
    const s2 = await wh(); await tap('#seasonTabs [data-season="1"]'); await page.waitForSelector('#seasonTabs [data-season="1"].on'); await page.waitForTimeout(250); const s1 = await wh();
    await tap('#seasonTabs [data-season="2"]'); await page.waitForSelector('#seasonTabs [data-season="2"].on'); await page.waitForTimeout(250); const back = await wh();
    check('موسم له منصته: الصندوق يتبدل مع تبويب الموسم', s2 === 'أين تشاهد الموسم 2 في السعودية:Netflix' && s1 === 'أين تشاهده في السعودية:OSN+' && back === s2 && await page.locator('#sheet .where').count() === 1, JSON.stringify([s2, s1, back])); }
  check('درع الحرق يموّه ملخصات غير المشاهَد', await page.locator('.ep .ov.blur').count() > 0);
  check('تقييم الحلقات ظاهر على صورها مع متوسط الموسم', await page.locator('.ep .eprate').count() >= 6 && (await page.textContent('.season-bar')).includes('متوسط تقييم الموسم'));
  check('ملخصات الحلقات بترجمتنا العربية', await page.locator('.ep .ov.en').count() === 0 && (await page.textContent('.ep .ov')).includes('جاستس غانغ'));
  await tap('.ep [data-act=ep]'); check('تعليم حلقة', await page.locator('.ep.done').count() === 1);
  // «وما قبلها؟»: السؤال داخل بطاقة الحلقة التي عُلّمت، بعدد ما قبلها بلا علامة. أول حلقة في الموسم الثاني قبلها حلقات الموسم الأول
  const pvRead = () => page.evaluate(() => { const p = document.querySelector('.pv.on'); if (!p) return null; const r = p.getBoundingClientRect(), i = [...p.querySelectorAll('.pv-dots i')]; return { text: p.querySelector('p').textContent, btns: [...p.querySelectorAll('button')].map(b => b.textContent).join('|'), dots: i.map(x => x.className || '-').join(','), inCard: !!p.closest('.ep.done'), seen: r.height > 40 && r.top >= 0 && r.bottom <= innerHeight, tap: [...p.querySelectorAll('button')].every(b => b.getBoundingClientRect().height >= 42) }; });
  await page.waitForSelector('.pv.on'); await page.waitForTimeout(900); const pv1 = await pvRead();
  check('تعليم حلقة قبلها حلقات بلا علامة يسأل عنها داخل بطاقتها (هنا حلقات الموسم السابق بعددها)، والسؤال في مرمى النظر وأزراره بحجم اللمس', pv1 && /^في المواسم السابقة 8 حلقات بلا علامة مشاهدة\. هل شاهدتها كلها؟$/.test(pv1.text) && pv1.btns === 'نعم، علّمها|لا، هذه فقط' && pv1.dots === 'now' && pv1.inCard && pv1.seen && pv1.tap, JSON.stringify(pv1));
  await overflow('سؤال «وما قبلها؟»'); await snap('3a-prev-ask');
  await tap('.pv [data-act=pvno]'); await page.waitForSelector('.pv', { state: 'detached' });
  check('«لا، هذه فقط» يطوي السؤال ولا يعلّم شيئاً، ويُحفظ الرفض على الجهاز', await page.locator('.ep.done').count() === 1 && await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('dcg.progress')), no = JSON.parse(localStorage.getItem('dcg.progress.pvno')); return Object.keys(s.eps['peacemaker-2022']).join() === '2-1' && no['peacemaker-2022#2'].length === 8; }));
  await page.locator('.ep [data-act=ep]').nth(3).evaluate(b => b.click()); await page.waitForSelector('.pv.on'); await page.waitForTimeout(900); const pv2 = await pvRead();
  check('فجوة جديدة يُسأل عنها وحدها (ما رُفض لا يُعرض ثانية)، وشريط النقاط يرسم حلقات الموسم حتى هذه', pv2 && /^قبلها حلقتان بلا علامة مشاهدة\. هل شاهدتهما أيضاً؟$/.test(pv2.text) && pv2.btns === 'نعم، علّمهما|لا، هذه فقط' && pv2.dots === 'on,-,-,now' && pv2.seen, JSON.stringify(pv2));
  await tap('.pv [data-act=pvyes]'); await page.waitForSelector('#toast.ask:not([hidden])'); await page.waitForSelector('.pv', { state: 'detached' });
  check('«نعم» يعلّم ما قبلها (موجة من هذه الحلقة رجوعاً) ويكشف ملخصاتها، ويعلن العدد مع «تراجع»', await page.locator('.ep.done').count() === 4 && (await page.textContent('#toast')).includes('عُلّمت حلقتان قبلها') && (await page.textContent('#toast button')) === 'تراجع' && await page.evaluate(() => [...document.querySelectorAll('.ep')].slice(0, 4).every(e => !e.querySelector('.ov.blur')) && Object.keys(JSON.parse(localStorage.getItem('dcg.progress')).eps['peacemaker-2022']).sort().join() === '2-1,2-2,2-3,2-4'));
  await tap('#toast [data-act=askyes]'); await page.waitForTimeout(250);
  check('«تراجع» يلغي ما علّمته الموجة وحده', await page.locator('.ep.done').count() === 2 && await page.isHidden('#toast') && await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('dcg.progress')).eps['peacemaker-2022']).sort().join() === '2-1,2-4'));
  await page.locator('.ep [data-act=ep]').nth(3).evaluate(b => b.click()); await page.waitForTimeout(120);
  check('إلغاء تعليم الحلقة لا يسأل', await page.locator('.ep.done').count() === 1 && await page.locator('.pv.on').count() === 0);
  await overflow('نافذة المسلسل'); await snap('3-series');
  await tap('#sheet [data-act=close]'); await page.waitForSelector('#sheet', { state: 'hidden' });
  check('تقدم الحلقات يظهر على البطاقة', (await page.textContent('#c-dcu-peacemaker-2022-s2 .epprog')).trim() === '1/8');
  // «شاهدته» على موسم فيه حلقات غير معلّمة: يسأل بالعدد ولا يعلّم شيئاً من نفسه
  await tap('#c-dcu-peacemaker-2022-s2 [data-s=watched]'); await page.waitForSelector('#toast.ask:not([hidden])');
  check('«شاهدته» على موسم يسأل عن الحلقات الباقية بعددها', (await page.textContent('#toast')).includes('7 حلقات') && (await page.textContent('#c-dcu-peacemaker-2022-s2 .epprog')).trim() === '1/8');
  await overflow('سؤال الحلقات الباقية'); await snap('3b-ask');
  await tap('#toast [data-act=askno]'); check('«اتركها» لا يغيّر سجل الحلقات', await page.isHidden('#toast') && (await page.textContent('#c-dcu-peacemaker-2022-s2 .epprog')).trim() === '1/8' && await page.getAttribute('#c-dcu-peacemaker-2022-s2 [data-s=watched]', 'aria-pressed') === 'true');
  await tap('#c-dcu-peacemaker-2022-s2 [data-s=watched]'); await tap('#c-dcu-peacemaker-2022-s2 [data-s=watched]'); await page.waitForSelector('#toast.ask:not([hidden])');
  await tap('#toast [data-act=askyes]'); check('«علّمها كلها» يعلّم حلقات الموسم ويحدّث البطاقة', (await page.textContent('#c-dcu-peacemaker-2022-s2 .epprog')).trim() === '8/8' && (await page.textContent('#toast')).includes('7 حلقات') && !(await page.evaluate(() => document.querySelector('#toast').classList.contains('ask'))));
  check('سجل الحلقات بالصيغة نفسها', await page.evaluate(() => { const s = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /progress|dcg/i.test(k)))); return s.v === 1 && Object.keys(s.eps['peacemaker-2022']).filter(k => k.startsWith('2-')).length === 8 && s.works['peacemaker-2022#2'] === 'watched'; }));
  // الفهرس متاح بعد النزول في الصفحة، وفيه كل العوالم
  await page.evaluate(() => scrollTo(0, 6000)); await page.waitForTimeout(200);
  check('زر الفهرس وطرق العرض والأدوات ظاهرة بعد النزول في الصفحة', await page.evaluate(m => ['.dock-index', '.views [data-view=timeline]', '#shieldBtn'].every(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= 125 && r.width > 40 && (r.left >= 0 || (m && s === '#shieldBtn')); }), mobile), await page.evaluate(() => 'ارتفاع الشريط ' + Math.round(document.querySelector('.stick').getBoundingClientRect().height)));
  await tap('.dock-index'); await page.waitForSelector('.tile');
  check(`الفهرس يعرض ${NU} عالماً في مجموعتين`, await page.locator('.tile').count() === NU && await page.locator('.idx h3').count() === 2);
  await page.waitForTimeout(600);
  if (!phone) check('البطاقة المنبثقة في وسط الشاشة', await page.evaluate(() => { const r = document.querySelector('#sheet').getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 4 && Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) < 4; }));
  await overflow('الفهرس'); await snap('8-index');
  await tap('#sheet [data-act=close]'); await page.waitForSelector('#sheet', { state: 'hidden' });
  // البطاقة ← الخط الزمني ← البطاقة
  await tap('#c-dceu-man-of-steel-2013 [data-act=goto]'); await page.waitForSelector('#t-dceu-man-of-steel-2013');
  check('الانتقال من البطاقة إلى موقعها في الخط الزمني', await page.evaluate(() => { const r = document.querySelector('#t-dceu-man-of-steel-2013').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
  const before = parseInt((await page.textContent('#u-dceu .prog')).replace(/\D+/, ''));
  await tap('#t-dceu-man-of-steel-2013 [data-act=status]'); await page.waitForTimeout(700);
  check('تعليم المشاهدة في الخط الزمني يغيّر شكل العمل ويحدّث العدّاد', await page.evaluate(n => document.querySelector('#t-dceu-man-of-steel-2013').classList.contains('done') && parseInt(document.querySelector('#u-dceu .prog').textContent.replace(/\D+/, '')) === n + 1 && JSON.parse(localStorage.getItem('dcg.progress')).works['man-of-steel-2013'] === 'watched', before));
  await overflow('الخط الزمني'); await snap('4-timeline');
  await tap('#t-dceu-man-of-steel-2013 .node-main'); await page.waitForSelector('#sheet:not([hidden])');
  check('الضغط على العمل في الخط الزمني يفتح معلوماته وفيها زر البطاقة', (await page.textContent('#sheetTitle')).includes('Man of Steel') && await page.locator('#sheet [data-act=goto]').count() >= 1);
  await page.waitForTimeout(600); await snap('9-modal');
  await tap('#sheet [data-act=close]'); await page.waitForSelector('#sheet', { state: 'hidden' });
  await tap('#t-dceu-man-of-steel-2013 [data-act=goto]'); await page.waitForSelector('#c-dceu-man-of-steel-2013');
  check('العودة من الخط الزمني إلى البطاقة', await page.evaluate(() => { const r = document.querySelector('#c-dceu-man-of-steel-2013').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
  // آروفيرس
  await page.evaluate(() => document.querySelector('#unibar [data-uni=arrow]').click()); await page.waitForSelector('#c-arrow-stargirl-2020');
  check('بطاقة المسلسل في آروفيرس تذكر الخطوة التي يبدأ فيها', (await page.textContent('#c-arrow-stargirl-2020 .canon')).includes('يبدأ في الخطوة') && (await page.textContent('#c-arrow-arrow-2012 .canon')).includes('الخطوة 1 '));
  await tap('#c-arrow-stargirl-2020 [data-act=avgo]'); await page.waitForSelector('.step.flash');
  check('زر «افتح الخطوة» يوصل للخطوة الصحيحة', (await page.textContent('.step.flash')).includes("DC's Stargirl"));
  await page.evaluate(() => document.querySelector('#unibar [data-uni=all]')?.click());
  await tap('.views [data-view=arrow]'); await page.waitForSelector('.step');
  check('ترتيب آروفيرس: 24 خطوة و6 تقاطعات، وفيه المسلسلان المستقلان بعد الأزمة', await page.locator('.step').count() === 24 && await page.locator('.step.cross').count() === 6 && await page.evaluate(() => { const steps = [...document.querySelectorAll('.step')], crisis = steps.findIndex(s => s.id === 'av-2019-x'), has = t => steps.findIndex(s => s.textContent.includes(t)); return has("DC's Stargirl") > crisis && has('Superman & Lois') > has("DC's Stargirl"); }));
  await tap('#av-2014-a [data-act=avblock]'); check('تعليم مجموعة حلقات', (await page.textContent('#av-2014-a .row')).includes('شاهدت 7'), (await page.textContent('#av-2014-a .row')).slice(0, 90));
  await overflow('آروفيرس'); await page.locator('#av-2014-a').scrollIntoViewIfNeeded(); await snap('5-arrowverse');
  await page.locator('#av-2019-x').scrollIntoViewIfNeeded(); await snap('6-crossover');
  // الفهرس والبحث
  await tap('[data-act=jump]'); await page.fill('#jq', 'penguin'); await tap('#jres [data-act=goto]'); await page.waitForSelector('#c-reeves-the-penguin-2024');
  check('الفهرس يوصل للعمل مباشرة', await page.evaluate(() => { const r = document.querySelector('#c-reeves-the-penguin-2024').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
  await overflow('عالم واحد'); await snap('7-universe');
  // استيراد سجل النسخة القديمة
  await tap('[data-act=backup]'); await page.fill('#bk', legacy); await tap('[data-act=bkimport]');
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('dcg.progress')).works);
  check('استيراد سجل النسخة القديمة', st['peacemaker-2022#1'] === 'watched' && st['peacemaker-2022#2'] === 'watching' && st['the-dark-knight-2008'] === 'watched' && st['the-flash-2014'] === 'list');
  await page.reload(); await page.waitForSelector('.card');
  check('السجل محفوظ بعد إعادة التحميل', await page.getAttribute('#c-nolan-the-dark-knight-2008 [data-s=watched]', 'aria-pressed') === 'true');
  // السلاسة: الأفعال المتكررة تغيّر العنصر في مكانه ولا تعيد بناء الصفحة
  await page.evaluate(() => { window.__main = 0; new MutationObserver(m => { for (const x of m) if (x.target.id === 'main') window.__main++; }).observe(document.querySelector('#main'), { childList: true }); });
  await tap('#c-nolan-the-dark-knight-rises-2012 [data-s=watched]');
  check('تغيير الحالة لا يعيد بناء الصفحة', await page.evaluate(() => window.__main) === 0 && await page.getAttribute('#c-nolan-the-dark-knight-rises-2012 [data-s=watched]', 'aria-pressed') === 'true');
  // E122: «شاهدته» على فيلم يسأل عن تقييمك من 5 بأنصاف النجوم (كما في Letterboxd)، ويُغيَّر من زره في البطاقة، ويزول بإزالة «شاهدته»
  if (name === 'desktop' || name === 'mobile') { const RS = '#c-nolan-the-dark-knight-rises-2012', RK = 'the-dark-knight-rises-2012', rec = () => page.evaluate(k => JSON.parse(localStorage.getItem('dcg.progress')).rate?.[k] || null, RK);
    await tap(RS + ' [data-s=watched]'); await page.evaluate(() => localStorage.setItem('rate.ask', '1'));
    await tap(RS + ' [data-s=watched]'); await page.waitForSelector('.rt-d[open]');
    const t = await page.$eval('.rt-d h2', h => h.innerText); await page.focus('.rt-d .rt-in'); for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowUp');
    const out = await page.$eval('.rt-d .rt-v', o => o.textContent); await page.$eval('.rt-d .rt-day input', i => { if (!i.checked) i.click(); }); await tap('.rt-d .rt-ok');
    const sv = await rec(), chip = await page.$eval(RS + ' .myrate .rt-chip', b => b.innerText.replace(/\s+/g, ' ')).catch(() => '');
    check('E122: «شاهدته» على فيلم يسأل عن تقييمه من 5، ويُحفظ بنصف نجمته ويومه، وزره في البطاقة', /The Dark Knight Rises/.test(t) && out === '3.5 من 5' && sv?.r === 7 && /^\d{4}-\d{2}-\d{2}$/.test(sv?.d || '') && /3\.5/.test(chip), { t, out, sv, chip });
    await tap(RS + ' .myrate .rt-chip'); await page.waitForSelector('.rt-d[open]'); const again = await page.$eval('.rt-d .rt-v', o => o.textContent); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    check('E122: زر التقييم يفتحه على قيمته، وEsc يغلقه بلا تغيير', again === '3.5 من 5' && !(await page.$('.rt-d[open]')) && (await rec())?.r === 7, again);
    await tap(RS + ' [data-s=watched]'); const gone = await rec();
    check('E122: إزالة «شاهدته» تزيل التقييم وزره', !gone && !(await page.$(RS + ' .myrate .rt-chip')), gone);
    await page.evaluate(() => localStorage.setItem('rate.ask', '0')); await tap(RS + ' [data-s=watched]');
    check('E122: و«اسألني بعد كل «شاهدته»» متوقف: لا يُسأل، وزر «قيّمه» في البطاقة', !(await page.$('.rt-d[open]')) && /قيّمه/.test(await page.$eval(RS + ' .myrate .rt-chip', b => b.innerText).catch(() => '')), '');
    await tap(RS + ' [data-act=open]'); await page.waitForSelector('#sheet:not([hidden]) .myrate .rt-chip'); await tap('#sheet .myrate .rt-chip'); await page.waitForSelector('.rt-d[open]');
    await page.keyboard.press('Escape'); await page.waitForTimeout(350);
    check('E122: Esc في سؤال التقييم من تفاصيل الفيلم يغلقه وحده، وتبقى التفاصيل مفتوحة', !(await page.$('.rt-d[open]')) && await page.isVisible('#sheet'), '');
    await tap('#sheet [data-act=close]'); await page.waitForSelector('#sheet', { state: 'hidden' }); }
  await tap('#c-dcu-peacemaker-2022-s1 [data-act=open]'); await page.waitForSelector('.ep:not(.skel)'); await page.waitForTimeout(450);
  const h0 = await page.evaluate(() => document.querySelector('#sheet').getBoundingClientRect().height);
  await page.locator('.ep [data-act=ep]').nth(2).evaluate(b => b.click()); await page.waitForTimeout(150);
  check('تعليم حلقة لا يعيد رسم القائمة ولا يغيّر ارتفاع النافذة', await page.evaluate(() => window.__main) === 0 && Math.abs(h0 - await page.evaluate(() => document.querySelector('#sheet').getBoundingClientRect().height)) < 1 && await page.locator('.ep.done').count() >= 1);
  await tap('#sheet [data-act=close]'); await page.waitForSelector('#sheet', { state: 'hidden' });
  check('البطاقة تعكس تقدم الحلقات بلا إعادة بناء', await page.evaluate(() => window.__main) === 0 && /^[1-9]\/8$/.test((await page.textContent('#c-dcu-peacemaker-2022-s1 .epprog')).trim()));
  if (phone) { const box = await page.locator('.sheet-head h2').boundingBox().catch(() => null);
    await tap('#c-nolan-the-dark-knight-2008 .poster'); await page.waitForSelector('#sheet:not([hidden])'); await page.waitForTimeout(450);
    const r = await page.evaluate(() => { const b = document.querySelector('.sheet-head').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + 14 }; });
    await page.evaluate(({ x, y }) => { const h = document.querySelector('.sheet-head'), ev = (t, dy, ts) => h.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y + dy, pointerId: 7, bubbles: true }));
      h.setPointerCapture = () => {}; ev('pointerdown', 0); ev('pointermove', 80); ev('pointermove', 190); ev('pointerup', 190); }, r);
    await page.waitForSelector('#sheet', { state: 'hidden' }); check('سحب رأس النافذة للأسفل يغلقها', await page.isHidden('#backdrop')); }
  check('كل البطاقات الظاهرة مرئية بعد الدخول', await page.evaluate(() => [...document.querySelectorAll('#main .card')].filter(c => { const r = c.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }).every(c => getComputedStyle(c).opacity === '1')));
  check('روابط المواقع: فيلم له Letterboxd وTrakt، ومسلسل له Trakt فقط', await page.evaluate(() => { const h = id => [...document.querySelectorAll(`#${id} .xlinks a`)].map(x => x.href);
    const f = h('c-nolan-the-dark-knight-2008'), t = h('c-dcu-peacemaker-2022-s1');
    return f.includes('https://letterboxd.com/tmdb/155') && f.includes('https://trakt.tv/movies/tt0468569') && t.includes('https://trakt.tv/shows/tt13146488') && !t.some(u => u.includes('letterboxd')); }));
  check('سطر «يُعرض على» في البطاقة: شعارات الاشتراك، أو «إيجار أو شراء»، ولكل موسم منصته، ولا سطر بلا منصات', await page.evaluate(() => { const l = id => { const a = document.querySelector(`#${id} .wline`); return a && a.querySelector('small').textContent + ':' + [...a.querySelectorAll('img')].map(i => i.alt).join('+'); };
    const a = document.querySelector('#c-nolan-the-dark-knight-2008 .wline');
    return l('c-nolan-the-dark-knight-2008') === 'يُعرض على:Netflix+OSN+' && a.href === 'https://www.themoviedb.org/movie/155/watch?locale=SA' && /^يُعرض على Netflix، OSN\+\./.test(a.getAttribute('aria-label')) && a.getBoundingClientRect().height >= 40
      && l('c-nolan-batman-begins-2005') === 'إيجار أو شراء:Apple TV+Google Play Movies' && l('c-dcu-peacemaker-2022-s1') === 'يُعرض على:OSN+' && l('c-dcu-peacemaker-2022-s2') === 'يُعرض على:Netflix'
      && l('c-nolan-the-dark-knight-rises-2012') === null && l('c-dcu-superman-2025') === null && document.querySelectorAll('.wline').length === 5; }));
  await tap('#c-dcu-superman-2025 [data-act=open]'); await page.waitForSelector('#sheet:not([hidden])');
  check('عمل بلا بيانات منصات (بناء قبل الميزة): لا صندوق في نافذته', await page.locator('#sheet .where').count() === 0 && await page.locator('#sheet .rates').count() === 1);
  await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' });
  // رابط مباشر من قائمة الأفلام إلى بطاقة عمل في الدليل
  await page.goto(url + '#w=the-dark-knight-rises-2012'); await page.waitForSelector('#sheet:not([hidden])'); await page.waitForTimeout(300);
  check('عمل بلا منصات في السعودية: يُقال ذلك صراحة', /لا تذكر بيانات JustWatch منصة تعرضه في السعودية حالياً/.test(await page.textContent('#sheet .where')) && await page.locator('#sheet .where a').count() === 0);
  check('رابط #w= يفتح بطاقة العمل ثم يُزال من العنوان', (await page.textContent('#sheetTitle')).includes('The Dark Knight Rises') && (await page.evaluate(() => location.hash)) === '');
  // التقييمات الحية (E93، على الكمبيوتر): الدائرة تقييم الجمهور في IMDb من ملفاتها اليومية، وبجانبها آراء النقاد؛ وما ليس له في IMDb أصوات كافية يبقى على TMDB
  if (name === 'desktop') { const RR = /\/dc\/data\/ratings\.json/; if (await page.isVisible('#sheet')) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
    await page.route(RR, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ at: '2026-11-28', r: { tt0468569: [9.0, 3012345, 94, 84], tt1877830: [7.8, 15, null, null] } }) }));
    await page.reload(); await page.waitForSelector('#c-nolan-the-dark-knight-2008 .gauge');
    const card = await page.evaluate(() => { const c = document.querySelector('#c-nolan-the-dark-knight-2008 .rates'); return { g: c?.querySelector('.gauge')?.textContent, src: c?.querySelector('.src b')?.textContent, crit: [...(c?.querySelectorAll('.crit') || [])].map(x => x.textContent.trim()) }; });
    const bt = await page.evaluate(() => document.querySelector('[data-k="the-batman-2022"] .rates .src b')?.textContent || '');
    await tap('#c-nolan-the-dark-knight-2008 [data-act=open]'); await page.waitForSelector('#sheet:not([hidden]) .rates .gauge');
    const sh = await page.evaluate(() => { const r = document.querySelector('#sheet .rates'); return { g: r.querySelector('.gauge').textContent, src: r.querySelector('.src b').textContent, crit: [...r.querySelectorAll('.crit')].map(c => c.textContent.trim()),
      rt: !!r.querySelector('a.crit[href="https://www.rottentomatoes.com/m/the_dark_knight"]'), mc: !!r.querySelector('a.crit[href*="metacritic.com/movie/"]') }; });
    check('التقييم الحي: الدائرة تقييم IMDb (9) بأصواتها، وبجانبها النقاد Rotten Tomatoes 94% وMetacritic 84 برابطَي صفحتيهما، وفي البطاقة نسبة النقاد وحدها (E93)',
      card.g === '9' && /IMDb/.test(card.src) && card.crit.length === 1 && /94%/.test(card.crit[0]) && sh.g === '9' && /IMDb/.test(sh.src) && sh.crit.length === 2 && /94%/.test(sh.crit[0]) && /84/.test(sh.crit[1]) && sh.rt && sh.mc, [card, sh]);
    check('وما له في IMDb أقل من 20 صوتاً يبقى على TMDB', /TMDB/.test(bt), bt);
    await page.keyboard.press('Escape'); await page.unroute(RR); await page.reload(); await page.waitForSelector('#c-nolan-the-dark-knight-2008'); }
  // ستاك البطاقات (E89، على الكمبيوتر): عمل يُفتح من سطر «موقعه من عالمه» في بطاقة عمل خطوة فوقها، والرجوع يعيد الأولى إلى موضع القراءة فيها، و× يغلقهما معاً
  if (name === 'desktop') { if (await page.isVisible('#sheet')) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
    await tap('#c-dcu-peacemaker-2022-s1 [data-act=open]'); await page.waitForSelector('#sheet:not([hidden]) .chain .ch-l'); await page.waitForTimeout(450);
    const t0 = await page.evaluate(() => document.querySelector('#sheetTitle').textContent.trim()), y0 = await page.evaluate(() => { const b = document.getElementById('sheetBody'); b.scrollTop = 120; return b.scrollTop; });
    await page.evaluate(() => document.querySelector('#sheet .chain .ch-l').click()); await page.waitForTimeout(500);
    const top = await page.evaluate(() => ({ t: document.querySelector('#sheetTitle').textContent.trim(), sb: !document.querySelector('#sheet .sback').hidden, say: document.querySelector('#sheet .sback').getAttribute('aria-label'), k: history.state?.k }));
    await page.click('#sheet [data-act=sback]'); await page.waitForTimeout(500);
    const back = await page.evaluate(() => ({ t: document.querySelector('#sheetTitle').textContent.trim(), y: document.getElementById('sheetBody').scrollTop, open: !document.getElementById('sheet').hidden, sb: document.querySelector('#sheet .sback').hidden }));
    check('بطاقة عمل تُفتح من بطاقة عمل خطوة فوقها بزر «رجوع» باسم التي تحتها، والرجوع يعيدها إلى موضع القراءة فيها (E89)', top.t !== t0 && top.sb && top.say === `رجوع إلى «${t0}»` && top.k === 2 && back.open && back.t === t0 && Math.abs(back.y - y0) < 4 && back.sb, [t0, top, back, y0]);
    await page.evaluate(() => document.querySelector('#sheet .chain .ch-l').click()); await page.waitForTimeout(500); await page.click('#sheet [data-act=close]'); await page.waitForTimeout(500);
    check('و× يغلق البطاقتين معاً ولا يبقى في السجل ما يعيد فتحهما', await page.evaluate(() => document.getElementById('sheet').hidden && !history.state?.sheet)); }
  // Trakt (E87، على الكمبيوتر): ربط مرة واحدة من «سجلّي»، ثم حلقات المسلسلات و«سأشاهده» بالاتجاهين. الخادم مُحاكى
  if (name === 'desktop') { const calls = [], T = { on: false, authUrl: '', boot: false, next: [] }, until = async f => { for (let i = 0; i < 100 && !f(); i++) await page.waitForTimeout(100); return !!f(); };
    const CAT = JSON.parse(fs.readFileSync(path.join(siteDir, 'dc/data/catalog.json'))), tm = id => CAT.works.find(w => w.id === id).tmdb, PM = tm('peacemaker-2022'), FL = tm('the-flash-2014');
    const sync = () => calls.filter(c => c[0] === '/sync'), edits = () => sync().flatMap(c => c[1]?.edits || []);
    await page.route('**/api/accounts**', r => { const q = r.request(), p = new URL(q.url()).pathname.replace('/api/accounts', ''), b = JSON.parse(q.postData() || 'null');
      const J = o => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) }), links = { trakt: T.on ? { on: true, ready: true, at: Date.now() } : { on: false, ready: true } }; calls.push([p || '/', b]);
      if (q.headers()['x-pass'] !== 'pw-dc') return r.fulfill({ status: 401, contentType: 'application/json', body: '{"pass":true,"error":"كلمة السر غير صحيحة."}' });
      if (!p) return J({ links }); if (p === '/link') return J({ url: 'https://auth.trakt.tv/oauth/authorize?response_type=code&client_id=x&state=y' });
      if (p === '/unlink') { T.on = false; return J({ links: { trakt: { on: false, ready: true } } }); }
      if (p === '/sync') { if (!T.boot && !b.full) return J({ needAll: true, needKnown: true, rev: 0, changes: [], links }); if (b.full) T.boot = true; const ch = T.next; T.next = []; return J({ rev: (b.since || 0) + ch.length, changes: ch, links }); }
      return J({}); });
    if (await page.isVisible('#sheet')) { await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' }); }
    await page.evaluate(() => ['animeg.pass', 'filmsg.pass', 'gamesg.pass', 'accounts.on', 'accounts.q', 'accounts.rev'].forEach(k => localStorage.removeItem(k)));
    await tap('[data-act=backup]'); await page.waitForSelector('#trk .trk-pass');
    check('«سجلّي»: قسم Trakt أوله، وبلا كلمة سر في المتصفح تُطلب أولاً', await page.evaluate(() => document.querySelector('#sheetBody .dw').firstElementChild?.classList.contains('trk')));
    await page.fill('#trk .trk-pass input', 'pw-dc'); await page.press('#trk .trk-pass input', 'Enter'); await page.waitForSelector('#trk [data-act=trk-link]');
    // صفحة موافقة Trakt مُحاكاة: توافق فتعيدك إلى الدليل كما يفعل الخادم بعد تبديل الرمز
    await page.route('https://auth.trakt.tv/**', r => { T.authUrl = r.request().url(); T.on = true; return r.fulfill({ status: 302, headers: { location: url + '?linked=trakt' } }); });
    await tap('#trk [data-act=trk-link]'); await page.waitForURL(u => !/linked=/.test(u) && /\/dc\/$/.test(u) && !!T.authUrl, { timeout: 10000 }).catch(() => {});
    await page.waitForSelector('#trk .trk-on', { timeout: 8000 }); const boot = () => sync().find(c => c[1]?.full);
    check('ربط Trakt: صفحة موافقته، ثم عودة إلى الدليل و«سجلّي» مفتوحة برسالة «رُبط»، ورابط نظيف', /^https:\/\/auth\.trakt\.tv\/oauth\/authorize/.test(T.authUrl || '') && calls.some(c => c[0] === '/link' && c[1]?.svc === 'trakt' && c[1]?.from === 'dc')
      && /رُبط Trakt، والمزامنة تبدأ الآن/.test(await page.textContent('#trk')) && !/linked=/.test(page.url()), [T.authUrl, page.url()]);
    check('وبعد الموافقة: «مربوط ✓»، ويُرسل سجلّ الدليل وأرقام مسلسلاته مرة واحدة', /مربوط ✓/.test(await page.textContent('#trk')) && await until(boot) && boot()[1].known.length === CAT.works.filter(w => w.seasons?.length).length
      && boot()[1].full['tv' + PM]?.e?.length > 0 && boot()[1].full['tv' + FL]?.l === 1 && Object.keys(boot()[1].full).every(k => /^(tv|m)\d+$/.test(k)), JSON.stringify(boot()?.[1]?.full || {}).slice(0, 160));
    check('ومعه أفلامه بحالها برقمها في TMDB (E90): «شاهدته» شاهدته، ولا فيلم بلا حال', boot()[1].full['m' + tm('the-dark-knight-2008')] === 'watched' && Object.entries(boot()[1].full).filter(([k]) => k[0] === 'm').every(([, v]) => v === 'watched' || v === 'next'), JSON.stringify(Object.entries(boot()?.[1]?.full || {}).filter(([k]) => k[0] === 'm')));
    await overflow('سجلّي مع Trakt'); await snap('8-trakt');
    await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' });
    await tap('#c-dcu-peacemaker-2022-s1 [data-act=open]'); await page.waitForSelector('.ep:not(.skel)');
    const k = await page.locator('.ep [data-act=ep][aria-pressed=false]').first().evaluate(b => { b.click(); return '1-' + b.dataset.ep; });
    check('حلقة تعلّمها تصل الخادم بعد ثوانٍ: tv ورقم المسلسل في TMDB والموسم والحلقة', await until(() => edits().some(e => e.id === `tv${PM}|${k}` && e.on === 1)), JSON.stringify(edits()).slice(0, 200));
    await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' });
    await page.evaluate(id => document.querySelector(`[data-k="${id}"] [data-act=status][data-s=watching]`).click(), 'the-flash-2014');
    check('وتغيير «سأشاهده» على المسلسل إلى غيره يُخرجه من قائمة المشاهدة في Trakt', await until(() => edits().some(e => e.id === `tv${FL}|l` && e.on === 0)), JSON.stringify(edits()).slice(-200));
    T.next = [{ id: PM, e: ['1-8'], x: [k], l: null, done: false }]; const n0 = edits().length;
    await tap('[data-act=backup]'); await page.waitForSelector('#trk [data-act=trk-sync]'); await tap('#trk [data-act=trk-sync]');
    await page.waitForFunction(id => { const e = JSON.parse(localStorage.getItem('dcg.progress')).eps[id] || {}; return e['1-8'] === 1; }, 'peacemaker-2022', { timeout: 6000 }).catch(() => {});
    const E = await page.evaluate(() => JSON.parse(localStorage.getItem('dcg.progress')).eps['peacemaker-2022'] || {}); await page.waitForTimeout(3200);
    check('ما وصل من Trakt (حلقة شاهدتها هناك وأخرى أزلتها) يدخل سجلّك ويقال ذلك، ولا يُعاد إرساله', E['1-8'] === 1 && !E[k] && /وصل من Trakt تحديث مسلسل واحد/.test(await page.textContent('#toast')) && !edits().slice(n0).some(e => e.id.startsWith(`tv${PM}|`)), [E, edits().slice(n0)]);
    // أفلام الدليل مع قائمة أفلامي وLetterboxd (E90): «شاهدته» على فيلم يصل الخادم برقمه في TMDB، وما سُجّل في يومياتك يصل الدليل
    const BT = tm('the-batman-2022'), JK = tm('joker-2019'); await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' });
    await page.evaluate(id => document.querySelector(`[data-k="${id}"] [data-act=status][data-s=watched]`).click(), 'the-batman-2022');
    check('«شاهدته» على فيلم في الدليل يصل الخادم بعد ثوانٍ برقمه في TMDB، لقائمة أفلامي وLetterboxd (E90)', await until(() => edits().some(e => e.id === 'm' + BT && e.s === 'watched')), JSON.stringify(edits()).slice(-200));
    T.next = [{ id: 'm' + JK, s: 'watched', src: 'letterboxd' }]; await tap('[data-act=backup]'); await page.waitForSelector('#trk [data-act=trk-sync]');
    check('و«سجلّي» فيه قسم Letterboxd بعد Trakt: أفلام الدليل معه، وربطه من قائمة أفلامي', /Letterboxd/.test(await page.textContent('#sheetBody .trk + .trk h4')) && await page.locator('#lbn [data-act=lbn-go]').count() === 1);
    await tap('#trk [data-act=trk-sync]'); await page.waitForFunction(id => JSON.parse(localStorage.getItem('dcg.progress')).works[id] === 'watched', 'joker-2019', { timeout: 6000 }).catch(() => {});
    check('وما سجّلته في يومياتك في Letterboxd يصير «شاهدته» على الفيلم هنا ويقال ذلك', await page.evaluate(id => JSON.parse(localStorage.getItem('dcg.progress')).works[id], 'joker-2019') === 'watched'
      && /وصل من يومياتك في Letterboxd تحديث فيلم واحد/.test(await page.textContent('#toast')), await page.textContent('#toast'));
    await page.waitForFunction(() => { const b = document.querySelector('#trk [data-act=trk-sync]'); return b && !b.disabled; }, null, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(400);
    await tap('#trk [data-act=trk-unlink]'); await page.waitForFunction(() => /فُصل Trakt/.test(document.querySelector('#trk')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
    check('«افصل» يفصله: يعود زر «اربط»', /فُصل Trakt/.test(await page.textContent('#trk')) && await page.locator('#trk [data-act=trk-link]').count() === 1);
    await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.unroute('**/api/accounts**'); await page.unroute('https://auth.trakt.tv/**');
    await page.evaluate(() => ['animeg.pass', 'accounts.on', 'accounts.q', 'accounts.rev'].forEach(k => localStorage.removeItem(k))); }
  check('بلا أخطاء برمجية', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close(); server.close();
console.log(fails.length ? `\n❌ فشل ${fails.length}: ${fails.join(' ؛ ')}` : '\n✅ كل الفحوص نجحت على كل المقاسات');
process.exit(fails.length ? 1 : 0);
