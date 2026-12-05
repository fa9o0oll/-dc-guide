// يفحص «التالي لك» (E115): البوصلة في أعلى كل بوابة (site/compass.js) وما تشير إليه بترتيب الأحداث، والوصول إليه، وعلامته.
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
  check('لم تبدأ: ابدأ من أوله', JSON.stringify(nextOf(w, by, me)) === JSON.stringify({ id: 1, how: 'start' }), nextOf(w, by, me));
  log[1] = { s: 'completed' }; check('بعد الأول: التالي', nextOf(w, by, me)?.id === 2 && nextOf(w, by, me).how === 'next');
  log[3] = { s: 'completed' }; check('أكملت ما بعده: «فاتك»', nextOf(w, by, me)?.how === 'gap', nextOf(w, by, me));
  log[3] = { s: 'watching' }; check('ما تشاهده يسبق', nextOf(w, by, me)?.id === 3 && nextOf(w, by, me).how === 'watching');
  log[2] = log[3] = { s: 'completed' }; check('القادم لا يكون التالي: أكملت ما عُرض', nextOf(w, by, me)?.how === 'done', nextOf(w, by, me));
  check('model من الوحدة نفسها', model(w, by).lines[0].ids.length === 4); }

const browser = await chromium.launch();
async function open(url, { seed = {}, w = 1366, h = 860, touch = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch, locale: 'ar-SA' });
  await ctx.route(/image\.tmdb\.org|images\.igdb\.com|cdn\.myanimelist\.net/, r => r.fulfill({ contentType: 'image/svg+xml', body: svg }));
  await ctx.route(u => !u.href.startsWith(base) && !/image\.tmdb\.org|images\.igdb\.com|cdn\.myanimelist\.net/.test(u.href), r => r.abort());
  await ctx.addInitScript(s => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v)); }, seed);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errs.push(m.text()); });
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
  const W = ['wonder-woman-2017', 'wonder-woman-1984-2020', 'man-of-steel-2013', 'batman-v-superman-dawn-of-justice-2016', 'suicide-squad-2016', 'justice-league-2017'];
  const dc = JSON.parse(fs.readFileSync(path.join(siteDir, 'dc/data/base.json'))), has = id => dc.placements.some(p => p.universe === 'dceu' && p.work === id);
  check('الأعمال المفحوصة في بيانات الدليل', [...W, 'zack-snyder-s-justice-league-2021', 'aquaman-2018'].every(has));
  const { ctx, page, errs } = await open('/dc/', { seed: { 'dcg.progress': { v: 1, works: Object.fromEntries(W.map(k => [k, 'watched'])), eps: {}, shield: true }, 'dcg.progress.here': { u: 'dceu', t: Date.now() } } });
  await page.waitForSelector('.card'); await page.waitForTimeout(700);
  let s = await cp(page);
  check('أعلى الصفحة: تشير إلى رحلتك الحالية، النسخة المعتمدة لا البديلة التي شاهدتها', !s.hidden && s.how === 'next' && /عالم دي سي الممتد: Zack Snyder's Justice League/.test(s.label) && s.dir === 'down', s);
  check('البوصلة بحجم لمسة (44 فأكثر)', s.w >= 44 && s.h >= 44, s);
  check('العلامة على بطاقتها وحدها في هذا العالم', (await marks(page)).includes('c-dceu-zack-snyder-s-justice-league-2021:next'), await marks(page));
  await page.click('#cp'); await page.waitForTimeout(1500);
  check('الضغط يوصل إليها في البطاقات', await onScreen(page, '#c-dceu-zack-snyder-s-justice-league-2021'));
  s = await cp(page); check('وصلت: الإبرة تستقر', s.dir === 'here', s);
  await page.click('.views button[data-view=timeline]'); await page.waitForTimeout(500); await page.click('#cp'); await page.waitForTimeout(1500);
  check('وفي الخط الزمني', await onScreen(page, '#t-dceu-zack-snyder-s-justice-league-2021') && (await marks(page)).includes('t-dceu-zack-snyder-s-justice-league-2021:next'));
  check('معيّنها في الخط الزمني ينبض', await page.evaluate(() => getComputedStyle(document.querySelector('#t-dceu-zack-snyder-s-justice-league-2021'), '::before').animationName === 'nx-beat'));
  // شاهدتها: البديلة لا تكون التالية (شوهدت أو لم تُشاهد)، والتالي Aquaman
  await page.click('#t-dceu-zack-snyder-s-justice-league-2021 [data-act=status]'); await page.waitForTimeout(400);
  s = await cp(page); check('بعد «شاهدته»: تنتقل إلى ما بعدها متخطية النسخة البديلة', /Aquaman/.test(s.label), s);
  await page.evaluate(() => { const k = 'dcg.progress', p = JSON.parse(localStorage.getItem(k)); delete p.works['justice-league-2017']; p.works['shazam-2019'] = 'watched'; localStorage.setItem(k, JSON.stringify(p)); }); await page.reload(); await page.waitForSelector('.card'); await page.waitForTimeout(600);
  s = await cp(page); check('شاهدت ما بعده: «فاتك»، والبديلة غير المشاهدة لا تُقترح', s.how === 'gap' && /Aquaman/.test(s.label), s);
  await page.evaluate(() => { const k = 'dcg.progress', p = JSON.parse(localStorage.getItem(k)); p.works['the-flash-2023'] = 'watching'; localStorage.setItem(k, JSON.stringify(p)); }); await page.reload(); await page.waitForSelector('.card'); await page.waitForTimeout(600);
  s = await cp(page); check('«أشاهده» يسبق كل شيء', s.how === 'watching' && /The Flash/.test(s.label), s);
  // عالم آخر تنزل إليه: البوصلة تتبعه، و«ابدأ هنا» على أوله
  await page.evaluate(() => document.getElementById('u-nolan').scrollIntoView()); await page.waitForTimeout(700);
  s = await cp(page); check('العالم الذي أمامك: ثلاثية فارس الظلام، ابدأ هنا', s.how === 'start' && /ثلاثية فارس الظلام: Batman Begins/.test(s.label), s);
  // التصفية تخفي الهدف: الضغط يزيلها
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400); await page.selectOption('#fStatus', 'watched'); await page.waitForTimeout(500);
  await page.click('#cp'); await page.waitForTimeout(1500);
  check('ما أخفته التصفية يعود ويُوصل إليه', await page.$eval('#fStatus', e => e.value) === '' && await onScreen(page, '#c-dceu-the-flash-2023'));
  // ترتيب آروفيرس: الخطوة الأولى، ثم ما بعد ما علّمته
  await page.click('.views button[data-view=arrow]'); await page.waitForTimeout(600);
  s = await cp(page); check('ترتيب آروفيرس: ابدأ من الخطوة 1', s.how === 'start' && /الخطوة 1: Arrow/.test(s.label), s);
  await page.click('#main .step .row [data-act=avblock]'); await page.waitForTimeout(400);
  s = await cp(page); check('بعد تعليم الكتلة الأولى: الخطوة 2', s.how === 'next' && /الخطوة 2:/.test(s.label), s);
  await page.click('#cp'); await page.waitForTimeout(1500);
  check('ويوصل إلى سطرها', await page.evaluate(() => { const e = document.querySelector('#main .row[data-nx]'), r = e?.getBoundingClientRect(); return !!e && r.top < innerHeight && r.bottom > 0; }));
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
  const cat = JSON.parse(fs.readFileSync(path.join(siteDir, 'anime/data/catalog.json'))), w = cat.worlds.find(x => x.id === 5081) || cat.worlds.find(x => (x.story || []).length >= 6);
  const order = w.story || w.ids, a = Object.fromEntries(order.slice(0, 3).map(id => [id, { s: 'completed', p: 1 }]));
  const { ctx, page, errs } = await open('/anime/', { seed: { 'animeg.progress': { v: 1, a }, 'anime.here': { w: w.id, t: Date.now() } } });
  await page.waitForSelector('.cel', { timeout: 20000 }); await page.waitForTimeout(600);
  let s = await cp(page); check('الشريط: العالم الذي تشاهده الآن، والإبرة إلى الأمام', !s.hidden && s.how === 'next' && s.dir === 'fwd' && s.label.startsWith('التالي لك في '), s);
  await page.click('#cp'); await page.waitForFunction(() => document.querySelector('#wsheet')?.open && document.querySelector('#gcp')?.dataset.dir === 'here', null, { timeout: 9000 }).catch(() => {});
  check('الضغط يفتح بوابته وينزل إلى «أنت هنا» في خطها', await page.evaluate(() => { const e = document.querySelector('#wsheet-body .gn.here'), r = e?.getBoundingClientRect(); return !!e && r.top >= 0 && r.bottom <= innerHeight; }));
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
  let s = await cp(page); check('من قاعة الأفلام: إلى «السلاسل» متخطية الاختياري', !s.hidden && s.how === 'next' && s.dir === 'fwd' && /28 Days Later: 28 Years Later/.test(s.label), s);
  await page.click('#cp'); await page.waitForTimeout(1800);
  check('ينقلك إلى «السلاسل» ويوصل إلى ملصقه', await page.evaluate(() => !document.querySelector('#series').hidden) && await page.evaluate(() => { const e = document.querySelector('#series section.fr[data-k="28"] .part[data-nx]'), r = e?.getBoundingClientRect(); return !!e && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0; }));
  s = await cp(page); check('الإبرة تستقر', s.dir === 'here', s);
  check('بلا أخطاء', !errs.length, errs); await ctx.close(); }

// ---------- ألعابي: ما في قائمتك من السلسلة وحده
{ console.log('\n== ألعابي: السلاسل');
  const j = JSON.parse(fs.readFileSync(path.join(siteDir, 'games/data/games.json'))), mine = new Set(j.games.map(x => x.id));
  const [sid, S] = Object.entries(j.series).map(([id, s]) => [id, s]).find(([, s]) => { const m = s.members.filter(x => mine.has(x.id) && (!x.status || x.status === 'released')); return m.length >= 3 && s.members.some(x => !mine.has(x.id)); }) || [];
  if (!S) check('سلسلة فيها ثلاث من قائمتك وما ليس فيها', false);
  else { const inl = S.members.filter(x => mine.has(x.id)), out = S.members.find(x => !mine.has(x.id) && S.members.indexOf(x) > S.members.indexOf(inl[0]) && S.members.indexOf(x) < S.members.indexOf(inl[2]));
    const { ctx, page, errs } = await open('/games/', { seed: { 'gamesg.progress': { games: { [inl[0].id]: { s: 'done' } } }, 'games.here': { k: sid, t: Date.now() } } });
    await page.waitForSelector('#grid > *:not(.load)', { timeout: 20000 }); await page.waitForTimeout(800);
    const s = await cp(page); check(`${S.name}: التالية من قائمتك${out ? ' متخطية ما ليس فيها' : ''}`, !s.hidden && s.how === 'next' && s.label.endsWith(': ' + inl[1].title), s);
    await page.click('#cp'); await page.waitForTimeout(1800);
    check('ينقلك إلى «السلاسل» ويوصل إلى غلافها', await page.evaluate(id => { const e = document.querySelector(`#series section.fr[data-k="${id}"] .part[data-nx]`), r = e?.getBoundingClientRect(); return !!e && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0; }, sid));
    check('بلا أخطاء', !errs.length, errs); await ctx.close(); } }

await browser.close(); server.close();
console.log(fails.length ? `\n✗ ${fails.length} فشل: ${fails.join(' | ')}` : '\n✓ كل فحوص «التالي لك» نجحت');
process.exit(fails.length ? 1 : 0);
