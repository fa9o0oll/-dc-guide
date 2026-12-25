// مؤقت على فرع العمل: صفحات لقطات الأفلام في الموسوعات وأسماء ملفاتها وشروحها (E129)
const UA = 'watch-guide-recaps (github.com/fa9o0oll/-dc-guide)';
const api = async (w, p) => (await fetch(`https://${w}.fandom.com/api.php?` + new URLSearchParams({ format: 'json', formatversion: '2', ...p }), { headers: { 'User-Agent': UA } })).json();
const L = [['marvelcinematicuniverse', 'Iron Man (film)'], ['marvelcinematicuniverse', 'Avengers: Infinity War'], ['dcextendeduniverse', 'Man of Steel (film)'], ['dcextendeduniverse', 'Wonder Woman (film)'], ['dcmovies', 'The Dark Knight'], ['saw', 'Saw (film)'], ['saw', 'Saw'], ['marvel-movies', 'Venom (film)'], ['mortalkombat', 'Mortal Kombat (2021 film)']];
for (const [w, t] of L) try {
  const s = await api(w, { action: 'query', list: 'allpages', apprefix: t, aplimit: '30' }); console.log(`\n##### ${w} | ${t}\npages:`, (s.query?.allpages || []).map(x => x.title).join(' ; '));
  for (const g of [`${t}/Gallery`, t]) { const r = await api(w, { action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: g }); const p = r.query?.pages?.[0], x = p?.revisions?.[0]?.slots?.main?.content || '';
    console.log(`== ${g} -> ${p?.title} ${p?.missing ? 'MISSING' : x.length}`); const lines = x.split('\n'); const im = lines.filter(l => /\.(jpe?g|png|webp)/i.test(l) || /^==/.test(l)); console.log('imgs', im.filter(l => !/^==/.test(l)).length);
    console.log(im.filter((l, i) => i < 40 || i % 6 === 0).slice(0, 110).map(l => l.slice(0, 170)).join('\n')); }
} catch (e) { console.log(w, t, e.message); }
