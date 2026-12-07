// يفحص دالة «أضف فيلماً» بلا شبكة: TMDB و GitHub مُحاكيان. node tests/add-film.test.mjs
process.env.TMDB_API_KEY = 'k'.repeat(32); process.env.GH_TOKEN = 'test-token'; process.env.ADD_FILM_PASSWORD = 'open-sesame-42';
const fails = [], check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + JSON.stringify(d)}`); if (!ok) fails.push(n); };
let stored = null, puts = [], conflictOnce = true, wdDown = false, wdAsked = 0, adultAsked = [];
const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url, opt = {}) => { const u = new URL(url);
  if (u.hostname === 'api.themoviedb.org') { const p = u.pathname.replace('/3', '');
    if (p.startsWith('/search/')) adultAsked.push(p + ' ' + u.searchParams.get('include_adult'));
    // «velvet»: عمل للبالغين (adult) وآخر عادي بالاسم نفسه. TMDB لا يعيد الأول إلا إن طُلب include_adult
    if (p === '/search/movie' && u.searchParams.get('query').toLowerCase() === 'velvet') return res(200, { results: [...(u.searchParams.get('include_adult') === 'true' ? [{ id: 700, title: 'Velvet', adult: true, release_date: '2020-01-01', vote_count: 10, poster_path: '/v.jpg' }] : []), { id: 701, title: 'Velvet', release_date: '2019-01-01', vote_count: 500 }] });
    if (p === '/movie/700') return res(200, { id: 700, title: 'Velvet', original_title: 'Velvet', adult: true, overview: 'explicit synopsis', release_date: '2020-01-01', runtime: 80, genres: [{ id: 18 }], vote_average: 5.5, vote_count: 10, poster_path: '/v.jpg', backdrop_path: '/vb.jpg', imdb_id: 'tt7000000', status: 'Released', original_language: 'ja',
      belongs_to_collection: { id: 9, name: 'Velvet Collection' }, credits: { crew: [{ job: 'Director', name: 'Someone' }], cast: [{ name: 'Performer' }] }, 'watch/providers': { results: { SA: { link: 'https://tmdb/watch', flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg' }] } } }, translations: { translations: [{ iso_639_1: 'ar', iso_3166_1: 'SA', data: { title: 'مخمل', overview: 'نبذة' } }] } });
    if (p === '/movie/701') return res(200, { id: 701, title: 'Velvet', release_date: '2019-01-01' });
    if (p === '/search/movie') return res(200, { results: u.searchParams.get('query').toLowerCase() === 'heat' ? [{ id: 949, title: 'Heat', release_date: '1995-12-15', vote_count: 7000, poster_path: '/h.jpg' }, { id: 1, title: 'The Heat', release_date: '2013-06-27', vote_count: 5000 }] : [] });
    // «دراماتي» (E116): مسلسلات كورية كما يعيدها TMDB لأسماء MyDramaList (مواسمها أعمال وحدها هناك)، و«Kingdom 2» يعيد مسلسلاً يابانياً
    if (p === '/search/tv') { const q = u.searchParams.get('query'), y = u.searchParams.get('first_air_date_year') || '', KR = { original_language: 'ko', origin_country: ['KR'], vote_count: 900 };
      const T = { 'Squid Game|': [{ id: 93405, name: 'Squid Game', original_name: '오징어 게임', first_air_date: '2021-09-17', ...KR }, { id: 204082, name: 'Squid Game: The Challenge', original_language: 'en', origin_country: ['US'], first_air_date: '2023-11-22' }],
        'Goblin|2016': [{ id: 67915, name: 'Guardian: The Lonely and Great God', original_name: '쓸쓸하고 찬란하神-도깨비', first_air_date: '2016-12-02', ...KR }],
        'Kingdom 2|2020': [{ id: 123578, name: 'Kingdom of Two Choices', original_language: 'ja', origin_country: ['JP'], first_air_date: '2020-11-28' }], 'Kingdom 2|': [{ id: 123578, name: 'Kingdom of Two Choices', original_language: 'ja', first_air_date: '2020-11-28' }],
        'Kingdom|': [{ id: 70593, name: 'Kingdom', original_name: '킹덤', first_air_date: '2019-01-25', ...KR }, { id: 114771, name: 'Kingdom Force', original_language: 'en', first_air_date: '2019-12-06' }],
        // اسم واحد وسنة واحدة: أنميشن أولاً (أشهر) ثم المسلسل المصوَّر. وجزء من موسم: المسلسل الأصل
        'The Sound of Your Heart|2016': [{ id: 126647, name: 'The Sound of Your Heart', original_name: '마음의 소리', first_air_date: '2016-07-19', genre_ids: [16], ...KR }, { id: 68945, name: 'The Sound of Your Heart', original_name: '마음의 소리', first_air_date: '2016-11-07', genre_ids: [35, 18], ...KR }],
        'Duty after School|': [{ id: 158258, name: 'Duty After School', original_name: '방과 후 전쟁활동', first_air_date: '2023-03-31', genre_ids: [18, 10765], ...KR }],
        'Kingdom|2019': [{ id: 70593, name: 'Kingdom', original_name: '킹덤', first_air_date: '2019-01-25', ...KR }, { id: 1400, name: 'Kingdom', original_language: 'en', origin_country: ['US'], first_air_date: '2014-10-08', vote_count: 300 }] };
      return res(200, { results: T[q + '|' + y] || [] }); }
    const tvKR = (id, name, orig, date, seasons, last, extra = {}) => res(200, { id, name, original_name: orig, original_language: 'ko', origin_country: ['KR'], first_air_date: date, status: 'Ended', genres: [{ id: 18 }], vote_average: 8.2, vote_count: 900, poster_path: `/p${id}.jpg`, backdrop_path: `/b${id}.jpg`,
      number_of_seasons: seasons.length, number_of_episodes: seasons.reduce((t, x) => t + x[1], 0), seasons: [{ season_number: 0, episode_count: 3, air_date: date }, ...seasons.map(([n, c, d]) => ({ season_number: n, episode_count: c, air_date: d }))], last_episode_to_air: last, ...extra });
    if (p === '/tv/93405') return tvKR(93405, 'Squid Game', '오징어 게임', '2021-09-17', [[1, 9, '2021-09-17'], [2, 7, '2024-12-26'], [3, 6, '2025-06-27']], { season_number: 3, episode_number: 6 });
    if (p === '/tv/70593') return tvKR(70593, 'Kingdom', '킹덤', '2019-01-25', [[1, 6, '2019-01-25'], [2, 6, '2020-03-13']], { season_number: 2, episode_number: 6 });
    if (p === '/tv/67915') return tvKR(67915, 'Guardian: The Lonely and Great God', '쓸쓸하고 찬란하神-도깨비', '2016-12-02', [[1, 16, '2016-12-02']], { season_number: 1, episode_number: 16 });
    if (p === '/tv/68945') return tvKR(68945, 'The Sound of Your Heart', '마음의 소리', '2016-11-07', [[1, 20, '2016-11-07']], { season_number: 1, episode_number: 20 });
    if (p === '/tv/158258') return tvKR(158258, 'Duty After School', '방과 후 전쟁활동', '2023-03-31', [[1, 10, '2023-03-31']], { season_number: 1, episode_number: 10 });
    if (p === '/tv/555') return tvKR(555, 'Signal', '시그널', '2016-01-22', [[1, 16, '2016-01-22'], [2, 8, '2026-12-07']], { season_number: 1, episode_number: 16 }, { status: 'Returning Series', next_episode_to_air: { season_number: 2, episode_number: 1, air_date: '2026-12-07' } });
    if (p === '/search/multi') return res(200, { results: [{ id: 949, media_type: 'movie', title: 'Heat', release_date: '1995-12-15', poster_path: '/h.jpg' }, { id: 5, media_type: 'person', name: 'Someone' }, { id: 77, media_type: 'tv', name: 'Heat Wave', first_air_date: '2010-04-01' }, { id: 8, media_type: 'movie', title: 'X', adult: true }] });
    if (p === '/movie/949') return res(200, { id: 949, title: 'Heat', original_title: 'Heat', release_date: '1995-12-15', runtime: 170, genres: [{ id: 80 }], vote_average: 7.9, vote_count: 7000, poster_path: '/h.jpg', imdb_id: 'tt0113277', status: 'Released', original_language: 'en',
      belongs_to_collection: { id: 77, name: 'Heat Collection' }, credits: { crew: [{ job: 'Director', name: 'Michael Mann' }], cast: [{ name: 'Al Pacino' }] }, 'watch/providers': { results: { SA: { link: 'https://tmdb/watch', flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg' }] } } }, translations: { translations: [] } });
    if (p === '/movie/1') return res(200, { id: 1, title: 'The Heat' });
    // E109: أنمي ياباني، وكرتون أمريكي رُسم في كوريا
    if (p === '/tv/204832') return res(200, { id: 204832, name: 'MASHLE: MAGIC AND MUSCLES', original_name: 'マッシュル-MASHLE-', original_language: 'ja', origin_country: ['JP'], production_countries: [{ iso_3166_1: 'JP' }], genres: [{ id: 16 }, { id: 10759 }], first_air_date: '2023-04-08', vote_count: 300, vote_average: 8.2, poster_path: '/m.jpg', status: 'Returning Series' });
    if (p === '/movie/9999') return res(200, { id: 9999, title: 'Akira', original_title: 'AKIRA', original_language: 'ja', production_countries: [{ iso_3166_1: 'JP' }], genres: [{ id: 16 }, { id: 878 }], release_date: '1988-07-16', vote_count: 4000, poster_path: '/ak.jpg', status: 'Released' });
    if (p === '/tv/246') return res(200, { id: 246, name: 'Avatar: The Last Airbender', original_language: 'en', origin_country: ['US'], production_countries: [{ iso_3166_1: 'US' }, { iso_3166_1: 'KR' }], genres: [{ id: 16 }, { id: 10759 }], first_air_date: '2005-02-21', vote_count: 4000, vote_average: 8.7, poster_path: '/a.jpg', status: 'Ended' });
    if (p === '/movie/950') return res(200, { id: 950, title: 'Heat 2', release_date: '', vote_count: 0, poster_path: '/h2.jpg', genres: [{ id: 80 }] });
    if (p === '/collection/9') return res(200, { id: 9, name: 'Velvet Collection', parts: [{ id: 700, title: 'Velvet', release_date: '2020-01-01', adult: true }, { id: 702, title: 'Velvet Two', release_date: '2022-01-01', adult: true, poster_path: '/v2.jpg' }] });
    if (p === '/collection/77') return res(200, { id: 77, name: 'Heat Collection', parts: [{ id: 950, title: 'Heat 2', release_date: '' }, { id: 949, title: 'Heat', release_date: '1995-12-15', vote_count: 5, vote_average: 7.9 }] });
    return res(404, {}); }
  // Wikidata: Heat يليه Heat 2 (المخرج نفسه، والعنوانان متشابهان، فهي تكملة)
  if (u.hostname === 'query.wikidata.org') { wdAsked++; if (opt.headers['User-Agent']?.indexOf('dc-guide') !== 0) return res(403, {}); if (wdDown) return new Response('bad', { status: 400 });
    const q = decodeURIComponent(opt.body.slice(6)), U = v => ({ type: 'uri', value: 'http://www.wikidata.org/entity/' + v }), L = v => ({ type: 'literal', value: String(v) }), B = b => res(200, { results: { bindings: b } });
    if (q.includes('P2408')) return B([{ tid: L(950), item: U('Q2'), wiki: U('https://en.wikipedia.org/wiki/Heat_2') }, { tid: L(949), item: U('Q1'), wiki: U('https://en.wikipedia.org/wiki/Heat_(1995_film)') }]);
    if (q.includes('VALUES ?tid')) return B([{ tid: L(949), item: U('Q1'), prop: L('ITEM') }, { tid: L(949), item: U('Q1'), prop: L('P156'), o: U('Q2') }, { tid: L(949), item: U('Q1'), prop: L('DIR'), o: U('Q9') }]);
    if (q.includes('(MIN(?d) AS ?date) (SAMPLE(?w) AS ?wiki)')) return B([...q.includes('wd:Q2') ? [{ o: U('Q2'), label: L('Heat 2'), tm: L(950), prev: L('Q1'), dir: L('Q9') }] : [], ...q.includes('wd:Q1 ') || q.includes('wd:Q1 }') ? [{ o: U('Q1'), label: L('Heat'), tm: L(949), next: L('Q2'), dir: L('Q9'), date: L('1995-12-15T00:00:00Z') }] : []]);
    return B([]); }
  // Wikipedia: مقدمة Heat 2 تقول إنه يسبق Heat ويليه (رواية مايكل مان)
  if (u.hostname === 'en.wikipedia.org') return res(200, { query: { pages: [{ title: 'Heat 2', extract: 'Heat 2 is an upcoming American crime film. It serves as a prequel and sequel to Heat (1995).' }, { title: 'Heat (1995 film)', extract: 'Heat is a 1995 American crime film.' }] } });
  if (u.hostname === 'api.github.com') { if (opt.headers.Authorization !== 'Bearer test-token') return res(401, {});
    if (!opt.method) return stored ? res(200, { sha: 's' + puts.length, content: Buffer.from(stored).toString('base64') }) : res(404, {});
    if (conflictOnce) { conflictOnce = false; return res(409, {}); }
    const b = JSON.parse(opt.body); puts.push(b); stored = Buffer.from(b.content, 'base64').toString('utf8'); return res(200, {}); }
  throw new Error('unexpected fetch ' + url); };
const { default: handler, config } = await import('../netlify/functions/add-film.mjs');
const call = async body => { const r = await handler(new Request('https://x/api/add-film', { method: 'POST', body: JSON.stringify(body) })); return { status: r.status, body: await r.json() }; };
check('المسار /api/add-film', config.path === '/api/add-film');
check('GET مرفوض', (await handler(new Request('https://x/api/add-film'))).status === 405);
check('كلمة سر خاطئة تُرفض', (await call({ action: 'search', q: 'Heat 1995', password: 'nope' })).status === 401);
check('بلا كلمة سر تُرفض', (await call({ action: 'add', tmdb: 949 })).status === 401);
check('اقتراحات الكتابة تتطلب كلمة السر', (await call({ action: 'suggest', q: 'heat' })).status === 401);
const sg = await call({ action: 'suggest', q: 'هيت', password: 'open-sesame-42' });
check('اقتراحات الكتابة: أفلام ومسلسلات فقط من بحث TMDB الموحد، بلا أشخاص ولا محتوى للكبار', sg.status === 200 && JSON.stringify(sg.body.items) === JSON.stringify([{ tmdb: 949, kind: 'movie', title: 'Heat', year: 1995, poster: '/h.jpg' }, { tmdb: 77, kind: 'tv', title: 'Heat Wave', year: 2010, poster: null }]), sg.body);
check('اقتراحات الكتابة: حرف واحد لا يُرسل إلى TMDB', JSON.stringify((await call({ action: 'suggest', q: 'h', password: 'open-sesame-42' })).body) === '{"items":[]}');
const s = await call({ action: 'search', q: 'فيلم Heat (١٩٩٥)', password: 'open-sesame-42' });
check('البحث يفهم الاسم والسنة بالأرقام العربية', s.status === 200 && s.body.parsed.title === 'Heat' && s.body.parsed.year === 1995, s);
check('المرشح الأول هو المطابق ومعه اسم سلسلته', s.body.candidates?.[0]?.tmdb === 949 && s.body.candidates[0].collection === 'Heat' && s.body.sure === true, s.body);
const pv = await call({ action: 'preview', tmdb: 949, kind: 'movie', password: 'open-sesame-42' });
check('بطاقة الاطلاع تعيد الفيلم كاملاً بلا حفظ في المستودع', pv.status === 200 && pv.body.film.id === 'm949' && pv.body.film.overviewEn !== undefined && pv.body.collection?.id === 77 && !pv.body.state && puts.length === 0 && stored === null, pv.body);
check('بطاقة الاطلاع تحتاج كلمة السر', (await call({ action: 'preview', tmdb: 949, kind: 'movie', password: 'x' })).status === 401);
const a = await call({ action: 'add', tmdb: 949, kind: 'movie', password: 'open-sesame-42' });
check('الإضافة تعيد الفيلم بصيغة الموقع', a.status === 200 && a.body.film.id === 'm949' && a.body.film.src === 'added' && a.body.film.prov.stream[0] === 8 && a.body.providers[8].name === 'Netflix' && a.body.film.directors[0] === 'Michael Mann', a);
check('السلسلة مرتبة بالصدور والجزء بلا موعد آخراً', a.body.collection?.parts.map(p => p.tmdb).join() === '949,950', a.body.collection);
check('كُتب في المستودع بعد إعادة المحاولة عند التعارض', puts.length === 1 && JSON.parse(stored)[0].tmdb === 949 && puts[0].branch === 'main' && /films: add Heat \(1995\)/.test(puts[0].message), puts);
const again = await call({ action: 'add', tmdb: 949, kind: 'movie', password: 'open-sesame-42' });
check('إضافة الفيلم نفسه مرتين لا تكرره', again.body.state === 'exists' && puts.length === 1, again.body);
const wl = await call({ action: 'worlds', tmdb: 949, kind: 'movie', password: 'open-sesame-42' });
check('العالم: Heat ثم Heat 2 أعمالاً متتالية، بمعلومات الجزء الثاني من TMDB', wl.status === 200 && wl.body.key === 'm949' && wl.body.works.m949?.worlds?.[0] === 'c:m949' && wl.body.worlds['c:m949']?.order.join() === 'm949,m950' && wl.body.info.m950?.title === 'Heat 2' && wdAsked >= 2, wl.body);
check('ترتيب الأحداث: Heat 2 قبل Heat بدليل من Wikipedia، في العالم ومجموعة TMDB معاً', wl.body.worlds['c:m949']?.chrono?.order.join() === 'm950,m949' && wl.body.worlds['c:m949'].chrono.moved.m950?.src.includes('wikipedia') && wl.body.cols?.[77]?.order?.join() === 'm950,m949', { w: wl.body.worlds, c: wl.body.cols });
check('العالم يحتاج كلمة السر ولا يسأل Wikidata بدونها', await (async () => { const n = wdAsked, r = await call({ action: 'worlds', tmdb: 949, kind: 'movie', password: 'x' }); return r.status === 401 && wdAsked === n; })());
wdDown = true; const wd = await call({ action: 'worlds', tmdb: 949, kind: 'movie', password: 'open-sesame-42' }); wdDown = false;
check('تعطّل Wikidata يعيد خطأً واضحاً ولا يكتب شيئاً', wd.status === 502 && wd.body.error && puts.length === 1, wd);
// فلتر +18 (E65): الطلب يحمل adult حين يُرفع الفلتر، فيعود بالنتائج المعتادة ومعها ما وسمه TMDB للبالغين موسوماً، وبدونه لا يعود بشيء منه؛ وعمل +18 لا يُفتح ولا يُضاف والفلتر قائم
{ const P = { password: 'open-sesame-42' }, before = puts.length; adultAsked = [];
  const sa = await call({ action: 'suggest', q: 'heat', adult: true, ...P });
  check('الاقتراحات والفلتر مرفوع: المعتادة ومعها ما وُسم للبالغين موسوماً بلا تكرار، وTMDB يُسأل بـinclude_adult خمس صفحات', JSON.stringify(sa.body.items) === JSON.stringify([{ tmdb: 949, kind: 'movie', title: 'Heat', year: 1995, poster: '/h.jpg' }, { tmdb: 77, kind: 'tv', title: 'Heat Wave', year: 2010, poster: null }, { tmdb: 8, kind: 'movie', title: 'X', year: null, poster: null, adult: 1 }])
    && adultAsked.length === 5 && adultAsked.every(a => a === '/search/multi true'), [sa.body, adultAsked]);
  adultAsked = []; const n = await call({ action: 'search', q: 'Velvet', ...P }), x = await call({ action: 'search', q: 'Velvet', adult: true, ...P });
  check('البحث والفلتر قائم لا يعيد عمل +18 ولا يطلبه، وحين يُرفع يعيد المعتاد ومعه عمل +18 موسوماً باسم سلسلته كغيره (E75)، كلٌّ في موضعه', n.body.candidates.map(c => c.tmdb).join() === '701' && !n.body.candidates[0].adult && x.body.candidates.map(c => c.tmdb + (c.adult ? '*' : '')).join() === '701,700*'
    && x.body.candidates[1].collection === 'Velvet' && adultAsked.filter(a => / false$/.test(a)).length === 2 && adultAsked.filter(a => / true$/.test(a)).length === 10, [n.body.candidates, x.body.candidates, adultAsked]);   // والفلتر قائم صفحة لكل نوع، ومرفوعاً خمس
  const pn = await call({ action: 'preview', tmdb: 700, kind: 'movie', ...P }), an = await call({ action: 'add', tmdb: 700, kind: 'movie', ...P });
  check('عمل +18 لا يُفتح ولا يُضاف والفلتر قائم، والرسالة تدلّ على العين بلا «+18»', pn.status === 422 && an.status === 422 && /للبالغين/.test(an.body.error) && /العين/.test(an.body.error) && !/\+18/.test(an.body.error) && puts.length === before, [pn, an]);
  { const n0 = wdAsked, wn = await call({ action: 'worlds', tmdb: 700, kind: 'movie', ...P });
    check('ولا يُبحث له عن عالم والفلتر قائم (E75)، ولا تُسأل Wikidata', wn.status === 422 && /العين/.test(wn.body.error) && wdAsked === n0, [wn.status, wn.body, wdAsked - n0]); }
  const pa = await call({ action: 'preview', tmdb: 700, kind: 'movie', adult: true, ...P }), f = pa.body.film;
  check('بطاقته والفلتر مرفوع: موسوم adult، بمعلوماته كلها كغيره (E69، E75): اسمه العربي وطاقمه وسلسلته بأجزائها الموسومة ومنصاته', pa.status === 200 && f.adult === 1 && f.title === 'Velvet' && f.year === 2020 && f.rating === 5.5 && f.poster === '/v.jpg'
    && f.overviewEn === 'explicit synopsis' && f.overviewAr === 'نبذة' && f.titleAr === 'مخمل' && f.cast.join() === 'Performer' && f.directors.join() === 'Someone' && f.col === 9 && f.prov?.stream.join() === '8'
    && pa.body.collection?.parts.map(x => x.tmdb + (x.adult ? '*' : '')).join() === '700*,702*', pa.body);
  const aa = await call({ action: 'add', tmdb: 700, kind: 'movie', adult: true, ...P }), row = JSON.parse(stored).find(e => e.tmdb === 700);
  check('وإضافته حينها تكتبه موسوماً في الملف، وعنوان الإيداع برقمه بلا اسمه', aa.status === 200 && aa.body.state === 'added' && aa.body.film.adult === 1 && row?.adult === 1 && puts.at(-1).message === 'films: add +18 (m700)', [aa.body.state, row, puts.at(-1)?.message]);
  const na = await call({ action: 'add', tmdb: 949, kind: 'movie', adult: true, ...P });
  check('وعمل عادي يُضاف والفلتر مرفوع كما يُضاف دائماً، بلا وسم', na.status === 200 && !na.body.film.adult && !JSON.parse(stored).find(e => e.tmdb === 949)?.adult && !/\+18/.test(puts.at(-1).message.replace('films: add +18 (m700)', '')), [na.status, na.body.state, puts.at(-1)?.message]); }
check('عمل غير موجود في TMDB برسالة واضحة', (await call({ action: 'add', tmdb: 123456, password: 'open-sesame-42' })).status === 422);
// الأنمي مكانه «أنمياتي» (E109): يُعرض للاطلاع موسوماً، ولا يُضاف هنا فيلماً كان أو مسلسلاً، والرد يحمل اسمه لتفتح «أضف أنمي» به؛ والكرتون الأمريكي يُضاف كغيره
{ const P = { password: 'open-sesame-42' }, n0 = puts.length;
  const pm = await call({ action: 'preview', tmdb: 204832, kind: 'tv', ...P }), am = await call({ action: 'add', tmdb: 204832, kind: 'tv', ...P }), ak = await call({ action: 'add', tmdb: 9999, kind: 'movie', ...P });
  check('أنمي: بطاقة الاطلاع موسومة anime، والإضافة مرفوضة برسالة تدل على «أنمياتي» واسمه، ولا شيء يُكتب', pm.status === 200 && pm.body.film.anime === 1 && am.status === 422 && am.body.anime === 1 && /أنمياتي/.test(am.body.error)
    && am.body.q === 'MASHLE: MAGIC AND MUSCLES' && ak.status === 422 && ak.body.anime === 1 && puts.length === n0 && !JSON.parse(stored).some(e => e.tmdb === 204832 || e.tmdb === 9999), [pm.body.film?.anime, am, ak.body]);
  const av = await call({ action: 'add', tmdb: 246, kind: 'tv', ...P });
  check('وAvatar (أمريكي رُسم في كوريا) مسلسل كغيره: يُضاف بلا وسم أنمي', av.status === 200 && av.body.state === 'added' && !av.body.film.anime && JSON.parse(stored).some(e => e.tmdb === 246 && e.kind === 'tv'), av); }
// استيراد سجل Letterboxd (E88): مطابقة الاسم والسنة، ثم إضافة ما ليس في القائمة بإيداع واحد
{ const P = { password: 'open-sesame-42' }, n0 = puts.length;
  const m = await call({ action: 'match', items: [{ name: 'Heat', year: 1995 }, { name: 'Velvet', year: 2020 }, { name: 'Nothing Like This', year: 2001 }], ...P }), by = n => m.body.items.find(x => x.name === n);
  check('مطابقة سجل Letterboxd: الاسم والسنة بفيلم TMDB، وما لم يُعرف بثقة يقال، ولا عمل +18', m.status === 200 && by('Heat')?.tmdb === 949 && by('Heat')?.y === 1995 && by('Velvet')?.tmdb !== 700 && by('Nothing Like This')?.miss === 1, m.body);
  const im = await call({ action: 'import', items: [{ tmdb: 949, title: 'Heat', year: 1995 }, { tmdb: 4242, title: 'New One', year: 2026 }, { tmdb: 4243, title: 'Newer', year: 2026 }, { tmdb: 4242, title: 'New One', year: 2026 }], ...P }), L = JSON.parse(stored);
  check('واستيراده يضيف إلى القائمة ما ليس فيها بإيداع واحد، ولا يكرر ما فيها ولا ما تكرر في الطلب', im.status === 200 && im.body.added === 2 && puts.length === n0 + 1 && puts.at(-1).message === 'films: import 2 from Letterboxd'
    && L.filter(e => e.tmdb === 949).length === 1 && L.filter(e => e.tmdb === 4242).length === 1 && L.some(e => e.tmdb === 4243 && e.from === 'letterboxd' && e.kind === 'movie'), [im.body, puts.at(-1)?.message]);
  check('وبلا كلمة السر لا مطابقة ولا استيراد', (await call({ action: 'import', items: [{ tmdb: 5 }] })).status === 401 && (await call({ action: 'match', items: [{ name: 'Heat' }] })).status === 401); }
// «دراماتي» (E116): البحث منها يقدّم المسلسلات والكورية منها (وكل نتيجة بلغتها الأصلية)، وقائمة MyDramaList المنسوخة تُطابق بالمسلسل وموسمه وتُستورد بإيداع واحد
{ const P = { password: 'open-sesame-42' }, n0 = puts.length;
  const d = await call({ action: 'search', q: 'Kingdom', prefer: 'tv', ...P }), f = await call({ action: 'search', q: 'Kingdom', ...P });
  const kinds = d.body.candidates?.map(c => c.kind) || [];
  check('البحث من «دراماتي»: المسلسلات أولاً والكوري منها قبل الأمريكي باسمه نفسه، ولكل نتيجة لغتها', d.status === 200 && d.body.candidates[0]?.tmdb === 70593 && d.body.candidates[0].lang === 'ko' && d.body.candidates[0].kind === 'tv'
    && d.body.candidates.find(c => c.tmdb === 114771)?.lang === 'en' && (kinds.indexOf('movie') < 0 || kinds.indexOf('movie') > kinds.lastIndexOf('tv')), d.body.candidates);
  check('ومن «قائمة أفلامي» كما كان: الأفلام أولاً ومن المسلسلات ما طابق اسمه تماماً', f.status === 200 && (f.body.candidates[0]?.kind !== 'tv' || f.body.candidates.every(c => c.kind === 'tv')), f.body.candidates);
  const m = await call({ action: 'mdl', items: [{ k: 1, title: 'Squid Game Season 2', year: 2024 }, { k: 2, title: 'Kingdom 2', year: 2020 }, { k: 3, title: 'Goblin', year: 2016 }, { k: 4, title: 'Nothing Like This', year: 2020 }, { k: 5, title: 'Kingdom', year: 2019 }], ...P }), by = k => m.body.items.find(x => x.k === k);
  check('مطابقة MyDramaList: «Squid Game Season 2» الموسم الثاني من Squid Game، بمواسمه (بلا الخاصة) وما يُرسم به قبل البناء', m.status === 200 && by(1)?.tmdb === 93405 && by(1).season === 2 && JSON.stringify(by(1).seasons) === '[[1,9,2021,9],[2,7,2024,7],[3,6,2025,6]]'
    && by(1).film.lang === 'ko' && JSON.stringify(by(1).film.sa) === '[[1,9,9],[2,7,7],[3,6,6]]' && by(1).film.poster === '/p93405.jpg', by(1));
  check('و«Kingdom 2» الموسم الثاني من Kingdom الكوري (لا المسلسل الياباني الذي يعيده TMDB بالاسم)، و«Kingdom» موسمه الأول (لا الأمريكي)', by(2)?.tmdb === 70593 && by(2).season === 2 && by(5)?.tmdb === 70593 && by(5).season === 1, [by(2), by(5)]);
  check('و«Goblin» باسمه البديل (مسلسل كوري واحد يعيده TMDB في سنته)، وما لا يُعرف بثقة miss', by(3)?.tmdb === 67915 && by(3).season === 1 && by(3).title === 'Guardian: The Lonely and Great God' && by(4)?.miss === 1, [by(3), by(4)]);
  const im = await call({ action: 'import', from: 'mydramalist', items: [{ tmdb: 93405, title: 'Squid Game', year: 2021 }, { tmdb: 67915, title: 'Guardian: The Lonely and Great God', year: 2016 }, { tmdb: 93405, title: 'Squid Game', year: 2021 }], ...P }), L = JSON.parse(stored);
  check('واستيرادها مسلسلات بإيداع واحد عنوانه من MyDramaList، بلا تكرار', im.status === 200 && im.body.added === 2 && puts.length === n0 + 1 && puts.at(-1).message === 'films: import 2 from MyDramaList'
    && L.some(e => e.tmdb === 93405 && e.kind === 'tv' && e.from === 'mydramalist') && L.filter(e => e.tmdb === 93405).length === 1, [im.body, puts.at(-1)?.message]);
  const m2 = await call({ action: 'mdl', items: [{ k: 1, title: 'The Sound of Your Heart', year: 2016 }, { k: 2, title: 'Duty after School: Part 1', year: 2023 }], ...P }), by2 = k => m2.body.items.find(x => x.k === k);
  check('وبين عملين بالاسم نفسه والسنة نفسها المسلسل المصوَّر لا الأنميشن (MyDramaList بلا أنميشن)، و«: Part 1» المسلسل الأصل وموسمه الأول', by2(1)?.tmdb === 68945 && by2(2)?.tmdb === 158258 && by2(2).season === 1 && by2(2).title === 'Duty After School', m2.body.items);
  check('وبلا كلمة السر لا مطابقة', (await call({ action: 'mdl', items: [{ k: 1, title: 'Kingdom', year: 2019 }] })).status === 401); }
console.log(fails.length ? `\n❌ فشل ${fails.length}` : '\n✅ كل الفحوص نجحت'); process.exit(fails.length ? 1 : 0);
