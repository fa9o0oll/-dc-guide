// قائمة التصنيفات ودليلها (E97) في البوابات الأربع التي فيها «مزاجك الليلة» (أنمياتي والأفلام والألعاب ودليل Fate)، وفي شريط فرز «أنمياتي»،
// على الكمبيوتر وشاشة الفولد الخارجية، ببيانات البناء الحقيقية وسجل مصطنع:
//   • زر القائمة على يمين الشريط وزر الدليل فوقه، وأهداف اللمس 40px فأكثر
//   • القائمة تسرد ما في الشريط نفسه، واللمسة فيها تختار في الشريط (والعدد على زرها)، و«أي …» يرفعها كلها
//   • Esc والرجوع و× تغلقها بلا أثر في السجل، والتركيز يعود إلى زرها؛ و«الدليل كاملاً» ينتقل إليه في الخطوة نفسها
//   • الدليل: كل التصنيفات، والمختار علامته ورمزه في الأعلى، وما لا يصلح الآن باهت معطّل بسببه، والبحث فيه
//   • لا تصنيف لا يحمله إلا أعمال +18 والعين مغلقة
// NODE_PATH=$(npm root -g) node tests/genres.test.mjs [مجلد اللقطات]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const siteDir = path.resolve(new URL('../site', import.meta.url).pathname), shots = process.argv[2];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { let f = path.join(siteDir, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }), r.end(b))); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const fails = [], check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + JSON.stringify(d).slice(0, 500)}`); if (!ok) fails.push(n); };
const svg = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#3a4a7a"/></svg>`;
const anime = JSON.parse(fs.readFileSync(siteDir + '/anime/data/catalog.json'));
// سجل مصطنع: نصف الأعمال في «سأشاهده»، فللاقتراح تصنيفات كثيرة
const plan = Object.fromEntries(anime.anime.filter((a, i) => i % 2 === 0).slice(0, 700).map(a => [a.id, { s: 'plan' }]));
const P = { anime: { url: '/anime/', mood: '#tonight .tn-mood', rail: '#tonight .tn-c', any: 'أي تصنيف' }, films: { url: '/films/', mood: '#tonight .mood', rail: '#mood', any: 'أي نوع' },
  games: { url: '/games/', mood: '#slot .mood', rail: '#slot .mood-c', any: 'أي نوع' }, fate: { url: '/fate/', mood: '#pick .pick-mood', rail: '#pick .pick-c', any: 'أي شيء' } };
const browser = await chromium.launch();
for (const [vname, viewport, mobile] of [['desktop', { width: 1440, height: 900 }, false], ['fold-cover', { width: 369, height: 905 }, true]]) {
  for (const [p, X] of Object.entries(P)) {
    console.log(`\n== ${p} ${vname}`);
    const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: shots ? 2 : 1, locale: 'ar-SA' }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await page.route(u => !u.href.startsWith(base), r => /image\.tmdb\.org|images\.igdb\.com|cdn\.myanimelist\.net/.test(r.request().url()) ? r.fulfill({ contentType: 'image/svg+xml', body: svg(92, 138) }) : r.abort());
    await page.addInitScript(([plan]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('animeg.progress', JSON.stringify({ a: plan, at: Date.now() })); localStorage.setItem('games.list', 'new');
      for (const k of ['anime.mood', 'films.mood', 'games.mood', 'fateg.mood']) localStorage.removeItem(k); }, [plan]);
    await page.goto(base + X.url); await page.waitForSelector(X.rail + ' button[data-g], ' + X.rail + ' button[data-act]', { timeout: 15000 });
    await page.$eval(X.mood, el => el.scrollIntoView({ block: 'center' }));
    const tap = async sel => { const el = await page.waitForSelector(sel, { state: 'visible', timeout: 5000 }); if (mobile) await el.tap(); else await el.click(); await page.waitForTimeout(120); };
    const chips = () => page.$$eval(X.rail + ' button[data-g]', b => b.map(x => [x.dataset.g, x.getAttribute('aria-pressed') === 'true']));
    const st = () => page.evaluate(() => ({ gt: history.state?.gt || null, len: history.length, url: location.href }));

    // الزران في مكانهما
    const where = await page.evaluate(([mood, rail]) => { const m = document.querySelector(mood), lb = m?.querySelector('.gt-lb'), gb = m?.querySelector('.gt-gb'), r = document.querySelector(rail);
      const R = e => e?.getBoundingClientRect(); return { lb: !!lb, gb: !!gb, beside: !!lb && lb.parentElement === r?.parentElement && R(lb).left > R(r).left, above: !!gb && R(gb).bottom <= R(r).top + 2,
        small: [...m.querySelectorAll('.gt-lb,.gt-gb')].filter(b => { const x = R(b); return x.width < 40 || x.height < 40; }).length }; }, [X.mood, X.rail]);
    check('زر القائمة على يمين الشريط وزر الدليل فوقه', where.lb && where.gb && where.beside && where.above, where);
    check('أهداف اللمس 40px فأكثر', where.small === 0, where.small);

    // القائمة: ما في الشريط نفسه، وخطوة في السجل
    const s0 = await st(); await tap(X.mood + ' .gt-lb');
    const L = await page.evaluate(() => { const d = document.querySelector('dialog.gt-l'); return d && { open: d.open, keys: [...d.querySelectorAll('.gt-row:not(.gt-any)')].map(r => r.dataset.key), any: d.querySelector('.gt-any')?.textContent || '', focus: document.activeElement?.classList.contains('gt-row') }; });
    const C = await chips(), ck = C.map(c => c[0]).filter(k => k && k !== '-1');
    check('القائمة تُفتح وفيها ما في الشريط نفسه وفوقه «' + X.any + '»', L?.open && L.keys.length === ck.length && ck.every(k => L.keys.includes(k)) && L.any.includes(X.any), { L: L?.keys.length, ck: ck.length });
    const s1 = await st(); check('القائمة خطوة في السجل والتركيز في سطورها', s1.gt === 'list' && s1.len === s0.len + 1 && L?.focus, [s0, s1]);
    if (!mobile) { const pos = await page.evaluate(() => { const d = document.querySelector('dialog.gt-l').getBoundingClientRect(), b = document.querySelector('.gt-lb[aria-expanded=true]')?.getBoundingClientRect(); return b && { near: Math.abs(d.right - b.right) < 2 && (d.top >= b.bottom || d.bottom <= b.top), inView: d.left >= 0 && d.bottom <= innerHeight + 1 }; });
      check('على الكمبيوتر تحت زرها وبمحاذاته', pos?.near && pos.inView, pos); }
    else { const sh = await page.evaluate(() => { const d = document.querySelector('dialog.gt-l').getBoundingClientRect(); return { w: Math.round(d.width), bottom: Math.round(innerHeight - d.bottom), iw: innerWidth }; }); check('على الجوال ورقة من أسفل الشاشة', sh.w === sh.iw && sh.bottom <= 1, sh); }
    // اللمسة تختار في الشريط والقائمة باقية، والعدد على زرها
    const pickKey = L.keys[2];
    await tap(`dialog.gt-l .gt-row[data-key="${pickKey}"]`);
    const T = await page.evaluate(k => ({ open: document.querySelector('dialog.gt-l').open, row: document.querySelector(`dialog.gt-l .gt-row[data-key="${CSS.escape(k)}"]`)?.getAttribute('aria-pressed'), any: document.querySelector('dialog.gt-l .gt-any')?.getAttribute('aria-pressed') }), pickKey);
    const C2 = await chips(), badge = await page.$eval(X.mood + ' .gt-lb', b => b.querySelector('b')?.textContent || '');
    check('لمسة في القائمة تختار في الشريط، والقائمة باقية والعدد على زرها', T.open && T.row === 'true' && T.any === 'false' && C2.find(c => c[0] === pickKey)?.[1] && badge === '1', { T, badge, chip: C2.find(c => c[0] === pickKey) });
    // Esc يغلقها ويعيد التركيز وبلا خطوة باقية
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    const E = await page.evaluate(() => ({ open: document.querySelector('dialog.gt-l').open, focus: document.activeElement?.classList.contains('gt-lb'), gt: history.state?.gt || null }));
    check('Esc يغلق القائمة والتركيز على زرها ولا خطوة باقية', !E.open && E.focus && !E.gt, E);

    // الدليل: كل التصنيفات، والمختار في الأعلى، وما لا يصلح معطّل بسببه
    await tap(X.mood + ' .gt-gb');
    const G = await page.evaluate(k => { const d = document.querySelector('dialog.gt-g'); if (!d?.open) return null; const cards = [...d.querySelectorAll('.gt-card')];
      return { cards: cards.length, keys: cards.map(c => c.dataset.key), on: cards.filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.dataset.key), toks: [...d.querySelectorAll('.gt-tok:not(.gt-clr)')].map(t => t.dataset.key),
        off: cards.filter(c => c.classList.contains('gt-off')).map(c => ({ dis: c.getAttribute('aria-disabled'), why: c.querySelector('.gt-ct')?.textContent.trim() })), say: d.querySelector('.gt-say')?.textContent || '', gt: history.state?.gt,
        about: cards.filter(c => c.querySelector('.gt-ab')).length, names: cards.map(c => c.querySelector('.gt-nm b').textContent) }; }, pickKey);
    check('الدليل يُفتح بكل ما في الشريط وأكثر، والمختار علامته ورمزه في الأعلى', G && G.cards >= L.keys.length && L.keys.every(k => G.keys.includes(k)) && G.on.join() === pickKey && G.toks.join() === pickKey && G.gt === 'guide' && G.say.length > 5, G && { cards: G.cards, on: G.on, toks: G.toks, say: G.say });
    check('لكل تصنيف وصفه، وما لا يصلح الآن معطّل ويقال سببه', G && G.about >= G.cards * 0.9 && G.off.every(o => o.dis === 'true' && o.why.length > 4), G && { about: G.about, cards: G.cards, off: G.off.slice(0, 3) });
    check('لا تصنيف +18 والعين مغلقة', G && !G.names.some(n => /هنتاي|إيروتيكا/.test(n)), G?.names.filter(n => /هنتاي|إيروتيكا/.test(n)));
    if (G?.off.length) { const k = await page.$eval('dialog.gt-g .gt-card.gt-off', c => c.dataset.key); await page.$eval('dialog.gt-g .gt-card.gt-off', c => c.click()); await page.waitForTimeout(150);
      check('لمس ما لا يصلح لا يختاره', (await chips()).every(c => c[0] !== k || !c[1]) && await page.$eval('dialog.gt-g .gt-card.gt-off', c => c.getAttribute('aria-pressed')) === 'false'); }
    // البحث في الدليل
    await page.fill('dialog.gt-g [data-gt-q]', 'zzzz'); await page.waitForTimeout(80);
    const none = await page.$eval('dialog.gt-g .gt-body', b => b.textContent.trim());
    await page.fill('dialog.gt-g [data-gt-q]', ''); await page.waitForTimeout(80);
    check('البحث فيه يقول إن لم يجد', /بهذا الاسم/.test(none) && await page.$$eval('dialog.gt-g .gt-card', c => c.length) === G.cards, none.slice(0, 60));
    if (shots) await page.screenshot({ path: `${shots}/genres-${p}-${vname}.png` });
    // الرجوع يغلقه ويبقى في الصفحة
    await page.goBack(); await page.waitForTimeout(300);
    const B = await page.evaluate(([mood]) => ({ open: document.querySelector('dialog.gt-g').open, here: !!document.querySelector(mood), gt: history.state?.gt || null, url: location.href }), [X.mood]);
    check('الرجوع يغلق الدليل ويبقى في الصفحة', !B.open && B.here && !B.gt && B.url === s0.url, B);
    // من القائمة إلى الدليل كاملاً في الخطوة نفسها، و× يغلقه
    const s2 = await st(); await tap(X.mood + ' .gt-lb'); await tap('dialog.gt-l .gt-more');
    const S = await page.evaluate(() => ({ l: document.querySelector('dialog.gt-l').open, g: document.querySelector('dialog.gt-g').open, gt: history.state?.gt, len: history.length }));
    check('«الدليل كاملاً» ينتقل من القائمة إلى الدليل في الخطوة نفسها', !S.l && S.g && S.gt === 'guide', [s2, S]);
    await tap('dialog.gt-g .gt-x');
    const Z = await page.evaluate(() => ({ g: document.querySelector('dialog.gt-g').open, gt: history.state?.gt || null, focus: document.activeElement?.className || '' }));
    check('× يغلقه بلا خطوة باقية والتركيز على زر القائمة', !Z.g && !Z.gt && /gt-lb/.test(Z.focus), Z);
    // «أي …» يرفعها كلها
    await tap(X.mood + ' .gt-lb'); await tap('dialog.gt-l .gt-any');
    const A = await chips(), isAny = k => !k || k === '-1'; check(`«${X.any}» يرفع الاختيار كله`, A.filter(c => !isAny(c[0])).every(c => !c[1]) && A.find(c => isAny(c[0]))?.[1], A.filter(c => c[1]));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);

    // شريط فرز «أنمياتي»: زر القائمة بجانبه، واللمسة فيها تفرز الشبكة
    if (p === 'anime') { await page.$eval('#gwrap', el => el.scrollIntoView({ block: 'center' }));
      await tap('#gwrap .gt-lb'); const keys = await page.$$eval('dialog.gt-l .gt-row:not(.gt-any)', r => r.map(x => x.dataset.key)); await tap(`dialog.gt-l .gt-row[data-key="${keys[1]}"]`);
      const F = await page.evaluate(k => ({ chip: document.querySelector(`#gchips [data-g="${k}"]`)?.getAttribute('aria-pressed'), count: document.querySelector('#count').textContent, badge: document.querySelector('#gwrap .gt-lb b')?.textContent, first: document.querySelector('dialog.gt-l .gt-row:not(.gt-any)')?.dataset.key }), keys[1]);
      check('في شريط الفرز: القائمة تفرز الشبكة والمختار أولها والعدد على زرها', F.chip === 'true' && /من تصنيف/.test(F.count) && F.badge === '1' && F.first === keys[1], F);
      await tap('dialog.gt-l .gt-any'); await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    check('بلا أخطاء برمجية', !errs.length, errs.slice(0, 3));
    await ctx.close();
  }
}
await browser.close(); server.close();
console.log(fails.length ? `\n✗ ${fails.length} فشل` : '\n✓ كل شيء سليم'); process.exit(fails.length ? 1 : 0);
