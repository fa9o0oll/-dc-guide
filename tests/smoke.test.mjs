// فحص سريع للواجهة الرئيسية ودليلَي Fate ومارفل على مقاسات الكمبيوتر والجوال وشاشتي الفولد: تحميل بلا أخطاء، بلا تمدد أفقي، والعناصر الأساسية تعمل.
// node tests/smoke.test.mjs   (دليل دي سي له اختباره المفصّل في ui.test.mjs)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { deflateRawSync, crc32 } from 'node:zlib';
const siteDir = path.resolve(new URL('../site', import.meta.url).pathname);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { let f = path.join(siteDir, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }), r.end(b))); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`, fails = [];
const check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + d}`); if (!ok) fails.push(n); };
// ملف ZIP كالذي ينزّله Letterboxd من «تصدير بياناتك» (ملفات مضغوطة بـdeflate)، لفحص الاستيراد (E88)
const mkZip = files => { const parts = [], cen = []; let off = 0;
  for (const [name, text] of Object.entries(files)) { const raw = Buffer.from(text), data = deflateRawSync(raw), nm = Buffer.from(name), crc = crc32(raw), lh = Buffer.alloc(30), ch = Buffer.alloc(46);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, nm, data); cen.push(ch, nm); off += 30 + nm.length + data.length; }
  const cd = Buffer.concat(cen), end = Buffer.alloc(22), n = Object.keys(files).length; end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(n, 8); end.writeUInt16LE(n, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]); };
const csvOf = rows => 'Date,Name,Year,Letterboxd URI\n' + rows.map(([n, y]) => `2026-01-01,"${String(n).replace(/"/g, '""')}",${y},https://boxd.it/x`).join('\n') + '\n';
const P = JSON.parse(fs.readFileSync(new URL('../data/fate/placements.json', import.meta.url))), U = JSON.parse(fs.readFileSync(new URL('../data/fate/universes.json', import.meta.url)));
const browser = await chromium.launch();
for (const [name, width, height, mobile] of [['desktop', 1440, 900, false], ['fold-cover', 369, 905, true], ['fold-cover-zoom', 323, 792, true], ['fold-main', 707, 823, true], ['fold-main-landscape', 823, 707, true]]) {
  console.log('== ' + name);
  // مقاس واحد بتفضيل «تقليل الحركة» في النظام، ليُختبر طريقه (تلاشٍ بلا طيران)
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: 'ar-SA', reducedMotion: name === 'fold-cover-zoom' ? 'reduce' : 'no-preference' }), page = await ctx.newPage(), errs = [];
  // كلمة سر الموقع تُحفظ أثناء الفحص (الإضافة)، فيصير المتصفح جهاز صاحب الموقع والعين تفتح وحدها (E119): الفحوص هنا تفترض الفلتر قائماً أول كل زيارة،
  // فهذا المتصفح «جهاز مشترك» (adult.auto = 0)، وفتحها وحدها يُفحص في tests/games.test.mjs وtests/anime-ui.test.mjs وtests/drama.test.mjs
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('auto0')) { sessionStorage.setItem('auto0', '1'); localStorage.setItem('adult.auto', '0'); } } catch {} });
  await ctx.addInitScript(() => { try { if (localStorage.getItem('rate.ask') == null) localStorage.setItem('rate.ask', '0'); } catch {} });   // سؤال التقييم بعد «شاهدته» (E122) يُفحص في ui.test.mjs
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && !/favicon|404|401/.test(m.text()) && errs.push(m.text()));
  await page.route(/image\.tmdb\.org|www\.themoviedb\.org\/assets|images\.igdb\.com|store-images\.s-microsoft\.com|cdn\.myanimelist\.net/, r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="100%" height="100%" fill="#345"/></svg>' }));
  const tap = async sel => { const l = page.locator(sel).first(); await l.scrollIntoViewIfNeeded(); await page.waitForTimeout(550); return mobile ? l.tap() : l.click(); };
  const fits = async label => { await page.waitForTimeout(500); const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth,
      small: [...document.querySelectorAll('button,a[href],summary,select,input')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0 && (r.width < 40 || r.height < 40) && !e.closest('.foot,.hub-foot,.canon,.why,.note,[hidden]'); }).map(e => (e.className || e.tagName) + ':' + (e.textContent || '').trim().slice(0, 24)).slice(0, 3) }));
    check(`${label}: بلا تمدد أفقي`, o.sw <= o.iw, `${o.sw}/${o.iw}`); if (mobile) check(`${label}: أهداف اللمس 40px فأكثر`, o.small.length === 0, o.small.join(' ')); };
  // الواجهة الرئيسية
  await page.goto(base + '/'); await page.waitForSelector('.door');
  check('الواجهة: ستة أبواب بروابطها («دراماتي» بين «قائمة أفلامي» و«ألعابي»، E116)', await page.locator('a.door').count() === 6 && await page.getAttribute('.door.dc', 'href') === 'dc/' && await page.getAttribute('.door.marvel', 'href') === 'marvel/' && (await page.getAttribute('.door.anime', 'href')) === 'anime/' && (await page.getAttribute('.door.films', 'href')) === 'films/' && (await page.getAttribute('.door.drama', 'href')) === 'drama/' && (await page.getAttribute('.door.games', 'href')) === 'games/'
    && (await page.evaluate(() => [...document.querySelectorAll('.door')].map(d => d.dataset.guide).join())) === 'dc,marvel,anime,films,drama,games');
  await page.waitForFunction(() => /\d/.test(document.querySelector('.door.dc [data-stat]').textContent)); check('الواجهة: عدد أعمال كل دليل ظاهر', new RegExp(String(JSON.parse(fs.readFileSync(path.join(siteDir, 'dc/data/base.json'))).works.length)).test(await page.textContent('.door.dc [data-stat]')));
  await page.waitForFunction(() => /\d/.test(document.querySelector('.door.marvel [data-stat]').textContent)); check('الواجهة: عدد أعمال مارفل ظاهر', (await page.textContent('.door.marvel [data-stat]')).includes(JSON.parse(fs.readFileSync(new URL('../data/marvel/works.json', import.meta.url))).length + ' عملاً'));
  await page.waitForFunction(() => /\d/.test(document.querySelector('.door.anime [data-stat]').textContent)); check('الواجهة: عدد أعمال «أنمياتي» ظاهر', /\d{3,} (عمل|أعمال|عملاً)/.test(await page.textContent('.door.anime [data-stat]')), await page.textContent('.door.anime [data-stat]'));
  await fits('الواجهة');
  // أنمياتي ببياناتها المبنية فعلاً: القائمة تُحمَّل، وقبل الاستيراد دعوته، والسلاسل فيها مدخل Fate
  await page.goto(base + '/anime/'); await page.waitForSelector('#grid .cel');
  check('أنمياتي: القائمة المبنية تُحمَّل بأعمالها وصورها، وقبل الاستيراد دعوته', await page.evaluate(() => document.querySelectorAll('#grid .cel').length === 60 && !!document.querySelector('.invite [data-act=import]') && /^https:\/\/(cdn\.myanimelist\.net|image\.tmdb\.org)\//.test(document.querySelector('#grid .cel img')?.src || '') && /\d{3,} (عمل|أعمال|عملاً)/.test(document.querySelector('#count').textContent)));   // بتمييز العدد: 1201 عمل، 1205 أعمال، 1211 عملاً
  await page.evaluate(() => document.querySelector('[data-act=view][data-v=worlds]').click()); await page.waitForSelector('#worlds .wc');
  check('أنمياتي: السلاسل مبنية من علاقات الأعمال، وأولها مدخل دليل Fate', await page.evaluate(() => document.querySelectorAll('#worlds button.wc').length >= 20 && document.querySelector('#worlds .wc').matches('a.fate[href="../fate/"]')));
  await fits('أنمياتي');
  // دليل Fate
  await page.goto(base + '/fate/'); await page.waitForSelector('.card'); await page.evaluate(() => { try { localStorage.removeItem('fateg.progress'); } catch {} }); await page.reload(); await page.waitForSelector('.card');
  check(`Fate: ${P.length} بطاقة في ${U.length} خطوط`, await page.locator('.card').count() === P.length && await page.locator('section.uni').count() === U.length);
  check('Fate: سجل منفصل عن دي سي، والعودة إلى «أنمياتي» التي يسكن داخلها', await page.getAttribute('.top .home', 'href') === '../anime/#worlds' && (await page.textContent('.top .home')).trim() === 'أنمياتي' && await page.title() === 'دليل عالم Fate');
  // ---------- «اقتراح الليلة» في دليل Fate (E62): بترتيب الدليل نفسه، ومزاج بأكثر من تصنيف. البيانات كما سيكتبها البناء: after من placements.json، وتصنيفات g في mal.json
  { const baseJ = JSON.parse(fs.readFileSync(path.join(siteDir, 'fate/data/base.json'))), malJ = JSON.parse(fs.readFileSync(path.join(siteDir, 'fate/data/mal.json'))); baseJ.placements = P;
    const G0 = { fuyuki: ['Action', 'Fantasy'], deen: ['Action', 'Romance'], fgo: ['Action', 'Fantasy'], illya: ['Comedy', 'Fantasy'], apocrypha: ['Action'], strangefake: ['Action', 'Mystery'], extra: ['Fantasy'], side: ['Comedy'] };
    for (const x of P) if (x.mal) malJ.anime[x.mal] = { score: 7, votes: 10, ...malJ.anime[x.mal], g: G0[x.universe] };
    await page.route(/\/fate\/data\/base\.json/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(baseJ) })); await page.route(/\/fate\/data\/mal\.json/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(malJ) }));
    await page.evaluate(() => { try { localStorage.removeItem('fateg.progress.mood'); } catch {} }); await page.reload(); await page.waitForSelector('#pick');
    const pk = () => page.evaluate(() => { const b = document.querySelector('#pick'); return b && { t: b.querySelector('h2').textContent, why: b.querySelector('.pick-w b').textContent, n: b.querySelector('.pick-l small')?.textContent || '', on: [...b.querySelectorAll('.chip[aria-pressed=true]')].map(x => x.dataset.g).sort().join('|'), hint: b.querySelector('.pick-h')?.textContent || '', start: !!b.querySelector('[data-act=pick-start]'), id: b.querySelector('[data-act=open]').dataset.id }; });
    let k = await pk(); const side = new Set(P.filter(x => x.after).map(x => x.work)), serial = new Set(U.filter(u => u.serial).map(u => u.id)), starts = P.filter(x => serial.has(x.universe) ? x.position === 1 : !x.after).length;
    check('Fate: «اقتراح الليلة» أعلى البطاقات يبدأ ببداية ترتيب المشاهدة الموصى به، وعدده بدايات الخطوط والأعمال المنفردة بلا شرط', k?.id === P[0].work && k.why === 'بداية ترتيب المشاهدة الموصى به' && k.n === `1 من ${starts}` && k.on === '' && k.start, [k, starts]);
    { const seen = []; for (let i = 0; i < starts; i++) { seen.push((await pk()).id); await tap('#pick [data-act=pick-next]'); await page.waitForTimeout(40); }
      check('Fate: «اقتراح آخر» يدور على ما يصلح بدايةً فقط: لا جزء قبل ما قبله في خطه، ولا عمل جانبي قبل إكمال خطه', new Set(seen).size === starts && seen.every(id => !side.has(id) && P.some(x => x.work === id && (serial.has(x.universe) ? x.position === 1 : true))) && (await pk()).id === P[0].work, seen); }
    await tap('#pick .chip[data-g="Comedy"]'); k = await pk();
    check('Fate: مزاج واحد يأتي بما فيه (Prisma☆Illya أول خطها)', k.on === 'Comedy' && k.id === P.find(x => x.universe === 'illya' && x.position === 1).work && !k.hint, k);
    await tap('#pick .chip[data-g="Mystery"]'); k = await pk();
    check('Fate: مزاجان لا يجمعهما عمل: يُقدَّم أقربها ويقال كم يجمع، ويُحفظان', k.on === 'Comedy|Mystery' && /يجمع 1 من 2، فيه .+ وليس فيه .+\.$/.test(k.hint) && await page.evaluate(() => localStorage.getItem('fateg.progress.mood')) === 'Comedy|Mystery', k);
    await tap('#pick .chip[data-g="Comedy"]'); await tap('#pick .chip[data-g="Action"]'); k = await pk();
    check('Fate: لمسة ثانية ترفع التصنيف، ومزاجان يجمعهما عمل يُقال فيه ذلك', k.on === 'Action|Mystery' && k.id === P.find(x => x.universe === 'strangefake' && x.position === 1).work && /^عمل يجمع /.test(k.hint), k);
    await tap('#pick .chip[data-g=""]'); k = await pk(); check('Fate: «أي شيء» يرفعها كلها ويعود إلى الأول', k.on === '' && k.id === P[0].work && !k.hint, k);
    await tap('#pick [data-act=pick-start]'); k = await pk();
    check('Fate: «سأبدأه الآن» يجعله «أشاهده» فيصير الاقتراح «كمّل من حيث وقفت»', k.id === P[0].work && /^تشاهده الآن/.test(k.why) && !k.start && await page.evaluate(key => JSON.parse(localStorage.getItem('fateg.progress')).works[key] === 'watching', `${P[0].work}#${P[0].season}`), k);
    await tap(`#${await page.locator('.card').first().getAttribute('id')} [data-s=watched]`); k = await pk();
    check('Fate: بعد مشاهدته يصير الاقتراح التالي في الترتيب الموصى به، بلا إعادة رسم الصفحة', /Season 2$/.test(k.t) && k.why === 'التالي في ترتيب المشاهدة الموصى به', k);
    await tap('#unibar [data-uni=fgo]'); await page.waitForTimeout(150); k = await pk();
    check('Fate: مع اختيار خط من الشريط يأتي الاقتراح منه', k.id === P.find(x => x.universe === 'fgo' && x.position === 1).work && k.why === 'بداية خط قصته مستقلة' && k.n === '', k);
    await tap('#unibar [data-uni=all]'); await page.fill('#q', 'zero'); await page.waitForTimeout(350);
    check('Fate: مع البحث أو التصفية لا اقتراح', await page.locator('#pick').count() === 0 && await page.locator('.card').count() >= 1);
    await tap('.tools [data-act=tonight]'); await page.waitForSelector('#pick'); await page.waitForTimeout(200);
    check('Fate: «ماذا أشاهد؟» يمسح التصفية ويأخذك إلى الاقتراح', await page.inputValue('#q') === '' && await page.evaluate(() => { const r = document.querySelector('#pick').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
    await fits('Fate اقتراح الليلة');
    await page.unroute(/\/fate\/data\/base\.json/); await page.unroute(/\/fate\/data\/mal\.json/);
    await page.evaluate(() => { try { localStorage.removeItem('fateg.progress'); localStorage.removeItem('fateg.progress.mood'); } catch {} }); await page.reload(); await page.waitForSelector('.card'); }
  const first = P[0], sel = '#' + await page.locator('.card').first().getAttribute('id');
  check('Fate: زرّا MyAnimeList وSimkl بروابط الإدراج نفسه', await page.evaluate(([s, mal, simkl]) => { const h = [...document.querySelectorAll(`${s} .xlinks a`)].map(a => a.href); return h.includes(`https://myanimelist.net/anime/${mal}`) && h.includes(`https://simkl.com/anime/${simkl}`); }, [sel, first.mal, first.simkl]));
  { const hasMal = !!JSON.parse(fs.readFileSync(path.join(siteDir, 'fate/data/mal.json'))).anime?.[first.mal]?.score, src = await page.textContent(sel + ' .rates .src');
    check(hasMal ? 'Fate: التقييم من MAL' : 'Fate: تقييم MAL غير متوفر في البيانات، والمعروض TMDB باسمه', src.includes(hasMal ? 'MAL' : 'TMDB')); }
  await fits('Fate البطاقات');
  await tap(sel + ' [data-s=watched]'); check('Fate: تغيير الحالة يُحفظ في مفتاحه', await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('fateg.progress')).works).includes('watched')) && await page.evaluate(() => !(localStorage.getItem('dcg.progress') || '').includes('fate-')));
  await tap(sel + ' .cta'); await page.waitForSelector('.ep:not(.skel)'); await page.waitForTimeout(450);
  check('Fate: تبويب الحلقات الخاصة موجود', await page.locator('#seasonTabs [data-season="0"]').count() === 1);
  await tap('#seasonTabs [data-season="0"]'); await page.waitForTimeout(200); check('Fate: الحلقات الخاصة تُعرض وتُعلَّم', (await page.textContent('.ep h4')).includes('خاصة'));
  await page.locator('.ep [data-act=ep]').first().evaluate(b => b.click()); check('Fate: حلقة خاصة لا تدخل في عدّاد البطاقة', (await page.textContent(sel + ' .epprog')).trim().startsWith('0/'));
  await fits('Fate نافذة الحلقات'); await tap('#sheet [data-act=close]'); await page.waitForSelector('#sheet', { state: 'hidden' });
  await tap('.views [data-view=arrow]'); await page.waitForSelector('.paths');
  check('Fate: ترتيب المشاهدة بثلاثة مسارات ومصدر', await page.locator('.paths button').count() === 3 && /^https:/.test(await page.getAttribute('.av-intro .why a', 'href')));
  const n1 = await page.locator('.tl .node').count(); await tap('.paths [data-path=release]'); await page.waitForTimeout(250);
  check('Fate: تبديل المسار يغيّر الخطوات', await page.getAttribute('.paths .on', 'data-path') === 'release' && (await page.textContent('.tl .node .t')).includes('Fate/stay night') && n1 > 5);
  await fits('Fate ترتيب المشاهدة');
  await tap('.views [data-view=timeline]'); await page.waitForSelector('.tl .node'); await fits('Fate الخط الزمني');
  // دليل مارفل (E81): محرك دليل DC نفسه بكتالوجه وهويته، وسجله في مفتاحه
  { const MP = JSON.parse(fs.readFileSync(new URL('../data/marvel/placements.json', import.meta.url))), MU = JSON.parse(fs.readFileSync(new URL('../data/marvel/universes.json', import.meta.url))), MO = JSON.parse(fs.readFileSync(new URL('../data/marvel/order.json', import.meta.url)));
    await page.goto(base + '/marvel/'); await page.waitForSelector('.card'); await page.evaluate(() => { try { localStorage.removeItem('marvelg.progress'); } catch {} }); await page.reload(); await page.waitForSelector('.card');
    check(`مارفل: ${MP.length} بطاقة في ${MU.length} عالماً`, await page.locator('.card').count() === MP.length && await page.locator('section.uni').count() === MU.length);
    const id = await page.evaluate(() => ({ logo: document.querySelector('.top .logo').textContent.trim(), font: getComputedStyle(document.querySelector('.brand h1')).fontFamily, fontOk: document.fonts.check('800 30px Changa', 'مارفل'),
      stripe: getComputedStyle(document.querySelector('.card')).boxShadow, home: document.querySelector('.top .home').getAttribute('href') }));
    check('مارفل: هويته (خط Changa، وشعار الميم، وشريط العالم أعلى البطاقة)، والعودة إلى القاعة', id.logo === 'م' && /Changa/.test(id.font) && id.fontOk && /inset/.test(id.stripe) && id.home === '../', id);
    const two = '#' + (await page.locator('.card', { hasText: 'Daredevil: Born Again' }).first().getAttribute('id'));
    check('مارفل: ما يكمل عالماً من عالم آخر يظهر في العالمين ومعه مصدره', await page.locator('.card', { hasText: 'Daredevil: Born Again' }).count() >= 4 && /يظهر في عالمين/.test(await page.evaluate(() => [...document.querySelectorAll('.canon')].map(x => x.textContent).join(' '))), two);
    check('مارفل: القادم في آخر عالمه بوسم «قادم» أو «معلن»', await page.locator('section.uni[data-uni=mcu] .card .tag.soon').count() >= 5);
    const first = '#' + await page.locator('.card').first().getAttribute('id');
    await tap(first + ' [data-s=watched]'); check('مارفل: تغيير الحالة يُحفظ في مفتاحه وحده', await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('marvelg.progress')).works).includes('watched') && !(localStorage.getItem('dcg.progress') || '').includes('eyes-of-wakanda')));
    await fits('مارفل');
    await tap('.views [data-view=arrow]'); await page.waitForSelector('.paths');
    check(`مارفل: ترتيب المشاهدة بـ${MO.paths.length} مسارات ومصدر`, await page.locator('.paths button').count() === MO.paths.length && /^https:/.test(await page.getAttribute('.av-intro .why a', 'href')));
    await tap('.paths [data-path=spider]'); await page.waitForTimeout(250);
    check('مارفل: مسار سبايدرمان يبدأ بثلاثية ريمي', await page.getAttribute('.paths .on', 'data-path') === 'spider' && (await page.textContent('.tl .node .t')).includes('Spider-Man'));
    await fits('مارفل ترتيب المشاهدة');
    await tap('.views [data-view=timeline]'); await page.waitForSelector('.tl .node'); await fits('مارفل الخط الزمني'); }
  // قائمة الأفلام
  let previewCalls = 0, worldsCalls = 0; const FL = JSON.parse(fs.readFileSync(path.join(siteDir, 'films/data/films.json'))).films.filter(f => !f.adult && !(f.kind === 'tv' && (f.kd != null ? !!f.kd : f.lang === 'ko'))), inCol = FL.find(f => f.col && f.kind === 'movie' && f.prov);   // والمسلسلات الكورية في «دراماتي» (E116)
  // خريطة عوالم للاختبار: فيلم من القائمة بلا ترتيب مراجَع ولا مجموعة TMDB، في عالم صغير (مع أنمي خارج القائمة) وسلسلة أوسع طويلة، وله أصل ورواية ورابط في دليل DC
  const FR = JSON.parse(fs.readFileSync(path.join(siteDir, 'films/data/franchises.json'))), cur = new Set(Object.values(FR.items || {}).flatMap(g => g.order.map(x => x.m ? 'm' + x.m : x.t ? 't' + x.t : null)));
  const solo = FL.find(f => f.kind === 'movie' && !f.col && !cur.has(f.id) && f.poster), big = Array.from({ length: 20 }, (_, i) => 'm' + (888000 + i)); big.splice(10, 0, solo.id);
  // ومحرّك الأحداث قدّم الأنمي (Out Show) على Out Film بدليلين، وفي مجموعة TMDB مصطنعة قدّم فيلماً من القائمة على أصلها
  const QUOTE = 'Out Show is a prequel to Out Film (1990), set in 1850.';
  const cf = FL.find(f => f.kind === 'movie' && !f.col && !cur.has(f.id) && f.id !== solo.id && f.poster && f.date > '1990'), CID = 999777;
  const WORLDS = { worlds: { Q_T: { name: 'Test Universe', kind: 'universe', by: 'date', wd: 'Q_T', wiki: 'https://en.wikipedia.org/wiki/Test', order: ['m777001', solo.id, 't777002'], size: 3,
        chrono: { order: ['t777002', 'm777001', solo.id], moved: { t777002: { w: 'prequel', ref: ['m777001'], y: 1850, src: ['wikipedia', 'tmdb'], q: [{ s: 'wikipedia', t: QUOTE, u: 'https://en.wikipedia.org/wiki/Out_Show' }, { s: 'tmdb', t: 'keyword: prequel' }] } } } },
      Q_B: { name: 'Big Test Series', kind: 'series', by: 'ord', wd: 'Q_B', wiki: null, order: big, size: 21 } },
    works: { [solo.id]: { q: 'Q_S', worlds: ['Q_T', 'Q_B'], rel: [{ k: 'm777003', r: 'original' }, { k: 'm777001', r: 'derived' }, { k: 'm777004', r: 'derived' }], src: [{ q: 'Q_N', label: 'Some Novel', kind: 'novel', year: 1950, wiki: 'https://en.wikipedia.org/wiki/Some_Novel' }], guide: { door: 'dc', id: 'the-dark-knight-rises-2012' } } },
    info: { m777001: { title: 'Out Film', year: 1990, date: '1990-05-01', genres: [28] }, t777002: { title: 'Out Show', year: 2005, date: '2005-01-01', genres: [16], lang: 'ja', tv: true }, m777003: { title: 'Old Original', year: 1960, date: '1960-01-01', genres: [18] }, m777004: { title: 'Night Derivative', year: 1999, date: '1999-01-01', genres: [18], poster: '/nd.jpg', adult: 1 },
      ...Object.fromEntries(big.filter(k => k !== solo.id).map((k, i) => [k, { title: 'Big Part ' + (i + 1), year: 1980 + i, date: `${1980 + i}-01-01` }])) },
    cols: { [CID]: { order: [cf.id, 'm777101'], moved: { [cf.id]: { w: 'prequel', ref: ['m777101'], src: ['wikipedia'], q: [{ s: 'wikipedia', t: 'It is a prequel to Col Original (1980).', u: 'https://en.wikipedia.org/wiki/X' }] } } } } };
  await page.route('**/films/data/worlds.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(WORLDS) }));
  // فيلمان +18 (adult) بأسماء مختلَقة كما يكتبهما البناء: لا يظهران إلا والفلتر مرفوع (E65)، بمعلوماتهما كلها كغيرهما (E75): مجموعة TMDB تجمعهما، ومنصة للأول.
  // وفي أعمال solo المرتبطة عمل +18 خارج القائمة (Night Derivative)، يخفيه الفلتر القائم
  const ADC = 9900100, AD = [1, 2].map(k => ({ id: 'm' + (9900000 + k), tmdb: 9900000 + k, kind: 'movie', title: ['Sample Late Feature', 'Sample Velvet Hours'][k - 1], year: 2017 + k, date: `${2017 + k}-03-01`, status: 'Released', runtime: 80, genres: [18], lang: 'ja', rating: 5.5 + k / 2, votes: 100, poster: `/ad${k}.jpg`, backdrop: `/ad${k}b.jpg`, imdb: null, adult: 1, col: ADC,
    prov: k === 1 ? { link: 'https://www.themoviedb.org/movie/9900001/watch', stream: [8], free: [], rent: [], buy: [] } : null, src: 'added', ord: 2000000 + k }));
  await page.route('**/films/data/more.json*', async r => { const res = await r.fetch(), j = await res.json(); j.m9900001 = { overviewEn: 'A night shift that never seems to end.' }; return r.fulfill({ response: res, json: j }); });   // نبذته كغيره (E69)
  await page.route('**/films/data/films.json*', async r => { const res = await r.fetch(), j = await res.json(); j.films = [...j.films.filter(f => !f.adult), ...AD]; j.films.find(f => f.id === cf.id).col = CID; return r.fulfill({ response: res, json: j }); });
  await page.route('**/films/data/collections.json*', async r => { const res = await r.fetch(), j = await res.json();
    j[CID] = { id: CID, name: 'Chrono Test Collection', parts: [{ tmdb: 777101, title: 'Col Original', date: '1980-01-01', year: 1980 }, { tmdb: cf.tmdb, title: cf.title, date: cf.date, year: cf.year }] };
    j[ADC] = { id: ADC, name: 'Sample Night Collection', parts: AD.map(a => ({ tmdb: a.tmdb, title: a.title, date: a.date, year: a.year, poster: a.poster, adult: 1 })) }; return r.fulfill({ response: res, json: j }); });
  // سلسلة مراجَعة بترتيب أحداثها: Prey (1719) أولاً، والصدور يصح أيضاً
  const PRED = [766507, 106, 169, 34851, 346910, 1242898];
  await page.route('**/films/data/franchises.json*', async r => { const res = await r.fetch(), j = await res.json(), p = j.items.predator;
    p.order = [...PRED.map(m => p.order.find(x => x.m === m)), ...p.order.filter(x => !PRED.includes(x.m))]; p.view = 'either'; return r.fulfill({ response: res, json: j }); });
  await page.route('**/api/add-film', async r => { const b = r.request().postDataJSON();
    if (b.password !== 'pw') return r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"password"}' });
    if (b.action === 'search') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ parsed: { title: 'Test Film', year: 1999 }, sure: true, candidates: [{ tmdb: 999001, kind: 'movie', title: 'Test Film', year: 1999, poster: null, collection: 'Test Saga' }, { tmdb: inCol.tmdb, kind: 'movie', title: inCol.title, year: inCol.year, poster: null }] }) });
    previewCalls += b.action === 'preview'; worldsCalls += b.action === 'worlds';
    // عالم الفيلم الجديد: سلسلة تضم مجموعته في TMDB وجزءاً ثالثاً بلا موعد، فتتقدم على المجموعة
    if (b.action === 'worlds') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(b.tmdb !== 999001 ? { key: 'm' + b.tmdb, worlds: {}, works: {}, info: {} } : { key: 'm999001',
      worlds: { Q_SAGA: { name: 'Test Saga World', kind: 'series', by: 'ord', wd: 'Q_SAGA', wiki: null, order: ['m999001', 'm999002', 'm999004'], size: 3 } }, works: { m999001: { q: 'Q_TF', worlds: ['Q_SAGA'] } },
      info: { m999002: { title: 'Test Film 2', year: 2003, date: '2003-01-01' }, m999004: { title: 'Test Film 4', year: null, date: null } } }) });
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...(b.action === 'add' ? { state: 'added' } : {}), providers: {}, collection: { id: 999, name: 'Test Saga', parts: [{ tmdb: 999001, title: 'Test Film', year: 1999 }, { tmdb: 999002, title: 'Test Film 2', year: 2003 }] },
      film: { id: 'm999001', tmdb: 999001, kind: 'movie', title: 'Test Film', year: 1999, date: '1999-01-01', genres: [18], rating: 7.1, votes: 10, poster: null, col: 999, prov: null, src: 'added', overviewEn: 'A test.', directors: ['Someone'] } }) }); });
  // دليل Fate مع MyAnimeList وSIMKL (E92، على الكمبيوتر): ما وصل من حسابك يُعلَّم هنا إلى الأمام، وما تعلّمه هنا يصل الخادم برقمه في MyAnimeList. الخادم مُحاكى
  if (!mobile) { const FC = [], FZ = P.find(x => x.mal === 10087), UBW = P.find(x => x.mal === 28701), HF = P.find(x => x.mal === 25537); let told = false;
    const until = async f => { for (let i = 0; i < 80 && !f(); i++) await page.waitForTimeout(100); return !!f(); };
    await page.route(base + '/api/accounts**', r => { const q = r.request(), path = new URL(q.url()).pathname.replace('/api/accounts', ''), b = JSON.parse(q.postData() || 'null');
      const J = o => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) }), links = { mal: { on: true, at: Date.now() }, simkl: { on: true, at: Date.now() } }; FC.push([path || '/', b]);
      if (!path) return J({ links }); if (path !== '/sync') return J({});
      const ch = told ? [] : [{ id: FZ.mal, s: 'completed', p: 13, r: 9, src: 'mal' }, { id: UBW.mal, s: 'watching', p: 4, r: 0, src: 'simkl' }, { id: HF.mal, s: null, src: 'site' }]; told = true; return J({ rev: 7, changes: ch, links }); });
    await page.goto(base + '/fate/'); await page.evaluate(() => { localStorage.setItem('animeg.pass', 'pw-fate'); ['fateg.progress', 'accounts.rev', 'accounts.full', 'accounts.q', 'accounts.on'].forEach(k => localStorage.removeItem(k)); });
    await page.reload(); await page.waitForSelector('.card');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem('fateg.progress') || '{"works":{}}').works?.[k] === 'watched', FZ.work + '#1', { timeout: 8000 }).catch(() => {});
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('fateg.progress') || '{}')), eps = (w, s) => Object.keys(st.eps?.[w] || {}).filter(k => k.startsWith(s + '-')).length;
    check('Fate: ما ختمته في حسابك يصير «شاهدته» بحلقاته كلها، وما بدأته «أشاهده» بأول حلقاته، وإزالة من حسابك لعمل بلا حال هنا لا تفعل شيئاً (E92)',
      st.works?.[FZ.work + '#1'] === 'watched' && eps(FZ.work, 1) === 13 && st.works?.[UBW.work + '#2'] === 'watching' && eps(UBW.work, 2) === 4 && !st.works?.[HF.work], st);
    const boot = FC.find(c => c[0] === '/sync' && c[1]?.full);
    check('Fate: والدليل يرسل سجلّه أول مرة، ولا يعيد إلى الخادم ما وصله منه', !!boot && boot[1].guide === 'fate' && !FC.some(c => c[1]?.edits?.some(e => e.id === FZ.mal || e.id === UBW.mal)), FC.map(c => [c[0], c[1]?.guide, c[1]?.edits]));
    await page.evaluate(k => document.querySelector(`.card[data-k="${k}"] [data-act=status][data-s=watched]`).click(), HF.work);
    check('Fate: «شاهدته» على فيلم يصل الخادم بعد ثوانٍ برقمه في MyAnimeList مختوماً', await until(() => FC.some(c => c[0] === '/sync' && c[1]?.edits?.some(e => e.id === HF.mal && e.s === 'completed' && e.p === 1))), FC.map(c => c[1]?.edits).filter(Boolean));
    await tap('[data-act=backup]'); await page.waitForSelector('#anis');
    check('Fate: و«سجلّي» فيه حساباتك في الأنمي: الحسابان مربوطان، وزر إلى «أنمياتي»', /MyAnimeList: مربوط ✓/.test(await page.textContent('#anis')) && await page.locator('#anis [data-act=ani-go]').count() === 1, await page.textContent('#anis'));
    await page.keyboard.press('Escape'); await page.unroute(base + '/api/accounts**');
    await page.evaluate(() => ['animeg.pass', 'fateg.progress', 'accounts.rev', 'accounts.full', 'accounts.q', 'accounts.on'].forEach(k => localStorage.removeItem(k))); }
  await page.goto(base + '/films/'); await page.waitForSelector('.tk'); await page.evaluate(() => { try { ['filmsg.progress', 'filmsg.pending', 'filmsg.pass'].forEach(k => localStorage.removeItem(k)); } catch {} }); await page.reload(); await page.waitForSelector('.tk');
  check(`الأفلام: ${FL.length} تذكرة والعنوان صحيح`, await page.locator('.tk').count() === FL.length && await page.title() === 'قائمة أفلامي' && await page.getAttribute('.top .home', 'href') === '../');
  await fits('الأفلام: الشبكة');
  // التقييمات الحية (E93، على الكمبيوتر): تذكرة الفيلم بتقييم IMDb من ملفاتها اليومية، وبطاقته به وبآراء النقاد؛ وما لا رقم له في IMDb على TMDB
  if (!mobile) { const RR = /\/films\/data\/ratings\.json/, F1 = FL.find(f => f.imdb && f.rating && f.kind === 'movie'), F2 = FL.find(f => f.imdb && f.rating && f !== F1 && f.kind === 'movie');
    await page.route(RR, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ at: '2026-11-28', r: { [F1.imdb]: [8.7, 123456, 91, 77] } }) })); await page.reload(); await page.waitForSelector('.tk');
    const tk = id => page.evaluate(i => document.querySelector(`#f-${i} .rate bdi`)?.textContent || '', id), t1 = await tk(F1.id), t2 = await tk(F2.id);
    await tap(`#f-${F1.id} .poster`); await page.waitForSelector('#sheet[open] .sh-head'); const facts = await page.evaluate(() => [...document.querySelectorAll('#sheet .facts .rate')].map(x => x.textContent.trim()));
    check('الأفلام: التذكرة بتقييم IMDb (8.7)، وبطاقته به وبآراء النقاد Rotten Tomatoes 91% وMetacritic 77، وما لا رقم له في IMDb على TMDB (E93)',
      t1 === '8.7' && t2 === F2.rating.toFixed(1) && facts.length === 3 && /IMDb 8\.7/.test(facts[0]) && /Rotten Tomatoes 91%/.test(facts[1]) && /Metacritic 77/.test(facts[2]), [t1, t2, F2.rating, facts]);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.unroute(RR); await page.reload(); await page.waitForSelector('.tk'); }
  // «مزاج السهرة» بأكثر من نوع (E62): لمسة تضيف ولمسة ترفع، ويُقدَّم ما يجمعها ويقال ذلك، ويُحفظ الاختيار
  { const gs = await page.$$eval('#mood .chip', c => c.map(x => x.dataset.g)), mood = () => page.evaluate(() => { const on = [...document.querySelectorAll('#mood .chip[aria-pressed=true]')], h = document.querySelector('#mood-hint');
      return { on: on.map(x => x.dataset.g).join(), names: on.map(x => x.firstChild.textContent), hint: h.hidden ? '' : h.textContent, meta: document.querySelector('#tonight .meta').textContent, saved: localStorage.getItem('films.mood') || '' }; });
    await tap(`#mood .chip[data-g="${gs[1]}"]`); await tap(`#mood .chip[data-g="${gs[2]}"]`); let m = await mood();
    check('الأفلام: مزاج السهرة بنوعين: الاثنان مضغوطان ومحفوظان، والاقتراح يجمعهما ويقال ذلك ونوعاه أول سطره', m.on === `${gs[1]},${gs[2]}` && /^فيلم يجمع /.test(m.hint) && m.names.every(n => m.meta.includes(n)) && m.saved === m.on, m);
    await tap(`#mood .chip[data-g="${gs[3]}"]`); m = await mood();
    check('الأفلام: ثلاثة أنواع: المختار أول الشريط بترتيب اختياره، والسطر إما يجمعها أو يسمّي ما في الفيلم منها وما ليس فيه (E76)', m.on === `${gs[1]},${gs[2]},${gs[3]}` && await page.$$eval('#mood .chip', c => c.slice(1, 4).map(x => x.dataset.g).join()) === m.on
      && (/^فيلم يجمع /.test(m.hint) || /^لا فيلم في قائمتك يجمعها كلها، فهذا أقربها: يجمع [12] من 3، فيه .+ وليس فيه .+\.$/.test(m.hint)), m);
    await tap(`#mood .chip[data-g="${gs[3]}"]`);
    await tap(`#mood .chip[data-g="${gs[1]}"]`); m = await mood(); check('الأفلام: لمسة ثانية ترفع النوع', m.on === gs[2] && !m.hint && m.saved === gs[2], m);
    await tap('#mood .chip[data-g=""]'); m = await mood(); check('الأفلام: «أي نوع» يرفعها كلها', m.on === '' && !m.hint && !m.saved, m); }
  check('الأفلام: أجزاء السلسلة متجاورة في «ترتيب قائمتي» بترتيب أحداثها مهما كان ترتيب إضافتها', await page.evaluate(ids => { const all = [...document.querySelectorAll('#grid .tk')].map(e => e.id), at = ids.map(m => all.indexOf('f-m' + m));
    return at.every((x, i) => x >= 0 && (i === 0 || x === at[i - 1] + 1)); }, PRED));
  check('الأفلام: تذكرة الجزء الذي تبدأ به الأحداث موسومة «بداية الأحداث»، وغيره بموضعه', (await page.textContent('#f-m766507 .tag')) === 'بداية الأحداث' && /^\d+\/\d+$/.test((await page.textContent('#f-m106 .tag')).trim()));
  check('الأفلام: ترتيب أحداث مجموعة TMDB من المحرّك يصل مع خريطة العوالم ويسِم أول الأحداث', await page.waitForFunction(id => document.querySelector(`#f-${id} .poster > .tag`)?.textContent === 'بداية الأحداث', cf.id, { timeout: 5000 }).then(() => true, () => false));
  await page.fill('#q', inCol.title.toLowerCase()); await page.waitForTimeout(350);
  const vis = await page.locator('.tk:not([hidden])').count(); check('الأفلام: البحث يصفّي ويعرض العدد', vis >= 1 && vis < FL.length && (await page.textContent('#count')).includes(String(vis)));
  await tap(`#f-${inCol.id} .seen`); check('الأفلام: «شاهدته» يُحفظ ويُختم', await page.evaluate(id => JSON.parse(localStorage.getItem('filmsg.progress')).films[id] === 'watched' && document.getElementById('f-' + id).classList.contains('watched'), inCol.id));
  await tap(`#f-${inCol.id} .poster`); await page.waitForSelector('#sheet[open] .sh-head'); await page.waitForTimeout(350);
  check('الأفلام: النافذة فيها أين يُعرض وترتيب السلسلة والروابط', await page.evaluate(([t, imdb]) => { const h = [...document.querySelectorAll('#sheet .links a')].map(a => a.href), o = document.querySelectorAll('#sheet .order li');
    return o.length >= 2 && [...document.querySelectorAll('#sheet .order li.here')].filter(li => li.offsetParent).length === 1 && h.includes(`https://letterboxd.com/tmdb/${t}`) && h.includes(`https://www.imdb.com/title/${imdb}/`) && h.some(x => /whattawatch/.test(x)) && document.querySelectorAll('#sheet .wgroup').length >= 1; }, [inCol.tmdb, inCol.imdb]));
  check('الأفلام: رابط الفيلم في العنوان', (await page.evaluate(() => location.hash)) === '#' + inCol.id);
  check('الأفلام: لافتة موقعه تحت العنوان (E53، E58): شارته وجملته، وخريطتها بنقطة مضيئة واحدة، ورقمه يطابق موضعه في ترتيب المشاهدة الظاهر، وما قبله أو بعده أزرار', await page.evaluate(() => { const c = document.querySelector('#sheet #chslot .chain'), li = [...document.querySelectorAll('#sheet .order li.here')].find(x => x.offsetParent), ol = li?.closest('ol');
    return !!c && !!li && c.querySelector('.ch-n span').textContent.startsWith(`${li.dataset.n} من ${ol.children.length} في `) && /بترتيب/.test(c.querySelector('.ch-n').textContent) && /\S/.test(c.querySelector('.ch-k').textContent) && !!c.querySelector('.ch-t')
      && c.querySelectorAll('.pos-map .here').length === 1 && c.querySelectorAll('.pos-map .d, .pos-map .here').length >= 2 && c.querySelectorAll('.ch-l').length >= 1; }), await page.evaluate(() => document.querySelector('#sheet #chslot')?.textContent));
  await tap('#sheet .chain .ch-n'); await page.waitForTimeout(900);
  check('الأفلام: «الترتيب كاملاً» في اللافتة ينزل إلى ترتيب المشاهدة', await page.evaluate(() => { const r = document.querySelector('#wslot').getBoundingClientRect(), b = document.getElementById('sheet-body').getBoundingClientRect(); return r.top >= b.top - 4 && r.top < b.top + b.height * .7; }));
  { await page.evaluate(() => { document.getElementById('sheet-body').scrollTop = 99999; }); const y = await page.evaluate(() => document.getElementById('sheet-body').scrollTop);
    await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(300);
    await tap(`#f-${inCol.id} .poster`); await page.waitForSelector('#sheet[open] .sh-head'); await page.waitForTimeout(350);
    check('الأفلام: نافذة تُفتح بعد أخرى أُغلقت وهي ممرَّرة تبدأ من أعلاها', y > 0 && await page.evaluate(() => document.getElementById('sheet-body').scrollTop) === 0, y); }
  // الفيلم الذي لا تجمعه سلسلة ولا عالم يُقال فيه ذلك صراحة (E58)
  { await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(250); let solo = null;
    for (const f of FL.filter(f => !f.col && f.kind === 'movie').slice(0, 10)) { await page.evaluate(id => { location.hash = '#' + id; }, f.id); await page.waitForSelector('#sheet[open] #chslot'); await page.waitForTimeout(250);
      solo = await page.evaluate(() => { const c = document.querySelector('#sheet #chslot .chain.solo'); return c && { k: c.querySelector('.ch-k').textContent, t: c.querySelector('.ch-t')?.textContent, dots: c.querySelectorAll('.pos-map .here').length, n: !!c.querySelector('.ch-n') }; });
      await page.keyboard.press('Escape'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(200); if (solo) break; }
    check('الأفلام: الفيلم الذي لا سلسلة له لافتته «فيلم منفرد: قائم بذاته» بنقطة وحدها', solo?.k === 'فيلم منفرد' && /^قائم بذاته/.test(solo.t) && solo.dots === 1 && !solo.n, solo);
    await tap(`#f-${inCol.id} .poster`); await page.waitForSelector('#sheet[open] .sh-head'); await page.waitForTimeout(350); }
  // تكبير البوستر (zoom.js المشترك): يُرفع من مكانه فوق النافذة، وEsc والرجوع والسحب تغلقه وحده وتبقى نافذة الفيلم ورابطها.
  // والدقة الأعلى في .pz-hi، إلا إن كان المتصفح قد عرض البوستر الصغير بها من ذاكرته (Chrome يختار من srcset أكبر ما عنده) فتكون في .pz-lo
  await tap('#sheet .sh-head [data-zoom]'); await page.waitForSelector('dialog.pz[open]'); await page.waitForTimeout(950);
  check('الأفلام: البوستر يُكبَّر فوق النافذة بعنوانه وبدقة أعلى، ومكانه فارغ', await page.evaluate(t => { const d = document.querySelector('dialog.pz'), r = d.querySelector('.pz-card').getBoundingClientRect();
    return document.querySelector('#sheet .sh-head .poster').classList.contains('pz-lifted') && d.querySelector('.pz-cap').textContent === t && /\/(w500|w780|original)\//.test(d.querySelector('.pz-hi').src || d.querySelector('.pz-lo').src)
      && r.width > 200 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 && Math.abs(r.width / r.height - 2 / 3) < .02; }, inCol.title),
    JSON.stringify(await page.evaluate(() => { const d = document.querySelector('dialog.pz'), r = d.querySelector('.pz-card').getBoundingClientRect(); return { lifted: document.querySelector('#sheet .sh-head .poster')?.classList.contains('pz-lifted'), cap: d.querySelector('.pz-cap')?.textContent, hi: d.querySelector('.pz-hi')?.src, r: [r.width, r.height, r.left, r.right, r.top, r.bottom].map(Math.round), iw: innerWidth, ih: innerHeight }; })));
  await fits('الأفلام: البوستر المكبّر');
  await page.keyboard.press('Escape'); await page.waitForSelector('dialog.pz', { state: 'hidden' }); await page.waitForTimeout(350);
  check('الأفلام: Esc يغلق البوستر وحده ويعيده مكانه', await page.evaluate(id => document.querySelector('#sheet').open && location.hash === '#' + id && !document.querySelector('.pz-lifted') && history.state?.film === id && !history.state?.pz, inCol.id));
  await tap('#sheet .sh-head [data-zoom]'); await page.waitForSelector('dialog.pz[open]'); await page.waitForTimeout(950);
  await page.goBack(); await page.waitForSelector('dialog.pz', { state: 'hidden' }); await page.waitForTimeout(350);
  check('الأفلام: الرجوع يغلق البوستر وحده', await page.evaluate(id => document.querySelector('#sheet').open && location.hash === '#' + id && !document.querySelector('.pz-lifted'), inCol.id));
  if (!mobile) { // السحب القصير يعيده مكانه بارتداد، والسحب لأسفل يغلقه
    await tap('#sheet .sh-head [data-zoom]'); await page.waitForSelector('dialog.pz[open]'); await page.waitForTimeout(950);
    const c = await page.locator('dialog.pz .pz-card').boundingBox(), cx = c.x + c.width / 2, cy = c.y + c.height / 2;
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy + 30, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(700);
    check('الأفلام: السحب القصير يعيد البوستر مكانه', await page.evaluate(() => document.querySelector('dialog.pz').open && !document.querySelector('.pz-fly').style.transform));
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx, cy + 240, { steps: 10 }); await page.mouse.up(); await page.waitForSelector('dialog.pz', { state: 'hidden' }); await page.waitForTimeout(350);
    check('الأفلام: سحب البوستر لأسفل يغلقه وحده', await page.evaluate(id => document.querySelector('#sheet').open && location.hash === '#' + id && !document.querySelector('.pz-lifted'), inCol.id)); }
  // ستاك البطاقات (E89): فيلم من سلسلة الفيلم المفتوح خطوة فوقه، والرجوع يعيد الأول إلى موضع القراءة فيه، و× يغلقهما معاً
  if (!mobile) { const other = await page.evaluate(id => [...document.querySelectorAll('#sheet [data-act=open][data-id]')].map(b => b.dataset.id).find(x => x !== id) || null, inCol.id);
    check('الأفلام: في بطاقة فيلم من سلسلة فيلمٌ آخر منها يُفتح من البطاقة', !!other);
    if (other) { const t0 = await page.evaluate(() => document.querySelector('#sheet-body h2').textContent), btn = id => `#sheet [data-act=open][data-id="${id}"]`;
      await page.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'center' }), btn(other)); await page.waitForTimeout(150); const y0 = await page.evaluate(() => document.getElementById('sheet-body').scrollTop);
      await page.evaluate(sel => document.querySelector(sel).click(), btn(other)); await page.waitForFunction(id => location.hash === '#' + id, other, { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(300);
      const top = await page.evaluate(() => ({ sb: !document.querySelector('#sheet .sback').hidden, say: document.querySelector('#sheet .sback').getAttribute('aria-label'), k: history.state?.k }));
      await page.goBack(); await page.waitForFunction(id => location.hash === '#' + id, inCol.id, { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(500);
      const back = await page.evaluate(() => ({ t: document.querySelector('#sheet-body h2').textContent, y: document.getElementById('sheet-body').scrollTop, open: document.getElementById('sheet').open, sb: document.querySelector('#sheet .sback').hidden }));
      check('الأفلام: فيلم من سلسلة الفيلم المفتوح خطوة فوقه بزر «رجوع» باسمه، والرجوع يعيد الأول إلى موضع القراءة فيه (E89)', top.sb && top.say === `رجوع إلى «${t0}»` && top.k === 2 && back.open && back.t === t0 && Math.abs(back.y - y0) < 30 && back.sb, [top, back, y0]);
      await page.evaluate(sel => document.querySelector(sel).click(), btn(other)); await page.waitForTimeout(400);
      await tap('#sheet [data-act=close]'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(300);
      check('الأفلام: و× يغلق البطاقتين معاً ولا يبقى في السجل ما يعيد فتحهما', await page.evaluate(() => !location.hash && !history.state?.film));
      await tap(`#f-${inCol.id} .poster`); await page.waitForSelector('#sheet[open] .sh-head'); await page.waitForTimeout(350); } }
  await fits('الأفلام: النافذة'); await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' });
  await page.waitForTimeout(400); await page.evaluate(() => { location.hash = '#m218'; }); await page.waitForSelector('#sheet[open] .order .rc'); await page.waitForTimeout(300);
  check('الأفلام: سلسلة مراجَعة تعرض التوصيات والمسلسل المرتبط بتقييمه', await page.evaluate(() => { const o = document.querySelector('#sheet .order'), t = o.textContent; return o.querySelectorAll('.rc.watch').length >= 2 && o.querySelectorAll('.rc.skip').length >= 1 && t.includes('Sarah Connor') && t.includes('مسلسل') && /\d\.\d/.test(t) && document.querySelector('#wslot .sec > .note').textContent.includes('توصيات'); }));
  await fits('الأفلام: نافذة سلسلة مراجَعة'); await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' });
  // ترتيب الأحداث وترتيب الصدور في البطاقة
  await page.waitForTimeout(300); await page.evaluate(() => { location.hash = '#m106'; }); await page.waitForSelector('#sheet[open] .ordv'); await page.waitForTimeout(250);
  check('الأفلام: ترتيب الأحداث أولاً مع تبديل إلى ترتيب الصدور', await page.evaluate(() => { const vis = [...document.querySelectorAll('#wslot [data-ov]')].filter(d => !d.hidden);
    return vis.length === 1 && vis[0].dataset.ov === 'chrono' && vis[0].querySelector('li .t b').textContent === 'Prey' && document.querySelector('[data-act=ordv][aria-pressed=true]').dataset.v === 'chrono'; }));
  await tap('#wslot [data-act=ordv][data-v=release]'); await page.waitForTimeout(150);
  check('الأفلام: ترتيب الصدور يبدأ بالأصل، والاختيار يبقى للبطاقة التالية', await page.evaluate(() => { const vis = [...document.querySelectorAll('#wslot [data-ov]')].filter(d => !d.hidden);
    return vis.length === 1 && vis[0].dataset.ov === 'release' && vis[0].querySelector('li .t b').textContent === 'Predator'; }));
  await fits('الأفلام: تبديل الترتيب'); await tap('#wslot [data-act=ordv][data-v=chrono]'); await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' });
  // خريطة العوالم في بطاقة فيلم من القائمة
  await page.waitForTimeout(300); await page.evaluate(id => { location.hash = '#' + id; }, solo.id); await page.waitForSelector('#sheet[open] #wslot .wk'); await page.waitForTimeout(300);
  check('الأفلام: عالم آلي بنوعه وترتيب أحداثه، والأنمي خارج القائمة موصوف وسبب تقدّمه مذكور', await page.evaluate(() => { const o = document.querySelector('#wslot [data-ov=chrono] .order'), rows = o.querySelectorAll(':scope > li');
    return rows.length === 3 && o.querySelectorAll('li.here').length === 1 && document.querySelector('#wslot .wk').textContent === 'عالم مشترك' && rows[0].textContent.includes('أنمي') && rows[0].textContent.includes('خارج قائمتك')
      && rows[0].textContent.includes('قبل «Out Film»، عام 1850 · مؤكد من مصدرين') && rows[1].textContent.includes('Out Film') && rows[2].classList.contains('here'); }));
  check('الأفلام: العالم المرتّب بالأحداث يبدّل إلى الصدور، والصدور هو المُوصى به للمشاهدة الأولى', await page.evaluate(() => { const rel = document.querySelector('#wslot [data-act=ordv][data-v=release]');
    return !!rel && rel.textContent.includes('المُوصى به') && !document.querySelector('#wslot [data-act=ordv][data-v=chrono] small') && document.querySelector('#wslot .sec > .note').textContent.includes('حسب أحداث القصة'); }));
  await tap('#wslot .why summary'); await page.waitForTimeout(200);
  check('الأفلام: «كيف رُتّب حسب الأحداث؟» يعرض الجملة بلغتها ورابط مصدرها', await page.evaluate(q => { const d = document.querySelector('#wslot .why'), b = d.querySelectorAll('blockquote');
    return d.open && b.length === 2 && d.querySelector('li small').textContent.startsWith('مؤكد من مصدرين:') && !d.querySelector('li').firstChild.parentNode.textContent.includes('· مؤكد') && b[0].textContent.includes(q) && b[0].getAttribute('dir') === 'ltr' && b[0].querySelector('a').href === 'https://en.wikipedia.org/wiki/Out_Show' && b[1].textContent.includes('keyword: prequel'); }, QUOTE));
  await fits('الأفلام: دليل ترتيب الأحداث');
  check('الأفلام: العالم الآلي يذكر أنه بلا مراجعة ويربط مصادره', await page.evaluate(() => { const n = document.querySelector('#wslot .sec > .note'), h = [...n.querySelectorAll('a')].map(a => a.href);
    return n.textContent.includes('لم يُراجَع يدوياً') && h.includes('https://www.wikidata.org/wiki/Q_T') && h.includes('https://en.wikipedia.org/wiki/Test') && !document.querySelector('#wslot .order .rc.watch'); }));
  check('الأفلام: رابط بطاقته في دليل DC', (await page.getAttribute('#wslot .xdoor', 'href')) === '../dc/#w=the-dark-knight-rises-2012');
  check('الأفلام: أعمال مرتبطة بالأصل والرواية، بلا تكرار ما في الترتيب', await page.evaluate(() => { const r = document.querySelectorAll('#wslot .rels .part'), s = document.querySelector('#wslot .srcs');
    return r.length === 1 && r[0].textContent.includes('Old Original') && r[0].querySelector('.rl.original').textContent === 'الأصل' && s.textContent.includes('مقتبس عن رواية') && s.querySelector('a').href.includes('Some_Novel'); }));
  await tap('#wslot .wider summary'); await page.waitForTimeout(250);
  check('الأفلام: السلسلة الأوسع مطوية ومختصرة حول هذا العمل', await page.evaluate(() => { const w = document.querySelector('#wslot .wider'), o = w.querySelector('.order'), vis = [...o.children].filter(li => li.offsetHeight > 0);
    return w.open && w.querySelector('summary').textContent.includes('سلسلة أوسع') && o.classList.contains('clip') && vis.length === 9 && vis.some(li => li.classList.contains('here')) && vis[0].dataset.n === '7'; }));
  await fits('الأفلام: نافذة العالم الآلي'); await tap('#wslot .wider .more'); await page.waitForTimeout(200);
  check('الأفلام: «اعرض الترتيب كاملاً» يعرض الأعمال كلها بأرقامها', await page.evaluate(() => { const o = document.querySelector('#wslot .wider .order'), vis = [...o.children].filter(li => li.offsetHeight > 0);
    return vis.length === 21 && vis[20].dataset.n === '21' && document.querySelector('#wslot .wider .more').getAttribute('aria-expanded') === 'true'; }));
  await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' });
  await page.waitForTimeout(300); await page.evaluate(id => { location.hash = '#' + id; }, cf.id); await page.waitForSelector('#sheet[open] #wslot .ordv'); await page.waitForTimeout(250);
  check('الأفلام: مجموعة TMDB مرتّبة بالأحداث: الفيلم أولاً بسببه، والملاحظة تذكر المصدر', await page.evaluate(() => { const rows = document.querySelectorAll('#wslot [data-ov=chrono] .order > li'), n = document.querySelector('#wslot .sec > .note').textContent;
    return rows.length === 2 && rows[0].classList.contains('here') && rows[0].textContent.includes('قبل «Col Original» · مصدره Wikipedia فقط') && !rows[0].textContent.includes('مؤكد') && n.includes('مجموعة') && n.includes('حسب أحداث القصة') && !!document.querySelector('#wslot .why'); }));
  await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' });
  await tap('[data-act=reset]'); await page.waitForTimeout(300);
  check('الأفلام: ما شاهدته يختفي من القائمة ويُذكر عدده', await page.evaluate(id => document.getElementById('f-' + id).hidden && document.querySelector('#count').textContent.includes('مخفي') && document.querySelector('#tally').textContent.includes('بقي'), inCol.id));
  await tap('[data-act=show-all]'); await page.waitForTimeout(250);
  check('الأفلام: «أظهر الكل» يعيده مختوماً', await page.evaluate(id => { const el = document.getElementById('f-' + id); return !el.hidden && el.classList.contains('watched') && document.querySelector('[data-v=all]').getAttribute('aria-pressed') === 'true'; }, inCol.id));
  // Letterboxd (E86، على الكمبيوتر): يومياتك تصل وحدها، وما تعلّمه هنا في ملف استيراد بصيغته ترفعه أنت. الخادم مُحاكى
  if (!mobile) { const calls = [], IMP = [], LBS = { on: false, boot: false, told: false }, KNOWN = new Set(), log0 = await page.evaluate(() => JSON.parse(localStorage.getItem('filmsg.progress') || '{"films":{}}').films);
    const NEWW = FL.find(f => f.kind === 'movie' && !log0[f.id]), seen0 = Object.entries(log0).filter(([k, v]) => v === 'watched' && /^m\d+$/.test(k)).map(([k]) => +k.slice(1));
    await page.route(base + '/api/accounts**', r => { const q = r.request(), path = new URL(q.url()).pathname.replace('/api/accounts', ''), b = JSON.parse(q.postData() || 'null'), pw = q.headers()['x-pass'];
      const J = o => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) }), links = { letterboxd: LBS.on ? { on: true, user: 'fa9o0oll', at: Date.now() } : { on: false, ready: true } }; calls.push([path || '/', b]);
      if (pw !== 'pw-lb') return r.fulfill({ status: 401, contentType: 'application/json', body: '{"pass":true,"error":"كلمة السر غير صحيحة."}' });
      const lb = { user: 'fa9o0oll', known: [...KNOWN], wl: [] };
      if (!path) return J({ links }); if (path === '/link') { LBS.on = true; return J({ done: true, user: 'fa9o0oll' }); }
      if (path === '/sync') { if (b.guide !== 'films') return J({ rev: 0, changes: [], links }); if (!LBS.boot && !b.full) return J({ needFull: true, rev: 0, changes: [], links, lb }); LBS.boot = true;
        const ch = LBS.told ? [] : [{ id: NEWW.id, s: 'watched', src: 'letterboxd' }]; LBS.told = true; KNOWN.add(NEWW.tmdb); return J({ rev: 1, changes: ch, links, lb: { ...lb, known: [...KNOWN] } }); }
      if (path === '/films/sent') { for (const id of b.ids) KNOWN.add(id); return J({ known: KNOWN.size, wl: 0 }); } return J({}); });
    await tap('.top [data-act=acct]'); await page.waitForSelector('#lbx[open] .lbx-pass');
    check('الأفلام: زر Letterboxd في الرأس يفتح نافذته، وبلا كلمة سر في المتصفح تُطلب أولاً', await page.locator('#lbx .lbx-pass input[type=password]').count() === 1);
    // كلمة السر بلوحة مفاتيح عربية (E125): ينبّه الحقل ولا يُرسل النموذج، ولا تُحفظ
    await page.fill('#lbx .lbx-pass input', 'زي-ثب'); await page.press('#lbx .lbx-pass input', 'Enter'); await page.waitForTimeout(300);
    check('كلمة السر بحروف عربية: الحقل يقول إن لوحة المفاتيح على العربية، ولا تُرسل ولا تُحفظ', /لوحة المفاتيح على العربية/.test(await page.$eval('#lbx .lbx-pass input', i => i.validationMessage)) && await page.locator('#lbx .lbx-pass').count() === 1 && await page.evaluate(() => !localStorage.getItem('animeg.pass')));
    await page.fill('#lbx .lbx-pass input', 'pw-lb'); await page.press('#lbx .lbx-pass input', 'Enter'); await page.waitForSelector('#lbx .lbx-link');
    await page.fill('#lbx .lbx-link input', 'https://letterboxd.com/fa9o0oll/'); await page.press('#lbx .lbx-link input', 'Enter'); await page.waitForSelector('#lbx .lbx-on');
    await page.waitForFunction(id => JSON.parse(localStorage.getItem('filmsg.progress') || '{"films":{}}').films[id] === 'watched', NEWW.id, { timeout: 8000 }).catch(() => {});
    const full = calls.find(c => c[0] === '/sync' && c[1]?.full)?.[1].full || {};
    check('ربط Letterboxd باسم صفحتك، ويبدأ من سجلّ القائمة كله (أفلامها لـLetterboxd ومسلسلاتها لـTrakt)', calls.some(c => c[0] === '/link' && c[1].svc === 'letterboxd' && c[1].user === 'https://letterboxd.com/fa9o0oll/')
      && /letterboxd\.com\/fa9o0oll/.test(await page.textContent('#lbx .lbx-on')) && Object.keys(full).length === Object.keys(log0).filter(k => /^[mt]\d+$/.test(k)).length && Object.keys(full).every(k => /^[mt]\d+$/.test(k)), Object.keys(full));
    check('ما سجّلته في يومياتك يصير هنا «شاهدته» ويقال ذلك', await page.evaluate(id => JSON.parse(localStorage.getItem('filmsg.progress')).films[id] === 'watched', NEWW.id) && /وصل من يومياتك في Letterboxd: فيلم واحد/.test(await page.textContent('#toast')));
    await page.waitForSelector('#lbx [data-act=lbx-file][data-k=watched]');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#lbx [data-act=lbx-file][data-k=watched]')]), csv = fs.readFileSync(await dl.path(), 'utf8').trim().split('\n');
    check('ملف الاستيراد بصيغة Letterboxd: رقم TMDB والاسم والسنة (وتقييمك ويوم مشاهدته إن كانا، E122) لما شاهدته هنا ولم يصله، بلا ما جاء منه', csv[0] === 'tmdbID,Title,Year,Rating,WatchedDate' && csv.length - 1 === seen0.length && seen0.every(id => csv.some(l => l.startsWith(id + ',"'))) && !csv.some(l => l.startsWith(NEWW.tmdb + ',')) && /^letterboxd-watched-\d{4}-\d\d-\d\d\.csv$/.test(dl.suggestedFilename()), [csv.slice(0, 3), seen0.length, dl.suggestedFilename()]);
    await page.waitForFunction(() => /لا شيء/.test(document.querySelector('#lbx .lbx-due p')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
    check('وبعد تنزيله صار معروفاً له: لا ينتظر شيء، ويقال أين يُرفع', calls.some(c => c[0] === '/films/sent' && c[1].kind === 'watched' && c[1].ids.length === seen0.length) && /لا شيء/.test(await page.textContent('#lbx .lbx-due p')) && /ارفعه من صفحة الاستيراد/.test(await page.textContent('#lbx .msg')));
    // سجلّك كله في Letterboxd من ملف «تصدير بياناتك» (E88): ما في القائمة يُطابَق هنا، والباقي من TMDB، وما ليس في القائمة يُضاف إليها بطلب واحد
    { const one = f => FL.filter(g => g.title.toLowerCase() === f.title.toLowerCase()).length === 1;   // اسم لا يحمله غيره في القائمة (Saw 2003 وSaw 2004 يطابقهما Letterboxd بالسؤال لا هنا)
      const free = FL.filter(f => f.kind === 'movie' && f.year && !log0[f.id] && f.id !== NEWW.id && f.id !== inCol.id && one(f)), LW = free.at(-1), LN = free.at(-2), AF = [], cmp = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      await page.route(base + '/api/add-film', r => { const b = JSON.parse(r.request().postData() || '{}'); AF.push(b); const J = o => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) });
        if (b.password !== 'pw-lb') return r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"password"}' });
        if (b.action === 'match') return J({ items: b.items.map(it => it.name === 'Imported Film' ? { ...it, tmdb: 990001, title: 'Imported Film', y: 2026 } : { ...it, miss: 1 }) });
        if (b.action === 'import') return J({ added: b.items.length }); return J({}); });
      const zip = mkZip({ 'profile.csv': 'Username\nfa9o0oll\n', 'watched.csv': csvOf([[LW.title, LW.year], ['Imported Film', 2026], ['Mystery Reel', 1999]]), 'watchlist.csv': csvOf([[LN.title, LN.year], [LW.title, LW.year]]), 'deleted/watched.csv': csvOf([['Deleted One', 2001]]) });
      await page.setInputFiles('#lbx .lbx-file-in', { name: 'letterboxd-fa9o0oll-2026-11-28-02-00-utc.zip', mimeType: 'application/zip', buffer: zip });
      await page.waitForFunction(() => /عُلّم «شاهدته»/.test(document.querySelector('#lbx .msg')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
      const L1 = await page.evaluate(() => JSON.parse(localStorage.getItem('filmsg.progress')).films), msg = await page.textContent('#lbx .msg').catch(() => ''), m = AF.find(x => x.action === 'match'), im = AF.find(x => x.action === 'import');
      check('سجلّك كله في Letterboxd من ملف تصديره كما نزل (ZIP): ما شاهدته هناك «شاهدته» هنا، وقائمة المشاهدة «سأشاهده» (ولا ينزل فيلم شاهدته إليها)', L1[LW.id] === 'watched' && L1.m990001 === 'watched' && L1[LN.id] === 'next', [L1[LW.id], L1.m990001, L1[LN.id]]);
      check('ما في القائمة يُطابَق هنا بالاسم والسنة، والباقي من TMDB، وما حذفته هناك (deleted) لا يُؤخذ', !!m && cmp(m.items.map(x => x.name).sort(), ['Imported Film', 'Mystery Reel']) && !AF.some(x => JSON.stringify(x).includes('Deleted One')), JSON.stringify(m?.items));
      check('وما ليس في القائمة يُضاف إليها بطلب واحد', !!im && cmp(im.items, [{ tmdb: 990001, title: 'Imported Film', year: 2026 }]) && AF.filter(x => x.action === 'import').length === 1, JSON.stringify(im?.items));
      check('وما جاء من Letterboxd صار معروفاً له فلا يعود في ملف الاستيراد إليه، ويقال ما حدث وما لم يُعرف', calls.some(c => c[0] === '/films/sent' && c[1].kind === 'watched' && c[1].ids.includes(LW.tmdb) && c[1].ids.includes(990001))
        && calls.some(c => c[0] === '/films/sent' && c[1].kind === 'next' && cmp(c[1].ids, [LN.tmdb])) && /عُلّم «شاهدته» على فيلمين، و«سأشاهده» على فيلم واحد\. وأُضيف منها إلى قائمتك فيلم واحد/.test(msg) && /Mystery Reel \(1999\)/.test(msg), msg);
      const sentImp = () => [[LW.id, 'watched'], ['m990001', 'watched'], [LN.id, 'next']].every(([i, st]) => calls.some(c => c[0] === '/sync' && c[1]?.edits?.some(e => e.id === i && e.s === st)));
      for (let i = 0; i < 80 && !sentImp(); i++) await page.waitForTimeout(100);
      check('وما عُلّم بالاستيراد يصل الخادم أيضاً، فيصل دليلَي DC ومارفل ما فيهما من أفلام (E95)', sentImp(), calls.filter(c => c[0] === '/sync').map(c => (c[1]?.edits || []).map(e => e.id + ':' + e.s).join(' ')));
      // وتقييماتك القديمة ويوم كل مشاهدة (E123): من ratings.csv وdiary.csv في الملف نفسه. تُملأ حيث لا تقييم ولا يوم هنا، وما قيّمته هنا يبقى
      const RA = free.at(-3), DA = free.at(-4), q2 = v => `"${String(v).replace(/"/g, '""')}"`;
      await page.evaluate(id => { const p = JSON.parse(localStorage.getItem('filmsg.progress')); (p.rate ||= {})[id] = { r: 6 }; localStorage.setItem('filmsg.progress', JSON.stringify(p)); }, LW.id);
      await page.keyboard.press('Escape'); await page.reload(); await page.waitForSelector('.tk:not([hidden])'); await tap('.top [data-act=acct]'); await page.waitForSelector('#lbx[open] .lbx-on');
      const sent0 = calls.length, zip2 = mkZip({ 'watched.csv': csvOf([[LW.title, LW.year], [RA.title, RA.year], [DA.title, DA.year]]),
        'ratings.csv': 'Date,Name,Year,Letterboxd URI,Rating\n' + [[LW, '2.5'], [RA, '3.5'], [DA, '4.5']].map(([f, r]) => `2025-01-01,${q2(f.title)},${f.year},https://boxd.it/x,${r}`).join('\n') + '\n',
        'diary.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' + [[DA, '3', '', '2021-03-04'], [DA, '4', 'Yes', '2024-06-01'], [LW, '2.5', '', '2023-02-02']].map(([f, r, rw, d]) => `${d},${q2(f.title)},${f.year},https://boxd.it/y,${r},${rw},,${d}`).join('\n') + '\n',
        'deleted/diary.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2020-01-01,Deleted Two,2002,https://boxd.it/z,5,,,2020-01-01\n' });
      await page.setInputFiles('#lbx .lbx-file-in', { name: 'letterboxd-fa9o0oll-2026-12-17-12-00-utc.zip', mimeType: 'application/zip', buffer: zip2 });
      await page.waitForFunction(() => /وصل تقييمك/.test(document.querySelector('#lbx .msg')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
      const L2 = await page.evaluate(() => JSON.parse(localStorage.getItem('filmsg.progress'))), msg2 = await page.textContent('#lbx .msg').catch(() => '');
      check('تقييماتك القديمة من ملف التصدير (ratings.csv) تصير تقييمك هنا، ويوم أحدث مشاهدة في يومياتك (diary.csv) يومها، وما قيّمته فيه صار «شاهدته»',
        L2.films[RA.id] === 'watched' && L2.films[DA.id] === 'watched' && cmp(L2.rate?.[RA.id], { r: 7 }) && cmp(L2.rate?.[DA.id], { r: 9, d: '2024-06-01' }), JSON.stringify([L2.films[RA.id], L2.rate?.[RA.id], L2.rate?.[DA.id]]));
      check('وما قيّمته هنا يبقى كما هو، ويُملأ يومه وحده إن لم يكن', cmp(L2.rate?.[LW.id], { r: 6, d: '2023-02-02' }), JSON.stringify(L2.rate?.[LW.id]));
      check('ويقال ما وصل وما بقي، وما حذفته هناك (deleted) لا يُؤخذ', /عُلّم «شاهدته» على فيلمين\. وصل تقييمك إلى فيلمين، ويوم مشاهدتك إلى فيلمين\. وفي فيلم واحد تقييمك هنا غير تقييمك هناك، فبقي كما هو/.test(msg2) && !AF.some(x => JSON.stringify(x).includes('Deleted Two')), msg2);
      const s2 = calls.slice(sent0).find(c => c[0] === '/films/sent' && c[1].kind === 'watched');
      check('وتقييمك في Letterboxd صار معروفاً للخادم (lb.r)، فلا يعود في ملف الاستيراد إلا ما قيّمته هنا بغيره', !!s2 && cmp(s2[1].r, { [LW.tmdb]: 5, [RA.tmdb]: 7, [DA.tmdb]: 9 }), JSON.stringify(s2?.[1]?.r));
      const sentR = () => [[RA.id, 7, ''], [DA.id, 9, '2024-06-01'], [LW.id, 6, '2023-02-02']].every(([i, r, d]) => calls.slice(sent0).some(c => c[0] === '/sync' && c[1]?.edits?.some(e => e.id === i && e.s === 'watched' && e.r === r && e.d === d)));
      for (let i = 0; i < 80 && !sentR(); i++) await page.waitForTimeout(100);
      check('وما وصل من تقييم ويوم يصل الخادم أيضاً، فيصل دليلَي DC ومارفل وأجهزتك الأخرى', sentR(), calls.slice(sent0).filter(c => c[0] === '/sync').map(c => (c[1]?.edits || []).map(e => `${e.id}:${e.s}:${e.r}:${e.d}`).join(' ')));
      await page.unroute(base + '/api/add-film'); IMP.push(LW.id, LN.id, 'm990001', RA.id, DA.id); }
    await fits('الأفلام: نافذة Letterboxd'); await page.keyboard.press('Escape'); await page.waitForSelector('#lbx', { state: 'hidden' });
    // ما تعلّمه هنا بعد الربط يصل الخادم بمفتاحه كما هو (m ورقم الفيلم في TMDB)، ويخرج من الانتظار
    const until = async f => { for (let i = 0; i < 80 && !f(); i++) await page.waitForTimeout(100); return !!f(); }, MK = FL.find(f => f.kind === 'movie' && f.poster && !log0[f.id] && f.id !== NEWW.id && f.id !== inCol.id);
    await tap(`#f-${MK.id} .seen`); const sent = () => calls.some(c => c[0] === '/sync' && c[1]?.edits?.some(e => e.id === MK.id && e.s === 'watched'));
    check('الأفلام: ما تعلّمه بعد ربط Letterboxd يصل الخادم برقمه، ولا يبقى ينتظر', await until(sent) && await page.waitForFunction(() => !Object.keys(JSON.parse(localStorage.getItem('accounts.q') || '{}').films || {}).length, null, { timeout: 5000 }).then(() => true, () => false), calls.filter(c => c[0] === '/sync').map(c => c[1]?.edits));
    // جهاز عرف حساباته من «أنمياتي» قبل أن يُربط Letterboxd من جهاز آخر: لا يسأل الخادم عند كل فتح، ويسأل بعد عشر دقائق أو حين تفتح النافذة، فيبدأ من سجلّه بلا ضغطة أخرى
    const asOther = mins => page.evaluate(m => { localStorage.setItem('accounts.on', JSON.stringify({ links: { mal: { on: true }, simkl: { on: false } }, at: Date.now() - m * 60e3 })); localStorage.removeItem('accounts.rev'); }, mins);
    const booted = () => calls.some(c => c[0] === '/sync' && c[1]?.full && Object.keys(c[1].full).length);
    await asOther(1); LBS.boot = false; calls.length = 0; await page.reload(); await page.waitForSelector('.tk:not([hidden])'); await page.waitForTimeout(2500);
    check('جهاز آخر عرف حساباته قبل دقيقة: لا يسأل الخادم عند كل فتح', calls.length === 0, calls.map(c => c[0]));
    await tap('.top [data-act=acct]'); await page.waitForSelector('#lbx[open]');
    check('وفتح نافذة Letterboxd فيه يسأل عن الربط ويبدأ من سجلّه', await until(booted) && calls[0][0] === '/' && /letterboxd\.com\/fa9o0oll/.test(await page.textContent('#lbx .lbx-on')), calls.map(c => c[0]));
    await page.keyboard.press('Escape'); await page.waitForSelector('#lbx', { state: 'hidden' });
    await asOther(11); LBS.boot = false; calls.length = 0; await page.reload(); await page.waitForSelector('.tk:not([hidden])');
    check('وبعد عشر دقائق يسأل وحده حين تُفتح الصفحة، ويبدأ من سجلّه', await until(booted) && calls[0][0] === '/', calls.map(c => c[0]));
    await page.unroute(base + '/api/accounts**'); await page.evaluate(ids => { const p = JSON.parse(localStorage.getItem('filmsg.progress')); for (const k of ids) { delete p.films[k]; if (p.rate) delete p.rate[k]; } localStorage.setItem('filmsg.progress', JSON.stringify(p)); ['accounts.on', 'accounts.q', 'accounts.rev', 'accounts.full', 'animeg.pass'].forEach(k => localStorage.removeItem(k)); }, [NEWW.id, MK.id, ...IMP]);
    await page.reload(); await page.waitForSelector('.tk:not([hidden])'); if (await page.$('[data-act=show-all]')) { await tap('[data-act=show-all]'); await page.waitForTimeout(300); } }
  await tap('[data-act=reset]'); await page.waitForTimeout(250);
  const other = FL.find(f => f.id !== inCol.id && f.kind === 'movie' && f.poster); await tap(`#f-${other.id} .seen`); await page.waitForTimeout(1300);
  check('الأفلام: التعليم من القائمة يُخرج التذكرة منها مع زر تراجع', await page.evaluate(id => document.getElementById('f-' + id).hidden && !!document.querySelector('#toast.act button'), other.id));
  await page.evaluate(() => document.querySelector('#toast button').click()); await page.waitForTimeout(300);
  check('الأفلام: التراجع يعيدها', await page.evaluate(id => !document.getElementById('f-' + id).hidden && !JSON.parse(localStorage.getItem('filmsg.progress')).films[id], other.id));
  await tap('[data-v=series]'); await page.waitForSelector('.fr'); check('الأفلام: عرض السلاسل مرقّم', await page.locator('.fr').count() > 20 && (await page.textContent('.fr .part .n')).trim() === '1'); await fits('الأفلام: السلاسل');
  check('الأفلام: العالم الآلي في عرض السلاسل بوصفه', await page.evaluate(() => [...document.querySelectorAll('.fr')].some(f => f.querySelector('h3').textContent === 'Test Universe' && f.querySelector('header span').textContent.includes('مرتّب آلياً'))));
  await tap('[data-v=grid]'); await tap('[data-act=add]'); await page.waitForSelector('#add[open]'); await page.fill('#add-q', 'test film 1999'); await page.fill('#add-pass', 'bad'); await tap('#add-form [type=submit]'); await page.waitForTimeout(300);
  check('الأفلام: كلمة سر خاطئة تُرفض برسالة', (await page.textContent('#add-msg')).includes('كلمة السر'));
  await page.fill('#add-pass', 'pw'); await tap('#add-form [type=submit]'); await page.waitForSelector('.cand'); check('الأفلام: الإضافة تعرض المرشح وسلسلته قبل الحفظ', (await page.textContent('.cand')).includes('Test Saga'));
  await fits('الأفلام: نافذة الإضافة');
  check('الأفلام: نتيجة في القائمة لها «افتح بطاقته»، وغيرها «التفاصيل» و«أضفه»', await page.locator(`.cand [data-act=cand-open][data-id=${inCol.id}]`).count() === 1 && await page.locator('.cand [data-act=preview][data-tmdb="999001"]').count() === 1 && await page.locator('.cand [data-act=add-pick]').count() === 1);
  await tap('.cand [data-act=cand-open]'); await page.waitForSelector('#sheet[open] .sh-acts [data-act=set]');
  check('الأفلام: «افتح بطاقته» يغلق البحث ويفتح بطاقة الفيلم من القائمة', !(await page.evaluate(() => document.querySelector('#add').open)) && (await page.evaluate(() => location.hash)) === '#' + inCol.id);
  await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(300);
  await tap('[data-act=add]'); await page.waitForSelector('#add[open]'); await page.fill('#add-q', 'test film 1999'); await tap('#add-form [type=submit]'); await page.waitForSelector('.cand [data-act=preview]');
  await tap('.cand [data-act=preview]'); await page.waitForSelector('#sheet[open] [data-act=preview-add]'); await page.waitForTimeout(350);
  check('الأفلام: «التفاصيل» يفتح بطاقة كاملة من TMDB دون إضافة', await page.evaluate(() => { const b = document.querySelector('#sheet-body'), t = b.textContent;
    return t.includes('A test.') && t.includes('ليس في قائمتك') && b.querySelectorAll('.order li').length >= 2 && [...b.querySelectorAll('.order li.here')].filter(li => li.offsetParent).length === 1 && !b.querySelector('[data-act=set]') && !document.getElementById('f-m999001'); }) && previewCalls === 1);
  await page.waitForSelector('#sheet[open] #wslot .wk');
  check('الأفلام: بطاقة الاطلاع تجلب عالمه وتعرضه بدل مجموعة TMDB حين يضمها', await page.evaluate(() => { const rows = document.querySelectorAll('#wslot .order li');
    return rows.length === 3 && rows[0].classList.contains('here') && rows[2].textContent.includes('Test Film 4') && rows[2].querySelector('.rc.soon') && document.querySelector('#wslot .wk').textContent === 'سلسلة'; }) && worldsCalls === 1);
  await fits('الأفلام: بطاقة الاطلاع'); await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(300);
  check('الأفلام: إغلاق بطاقة الاطلاع يعيدك إلى نتائج البحث', await page.evaluate(() => document.querySelector('#add').open && document.querySelectorAll('.cand').length === 2));
  await tap('.cand [data-act=preview]'); await page.waitForSelector('#sheet[open] [data-act=preview-add]'); check('الأفلام: بطاقة الاطلاع تُحفظ ولا يتكرر طلبها ولا طلب عالمها', previewCalls === 1 && worldsCalls === 1);
  await tap('#sheet [data-act=preview-add]'); await page.waitForSelector('#f-m999001'); await page.waitForSelector('#sheet[open] .sh-acts [data-act=set]');
  check('الأفلام: «أضفه إلى قائمتي» يضيفه ويحوّل البطاقة إلى بطاقته في القائمة', !(await page.evaluate(() => document.querySelector('#add').open)) && (await page.textContent('#sheet-body')).includes('لم تُراجَع يدوياً'));
  await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(300);
  check('الأفلام: المضاف يظهر فوراً بعلامة «جديد»', (await page.textContent('#f-m999001 .tag')).includes('جديد') && await page.locator('.tk').count() === FL.length + 1);
  await page.reload(); await page.waitForSelector('.tk'); check('الأفلام: المضاف يبقى بعد التحديث وكلمة السر لا تُطلب ثانية', await page.locator('#f-m999001').count() === 1 && await page.evaluate(() => localStorage.getItem('filmsg.pass') === 'pw'));
  await tap('#f-m999001 .poster'); await page.waitForSelector('#sheet[open] .order'); check('الأفلام: نافذة المضاف تعرض عالمه المحفوظ معه وتنبيه عدم المراجعة دون طلب جديد', await page.locator('#sheet .order li').count() === 3 && (await page.textContent('#sheet-body')).includes('لم تُراجَع يدوياً') && worldsCalls === 1);
  await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' });
  // ---------- فلتر +18 في الأفلام (E65): ما وسمه TMDB للبالغين لا يظهر حتى تُفتح العين أعلى الصفحة، فيندمج في القائمة نفسها وبحثها وإضافتها في مكانه بلا تحميل، وبوستراته مغطاة
  { const sent = []; await page.route('**/api/add-film', async r => { const b = r.request().postDataJSON(); if (!b.adult) return r.fallback(); sent.push(b);
      const film = { id: 'm9900009', tmdb: 9900009, kind: 'movie', title: 'Sample Found Feature', year: 2021, date: '2021-01-01', genres: [18], rating: 6.1, votes: 9, poster: '/ad9.jpg', backdrop: '/ad9b.jpg', adult: 1, prov: null, src: 'added', overviewEn: null, cast: [], directors: [] };
      if (b.action === 'search' && /^nothing/i.test(b.q)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ parsed: { title: 'Nothing Here', year: null }, sure: false, candidates: [] }) });
      if (b.action === 'search') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ parsed: { title: 'Sample', year: null }, sure: false, candidates: [{ tmdb: 9900009, kind: 'movie', title: film.title, year: 2021, poster: '/ad9.jpg', adult: 1 },
        { tmdb: 9900001, kind: 'movie', title: AD[0].title, year: AD[0].year, poster: AD[0].poster, adult: 1 }, { tmdb: 9900077, kind: 'movie', title: 'Sample Clean Feature', year: 2015, poster: '/clean.jpg' }] }) });
      if (b.action === 'suggest') return r.fulfill({ contentType: 'application/json', body: '{"items":[]}' });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...(b.action === 'add' ? { state: 'added' } : {}), providers: {}, collection: null, film }) }); });
    // العين تبدّل في مكانها: علامة تُكتب في الصفحة قبل اللمس وتبقى بعده، فلا تحميل جديد
    const eye = async on => { await page.evaluate(() => { window.__same = 1; }); await tap('.top .r18'); await page.waitForFunction(on => document.querySelector('.top .r18').getAttribute('aria-pressed') === String(on), on); await page.waitForTimeout(200); };
    const same = () => page.evaluate(() => window.__same === 1), toastNow = () => page.evaluate(() => document.querySelector('#toast').textContent);
    const n0 = await page.locator('.tk').count(), tn0 = await page.evaluate(() => document.querySelector('#tonight').hidden);
    const anyN = () => page.evaluate(() => +(document.querySelector('#mood .chip[data-g=""] small')?.textContent || 0)), an0 = await anyN();
    check('الأفلام: الفلتر قائم: عين مغمضة في الرأس بلا نص ولا رقم، وأعمال +18 ليست في القائمة', await page.evaluate(() => { const b = document.querySelector('.top .r18'); return !!b && b.getAttribute('aria-pressed') === 'false' && b.textContent.trim() === '' && !!b.querySelector('svg.eye') && !/\d/.test(b.getAttribute('aria-label') + b.title)
      && document.querySelector('.top .r18-eye').hidden && !/\+\s*18/.test(document.querySelector('.top').textContent) && !document.getElementById('f-m9900001') && !document.querySelector('.r18-bar'); }) && n0 === FL.length + 1, String(n0));
    await eye(true);
    check('الأفلام: العين ترفع الفلتر في مكانها بلا تحميل: أعمال +18 تندمج في القائمة نفسها بعددها، والاقتراح والسلاسل كما هما، ورسالة تقول ما جرى', await same() && /رُفع الفلتر/.test(await toastNow()) && await page.evaluate(([n0, tn0]) => document.querySelectorAll('.tk').length === n0 + 2 && !!document.getElementById('f-m9900001')
      && !document.querySelector('.r18-bar') && document.querySelector('.top .r18').getAttribute('aria-pressed') === 'true' && !document.querySelector('.top .r18-eye').hidden && document.querySelector('#tonight').hidden === tn0 && !document.querySelector('.tabs').hidden, [n0, tn0]), [await page.locator('.tk').count(), await toastNow()]);
    check('الأفلام: بوسترات أعمال +18 مغطاة بمصغّرتها وعليها عين مغمضة بلا نص، ولا تُكبَّر بالقرص، وبوسترات غيرها كما هي', await page.evaluate(() => { const ad = [...document.querySelectorAll('.tk[data-ad] .poster')], rest = [...document.querySelectorAll('.tk:not([data-ad]) .poster')];
      return ad.length === 2 && ad.every(p => p.classList.contains('x18') && /\/w92\/ad\d\.jpg$/.test(p.querySelector('.x18-i img').getAttribute('src')) && p.querySelector('.x18-m').textContent === '' && !!p.querySelector('.x18-m svg') && !p.hasAttribute('data-zoom-pinch') && /blur/.test(getComputedStyle(p.querySelector('img')).filter))
        && rest.length > 0 && rest.every(p => !p.classList.contains('x18') && [...p.querySelectorAll('img')].every(i => !/blur/.test(getComputedStyle(i).filter))); }));
    await fits('الأفلام: الفلتر مرفوع');
    // والعين مفتوحة يدخل الاقتراح ما في القائمة من +18 وعدّه (E78)، وخلفيته لا تظهر فيه حتى تُكشف
    if (!tn0) { const an1 = await anyN(), bds = []; for (let i = 0; i < 12; i++) { const t = (await page.textContent('#tonight h2')).trim(); bds.push([AD.some(a => a.title === t), await page.evaluate(() => document.querySelector('#tonight .bd img')?.getAttribute('src') || '')]); await tap('#tonight [data-act=reroll]'); await page.waitForTimeout(80); }
      check('الأفلام: والعين مفتوحة يدخل الاقتراح ما في القائمة من +18 ويُعدّ، وخلفيته لا تظهر فيه قبل كشفها', an1 === an0 + 2 && bds.every(([ad, src]) => !/\/ad\db\.jpg/.test(src) && (!ad || !src)), [an0, an1, bds.filter(b => b[0])]); }
    await tap('#f-m9900001 .poster'); await page.waitForSelector('#sheet[open] .sh-head .poster.x18');
    check('الأفلام: بطاقة عمل +18 كغيره (E69، E75): نبذته، وموقعه من مجموعته وترتيبها وجزؤها الآخر مغطى الصورة، وأين تشاهده؛ وبوستره بزر يكشفه ولا خلفية قبل كشفه', await page.evaluate(() => { const b = document.querySelector('#sheet-body'), p = b.querySelector('.sh-head .poster'), rows = [...b.querySelectorAll('#wslot .order li')];
      return p.dataset.act === 'bare' && !p.hasAttribute('data-zoom') && !b.querySelector('.sh-hero img') && !!b.querySelector('#chslot .chain') && /Sample Night Collection/.test(b.querySelector('#wslot').textContent) && rows.length === 2 && !!rows[1].matches('[data-ad]') && !!rows[1].querySelector('.th.x18 .x18-m svg') && !rows[1].querySelector('.th[data-zoom-pinch]')
        && /أين تشاهده/.test(b.textContent) && /Netflix/.test(b.querySelector('.wlist')?.textContent || '') && b.querySelector('p[lang=en]')?.textContent === 'A night shift that never seems to end.' && !/لا تُعرض هنا/.test(b.textContent) && !/\+\s*18/.test(b.textContent) && !!b.querySelector('[data-act=set]'); }));
    await tap('#sheet .sh-head .poster'); await page.waitForSelector('#sheet[open] .sh-head .poster[data-zoom]');
    check('الأفلام: لمس البوستر يكشفه في بطاقته وتذكرته وحدهما', await page.evaluate(() => document.querySelector('#sheet-body').hasAttribute('data-r18-bare') && !!document.querySelector('#sheet-body .sh-hero img') && !document.querySelector('#f-m9900001 .x18') && document.getElementById('f-m9900001').hasAttribute('data-r18-bare')
      && !!document.querySelector('#f-m9900002 .poster.x18') && getComputedStyle(document.querySelector('#f-m9900001 .poster img')).filter === 'none' && !document.querySelector('.pz[open]')));
    await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(300);
    // والفلتر مرفوع: عمل +18 خارج القائمة بين أعمال فيلم عادي المرتبطة، مغطى الصورة (E75)
    await page.evaluate(id => { location.hash = '#' + id; }, solo.id); await page.waitForSelector('#sheet[open] #wslot .rels'); await page.waitForTimeout(200);
    check('الأفلام: والفلتر مرفوع يظهر عمل +18 بين الأعمال المرتبطة بفيلم عادي، مغطى الصورة', await page.evaluate(() => { const r = [...document.querySelectorAll('#wslot .rels .part')], a = r.find(x => /Night Derivative/.test(x.textContent));
      return r.length === 2 && !!a && a.hasAttribute('data-ad') && !!a.querySelector('.p.x18 .x18-m svg') && !a.querySelector('[data-zoom-pinch]'); }), await page.evaluate(() => [...document.querySelectorAll('#wslot .rels .part')].map(x => x.textContent.trim().slice(0, 40))));
    await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(300);
    await tap('.r18-eye'); await page.waitForFunction(() => document.documentElement.hasAttribute('data-r18-open')); check('الأفلام: زر الأغلفة بجانب العين يكشفها كلها', await page.evaluate(() => !document.querySelector('.tk .x18') && document.querySelectorAll('.tk[data-ad] .poster img[srcset]').length === 2));
    await tap('.r18-eye'); await page.waitForFunction(() => !document.documentElement.hasAttribute('data-r18-open')); check('الأفلام: ويغطيها كلها ثانية', await page.evaluate(() => document.querySelectorAll('.tk .poster.x18').length === 2));
    // E74: ما كُشف لا يبقى: إغلاق العين والصور مكشوفة ثم فتحها يبدأ والصور مغطاة
    await tap('.r18-eye'); await page.waitForFunction(() => document.documentElement.hasAttribute('data-r18-open')); await eye(false); await eye(true);
    check('الأفلام: أُغلقت العين والصور مكشوفة ثم فُتحت: الصور مغطاة من جديد (E74)', await page.evaluate(() => !document.documentElement.hasAttribute('data-r18-open') && document.querySelectorAll('.tk .poster.x18').length === 2
      && document.querySelector('.top .r18-eye').getAttribute('aria-pressed') === 'false' && localStorage.getItem('adult.show') === null));
    // العين في الشريط اللاصق (E73): تظهر حين يخرج الرأس من الشاشة، ومعها زر الأغلفة، وتعمل كعين الرأس
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForFunction(() => document.querySelector('.bar').classList.contains('docked')); await page.waitForTimeout(600);
    check('الأفلام: نزلت بالصفحة: العين وزر الأغلفة في الشريط أعلى الصفحة، ظاهران', await page.evaluate(() => { const w = document.querySelector('.bar .r18w.dock'), r = w.getBoundingClientRect();
      return w.getAttribute('aria-hidden') === 'false' && r.width > 80 && r.top >= 0 && r.left >= 0 && r.right <= innerWidth && getComputedStyle(w).opacity === '1' && !w.querySelector('.r18-eye').hidden; }));
    await fits('الأفلام: العين في الشريط');
    if (width <= 480) { const qs = () => page.evaluate(() => { const w = s => Math.round(document.querySelector(s).getBoundingClientRect().width); return { s: w('.bar .search'), t: w('.bar .tabs'), d: w('.bar .r18w.dock'), g: w('.bar .gate'), c: w('.bar #cp'), dot: getComputedStyle(document.querySelector('.bar .search'), '::after').content }; });
      const a = await qs(); await page.locator('.bar #q').tap(); await page.waitForTimeout(150); const b = await qs(); await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(150);
      await page.evaluate(() => { document.querySelector('#q').value = 'saw'; }); const d = await qs(); await page.evaluate(() => { document.querySelector('#q').value = ''; });
      check('الأفلام: الشاشة الضيقة: البحث في الشريط زرّ بعدسته، يتسع حين يُلمس وتغيب الأزرار حتى ينتهي، وعليه نقطة ما دام فيه بحث، وفي أضيقها (أو تحت 420 ومعه البوصلة) يُخلي زر البوابات مكانه', a.s <= 46 && a.t > 100 && a.d > 80 && a.dot === 'none' && b.s > 200 && !b.t && !b.d && d.dot !== 'none' && d.s <= 46 && (width < 360 || (width < 420 && a.c) ? !a.g : a.g >= 40) && !b.c, [a, b, d]); }   // ومعه البوصلة (E115) تحت 420 والفلتر مرفوع
    await tap('.bar .r18w.dock .r18-eye'); await page.waitForFunction(() => document.documentElement.hasAttribute('data-r18-open'));
    check('الأفلام: زر الأغلفة في الشريط يكشفها، وزر الرأس معه', await page.evaluate(() => document.querySelector('.top .r18-eye').getAttribute('aria-pressed') === 'true' && !document.querySelector('.tk .x18')));
    await tap('.bar .r18w.dock .r18-eye'); await page.waitForFunction(() => !document.documentElement.hasAttribute('data-r18-open'));
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForFunction(() => !document.querySelector('.bar').classList.contains('docked'));
    check('الأفلام: وعاد الرأس: نسخة الشريط مخفية لا تُضغط', await page.evaluate(() => document.querySelector('.bar .r18w.dock').getAttribute('aria-hidden') === 'true' && document.querySelector('.bar .r18w.dock .r18').tabIndex === -1));
    await tap('.top [data-act=add]'); await page.waitForSelector('#add[open]'); check('الأفلام: نافذة الإضافة هي نفسها والفلتر مرفوع', (await page.textContent('#add-h')).trim() === 'أضف فيلماً' && !/\+\s*18/.test(await page.textContent('#add')));
    await page.fill('#add-q', 'Nothing Here'); await page.press('#add-q', 'Enter'); await page.waitForFunction(() => /لم أجد/.test(document.querySelector('#add-msg')?.textContent || ''));
    check('الأفلام: بحث بلا نتيجة يقول رسالته المعتادة', await page.evaluate(() => { const t = document.querySelector('#add-msg').textContent; return /لم أجد عملاً باسم «Nothing Here»/.test(t) && !/للبالغين/.test(t) && !document.querySelector('.cand'); }), await page.textContent('#add-msg'));
    await page.fill('#add-q', 'Sample'); await page.press('#add-q', 'Enter'); await page.waitForSelector('.cand');
    check('الأفلام: البحث والفلتر مرفوع يُرسل موسوماً adult، ونتائجه المعتادة ومعها أعمال +18 مغطاة المصغّرة، وما في القائمة منها يقال إنه فيها', sent.some(b => b.action === 'search' && b.adult === true) && await page.evaluate(() => { const c = [...document.querySelectorAll('.cand')], blur = x => /blur/.test(getComputedStyle(x.querySelector('img')).filter);
      return c.length === 3 && !!c[0].querySelector('[data-act=add-pick]') && c[0].hasAttribute('data-ad') && blur(c[0]) && /في قائمتك/.test(c[1].textContent) && c[1].hasAttribute('data-ad') && !c[2].hasAttribute('data-ad') && !blur(c[2]) && !!c[2].querySelector('[data-act=add-pick]'); }), JSON.stringify(sent.map(b => [b.action, b.adult])));
    await tap('.cand [data-act=add-pick]'); await page.waitForSelector('#f-m9900009'); await page.waitForSelector('#sheet[open]');
    check('الأفلام: إضافة عمل +18 موسومة adult، والمضاف يظهر في القائمة فوراً مغطى', sent.some(b => b.action === 'add' && b.adult === true && b.tmdb === 9900009) && await page.evaluate(n0 => document.querySelectorAll('.tk').length === n0 + 3 && !!document.querySelector('#f-m9900009 .poster.x18'), n0));
    await tap('#sheet .close'); await page.waitForSelector('#sheet', { state: 'hidden' }); await page.waitForTimeout(300);
    await page.reload(); await page.waitForSelector('.tk'); check('الأفلام: تحديث الصفحة يبقي الفلتر مرفوعاً وما أُضيف باقٍ', await page.evaluate(() => document.querySelector('.top .r18').getAttribute('aria-pressed') === 'true' && !!document.getElementById('f-m9900009') && !!document.getElementById('f-m9900001')));
    await eye(false);
    if (!tn0) check('الأفلام: وإغلاق العين يخرجه من الاقتراح وعدّه', await anyN() === an0 && !AD.map(a => a.title).includes((await page.textContent('#tonight h2')).trim()), [await anyN(), an0]);
    check('الأفلام: العين نفسها تعيد الفلتر في مكانها، والقائمة كما كانت بلا أعمال +18 وما أُضيف منها', await same() && /عاد الفلتر/.test(await toastNow()) && await page.evaluate(tn0 => document.querySelector('.top .r18').getAttribute('aria-pressed') === 'false' && document.querySelector('.top .r18-eye').hidden
      && !document.getElementById('f-m9900009') && !document.getElementById('f-m9900001') && !document.querySelector('.tk[data-ad]') && document.querySelector('#tonight').hidden === tn0, tn0) && await page.locator('.tk').count() === n0, String(await page.locator('.tk').count()));
    await page.evaluate(() => sessionStorage.setItem('adult.films', '1')); await page.goto('about:blank'); await page.goto(base + '/films/'); await page.waitForSelector('.tk');
    check('الأفلام: الدخول من جديد يبدأ والفلتر قائم دائماً', await page.evaluate(() => document.querySelector('.top .r18').getAttribute('aria-pressed') === 'false' && sessionStorage.getItem('adult.films') === null && !document.querySelector('.tk[data-ad]'))); }
  check('بلا أخطاء برمجية', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close(); server.close();
console.log(fails.length ? `\n❌ فشل ${fails.length}: ${[...new Set(fails)].join(' ؛ ')}` : '\n✅ كل الفحوص نجحت');
process.exit(fails.length ? 1 : 0);
