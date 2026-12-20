// يفحص «التالي لك» (E115): البوصلة في أعلى كل بوابة (site/compass.js) وما تشير إليه بالترتيب الصارم (أول ما لم تشاهده ولم تتجاوزه، ولو
// شاهدت ما بعده: «فاتك»)، والوصول إليه، وعلامته، و«تجاوز» الذي ينقلها إلى ما بعده ويعود.
// دليل DC (البطاقات والخط الزمني وترتيب آروفيرس، والنسخة البديلة والاختياري، و«فاتك» و«أشاهده»، ورحلتك الحالية أعلى الصفحة)،
// ومسارات مارفل وFate، و«أنمياتي» (الشريط وبوابة العالم)، وسلاسل الأفلام (المراجَعة بتوصياتها) والألعاب (ما في قائمتك وحده).
// بيانات البناء الحقيقية، والسجل محقون. node tests/compass.test.mjs
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { nextOf, model } from '../site/anime-pos.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const siteDir = path.resolve(new URL('../site', import.meta.url).pathname);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(siteDir, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } let b = fs.readFileSync(f); if (/\.(html|js)$/.test(f)) b = Buffer.from(b.toString('utf8').replaceAll('__BUILD__', 'v1'));
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const fails = [], check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + JSON.stringify(d).slice(0, 600)}`); if (!ok) fails.push(n); };
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="100%" height="100%" fill="#345"/></svg>';

// ---------- المنطق المشترك في أنمياتي (anime-pos.js) بلا متصفح
{ console.log('\n== أنمياتي: ما يليك في عالم');
  const by = new Map([[1, { id: 1, t: 'Saga' }], [2, { id: 2, t: 'Saga 2' }], [3, { id: 3, t: 'Saga 3' }], [4, { id: 4, t: 'Saga 4', st: 'soon' }]]), w = { id: 1, ids: [1, 2, 3, 4], story: [1, 2, 3, 4] }, log = {}, me = id => log[id];
  const nx = () => nextOf(w, by, me), is = (r, id, how) => r?.id === id && r.how === how;
  check('لم تبدأ: ابدأ من أوله', is(nx(), 1, 'start'), nx());
  log[1] = { s: 'completed' }; check('بعد الأول: التالي', is(nx(), 2, 'next'), nx());
  log[3] = { s: 'completed' }; check('أكملت ما بعده: يرجعك إليه «فاتك»', is(nx(), 2, 'gap'), nx());
  log[2] = { s: 'dropped' }; check('نقلته إلى «تركته»: تنتقل إلى ما بعده، والقادم لا يكون التالي', nx()?.how === 'done', nx());
  log[2] = {}; log[3] = { s: 'watching' }; check('ما تشاهده يسبق', is(nx(), 3, 'watching'), nx());
  log[2] = log[3] = { s: 'completed' }; check('أكملت ما عُرض', nx()?.how === 'done', nx());
  check('model من الوحدة نفسها', model(w, by).lines[0].ids.length === 4); }

const browser = await chromium.launch();
async function open(url, { seed = {}, w = 1366, h = 860, touch = false, calm = false, clock = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, locale: 'ar-SA', reducedMotion: calm ? 'reduce' : 'no-preference' });
  await ctx.route(/image\.tmdb\.org|images\.igdb\.com|cdn\.myanimelist\.net/, r => r.fulfill({ contentType: 'image/svg+xml', body: svg }));
  await ctx.route(u => !u.href.startsWith(base) && !/image\.tmdb\.org|images\.igdb\.com|cdn\.myanimelist\.net/.test(u.href), r => r.abort());
  await ctx.addInitScript(s => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v)); }, seed);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errs.push(m.text()); });
  if (clock) await page.clock.install();
  await page.goto(base + url);
  return { ctx, page, errs };
}
const cp = (page, sel = '#cp') => page.evaluate(s => { const b = document.querySelector(s); return b && { hidden: b.hidden, how: b.dataset.how, dir: b.dataset.dir || '', label: b.getAttribute('aria-label') || '', w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height }; }, sel);
// العنصر على الشاشة تحت الشريط اللاصق
const onScreen = (page, sel, top = '#stick') => page.evaluate(([s, t]) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), b = document.querySelector(t)?.getBoundingClientRect().bottom || 0;
  return r.bottom > b && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }, [sel, top]);
const marks = page => page.evaluate(() => [...document.querySelectorAll('#main [data-nx], #series [data-nx]')].filter(e => e.id || e.classList.contains('part') || e.classList.contains('row')).map(e => (e.id || e.closest('[data-k]')?.dataset.k || 'row') + ':' + e.dataset.nx));

// ---------- دليل DC
{ console.log('\n== دليل DC: عالم دي سي الممتد');
  // كما في سجل صاحب الموقع: شاهد ما قبل Justice League، والنسخة البديلة («6-بديل») وما بعدها (من Letterboxd)، ونسخة زاك سنايدر لا
  const W = ['wonder-woman-2017', 'wonder-woman-1984-2020', 'man-of-steel-2013', 'batman-v-superman-dawn-of-justice-2016', 'suicide-squad-2016', 'justice-league-2017', 'aquaman-2018', 'shazam-2019'];
  const dc = JSON.parse(fs.readFileSync(path.join(siteDir, 'dc/data/base.json'))), has = id => dc.placements.some(p => p.universe === 'dceu' && p.work === id);
  check('الأعمال المفحوصة في بيانات الدليل', [...W, 'zack-snyder-s-justice-league-2021', 'birds-of-prey-2020', 'the-flash-2023'].every(has));
  const { ctx, page, errs } = await open('/dc/', { seed: { 'dcg.progress': { v: 1, works: Object.fromEntries(W.map(k => [k, 'watched'])), eps: {}, shield: true }, 'dcg.progress.here': { u: 'dceu', t: Date.now() } } });
  await page.waitForSelector('.card'); await page.waitForTimeout(700);
  const ZS = 'zack-snyder-s-justice-league-2021', dceu = async () => (await marks(page)).filter(x => /^[ct]-dceu-/.test(x)).join();
  let s = await cp(page);
  check('أعلى الصفحة: رحلتك الحالية، وما فاتك أولاً ولو شاهدت ما بعده: النسخة المعتمدة «فاتك»', !s.hidden && s.how === 'gap' && s.label === "فاتك في عالم دي سي الممتد: Zack Snyder's Justice League" && s.dir === 'down', s);
  check('البوصلة بحجم لمسة (44 فأكثر)', s.w >= 44 && s.h >= 44, s);
  check('العلامة على بطاقتها وحدها في هذا العالم', await dceu() === `c-dceu-${ZS}:gap`, await dceu());
  await page.click('#cp'); await page.waitForTimeout(1500);
  check('الضغط يوصل إليها في البطاقات', await onScreen(page, `#c-dceu-${ZS}`));
  s = await cp(page); check('وصلت: والبوصلة على المحطة الثانية (E125)', s.label === 'بعده، المحطة 2 في عالم دي سي الممتد: Birds of Prey' && await dceu() === `c-dceu-${ZS}:gap`, [s, await dceu()]);
  await page.click('.views button[data-view=timeline]'); await page.waitForTimeout(500); await page.click('#cp'); await page.waitForTimeout(1500);
  check('وفي الخط الزمني', await onScreen(page, `#t-dceu-${ZS}`) && await dceu() === `t-dceu-${ZS}:gap`, await dceu());
  check('معيّنها في الخط الزمني ينبض', await page.evaluate(id => getComputedStyle(document.getElementById(id), '::before').animationName === 'nx-beat', `t-dceu-${ZS}`));
  // «تجاوز» على ما تشير إليه في الخط الزمني: يظهر عليه وحده، وينقل البوصلة إلى ما بعده، ويبقى على ما تجاوزته ليعود
  const skipShown = id => page.evaluate(id => { const b = document.querySelector(`#${id} .skipb`); return !!b && getComputedStyle(b).display !== 'none' ? b.getAttribute('aria-pressed') + ':' + b.textContent.trim() : ''; }, id);
  check('زر «تجاوز» على ما تشير إليه وحده في الخط الزمني', await skipShown(`t-dceu-${ZS}`) === 'false:تجاوز' && await skipShown('t-dceu-suicide-squad-2016') === '' && await skipShown('t-dceu-birds-of-prey-2020') === '');
  await page.click(`#t-dceu-${ZS} .skipb`); await page.waitForTimeout(400);
  s = await cp(page); check('تجاوزتها: البوصلة تنتقل إلى ما بعدها بالترتيب، متخطية النسخة البديلة', s.how === 'next' && s.label === 'التالي لك في عالم دي سي الممتد: Birds of Prey' && await dceu() === 't-dceu-birds-of-prey-2020:next', [s, await dceu()]);
  check('وما تجاوزته خافت وزره «تجاوزته» باقٍ، والسجل «تجاوز»', await skipShown(`t-dceu-${ZS}`) === 'true:تجاوزته' && await page.evaluate(id => document.getElementById(id).classList.contains('skip'), `t-dceu-${ZS}`)
    && await page.evaluate(k => JSON.parse(localStorage.getItem('dcg.progress')).works[k], ZS) === 'skip');
  await page.click(`#t-dceu-${ZS} .skipb`); await page.waitForTimeout(400);
  s = await cp(page); check('أرجعتها: تعود البوصلة إليها', s.how === 'gap' && /Zack Snyder/.test(s.label) && await skipShown(`t-dceu-${ZS}`) === 'false:تجاوز', s);
  await page.click(`#t-dceu-${ZS} .tick`); await page.waitForTimeout(400);
  s = await cp(page); check('شاهدتها: إلى ما بعدها', s.how === 'next' && /: Birds of Prey$/.test(s.label), s);
  // النسخة البديلة غير المشاهدة لا تُقترح، وما تشاهده بعد ما فاتك لا يسبقه
  await page.evaluate(() => { const k = 'dcg.progress', p = JSON.parse(localStorage.getItem(k)); delete p.works['justice-league-2017']; p.works['the-flash-2023'] = 'watching'; localStorage.setItem(k, JSON.stringify(p)); }); await page.reload(); await page.waitForSelector('.card'); await page.waitForTimeout(600);
  s = await cp(page); check('البديلة غير المشاهدة لا تُقترح، وما تشاهده بعد ما فاتك لا يسبقه', s.how === 'gap' && /: Birds of Prey$/.test(s.label), s);
  await page.evaluate(() => { const k = 'dcg.progress', p = JSON.parse(localStorage.getItem(k)); p.works['birds-of-prey-2020'] = 'watching'; localStorage.setItem(k, JSON.stringify(p)); }); await page.reload(); await page.waitForSelector('.card'); await page.waitForTimeout(600);
  s = await cp(page); check('وما تشاهده وهو أول ما لم تكمله: «تشاهده الآن»', s.how === 'watching' && /: Birds of Prey$/.test(s.label), s);
  // عالم آخر تنزل إليه: البوصلة تتبعه، و«ابدأ هنا» على أوله
  await page.evaluate(() => document.getElementById('u-nolan').scrollIntoView()); await page.waitForTimeout(700);
  s = await cp(page); check('العالم الذي أمامك: ثلاثية فارس الظلام، ابدأ هنا', s.how === 'start' && /ثلاثية فارس الظلام: Batman Begins/.test(s.label), s);
  // التصفية تخفي الهدف: الضغط يزيلها
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400); await page.selectOption('#fStatus', 'watched'); await page.waitForTimeout(500);
  await page.click('#cp'); await page.waitForTimeout(1500);
  check('ما أخفته التصفية يعود ويُوصل إليه', await page.$eval('#fStatus', e => e.value) === '' && await onScreen(page, '#c-dceu-birds-of-prey-2020'));
  // ترتيب آروفيرس: الخطوة الأولى، ثم ما بعد ما علّمته، ومسلسل «تجاوز» في بطاقته تُتخطى أسطره
  await page.click('.views button[data-view=arrow]'); await page.waitForTimeout(600);
  s = await cp(page); check('ترتيب آروفيرس: ابدأ من الخطوة 1', s.how === 'start' && /الخطوة 1: Arrow/.test(s.label), s);
  await page.click('#main .step .row [data-act=avblock]'); await page.waitForTimeout(400);
  s = await cp(page); check('بعد تعليم الكتلة الأولى: الخطوة 2', s.how === 'next' && /الخطوة 2:/.test(s.label), s);
  await page.click('#cp'); await page.waitForTimeout(1500);
  check('ويوصل إلى سطرها', await page.evaluate(() => { const e = document.querySelector('#main .row[data-nx]'), r = e?.getBoundingClientRect(); return !!e && r.top < innerHeight && r.bottom > 0; }));
  { const av = JSON.parse(fs.readFileSync(path.join(siteDir, 'dc/data/arrowverse.json'))), rows = av.steps.flatMap(st => (st.blocks || st.parts).map(b => ({ n: st.n, work: b.work, show: b.show }))), first = rows[0].work, want = rows.find(r => r.work !== first);
    await page.evaluate(k => { const key = 'dcg.progress', p = JSON.parse(localStorage.getItem(key)); p.works[k] = 'skip'; localStorage.setItem(key, JSON.stringify(p)); }, first); await page.reload(); await page.waitForSelector('.card'); await page.click('.views button[data-view=arrow]'); await page.waitForTimeout(600);
    s = await cp(page); check(`مسلسل «تجاوز» في بطاقته: أسطره تُتخطى إلى الخطوة ${want.n} (${want.show})`, s.label.endsWith(`الخطوة ${want.n}: ${want.show}`), s); }
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close();
  // الجوال: البوصلة دائرة بجانب «الفهرس» لا تمدد الشريط
  for (const [w, h] of [[390, 844], [320, 700]]) { const { ctx, page } = await open('/dc/', { w, h, touch: true }); await page.waitForSelector('.card'); await page.waitForTimeout(500);
    const r = await page.evaluate(() => { const b = document.querySelector('#cp').getBoundingClientRect(), d = document.querySelector('.dock').getBoundingClientRect(); return { b: [b.left, b.right, b.width, b.height], d: [d.left, d.right], sw: document.documentElement.scrollWidth, iw: innerWidth, t: getComputedStyle(document.querySelector('#cp .cp-t')).display }; });
    check(`${w}px: دائرة بلا نص، داخل الشريط، بلا تمدد أفقي`, r.t === 'none' && r.b[2] >= 44 && r.b[3] >= 44 && r.b[0] >= r.d[0] && r.b[1] <= r.d[1] && r.sw <= r.iw, r);
    await ctx.close(); } }

// ---------- مسارات مارفل وFate
for (const [g, key] of [['marvel', 'marvelg.progress'], ['fate', 'fateg.progress']]) {
  console.log(`\n== ${g}: ترتيب المشاهدة`);
  const B = JSON.parse(fs.readFileSync(path.join(siteDir, `${g}/data/base.json`))), P0 = B.order.paths[0], k = st => st.season ? `${st.work}#${st.season}` : st.work;
  const done = P0.steps.slice(0, 3), want = P0.steps.slice(3).find(st => !st.optional), place = B.placements.find(p => p.work === want.work && (p.season ?? null) === (want.season ?? null));
  const { ctx, page, errs } = await open(`/${g}/`, { seed: { [key]: { v: 1, works: Object.fromEntries(done.map(st => [k(st), 'watched'])), eps: {}, shield: true } } });
  await page.waitForSelector('.card'); await page.waitForTimeout(500);
  await page.click('.views button[data-view=arrow]'); await page.waitForTimeout(600);
  const s = await cp(page), id = `t-${place.universe}-${place.work}${place.season ? '-s' + place.season : ''}`;
  check(`المسار «${P0.name}»: الخطوة ${P0.steps.indexOf(want) + 1}`, s.how === 'next' && s.label.includes(`الخطوة ${P0.steps.indexOf(want) + 1}:`), s);
  await page.click('#cp'); await page.waitForTimeout(1500);
  check('يوصل إليها وعليها العلامة', await onScreen(page, '#' + id) && (await marks(page)).includes(id + ':next'), await marks(page));
  check('بلا أخطاء', !errs.length, errs); await ctx.close(); }

// ---------- أنمياتي
{ console.log('\n== أنمياتي: الشريط وبوابة العالم');
  const cat = JSON.parse(fs.readFileSync(path.join(siteDir, 'anime/data/catalog.json'))), by = new Map(cat.anime.map(x => [x.id, x]));
  const w = cat.worlds.find(x => model(x, by).lines[0].ids.length >= 4 && x.id === 5081) || cat.worlds.find(x => model(x, by).lines[0].ids.length >= 4);
  // من القصة الرئيسية: أكملت الأول والثالث وتخطيت الثاني، فالبوصلة ترجعك إلى الثاني «فاتك»
  const M0 = model(w, by).lines[0].ids, a = { [M0[0]]: { s: 'completed', p: 1 }, [M0[2]]: { s: 'completed', p: 1 } };
  const { ctx, page, errs } = await open('/anime/', { seed: { 'animeg.progress': { v: 1, a }, 'anime.here': { w: w.id, t: Date.now() } } });
  await page.waitForSelector('.cel', { timeout: 20000 }); await page.waitForTimeout(600);
  let s = await cp(page); check('الشريط: العالم الذي تشاهده الآن، والإبرة إلى الأمام، وما فاتك أولاً', !s.hidden && s.how === 'gap' && s.dir === 'fwd' && s.label.startsWith('فاتك في '), s);
  await page.click('#cp'); await page.waitForFunction(() => document.querySelector('#wsheet')?.open && document.querySelector('#gcp')?.dataset.dir === 'here', null, { timeout: 9000 }).catch(() => {});
  check('الضغط يفتح بوابته وينزل إلى ما فاتك في خطها', await page.evaluate(m => { const e = document.querySelector('#wsheet-body .gn.here'), r = e?.getBoundingClientRect(); return !!e && r.top >= 0 && r.bottom <= innerHeight && e.querySelector('.gn-b').dataset.id === String(m) && e.querySelector('.gn-here').textContent === 'فاتك'; }, M0[1]));
  await page.evaluate(() => document.querySelector('#wsheet-body').scrollTo(0, 0)); await page.waitForTimeout(400);
  s = await cp(page, '#gcp'); check('بوصلة البوابة: أعلاها تشير إلى الأسفل', s.dir === 'down' && !s.hidden, s);
  await page.click('[data-act=gw-line][data-l="0"]').catch(() => {}); await page.waitForTimeout(300);
  await page.click('#gcp'); await page.waitForTimeout(1500);
  s = await cp(page, '#gcp'); check('والضغط يوصل إليه', s.dir === 'here', s);
  check('بلا أخطاء', !errs.length, errs); await ctx.close(); }

// ---------- قائمة أفلامي: سلسلة مراجَعة بتوصياتها
{ console.log('\n== قائمة أفلامي: السلاسل');
  const fr = JSON.parse(fs.readFileSync(path.join(siteDir, 'films/data/franchises.json'))).items, g = fr['28'];
  check('السلسلة المفحوصة: أولها «شاهده» وثانيها «اختياري»', g?.order?.[0]?.rec === 'watch' && g.order[1]?.rec === 'optional', g?.order);
  const { ctx, page, errs } = await open('/films/', { seed: { 'filmsg.progress': { films: { ['m' + g.order[0].m]: 'watched' } }, 'films.here': { k: '28', t: Date.now() }, 'films.hall': 'grid' } });
  await page.waitForSelector('.tk', { timeout: 20000 }); await page.waitForTimeout(800);
  const K = i => 'm' + g.order[i].m, soon = x => x.rec === 'soon', main = g.order.map((x, i) => i).filter(i => g.order[i].rec === 'watch'), [i1, i2, i3] = main;
  const hit = () => page.evaluate(() => { const e = document.querySelector('#series section.fr[data-k="28"] .part[data-nx]'), r = e?.getBoundingClientRect(); return e ? { i: [...e.parentElement.querySelectorAll(':scope > .part')].indexOf(e), how: e.dataset.nx, on: r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0 } : null; });
  let s = await cp(page); check('من قاعة الأفلام: إلى «السلاسل» متخطية الاختياري', !s.hidden && s.how === 'next' && s.dir === 'fwd' && /28 Days Later: 28 Years Later/.test(s.label), s);
  await page.click('#cp'); await page.waitForTimeout(1800);
  check('ينقلك إلى «السلاسل» ويوصل إلى ملصقه', await page.evaluate(() => !document.querySelector('#series').hidden) && (h => h?.i === i2 && h.on)(await hit()), await hit());
  s = await cp(page); check('الإبرة تستقر', s.dir === 'here', s);
  // «تجاوزه» في إشعار الوصول: يُحفظ، وتنتقل البوصلة إلى ما بعده، وعلى ملصقه «تجاوزته»، وزر رأس السلسلة يعيده
  check('إشعار الوصول يعرض «تجاوزه»', await page.evaluate(() => document.querySelector('#toast.act button')?.textContent) === 'تجاوزه');
  await page.click('#toast button'); await page.waitForTimeout(500);
  s = await cp(page); check('تجاوزته: البوصلة إلى ما بعده، والسجل يحفظه بمفتاح خطوته', (h => h?.i === i3)(await hit()) && await page.evaluate(k => JSON.parse(localStorage.getItem('filmsg.progress')).skip?.[k] === 1, K(i2)), [s, await hit()]);
  check('على ملصقه «تجاوزته»، وزر الإعادة في رأس سلسلته', await page.evaluate(i => { const sec = document.querySelector('#series section.fr[data-k="28"]'), p = sec.querySelectorAll('.reel > .part')[i], b = sec.querySelector('.fr-back');
    return p.dataset.ps === '1' && getComputedStyle(p.querySelector('.p'), '::after').content.includes('تجاوزته') && !b.hidden && /أرجِعه/.test(b.textContent) && b.getBoundingClientRect().height >= 40; }, i2));
  await page.click('#series section.fr[data-k="28"] .fr-back'); await page.waitForTimeout(500);
  check('أرجعته: تعود البوصلة إليه ويُمحى من السجل', (h => h?.i === i2)(await hit()) && await page.evaluate(() => !JSON.parse(localStorage.getItem('filmsg.progress')).skip) && await page.evaluate(() => document.querySelector('#series section.fr[data-k="28"] .fr-back').hidden));
  // شاهدت ما بعده: «فاتك» لا «التالي»
  if (i3 != null && !soon(g.order[i3])) { await page.evaluate(k => { const p = JSON.parse(localStorage.getItem('filmsg.progress')); p.films[k] = 'watched'; localStorage.setItem('filmsg.progress', JSON.stringify(p)); }, K(i3)); await page.reload(); await page.waitForSelector('#cp:not([hidden])', { timeout: 20000 }); await page.waitForTimeout(600);
    s = await cp(page); check('شاهدت ما بعده: يرجعك إليه «فاتك»', s.how === 'gap' && /^فاتك في 28 Days Later: 28 Years Later$/.test(s.label), s); }
  check('بلا أخطاء', !errs.length, errs); await ctx.close(); }

// ---------- ألعابي: ما في قائمتك من السلسلة وحده
{ console.log('\n== ألعابي: السلاسل');
  const j = JSON.parse(fs.readFileSync(path.join(siteDir, 'games/data/games.json'))), mine = new Set(j.games.map(x => x.id));
  const [sid, S] = Object.entries(j.series).map(([id, s]) => [id, s]).find(([, s]) => { const m = s.members.filter(x => mine.has(x.id) && (!x.status || x.status === 'released')); return m.length >= 3 && s.members.some(x => !mine.has(x.id)); }) || [];
  if (!S) check('سلسلة فيها ثلاث من قائمتك وما ليس فيها', false);
  else { const inl = S.members.filter(x => mine.has(x.id)), out = S.members.find(x => !mine.has(x.id) && S.members.indexOf(x) > S.members.indexOf(inl[0]) && S.members.indexOf(x) < S.members.indexOf(inl[2]));
    const { ctx, page, errs } = await open('/games/', { seed: { 'gamesg.progress': { games: { [inl[0].id]: { s: 'done' } } }, 'games.here': { k: sid, t: Date.now() } } });
    await page.waitForSelector('#grid > *:not(.load)', { timeout: 20000 }); await page.waitForTimeout(800);
    let s = await cp(page); check(`${S.name}: التالية من قائمتك${out ? ' متخطية ما ليس فيها' : ''}`, !s.hidden && s.how === 'next' && s.label.endsWith(': ' + inl[1].title), s);
    const hit = () => page.evaluate(id => { const e = document.querySelector(`#series section.fr[data-k="${id}"] .part[data-nx]`), r = e?.getBoundingClientRect(); return e ? { id: +e.dataset.id, on: r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0 } : null; }, sid);
    await page.click('#cp'); await page.waitForTimeout(1800);
    check('ينقلك إلى «السلاسل» ويوصل إلى غلافها', (h => h?.id === inl[1].id && h.on)(await hit()), await hit());
    check('إشعار الوصول يعرض «تجاوزها»', await page.evaluate(() => document.querySelector('#toast.act button')?.textContent) === 'تجاوزها');
    await page.click('#toast button'); await page.waitForTimeout(500);
    s = await cp(page); check('تجاوزتها: البوصلة إلى ما بعدها، والسجل يحفظها برقمها', (h => h?.id === inl[2].id)(await hit()) && s.label.endsWith(': ' + inl[2].title) && await page.evaluate(id => JSON.parse(localStorage.getItem('gamesg.progress')).skip?.[id] === 1, inl[1].id), [s, await hit()]);
    await page.click(`#series section.fr[data-k="${sid}"] .fr-back`); await page.waitForTimeout(500);
    check('أرجعتها من رأس السلسلة: تعود البوصلة إليها', (h => h?.id === inl[1].id)(await hit()) && await page.evaluate(() => !JSON.parse(localStorage.getItem('gamesg.progress')).skip));
    check('بلا أخطاء', !errs.length, errs); await ctx.close(); } }

// ---------- المحطات (E125): الضغط مرة أخرى إلى ما بعده كأنك تجاوزت ما قبله (ولا يتغير السجل)، و«السابق»، والعدّاد، و«من الأول»
// حال البوصلة وزر «السابق» بجانبها (بعدها في الدليلين، وقبلها في الأشرطة والبوابة)
const tourOf = (page, sel = '#cp') => page.evaluate(s => { const b = document.querySelector(s), k = [b.previousElementSibling, b.nextElementSibling].find(e => e?.classList.contains('cp-bk')), r = b.querySelector('.cp-d').getBoundingClientRect();
  return { label: b.getAttribute('aria-label') || '', on: b.classList.contains('tour'), wrap: b.classList.contains('wrap'), odo: b.querySelector('.cp-o').textContent.trim(), loop: !!b.querySelector('.cp-o svg'), x: Math.round(r.left), cap: b.querySelector('small').textContent,
    back: k && !k.hidden && getComputedStyle(k).display !== 'none' ? { n: k.querySelector('b').textContent, label: k.getAttribute('aria-label'), w: k.getBoundingClientRect().width, h: k.getBoundingClientRect().height } : null }; }, sel);
// بطاقة العمل باسمه على الشاشة
const titleOn = (page, t, scope = '#main') => page.evaluate(([t, scope]) => { const e = [...document.querySelectorAll(scope + ' .card')].find(c => c.querySelector('h3')?.textContent.replace(/[\u2066-\u2069\u200e\u200f]/g, '').trim() === t), r = e?.getBoundingClientRect(); return !!e && r.bottom > 60 && r.top < innerHeight; }, [t, scope]);
{ console.log('\n== المحطات (E125): دليل DC');
  const W = ['wonder-woman-2017', 'wonder-woman-1984-2020', 'man-of-steel-2013', 'batman-v-superman-dawn-of-justice-2016', 'suicide-squad-2016', 'justice-league-2017', 'aquaman-2018', 'shazam-2019'];
  const seed = { 'dcg.progress': { v: 1, works: Object.fromEntries(W.map(k => [k, 'watched'])), eps: {}, shield: true }, 'dcg.progress.here': { u: 'dceu', t: Date.now() }, 'rate.ask': 0 };
  const { ctx, page, errs } = await open('/dc/', { seed, calm: true, clock: true });
  await page.waitForSelector('.card'); await page.waitForTimeout(700);
  const ZS = 'zack-snyder-s-justice-league-2021', BOP = 'birds-of-prey-2020', press = async (n = 1) => { for (let i = 0; i < n; i++) await page.click('#cp'); await page.waitForTimeout(500); };
  const mark = () => page.evaluate(() => [...document.querySelectorAll('#main [data-nx]')].filter(e => /^c-dceu-/.test(e.id)).map(e => e.id + ':' + e.dataset.nx).join());
  const works = () => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('dcg.progress')).works));
  const before = await works();
  let t = await tourOf(page); check('قبل الضغط: الأول بكلمته، بلا عدّاد ولا «السابق»', !t.on && !t.back && t.label.startsWith('فاتك في عالم دي سي الممتد'), t);
  await press(); t = await tourOf(page); const x1 = t.x;
  check('الأولى: إليه، والبوصلة «بعده» على المحطة 2 بعدّادها، ولا «السابق» بعد', await onScreen(page, `#c-dceu-${ZS}`) && t.on && t.odo === '2' && t.cap === 'بعده' && !t.back && t.label === 'بعده، المحطة 2 في عالم دي سي الممتد: Birds of Prey', t);
  await press(); t = await tourOf(page); const third = t.label.split(': ').slice(1).join(': ');
  check('الثانية: إلى ما بعده، والعدّاد 3', await onScreen(page, `#c-dceu-${BOP}`) && t.odo === '3' && t.label.startsWith('بعده، المحطة 3 في عالم دي سي الممتد: ') && !!third, t);
  check('و«السابق» يظهر برقم المحطة 1 واسمها، بحجم لمسة، ولا يزيح القرص', t.back?.n === '1' && t.back.label === "السابق، المحطة 1: Zack Snyder's Justice League" && t.back.w >= 40 && t.back.h >= 40 && t.x === x1, t);
  check('ولا يتغير السجل، وعلامة «التالي لك» باقية على الأول', await works() === before && await mark() === `c-dceu-${ZS}:gap`, [await mark()]);
  await page.click('#cp + .cp-bk'); await page.waitForTimeout(500); t = await tourOf(page);
  check('«السابق»: يعيدك إليه، والعدّاد يرجع 2 ويختفي الزر', await onScreen(page, `#c-dceu-${ZS}`) && t.odo === '2' && !t.back && t.label.endsWith(': Birds of Prey'), t);
  await press(2); t = await tourOf(page);
  check('ضغطتان سريعتان: محطتان (الثالثة على الشاشة، والعدّاد 4، و«السابق» إلى 2)', t.odo === '4' && t.back?.n === '2' && await titleOn(page, third, '#u-dceu'), [t, third]);
  // آخر المحطات: «من الأول»، وضغطها يعيدك إلى الأول وتبدأ جولة جديدة
  for (let i = 0; i < 40 && !(await tourOf(page)).wrap; i++) await press();
  t = await tourOf(page); check('بعد آخر محطة: «من الأول» برمز الدوران', t.wrap && t.loop && t.cap === 'من الأول' && t.label.startsWith('من الأول في عالم دي سي الممتد: Zack Snyder'), t);
  await press(); t = await tourOf(page);
  check('وضغطها يعيدك إلى الأول، والجولة من جديد', await onScreen(page, `#c-dceu-${ZS}`) && t.odo === '2' && !t.back && t.label.endsWith(': Birds of Prey'), t);
  // شاهدت المحطة: الجولة لا تغيّر شيئاً فتنتهي، والأول بكلمته
  await page.click(`#c-dceu-${ZS} [data-act=status][data-s=watched]`); await page.waitForTimeout(400); t = await tourOf(page);
  check('شاهدت المحطة التي أنت فيها: تعود البوصلة إلى ما يليك بكلمته، بلا عدّاد', !t.on && !t.back && t.label === 'التالي لك في عالم دي سي الممتد: Birds of Prey', t);
  // عالم آخر تمرّ به لا يمحو جولتك: تعود حين ترجع إليه
  await press(); t = await tourOf(page); const at = t.label;
  await page.evaluate(() => document.getElementById('u-nolan').scrollIntoView()); await page.waitForTimeout(600); t = await tourOf(page);
  check('في عالم آخر: البوصلة لعالمه، بلا جولة', !t.on && /ثلاثية فارس الظلام: Batman Begins/.test(t.label), t);
  await page.evaluate(id => document.getElementById(id).scrollIntoView({ block: 'center' }), `c-dceu-${BOP}`); await page.waitForTimeout(600); t = await tourOf(page);
  check('ورجعت إلى عالمك: تعود جولتك كما تركتها', t.on && t.label === at, [t, at]);
  // عشر دقائق بلا ضغط: تنتهي الجولة وحدها
  await page.clock.fastForward('11:00'); await page.waitForTimeout(300); t = await tourOf(page);
  check('عشر دقائق بلا ضغط: تنتهي الجولة', !t.on && t.label === 'التالي لك في عالم دي سي الممتد: Birds of Prey', t);
  // طريقة عرض أخرى جولة أخرى: الضغط فيها يبدأ من الأول
  await press(); await page.click('.views button[data-view=timeline]'); await page.waitForTimeout(500); t = await tourOf(page);
  check('الخط الزمني: جولته من الأول', !t.on && t.label === 'التالي لك في عالم دي سي الممتد: Birds of Prey', t);
  check('بلا أخطاء', !errs.length, errs); await ctx.close();
  // الجوال: البوصلة و«السابق» في الشريط بلا تمدد، والقرص لا يتحرك
  for (const [w, h] of [[390, 844], [320, 700]]) { const { ctx, page } = await open('/dc/', { seed, w, h, touch: true, calm: true }); await page.waitForSelector('.card'); await page.waitForTimeout(500);
    await page.click('#cp'); await page.waitForTimeout(400); const a = await tourOf(page); await page.click('#cp'); await page.waitForTimeout(400); const b = await tourOf(page);
    const r = await page.evaluate(() => { const k = document.querySelector('#cp + .cp-bk').getBoundingClientRect(), d = document.querySelector('.dock').getBoundingClientRect(); return { k: [k.left, k.right], d: [d.left, d.right], sw: document.documentElement.scrollWidth, iw: innerWidth }; });
    check(`${w}px: «السابق» في الشريط بجانبها، والقرص ثابت، بلا تمدد`, !!b.back && b.odo === '3' && a.x === b.x && r.k[0] >= r.d[0] && r.k[1] <= r.d[1] && r.sw <= r.iw, [a.x, b.x, r, b]);
    await ctx.close(); } }

// ---------- البحث في عالم واحد: ما يطابقه في عوالم أخرى (صاحب الموقع لم يجد Spider-Man: Beyond the Spider-Verse في عالم مارفل السينمائي)
{ console.log('\n== البحث: ما يطابقه في عوالم أخرى');
  const { ctx, page, errs } = await open('/marvel/', { calm: true }); await page.waitForSelector('.card'); await page.waitForTimeout(500);
  await page.click('#unibar [data-act=uni][data-uni=mcu]'); await page.waitForTimeout(400);
  await page.fill('#q', 'Beyond'); await page.waitForTimeout(700);
  const bar = () => page.evaluate(() => { const b = document.querySelector('#main .else-bar'); return b && { p: b.querySelector('p').textContent, go: [...b.querySelectorAll('.else-go button')].map(x => x.textContent.trim()) }; });
  let b = await bar(); check('لا شيء في عالم مارفل السينمائي: يقولها، ويدلك على عالمه', b?.p.startsWith('لا شيء يطابق «Beyond» في عالم مارفل السينمائي') && b.go.some(x => x.startsWith('Spider-Man: Beyond the Spider-Verse') && x.endsWith('عالم سبايدر فيرس')), b);
  await page.click('#main .else-go button:has-text("Spider-Man: Beyond the Spider-Verse")'); await page.waitForTimeout(800);
  check('وزره ينقلك إلى بطاقته في عالمه', await onScreen(page, '#c-spiderverse-spider-man-beyond-the-spider-verse-2027') && await page.evaluate(() => document.querySelector('#unibar [data-uni=spiderverse]')?.getAttribute('aria-pressed') === 'true' || !!document.querySelector('#u-spiderverse')));
  await page.click('#unibar [data-act=uni][data-uni=mcu]'); await page.waitForTimeout(300); await page.fill('#q', 'Spider'); await page.waitForTimeout(700); b = await bar();
  check('وفي عالمه نتائج: سطر «وفي عوالم أخرى» فوقها، وزر يبحث في كل العوالم', b?.p.startsWith('وفي عوالم أخرى ما يطابق البحث') && b.go.includes('ابحث في كل العوالم') && await page.evaluate(() => !!document.querySelector('#u-mcu .card')), b);
  await page.click('#main .else-all'); await page.waitForTimeout(600);
  check('«ابحث في كل العوالم» يبقي البحث ويفتحها', await page.$eval('#q', e => e.value) === 'Spider' && await page.evaluate(() => !!document.querySelector('#u-spiderverse .card') && !document.querySelector('#main .else-bar')));
  check('بلا أخطاء', !errs.length, errs); await ctx.close(); }

// ---------- المحطات في سلاسل الأفلام والألعاب، ودراماتي، وبوابة عالم الأنمي
{ console.log('\n== المحطات (E125): قائمة أفلامي');
  const fr = JSON.parse(fs.readFileSync(path.join(siteDir, 'films/data/franchises.json'))).items, g = fr['28'], main = g.order.map((x, i) => i).filter(i => g.order[i].rec === 'watch'), [, i2] = main;
  const { ctx, page, errs } = await open('/films/', { seed: { 'filmsg.progress': { films: { ['m' + g.order[0].m]: 'watched' } }, 'films.here': { k: '28', t: Date.now() }, 'films.hall': 'series' }, calm: true });
  await page.waitForSelector('#cp:not([hidden])', { timeout: 20000 }); await page.waitForTimeout(800);
  const hitAt = () => page.evaluate(() => { const e = document.querySelector('#series section.fr[data-k="28"] .part.cp-hit'); return e ? [...e.parentElement.querySelectorAll(':scope > .part')].indexOf(e) : -1; });
  await page.click('#cp'); await page.waitForTimeout(500); let t = await tourOf(page);
  check('الأولى: إلى ما يليك، والبوصلة على المحطة 2', await hitAt() === i2 && t.odo === '2' && t.cap === 'بعده', [await hitAt(), t]);
  await page.waitForTimeout(1800); await page.click('#cp'); await page.waitForTimeout(500); t = await tourOf(page); const h2 = await hitAt();
  check('الثانية: إلى ما بعده في السلسلة، وإشعارها «المحطة 2»، و«السابق» قبل البوصلة', h2 > i2 && t.back?.n === '1' && await page.evaluate(() => document.querySelector('#toast')?.textContent.startsWith('المحطة 2:') && document.querySelector('#cp').previousElementSibling?.classList.contains('cp-bk')), [h2, t]);
  await page.waitForTimeout(1800); await page.click('.bar .cp-bk'); await page.waitForTimeout(500);
  check('«السابق» يعيدك إلى المحطة 1', await hitAt() === i2 && !(await tourOf(page)).back, await hitAt());
  check('بلا تمدد أفقي في الشريط', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  check('بلا أخطاء', !errs.length, errs); await ctx.close(); }
{ console.log('\n== المحطات (E125): ألعابي');
  const j = JSON.parse(fs.readFileSync(path.join(siteDir, 'games/data/games.json'))), mine = new Set(j.games.map(x => x.id));
  const [sid, S] = Object.entries(j.series).find(([, s]) => s.members.filter(x => mine.has(x.id) && (!x.status || x.status === 'released')).length >= 4) || [];
  if (!S) check('سلسلة فيها أربع من قائمتك', false);
  else { const inl = S.members.filter(x => mine.has(x.id) && (!x.status || x.status === 'released'));
    const { ctx, page, errs } = await open('/games/', { seed: { 'gamesg.progress': { games: { [inl[0].id]: { s: 'done' } } }, 'games.here': { k: sid, t: Date.now() } }, calm: true });
    await page.waitForSelector('#grid > *:not(.load)', { timeout: 20000 }); await page.waitForTimeout(800);
    const hit = () => page.evaluate(id => +document.querySelector(`#series section.fr[data-k="${id}"] .part.cp-hit`)?.dataset.id || 0, sid);
    await page.click('#cp'); await page.waitForTimeout(500); await page.waitForTimeout(1800); await page.click('#cp'); await page.waitForTimeout(500); const t = await tourOf(page);
    check(`${S.name}: الثانية إلى ${inl[2].title}، وكلمتها «بعدها»`, await hit() === inl[2].id && t.cap === 'بعدها' && t.label.startsWith('بعدها، المحطة 3 في ') && t.back?.n === '1', [await hit(), t]);
    await page.waitForTimeout(1800); await page.click('.bar .cp-bk'); await page.waitForTimeout(500);
    check('«السابق» إلى الأولى', await hit() === inl[1].id, await hit());
    check('بلا أخطاء', !errs.length, errs); await ctx.close(); } }
{ console.log('\n== المحطات (E125): دراماتي (دراماتك الجارية واحدة بعد أخرى)');
  const A = 't70593', B = 't93405', now = Date.now();
  const { ctx, page, errs } = await open('/drama/', { seed: { 'filmsg.progress': { films: {}, eps: { [A]: { '1-1': 1, '1-2': 1 }, [B]: { '1-1': 1 } }, lw: { [A]: now - 6e4, [B]: now - 36e5 } }, 'adult.auto': 0 }, calm: true });
  await page.waitForSelector('#cp:not([hidden])', { timeout: 20000 }); await page.waitForTimeout(800);
  let t = await tourOf(page); check('البوصلة على آخر دراما شاهدت منها', !t.on && t.label === 'حلقتك التالية في Kingdom: الحلقة 3 من الموسم 1', t);
  await page.click('#cp'); await page.waitForTimeout(600); t = await tourOf(page);
  check('الأولى: إلى تذكرتها وإشعار حلقتها، والمحطة 2 الدراما الجارية التي بعدها', await onScreen(page, '#f-' + A, '.bar') && t.label === 'بعده، المحطة 2: Squid Game' && await page.evaluate(() => /^حلقتك التالية: \u2068Kingdom\u2069، الحلقة 3 من الموسم 1/.test(document.querySelector('#toast')?.textContent || '')), [t, await page.evaluate(() => document.querySelector('#toast')?.textContent)]);
  await page.waitForTimeout(1800); await page.click('#cp'); await page.waitForTimeout(600); t = await tourOf(page);
  check('الثانية: إليها، وما بعدها «من الأول»', await onScreen(page, '#f-' + B, '.bar') && t.wrap && t.label === 'من الأول: Kingdom' && t.back?.n === '1', t);
  check('بلا أخطاء', !errs.length, errs); await ctx.close(); }
{ console.log('\n== المحطات (E125): بوابة عالم الأنمي');
  const cat = JSON.parse(fs.readFileSync(path.join(siteDir, 'anime/data/catalog.json'))), by = new Map(cat.anime.map(x => [x.id, x]));
  const w = cat.worlds.find(x => model(x, by).lines[0].ids.length >= 5 && x.id === 5081) || cat.worlds.find(x => model(x, by).lines[0].ids.length >= 5);
  const M0 = model(w, by).lines[0].ids, a = { [M0[0]]: { s: 'completed', p: 1 }, [M0[2]]: { s: 'completed', p: 1 } };
  const { ctx, page, errs } = await open('/anime/', { seed: { 'animeg.progress': { v: 1, a }, 'anime.here': { w: w.id, t: Date.now() } }, calm: true });
  await page.waitForSelector('.cel', { timeout: 20000 }); await page.waitForTimeout(600);
  const nodeOn = id => page.evaluate(id => { const e = document.querySelector(`#wsheet-body .gn-b[data-id="${id}"]`), r = e?.getBoundingClientRect(); return !!e && r.top >= 0 && r.bottom <= innerHeight; }, id);
  const nameOf = id => page.evaluate(id => document.querySelector(`#wsheet-body .gn-b[data-id="${id}"] .gn-n`)?.textContent.trim(), id);
  await page.click('#cp'); await page.waitForFunction(() => document.querySelector('#gcp')?.classList.contains('tour'), null, { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(400);
  let t = await tourOf(page, '#gcp'); const n3 = await nameOf(M0[3]);
  check('من الشريط: البوابة تنزل إلى ما فاتك، وهو المحطة الأولى، وبوصلتها على الثانية', await nodeOn(M0[1]) && t.odo === '2' && t.label === `بعده، المحطة 2: ${n3}`, [t, n3]);
  await page.click('#gcp'); await page.waitForTimeout(600); t = await tourOf(page, '#gcp');
  check('ضغطة البوابة: إلى ما بعده، و«السابق» في غلافها قبلها', await nodeOn(M0[3]) && t.odo === '3' && t.back?.n === '1' && await page.evaluate(() => document.querySelector('.cp-gw > .cp-bk + #gcp') !== null), t);
  await page.click('#wsheet .cp-bk'); await page.waitForTimeout(600);
  check('«السابق» يعيدك إليه', await nodeOn(M0[1]) && !(await tourOf(page, '#gcp')).back);
  await page.keyboard.press('Escape'); await page.waitForTimeout(500); await page.click('#cp'); await page.waitForFunction(() => document.querySelector('#gcp')?.classList.contains('tour'), null, { timeout: 9000 }).catch(() => {}); await page.waitForTimeout(400);
  t = await tourOf(page, '#gcp'); check('أغلقت البوابة وعدت من الشريط: جولة جديدة من الأول', await nodeOn(M0[1]) && t.odo === '2' && !t.back, t);
  check('بلا أخطاء', !errs.length, errs); await ctx.close(); }

await browser.close(); server.close();
console.log(fails.length ? `\n✗ ${fails.length} فشل: ${fails.join(' | ')}` : '\n✓ كل فحوص «التالي لك» نجحت');
process.exit(fails.length ? 1 : 0);
