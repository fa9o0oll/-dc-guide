// يفحص الأعمال القادمة في كل البوابات من بياناتها نفسها، فلا يفوته عمل يُضاف لاحقاً:
//   • كل عمل لم يصدر: عدّاد حي إن عُرف موعده، و«قريباً» بمرحلته إن لم يُعرف (دي سي وFate: لوحة بنقش العالم، الأفلام: لافتة سينما)
//   • كل حلقة أو موسم قادم لمسلسل صادر: عدّاده أو «قريباً»
//   • كل عمل بلا بوستر: ملصق بديل (دي سي وFate: ملصق تشويقي بحرف العمل، الأفلام: لوح تصوير)
//   • العدّ نفسه: يتحرك كل ثانية، والرقم المتغير وحده يتحرك، ويكتب «اليوم» حين يحين الموعد (بساعة مصطنعة)
//   • أبواب الصفحة الرئيسية متناسقة: إطار وحجم واحد، بلا ظل مائل، وأسطرها مصطفة على الشاشات العريضة
//   • ميلان البوستر مع المؤشر والضغط عليه على الكمبيوتر، وتوقف الحركة مع «تقليل الحركة»
//   • القاعة على الجوال لا تعيد رسم شيء أثناء السحب: كل حركة فيها transform وopacity فقط، بلا انعكاس ولا تمويه، والجاران لوحة واحدة زينتها ثابتة
//   • بوابة دي سي: غلافها بألوانه ومطره ينزل بثلاث طبقات، والنقش فوق القاعة يأخذ لون البوابة التي أمامك
//   • زر الرجوع في كل عالم بوابة صغيرة متحركة بهويته، يتسع عند الضغط ويعيدك إلى بوابته في القاعة
//   • مشهد الدخول إلى كل بوابة (E100): بهوية عالمه، حي بحركات transform وopacity وحدها، داكن بلا وميض، ودائرة القاعة من الباب نفسه
// node tests/upcoming.test.mjs   (يحتاج playwright عبر NODE_PATH)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const siteDir = path.resolve(new URL('../site', import.meta.url).pathname), J = f => JSON.parse(fs.readFileSync(path.join(siteDir, f)));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { let f = path.join(siteDir, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }), r.end(b))); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const fails = [], check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + JSON.stringify(d).slice(0, 400)}`); if (!ok) fails.push(n); };
const ph = '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="100%" height="100%" fill="#3a5f8f"/></svg>';
const TODAY = new Date().toISOString().slice(0, 10), soon = w => !w.date || w.date > TODAY;
// البيانات: موعد الحلقة القادمة لمسلسل يُعرض الآن يُحفظ مع المسلسل في قائمة الأفلام (لعدّاده)، ولا شيء لما انتهى أو للفيلم
{ const { shape } = await import('../scripts/lib-films.mjs');
  const tv = shape('tv', { id: 1, name: 'X', first_air_date: '2026-10-15', number_of_seasons: 1, number_of_episodes: 8, next_episode_to_air: { season_number: 1, episode_number: 7, air_date: '2026-11-21' } });
  check('البيانات: الحلقة القادمة للمسلسل تُحفظ بموسمها ورقمها وموعدها', JSON.stringify(tv.next) === '{"s":1,"e":7,"date":"2026-11-21"}' && shape('tv', { id: 2, name: 'Y', next_episode_to_air: null }).next === undefined && shape('movie', { id: 3, title: 'Z' }).next === undefined, tv.next); }
const browser = await chromium.launch();
async function open(width, height, mobile, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, locale: 'ar-SA', ...extra }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && !/favicon|404|Failed to load/.test(m.text()) && errs.push(m.text()));
  await page.route(/image\.tmdb\.org|images\.igdb\.com|store-images\.s-microsoft\.com|cdn\.myanimelist\.net/, r => r.fulfill({ contentType: 'image/svg+xml', body: ph }));
  return { ctx, page, errs };
}

// ---------- دي سي وFate: كل عمل قادم في بطاقته ----------
for (const door of ['dc', 'fate']) {
  console.log(`== ${door}`);
  const base0 = J(`${door}/data/base.json`), cat = new Map(J(`${door}/data/catalog.json`).works.map(w => [w.id, w])), bw = new Map(base0.works.map(w => [w.id, w]));
  const work = id => ({ ...bw.get(id), ...cat.get(id) });
  const { ctx, page, errs } = await open(1280, 900, false);
  await page.goto(`${base}/${door}/`); await page.waitForSelector('.card'); await page.waitForTimeout(500);
  const ids = base0.placements.map(p => ({ p, w: work(p.work), id: `c-${p.universe}-${p.work}${p.season ? '-s' + p.season : ''}` }));
  const up = ids.filter(x => soon(x.w)), res = await page.evaluate(list => list.map(({ id, date, poster, stage }) => { const c = document.getElementById(id); if (!c) return { id, missing: true };
    const pm = c.querySelector('.pm'), tz = c.querySelector('.poster .tz');
    return { id, ok: date ? !!pm?.matches(`[data-until="${date}"]`) && pm.querySelectorAll('.ck .dg').length === 4 && pm.querySelector('.pm-cap').textContent === 'العرض الأول'
      : !!pm?.matches('.tba') && pm.querySelector('.pm-tba b')?.textContent === 'قريباً' && pm.querySelector('.pm-cap').textContent === (stage === 'development' ? 'قيد التطوير' : 'قيد الإنتاج'), art: poster || (!!tz && /^[A-Z0-9؟]$/.test(tz.querySelector('.tz-l').textContent)) }; }),
    up.map(({ id, w, p }) => ({ id, date: w.date, poster: !!w.poster, stage: p.upcoming?.stage })));
  const bad = res.filter(r => r.missing || !r.ok || !r.art);
  check(`${door}: كل عمل قادم (${up.length}) له عدّاد حي بموعده أو «قريباً» بمرحلته، وما لا بوستر له ملصق بديل`, !bad.length, bad.slice(0, 4));
  // حلقة قادمة أو موسم معلن لمسلسل صادر
  const nx = ids.filter(({ w }) => !soon(w) && w.seasons).map(({ id, w }) => ({ id, ep: w.nextEpisode?.date >= TODAY ? w.nextEpisode : null, fut: w.seasons.find(s => s.date && s.date > TODAY), ann: w.seasons.find(s => !s.date) })).filter(x => x.ep || x.fut || x.ann);
  const r2 = await page.evaluate(list => list.filter(({ id, ep, fut, ann }) => { const pm = document.getElementById(id)?.querySelector('.pm');
    return !(ep ? pm?.matches(`[data-until="${ep.date}"]`) && pm.querySelector('.pm-cap').textContent.includes(`الحلقة ${ep.episode}`) : fut ? pm?.matches(`[data-until="${fut.date}"]`) : pm?.matches('.tba') && pm.querySelector('.pm-cap').textContent === `الموسم ${ann.n}`); }).map(x => x.id), nx);
  check(`${door}: كل حلقة أو موسم قادم لمسلسل صادر (${nx.length}) له عدّاده أو «قريباً»`, !r2.length, r2);
  // اللوحة تأخذ نقش عالمها
  const motifs = await page.evaluate(() => [...document.querySelectorAll('section.uni .pm')].every(pm => [...pm.classList].some(c => c.startsWith('m-')) && pm.querySelector(':scope > .motif')));
  check(`${door}: كل لوحة عدّ بنقش عالمها وألوانه`, motifs);
  if (door === 'dc') {
    const dated = up.find(x => x.w.date), tba = up.find(x => !x.w.date && !x.w.poster);
    await page.goto(`${base}/dc/#w=${dated.p.work}`); await page.waitForSelector('#sheet:not([hidden]) .pm'); await page.waitForTimeout(300);
    check('دي سي: نافذة العمل القادم فيها عدّاده الحي أيضاً', await page.evaluate(d => !!document.querySelector(`#sheet .pm[data-until="${d}"] .ck .dg`), dated.w.date));
    await page.goto(`${base}/dc/#w=${tba.p.work}`); await page.waitForSelector('#sheet:not([hidden]) .pm'); await page.waitForTimeout(300);
    check('دي سي: نافذة عمل بلا موعد ولا بوستر: «قريباً» وملصق تشويقي', await page.evaluate(() => !!document.querySelector('#sheet .pm.tba') && !!document.querySelector('#sheet .dw-top .tz .tz-l')));
    await page.goto(`${base}/dc/`); await page.waitForSelector('.card'); await page.evaluate(() => document.querySelector('[data-act="view"][data-view="timeline"]').click()); await page.waitForTimeout(600);
    const noPoster = up.filter(x => !x.w.poster).map(x => `t-${x.p.universe}-${x.p.work}`);
    check('دي سي: في الخط الزمني، العمل بلا بوستر بملصق مصغّر', await page.evaluate(l => l.every(id => document.querySelector(`#${id} .thumb.tz .tz-l`)), noPoster), noPoster);
  }
  check(`${door}: بلا أخطاء برمجية`, !errs.length, errs);
  await ctx.close();
}

// ---------- الأفلام: كل فيلم لم يصدر في تذكرته ونافذته ----------
{ console.log('== films');
  const films = J('films/data/films.json').films, un = films.filter(f => f.kind === 'movie' && soon(f)), tvNext = films.filter(f => f.kind === 'tv' && f.next?.date >= TODAY);
  const { ctx, page, errs } = await open(1280, 900, false);
  await page.goto(`${base}/films/`); await page.waitForSelector('.tk'); await page.waitForTimeout(400);
  // وحلقة موعدها اليوم (أو غداً بتوقيت الصفحة) لافتتها «تُعرض اليوم» بلا خانات عدّ
  const EDGE = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const bad = await page.evaluate(([list, edge]) => list.filter(({ id, date, poster }) => { const t = document.getElementById('f-' + id), mq = t?.querySelector('.poster .mq');
    return !(date ? mq?.matches(`[data-until="${date}"]`) && (mq.querySelectorAll('.ck .dg').length === 4 || date <= edge && !!mq.querySelector('.ck .ck-now')) : mq?.matches('.tba') && mq.querySelector('b').textContent === 'قريباً') || (!poster && !t.querySelector('.poster .slate .sl-t')); }).map(x => x.id),
    [[...un, ...tvNext].map(f => ({ id: f.id, date: f.kind === 'tv' ? f.next.date : f.date, poster: !!f.poster })), EDGE]);
  check(`الأفلام: كل فيلم لم يصدر (${un.length}) وكل حلقة قادمة (${tvNext.length}) بلافتة عدّ أو «قريباً»، وما لا بوستر له لوح تصوير`, !bad.length, bad);
  check('الأفلام: لا لافتة على فيلم صدر', await page.evaluate(ids => ids.every(id => !document.querySelector(`#f-${id} .mq`)), films.filter(f => f.kind === 'movie' && !soon(f)).slice(0, 80).map(f => f.id)));
  const dated = un.find(f => f.date), tba = un.find(f => !f.date);
  for (const [f, label] of [[dated, 'بموعد'], [tba, 'بلا موعد']]) { if (!f) continue;
    await page.evaluate(id => { location.hash = '#' + id; }, f.id); await page.waitForSelector('#sheet[open] .leader'); await page.waitForTimeout(300);
    check(`الأفلام: نافذة فيلم لم يصدر ${label}: شريط العدّ ${f.date ? 'بالأيام في وسطه وعقرب يدور' : 'وعلامة استفهام في وسطه'}`, await page.evaluate(d => { const l = document.querySelector('#sheet .leader'), sw = l.querySelector('.ld-sweep');
      return (d ? l.matches(`[data-until="${d}"]`) && !!l.querySelector('.ck-d .dg') && !!l.querySelector('.ck-t') : l.matches('.tba') && l.querySelector('.ld-q')?.textContent === '؟') && getComputedStyle(sw).animationName === 'ld-spin'; }, f.date));
    await page.evaluate(() => history.back()); await page.waitForTimeout(500); }
  check('الأفلام: بلا أخطاء برمجية', !errs.length, errs);
  await ctx.close(); }

// ---------- العدّ نفسه بساعة مصطنعة: الرقم المتغير وحده يتحرك، و«اليوم» حين يحين ----------
{ console.log('== clock');
  const { ctx, page, errs } = await open(1280, 900, false, { timezoneId: 'Asia/Riyadh' });
  await page.clock.install({ time: new Date('2026-11-17T23:59:40+03:00') });
  // فيلم مصطنع موعده منتصف الليل التالي، حتى لا يتعلق الفحص ببيانات تتغير يومياً
  await page.route(/films\/data\/films\.json/, async r => { const res = await r.fetch(), j = await res.json();
    j.films.unshift({ id: 'm9999001', tmdb: 9999001, kind: 'movie', title: 'Clock Test Premiere', date: '2026-11-18', year: 2026, genres: [], poster: null, rating: null, votes: 0, src: 'list', ord: -1 }); return r.fulfill({ response: res, json: j }); });
  await page.goto(`${base}/films/`); await page.waitForSelector('#f-m9999001 .mq .ck');
  // الساعة تُوقف قبل منتصف الليل بست ثوانٍ، ثم تُقدَّم ثانية ثانية
  await page.clock.pauseAt(new Date('2026-11-17T23:59:54+03:00')); await page.clock.runFor(1000); await page.waitForTimeout(50);
  const read = () => page.evaluate(() => [...document.querySelectorAll('#f-m9999001 .ck .dg')].map(d => d.textContent));
  const r0 = await read(); await page.evaluate(() => document.querySelectorAll('.dg span').forEach(x => x.getAnimations().forEach(a => a.finish()))); await page.clock.runFor(1000); await page.waitForTimeout(50);
  const anim = await page.evaluate(() => { const s = [...document.querySelectorAll('#f-m9999001 .ck-t .dg')].pop().children; return [s[0].getAnimations().length, s[1].getAnimations().length]; });
  const r1 = await read();
  check('العدّ: يتحرك كل ثانية، والأيام مخفية حين يبقى أقل من يوم', +r0[3] - +r1[3] === 1 && +r1[3] <= 5 && r0[2] === '00' && r0[1] === '00' && await page.evaluate(() => document.querySelector('#f-m9999001 .ck-d').hidden), [r0, r1]);
  check('العدّ: الرقم الذي تغيّر وحده يصعد مكانه (والذي لم يتغير ثابت)', anim[0] === 0 && anim[1] === 1, anim);
  await page.clock.runFor(6000); await page.waitForTimeout(50);
  check('العدّ: حين يحين الموعد يكتب «يُعرض اليوم»', (await page.textContent('#f-m9999001 .mq .ck')).trim() === 'يُعرض اليوم');
  check('clock: بلا أخطاء برمجية', !errs.length, errs);
  await ctx.close(); }

// ---------- الصفحة الرئيسية: قاعة البوابات ----------
// «مستقيمة تواجهك»: مصفوفة التحويل قريبة من الهوية (يبقى كسر عشري صغير من خط زمن التمرير)
const facing = t => { if (t === 'none') return true; const v = (t.match(/\(([^)]+)\)/)?.[1] || '').split(',').map(Number);
  return v.length === 6 ? Math.abs(v[0] - 1) < .01 && Math.abs(v[1]) < .01 && Math.abs(v[4]) < 1.5 : v.length === 16 && Math.abs(v[0] - 1) < .01 && Math.abs(v[2]) < .01 && Math.abs(v[12]) < 1.5; };
// زاوية الميل حول المحور الرأسي (بالدرجات) من مصفوفة rotateY
const rotY = t => { const v = (t.match(/\(([^)]+)\)/)?.[1] || '').split(',').map(Number); return v.length === 16 ? -Math.asin(v[2]) * 180 / Math.PI : 0; };
// الشاشات العريضة: الثلاث في قوس وأسطرها مصطفة. الأضيق: قاعة تُمرَّر، البوابة في الوسط كبيرة تواجهك وجاراها مائلان ومعتمان،
// والضغط على بوابة جانبية يأتي بها إلى الوسط، وعلى التي في الوسط يدخلها. والإطار واحد للثلاث، بلا ظل مائل يميز إحداها
for (const [name, w, h, mobile] of [['desktop', 1440, 900, false], ['fold-main', 707, 823, true], ['fold-landscape', 823, 707, true], ['fold-cover', 369, 905, true]]) {
  console.log(`== hub ${name}`);
  const { ctx, page, errs } = await open(w, h, mobile);
  await page.goto(`${base}/`); await page.waitForTimeout(900);
  const d = await page.evaluate(() => { const doors = [...document.querySelectorAll('.door')], cs = doors.map(x => getComputedStyle(x)), hall = document.getElementById('doors'), hc = (r => r.left + r.width / 2)(hall.getBoundingClientRect());
    return { size: doors.map(x => [x.offsetWidth, x.offsetHeight]), radius: cs.map(c => c.borderTopLeftRadius), border: cs.map(c => c.borderTopStyle + ' ' + c.borderTopWidth),
      slab: cs.some(c => /(-?[1-9]\d*px) (-?[1-9]\d*px) 0px/.test(c.boxShadow)), frame: doors.map(x => getComputedStyle(x, '::before').inset), reflect: cs.every(c => /below/.test(c.webkitBoxReflect || '')),
      rows: doors.map(x => ['strong', 'bdi', '.say', '.stat'].map(s => x.querySelector(s).getBoundingClientRect()).map((r, i) => Math.round(i ? r.top : r.bottom))), sw: document.documentElement.scrollWidth, iw: innerWidth,
      here: doors.filter(x => x.hasAttribute('data-here')).map(x => x.dataset.guide), off: doors.map(x => Math.round((r => r.left + r.width / 2)(x.parentElement.getBoundingClientRect()) - hc)),
      flat: doors.map(x => getComputedStyle(x).transform), nav: [...document.querySelectorAll('.hall-nav button')].filter(b => b.offsetParent).map(b => b.getAttribute('aria-current')),
      dcTitle: document.querySelector('.door.dc strong').textContent.includes('دي سي'), dcBg: cs[0].getPropertyValue('--bg').trim(),
      dcGrade: getComputedStyle(document.querySelector('.door.dc .art img') || document.body).filter, reflectAny: cs.some(c => /below/.test(c.webkitBoxReflect || '')),
      floor: [...document.querySelectorAll('.slot')].map(s => getComputedStyle(s, '::after')).every(a => a.content !== 'none' && /radial-gradient/.test(a.backgroundImage)),
      title: document.querySelector('.hub-top h1').textContent.trim(), font: getComputedStyle(document.querySelector('.hub-top h1')).fontFamily, fontOk: document.fonts.check('40px Inscribe', 'بوابات'),
      tag: document.querySelector('.hub-top p').textContent.trim() }; });
  check(`${name}: البوابات بحجم واحد وإطار واحد وإطار داخلي على البعد نفسه، ولها على الأرض ${w >= 1024 ? 'انعكاس' : 'ضوء ينسكب (لا انعكاس يُعاد رسمه مع الدوران)'}`, new Set(d.size.map(String)).size === 1 && new Set(d.radius).size === 1 && new Set(d.border).size === 1 && new Set(d.frame).size === 1 && (w >= 1024 ? d.reflect : !d.reflectAny && d.floor), d);
  check(`${name}: لا ظل مائل يميز بوابة عن غيرها، وبوابة دي سي سوداء وغلافها بألوانه (بلا رمادي)`, !d.slab && /^#0[0-9a-f]0[0-9a-f]0[0-9a-f]$/i.test(d.dcBg) && !/grayscale/.test(d.dcGrade), d);
  check(`${name}: فوق البوابات نقشها «بوابات العوالم» بخطه، وتحته «لكل عالمٍ بوابة، ولكل حكايةٍ ترتيبها.»`, d.title === 'بوابات العوالم' && /Inscribe/.test(d.font) && d.fontOk && d.tag === 'لكل عالمٍ بوابة، ولكل حكايةٍ ترتيبها.', d);
  check(`${name}: «دي سي» لا تنقسم على سطرين، وبلا تمدد أفقي`, d.dcTitle && d.sw <= d.iw, d);
  // على الشاشات العريضة كل بوابة بغلافها الطولي بحضوره كاملاً؛ وعلى الأضيق صورتها العادية
  await page.waitForTimeout(900);
  const art = await page.evaluate(() => [...document.querySelectorAll('.door')].map(x => { const i = x.querySelector('.art img'); return { g: x.dataset.guide, poster: x.hasAttribute('data-poster'), src: i?.src || '', op: i ? getComputedStyle(i).opacity : '', filter: i ? getComputedStyle(i).filter : '' }; }));
  if (w >= 1024) check(`${name}: كل بوابة بغلافها الطولي بدقته الأصلية (دي سي وFate وأفلامي و«دراماتي» من TMDB، وألعابي لوحة Tekken 8 بدقة 4K)، والثلاث بحضورها كاملاً بلا تعتيم ولا مرشحات`,
    art.every(a => a.poster) && /original\/mhOo2k/.test(art[0].src) && /original\/zhYu1P/.test(art[1].src) && /\/t\/p\/original\//.test(art[2].src) && /original\/xWRahw/.test(art[3].src) && /original\/lRPLNk/.test(art[4].src) && /store-images\.s-microsoft\.com\/.*w=2880/.test(art[5].src)
    && art.slice(1).every(a => a.op === '1' && a.filter === 'none'), art);
  else check(`${name}: على الأضيق كل بوابة بصورتها العادية، لا غلاف الشاشات العريضة («دراماتي» خلفيتها المسمّاة: غابة Kingdom الزرقاء)`, art.every(a => !a.poster) && /images\.igdb\.com\/.*ar5zhb/.test(art[5].src) && /i9ozkk/.test(art[4].src) && !/pgsHTHQ|xWRahw|mhOo2k|zhYu1P|lRPLNk|s-microsoft/.test(art.map(a => a.src).join()), art);
  // الجاران مائلان قليلاً في القوس فيُسقَط موضع أسطرهما بفارق بكسلات قليلة
  // ست بوابات (E116): لا وسطى، فالقوس متناظر: كل بوابة وقرينتها في الطرف الآخر بالميل نفسه، والأقرب إلى الوسط أقلها ميلاً
  if (w >= 1024) check(`${name}: البوابات الست ظاهرة في قوس متناظر يواجهك (الطرفان أكثر ميلاً من جاريهما)، وأسطرها مصطفة (العنوان، اسمه الإنجليزي، الوصف، العدد)`, d.flat.length === 6 && [0, 1, 2, 3].every(i => Math.max(...d.rows.map(r => r[i])) - Math.min(...d.rows.map(r => r[i])) <= 4)
    && (a => a[0] < a[1] && a[1] < a[2] && a[2] < 0 && 0 < a[3] && a[3] < a[4] && a[4] < a[5] && [0, 1, 2].every(i => Math.abs(a[i] + a[5 - i]) < .5))(d.flat.map(rotY)) && !d.nav.length, { ...d, angles: d.flat.map(rotY) });
  else {
    check(`${name}: القاعة تبدأ بالبوابة الوسطى كبيرة تواجهك وجاراها مائلان على الجانبين`, d.here.join() === 'anime' && Math.abs(d.off[2]) <= 2 && d.off[0] > d.off[1] && d.off[1] > 0 && d.off[3] < 0 && d.off[4] < d.off[3] && d.off[5] < d.off[4] && facing(d.flat[2]) && !facing(d.flat[1]) && !facing(d.flat[3]) && d.nav.join() === 'false,false,true,false,false,false', d);
    // ما يتحرك في القاعة: transform وopacity فقط (يحرّكه كرت الشاشة دون إعادة رسم)، بلا تمويه، وحركة الجارين ساكنة حتى يصلا الوسط
    const fx = await page.evaluate(() => { const ok = new Set(['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity', 'translate', 'rotate', 'scale']);
      const anims = document.getAnimations().filter(a => a.effect?.target?.closest?.('.doors'));
      const props = [...new Set(anims.flatMap(a => a.effect.getKeyframes().flatMap(k => Object.keys(k))))].filter(p => !ok.has(p));
      const amb = anims.filter(a => a instanceof CSSAnimation && a.effect.target.closest('.door') && !/^hall/.test(a.animationName));
      const here = t => t.closest('.door').hasAttribute('data-here');
      const blur = [...document.querySelectorAll('.doors *')].some(e => [getComputedStyle(e), getComputedStyle(e, '::before'), getComputedStyle(e, '::after')].some(c => /blur/.test(c.filter)));
      const rain = [...document.querySelectorAll('.door.dc .art b')];
      return { props, n: anims.length, side: [...new Set(amb.filter(a => !here(a.effect.target)).map(a => a.playState))], mid: [...new Set(amb.filter(a => here(a.effect.target)).map(a => a.playState))], blur,
        rain: rain.map(b => [/svg/.test(getComputedStyle(b).backgroundImage), b.getAnimations()[0]?.effect.getKeyframes().at(-1)?.transform, getComputedStyle(b).backgroundSize]), skew: getComputedStyle(document.querySelector('.door.dc .art i')).transform };
    });
    check(`${name}: كل ما يتحرك في القاعة transform وopacity فقط، وبلا تمويه`, fx.n > 20 && !fx.props.length && !fx.blur, fx);
    // الجاران لوحة واحدة تُرسم مرة: زينة عالمهما ثابتة بلا حركة، فلا يرسم كرت الشاشة أثناء السحب كل بوابة مائلة في صفحة جانبية ثم يقصها
    check(`${name}: زينة البوابتين الجانبيتين ثابتة بلا حركة، والتي في الوسط تتحرك`, !fx.side.length && fx.mid.join() === 'running', fx);
    const flat = await page.evaluate(() => { const g = document.querySelector('.door.games');
      return { wc: [...document.querySelectorAll('.door')].filter(x => getComputedStyle(x.querySelector('.art')).willChange === 'transform').map(x => x.dataset.guide),
        floor: /svg/.test(getComputedStyle(g.querySelector('.motif')).backgroundImage), grid: getComputedStyle(g.querySelector('.motif>i')).visibility,
        dim: [...document.querySelectorAll('.slot')].map(x => getComputedStyle(x, '::before').content !== 'none'), inner: [...document.querySelectorAll('.door')].some(x => getComputedStyle(x, '::after').content !== 'none') }; });
    check(`${name}: الجاران بلا طبقات داخلهما: طبقة الصورة المستقلة للتي في الوسط وحدها، وأرضية ألعابي على الجار مرسومة سلفاً، والعتمة طبقة شقيقة للبوابة لا ابنة تحت قصها`,
      flat.wc.join() === 'anime' && flat.floor && flat.grid === 'hidden' && flat.dim.every(Boolean) && !flat.inner, flat);
    // النقش فوق القاعة يأخذ لون البوابة التي أمامك (أنمياتي وردي الغسق)
    const lit = () => page.evaluate(() => [document.body.dataset.here, getComputedStyle(document.body).getPropertyValue('--lit').trim()]);
    await page.waitForTimeout(900); const l0 = await lit();
    check(`${name}: لون النقش من البوابة التي أمامك`, l0[0] === 'anime' && /255, 143, 163|#ff8fa3/i.test(l0[1]), l0);
    // عتبة البوابات (E107): أزرار التنقل فوق الأبواب لا تحتها، كل اسم بخط بابه ولونه، والمعين تحت البوابة التي أمامك، وما يتحرك فيها transform وopacity
    const hn = await page.evaluate(() => { const n = document.querySelector('.hall-nav'), r = n.getBoundingClientRect(), doors = document.getElementById('doors').getBoundingClientRect(), bs = [...n.querySelectorAll('button')];
      const mk = n.querySelector('.hn-mark').getBoundingClientRect(), cur = n.querySelector('[aria-current=true]'), cr = cur?.getBoundingClientRect(), ok = new Set(['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity', 'translate', 'rotate', 'scale']);
      return { above: r.bottom <= doors.top + 1 && r.top > 0, cur: cur?.dataset.to, mark: cr ? Math.abs((mk.left + mk.width / 2) - (cr.left + cr.width / 2)) : 99, sizes: bs.map(b => [Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)]),
        fonts: bs.map(b => getComputedStyle(b).fontFamily.split(',')[0].replace(/"/g, '').trim()).join(), inside: bs.every(b => { const q = b.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth; }),
        lit: cur ? [getComputedStyle(cur.querySelector('b')).opacity, getComputedStyle(cur).getPropertyValue('--c').trim()] : null,
        props: [...new Set(n.getAnimations({ subtree: true }).flatMap(a => a.effect.getKeyframes().flatMap(k => Object.keys(k))))].filter(p => !ok.has(p)), lintel: getComputedStyle(document.querySelector('.hub-top .lintel')).display }; });
    check(`${name}: أسماء البوابات فوق الأبواب (العتبة نزلت فوق المداخل)، كلٌّ بخط بابه، وكلها في الشاشة وبحجم يُلمس`, hn.above && hn.fonts === 'Lalezar,Changa,Marhey,Kufi,Dramati,Handjet' && hn.inside && hn.sizes.every(([w, h]) => w >= 52 && h >= 44) && hn.lintel === 'none', hn);   // ستة أسماء (E116): أعرض من مساحة لمس الإصبع (44) وإن ضاق كلٌّ عن 60
    check(`${name}: اسم البوابة التي أمامك مشتعل بلونها، والمعين تحته، وما يتحرك فيها transform وopacity وحدهما`, hn.cur === 'anime' && hn.mark <= 2 && hn.lit?.[0] === '1' && /ff8fa3/i.test(hn.lit[1]) && !hn.props.length, hn);
    // الجارة قد يخرج أكثرها عن الشاشة الضيقة، فيُضغط على ما يظهر منها
    const tapDoor = async g => { const b = await page.locator(`.door.${g}`).boundingBox(); const x = Math.min(w - 6, Math.max(6, b.x + b.width * .5)); if (mobile) await page.touchscreen.tap(x, b.y + b.height * .5); else await page.mouse.click(x, b.y + b.height * .5); };
    await tapDoor('marvel'); await page.waitForTimeout(1100);
    const mv = await page.evaluate(() => ({ url: location.pathname, here: document.querySelector('.door[data-here]')?.dataset.guide, t: getComputedStyle(document.querySelector('.door.marvel')).transform,
      pages: [...document.querySelectorAll('.door.marvel .fx>i')].map(i => i.getAnimations()[0]?.playState), flip: [...document.querySelectorAll('.door.marvel .fx>i')].some(i => /flip/.test(i.getAnimations()[0]?.animationName || '')) }));
    const lm = await lit();
    check(`${name}: الضغط على مارفل (الجارة) يأتي بها إلى الوسط، فتتحرك هالة سحر دوم وموجة قوته وشرره (لا صفحات تُقلب، E100)، ويحمرّ النقش بلونها`, mv.url === '/' && mv.here === 'marvel' && facing(mv.t) && mv.pages.length === 3 && mv.pages.every(x => x === 'running') && !mv.flip && lm[0] === 'marvel' && /255, 51, 71|#ff3347/i.test(lm[1]), { mv, lm });
    await tapDoor('dc'); await page.waitForTimeout(1100);
    const after = await page.evaluate(() => ({ url: location.pathname, here: document.querySelector('.door[data-here]')?.dataset.guide, t: getComputedStyle(document.querySelector('.door.dc')).transform }));
    check(`${name}: الضغط على البوابة الجانبية يأتي بها إلى الوسط ولا يدخلها`, after.url === '/' && after.here === 'dc' && facing(after.t), after);
    // ومطرها يبدأ حين تستقر في الوسط
    const rain = await page.evaluate(() => [...document.querySelectorAll('.door.dc .art b')].map(b => [/svg/.test(getComputedStyle(b).backgroundImage), b.getAnimations()[0]?.effect.getKeyframes().at(-1)?.transform, getComputedStyle(b).backgroundSize, b.getAnimations()[0]?.playState]));
    check(`${name}: مطر دي سي خفيف: طبقتان من نسيج خيوط، كل طبقة تنزل مسافة تكرار نسيجها، مائلة كمطر الغلاف`, rain.length === 2 && rain.every(([svg, t, bs, st]) => svg && t === `translateY(${parseInt(bs.split(' ')[1])}px)` && st === 'running') && /^matrix\(1, 0, -0\.2/.test(fx.skew), { rain, skew: fx.skew });
    await page.waitForTimeout(900); const l1 = await lit();
    check(`${name}: وحين تصل دي سي إلى الوسط يحمرّ النقش معها`, l1[0] === 'dc' && /255, 90, 76|#ff5a4c/i.test(l1[1]), l1);
    await tapDoor('dc'); await page.waitForURL(/\/dc\/$/, { timeout: 4000 }).catch(() => {});
    check(`${name}: والضغط على التي في الوسط يدخلها`, /\/dc\/$/.test(page.url()), page.url());
  }
  check(`hub ${name}: بلا أخطاء برمجية`, !errs.length, errs);
  await ctx.close(); }

// إن تعذّر غلاف الشاشات العريضة رجعت البوابة إلى صورتها العادية بهيئتها العادية
{ console.log('== hub poster fallback');
  const { ctx, page, errs } = await open(1440, 900, false);
  await page.route(/store-images\.s-microsoft\.com/, r => r.abort());
  await page.goto(`${base}/`); await page.waitForTimeout(1500);
  const g = await page.evaluate(() => { const x = document.querySelector('.door.games'), i = x.querySelector('.art img'); return { poster: x.hasAttribute('data-poster'), src: i?.src, in: i?.classList.contains('in'), full: !!i && i.offsetHeight === x.querySelector('.art').offsetHeight }; });
  check('ألعابي: إن تعذّرت لوحة Tekken 8 بدقة 4K رجعت إلى لوحة IGDB بهيئة البوابة العادية', !g.poster && /images\.igdb\.com\/.*ar5zhb/.test(g.src) && g.in && g.full, g);
  check('hub poster fallback: بلا أخطاء برمجية', !errs.length, errs);
  await ctx.close(); }

// ---------- الكمبيوتر: البوستر يميل مع المؤشر ويُضغط ----------
{ console.log('== mouse');
  const { ctx, page, errs } = await open(1440, 900, false);
  await page.goto(`${base}/films/`); await page.waitForSelector('.tk .poster img'); await page.waitForTimeout(400);
  const sel = '.tk .poster[data-zoom-pinch]', b = await page.locator(sel).nth(2).boundingBox(), v = k => page.evaluate(([s, k]) => document.querySelectorAll(s)[2].style.getPropertyValue('--pz-' + k), [sel, k]);
  await page.mouse.move(b.x + b.width * .9, b.y + b.height * .1, { steps: 6 }); await page.waitForTimeout(700);
  const on = await page.evaluate(s => { const t = document.querySelectorAll(s)[2]; return { c: t.classList.contains('pz-t'), tr: getComputedStyle(t.querySelector('img')).transform, glare: +getComputedStyle(t, '::before').opacity }; }, sel);
  check('المؤشر فوق البوستر: يميل نحو موضعه ويمر عليه الضوء (ولا يغلبه تكبير التذكرة القديم)', on.c && +await v('k') > .9 && +await v('x') > .5 && +await v('y') < -.5 && /^matrix3d/.test(on.tr) && on.glare > .3, on);
  await page.mouse.down(); await page.waitForTimeout(250); const p1 = +await v('p'); await page.mouse.up(); await page.waitForTimeout(400);
  check('الضغط على البوستر يدفعه للداخل، ويعود حين يُرفع الزر', p1 > .7 && +await v('p') < .3, p1);
  await page.waitForTimeout(300); if (await page.evaluate(() => document.querySelector('#sheet')?.open)) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
  await page.mouse.move(8, 400, { steps: 4 }); await page.waitForTimeout(1200);
  check('مغادرة المؤشر تعيده مستوياً بنعومة ثم يُزال الميلان', await page.evaluate(s => !document.querySelectorAll(s)[2].classList.contains('pz-t'), sel));
  check('mouse: بلا أخطاء برمجية', !errs.length, errs);
  await ctx.close(); }

// ---------- البحث المتسامح: الاقتراحات أثناء الكتابة في «أضف فيلماً»، و«هل تقصد» في بحث القائمة ودي سي ----------
// فهرس عناوين مصغّر بدل الملف الأسبوعي، والخادم مُحاكى (اقتراحات TMDB لما ليس في الفهرس، ثم البحث بعد الاختيار)
const TITLES = { built: new Date().toISOString(), items: [[245891, 0, 2014, 90, 'John Wick', 'جون ويك'], [324552, 0, 2017, 85, 'John Wick: Chapter 2'], [157336, 0, 2014, 95, 'Interstellar', 'بين النجوم'],
  [155, 0, 2008, 96, 'The Dark Knight', 'فارس الظلام'], [278, 0, 1994, 96, 'The Shawshank Redemption'], [872585, 0, 2023, 88, 'Oppenheimer', 'أوبنهايمر'], [1396, 1, 2008, 95, 'Breaking Bad']] };
for (const [name, w, h, mobile] of [['cover', 369, 905, true], ['desktop', 1440, 900, false]]) {
  console.log(`== search ${name}`);
  const { ctx, page, errs } = await open(w, h, mobile), asked = [];
  await page.route('**/films/data/titles.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(TITLES) }));
  await page.route('**/api/add-film', async r => { const b = r.request().postDataJSON(); asked.push(b.action + ':' + (b.q || b.tmdb));
    if (b.action === 'suggest') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ items: b.q.includes('مغمور') ? [{ tmdb: 999001, kind: 'movie', title: 'A Quiet Obscure Film', year: 2025 }] : [] }) });
    if (b.action === 'search') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ parsed: { title: b.q.replace(/ \d{4}$/, ''), year: +(b.q.match(/\d{4}$/) || [])[0] || null }, sure: true,
      candidates: /intersteller/i.test(b.q) ? [] : [{ tmdb: 157336, kind: 'movie', title: 'Interstellar', year: 2014, poster: null }] }) });
    return r.fulfill({ status: 404, body: '{}' }); });
  await page.addInitScript(() => { try { localStorage.setItem('filmsg.pass', 'test'); } catch {} });
  await page.goto(`${base}/films/`); await page.waitForSelector('#grid [id^=f-]');
  await page.click('[data-act=add]'); await page.waitForSelector('#add[open]');
  const sug = async q => { await page.fill('#add-q', ''); await page.type('#add-q', q, { delay: 15 }); await page.waitForTimeout(450);
    return page.evaluate(() => ({ open: !document.getElementById('add-sug').hidden, exp: document.getElementById('add-q').getAttribute('aria-expanded'),
      items: [...document.querySelectorAll('#add-sug li')].map(li => ({ t: li.querySelector('b').textContent, meant: li.classList.contains('meant'), ar: li.querySelector('bdi')?.textContent || '', srv: li.classList.contains('srv') })) })); };
  const a1 = await sug('جون ويك');
  check(`${name}: «جون ويك» بالعربي يقترح John Wick مباشرة قبل Enter (بلا «هل تقصد» لأنه اسمه العربي)`, a1.open && a1.exp === 'true' && a1.items[0]?.t === 'John Wick' && !a1.items[0].meant && a1.items[0].ar === 'جون ويك' && a1.items.some(x => x.t === 'John Wick: Chapter 2'), a1);
  const a2 = await sug('intersteller');
  check(`${name}: الإملاء الخاطئ «intersteller» يقترح «هل تقصد: Interstellar»`, a2.items[0]?.t === 'Interstellar' && a2.items[0].meant, a2);
  const a3 = await sug('انترستلر');
  check(`${name}: نطقه بالحروف العربية «انترستلر» يقترحه أيضاً`, a3.items[0]?.t === 'Interstellar' && a3.items[0].meant, a3);
  const a4 = await sug('the dark kn');
  check(`${name}: الاسم الناقص «the dark kn» يكفي`, a4.items[0]?.t === 'The Dark Knight' && !a4.items[0].meant, a4);
  const a5 = await sug('فيلم مغمور');
  check(`${name}: ما ليس في الفهرس يأتي من بحث TMDB نفسه عبر الخادم، تحت الاقتراحات`, a5.items.some(x => x.t === 'A Quiet Obscure Film') && asked.includes('suggest:فيلم مغمور'), { a5, asked });
  // اختيار اقتراح بالأسهم وEnter يكتب اسمه وسنته ويبحث عنه
  await sug('jon wik'); await page.keyboard.press('ArrowDown');
  const act = await page.evaluate(() => [document.getElementById('add-q').getAttribute('aria-activedescendant'), document.querySelector('#add-sug li[aria-selected=true] b')?.textContent]);
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ v: document.getElementById('add-q').value, open: !document.getElementById('add-sug').hidden, cands: document.querySelectorAll('#cands .cand').length }));
  check(`${name}: الأسهم تتنقل في الاقتراحات وEnter يختار («jon wik» ← John Wick 2014) ويبحث`, act[0] === 'sg-0' && act[1] === 'John Wick' && after.v === 'John Wick 2014' && !after.open && asked.includes('search:John Wick 2014') && after.cands === 1, { act, after, asked });
  // البحث بعد Enter بلا نتيجة: «هل تقصد» من الفهرس، والضغط عليه يبحث عنه
  await page.fill('#add-q', 'intersteller'); await page.evaluate(() => document.getElementById('add-form').requestSubmit()); await page.waitForTimeout(350);
  const nores = await page.evaluate(() => ({ msg: document.getElementById('add-msg').textContent, b: document.querySelector('#add-msg [data-act=meant-add]')?.dataset.q }));
  check(`${name}: إن لم يجد البحث شيئاً يقول «هل تقصد Interstellar (2014)؟»`, /هل تقصد/.test(nores.msg) && nores.b === 'Interstellar 2014', nores);
  await page.click('#add-msg [data-act=meant-add]'); await page.waitForTimeout(300);
  check(`${name}: والضغط عليه يبحث عنه`, asked.includes('search:Interstellar 2014') && await page.$$eval('#cands .cand', x => x.length) === 1, asked);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // بحث القائمة: الإملاء الخاطئ والعربي يجدان الفيلم، و«هل تقصد» يضبط البحث
  const list = async q => { await page.fill('#q', q); await page.waitForTimeout(400); return page.evaluate(() => ({ shown: [...document.querySelectorAll('#grid [id^=f-]')].filter(e => !e.hidden).map(e => e.id), meant: document.querySelector('#count [data-act=meant]')?.dataset.q || null })); };
  const l1 = await list('balerina'), l2 = await list('بالرينا'), l3 = await list('ballerina');
  // «بالرينا» يجده مباشرة إن كان للفيلم اسم عربي يطابقه، وإلا بـ«هل تقصد» (القائمة تتغير بما يُضاف إليها)
  const FT = id => (J('films/data/films.json').films.find(f => f.id === id.slice(2)) || {}).title, isB = l => l.shown.some(id => FT(id) === 'Ballerina');
  check(`${name}: بحث القائمة: «balerina» و«بالرينا» يجدان Ballerina (بـ«هل تقصد» أو مباشرة)، والاسم الصحيح يجده بلا سؤال`, l1.meant === 'Ballerina' && l1.shown.length >= 1 && (l2.meant === 'Ballerina' || isB(l2)) && l3.meant === null && isB(l3), { l1, l2, l3 });
  await list('balerina'); await page.click('#count [data-act=meant]'); await page.waitForTimeout(400);
  check(`${name}: الضغط على «هل تقصد» يكتب الاسم الصحيح في البحث`, await page.inputValue('#q') === 'Ballerina' && !await page.$('#count [data-act=meant]'), await page.inputValue('#q'));
  // دي سي: نفس الشيء في البطاقات والفهرس
  await page.goto(`${base}/dc/`); await page.waitForSelector('#main .card');
  await page.fill('#q', 'supermn'); await page.waitForTimeout(500);
  const dc = await page.evaluate(() => ({ bar: document.querySelector('.meant-bar [data-act=meant]')?.dataset.q, cards: document.querySelectorAll('#main .card').length, empty: !!document.querySelector('#main .empty') }));
  check(`${name}: دي سي: «supermn» يُظهر أعمال سوبرمان مع «هل تقصد Superman»`, dc.bar === 'Superman' && dc.cards > 0 && !dc.empty, dc);
  await page.click('.meant-bar [data-act=meant]'); await page.waitForTimeout(400);
  check(`${name}: دي سي: الضغط عليه يصحح البحث`, await page.inputValue('#q') === 'Superman' && !await page.$('.meant-bar'), await page.inputValue('#q'));
  check(`search ${name}: بلا أخطاء برمجية`, !errs.length, errs);
  await ctx.close(); }

// ---------- زر الرجوع في كل عالم: بوابة صغيرة متحركة بهويته، تتسع عند الضغط وتعيدك إلى بوابتها في القاعة ----------
for (const [name, w, h, mobile] of [['cover', 369, 905, true], ['desktop', 1440, 900, false]]) {
  console.log(`== mini portals ${name}`);
  const { ctx, page, errs } = await open(w, h, mobile), look = {};
  for (const g of ['dc', 'anime', 'films', 'drama', 'games']) {
    await page.goto(`${base}/${g}/`); await page.waitForSelector('.top .home .pdoor'); await page.waitForTimeout(500);
    const m = await page.evaluate(() => { const ok = new Set(['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity', 'translate', 'rotate', 'scale']);
      const d = document.querySelector('.top .home .pdoor'), a = d.getAnimations({ subtree: true }), r = document.querySelector('.top .home').getBoundingClientRect(), cs = getComputedStyle(d);
      return { n: a.length, run: a.every(x => x.playState === 'running'), props: [...new Set(a.flatMap(x => x.effect.getKeyframes().flatMap(k => Object.keys(k))))].filter(p => !ok.has(p)),
        box: [Math.round(r.width), Math.round(r.height)], look: [cs.borderTopStyle, cs.borderTopColor, cs.backgroundColor].join(' '),
        house: !!document.querySelector('.top .home svg, .gate svg'), gate: !!document.querySelector('.gate .gate-em .pdoor') }; });
    look[g] = m.look;
    check(`${name} ${g}: زر الرجوع بوابة صغيرة يتحرك ضوؤها (transform وopacity فقط)، ومساحة لمسه كافية، وفي الشريط الثابت مثلها`, m.n >= 2 && m.run && !m.props.length && m.box[0] >= 40 && m.box[1] >= 40 && !m.house && m.gate, m);
    await page.click('.top .home'); await page.waitForTimeout(150);
    const grow = await page.evaluate(() => { const x = document.querySelector('.pexit'); return !!x && x.getAnimations().length === 1; });
    await page.waitForURL(u => new URL(u).pathname === '/', { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(900);
    const back = await page.evaluate(() => ({ path: location.pathname, last: localStorage.getItem('hub.last'), here: document.querySelector('.door[data-here]')?.dataset.guide }));
    check(`${name} ${g}: الضغط يوسّع البوابة الصغيرة حتى تملأ الشاشة ثم يعيدك إلى القاعة${mobile ? '، وبوابة هذا العالم في وسطها' : ''}`, grow && back.path === '/' && back.last === g && (!mobile || back.here === g), { grow, back });
  }
  check(`${name}: لكل عالم بوابته الصغيرة بهويته (إطار ولون مختلفان)`, new Set(Object.values(look)).size === 5, look);
  // دليل Fate يسكن داخل «أنمياتي»: زر رجوعه يعيد إليها (على السلاسل) لا إلى القاعة
  await page.goto(`${base}/fate/`); await page.waitForSelector('.top .home .pdoor');
  const fh = await page.evaluate(() => [document.querySelector('.top .home').getAttribute('href'), document.querySelector('.top .home').textContent.trim(), document.querySelector('.gate').getAttribute('href'), document.querySelector('.top .logo').getAttribute('aria-label')]);
  await page.click('.top .home'); await page.waitForURL(u => new URL(u).pathname === '/anime/', { timeout: 5000 }).catch(() => {}); await page.waitForSelector('#worlds .wc', { timeout: 8000 }).catch(() => {});
  check(`${name}: زر الرجوع في دليل Fate يعيد إلى «أنمياتي» على سلاسلها`, fh.join('|') === '../anime/#worlds|أنمياتي|../anime/#worlds|العودة إلى أنمياتي' && new URL(page.url()).pathname === '/anime/' && await page.evaluate(() => !document.querySelector('#worlds').hidden && !!document.querySelector('#worlds a.fate[href="../fate/"]')), { fh, url: page.url() });
  check(`mini portals ${name}: بلا أخطاء برمجية`, !errs.length, errs);
  await ctx.close(); }

// ---------- مشهد الدخول (E100): لكل بوابة مشهد عالمها، حي بحركات transform وopacity وحدها (تجري والصفحة مشغولة بالرسم)،
// داكن بلا وميض (كانت مارفل شاشة حمراء)، وستارها في الصفحة بقالب القاعة نفسه، ويُرفع بعد أن تُرسم الصفحة تحته ----------
{ console.log('== entrance veils (E100)');
  const { ctx, page, errs } = await open(369, 905, true);
  await page.addInitScript(() => { const g = location.pathname.split('/')[1];
    try { if (['dc', 'marvel', 'anime', 'films', 'drama', 'games', 'fate'].includes(g) && !sessionStorage.getItem('vt.' + g)) { sessionStorage.setItem('vt.' + g, 1); sessionStorage.setItem('portal', JSON.stringify({ g, t: Date.now() })); } } catch {} });
  const DATA = /\/data\/(catalog|base|films|games)\.json/;
  for (const g of ['dc', 'marvel', 'anime', 'films', 'drama', 'games', 'fate']) {
    let release; const gate = new Promise(r => { release = r; }); await page.route(DATA, async r => { await gate; r.continue(); });
    await page.goto(`${base}/${g}/`); await page.waitForTimeout(700);
    const m = await page.evaluate(async () => { const v = document.getElementById('veil'), { veilHTML } = await import('/veil.js?v=__BUILD__'), t = document.createElement('div');
      t.innerHTML = veilHTML(v.dataset.w, v.querySelector('.v-t').textContent, v.querySelector('.v-s').textContent);
      const ok = new Set(['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity', 'translate', 'rotate', 'scale']), a = v.getAnimations({ subtree: true }).filter(x => x.animationName !== 'v-gone');   // v-gone: شبكة أمان تخفيه بعد عشر ثوانٍ لو تعطلت الصفحة
      const lum = c => { const [r, gg, b] = c.match(/[\d.]+/g).slice(0, 3).map(x => +x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * gg + .0722 * b; };
      return { shown: !v.hidden && getComputedStyle(v).display !== 'none', same: t.innerHTML === v.innerHTML, n: a.length, props: [...new Set(a.flatMap(x => x.effect.getKeyframes().flatMap(k => Object.keys(k))))].filter(p => !ok.has(p)),
        dark: +lum(getComputedStyle(v.querySelector('.v-sc')).backgroundColor).toFixed(4), font: getComputedStyle(v.querySelector('.v-t')).fontFamily.split(',')[0] }; });
    release(); await page.waitForFunction(() => !document.getElementById('veil'), null, { timeout: 9000 }).catch(() => {});
    const gone = await page.evaluate(() => !document.getElementById('veil'));
    check(`الدخول إلى ${g}: مشهد عالمه ظاهر من أول رسم وبقالب القاعة نفسه، حي بحركات transform وopacity وحدها، داكن بلا وميض، ويُرفع بعد الرسم`, m.shown && m.same && m.n >= 3 && !m.props.length && m.dark < .02 && gone, { ...m, gone });
    await page.unroute(DATA);
  }
  // القاعة: الباب ينفتح دائرةً فيها مشهد عالمه من الباب نفسه وننتقل وهي تتسع (لا ننتظر انتهاءها)
  await page.goto(`${base}/`); await page.waitForTimeout(900);
  await page.click('.hall-nav button[data-to=marvel]'); await page.waitForTimeout(1500);   // حتى تستقر القاعة على الباب
  { const b = await page.locator('a.door.marvel').boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } await page.waitForTimeout(90);   // لمسة الإصبع نفسها (النقر يمرّر القاعة قبله فيزيح الباب) بلون العالم يكبر من مركز الباب (E102: طبقة صغيرة تُكبَّر بـtransform، لا مشهد يُرسم ولا قصّ يُعاد كل إطار)، وعليه اسم العالم
  const hub = await page.evaluate(() => { const g = document.querySelector('.v-gate'), i = g?.querySelector('.v-iris'), d = document.querySelector('a.door.marvel').getBoundingClientRect(), r = i?.getBoundingClientRect();
    const a = i?.getAnimations() || [], props = [...new Set(a.flatMap(x => x.effect.getKeyframes().flatMap(k => Object.keys(k))))].filter(p => !['offset', 'computedOffset', 'easing', 'composite'].includes(p));
    return { gate: !!g, w: g?.dataset.w, props, fromDoor: !!r && Math.abs(r.left + r.width / 2 - (d.left + d.width / 2)) < 30 && Math.abs(r.top + r.height / 2 - (d.top + d.height / 2)) < 30, title: g?.querySelector('.v-t')?.textContent, n: g?.getAnimations({ subtree: true }).length || 0 }; });
  const t0 = Date.now(); await page.waitForURL(u => new URL(u).pathname === '/marvel/', { timeout: 4000 }).catch(() => {});
  check('القاعة: باب مارفل ينفتح قرصاً بلون عالمه يكبر من مكانه (transform وحده) وعليه اسمه، وننتقل إليه وهو يكبر', hub.gate && hub.w === 'marvel' && hub.fromDoor && hub.props.join() === 'transform' && hub.title === 'دليل عوالم مارفل' && hub.n >= 2 && new URL(page.url()).pathname === '/marvel/', { ...hub, waited: Date.now() - t0 });
  check('entrance veils: بلا أخطاء برمجية', !errs.length, errs);
  await ctx.close(); }

// ---------- تقليل الحركة: لا حركة في العدّ ولا في اللافتة ----------
{ console.log('== reduced-motion');
  const { ctx, page, errs } = await open(369, 905, true, { reducedMotion: 'reduce' });
  await page.goto(`${base}/films/`); await page.waitForSelector('.mq'); await page.waitForTimeout(1300);
  check('تقليل الحركة: الأرقام تتغير بلا حركة، ومصابيح اللافتة ثابتة', await page.evaluate(() => [...document.querySelectorAll('.dg span')].every(s => !s.getAnimations().length) && [...document.querySelectorAll('.mq')].every(m => getComputedStyle(m, '::before').animationName === 'none')));
  await page.goto(`${base}/dc/`); await page.waitForSelector('.pm'); await page.waitForTimeout(1300);
  check('تقليل الحركة: لوحة العدّ بلا ضوء يمر ولا نبض', await page.evaluate(() => [...document.querySelectorAll('.pm')].every(p => getComputedStyle(p, '::after').animationName === 'none') && [...document.querySelectorAll('.dg span')].every(s => !s.getAnimations().length)));
  await page.goto(`${base}/anime/`); await page.waitForSelector('.top .home .pdoor'); await page.waitForTimeout(400);
  const rm = await page.evaluate(() => document.querySelector('.top .home .pdoor').getAnimations({ subtree: true }).length);
  await page.click('.top .home'); const g2 = await page.evaluate(() => !!document.querySelector('.pexit')).catch(() => false);
  await page.waitForURL(u => new URL(u).pathname === '/', { timeout: 3000 }).catch(() => {});
  check('تقليل الحركة: البوابة الصغيرة ساكنة، والضغط ينقلك مباشرة بلا اتساع', !rm && !g2 && new URL(page.url()).pathname === '/', { rm, g2, url: page.url() });
  await page.goto(`${base}/`); await page.waitForTimeout(700);
  check('تقليل الحركة: البوابات مستوية بلا ميل ولا مطر ولا جمر، والنقش بلا ضوء يمر، والتنقل بينها يبقى', await page.evaluate(() => [...document.querySelectorAll('.door')].every(d => getComputedStyle(d).transform === 'none') && !document.getAnimations().length && !!document.querySelector('.door.anime[data-here]')));
  check('تقليل الحركة: البوابات ظاهرة على الجوال، لا عتمة تغطيها حين لا تتحرك القاعة', await page.evaluate(() => [...document.querySelectorAll('.slot')].every(s => { const c = getComputedStyle(s, '::before'); return c.content === 'none' || c.opacity === '0'; })
    && [...document.querySelectorAll('.door')].every(d => { const c = getComputedStyle(d, '::after'); return c.content === 'none' || c.opacity === '0'; })));
  await page.click('.hall-nav button[data-to=dc]').catch(() => {}); await page.waitForTimeout(300);
  await page.click('a.door.dc'); const vg = await page.evaluate(() => !!document.querySelector('.v-gate')).catch(() => false);
  await page.waitForURL(u => new URL(u).pathname === '/dc/', { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(400);
  const vv = await page.evaluate(() => { const v = document.getElementById('veil'); return !v || v.hidden; }).catch(() => false);
  check('تقليل الحركة: باب القاعة ينقلك مباشرة بلا دائرة ولا مشهد', !vg && vv && new URL(page.url()).pathname === '/dc/', { vg, vv, url: page.url() });
  check('reduced-motion: بلا أخطاء برمجية', !errs.length, errs);
  await ctx.close(); }

await browser.close(); server.close();
console.log(fails.length ? `\n❌ فشل ${fails.length}` : '\n✅ كل فحوص الأعمال القادمة نجحت'); process.exit(fails.length ? 1 : 0);
