// يفحص دالة صور الحلقة في «أنمياتي» (E105) بلا شبكة: TMDB مُحاكى. node tests/anime-stills.test.mjs
process.env.TMDB_API_KEY = 'test-tmdb';
const fails = [], check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + JSON.stringify(d).slice(0, 600)}`); if (!ok) fails.push(n); };
const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
// TMDB: صور الحلقة الأولى من الموسم الأول لمسلسل 30991، وفيها مكرر ومسار غريب وصورة بلا مقاس
const TM = { calls: [], status: 0 };
globalThis.fetch = async url => { const u = new URL(url); TM.calls.push(u.pathname + '?' + [...u.searchParams.keys()].join(','));
  if (u.hostname !== 'api.themoviedb.org' || u.searchParams.get('api_key') !== 'test-tmdb') return res(500, {});
  if (TM.status) return res(TM.status, {});
  if (u.pathname === '/3/tv/30991/season/1/episode/1/images') return res(200, { id: 1, stills: [
    { file_path: '/aaa111.jpg', width: 1920, height: 1080, iso_639_1: null }, { file_path: '/bbb222.jpg', width: 1280, height: 720, iso_639_1: 'en' },
    { file_path: '/aaa111.jpg', width: 1920, height: 1080 }, { file_path: '/../x.jpg', width: 1, height: 1 }, { file_path: '<script>.jpg' }, { file_path: '/ccc333.png' }] });
  return res(404, { status_code: 34 }); };
const { default: handler, config, pick } = await import('../netlify/functions/anime-stills.mjs');
const get = async (q, method = 'GET') => { const r = await handler(new Request('https://x/api/anime-stills' + q, { method })); return { status: r.status, h: Object.fromEntries(r.headers), ...(await r.json()) }; };

console.log('دالة صور الحلقة في أنمياتي');
check('المساران /api/anime-stills و/api/stills (مسلسلات قائمة أفلامي، E106)', JSON.stringify(config.path) === JSON.stringify(['/api/anime-stills', '/api/stills']));
check('غير GET مرفوض', (await get('?tv=30991&s=1&e=1', 'POST')).status === 405);
const before = TM.calls.length;
for (const q of ['', '?tv=30991', '?tv=0&s=1&e=1', '?tv=abc&s=1&e=1', '?tv=30991&s=-1&e=1', '?tv=30991&s=1&e=1.5', '?tv=30991&s=1&e=99999', '?tv=12345678&s=1&e=1', '?tv=30991&s=1&e=1%2F..%2F'])
  check(`طلب غير صالح لا يصل TMDB: ${q || '(فارغ)'}`, (await get(q)).status === 400);
check('ولا سؤال لـTMDB عن طلب غير صالح', TM.calls.length === before, TM.calls);
let r = await get('?tv=30991&s=1&e=1');
check('صور الحلقة بترتيب TMDB، بلا تكرار، ومسارها وحده بشكله المعروف ومقاسها إن عُرف', r.status === 200 && JSON.stringify(r.st) === JSON.stringify([['/aaa111.jpg', 1920, 1080], ['/bbb222.jpg', 1280, 720], ['/ccc333.png']]), r);
check('سؤال واحد لـTMDB بالمسار الصحيح وبلا language (فتعود صور كل اللغات)', TM.calls.at(-1) === '/3/tv/30991/season/1/episode/1/images?api_key', TM.calls.at(-1));
check('الرد يُحفظ في ذاكرة Netlify المشتركة شهراً، ويتنوّع بالأرقام الثلاثة وحدها', r.h['netlify-cdn-cache-control'] === 'public, durable, s-maxage=2592000' && r.h['netlify-vary'] === 'query=tv|s|e' && /public, max-age=86400/.test(r.h['cache-control']), r.h);
r = await get('?tv=30991&s=1&e=2');
check('حلقة لا تعرفها TMDB: قائمة فارغة تُحفظ أسبوعاً', r.status === 200 && Array.isArray(r.st) && !r.st.length && /s-maxage=604800/.test(r.h['netlify-cdn-cache-control']), r);
TM.status = 401; r = await get('?tv=30991&s=1&e=1');
check('مفتاح غير صالح: 502 برسالة واضحة ولا يُحفظ الرد', r.status === 502 && /TMDB_API_KEY/.test(r.error) && r.h['cache-control'] === 'no-store' && !r.h['netlify-cdn-cache-control'], r);
TM.status = 0;
check('pick: ما ليس قائمة صور يعيد قائمة فارغة', JSON.stringify(pick(null)) === '[]' && JSON.stringify(pick({ stills: 'x' })) === '[]' && pick({ stills: Array.from({ length: 80 }, (_, i) => ({ file_path: `/p${i}abcd.jpg` })) }).length === 60);

console.log(fails.length ? `\n❌ فشل ${fails.length}: ${fails.join(' | ')}` : '\n✅ كل فحوص دالة صور الحلقة نجحت');
process.exit(fails.length ? 1 : 0);
