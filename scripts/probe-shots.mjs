// مؤقت على فرع العمل: لقطات كل فيلم له ملخص (E129)
import fs from 'node:fs'; import { wikiShots, filmTitles, wikiFiles } from './lib-wiki.mjs'; import { loadRecaps } from './lib-recaps.mjs';
const G = JSON.parse(fs.readFileSync('data/recaps/wikis.json')).groups, F = new Map(JSON.parse(fs.readFileSync('site/films/data/films.json')).films.map(x => [x.id, x])), out = {};
for (const r of loadRecaps('.').filter(r => r.kind === 'movie' && r.doc.sum)) { const k = r.key, g = G.find(x => x.keys.includes(k)); if (!g) { console.log('NOWIKI', k, r.doc.t); continue; }
  try { const y = +String(F.get(k)?.date || '').slice(0, 4) || null, s = await wikiShots(g.w, filmTitles(r.doc.t, y, [].concat(g.film?.[k] || [])), { title: r.doc.t, skip: g.skip ? new RegExp(g.skip, 'i') : null }); out[k] = s; console.log(k, r.doc.t, '->', g.w, s?.t, s?.l.length || 0); } catch (e) { console.log('ERR', k, e.message); } }
fs.mkdirSync('/tmp/o', { recursive: true }); fs.writeFileSync('/tmp/o/shots.json', JSON.stringify(out));
console.log('<<<IM'); for (const [f, c] of out.m1726?.l || []) console.log(f + (c ? ' | ' + c : '')); console.log('IM>>>');
