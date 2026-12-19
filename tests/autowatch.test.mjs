// «شاهدته» من الحلقات (E124، صاحب الموقع: «اعمال شفتها في تي في تايم … لما نقلتها ل تراكت ماهي موسومه ب شاهدته»):
// في دليلَي DC ومارفل، الموسم (أو المسلسل كله في موضعه) الذي اكتملت حلقاته يصير «شاهدته»، بما وصل من Trakt أو بما خرمته في الدليل،
// إلا ما اخترت له «تجاوز». وما اكتمل من قبل يُصحَّح مرة في كل جهاز عند التحميل، وإزالتك «شاهدته» بعدها تبقى.
// التشغيل: node tests/autowatch.test.mjs   — يفشل بخروج 1 عند أي خلل.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // يُحل من التثبيت العام عبر NODE_PATH
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const siteDir = path.resolve(new URL('../site', import.meta.url).pathname);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(siteDir, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, b) => e ? (r.writeHead(404), r.end()) : (r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'text/plain' }), r.end(b))); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const fails = []; const check = (name, ok, extra = '') => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (extra ? ' — ' + JSON.stringify(extra).slice(0, 400) : '')); if (!ok) fails.push(name); };
const eps = (s, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${s}-${i + 1}`, 1]));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'ar-SA' });
await ctx.route(/image\.tmdb\.org|www\.themoviedb\.org\/assets|static\.wikia|vignette\.wikia/, r => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="342" height="513"><rect width="100%" height="100%" fill="#234"/></svg>' }));
// سجل الجهاز قبل التحديث: الموسم الأول من Peacemaker حلقاته كلها بلا «شاهدته» (كما يصل من Trakt)، والثاني ينقصه حلقة،
// وCreature Commandos اكتملت حلقاته واخترت له «تجاوز»، وTitans نصف موسمه الأول
await ctx.addInitScript(([seed]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
  localStorage.setItem('rate.ask', '0'); localStorage.setItem('dcg.progress', JSON.stringify(seed)); },
  [{ v: 1, shield: true, works: { 'creature-commandos-2024': 'skip' }, eps: { 'peacemaker-2022': { ...eps(1, 8), ...eps(2, 7) }, 'creature-commandos-2024': { ...eps(1, 7), ...eps(2, 1) }, 'titans-2018': eps(1, 5) } }]);
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
const rec = () => page.evaluate(() => JSON.parse(localStorage.getItem('dcg.progress') || '{}'));

console.log('\n== التحميل الأول بعد التحديث');
await page.goto(base + '/dc/'); await page.waitForSelector('.card');
const toastSeen = await page.waitForFunction(() => /اكتملت حلقاته/.test(document.querySelector('#toast:not([hidden])')?.textContent || ''), null, { timeout: 5000 }).then(() => page.textContent('#toast')).catch(() => '');
let s = await rec();
check('الموسم الذي اكتملت حلقاته يصير «شاهدته» (Peacemaker الأول، في عالمين)', s.works['peacemaker-2022#1'] === 'watched', s.works);
check('وما ينقصه حلقة يبقى كما هو (Peacemaker الثاني)، وما بدأته وحده لا يُمَس (Titans)', !s.works['peacemaker-2022#2'] && !Object.keys(s.works).some(k => k.startsWith('titans-2018')), s.works);
check('وما اخترت له «تجاوز» يبقى «تجاوز» ولو اكتملت حلقاته', s.works['creature-commandos-2024'] === 'skip', s.works);
check('ويقال في إشعار واحد كم عملاً عُلّم', /عُلّم «شاهدته» على ما اكتملت حلقاته: عمل واحد/.test(toastSeen), toastSeen);
check('وزر «شاهدته» في البطاقة مضغوط في العالمين', await page.getAttribute('#c-dcu-peacemaker-2022-s1 .status [data-s=watched]', 'aria-pressed') === 'true' && await page.getAttribute('#c-dceu-peacemaker-2022-s1 .status [data-s=watched]', 'aria-pressed') === 'true');
check('والتصحيح مرة في كل جهاز (علامته محفوظة)', await page.evaluate(() => localStorage.getItem('dcg.progress.aw')) === '1');

console.log('\n== إزالتك «شاهدته» بعدها تبقى');
await page.click('#c-dcu-peacemaker-2022-s1 .status [data-s=watched]'); await page.waitForTimeout(200);
await page.reload(); await page.waitForSelector('.card'); await page.waitForTimeout(1500); s = await rec();
check('بعد إعادة التحميل لا يُعلَّم من جديد', !s.works['peacemaker-2022#1'] && await page.getAttribute('#c-dcu-peacemaker-2022-s1 .status [data-s=watched]', 'aria-pressed') === 'false', s.works);

console.log('\n== خرم آخر حلقة من موسم في الدليل');
await page.click('#c-dcu-peacemaker-2022-s2 [data-act=open]'); await page.waitForSelector('.ep:not(.skel)'); await page.waitForTimeout(400);
const last = page.locator('.ep [data-act=ep][data-ep="8"]'); await last.scrollIntoViewIfNeeded(); await last.click();
const t2 = await page.waitForFunction(() => /اكتملت حلقاته/.test(document.querySelector('#toast:not([hidden])')?.textContent || ''), null, { timeout: 3000 }).then(() => page.textContent('#toast')).catch(() => '');
s = await rec();
check('آخر حلقة تكمل الموسم فيصير «شاهدته»، ويقال ذلك', s.works['peacemaker-2022#2'] === 'watched' && /عمل واحد/.test(t2), [s.works, t2]);
check('وزره في البطاقة مضغوط دون إعادة بناء الصفحة', await page.getAttribute('#c-dcu-peacemaker-2022-s2 .status [data-s=watched]', 'aria-pressed') === 'true');
await page.locator('.ep [data-act=ep][data-ep="8"]').click(); await page.waitForTimeout(200); s = await rec();
check('وإزالة علامة حلقة لا تنزله عن «شاهدته»', s.works['peacemaker-2022#2'] === 'watched' && !s.eps['peacemaker-2022']['2-8'], s.works);
check('بلا أخطاء برمجية', !errs.length, errs);

await browser.close(); server.close();
if (fails.length) { console.log(`\n❌ فشل ${fails.length}: ${fails.join(' | ')}`); process.exit(1); }
console.log('\n✅ كل فحوص «شاهدته» من الحلقات نجحت');
