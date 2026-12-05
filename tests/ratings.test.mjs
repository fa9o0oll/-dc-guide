// يفحص بناء التقييمات الحية (E93، E114): قراءة ملف IMDb المضغوط، وجواب OMDb، وتوزيع حصته اليومية وحفظ ما وصل، وتكملة النقاد من Wikidata.
// node tests/ratings.test.mjs
import zlib from 'node:zlib';
const { imdbRatings, omdbParse, omdbQueue, omdbFill, guideIds, IMDB_URL, wdPick, wdQuery, wdFill, row } = await import('../scripts/build-ratings.mjs');
let fail = 0; const check = (name, ok, info) => { console.log(`  ${ok ? '✓' : '✗'} ${name}${ok ? '' : ' — ' + JSON.stringify(info)}`); if (!ok) fail++; };

console.log('\n== IMDb: ملفها الرسمي اليومي');
{ const tsv = 'tconst\taverageRating\tnumVotes\ntt0000001\t5.7\t2100\ntt0468569\t9.0\t3012345\ntt1877830\t7.8\t901234\ntt9999999\t0\t0\n';
  let asked = ''; const fetcher = async u => { asked = u; return new Response(zlib.gzipSync(tsv)); };
  const r = await imdbRatings(new Set(['tt0468569', 'tt1877830', 'tt9999999', 'tt7777777']), fetcher);
  check('يُقرأ من ملفاتها الرسمية مضغوطاً سطراً سطراً، ويُحتفظ بما نطلبه وحده', asked === IMDB_URL && JSON.stringify(r) === JSON.stringify({ tt0468569: [9, 3012345], tt1877830: [7.8, 901234] }), r);
  let threw = false; try { await imdbRatings(new Set(['tt1']), async () => new Response('', { status: 503 })); } catch { threw = true; }
  check('وتعذّر الملف خطأ يُبقي ما كان (لا يُمحى رقم)', threw); }

console.log('\n== OMDb: النقاد');
{ const ok = omdbParse({ Response: 'True', Ratings: [{ Source: 'Internet Movie Database', Value: '9.0/10' }, { Source: 'Rotten Tomatoes', Value: '94%' }, { Source: 'Metacritic', Value: '84/100' }], Metascore: '84' });
  check('Rotten Tomatoes بنسبته وMetacritic من 100', ok.rt === 94 && ok.mc === 84, ok);
  const tv = omdbParse({ Response: 'True', Ratings: [{ Source: 'Internet Movie Database', Value: '8.1/10' }], Metascore: 'N/A' });
  check('ومسلسل بلا نقاد فيهما: لا رقم يُخترع', tv.rt === null && tv.mc === null, tv);
  const ms = omdbParse({ Response: 'True', Ratings: [], Metascore: '71' });
  check('وMetascore وحده يكفي لـMetacritic', ms.mc === 71 && ms.rt === null, ms);
  check('وانتهاء الحصة أو خطأ المفتاح يوقف السؤال', !!omdbParse({ Response: 'False', Error: 'Request limit reached!' }).stop && !!omdbParse({ Response: 'False', Error: 'Invalid API key!' }).stop && !omdbParse({ Response: 'False', Error: 'Incorrect IMDb ID.' }).stop); }

console.log('\n== توزيع الحصة اليومية');
{ const now = Date.parse('2026-11-28T12:00:00Z'), day = 864e5, cache = { day: '2026-11-28', used: 0, items: { tt1: { at: now - 30 * day }, tt2: { at: now - 2 * day }, tt3: { at: now - 5 * day }, tt4: { at: now - 10 * day } } };
  const q = omdbQueue(['tt1', 'tt2', 'tt3', 'tt4', 'tt5'], cache, new Set(['tt3']), now);
  check('ما لم يُسأل عنه أولاً، ثم الأقدم؛ والحديث كل ثلاثة أيام وغيره كل ثلاثة أسابيع', JSON.stringify(q) === JSON.stringify(['tt5', 'tt1', 'tt3']), q);
  const many = Array.from({ length: 1200 }, (_, i) => 'tt' + (1000000 + i)); let calls = 0;
  const fetcher = async () => { calls++; return new Response(JSON.stringify({ Response: 'True', Ratings: [{ Source: 'Rotten Tomatoes', Value: '50%' }] })); };
  const c2 = { day: '2026-11-27', used: 900, items: {} }; let rep = await omdbFill(many, c2, { key: 'k', fetcher, now });
  check('يوم جديد يبدأ عدّه من الصفر، ولا يتجاوز التشغيل الواحد 500 طلب', c2.day === '2026-11-28' && rep.asked === 500 && calls === 500 && c2.used === 500 && Object.keys(c2.items).length === 500, [rep, c2.used]);
  rep = await omdbFill(many, c2, { key: 'k', fetcher, now });
  check('ولا يتجاوز اليوم 950 طلباً مهما تكرر البناء', rep.asked === 450 && c2.used === 950, [rep, c2.used]);
  rep = await omdbFill(many, c2, { key: 'k', fetcher, now }); check('وبعدها لا يُسأل شيء حتى الغد', rep.asked === 0, rep);
  const c3 = { day: '', used: 0, items: {} }; let n3 = 0;
  rep = await omdbFill(['tt1', 'tt2', 'tt3', 'tt4', 'tt5', 'tt6', 'tt7', 'tt8', 'tt9'], c3, { key: 'k', now, fetcher: async () => { n3++; return new Response(JSON.stringify(n3 > 2 ? { Response: 'False', Error: 'Request limit reached!' } : { Response: 'True', Ratings: [] })); } });
  check('وانتهاء الحصة عندهم يوقف السؤال ويُحفظ ما وصل قبله', !!rep.stop && rep.got === 2 && Object.keys(c3.items).length === 2 && n3 <= 8, [rep, n3]); }

console.log('\n== Wikidata: ما لم يعده OMDb من النقاد (E114)');
{ const P = 'http://wikiba.se/ontology#PreferredRank', N = 'http://wikiba.se/ontology#NormalRank';
  const rows = [
    { imdb: 'tt0451279', src: 'Q105584', score: '93%', date: '2023-06-07T00:00:00Z', rank: N }, { imdb: 'tt0451279', src: 'Q105584', score: '7.7/10', date: '2022-04-30T00:00:00Z', rank: N },
    { imdb: 'tt0451279', src: 'Q150248', score: '76/100', date: '2025-01-02T00:00:00Z', rank: N },
    { imdb: 'tt0468569', src: 'Q105584', score: '94%', date: '2026-10-22T00:00:00Z', rank: N }, { imdb: 'tt0468569', src: 'Q105584', score: '91%', date: '2021-01-01T00:00:00Z', rank: N },
    { imdb: 'tt3896198', src: 'Q105584', score: '85%', date: '2026-06-29T00:00:00Z', rank: N }, { imdb: 'tt3896198', src: 'Q105584', score: '80%', date: '2020-01-01T00:00:00Z', rank: P },
    { imdb: 'tt1111111', src: 'Q150248', score: '8.1/10', rank: N }, { imdb: 'tt2222222', src: 'Q105584', score: '140%', rank: N }, { imdb: 'bad', src: 'Q105584', score: '50%', rank: N }, { imdb: 'tt3333333', src: 'Q999', score: '50%', rank: N } ];
  const w = wdPick(rows);
  check('Tomatometer بنسبته (لا متوسط «7.7/10») وMetascore من 100، بتاريخ كل منهما', JSON.stringify(w.tt0451279) === JSON.stringify({ rt: 93, rtd: '2023-06-07', mc: 76, mcd: '2025-01-02' }), w.tt0451279);
  check('والأحدث تاريخاً إن تعدّد، والرتبة المفضّلة قبل التاريخ', w.tt0468569.rt === 94 && w.tt3896198.rt === 80, [w.tt0468569, w.tt3896198]);
  check('ولا رقم من تقييم مستخدمين ولا نسبة فوق 100 ولا رقم IMDb غير صالح ولا مصدر آخر', !w.tt1111111 && !w.tt2222222 && !w.bad && !w.tt3333333, Object.keys(w));
  const q = wdQuery(['tt1', 'tt2']);
  check('والاستعلام برقمي IMDb (P345) والتقييم (P444) بمصدريه (P447) وتاريخه (P585)، بلا المهمَل رتبةً', /VALUES \?imdb \{ "tt1" "tt2" \}/.test(q) && /wd:Q105584 wd:Q150248/.test(q) && /wdt:P345/.test(q) && /pq:P585/.test(q) && /DeprecatedRank/.test(q), q);
  const cache = { items: { tt9000001: { rt: 70, rtd: '', mc: null, mcd: '' }, tt9000002: { rt: 60, rtd: '', mc: null, mcd: '' }, tt9000400: { rt: 55, rtd: '', mc: null, mcd: '' } } };
  const ids = Array.from({ length: 450 }, (_, i) => 'tt' + (9000001 + i)); let calls = 0;
  const rep = await wdFill(ids, cache, { size: 300, sparqlImpl: async qq => { calls++; if (calls === 2) throw new Error('Wikidata 503'); return qq.includes('"tt9000002"') ? [{ imdb: 'tt9000002', src: 'Q105584', score: '88%', date: '2026-01-01', rank: N }] : []; } });
  check('دفعات من 300: ما أجاب يحلّ محل ما كان (88% بعد 60%، وما لا رقم له الآن يُمحى)، وما تعذّر يبقى كما كان', calls === 2 && rep.batches === 2 && rep.failed === 1 && cache.items.tt9000002.rt === 88 && !cache.items.tt9000001 && cache.items.tt9000400.rt === 55, [rep, cache.items]);
  const im = { tt1: [7.5, 1000] }, omdb = { tt1: { rt: null, mc: 70 }, tt2: { rt: 91, mc: null } }, wd = { tt1: { rt: 85, mc: 60 }, tt2: { rt: 80, mc: 75 }, tt3: { rt: 50, mc: null } };
  check('الصف: IMDb من ملفها، والنقاد من OMDb أولاً ثم Wikidata لما نقص', JSON.stringify(row('tt1', { im, omdb, wd })) === JSON.stringify([7.5, 1000, 85, 70]) && JSON.stringify(row('tt2', { im, omdb, wd, old: [6, 9] })) === JSON.stringify([null, null, 91, 75]), [row('tt1', { im, omdb, wd }), row('tt2', { im, omdb, wd, old: [6, 9] })]);
  check('وما لم يعده مصدر هذه المرة يبقى كما كان، وما أعاد مصدره بلا رقم لا يُخترع', JSON.stringify(row('tt4', { im: null, omdb, wd, old: [6.1, 50, 77, 66] })) === JSON.stringify([6.1, 50, 77, 66]) && JSON.stringify(row('tt3', { im, omdb, wd, old: [5, 5, 40, 41] })) === JSON.stringify([null, null, 50, null]), [row('tt4', { im: null, omdb, wd, old: [6.1, 50, 77, 66] }), row('tt3', { im, omdb, wd, old: [5, 5, 40, 41] })]); }

console.log('\n== أرقام IMDb في البوابات');
{ const g = guideIds(); check('لكل دليل أرقامه من كتالوجه (DC ومارفل وFate)', g.dc.length > 150 && g.marvel.length > 150 && g.fate.length > 10 && g.dc.every(x => /^tt\d+$/.test(x)), { dc: g.dc.length, marvel: g.marvel.length, fate: g.fate.length, films: g.films.length }); }

console.log(fail ? `\n✗ ${fail} فحص فشل` : '\n✅ كل فحوص التقييمات نجحت'); process.exit(fail ? 1 : 0);
