// يفحص «دراماتي» (E116): بوابة الدراما الكورية على محرك «قائمة أفلامي» وقائمتها نفسها. قراءة قائمة MyDramaList المنسوخة بأشكالها،
// والقسمة بين البوابتين (المسلسل الكوري هنا وما سواه هناك، والروابط المباشرة تذهب إلى مكانها)، و«التالي لك» على الحلقات،
// واستيراد القائمة (المطابقة في القائمة ثم الخادم، والإضافة، وتعليم الحلقات، واختيار ما لم يُعرف)، والإضافة من البوابتين، وباب القاعة وعدّاده،
// والمقاسات. بيانات الأفلام الحقيقية، والخادم (/api/add-film) مُحاكى.
//   node tests/drama.test.mjs
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { parseMdl, splitMdl, seasonOf } from '../site/mdl.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const siteDir = path.resolve(new URL('../site', import.meta.url).pathname);
const fails = [], check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + JSON.stringify(d).slice(0, 900)}`); if (!ok) fails.push(n); };

// ---------- قراءة القائمة المنسوخة (site/mdl.js) ----------
console.log('== قائمة MyDramaList المنسوخة');
// صفحة القوائم القديمة منسوخة بلا علامات جدولة (عنوان لكل حال، وتحت اسم العمل سطر جنسيته، والصف في سطر واحد)
const A = `Welcome to someone's Drama List

Watching

# Title Country Year Type Score Progress
1 Kingdom
Korean Drama
South Korea 2019 Drama 0.0 3/6
2 18 Again
Korean Drama
South Korea 2020 Drama 7.5 3/16
3 Some Unknown Drama
Korean Drama
South Korea 2020 Drama 0.0 2/10

Completed

# Title Country Year Type Score Progress
1 Squid Game Season 2
Korean Drama
South Korea 2024 Drama 9.0 7/7
2 Goblin
Korean Drama
South Korea 2016 Drama 10 16/16
3 20th Century Girl
Korean Movie
South Korea 2022 Movie 8.0 1/1
4 Hold My Hand at Twilight
Japanese Drama
Japan 2023 Drama 6.0 10/10

Plan to Watch

# Title Country Year Type Episode Priority
1 Vincenzo
Korean Drama
South Korea 2021 Drama 20

Not Interested

# Title Country Year Type Score Progress
1 Prison Playbook
Korean Drama
South Korea 2017 Drama 0.0 0/16`;
// صفحة القائمة كما هي اليوم (ديسمبر 2026) منسوخة كلها: شريط الموقع، وشريط التصفية بأسماء الأحوال كلها، ولكل حال عنوانها وجدولها بخلايا مجدولة
// (التقييم في سطر تحت صفه)، وتحت كل جدول سطر إحصائه، وجدول «Plan to Watch» بعمودي Episode وPriority (والأولوية فارغة)، ثم ذيل الموقع
const R = ['MDL', 'v6.7', 'EN', 'Sign up', 'Log in', 'HOME', 'EXPLORE', 'COMMUNITY NEW', 'CALENDAR', "Welcome to Someone's Drama List", 'All Dramas & Films', 'Currently Watching', 'Completed', 'On Hold', 'Dropped', 'Plan to Watch', 'Undecided', 'Not Interested',
  'Watching', '#\tTitle \tCountry \tYear \tType \tScore \tProgress ', '1\tAll of Us Are Dead\tSouth Korea\t2022\tDrama\t\n 0.0\t0/12', '2\tKingdom\tSouth Korea\t2019\tDrama\t\n 8.5\t3/6', 'DRAMAS2 TV SHOWS0 EPISODES3 MOVIES0 DAYS0.1',
  'Completed', '#\tTitle \tCountry \tYear \tType \tScore \tProgress ', '1\tVincenzo\tSouth Korea\t2021\tDrama\t\n 6.0\t20/20', '2\tVoice Season 2: Generation of Disgust\tSouth Korea\t2018\tDrama\t\n 8.0\t12/12', 'DRAMAS2 TV SHOWS0 EPISODES32 MOVIES0 DAYS1.4',
  'Plan to Watch', '#\tTitle \tCountry \tYear \tType \tEpisode \tPriority ', '1\t3 Nen A Gumi: Ima kara minasan dake no, Sotsugyoshiki desu\tJapan\t2019\tDrama\t2\t', '2\t18 Again\tSouth Korea\t2020\tDrama\t16\t', '3\tSilenced\tSouth Korea\t2011\tMovie\t1\t',
  '4\tThe Uncanny Counter\tSouth Korea\t2020\tDrama\t16\t', 'DRAMAS3 TV SHOWS0 EPISODES0 MOVIES1 DAYS0.1', '\u00a9 Copyright 2026. All rights reserved.', 'ABOUT', 'FAQ', 'Top 100 K-Dramas'].join('\n');
// الجدول الواحد بعمود الحال، كما يُنسخ من صفحتك وأنت داخل حسابك (زرّا − و+ حول التقدم، و«airing» بجانب الاسم)
const B = ['#\tTitle\tStatus\tCountry\tYear\tType\tScore\tProgress', '1\tMoving airing\tWatching\tSouth Korea\t2023\tDrama\t\t−\t4/20\t+', '2\tKingdom 2\tCompleted\tSouth Korea\t2020\tDrama\t9.0\t− 6/6 +',
  "3\tThe Devil's Plan\tOn-Hold\tSouth Korea\t2023\tTV Show\t8.0\t−4/12+", '4\tReply 1988\tPlan to Watch\tSouth Korea\t2015\tDrama\t\t− 0/20 +', '5\tLove Next Door\tDropped\tSouth Korea\t2024\tDrama\t\t2/16'].join('\n');
// والقديمة منسوخة بعلامات الجدولة (اسم العمل وسطر جنسيته في خلية واحدة)
const C = ['Completed', '#\tTitle\tCountry\tYear\tType\tScore\tProgress', '1\tVoice\nKorean Drama\tSouth Korea\t2017\tDrama\t8.5\t16/16', '2\tVoice 4: Judgment Hour\nKorean Drama\tSouth Korea\t2021\tDrama\t8.0\t14/14', '3\t365: Repeat the Year\nKorean Drama\tSouth Korea\t2020\tDrama\t7.0\t24/24'].join('\n');
{ const a = parseMdl(A), b = parseMdl(B), c = parseMdl(C), by = (l, t) => l.find(x => x.title === t);
  check('الصفحة القديمة بلا جدولة: كل صف باسمه وحاله من عنوان قسمه وتقدمه، ورقم الصف لا يلتصق بالاسم («18 Again»)', a.length === 9 && by(a, 'Kingdom')?.status === 'watching' && by(a, 'Kingdom').seen === 3 && by(a, 'Kingdom').total === 6
    && by(a, '18 Again')?.seen === 3 && by(a, 'Squid Game Season 2')?.status === 'completed' && by(a, 'Vincenzo')?.status === 'plan' && by(a, 'Vincenzo').total === 20 && by(a, 'Prison Playbook')?.status === 'no', a);
  check('والجدول الواحد بعمود الحال: الحال من صفه، وزرّا − و+ و«airing» لا يدخلان، والبرنامج (TV Show) معها', b.length === 5 && by(b, 'Moving')?.status === 'watching' && by(b, 'Moving').seen === 4 && by(b, 'Kingdom 2')?.seen === 6
    && by(b, "The Devil's Plan")?.status === 'hold' && by(b, "The Devil's Plan").type === 'TV Show' && by(b, 'Reply 1988')?.status === 'plan' && by(b, 'Love Next Door')?.status === 'dropped', b);
  check('والقديمة بالجدولة: الاسم وسطر جنسيته في خلية واحدة، والاسم الذي يبدأ برقم يبقى', c.length === 3 && c.every(x => x.status === 'completed') && by(c, 'Voice 4: Judgment Hour')?.total === 14 && by(c, '365: Repeat the Year')?.seen === 24, c);
  const sp = splitMdl(a);
  check('ما يدخل «دراماتي»: الكوري مما ليس فيلماً، والفيلم الكوري ومسلسلات البلدان الأخرى و«غير مهتم» تُعدّ وتُترك', sp.kr.length === 6 && sp.films.length === 1 && sp.other.length === 1 && sp.no.length === 1, Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, v.map(x => x.title)])));
  check('ولا شيء من نص ليس قائمة', parseMdl('hello\nworld 2020\nSouth Korea').length === 0 && parseMdl('').length === 0);
  const r = parseMdl(R);
  check('وصفحة القائمة كما هي اليوم: حال كل صف من عنوان جدوله (لا من شريط التصفية فوقها)، وسطر الإحصاء وشريط الموقع وذيله لا تدخل، والتقييم في سطره لا يقطع الصف',
    r.length === 8 && r.map(x => x.status).join() === 'watching,watching,completed,completed,plan,plan,plan,plan' && by(r, 'All of Us Are Dead')?.total === 12 && by(r, 'All of Us Are Dead').seen === 0 && by(r, 'Kingdom')?.seen === 3 && by(r, 'Vincenzo')?.seen === 20, r);
  check('وجدول «Plan to Watch» بعمودي Episode وPriority: عدد الحلقات لا رقم الصف التالي، والاسم الذي يبدأ برقم يبقى بعد صف قبله («18 Again»، و«3 Nen A Gumi…»)',
    by(r, '18 Again')?.total === 16 && by(r, '3 Nen A Gumi: Ima kara minasan dake no, Sotsugyoshiki desu')?.total === 2 && by(r, 'The Uncanny Counter')?.total === 16 && by(r, 'Silenced')?.type === 'Movie' && splitMdl(r).kr.length === 6, r);
  const S = t => JSON.stringify(seasonOf(t));
  check('وأجزاء الموسم الواحد («Part 2») ليست موسماً: المسلسل الأصل وموسمه الأول ورقم الجزء', S('The Glory Part 2') === '{"base":"The Glory","n":1,"part":2}' && S('Duty after School: Part 1') === '{"base":"Duty after School","n":1,"part":1}'
    && S('Arthdal Chronicles Part 3: The Prelude to All Legends') === '{"base":"Arthdal Chronicles","n":1,"part":3}' && S('Part-Time Idol') === 'null' && S('Counterpart 2') === '{"base":"Counterpart","n":2}');
  check('لاحقة الموسم: «Season 2» و«2» و«2: عنوان»، لا السنة ولا رقم في وسط الاسم',
    S('Squid Game Season 2') === '{"base":"Squid Game","n":2}' && S('Kingdom 2') === '{"base":"Kingdom","n":2}' && S('The Uncanny Counter 2: Counter Punch') === '{"base":"The Uncanny Counter","n":2}'
    && S('Alchemy of Souls Season 2: Light and Shadow') === '{"base":"Alchemy of Souls","n":2}' && S('Reply 1988') === 'null' && S('The 8 Show') === 'null' && S('18 Again') === 'null' && S('Kingdom') === 'null'); }

// ---------- الصفحات ----------
const films = JSON.parse(fs.readFileSync(path.join(siteDir, 'films/data/films.json'), 'utf8'));
// القسمة كما في الصفحة: ما حسمه data/films/drama.json (kd) قبل اللغة. والقائمة الحقيقية تكبر (استيراد MyDramaList وTrakt)، فالأعداد منها لا من أرقام مكتوبة
const isKr = f => f.kd != null ? !!f.kd : f.lang === 'ko', nShows = n => { const m = n % 100; return n === 1 ? 'مسلسل واحد' : n === 2 ? 'مسلسلين' : `${n} ${m >= 3 && m <= 10 ? 'مسلسلات' : m >= 11 ? 'مسلسلاً' : 'مسلسل'}`; };
const KR = films.films.filter(f => f.kind === 'tv' && isKr(f) && !f.adult).map(f => f.id), TVO = films.films.filter(f => f.kind === 'tv' && !isKr(f) && !f.adult).map(f => f.id);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
  let f = path.join(siteDir, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } let b = fs.readFileSync(f); if (/\.(html|js)$/.test(f)) b = Buffer.from(b.toString('utf8').replaceAll('__BUILD__', 'v1'));
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const svg = (w, h, c) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/></svg>`;
const browser = await chromium.launch();
// الخادم المحاكى: البحث والإضافة، ومطابقة MyDramaList واستيرادها، وما طُلب منه
const asked = [];
// دراما مختلقة ليست في القائمة الحقيقية أبداً (Goblin الحقيقي دخلها باستيراد MyDramaList، E117)، يعيدها الخادم المحاكى لاسم «Goblin» في الصفحة المنسوخة
const GOBLIN = { k: 0, tmdb: 9990101, title: 'Lantern Keeper of the Han', year: 2016, season: 1, seasons: [[1, 16, 2016, 16]], film: { date: '2016-12-02', status: 'Ended', genres: [18, 10765], lang: 'ko', rating: 8.6, votes: 3155, poster: '/goblin.jpg', backdrop: '/goblin-b.jpg', seasons: 1, episodes: 16, sa: [[1, 16, 16]] } };
const api = async route => { const b = JSON.parse(route.request().postData() || '{}'); asked.push(b);
  const ok = j => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
  if (b.password !== 'pw') return route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"password"}' });
  if (b.action === 'mdl') return ok({ items: b.items.map(it => it.title === 'Goblin' ? { ...GOBLIN, k: it.k } : { k: it.k, miss: 1 }) });
  if (b.action === 'import') return ok({ added: b.items.length });
  // بطاقة اطلاع (E118: مسلسل جديد في مكتبة Trakt): كوري، وغير كوري، وأنمي (يوسمه الخادم)، ورقم لا يعرفه TMDB
  if (b.action === 'preview') { const F = { 9990201: { title: 'Han River Letters', year: 2024, lang: 'ko' }, 9990202: { title: 'Fresh Sitcom', year: 2023, lang: 'en' }, 9990203: { title: 'Fresh Anime', year: 2024, lang: 'ja', anime: 1 } }[b.tmdb];
    if (!F) return route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"tmdb"}' });
    return ok({ film: { id: 't' + b.tmdb, tmdb: b.tmdb, kind: 'tv', ...F, genres: [18], status: 'Returning Series', seasons: 1, episodes: 8, sa: [[1, 8, 8]], poster: null }, providers: {} }); }
  if (b.action === 'search') return ok({ parsed: { title: b.q, year: null }, candidates: /unknown/i.test(b.q) ? [{ tmdb: 4444, kind: 'tv', title: 'Some Unknown Drama', year: 2020, lang: 'ko' }]
    : [{ tmdb: 9999001, kind: 'movie', title: 'Test Korean Film', year: 2021, lang: 'ko' }, { tmdb: 9999002, kind: 'tv', title: 'Test K-Drama', year: 2022, lang: 'ko' }, { tmdb: 9999003, kind: 'tv', title: 'Test Sitcom', year: 2020, lang: 'en' }] });
  if (b.action === 'add') { const tv = b.kind === 'tv', f = { 4444: { title: 'Some Unknown Drama', year: 2020, lang: 'ko' }, 9999001: { title: 'Test Korean Film', year: 2021, lang: 'ko' }, 9999002: { title: 'Test K-Drama', year: 2022, lang: 'ko' }, 9999003: { title: 'Test Sitcom', year: 2020, lang: 'en' } }[b.tmdb];
    return ok({ state: 'added', film: { id: (tv ? 't' : 'm') + b.tmdb, tmdb: b.tmdb, kind: b.kind, ...f, genres: [18], status: 'Ended', seasons: tv ? 1 : undefined, episodes: tv ? 10 : undefined, poster: null, src: 'added', addedAt: new Date().toISOString() }, providers: {} }); }
  return route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"x"}' }); };
// acc: خادم ربط الحسابات المحاكى (/api/accounts)، وlinked: Trakt مربوط في هذا المتصفح، وclock: ساعة تُقدَّم (page.clock.fastForward)
async function open({ w = 1280, h = 900, touch = false, log = null, path: p = '/drama/', pass = ['filmsg.pass', 'pw'], acc = null, linked = false, clock = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: touch, hasTouch: touch, locale: 'ar-SA' });
  await ctx.route(/image\.tmdb\.org/, r => r.fulfill({ contentType: 'image/svg+xml', body: svg(342, 513, '#3b4a6b') }));
  await ctx.route(/\/api\/add-film/, api); if (acc) await ctx.route(/\/api\/accounts/, acc);
  await ctx.route(u => !u.href.startsWith(base) && !/image\.tmdb\.org/.test(u.href), r => r.abort());
  await ctx.addInitScript(([l, ln, pk, pv]) => { try { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); if (pk) localStorage.setItem(pk, pv); if (l) localStorage.setItem('filmsg.progress', l);
    if (ln) localStorage.setItem('accounts.on', JSON.stringify({ links: { trakt: { on: true, since: 1, ready: true }, letterboxd: { on: false, ready: true } }, at: Date.now() })); } catch {} }, [log ? JSON.stringify(log) : '', linked, ...(pass || [])]);
  const page = await ctx.newPage(), errs = []; if (clock) await page.clock.install(); page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errs.push(m.text()); });
  await page.goto(base + p); await page.waitForSelector('.tk:not([hidden])', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(700);
  const P = () => page.evaluate(() => JSON.parse(localStorage.getItem('filmsg.progress') || '{}'));
  return { ctx, page, errs, P }; }
const range = (s, a, b) => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => [`${s}-${a + i}`, 1]));

console.log('\n== البوابتان على قائمة واحدة');
{ const { ctx, page, errs } = await open();
  const d = await page.evaluate(() => ({ title: document.title, h1: document.querySelector('.top h1').textContent.trim(), ids: [...document.querySelectorAll('#grid article.tk')].map(a => a.id.slice(2)),
    font: getComputedStyle(document.querySelector('.dr-name')).fontFamily.split(',')[0].replace(/"/g, ''), fontOk: document.fonts.check('700 40px Dramati', 'دراماتي'),
    add: document.querySelector('.top .add .add-t').textContent, mdl: !!document.querySelector('.top .mdl-b'), lbx: document.querySelector('.top .lbx-b')?.textContent || '', dot: document.querySelector('.top .lbx-b .tk-dot')?.dataset.s,
    tabs: [...document.querySelectorAll('.tabs button')].map(b => b.dataset.v), tv: document.body.classList.contains('tvhall'), tonight: document.getElementById('tonight').hidden }));
  check('«دراماتي»: عنوانها باسمها بخطه (النستعليق المقتطع)، وأزرار MyDramaList وTrakt (بنقطة حاله: لم يُربط) و«أضف دراما» بلا Letterboxd، وقاعتها قاعة المسلسلات بلا «اقتراح الليلة» للأفلام',
    d.title === 'دراماتي' && d.h1 === 'دراماتي' && d.font === 'Dramati' && d.fontOk && d.add === 'أضف دراما' && d.mdl && d.lbx === 'Trakt' && d.dot === 'off' && d.tabs.join() === 'tv,series' && d.tv && d.tonight, d);
  check(`ومسلسلاتها الكورية وحدها (${KR.length}) بلا فيلم ولا مسلسل غيرها`, d.ids.length === KR.length && d.ids.every(id => KR.includes(id)), d.ids);
  await page.goto(base + '/films/'); await page.waitForSelector('.tk:not([hidden])'); await page.click('.tabs button[data-v=tv]'); await page.waitForTimeout(400);
  const f = await page.evaluate(() => ({ ids: [...document.querySelectorAll('#grid article.tk')].map(a => a.id.slice(2)), h1: document.getElementById('h1w').textContent, lbx: !!document.querySelector('.top .lbx-b'), mdl: !!document.querySelector('.top .mdl-b') }));
  check('و«قائمة أفلامي» بلا المسلسلات الكورية (مسلسلاتها ما سواها)، وأفلامها الكورية باقية فيها، وزرّها Trakt في قاعة المسلسلات كما كان', f.ids.length >= TVO.length && !f.ids.some(id => KR.includes(id)) && f.h1 === 'مسلسلاتي' && f.lbx && !f.mdl, { n: f.ids.length, kr: f.ids.filter(id => KR.includes(id)) });
  const km = films.films.find(x => x.kind === 'movie' && x.lang === 'ko' && !x.adult);
  await page.click('.tabs button[data-v=grid]'); await page.waitForTimeout(300);
  check('والفيلم الكوري في قاعة أفلامها', !!km && await page.locator(`#f-${km.id}`).count() === 1, km?.id);
  // الرابط المباشر لدراما كورية في «قائمة أفلامي» يذهب إلى «دراماتي» وبطاقتها مفتوحة، ولفيلم في «دراماتي» إلى «قائمة أفلامي»
  await page.goto('about:blank'); await page.goto(base + '/films/#t93405'); await page.waitForURL(u => new URL(u).pathname === '/drama/', { timeout: 8000 }).catch(() => {}); await page.waitForSelector('#sheet[open]', { timeout: 8000 }).catch(() => {});
  const r1 = await page.evaluate(() => [location.pathname + location.hash, !!document.querySelector('#sheet[open]'), document.querySelector('#sheet-body h2')?.textContent]);
  await page.goto('about:blank'); await page.goto(base + `/drama/#${km.id}`); await page.waitForURL(u => new URL(u).pathname === '/films/', { timeout: 8000 }).catch(() => {}); await page.waitForSelector('#sheet[open]', { timeout: 8000 }).catch(() => {});
  const r2 = await page.evaluate(() => [location.pathname, !!document.querySelector('#sheet[open]')]);
  check('والروابط المباشرة إلى مكان كل عمل: دراما كورية من «قائمة أفلامي» تُفتح بطاقتها في «دراماتي»، وفيلم من «دراماتي» في «قائمة أفلامي»', r1[0] === '/drama/#t93405' && r1[1] && r2[0] === '/films/' && r2[1], [r1, r2]);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

console.log('\n== «التالي لك» على الحلقات');
{ const { ctx, page, errs, P } = await open({ log: { films: {}, eps: { t93405: { '1-1': 1, '1-2': 1, '1-4': 1 }, t70593: range(1, 1, 6) }, lw: { t93405: Date.now() - 6e4, t70593: Date.now() - 864e5 } } });
  await page.waitForTimeout(500);
  const a = await page.evaluate(() => { const b = document.getElementById('cp'); return { shown: !b.hidden, cap: b.querySelector('small').textContent, t: b.querySelector('b').textContent, how: b.dataset.how,
    nx: document.querySelector('#f-t93405')?.dataset.nx, pill: document.querySelector('#f-t93405 .poster')?.dataset.nx, hole: !!document.querySelector('#f-t93405 .holes i[data-k="1-3"].nxk'), label: b.getAttribute('aria-label') }; });
  check('البوصلة على الدراما التي علّمت فيها آخراً، وبالترتيب الصارم: الحلقة التي فاتتك (الثالثة، وقد شاهدت الرابعة) لا التي بعد آخر ما شاهدت', a.shown && a.cap === 'فاتتك' && a.t === 'Squid Game' && a.how === 'gap' && a.nx === 'gap' && a.pill === 'فاتتك' && a.hole && /الحلقة 3 من الموسم 1/.test(a.label), a);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300);
  await page.click('#cp'); await page.waitForTimeout(1600);
  const t = await page.evaluate(() => { const r = document.getElementById('f-t93405').getBoundingClientRect(); return { inView: r.top < innerHeight && r.bottom > 0, toast: document.getElementById('toast').textContent }; });
  check('والضغط يوصلك إلى تذكرتها، والإشعار يسمّي الحلقة ويعرض «شاهدتها»', t.inView && /فاتتك: .*Squid Game.*الحلقة 3 من الموسم 1/.test(t.toast) && /شاهدتها/.test(t.toast), t);
  await page.click('#toast button'); await page.waitForTimeout(700);
  const b = await page.evaluate(() => { const c = document.getElementById('cp'); return { cap: c.querySelector('small').textContent, label: c.getAttribute('aria-label') }; }), p1 = await P();
  check('و«شاهدتها» تخرمها، فتمضي البوصلة إلى ما بعد آخر ما شاهدت (الخامسة)', p1.eps.t93405['1-3'] === 1 && b.cap === 'حلقتك التالية' && /الحلقة 5 من الموسم 1/.test(b.label), [p1.eps.t93405, b]);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

console.log('\n== استيراد قائمة MyDramaList');
{ const { ctx, page, errs, P } = await open({ log: { films: {}, eps: {} } }); asked.length = 0;
  await page.click('.top .mdl-b'); await page.waitForSelector('#mdl[open] #md-text');
  await page.fill('#md-text', A); await page.click('#mdl .md-form button[type=submit]'); await page.waitForTimeout(300);
  const s = await page.evaluate(() => ({ sum: document.querySelector('#mdl .md-sum')?.textContent || '', n: document.querySelectorAll('#mdl .md-list li').length, trk: !!document.querySelector('#mdl .md-trk') }));
  check('اللصق يقرأ القائمة ويقول ما سيُستورد وما يُترك ولماذا، والمزامنة مع Trakt تحتها', s.n === 6 && /6 درامات كورية/.test(s.sum) && /أشاهده 3/.test(s.sum) && /أكملته 2/.test(s.sum) && /سأشاهده 1/.test(s.sum) && /فيلماً واحداً \(مكانها «قائمة أفلامي»\)/.test(s.sum) && /1 من بلدان أخرى/.test(s.sum) && s.trk, s);
  await page.click('#mdl [data-act=mdl-go]'); await page.waitForFunction(() => !document.querySelector('#mdl .lbx-imp') && /عُلّم|معلَّم/.test(document.querySelector('#mdl .msg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const p = await P(), m = asked.find(x => x.action === 'mdl'), im = asked.find(x => x.action === 'import');
  const r = await page.evaluate(() => ({ msg: document.querySelector('#mdl .msg')?.textContent || '', miss: [...document.querySelectorAll('#mdl .md-miss [data-act=mdl-find]')].map(b => b.textContent), goblin: !!document.getElementById('f-t9990101'), pend: JSON.parse(localStorage.getItem('filmsg.pending') || '[]').map(x => x.film.id) }));
  check('ما في القائمة يُطابق محلياً (Kingdom، وVincenzo، ولاحقة «Squid Game Season 2» بموسمه)، والخادم يُسأل عمّا سواه وحده',
    !!m && m.items.map(x => x.title).sort().join('|') === ['18 Again', 'Goblin', 'Some Unknown Drama'].sort().join('|'), m?.items);
  check('وما ليس في القائمة يُضاف بإيداع واحد (from: mydramalist) ويظهر هنا فوراً بتذكرته، ويُحفظ حتى يصل في البناء', im?.from === 'mydramalist' && im.items.map(x => x.tmdb).join() === '9990101' && r.goblin && r.pend.includes('t9990101'), [im, r]);
  check('والحلقات كما في القائمة هناك: «Completed» الموسم كله (الثاني من Squid Game، وGoblin)، و«Watching» ما شاهدته (أول 3 من Kingdom)، و«Plan to Watch» «سأشاهده»',
    Object.keys(p.eps?.t93405 || {}).sort().join() === Object.keys(range(2, 1, 7)).sort().join() && Object.keys(p.eps?.t9990101 || {}).length === 16 && Object.keys(p.eps?.t70593 || {}).sort().join() === '1-1,1-2,1-3'
    && p.films?.t117376 === 'next' && p.lw?.t70593 > 0 && !p.eps?.t93405?.['1-1'], p);
  check('والتقرير يقول ما عُلّم وما أُضيف، وما لم يُعرف بثقة أزرار لاختياره', /أكملت درامتين/.test(r.msg) && /أُضيف منها إلى قائمتك دراما واحدة/.test(r.msg) && r.miss.length === 2 && r.miss.some(x => /Some Unknown Drama/.test(x)), r);
  // ما لم يُعرف: يُختار من «أضف دراما» فتُعلَّم حلقاته حين يُضاف
  const i = r.miss.findIndex(x => /Some Unknown Drama/.test(x));
  await page.locator('#mdl [data-act=mdl-find]').nth(i).click(); await page.waitForSelector('#add[open]'); await page.waitForTimeout(300);
  const q = await page.inputValue('#add-q'); await page.waitForSelector('#cands [data-act=add-pick]', { timeout: 8000 }).catch(() => {});
  await page.click('#cands [data-act=add-pick]'); await page.waitForTimeout(1200);
  const p2 = await P();
  check('«Some Unknown Drama»: يفتح «أضف دراما» باسمه وسنته، والمسلسل الذي تضيفه منه تُعلَّم حلقاته كما هناك (2 من 10)', q === 'Some Unknown Drama 2020' && Object.keys(p2.eps?.t4444 || {}).sort().join() === '1-1,1-2', [q, p2.eps?.t4444]);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

console.log('\n== الصفحة كما هي اليوم، وكلمة السر المحفوظة في بوابة أخرى');
{ // كلمة سر الموقع محفوظة في هذا المتصفح من «أضف أنمي» وحدها (animeg.pass): لا تُطلب هنا، وتُحفظ لـ«أضف دراما» حين يقبلها الخادم
  const { ctx, page, errs, P } = await open({ log: { films: {}, eps: {} }, pass: ['animeg.pass', 'pw'] }); asked.length = 0;
  await page.click('.top .mdl-b'); await page.waitForSelector('#mdl[open] #md-text'); await page.fill('#md-text', R); await page.click('#mdl .md-form button[type=submit]'); await page.waitForTimeout(300);
  const pre = await page.evaluate(() => ({ pw: !!document.getElementById('md-pw'), sum: document.querySelector('#mdl .md-sum')?.textContent || '' }));
  await page.click('#mdl [data-act=mdl-go]'); await page.waitForFunction(() => !document.querySelector('#mdl .lbx-imp') && /عُلّم|معلَّم/.test(document.querySelector('#mdl .msg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const p = await P(), st = await page.evaluate(() => ({ saved: localStorage.getItem('filmsg.pass'), msg: document.querySelector('#mdl .msg')?.textContent || '' }));
  check('كلمة السر المحفوظة من بوابة أخرى تكفي: لا خانة لها في الاستيراد، والخادم يُسأل بها، وتُحفظ هنا', !pre.pw && /6 درامات كورية/.test(pre.sum) && asked.some(x => x.action === 'mdl' && x.password === 'pw') && st.saved === 'pw', [pre, st, asked.map(x => x.action)]);
  check('وما في «Watching» بلا حلقة (0/12) «أشاهده» (E119)، و«Plan to Watch» «سأشاهده»، وما شوهد منه حلقاته، و«Completed» موسمه',
    p.films?.t99966 === 'now' && p.films?.t113268 === 'next' && Object.keys(p.eps?.t70593 || {}).sort().join() === '1-1,1-2,1-3' && Object.keys(p.eps?.t117376 || {}).length === 20
    && Object.keys(p.eps?.t69087 || {}).sort().join() === Object.keys(range(2, 1, 12)).sort().join() && !p.eps?.t99966 && /وبدأت درامتين، و«سأشاهده» على دراما واحدة/.test(st.msg), [p, st.msg]);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }
{ // وكلمة مرفوضة من بوابة أخرى (كلمة الألعاب مفردة): تُطلب كلمة السر هنا ولا تُعاد المرفوضة
  const { ctx, page, errs } = await open({ log: { films: {}, eps: {} }, pass: ['gamesg.pass', 'other'] }); asked.length = 0;
  await page.click('.top .mdl-b'); await page.waitForSelector('#mdl[open] #md-text'); await page.fill('#md-text', R); await page.click('#mdl .md-form button[type=submit]'); await page.waitForTimeout(300);
  await page.click('#mdl [data-act=mdl-go]'); await page.waitForFunction(() => /كلمة السر غير صحيحة/.test(document.querySelector('#mdl .msg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const a = await page.evaluate(() => ({ msg: document.querySelector('#mdl .msg')?.textContent || '', pw: !!document.getElementById('md-pw'), games: localStorage.getItem('gamesg.pass') }));
  await page.fill('#md-pw', 'pw'); await page.click('#mdl [data-act=mdl-go]'); await page.waitForFunction(() => /عُلّم|معلَّم/.test(document.querySelector('#mdl .msg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const b = await page.evaluate(() => ({ msg: document.querySelector('#mdl .msg')?.textContent || '', saved: localStorage.getItem('filmsg.pass') }));
  check('المرفوضة تُظهر خانة كلمة السر (وتبقى محفوظة لبوابتها)، والصحيحة تُكمل الاستيراد وتُحفظ', /غير صحيحة/.test(a.msg) && a.pw && a.games === 'other' && /عُلّم/.test(b.msg) && b.saved === 'pw', [a, b]);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

{ // أجزاء الموسم الواحد: «Part 2» مكتملاً (4 حلقات) يعلّم ما قبله معه (8)، و«Part 2» في «Plan to Watch» «سأشاهده» بلا حلقة
  const PT = ['#\tTitle\tStatus\tCountry\tYear\tType\tScore\tProgress', '1\tAll of Us Are Dead Part 2\tCompleted\tSouth Korea\t2022\tDrama\t9.0\t− 4/4 +', '2\tThe Uncanny Counter: Part 2\tPlan to Watch\tSouth Korea\t2020\tDrama\t\t− 0/8 +'].join('\n');
  const { ctx, page, errs, P } = await open({ log: { films: {}, eps: {} } }); asked.length = 0;
  await page.click('.top .mdl-b'); await page.waitForSelector('#mdl[open] #md-text'); await page.fill('#md-text', PT); await page.click('#mdl .md-form button[type=submit]'); await page.waitForTimeout(300);
  await page.click('#mdl [data-act=mdl-go]'); await page.waitForFunction(() => /عُلّم|معلَّم/.test(document.querySelector('#mdl .msg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const p = await P();
  check('أجزاء الموسم: تُطابق بمسلسلها في القائمة بلا سؤال الخادم، والمكتمل منها يعلّم حلقاته وما قبلها (8)، وما في «Plan to Watch» «سأشاهده» بلا حلقة',
    !asked.some(x => x.action === 'mdl') && Object.keys(p.eps?.t99966 || {}).sort().join() === Object.keys(range(1, 1, 8)).sort().join() && p.films?.t113268 === 'next' && !p.eps?.t113268, [asked.map(x => x.action), p]);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

console.log('\n== ما يحسمه data/films/drama.json (kd)');
{ // مسلسل لغته في TMDB غير الكورية يُدخله kd: 1 «دراماتي» (Pachinko)، وكوري يُخرجه kd: 0 إلى «قائمة أفلامي»
  const en = films.films.find(f => f.kind === 'tv' && f.lang === 'en' && f.kd == null && !f.adult && f.sa), ko = 't70593';
  const { ctx, page, errs } = await open();
  await ctx.route(/films\/data\/films\.json/, async r => { const j = JSON.parse(JSON.stringify(films)); for (const f of j.films) { if (f.id === en.id) f.kd = 1; if (f.id === ko) f.kd = 0; } await r.fulfill({ contentType: 'application/json', body: JSON.stringify(j) }); });
  await page.goto(base + '/drama/'); await page.waitForSelector('.tk:not([hidden])'); await page.waitForTimeout(400);
  const d = await page.evaluate(() => [...document.querySelectorAll('#grid article.tk')].map(a => a.id.slice(2)));
  await page.goto(base + '/films/'); await page.waitForSelector('.tk:not([hidden])'); await page.click('.tabs button[data-v=tv]'); await page.waitForTimeout(400);
  const f = await page.evaluate(() => [...document.querySelectorAll('#grid article.tk')].map(a => a.id.slice(2)));
  check('kd: 1 يدخل مسلسلاً غير كوري اللغة «دراماتي» ويخرجه من «قائمة أفلامي»، وkd: 0 بالعكس', d.includes(en.id) && !d.includes(ko) && d.length === KR.length && f.includes(ko) && !f.includes(en.id), { en: en.id, d, inFilms: [f.includes(ko), f.includes(en.id)] });
  await page.goto(base + '/'); await page.waitForFunction(() => /\d/.test(document.querySelector('.door.drama [data-stat]')?.textContent || ''));
  const st = await page.evaluate(() => document.querySelector('.door.drama [data-stat]').textContent);
  check('وعدّاد باب القاعة يتبعه', st.includes(nShows(KR.length)), st);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

console.log('\n== الإضافة من البوابتين');
{ const { ctx, page, errs } = await open({ log: { films: {} } });
  await page.click('.top .add'); await page.fill('#add-q', 'test'); await page.click('#add-form button[type=submit]'); await page.waitForSelector('#cands .cand');
  const c = await page.evaluate(() => [...document.querySelectorAll('#cands .cand')].map(x => [x.querySelector('b').textContent, x.querySelector('[data-act=add-pick]')?.textContent || '', x.querySelector('small').textContent]));
  check('في «دراماتي» الدراما الكورية أولاً، وما مكانه «قائمة أفلامي» زرّه يقول ذلك', c[0]?.[0] === 'Test K-Drama' && c[0][1] === 'أضفه' && /مسلسل كوري/.test(c[0][2]) && c.slice(1).every(x => x[1] === 'أضفه إلى «قائمة أفلامي»'), c);
  await page.locator('#cands .cand', { hasText: 'Test Sitcom' }).locator('[data-act=add-pick]').click(); await page.waitForTimeout(700);
  const t = await page.evaluate(() => ({ toast: document.getElementById('toast').textContent, inGrid: !!document.getElementById('f-t9999003'), add: document.getElementById('add').open }));
  check('وإضافته من هنا تذهب إلى «قائمة أفلامي» (القائمة واحدة)، والإشعار يقول ذلك ويفتحه هناك، ولا يظهر هنا', /أُضيف «Test Sitcom» إلى «قائمة أفلامي»/.test(t.toast) && /افتحه هناك/.test(t.toast) && !t.inGrid && !t.add, t);
  await page.goto(base + '/films/'); await page.waitForSelector('.tk:not([hidden])'); await page.click('.tabs button[data-v=tv]'); await page.waitForTimeout(300);
  check('وهناك يظهر فوراً (من الحفظ المحلي)', await page.locator('#f-t9999003').count() === 1);
  await page.click('.top .add'); await page.fill('#add-q', 'test'); await page.click('#add-form button[type=submit]'); await page.waitForSelector('#cands .cand');
  const c2 = await page.evaluate(() => [...document.querySelectorAll('#cands .cand')].map(x => [x.querySelector('b').textContent, x.querySelector('[data-act=add-pick]')?.textContent || x.querySelector('a')?.textContent || '']));
  check('وفي «قائمة أفلامي» الدراما الكورية زرّها «أضفه إلى «دراماتي»»، وما أُضيف من قبل «افتحه هناك» أو بطاقته', c2.find(x => x[0] === 'Test K-Drama')?.[1] === 'أضفه إلى «دراماتي»' && c2.find(x => x[0] === 'Test Korean Film')?.[1] === 'أضفه', c2);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

console.log('\n== باب القاعة وعدّاده');
{ const { ctx, page, errs } = await open({ path: '/', log: { films: { m176: 'watched' }, eps: { t70593: { ...range(1, 1, 6), ...range(2, 1, 6) } } } });
  await page.waitForFunction(() => /\d/.test(document.querySelector('.door.drama [data-stat]')?.textContent || '') && /\d/.test(document.querySelector('.door.films [data-stat]')?.textContent || ''));
  const d = await page.evaluate(() => ({ drama: document.querySelector('.door.drama [data-stat]').textContent, films: document.querySelector('.door.films [data-stat]').textContent, href: document.querySelector('.door.drama').getAttribute('href'),
    nav: [...document.querySelectorAll('.hall-nav button')].map(b => b.dataset.to).join(), order: [...document.querySelectorAll('.door')].map(x => x.dataset.guide).join() }));
  const nf = films.films.filter(f => !f.adult && !(f.kind === 'tv' && isKr(f))).length;
  check(`باب «دراماتي» بين «قائمة أفلامي» و«ألعابي»، وعدّاده مسلسلاتها الكورية (${KR.length}) وما أكملته منها (Kingdom)`, d.href === 'drama/' && d.order === 'dc,marvel,anime,films,drama,games' && d.nav === d.order && d.drama === `شاهدت 1 من ${nShows(KR.length)}`, d);
  check(`وعدّاد «قائمة أفلامي» بلاها (${nf})، وما شاهدته منها وحده`, new RegExp(`^شاهدت 1 من ${nf} `).test(d.films), d.films);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

// ---------- التبادل المباشر مع Trakt (E118) ----------
console.log('\n== التبادل المباشر مع Trakt');
{ const bodies = [], peeks = []; let reply = null, dirtyNext = false, q = { wait: 0, nf: 0, w: [], x: [] };
  const links = () => ({ trakt: { on: true, since: 1, ready: true, at: Date.now(), q }, letterboxd: { on: false, ready: true } });
  const acc = async r => { const u = new URL(r.request().url()), b = JSON.parse(r.request().postData() || '{}'), ok = j => r.fulfill({ contentType: 'application/json', body: JSON.stringify(j) });
    if (u.pathname === '/api/accounts/peek') { peeks.push(b); const d = dirtyNext; dirtyNext = false; return ok({ dirty: d }); }
    if (u.pathname === '/api/accounts/sync') { bodies.push(b); return ok({ rev: { f: 1, s: 1 }, changes: [], links: links(), ...(reply ? reply(b) : {}) }); }
    if (u.pathname === '/api/accounts') return ok({ links: links() });
    return r.abort(); };
  const { ctx, page, errs, P } = await open({ log: { films: {}, eps: { t70593: range(1, 1, 3) } }, acc, linked: true, clock: true });
  const dot = () => page.evaluate(() => { const b = document.querySelector('.top .lbx-b'); return [b.querySelector('.tk-dot')?.dataset.s, b.getAttribute('aria-label')]; }), settle = (ms = 350) => page.waitForTimeout(ms);
  await page.clock.fastForward(1600); await settle(); const first = bodies[0], d0 = await dot();
  check('زر Trakt في رأس «دراماتي» ونقطته: مربوط ويتبادل، وأول مزامنة تحمل أرقام مسلسلات القائمة (ولا زائد عليها بعد)', d0[0] === 'ok' && /مربوط ويتبادل/.test(d0[1]) && first?.guide === 'films' && first.known?.includes(70593) && Array.isArray(first.known) && !first.extra?.length, [d0, first && Object.keys(first)]);
  bodies.length = 0; await page.click('#f-t70593 [data-act=punch]'); const d1 = await dot();
  await page.clock.fastForward(3000); await settle(); const d2 = await dot(), ed = bodies.flatMap(b => b.edits || []);
  check('حلقة تُخرم: النقطة تنبض حتى تُرسل (بعد ثوانٍ من خرمها) ثم تعود', d1[0] === 'go' && /يُرسل/.test(d1[1]) && d2[0] === 'ok' && ed.some(e => e.id === 'tv70593|1-4' && e.on === 1), [d1, d2, ed]);
  bodies.length = 0; await page.clock.fastForward(8500); await settle();
  check('وبعدها بثوانٍ مزامنة بلا تعديل، ليتأكد وصول ما أُرسل', bodies.length === 1 && !bodies[0].edits.length && !bodies[0].known, bodies.map(b => [b.edits.length, !!b.known]));
  // خرمتَ حلقة وغادرت الصفحة قبل أن تُرسل: تُرسل لحظة المغادرة بطلب يكمل بعدها (keepalive)
  bodies.length = 0; await page.evaluate(() => { window.__ka = []; const f = window.fetch; window.fetch = (u, o) => { if (String(u).includes('/api/accounts/sync')) window.__ka.push(!!o?.keepalive); return f(u, o); }; });
  await page.click('#f-t70593 [data-act=punch]'); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await settle();
  const lv = { n: bodies.length, ed: bodies.flatMap(b => b.edits || []).map(e => e.id).join(), ka: await page.evaluate(() => window.__ka.join()) };
  await page.evaluate(() => { delete document.hidden; }); await page.clock.fastForward(9000); await settle();
  check('حلقة تُخرم ثم تغادر الصفحة قبل أن تُرسل: تُرسل لحظة المغادرة بطلب يكمل بعدها، لا حين تعود', lv.n === 1 && lv.ed === 'tv70593|1-5' && lv.ka === 'true', lv);
  // والإزالة لا تُستعجل: مهلتها باقية ولو غادرت (علامة أُزيلت خطأً لا تمحو مشاهدة مسجّلة هناك)
  bodies.length = 0; await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('accounts.q') || '{}'); (all.films ||= {})['tv70593|1-1'] = { on: 0, t: Date.now() }; localStorage.setItem('accounts.q', JSON.stringify(all));
    Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await settle();
  const gone = bodies.length; await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('accounts.q')); delete all.films['tv70593|1-1']; localStorage.setItem('accounts.q', JSON.stringify(all)); delete document.hidden; });
  check('وإزالة علامة لا تُرسل لحظة المغادرة: مهلة التراجع باقية', gone === 0, gone);
  // المتابعة الحيّة: نظرة خفيفة كل نصف دقيقة والصفحة أمامك، والمزامنة حين يتغيّر شيء وحده
  bodies.length = 0; peeks.length = 0; await page.clock.fastForward(31e3); await settle();
  check('المتابعة الحيّة: بعد نصف دقيقة نظرة خفيفة برقم مراجعة المسلسلات، ولا مزامنة ما لم يتغيّر شيء', peeks.length === 1 && peeks[0].since === 1 && !bodies.length, [peeks, bodies.length]);
  dirtyNext = true; reply = () => ({ rev: { f: 1, s: 2 }, changes: [{ id: 't70593', e: ['1-6'], x: [], l: null, done: false }] }); await page.clock.fastForward(31e3); await settle(500);
  const p1 = await P(), t1 = await page.evaluate(() => document.getElementById('toast').textContent);
  check('وحين تقول النظرة «تغيّر» تجري المزامنة فيصل ما شوهد هناك (السادسة تُخرم هنا وحدها)', peeks.length === 2 && bodies.length === 1 && p1.eps.t70593['1-6'] === 1 && /وصل من Trakt تحديث مسلسل واحد/.test(t1), [peeks.length, bodies.length, p1.eps.t70593, t1]);
  reply = null; peeks.length = 0; bodies.length = 0; await page.clock.fastForward(6 * 60e3); await settle();
  const idle = peeks.length; await page.dispatchEvent('body', 'pointerdown'); await settle();
  check('وبلا لمسة خمس دقائق تتوقف النظرات، وأول لمسة بعدها تسأل في الحال', idle === 0 && peeks.length === 1, [idle, peeks.length]);
  bodies.length = 0; await page.clock.fastForward(25e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await settle();
  check('والعودة إلى الصفحة بعد ثوانٍ تزامن في الحال (لا بعد دقيقتين)', bodies.length === 1, bodies.length);
  // نافذة Trakt: حال التبادل، وكيف يجري، واستيراد MyDramaList منها
  await page.click('.top .lbx-b'); await page.waitForSelector('#trk[open]'); await settle();
  const w0 = await page.evaluate(() => ({ t: document.getElementById('trk-body').textContent, ok: !!document.querySelector('#trk .tk-st.ok'), mdl: !!document.querySelector('#trk .tk-mdl [data-act=mdl]') }));
  check('نافذة Trakt في «دراماتي»: مربوط، وكل ما عُلّم وصل، والتبادل مباشر بمواعيده، وصف استيراد MyDramaList', /مربوط ✓/.test(w0.t) && w0.ok && /كل ما علّمته هنا في سجلّك هناك/.test(w0.t) && /التبادل مباشر/.test(w0.t) && /خلال نصف دقيقة/.test(w0.t) && w0.mdl, w0);
  q = { wait: 3, nf: 2, w: [[70593, 2], [93405, 1]], x: [[117376, 2]] }; bodies.length = 0; await page.click('#trk [data-act=trk-sync]'); await settle(500);
  const w1 = await page.evaluate(() => ({ go: document.querySelector('#trk .tk-st.go p')?.textContent, goN: [...document.querySelectorAll('#trk .tk-st.go li')].map(li => li.textContent), no: document.querySelector('#trk .tk-st.no p')?.textContent, noN: [...document.querySelectorAll('#trk .tk-st.no li')].map(li => li.textContent),
    ltr: [...document.querySelectorAll('#trk .tk-nm li bdi')].every(b => b.dir === 'ltr') }));
  check('وما ينتظر التأكد هناك وما لم يعرفه Trakt: كل مسلسل في سطره باسمه وعدد حلقاته، و«زامن الآن» يطلبها في الحال (force)', /في الطريق إلى Trakt، ويتأكد وصوله بعد قليل/.test(w1.go) && w1.goN.join('|') === 'Kingdomحلقتان|Squid Game'
    && /لم يعرفه Trakt فيبقى هنا وحده/.test(w1.no) && w1.noN.join('|') === 'Vincenzoحلقتان' && w1.ltr && bodies[0]?.force === 1, [w1, bodies[0]?.force]);
  q = { wait: 12, nf: 2, w: [[1, 12]], x: [[2, 2]], gap: 5 }; await page.click('#trk [data-act=trk-sync]'); await settle(500);
  const w2 = await page.evaluate(() => document.getElementById('trk-body').textContent);
  check('وما لا اسم له هنا (من دليل آخر) يُعدّ: «12 تعديلاً» و«تعديلين»، وما غاب من Trakt دفعة واحدة فلم يُنقل يقال', /في الطريق إلى Trakt 12 تعديلاً، ويتأكد وصولها/.test(w2) && /لم يعرف Trakt تعديلين، فتبقى هنا وحدها/.test(w2) && /غاب من Trakt دفعة واحدة ما في 5 مسلسلات مما هنا/.test(w2), w2.slice(0, 700));
  q = { wait: 0, nf: 0, w: [], x: [] };
  // والمزامنة لا تمحو ما لصقته في نافذة الاستيراد
  await page.click('#trk [data-act=mdl]'); await page.waitForSelector('#mdl[open] #md-text'); await page.fill('#md-text', 'نص ملصوق'); bodies.length = 0;
  await page.clock.fastForward(25e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await settle(500);
  const keep = await page.evaluate(() => ({ v: document.getElementById('md-text').value, row: /مربوط ✓/.test(document.querySelector('#mdl .md-trk')?.textContent || ''), trk: document.getElementById('trk').open }));
  check('استيراد MyDramaList من نافذة Trakt، ومزامنة تجري وأنت تلصق لا تمحو ما لصقته (سطر Trakt وحده يتجدد)', bodies.length === 1 && keep.v === 'نص ملصوق' && keep.row && !keep.trk, [bodies.length, keep]);
  await page.evaluate(() => document.getElementById('mdl').close());
  // مسلسل أضفته للتو: رقمه يصل الخادم مع المزامنة التالية، لا بعد البناء
  await page.click('.top .add'); await page.fill('#add-q', 'test'); await page.click('#add-form button[type=submit]'); await page.waitForSelector('#cands .cand');
  await page.locator('#cands .cand', { hasText: 'Test K-Drama' }).locator('[data-act=add-pick]').click(); await page.waitForSelector('#sheet[open]'); await page.evaluate(() => document.getElementById('sheet').close()); bodies.length = 0;
  await page.clock.fastForward(25e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await settle(500);
  check('دراما أضفتها للتو: رقمها يُرسل مع المزامنة التالية (من القائمة، لا زائداً عليها)، فما تعلّمه فيها يصل Trakt قبل البناء', bodies.at(-1)?.known?.includes(9999002) && !bodies.at(-1).extra?.length, bodies.map(b => [b.known?.length, b.extra]));
  bodies.length = 0; await page.clock.fastForward(25e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await settle(500);
  check('ولا تُعاد الأرقام ما لم تتغيّر', bodies.length === 1 && !bodies[0].known, bodies.map(b => !!b.known));
  // قاعة المسلسلات في «قائمة أفلامي»: الزر نفسه بنقطته، ولا نقطة على Letterboxd في قاعة الأفلام
  await page.goto(base + '/films/'); await page.waitForSelector('.tk:not([hidden])'); await page.clock.fastForward(1600); await settle();
  const fm = await page.evaluate(() => ({ a: document.querySelector('.top .lbx-b').textContent, dot: !!document.querySelector('.top .lbx-b .tk-dot') })); await page.click('.tabs button[data-v=tv]'); await settle();
  const ft = await page.evaluate(() => ({ a: document.querySelector('.top .lbx-b').textContent, dot: document.querySelector('.top .lbx-b .tk-dot')?.dataset.s }));
  check('وفي «قائمة أفلامي»: زر Trakt بنقطته في قاعة المسلسلات، وLetterboxd بلا نقطة في قاعة الأفلام', fm.a === 'Letterboxd' && !fm.dot && ft.a === 'Trakt' && ft.dot === 'ok', [fm, ft]);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

console.log('\n== مسلسل جديد في مكتبة Trakt يظهر في الحال');
{ const bodies = []; let fresh = [{ tmdb: 9990201, title: 'Han River Letters', year: 2024 }, { tmdb: 9990202, title: 'Fresh Sitcom', year: 2023 }, { tmdb: 9990203, title: 'Fresh Anime', year: 2024 }, { tmdb: 9990204, title: 'Unknown', year: 2020 }, { tmdb: 70593, title: 'Kingdom', year: 2019 }];
  const links = { trakt: { on: true, since: 1, ready: true, at: Date.now(), q: { wait: 0, nf: 0, w: [], x: [] } }, letterboxd: { on: false, ready: true } };
  const acc = async r => { const u = new URL(r.request().url()), b = JSON.parse(r.request().postData() || '{}'), ok = j => r.fulfill({ contentType: 'application/json', body: JSON.stringify(j) });
    if (u.pathname === '/api/accounts/sync') { bodies.push(b); return ok({ rev: { f: 1, s: bodies.length }, links, fresh, changes: b.extra?.includes(9990201) ? [{ id: 't9990201', e: ['1-1', '1-2'], x: [], l: null, done: false }, { id: 't9990202', e: [], x: [], l: 1, done: false }] : [] }); }
    if (u.pathname === '/api/accounts') return ok({ links }); if (u.pathname === '/api/accounts/peek') return ok({ dirty: false }); return r.abort(); };
  const { ctx, page, errs, P } = await open({ log: { films: {}, eps: {} }, acc, linked: true, clock: true }); asked.length = 0;
  await page.clock.fastForward(1600); await page.waitForFunction(() => document.getElementById('f-t9990201'), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(700);
  const r = await page.evaluate(() => ({ here: !!document.getElementById('f-t9990201'), there: !!document.getElementById('f-t9990202'), anime: !!document.getElementById('f-t9990203'), toast: document.getElementById('toast').textContent,
    pend: JSON.parse(localStorage.getItem('filmsg.pending') || '[]').map(x => [x.film.id, x.film.src]), skip: Object.keys(JSON.parse(localStorage.getItem('filmsg.tkskip') || '{}')).sort().join() }));
  const pv = asked.filter(x => x.action === 'preview').map(x => x.tmdb).sort().join(), p = await P();
  check('الجديد في مكتبتك هناك تُجلب بطاقته في الحال: الكوري يظهر هنا بتذكرته، وغيره مكانه «قائمة أفلامي»، والأنمي يُتخطى، وما في القائمة لا يُسأل عنه',
    r.here && !r.there && !r.anime && pv === '9990201,9990202,9990203,9990204' && JSON.stringify(r.pend) === '[["t9990201","tknew"],["t9990202","tknew"]]', [r, pv]);
  check('والإشعار يقول ما وصل وأين مكانه، ولا يمحوه إشعار ثانٍ بحلقاته', /وصل من مكتبتك في Trakt مسلسلان: 1 هنا و1 في «قائمة أفلامي»/.test(r.toast), r.toast);
  check('وما تُخطّي (الأنمي) أو تعذّر (لا يعرفه TMDB) لا يُسأل عنه مرة أخرى في هذا المتصفح', r.skip === '9990203,9990204', r.skip);
  const ex = bodies.find(b => b.extra?.length);
  check('ثم يُرسل رقماهما زائدَين على القائمة (extra) لا منها، فتصل حلقات ما شوهد منه هناك وتُخرم (1-1 و1-2)، و«سأشاهده» لما في قائمة المشاهدة',
    !!ex && ex.extra.slice().sort().join() === '9990201,9990202' && !ex.known.includes(9990201) && !ex.known.includes(9990202) && ex.known.includes(70593) && p.eps?.t9990201?.['1-1'] === 1 && p.eps.t9990201['1-2'] === 1 && p.films?.t9990202 === 'next', [ex && [ex.extra, ex.known.length], p.eps?.t9990201, p.films]);
  await page.click('#f-t9990201 .poster, #f-t9990201 [data-act=open]').catch(() => {}); await page.waitForSelector('#sheet[open]', { timeout: 4000 }).catch(() => {});
  const note = await page.evaluate(() => document.getElementById('sheet-body')?.textContent || '');
  check('وبطاقته تقول من أين جاء', /وصل من مكتبتك في Trakt للتو/.test(note), note.slice(0, 200)); await page.evaluate(() => document.getElementById('sheet').open && document.getElementById('sheet').close());
  const n0 = asked.filter(x => x.action === 'preview').length; await page.clock.fastForward(25e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(600);
  check('ومزامنة بعدها بالقائمة نفسها لا تجلب شيئاً مرة أخرى', asked.filter(x => x.action === 'preview').length === n0, asked.filter(x => x.action === 'preview').length);
  await page.goto(base + '/films/'); await page.waitForSelector('.tk:not([hidden])'); await page.click('.tabs button[data-v=tv]'); await page.waitForTimeout(400);
  check('وغير الكوري يظهر في قاعة المسلسلات هناك من الحفظ المحلي، وهو «سأشاهده»', await page.locator('#f-t9990202').count() === 1 && await page.locator('#f-t9990201').count() === 0 && (await page.getAttribute('#f-t9990202', 'class')).includes('next'));
  // لم يُبنَ بعد ثلاثة أيام (أزلته من Trakt قبل أن تحمله دفعته إلى الملف): يُترك
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('filmsg.pending')); p[0].film.addedAt = new Date(Date.now() - 4 * 86400e3).toISOString(); localStorage.setItem('filmsg.pending', JSON.stringify(p)); }); fresh = [];
  await page.goto(base + '/drama/'); await page.waitForSelector('.tk:not([hidden])'); await page.waitForTimeout(500);
  const left = await page.evaluate(() => ({ card: !!document.getElementById('f-t9990201'), pend: JSON.parse(localStorage.getItem('filmsg.pending') || '[]').map(x => x.film.id).join() }));
  check('وما وصل من هناك ولم يدخل البناء بعد ثلاثة أيام يُترك، والباقي باقٍ', !left.card && left.pend === 't9990202', left);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

// ---------- «أشاهده» قبل أن تخرم حلقة (E119) ----------
console.log('\n== «أشاهده» قبل أن تخرم حلقة');
{ const bodies = []; let reply = null;
  const links = { trakt: { on: true, since: 1, ready: true, at: Date.now(), q: { wait: 0, nf: 0, w: [], x: [] } }, letterboxd: { on: false, ready: true } };
  const acc = async r => { const u = new URL(r.request().url()), b = JSON.parse(r.request().postData() || '{}'), ok = j => r.fulfill({ contentType: 'application/json', body: JSON.stringify(j) });
    if (u.pathname === '/api/accounts/peek') return ok({ dirty: false });
    if (u.pathname === '/api/accounts/sync') { bodies.push(b); const c = reply ? reply(b) : []; reply = null; return ok({ rev: { f: 1, s: 1 + bodies.length }, changes: c, links }); }
    if (u.pathname === '/api/accounts') return ok({ links }); return r.abort(); };
  // Kingdom تشاهده (3 حلقات)، وAll of Us Are Dead لم تبدأه
  const { ctx, page, errs, P } = await open({ log: { films: {}, eps: { t70593: range(1, 1, 3) } }, acc, linked: true, clock: true });
  const id = 't99966', sent = () => bodies.flatMap(b => b.edits || []).filter(e => e.id === id).map(e => String(e.s)), settle = (ms = 300) => page.waitForTimeout(ms);
  const ui = () => page.evaluate(id => { const el = document.getElementById('f-' + id), sh = document.getElementById('sheet');
    return { cls: el?.className || '', hl: el?.querySelector('.hl')?.textContent || '', nx: el?.querySelector('.holes i.nx')?.dataset.k || '', punch: el?.querySelector('[data-act=punch]')?.getAttribute('aria-label') || '',
      acts: sh.open ? [...sh.querySelectorAll('.tv-acts .btn')].map(b => `${b.textContent.trim()}${b.getAttribute('aria-pressed') === 'true' ? '✓' : ''}`) : [],
      tn: sh.open ? sh.querySelector('.tn h3')?.textContent || '' : '', chip: document.querySelector('#chips [data-v=watching]')?.textContent.replace(/\s+/g, ' ').trim() || '',
      hero: [document.querySelector('#ne-in .lbl')?.textContent, document.getElementById('ne-h')?.textContent, document.querySelector('#ne-in .ne-ep b')?.textContent], rail: document.querySelector(`#ne-in .ne-s[data-id="${id}"] small`)?.textContent || '', cp: document.getElementById('cp')?.getAttribute('aria-label') || '' }; }, id);
  await page.clock.fastForward(1600); await settle(); const c0 = await ui();
  await page.click(`#f-${id} .poster`); await page.waitForSelector('#sheet[open] .tv-acts'); const a0 = await ui();
  check('بطاقة دراما لم تبدأها: «سأشاهده» و«أشاهده» و«شاهدته من قبل»، ولا شيء مضغوط، وقسمها «ابدأ من أوله»', a0.acts.join('|') === 'سأشاهده|أشاهده|شاهدته من قبل' && a0.tn === 'ابدأ من أوله' && /أشاهده 1/.test(c0.chip), [a0.acts, a0.tn, c0.chip]);
  bodies.length = 0; await page.click('#sheet .tv-acts [data-v=now]'); await settle(); const a1 = await ui(), p1 = await P();
  check('«أشاهده»: في سجلّك كذلك بلا حلقة مخرومة، والزر مضغوط وحده، وقسمها «حلقتك التالية»', p1.films[id] === 'now' && !p1.eps?.[id] && a1.acts.join('|') === 'سأشاهده|أشاهده✓|شاهدته من قبل' && a1.tn === 'حلقتك التالية', [p1.films[id], p1.eps?.[id], a1.acts, a1.tn]);
  await page.evaluate(() => document.getElementById('sheet').close()); await settle(); const t1 = await ui();
  check('وتذكرتها «تشاهده الآن من أوله»، وحلقتها التالية الأولى (ثقبها وزر الخرّامة)، وتُعدّ في «أشاهده»', /watching/.test(t1.cls) && t1.hl === 'تشاهده الآن من أوله' && t1.nx === '1-1' && /الحلقة 1 من الموسم 1/.test(t1.punch) && /أشاهده 2/.test(t1.chip), t1);
  check('وفي «حلقتك التالية» أعلى القاعة بين مسلسلاتك الجارية (م1 · ح1)، والبوصلة إليها (أحدث ما تشاهده)', t1.hero[0] === 'حلقتك التالية' && t1.rail === 'م1 · ح1' && /حلقتك التالية في All of Us Are Dead: الحلقة 1 من الموسم 1/.test(t1.cp), [t1.hero, t1.rail, t1.cp]);
  await page.clock.fastForward(3000); await settle();
  check('ويصل Trakt «أشاهده» (قائمة المشاهدة هناك، والمحور يحمله باسمه)', sent().join() === 'now', bodies.map(b => b.edits));
  // الخرم: أول حلقة تُسقط «أشاهده» (حاله من حلقاته)، والتراجع يعيده
  bodies.length = 0; await page.click(`#f-${id} [data-act=punch]`); await settle(); const p2 = await P(), t2 = await ui();
  check('خرم الحلقة الأولى: تُعلَّم، و«أشاهده» يسقط (حاله من حلقاته: شاهدت 1 من 12)', !p2.films[id] && p2.eps?.[id]?.['1-1'] === 1 && /شاهدت 1 من 12/.test(t2.hl), [p2.films[id], p2.eps?.[id], t2.hl]);
  await page.click('#toast button'); await settle(); const p3 = await P(), t3 = await ui();
  await page.clock.fastForward(9000); await settle();
  check('والتراجع يعيده «أشاهده» بلا حلقة، وما يصل Trakt آخر ما صار: «أشاهده» والحلقة بلا علامة', p3.films[id] === 'now' && !p3.eps?.[id] && t3.hl === 'تشاهده الآن من أوله' && sent().join() === 'now'
    && bodies.flatMap(b => b.edits || []).find(e => e.id === 'tv99966|1-1')?.on === 0, [p3.films[id], p3.eps?.[id], sent(), bodies.map(b => b.edits)]);
  // «سأشاهده» يحلّ محله، و«أشاهده» ثانية يُلغيه
  await page.goto(base + `/drama/#${id}`); await page.waitForSelector('#sheet[open] .tv-acts'); await page.clock.fastForward(1600); await settle(); bodies.length = 0;
  await page.click('#sheet .tv-acts [data-v=next]'); await settle(); const a4 = await ui(), p4 = await P();
  await page.click('#sheet .tv-acts [data-v=next]'); await settle(); await page.click('#sheet .tv-acts [data-v=now]'); await settle(); await page.click('#sheet .tv-acts [data-v=now]'); await settle(); const p5 = await P(), a5 = await ui();
  await page.clock.fastForward(9000); await settle();
  check('«سأشاهده» يحلّ محل «أشاهده» (زر واحد مضغوط)، والضغط ثانية يُلغي كلاً منهما', p4.films[id] === 'next' && a4.acts.join('|') === 'سأشاهده✓|أشاهده|شاهدته من قبل' && !p5.films[id] && a5.acts.join('|') === 'سأشاهده|أشاهده|شاهدته من قبل' && a5.tn === 'ابدأ من أوله', [p4.films[id], a4.acts, p5.films[id], a5.acts]);
  check('وآخر ما يصل Trakt الإلغاء', sent().at(-1) === 'null', sent());
  // ما يصل من Trakt والأجهزة الأخرى: l = 2 «أشاهده»، و1 «سأشاهده»، و0 خرج منهما، وما فيه حلقات حاله منها
  await page.evaluate(() => document.getElementById('sheet').close());
  const pull = async c => { reply = () => c; await page.clock.fastForward(25e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await settle(500); return P(); };
  let q = await pull([{ id, e: [], x: [], l: 2, done: false }]);
  check('ما علّمته «أشاهده» على جهاز آخر يصل «أشاهده» (لا «سأشاهده»)', q.films[id] === 'now' && /watching/.test((await ui()).cls), q.films[id]);
  q = await pull([{ id, e: [], x: [], l: 1, done: false }]); const n1 = q.films[id];
  q = await pull([{ id, e: [], x: [], l: 2, done: false }]); q = await pull([{ id, e: [], x: [], l: 0, done: false }]); const n0 = q.films[id];
  check('و«سأشاهده» بعده يحلّ محله، وخروجه من قائمة المشاهدة في Trakt يُخرجه', n1 === 'next' && n0 === undefined, [n1, n0]);
  q = await pull([{ id: 't70593', e: [], x: [], l: 2, done: false }]);
  check('ومسلسل فيه حلقات مخرومة حاله منها: «أشاهده» لا يُكتب عليه', q.films.t70593 === undefined && Object.keys(q.eps.t70593).length === 3, [q.films.t70593]);
  // وما لم يُعرض بعد: لا «أشاهده»، و«سأشاهده» وحده
  await page.evaluate(() => { localStorage.setItem('filmsg.pending', JSON.stringify([{ film: { id: 't9990300', tmdb: 9990300, kind: 'tv', title: 'Future Lantern', year: 2027, lang: 'ko', date: '2027-03-01', status: 'In Production', genres: [18], seasons: 1, episodes: 12, sa: [[1, 12, 0]], src: 'added', addedAt: new Date().toISOString() } }]));
    const p = JSON.parse(localStorage.getItem('filmsg.progress')); p.films.t9990300 = 'now'; localStorage.setItem('filmsg.progress', JSON.stringify(p)); });
  await page.goto('about:blank'); await page.goto(base + '/drama/#t9990300'); await page.waitForSelector('#sheet[open] .tv-acts'); await settle();
  const fu = await page.evaluate(() => ({ acts: [...document.querySelectorAll('#sheet .tv-acts .btn')].map(b => b.textContent.trim()), cls: document.getElementById('f-t9990300')?.className || '' }));
  check('وما لم يُعرض بعد: «سأشاهده» وحده بلا «أشاهده»، و«أشاهده» وصل إليه من جهاز آخر يُعدّ «سأشاهده»', fu.acts.join('|') === 'سأشاهده' && /\bnext\b/.test(fu.cls), fu);
  check('بلا أخطاء', !errs.length, errs);
  await ctx.close(); }

console.log('\n== المقاسات');
// والعين مغمضة (زائر) ومفتوحة (أجهزة صاحب الموقع، E119: تفتح وحدها ومعها زر الصور): على الشاشة الضيقة ينزل زرّاها إلى سطر العدّ في آخره
for (const [name, w, h, touch] of [['desktop', 1280, 860, false], ['phone', 390, 844, true], ['fold-cover', 344, 882, true], ['small', 320, 640, true]]) for (const eye of [false, true]) {
  const { ctx, page, errs } = await open({ w, h, touch, pass: eye ? ['filmsg.pass', 'pw'] : null }), down = eye && w < 390, tag = `${name}، العين ${eye ? 'مفتوحة' : 'مغمضة'}`;
  const m = await page.evaluate(down => { const t = document.querySelector('.top'), mid = x => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; };
    const kids = [...t.children].filter(x => x.offsetParent && !x.classList.contains('tally') && !(down && x.classList.contains('r18w')) && x.getBoundingClientRect().width), w18 = t.querySelector(':scope > .r18w'), ta = t.querySelector(':scope > .tally');
    const a = ta.getBoundingClientRect(), b = w18.getBoundingClientRect();
    return { over: document.documentElement.scrollWidth - innerWidth, one: kids.every(x => Math.abs(mid(x) - mid(kids[0])) < 22), kids: kids.map(x => [x.className || x.tagName, Math.round(mid(x))]), mdl: !!document.querySelector('.top .mdl-b').offsetParent, trk: !!document.querySelector('.top .lbx-b').offsetParent,
      open: document.querySelector('.top .r18').getAttribute('aria-pressed') === 'true', pics: !document.querySelector('.top .r18-eye').hidden, low: Math.abs(mid(w18) - mid(ta)) < 22 && (b.right <= a.left + 1 || a.right <= b.left + 1) && b.left >= 0, row1: Math.abs(mid(w18) - mid(kids[0])) < 22,
      small: [...document.querySelectorAll('.top button, .top a, .bar .row button')].filter(b => b.offsetParent && (b.getBoundingClientRect().width < 40 || b.getBoundingClientRect().height < 40)).map(b => b.className) }; }, down);
  check(`${tag}: بلا تمدد أفقي، والرأس في سطر واحد${down ? ' وزرّا العين في آخر سطر العدّ' : ''} (زر Trakt فيه، و${w > 860 ? 'MyDramaList بجانبه' : 'MyDramaList في نافذته'})، وأهداف لمس 40 فأكثر`,
    m.over <= 0 && m.one && m.trk && m.mdl === (w > 860) && !m.small.length && m.open === eye && m.pics === eye && (down ? m.low : m.row1), m);
  if (eye) { if (w > 860) await page.click('.top .mdl-b'); else { await page.click('.top .lbx-b'); await page.waitForSelector('#trk[open] [data-act=mdl]'); await page.click('#trk [data-act=mdl]'); }
    await page.waitForSelector('#mdl[open]'); await page.waitForTimeout(200); check(`${name}: نافذة Trakt تُغلق حين يُفتح الاستيراد منها`, !(await page.evaluate(() => document.getElementById('trk').open)));
    const g = await page.evaluate(() => { const d = document.getElementById('mdl').getBoundingClientRect(); return { inside: d.left >= 0 && d.right <= innerWidth + 1, ta: document.getElementById('md-text').getBoundingClientRect().width }; });
    check(`${name}: نافذة الاستيراد في الشاشة`, g.inside && g.ta > 200, g); }
  check(`${tag}: بلا أخطاء`, !errs.length, errs);
  await ctx.close(); }

await browser.close(); server.close();
console.log(fails.length ? `\n❌ فشل ${fails.length}: ${fails.join(' | ')}` : '\n✅ كل فحوص «دراماتي» نجحت');
process.exit(fails.length ? 1 : 0);
