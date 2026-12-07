// يفحص قاعة المسلسلات في «قائمة أفلامي» (E106): القاعتان والعنوان، وتذكرة الموسم وخرمها، و«حلقتك التالية»، وبطاقة المسلسل وحلقاتها،
// والسجل القديم، والمزامنة مع الخادم (Trakt حلقةً حلقة)، والمقاسات الثلاثة. بيانات الأفلام الحقيقية، ومواسم المسلسلات وحلقاتها مُحاكاة (tests/fixtures/films-tv.mjs).
//   node tests/films-series.test.mjs
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { tvFixture, today } from './fixtures/films-tv.mjs';
import { tvEpisodes, seasonsAired, isAnime } from '../scripts/lib-films.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const siteDir = path.resolve(new URL('../site', import.meta.url).pathname);
const { films, eps } = tvFixture(JSON.parse(fs.readFileSync(path.join(siteDir, 'films/data/films.json'), 'utf8')));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/films/data/films.json') { r.writeHead(200, { 'content-type': MIME['.json'] }); return r.end(JSON.stringify(films)); }
  const m = /^\/films\/data\/episodes\/(t\d+)\.json$/.exec(u); if (m) { if (!eps[m[1]]) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME['.json'] }); return r.end(JSON.stringify(eps[m[1]])); }
  let f = path.join(siteDir, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } let b = fs.readFileSync(f); if (/\.(html|js)$/.test(f)) b = Buffer.from(b.toString('utf8').replaceAll('__BUILD__', 'v1'));
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const fails = [], check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + JSON.stringify(d).slice(0, 700)}`); if (!ok) fails.push(n); };
const svg = (w, h, c) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/></svg>`;
const SIZES = [['desktop', 1280, 900, false], ['fold-main', 687, 840, true], ['fold-cover', 369, 800, true]];
const browser = await chromium.launch();
async function open({ w = 1280, h = 900, touch = false, log = null, hall = 'tv', hash = '', linked = false, api = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch, locale: 'ar-SA' });
  await ctx.route(/image\.tmdb\.org/, r => r.fulfill({ contentType: 'image/svg+xml', body: /\/st-|\/s\d/.test(r.request().url()) ? svg(1280, 720, '#36506b') : svg(342, 513, '#5b3b2b') }));
  await ctx.route(u => !u.href.startsWith(base) && !/image\.tmdb\.org/.test(u.href), r => r.abort());
  if (api) await ctx.route(/\/api\//, api);
  await ctx.addInitScript(([l, hl, ln]) => { try { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    if (l) localStorage.setItem('filmsg.progress', l); if (hl) localStorage.setItem('films.hall', hl);
    if (ln) { localStorage.setItem('filmsg.pass', 'pw'); localStorage.setItem('accounts.on', JSON.stringify({ links: { trakt: { on: true, since: 1, ready: true }, letterboxd: { on: false, ready: true } }, at: Date.now() }));
      localStorage.setItem('accounts.rev', JSON.stringify({ films: { f: 5, s: 7 } })); } } catch {} },   // جهاز زامن من قبل (رقما مراجعته)
    [log ? JSON.stringify(log) : '', hall, linked]);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errs.push(m.text()); });
  await page.goto(`${base}/films/${hash}`); await page.waitForSelector('.tk'); await page.waitForTimeout(600);
  const tap = async s => { const el = page.locator(s).first(); await el.scrollIntoViewIfNeeded(); if (touch) { const b = await el.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } else await el.click(); await page.waitForTimeout(260); };
  const P = () => page.evaluate(() => JSON.parse(localStorage.getItem('filmsg.progress') || '{}'));
  return { ctx, page, errs, tap, P }; }
const range = (s, a, b) => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => [`${s}-${a + i}`, 1]));
const LOG = { films: { t1891: 'next', t41727: 'watched' }, eps: { t225180: range(1, 1, 4), t213562: range(1, 1, 5), t97173: range(1, 1, 6), t157008: { '1-1': 1, '1-3': 1 } }, lw: { t225180: Date.now() - 3600e3, t157008: Date.now() - 7200e3 } };

// ---------- البناء (scripts/lib-films.mjs): مواسم المسلسل وحلقاته من TMDB، وما عُرض من كل موسم (sa)
console.log('== البناء: المواسم والحلقات');
{ const NM = { 0: 'Specials', 1: 'Limited Series', 2: 'BLUE EYE SAMURAI 2', 3: 'Volume 3', 4: 'Season 4', 5: 'Season 5' }, asked = [];
  const tmdb = async (p, q) => { asked.push(p + ' ' + (q.language || ''));
    if (p === '/tv/9') return { id: 9, name: 'Blue Eye Samurai', seasons: [0, 1, 2, 3, 4, 5].map(n => ({ season_number: n, episode_count: n === 5 ? 0 : 2, name: NM[n], poster_path: n === 3 ? '/s3.jpg' : null })) };
    const n = +p.split('/').pop(), ar = q.language === 'ar';
    return { episodes: [1, 2].map(e => ({ episode_number: n === 3 ? e + 10 : e, name: ar ? (e === 1 ? 'البداية' : 'الحلقة ' + e) : 'Ep ' + e, air_date: n === 4 && e === 2 ? '2099-01-01' : n === 0 && e === 2 ? null : `2020-0${e}-01`,
      runtime: 40, still_path: e === 1 ? `/st${n}.jpg` : null, overview: ar ? (e === 1 ? '  ملخص عربي  ' : '') : 'Summary ' + e, vote_average: 7.25, vote_count: e - 1 })) }; };
  const f = await tvEpisodes(tmdb, 9), sa = seasonsAired(f, today), e1 = f.seasons[0].episodes[0], e2 = f.seasons[0].episodes[1];
  check('المواسم بترتيبها والخاصة آخراً، وما لا حلقات له يسقط، ولا يُطلب موسم فارغ', f.id === 't9' && f.seasons.map(x => x.n).join() === '1,2,3,4,0' && !asked.some(a => /season\/5/.test(a)), f.seasons.map(x => x.n));
  check('اسم الموسم إن قال شيئاً وحده («Volume 3» لا «Limited Series» ولا «BLUE EYE SAMURAI 2» ولا «Season 4»)، وصورته', f.seasons.map(x => x.name || '-').join('|') === '-|-|Volume 3|-|-' && f.seasons[2].poster === '/s3.jpg', f.seasons.map(x => x.name));
  check('الحلقة: اسمها العربي إن لم يكن «الحلقة N»، وملخصاها، وصورتها، وتقييمها حين له أصوات', e1.nameAr === 'البداية' && !e2.nameAr && e1.overviewAr === 'ملخص عربي' && e2.overviewAr === null && e1.overviewEn === 'Summary 1' && e1.still === '/st1.jpg' && e1.rating === null && e2.rating === 7.3, [e1, e2]);
  check('sa: لكل موسم حلقاته وما عُرض منها، وأول حلقة إن لم تكن 1، والخاصة خارجها', JSON.stringify(sa) === '[[1,2,2],[2,2,2],[3,2,2,11],[4,2,1]]', sa);
  // E109: الأنمي مكانه «أنمياتي» من أي مصدر، وكل ما سواه هنا: الكرتون الغربي (ولو رُسم في كوريا) والرسوم الكورية والصينية والدراما اليابانية
  const A = (genres, lang, countries) => isAnime({ genres, lang, countries });
  check('الأنمي: Animation لغته الأصلية يابانية، أو في كتالوج «أنمياتي» أياً كانت لغته',
    A([16, 10759], 'ja', ['JP']) && A([16, 878], 'ja', []) && isAnime({ id: 't7', genres: [16], lang: 'en', countries: ['US'] }, new Set(['t7'])) && isAnime({ id: 'm8', genres: [28], lang: 'en' }, new Set(['m8'])), 'isAnime+');
  check('وليس أنمي: Super Mario Bros. وTarzan (اليابان شريك في الإنتاج)، وAvatar وKorra وDevil May Cry (أمريكي رُسم في كوريا أو اليابان)، ورسوم كورية وصينية، ودراما يابانية، ومسلسل بريطاني',
    !A([10751, 35, 12, 14, 16], 'en', ['US', 'JP']) && !A([16, 10751, 12], 'en', ['US', 'JP']) && !A([16, 10759], 'en', ['US', 'KR', 'JP']) && !A([16], 'ko', ['KR']) && !A([16], 'zh', ['CN'])
    && !A([16, 35], 'en', ['US']) && !A([18], 'ja', ['JP']) && !A([18, 80], 'en', ['GB']) && !isAnime({ id: 't7', genres: [16], lang: 'en', countries: ['US'] }, new Set(['t9'])) && !isAnime(null), 'isAnime-'); }

// ---------- القاعتان، وتذكرة الموسم، والخرم
console.log('== القاعتان وتذكرة الموسم');
{ const { page, errs, tap, P, ctx } = await open({ log: LOG, hall: 'grid' });
  let r = await page.evaluate(() => ({ h: document.querySelector('#h1w').textContent, tv: [...document.querySelectorAll('.tk.tv')].filter(e => !e.hidden).length, mv: [...document.querySelectorAll('.tk:not(.tv)')].filter(e => !e.hidden).length, tonight: !document.querySelector('#tonight').hidden, hero: document.querySelector('#nexteps').hidden }));
  check('قاعة الأفلام: أفلامها وحدها، و«اقتراح الليلة»، والعنوان «قائمة أفلامي»', r.h === 'أفلامي' && r.tv === 0 && r.mv > 100 && r.tonight && r.hero, r);
  const t0 = await page.textContent('#tally'); check('وسطر أعدادها لأفلامها وحدها', /^\d+ فيلم/.test(t0) && !/مسلسل/.test(t0), t0);
  let p = await P(); check('سجل قديم: «شاهدته» على مسلسل صار حلقاته المعروضة كلها، وزال حال المسلسل', Object.keys(p.eps.t41727 || {}).length === 38 && !p.films.t41727, p.films);
  await page.fill('#q', 'banshee'); await page.waitForTimeout(400);
  check('البحث في قاعة الأفلام عن مسلسل يقول إنه في قاعة المسلسلات، وزرّه ينقل إليها', /مسلسل يطابقه في قاعة المسلسلات/.test(await page.textContent('#count')), await page.textContent('#count'));
  await tap('#count [data-act=view][data-v=tv]');
  r = await page.evaluate(() => ({ h: document.querySelector('#h1w').textContent, doc: document.title, flip: document.querySelector('.flip').classList.contains('on'), shown: [...document.querySelectorAll('.tk')].filter(e => !e.hidden).map(e => e.id), add: document.querySelector('.add .add-t').textContent, acct: document.querySelector('.lbx-b').textContent, pressed: document.querySelector('[data-act=view][aria-pressed=true]').dataset.v }));
  check('قاعة المسلسلات: «قائمة مسلسلاتي» بكلمة تنقلب، و«أضف مسلسلاً» وحساب Trakt، والبحث نفسه فيها', r.h === 'مسلسلاتي' && r.doc === 'قائمة مسلسلاتي' && r.flip && r.add === 'أضف مسلسلاً' && r.acct === 'Trakt' && r.pressed === 'tv' && r.shown.join() === 'f-t41727', r);
  await page.fill('#q', ''); await page.waitForTimeout(400);
  r = await page.evaluate(() => { const g = id => document.getElementById(id); return { shown: [...document.querySelectorAll('.tk')].filter(e => !e.hidden).map(e => e.id),
    bes: { cls: g('f-t225180').className, holes: [...g('f-t225180').querySelectorAll('.holes i')].map(i => i.className || '-').join(' '), hl: g('f-t225180').querySelector('.hl').textContent, btn: g('f-t225180').querySelector('.seen').getAttribute('aria-label') },
    cl: { cls: g('f-t213562').className, hl: g('f-t213562').querySelector('.hl').textContent, btn: g('f-t213562').querySelector('.seen').dataset.act },
    ldr: [...g('f-t86831').querySelectorAll('.holes i')].map(i => i.className || '-').join(' '), clark: g('f-t157008').querySelector('.tag')?.textContent,
    chips: [...document.querySelectorAll('[data-act=tst]')].map(b => b.textContent.trim()).join('|'), count: document.querySelector('#count').textContent, tally: document.querySelector('#tally').textContent }; });
  check('«لم أكمله»: ما تشاهده أولاً (آخر ما شاهدت أولاً)، ثم ما لحقت عليه، ثم «سأشاهده»، ثم ما لم تبدأه، وما أكملته مخفي', r.shown.slice(0, 4).join() === 'f-t225180,f-t157008,f-t213562,f-t1891' && !r.shown.includes('f-t97173') && !r.shown.includes('f-t41727') && /ما أكملته مخفي \(2\)/.test(r.count), r);
  check('تذكرة الموسم: ثقوب الموسم الجاري، المخروم أولاً ثم التالية ثم الباقية، وسطر التقدم، وزر الخرّامة باسم الحلقة', r.bes.holes === 'on on on on nx - - -' && r.bes.cls.includes('watching') && r.bes.hl === 'الموسم 1: شاهدت 4 من 8' && /شاهدت الحلقة 5 من الموسم 1: BLUE EYE SAMURAI/.test(r.bes.btn), r.bes);
  check('لحقت عليه: كل ما عُرض مخروم، والزر ساعة تفتح بطاقته، والسطر يقول القادم', r.cl.cls.includes('caught') && r.cl.btn === 'open' && /لحقت عليه، والحلقة 6 قادمة/.test(r.cl.hl), r.cl);
  check('الموسم الطويل نافذة من عشر حلقات حول التالية وطرفها نقاط، وما فات قبل آخر ما شاهدت وسمٌ على التذكرة', r.ldr === 'nx - - - - - - - - - mo' && r.clark === 'فاتتك حلقة واحدة', [r.ldr, r.clark]);
  check('شرائح القاعة بأعدادها', r.chips === 'لم أكمله|أشاهده 3|سأشاهده|أكملته 2|الكل', r.chips);
  check('سطر الأعداد في قاعة المسلسلات: مسلسلاتها وما تشاهده وما أكملته', /^\d+ مسلسل\S* · أشاهد 3 · أكملت 2$/.test(r.tally), r.tally);
  // الخرم من التذكرة: Rome في «سأشاهده»
  await tap('#f-t1891 [data-act=punch]');
  p = await P(); r = await page.evaluate(() => ({ cls: document.getElementById('f-t1891').className, pop: !!document.querySelector('#f-t1891 .holes i.on.pop'), hl: document.querySelector('#f-t1891 .hl').textContent, toast: document.querySelector('#toast').textContent }));
  check('الخرم: الحلقة الأولى مخرومة وقرصها يسقط، وخرج من «سأشاهده»، وإشعار بالتراجع', p.eps.t1891?.['1-1'] === 1 && !p.films.t1891 && p.lw?.t1891 > 0 && r.pop && r.cls.includes('watching') && r.hl === 'الموسم 1: شاهدت 1 من 12' && /شاهدت الحلقة 1 من الموسم 1/.test(r.toast), [p.eps.t1891, p.films.t1891, r]);
  await tap('#toast button'); p = await P();
  check('التراجع يعيد ما كان كله: لا حلقة، وعاد إلى «سأشاهده»', !p.eps?.t1891 && p.films.t1891 === 'next' && (await page.getAttribute('#f-t1891', 'class')).includes('next'), [p.eps?.t1891, p.films.t1891]);
  // تبقى القاعة بعد إعادة التحميل
  await page.reload(); await page.waitForSelector('.tk'); await page.waitForTimeout(500);
  check('القاعة تبقى بعد إعادة التحميل', await page.evaluate(() => document.querySelector('[data-act=view][aria-pressed=true]').dataset.v === 'tv' && document.querySelector('#h1w').textContent === 'مسلسلاتي'));
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }

// ---------- «حلقتك التالية»
console.log('\n== «حلقتك التالية»');
{ const { page, errs, tap, P, ctx } = await open({ log: LOG });
  let r = await page.evaluate(() => { const b = document.querySelector('#nexteps'); return { mode: b.dataset.mode, h: b.querySelector('#ne-h').textContent, ep: b.querySelector('.ne-ep').textContent, rail: [...b.querySelectorAll('.ne-s')].map(x => x.dataset.id + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(), bd: b.querySelector('.bd img')?.src || '' }; });
  check('في رأس القاعة حلقتك التالية لآخر ما شاهدت: اسمها وموسمها، وصورتها خلفية، وشريط مسلسلاتك الجارية', r.mode === 'next' && r.h === 'BLUE EYE SAMURAI' && /الموسم 1 · الحلقة 5\s*What the River Knows/.test(r.ep) && r.rail === 't225180*,t157008' && /\/st-t225180-1-5\.jpg$/.test(r.bd), r);
  await tap('#nexteps [data-act=hero][data-id=t157008]');
  r = await page.evaluate(() => ({ h: document.querySelector('#ne-h').textContent, ep: document.querySelector('#nexteps .ne-ep b').textContent }));
  check('لمسة على مسلسل في الشريط تجعله في الرأس', r.h === 'Clark' && r.ep === 'الموسم 1 · الحلقة 4', r);
  await tap('#nexteps [data-act=punch]'); let p = await P();
  r = await page.evaluate(() => ({ h: document.querySelector('#ne-h').textContent, ep: document.querySelector('#nexteps .ne-ep b').textContent }));
  check('«شاهدتها» في الرأس يخرمها فتأتي التي بعدها', p.eps.t157008['1-4'] === 1 && r.h === 'Clark' && r.ep === 'الموسم 1 · الحلقة 5', [p.eps.t157008, r]);
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('filmsg.progress')); p.eps = { t213562: p.eps.t213562, t97173: p.eps.t97173 }; localStorage.setItem('filmsg.progress', JSON.stringify(p)); });
  await page.reload(); await page.waitForSelector('#nexteps:not([hidden])'); await page.waitForTimeout(400);
  r = await page.evaluate(() => ({ mode: document.querySelector('#nexteps').dataset.mode, h: document.querySelector('#ne-h').textContent, meta: document.querySelector('#nexteps .meta').textContent, punch: !!document.querySelector('#nexteps [data-act=punch]') }));
  check('ولا مسلسل جارٍ: أقرب حلقة قادمة لمسلسل لحقت عليه، بلا زر خرم', r.mode === 'soon' && r.h === 'Crystal Lake' && /^(تُعرض اليوم|بعد (يوم|يومين|\d+ (أيام|يوماً|يوم)))/.test(r.meta) && !r.punch, r);   // عدد الأيام من تاريخ اليوم
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }

// ---------- بطاقة المسلسل
console.log('\n== بطاقة المسلسل وحلقاتها');
{ const asked = [], trq = [], api = r => { const u = new URL(r.request().url()); if (u.pathname === '/api/stills') { asked.push(u.search); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ st: [['/st-t225180-1-2.jpg', 1920, 1080], ['/s2a.jpg', 1920, 1080], ['/s2b.jpg', 1440, 1080]] }) }); }
    if (u.pathname === '/api/anime-ask') { const b = JSON.parse(r.request().postData()); trq.push(b); return r.fulfill({ status: b.password === 'pw' ? 200 : 401, contentType: 'application/json', body: JSON.stringify(b.password === 'pw' ? { state: 'asked' } : { error: 'password' }) }); } return r.abort(); };
  const { page, errs, tap, P, ctx } = await open({ log: LOG, hash: '#t225180', hall: 'grid', api });
  await page.waitForSelector('#sheet[open] #tvx .eps');
  let r = await page.evaluate(() => ({ hall: document.querySelector('[data-act=view][aria-pressed=true]').dataset.v, acts: [...document.querySelectorAll('#tvacts .btn')].map(b => b.textContent.trim()), nx: document.querySelector('#tvnext h3').textContent, ep: document.querySelector('#tvnext .tn-t b').textContent,
    name: document.querySelector('#tvnext .tn-n').textContent, shield: !!document.querySelector('#tvnext .tn-ov.shield'), zoom: document.querySelector('#tvnext [data-zoom]')?.dataset.zoom || '', prog: document.querySelector('#tvnext .tn-p').textContent,
    tabs: [...document.querySelectorAll('#tvx .sstabs button')].map(b => b.textContent.trim() + (b.getAttribute('aria-selected') === 'true' ? '*' : '')).join('|'), rows: [...document.querySelectorAll('#tvx .er')].map(e => e.className.replace('er', '').trim() || '-').join(' ') }));
  check('رابط مسلسل مباشر يفتح بطاقته في قاعة المسلسلات', r.hall === 'tv', r.hall);
  check('بطاقته: بدأته فلا «سأشاهده»، و«شاهدت كل ما عُرض»، وحلقتك التالية بصورتها (تكبر) واسمها وتقدّمك، وملخصها مخفي حتى تلمسه', r.acts.join() === 'شاهدت كل ما عُرض' && r.nx === 'حلقتك التالية' && r.ep === 'الموسم 1 · الحلقة 5' && r.name === 'What the River Knows'
    && r.shield && /\/original\/st-t225180-1-5\.jpg$/.test(r.zoom) && r.prog === 'شاهدت 4 من 8 في الموسم 1', r);
  check('الحلقات: تبويب لكل موسم بتقدّمه (والقادم «قادم»)، وصفوف الموسم: المشاهدة، ثم التالية، ثم الباقية', r.tabs === 'الموسم 14/8*|الموسم 2قادم' && r.rows === 'done done done done nx - - -', r);
  await tap('#tvnext .tn-ov'); check('لمسة تكشف الملخص', await page.evaluate(() => !document.querySelector('#tvnext .tn-ov.shield')));
  // حلقة بعيدة: «وما قبلها؟»
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('filmsg.progress')); delete p.eps.t225180['1-2']; delete p.eps.t225180['1-3']; localStorage.setItem('filmsg.progress', JSON.stringify(p)); });
  await page.reload(); await page.waitForSelector('#sheet[open] #tvx .eps'); await page.waitForTimeout(300);
  await tap('#tvx .er[data-k="1-6"] .ek'); let p = await P();
  r = await page.evaluate(() => document.querySelector('#tvx .er[data-k="1-6"] .ask-b')?.textContent.trim() || '');
  check('تعليم حلقة قبلها حلقات معروضة بلا علامة يُعلّمها وحدها ويسأل عما قبلها في مكانها', p.eps.t225180['1-6'] === 1 && !p.eps.t225180['1-5'] && /^قبلها 3 حلقات معروضة بلا علامة/.test(r), [p.eps.t225180, r]);
  await tap('#tvx [data-act=tv-before]'); p = await P();
  check('«علّمها معها» يعلّم ما قبلها كله', ['1-2', '1-3', '1-5'].every(k => p.eps.t225180[k] === 1) && !(await page.$('#tvx .ask-b')), p.eps.t225180);
  // فتح حلقة: صورها كلها
  await tap('#tvx .er[data-k="1-2"] .eb'); await page.waitForSelector('#tvx .er[data-k="1-2"] .xg .xgt', { timeout: 4000 }).catch(() => {});
  r = await page.evaluate(() => { const ed = document.querySelector('#tvx .er[data-k="1-2"] .ed'); return { set: !!ed?.querySelector('[data-zoom-set]'), n: ed?.querySelectorAll('[data-zoom]').length, note: ed?.querySelector('.xg .note')?.textContent, ov: ed?.querySelector('.ov')?.textContent, link: ed?.querySelector('a')?.href }; });
  check('فتح الحلقة: صورتها ثم كل ما في TMDB لها بلا تكرار، في مجموعة للمكبّر، وملخصها العربي، ورابط صفحتها', r.set && r.n === 3 && /^3 صور للحلقة/.test(r.note) && r.ov === 'تتكشف خيوط المؤامرة.' && /themoviedb\.org\/tv\/225180\/season\/1\/episode\/2$/.test(r.link) && asked.join() === '?tv=225180&s=1&e=2', [r, asked]);
  await tap('#tvx .er[data-k="1-2"] .xgs:last-child'); await page.waitForSelector('dialog.pz[open]');
  check('وصورة منها تفتح في المكبّر بموضعها', /3 من 3/.test(await page.textContent('dialog.pz .pz-n')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  // الموسم كله، والتراجع
  await tap('#tvx [data-act=tv-season]'); p = await P();
  r = await page.evaluate(() => ({ nx: document.querySelector('#tvnext h3').textContent, btn: document.querySelector('#tvx [data-act=tv-season]').textContent, tab: document.querySelector('#tvx .sstabs button').className }));
  check('«علّم الموسم كله»: لحقت عليه (والثاني قادم)، والزر صار «ألغِ تعليم الموسم»، وتبويب الموسم مكتمل', Object.keys(p.eps.t225180).length === 8 && r.nx === 'لحقت عليه' && r.btn === 'ألغِ تعليم الموسم' && r.tab === 'full', r);
  await tap('#toast button'); p = await P(); check('والتراجع يعيد ما كان', Object.keys(p.eps.t225180).length === 6 && !p.eps.t225180['1-7'], p.eps.t225180);
  // «شاهدته من قبل» بتأكيد
  await page.click('#sheet [data-act=close]'); await page.waitForFunction(() => !document.querySelector('#sheet[open]')); await page.waitForTimeout(200);
  await tap('#f-t1891 [data-act=open]'); await page.waitForSelector('#sheet[open] #tvacts [data-act=tv-all]');
  r = await page.evaluate(() => [...document.querySelectorAll('#tvacts .btn')].map(b => b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join());
  check('مسلسل لم تبدأه: «سأشاهده» (مضغوط إن كان فيها) و«أشاهده» (E119) و«شاهدته من قبل»، و«ابدأ من أوله» بالحلقة الأولى', r === 'سأشاهده*,أشاهده,شاهدته من قبل' && await page.textContent('#tvnext h3') === 'ابدأ من أوله', r);
  await tap('#tvacts [data-act=tv-all]'); check('«شاهدته من قبل» يسأل أولاً بعدد الحلقات', /تعلّم 22 حلقة مشاهَدة؟/.test(await page.textContent('#tvacts')));
  await tap('#tvacts [data-act=tv-all-yes]'); p = await P();
  check('وبعد «نعم»: حلقاته المعروضة كلها، وأكملته، وخرج من «التالي»', Object.keys(p.eps.t1891).length === 22 && !p.films.t1891 && await page.textContent('#tvnext h3') === 'أكملته', [Object.keys(p.eps.t1891).length, p.films.t1891]);
  // «ترجم لي حلقاته» (E110): تحت الحلقات حين يبقى منها ملخص بالإنجليزية؛ كلمة السر مرة، والطلب برقم المسلسل في TMDB واسمه، ثم «وصل طلبك» يبقى
  r = await page.evaluate(() => ({ note: document.querySelector('#tvx .tr-tv .note')?.textContent || '', btn: document.querySelector('#tvx .tr-tv [data-act=tv-tr]')?.textContent || '' }));
  check('«ترجم لي حلقاته» تحت الحلقات بعدد ما بقي بالإنجليزية', /ملخصات بعض حلقاته بالإنجليزية بعد \(20 حلقة\)/.test(r.note) && r.btn === 'ترجم لي حلقاته', r);
  await tap('#tvx .tr-tv [data-act=tv-tr]');
  check('وبلا كلمة سر محفوظة يطلبها أولاً ولا يرسل شيئاً', !!(await page.$('#tvx .tr-tv input[type=password]')) && !trq.length, trq);
  await page.fill('#tvx .tr-tv input[type=password]', 'pw'); await tap('#tvx .tr-tv [data-act=tv-tr]'); await page.waitForSelector('#tvx .tr-tv .tr-ok', { timeout: 3000 }).catch(() => {});
  r = await page.evaluate(() => ({ ok: document.querySelector('#tvx .tr-tv .tr-ok')?.textContent || '', btn: !!document.querySelector('#tvx .tr-tv [data-act=tv-tr]'), m: JSON.parse(localStorage.getItem('films.ask') || '{}'), pw: localStorage.getItem('filmsg.pass') }));
  check('والطلب: رقمه في TMDB واسمه والحلقات وحدها، ثم «وصل طلبك» مكان الزر، ويُحفظ الطلب وكلمة السر', trq.length === 1 && trq[0].tv === 1891 && trq[0].what === 'eps' && trq[0].title === 'Rome' && !('mal' in trq[0])
    && /وصل طلبك/.test(r.ok) && /الترجمة التلقائية/.test(r.ok) && !r.btn && r.m.t1891 > 0 && r.pw === 'pw', [trq, r]);
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }

// ---------- المزامنة مع الخادم: Trakt حلقةً حلقة
console.log('\n== المزامنة (Trakt حلقةً حلقة)');
{ const bodies = []; let reply = null;
  const api = async r => { const u = new URL(r.request().url());
    if (u.pathname === '/api/accounts/sync') { const b = JSON.parse(r.request().postData() || '{}'); bodies.push(b); const j = reply ? reply(b) : { rev: { f: 1, s: 1 }, changes: [] };
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ links: { trakt: { on: true, since: 1, ready: true }, letterboxd: { on: false, ready: true } }, ...j }) }); }
    if (u.pathname === '/api/accounts') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ links: { trakt: { on: true, since: 1, ready: true, at: Date.now() }, letterboxd: { on: false, ready: true } } }) });
    if (u.pathname === '/api/accounts/link') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ url: base + '/films/?linked=trakt' }) });
    return r.abort(); };
  const { page, errs, tap, P, ctx } = await open({ log: LOG, linked: true, api });
  await page.waitForFunction(() => true); await new Promise(r => setTimeout(r, 2400));
  const first = bodies.find(b => b.full);
  check('أول مزامنة ترسل سجل القائمة كله: حال كل مسلسل، وحلقات ما شاهدت منه شيئاً (tvرقم { e, l })، وأرقام مسلسلاتها', !!first && first.guide === 'films' && first.full.t1891 === 'next' && JSON.stringify(first.full.tv225180) === JSON.stringify({ e: ['1-1', '1-2', '1-3', '1-4'], l: 0 })
    && first.full.tv1891 === undefined && first.known.includes(225180) && first.full.tv41727?.e.length === 38, first && { full: Object.keys(first.full).slice(0, 12), t: first.full.tv225180 });
  check('ويطلب معه حال المسلسلات كلها من المحور (رقم مراجعة المسلسلات صفر، والأفلام كما هو)، فيصل ما شوهد في Trakt قبل حفظ الحلقات (E108)', JSON.stringify(first?.since) === JSON.stringify({ f: 5, s: 0 }), first?.since);
  bodies.length = 0; await tap('#f-t225180 [data-act=punch]'); await new Promise(r => setTimeout(r, 3200));
  const ed = bodies.flatMap(b => b.edits || []);
  check('الخرم يصل الخادم حلقةً حلقة بصيغتها: tv225180|1-5 { on: 1 } بوقتها', ed.some(e => e.id === 'tv225180|1-5' && e.on === 1 && e.t > 0) && !ed.some(e => 's' in e && e.id === 'tv225180|1-5'), ed);
  bodies.length = 0; await tap('#f-t1891 [data-act=punch]'); await new Promise(r => setTimeout(r, 8800));   // ما فيه إزالة ينتظر ثماني ثوانٍ (WAIT_GONE)
  const ed2 = bodies.flatMap(b => b.edits || []);
  check('وأول حلقة من مسلسل في «التالي» تخرجه من قائمة المشاهدة: t1891 { s: null }', ed2.some(e => e.id === 'tv1891|1-1' && e.on === 1) && ed2.some(e => e.id === 't1891' && e.s === null), ed2);
  // ما يصل من Trakt
  const W = Date.now() + 5 * 60e3; reply = () => ({ rev: { f: 1, s: 9 }, changes: [{ id: 't225180', e: ['1-6', '1-7'], x: ['1-1'], l: null, done: false, w: W }, { id: 't86831', e: [], x: [], l: 1, done: false }] });
  await page.evaluate(() => document.querySelector('[data-act=acct]').click()); await page.waitForSelector('#trk[open]'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#trk [data-act=trk-sync]').click());   // في الصفحة نفسها: النافذة تُرسم ثانية كلما تغيّر حال المزامنة await new Promise(r => setTimeout(r, 1200));
  const p = await P(), r = await page.evaluate(() => ({ toast: document.querySelector('#toast').textContent, cls: document.getElementById('f-t86831').className, holes: [...document.querySelectorAll('#f-t225180 .holes i')].map(i => i.className || '-').join(' ') }));
  check('ما وصل من Trakt: حلقتان شوهدتا هناك تُخرمان، وحلقة أُزيلت هناك تُزال، وقائمة المشاهدة «التالي»، وإشعار بعدد المسلسلات', p.eps.t225180['1-6'] === 1 && p.eps.t225180['1-7'] === 1 && !p.eps.t225180['1-1'] && p.films.t86831 === 'next' && /وصل من Trakt تحديث مسلسلين/.test(r.toast) && r.cls.includes('next'), [p.eps.t225180, p.films.t86831, r]);
  const trk = await page.evaluate(() => document.querySelector('#trk-body').textContent);
  check('نافذة Trakt في القاعة: مربوط، و«زامن الآن» و«افصل»، وشرحها (ومعه أن مكتبتك هناك تُضاف إلى القاعة إلا الأنمي)', /مربوط ✓/.test(trk) && /زامن الآن/.test(trk) && /كل حلقة تخرمها/.test(trk) && /يظهر في هذه القاعة وحده، إلا الأنمي/.test(trk), trk.slice(0, 300));
  check('ووقت آخر مشاهدة من Trakt يصير «آخر ما شاهدته» للمسلسل (w)', p.lw?.t225180 === W, p.lw);
  // E108: دفعة من مكتبتك في Trakt أُضيفت إلى القائمة: تنبيه مرة واحدة، وسطر في نافذة Trakt
  const IA = Date.now() - 60e3; reply = () => ({ rev: { f: 1, s: 9 }, changes: [], links: { trakt: { on: true, since: 1, ready: true, at: Date.now(), imp: { n: 37, at: IA } }, letterboxd: { on: false, ready: true } } });
  await tap('#trk [data-act=trk-sync]'); await new Promise(r => setTimeout(r, 1200));
  const t2 = await page.evaluate(() => ({ toast: document.querySelector('#toast').textContent, body: document.querySelector('#trk-body').textContent }));
  await new Promise(r => setTimeout(r, 2800)); await tap('#trk [data-act=trk-sync]'); await new Promise(r => setTimeout(r, 1200)); const again = await page.evaluate(() => document.querySelector('#toast').classList.contains('on') && /مكتبتك/.test(document.querySelector('#toast').textContent));
  check('ودفعة أُضيفت من مكتبتك في Trakt: تنبيه بعددها مرة واحدة، وسطرها في نافذة Trakt', /أُضيف من مكتبتك في Trakt 37 مسلسلاً إلى قاعة المسلسلات/.test(t2.toast) && /أُضيف من مكتبتك هناك 37 مسلسلاً قبل دقيقة، وتظهر في القاعة/.test(t2.body) && !again, [t2, again]);
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }
{ const api = r => { const u = new URL(r.request().url()); if (u.pathname === '/api/accounts') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ links: { trakt: { on: false, ready: true }, letterboxd: { on: false, ready: true } } }) });
    if (u.pathname === '/api/accounts/link') { linkBody = JSON.parse(r.request().postData()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ url: base + '/films/?linked=trakt' }) }); } return r.abort(); };
  var linkBody = null; const { page, tap, ctx } = await open({ log: LOG, hall: 'tv', api });
  await page.evaluate(() => localStorage.setItem('filmsg.pass', 'pw'));
  await tap('[data-act=acct]'); await page.waitForSelector('#trk[open] [data-act=trk-link]');
  await tap('#trk [data-act=trk-link]'); await page.waitForURL(/linked=trakt/).catch(() => {}); await page.waitForSelector('#trk[open]', { timeout: 5000 }).catch(() => {});
  check('ربط Trakt من القاعة يبدأ من قائمة أفلامي ويعود إليها بنافذته ورسالتها', linkBody?.svc === 'trakt' && linkBody?.from === 'films' && /رُبط Trakt ✓/.test(await page.textContent('#trk-body').catch(() => '')) && !/linked=/.test(page.url()), [linkBody, page.url()]);
  await ctx.close(); }

// ---------- المقاسات الثلاثة
console.log('\n== المقاسات');
for (const [name, w, h, touch] of SIZES) {
  const { page, errs, ctx } = await open({ w, h, touch, log: LOG });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const r = await page.evaluate(() => { const rect = s => document.querySelector(s)?.getBoundingClientRect(), bar = rect('.bar .row'), tabs = rect('.bar .tabs'), srch = rect('.bar .search');
    const small = [...document.querySelectorAll('.tk:not([hidden]) .seen, .ne-s, #nexteps .btn, .bar .tabs button')].map(b => b.getBoundingClientRect()).filter(b => b.width && (b.width < 40 || b.height < 40));
    const holes = [...document.querySelectorAll('.tk:not([hidden]) .holes')].filter(x => x.scrollWidth > x.clientWidth + 1).length;
    return { tabsIn: tabs.left >= bar.left - 1 && tabs.right <= bar.right + 1, srch: Math.round(srch.width), small: small.length, holes }; });
  check(`${name}: بلا تمدد أفقي، والقاعات الثلاث في الشريط (والبحث عدسة في الضيق)، وأهداف اللمس 40 فأكثر، والثقوب داخل كعبها`, over <= 0 && r.tabsIn && (w > 480 || r.srch === 44) && !r.small && !r.holes, { over, ...r });
  // الشريط اللاصق: ينضم إليه زر البوابات والعين، وفي الضيق تصير القاعات أيقونات فيتسع لها كلها
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForFunction(() => document.querySelector('.bar').classList.contains('docked')); await page.waitForTimeout(500);
  const dk = await page.evaluate(() => { const row = document.querySelector('.bar .row'), rr = row.getBoundingClientRect(), vis = [...row.children].filter(k => getComputedStyle(k).display !== 'none' && k.getBoundingClientRect().width > 0);
    return { over: row.scrollWidth - row.clientWidth, out: vis.filter(k => { const b = k.getBoundingClientRect(); return b.left < rr.left - 1 || b.right > rr.right + 1; }).map(k => k.className), icons: [...document.querySelectorAll('.bar .tabs button .ic')].filter(i => getComputedStyle(i).display !== 'none').length,
      small: [...document.querySelectorAll('.bar .tabs button')].filter(b => b.getBoundingClientRect().width < 40).length, names: [...document.querySelectorAll('.bar .tabs button')].map(b => b.textContent.trim()).join('|') }; });
  check(`${name}: الشريط اللاصق يتسع لزر البوابات والبحث والقاعات والعين${w <= 480 ? '، والقاعات فيه أيقونات بأسمائها لقارئ الشاشة' : ''}`, dk.over <= 0 && !dk.out.length && !dk.small && dk.icons === (w <= 480 ? 3 : 0) && dk.names === 'الأفلام|المسلسلات|السلاسل', dk);
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300);
  await page.click('#f-t225180 [data-act=open]'); await page.waitForSelector('#sheet[open] #tvx .eps'); await page.waitForTimeout(300);
  const s = await page.evaluate(() => ({ over: document.querySelector('#sheet-body').scrollWidth - document.querySelector('#sheet-body').clientWidth, small: [...document.querySelectorAll('#tvx .ek, #tvx .eb, #tvx .sstabs button, #tvnext .btn')].map(b => b.getBoundingClientRect()).filter(b => b.width && (b.width < 40 || b.height < 40)).length }));
  check(`${name}: بطاقة المسلسل بلا تمدد أفقي وأهداف لمسها 40 فأكثر`, s.over <= 0 && !s.small, s);
  check(`${name}: بلا أخطاء`, !errs.length, errs);
  await ctx.close(); }

// ---------- عدّاد باب «قائمة أفلامي» في القاعة (site/hub.js): المسلسل يُعدّ فيما شاهدته حين تكمله، كما تعدّه صفحته
console.log('\n== عدّاد القاعة');
{ const { page, ctx } = await open({ log: { films: { m176: 'watched' }, eps: { t1891: { ...range(1, 1, 12), ...range(2, 1, 10) }, t225180: range(1, 1, 8) } } });
  await page.goto(base + '/'); await page.waitForFunction(() => /\d/.test(document.querySelector('.door.films [data-stat]')?.textContent || ''));
  const t = await page.textContent('.door.films [data-stat]');
  check('عدّاد باب «قائمة أفلامي»: المسلسل الذي انتهى عرضه وأكملته يُعدّ مع الأفلام، والذي لحقت عليه وما زال يُعرض لا يُعدّ', /^شاهدت 2 من /.test(t), t);
  await ctx.close(); }

await browser.close(); server.close();
console.log(fails.length ? `\n❌ فشل ${fails.length}: ${fails.join(' | ')}` : '\n✅ كل فحوص قاعة المسلسلات نجحت');
process.exit(fails.length ? 1 : 0);
