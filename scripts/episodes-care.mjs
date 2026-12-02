// العناية بملخصات حلقات دليلَي DC ومارفل (E96) ومسلسلات «قائمة أفلامي» (E106): ما بقي بلا ترجمة عربية، والتالي منه بنصه الإنجليزي، وإضافة ما تُرجم، والفحص.
// المصدر: الحلقات المبنية في site/<الدليل>/data/episodes/<العمل>.json (overviewEn)، والترجمة في
// data/translations/episodes/<العمل>.json (DC) أو data/<marvel|films>/translations/episodes/<العمل>.json: { "<الموسم>-<الحلقة>": "الملخص" }.
// والعمل في قائمة أفلامي رقمه في TMDB بحرف t (t225180). قواعدها في docs/GLOSSARY.md (DC) وdocs/GLOSSARY-marvel.md: ترجمة بالمعنى بجمل قصيرة،
// والأسماء بلفظها، وبلا حرق يتجاوز ملخص الحلقة (ومسلسلات القائمة على القواعد نفسها).
//   node scripts/episodes-care.mjs pending [dc|marvel|films]           ما بقي لكل عمل (وفي آخره المجموع)
//   node scripts/episodes-care.mjs next <dc|marvel|films> [عدد] [العمل]  التالي من الحلقات بنصها الإنجليزي (من أول عمل بقي فيه شيء، أو من المسمّى)
//   node scripts/episodes-care.mjs add <dc|marvel|films> <ملف.json>      { "<العمل>": { "<م-ح>": "الملخص" } } يُدمج في ملفات الترجمة
//   node scripts/episodes-care.mjs check [dc|marvel|films]             كل مفتاح ترجمة له حلقة بنص في البيانات المبنية، ولا ملخص فارغ ولا لاتيني خالص
import fs from 'node:fs';
const root = new URL('../', import.meta.url), G = ['dc', 'marvel', 'films'];
const trDir = g => new URL(g === 'dc' ? 'data/translations/episodes/' : `data/${g}/translations/episodes/`, root);
const epDir = g => new URL(`site/${g}/data/episodes/`, root);
const rd = (u, fb) => { try { return JSON.parse(fs.readFileSync(u)); } catch { return fb; } };
// قائمة أفلامي: ما أُضيف بالزر أحدثه أولاً (غالباً ما تشاهده الآن)، ثم مسلسلات القائمة بترتيبها.
// ومسلسل +18 يُوسم في الناتج (adult): يُترجم كغيره بأمانة بلا تلطيف (E69)، ورقمه وحده في الإيداعات والطلبات بلا اسمه
const adult = new Set();
const order = g => { if (g === 'films') { const tv = (rd(new URL('site/films/data/films.json', root), { films: [] }).films || []).filter(f => f.kind === 'tv');
    for (const f of tv) if (f.adult) adult.add(f.id);
    return [...tv.filter(f => f.src === 'added').sort((a, b) => (b.ord || 0) - (a.ord || 0)), ...tv.filter(f => f.src !== 'added')].map(f => f.id); }
  const b = rd(new URL(`site/${g}/data/base.json`, root), { placements: [] }), seen = new Set(), out = [];
  for (const p of [...b.placements].sort((a, c) => a.universe.localeCompare(c.universe) || a.position - c.position)) if (!seen.has(p.work)) { seen.add(p.work); out.push(p.work); }
  return out; };
// لكل عمل: الحلقات ذات النص الإنجليزي التي لا عربية لها في البناء ولا في ملف ترجمتنا
export function pendingOf(g) {
  const out = []; if (!fs.existsSync(epDir(g))) return out;
  const files = new Set(fs.readdirSync(epDir(g)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)));
  for (const id of [...order(g).filter(i => files.has(i)), ...[...files].filter(i => !order(g).includes(i))]) {
    const ep = rd(new URL(id + '.json', epDir(g)), { seasons: [] }), tr = rd(new URL(id + '.json', trDir(g)), {}), list = [];
    for (const s of ep.seasons || []) for (const e of s.episodes || []) { const k = `${s.n}-${e.n}`, en = (e.overviewEn || '').trim();
      if (en && !(e.overviewAr || '').trim() && !tr[k]) list.push({ k, name: e.name || '', en }); }
    if (list.length) out.push({ id, list });
  }
  return out;
}
const [cmd, a1, a2, a3] = process.argv.slice(2);
if (cmd === 'pending') { let t = 0, w = 0;
  for (const g of a1 ? [a1] : G) { const P = pendingOf(g); for (const { id, list } of P) { const words = list.reduce((n, e) => n + e.en.split(/\s+/).length, 0); t += list.length; w += words; console.log(`${g}\t${id}${adult.has(id) ? ' +18' : ''}\t${list.length}\t${words}`); } }
  console.log(JSON.stringify({ pending: t, words: w })); }
else if (cmd === 'next') { const g = a1, n = +a2 || 30, P = pendingOf(g), start = a3 ? P.findIndex(p => p.id === a3) : 0; let left = n;
  for (const { id, list } of P.slice(Math.max(0, start))) { if (left <= 0) break; console.log(`\n# ${id}${adult.has(id) ? ' +18' : ''} (بقي ${list.length})`);
    for (const e of list.slice(0, left)) { console.log(`${e.k} | ${e.name} | ${e.en}`); left--; } } }
else if (cmd === 'add') { const g = a1, batch = rd(a2, null); if (!batch) { console.error('ملف الدفعة غير صالح'); process.exit(1); }
  fs.mkdirSync(trDir(g), { recursive: true }); let n = 0;
  for (const [id, m] of Object.entries(batch)) { const ep = rd(new URL(id + '.json', epDir(g)), null); if (!ep) { console.error('عمل بلا حلقات مبنية: ' + id); process.exit(1); }
    const keys = new Set((ep.seasons || []).flatMap(s => (s.episodes || []).map(e => `${s.n}-${e.n}`))), u = new URL(id + '.json', trDir(g)), tr = rd(u, {});
    for (const [k, v] of Object.entries(m)) { if (!keys.has(k)) { console.error(`مفتاح بلا حلقة: ${id} ${k}`); process.exit(1); } if (!String(v).trim()) continue; tr[k] = String(v).trim(); n++; }
    const sorted = Object.fromEntries(Object.entries(tr).sort(([a], [b]) => { const [x, y] = a.split('-').map(Number), [p, q] = b.split('-').map(Number); return x - p || y - q; }));
    fs.writeFileSync(u, JSON.stringify(sorted, null, 1) + '\n'); }
  console.log(JSON.stringify({ added: n })); }
else if (cmd === 'check') { const bad = [];
  for (const g of a1 ? [a1] : G) { if (!fs.existsSync(trDir(g))) continue;
    for (const f of fs.readdirSync(trDir(g)).filter(f => f.endsWith('.json'))) { const id = f.slice(0, -5), ep = rd(new URL(f, epDir(g)), null), tr = rd(new URL(f, trDir(g)), {});
      if (!ep) { bad.push(`${g} ${id}: لا حلقات مبنية`); continue; }
      const keys = new Set((ep.seasons || []).flatMap(s => (s.episodes || []).map(e => `${s.n}-${e.n}`)));
      for (const [k, v] of Object.entries(tr)) { if (!keys.has(k)) bad.push(`${g} ${id} ${k}: بلا حلقة`); if (!/[؀-ۿ]/.test(v)) bad.push(`${g} ${id} ${k}: ليس عربياً`); } } }
  console.log(bad.length ? bad.join('\n') : 'سليم'); process.exit(bad.length ? 1 : 0); }
else { console.log('pending | next <dc|marvel|films> [n] [work] | add <dc|marvel|films> <file> | check'); }
