// العناية بملخصات «ما فات» (E120). الملخصات يكتبها Claude بالبحث في المصادر (docs/GAMES-CARE.md، قسم «ملخصات ما فات»).
//   node scripts/recaps-care.mjs pending [عدد]   ما طلبته صفحات الموقع ولم يُكتب بعد (فرع requests، الملف data/recaps/requests.json)، الأقدم طلباً أولاً
//   node scripts/recaps-care.mjs check           يفحص كل ملفات data/recaps (الصيغة واللغة والمصادر)، ويخرج بخطأ إن وجد شيئاً
//   node scripts/recaps-care.mjs short [عدد|مفتاح] ما كُتب مختصراً دون حد الكمال (E128)، الأشد نقصاً أولاً: حروفه وأقل ما يُقبل، ومشاهد جمعت حلقات (وبمفتاح: العمل وحده ولو كان كاملاً)
//   node scripts/recaps-care.mjs show <مفتاح>    ما كُتب لعمل: t60574 (مسلسل) أو m603 (فيلم) أو a5114 (أنمي) أو g1020 (لعبة)
//   node scripts/recaps-care.mjs shots <مفتاح فيلم> مشاهده، ولقطات معرضه في موسوعته بترتيبها، ليُختار لكل حدث لقطته i (E129)؛ وبلا مفتاح: الأفلام التي لها معرض ولم تُختر لقطاتها
//   node scripts/recaps-care.mjs clips [مفتاح|عدد]  مشاهد كل جزء بجانب مقاطعه الرسمية التي يحفظها البناء، ليُختار لكل حدث مقطعه (E121)
// الطلب: { k: مفتاح العمل، need: ما ينقصه ("s1" ملخص الموسم 1، "p3" ما قبل الموسم 3، و"s" و"p" لغير المسلسل)، after: مفاتيح ما قبله في سلسلته
// (لـ"p" في غير المسلسل)، title، p: البوابة، at }. وعمل +18 (ad) برقمه وحده.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadRecaps, KINDS, clipEp, fullness } from './lib-recaps.mjs';

const root = process.env.RECAPS_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [cmd = 'pending', arg] = process.argv.slice(2);
const KIND = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [v, k]));
function requested() { try { execFileSync('git', ['fetch', '-q', 'origin', 'requests'], { cwd: root, stdio: 'ignore', timeout: 30000 }); } catch {}
  try { return JSON.parse(execFileSync('git', ['show', 'origin/requests:data/recaps/requests.json'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).ar || []; } catch { return []; } }
const all = loadRecaps(root), have = new Map(all.filter(r => !r.errs.length).map(r => [r.key, new Set(r.tokens)]));

if (cmd === 'check') {
  const bad = all.filter(r => r.errs.length); for (const r of bad) for (const e of r.errs) console.log('✗ ' + e);
  console.log(JSON.stringify({ files: all.length, ok: all.length - bad.length, bad: bad.length }));
  if (bad.length) process.exit(1);
} else if (cmd === 'show') {
  const k = String(arg || ''), kind = KIND[k[0]], r = all.find(x => x.key === k);
  if (!kind) { console.log('المفتاح: t<رقم> أو m<رقم> أو a<رقم> أو g<رقم>'); process.exit(1); }
  console.log(JSON.stringify({ key: k, file: path.relative(root, path.join(root, 'data/recaps', kind, k.slice(1) + '.json')), written: r ? r.tokens : [], errs: r?.errs || [] }, null, 1));
} else if (cmd === 'pending') {
  const max = +arg || 1e9, seen = new Map();
  for (const x of requested()) { const k = String(x.k || ''); if (!/^[tmag]\d{1,8}$/.test(k)) continue;
    const cur = seen.get(k) || { k, kind: KIND[k[0]], title: x.title || '', need: new Set(), after: x.after || [], p: x.p || '', at: x.at || '', ad: !!x.ad };
    for (const n of x.need || []) cur.need.add(n); if (x.after?.length) cur.after = x.after; if (x.at && (!cur.at || x.at < cur.at)) cur.at = x.at; if (x.title) cur.title = x.title; seen.set(k, cur); }
  const out = [];
  for (const r of seen.values()) { const h = have.get(r.k) || new Set(), miss = [...r.need].filter(n => !h.has(n) && !h.has('x')); if (!miss.length) continue;
    out.push({ k: r.k, kind: r.kind, title: r.ad ? `+18 #${r.k.slice(1)}` : r.title, need: miss.sort(), ...(r.after.length ? { after: r.after } : {}), p: r.p, at: r.at,
      file: `data/recaps/${r.kind}/${r.k.slice(1)}.json`, exists: fs.existsSync(path.join(root, 'data/recaps', r.kind, r.k.slice(1) + '.json')) }); }
  out.sort((a, b) => String(a.at).localeCompare(String(b.at)));
  for (const r of out.slice(0, max)) console.log(JSON.stringify(r));
  console.log(JSON.stringify({ requested: seen.size, pending: out.length, parts: out.reduce((n, r) => n + r.need.length, 0) }));
} else if (cmd === 'short') {
  // دقائق الحلقة أو الفيلم من بيانات الموقع المبنية، ليُعرف حدّه
  const J = f => { try { return JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); } catch { return null; } }, mid = a => a.sort((x, y) => x - y)[a.length >> 1] || 0;
  const an = new Map((J('site/anime/data/catalog.json')?.anime || []).map(x => [x.id, x.dur || 0])), fm = new Map((J('site/films/data/films.json')?.films || []).map(x => [x.id, x.runtime || 0]));
  const tv = (id, n) => { for (const g of ['films', 'dc', 'marvel']) { const d = J(`site/${g}/data/episodes/${g === 'films' ? 't' : ''}${id}.json`); const s = d?.seasons?.find(x => x.n === n); if (s) return mid((s.episodes || []).map(e => e.runtime || 0).filter(Boolean)); } return 0; };
  const one = /^[tmag]\d+$/.test(arg || '') ? arg : null, max = one ? 1e9 : +arg || 1e9, out = [];
  for (const r of all.filter(x => !x.errs.length && (!one || x.key === one))) {
    const parts = r.kind === 'tv' ? Object.entries(r.doc.s || {}).map(([n, p]) => [`s${n}`, p, tv(r.id, +n)]) : [['s', r.doc, r.kind === 'anime' ? an.get(r.id) : fm.get(r.key)]];
    for (const [n, p, min] of parts) { const x = fullness(r.kind, p, min || 0); if (x && (one || x.n < x.want)) out.push({ k: r.key, part: n, title: r.doc.t, ...x, min: min || null, pct: Math.round(100 * x.n / x.want), file: path.relative(root, r.file) }); } }
  out.sort((a, b) => a.pct - b.pct); for (const x of out.slice(0, max)) console.log(JSON.stringify(x));
  console.log(JSON.stringify({ short: out.length, works: new Set(out.map(x => x.k)).size }));
} else if (cmd === 'shots') {
  let sh = {}; try { sh = JSON.parse(fs.readFileSync(path.join(root, 'data/generated/recaps/shots.json'), 'utf8')); } catch {}
  const films = all.filter(x => x.kind === 'movie' && !x.errs.length && Array.isArray(x.doc.sum)), r = arg && films.find(x => x.key === arg);
  if (arg && !r) { console.log(`لا ملخص بمشاهد لـ${arg}`); process.exit(1); }
  if (r) { console.log(`## ${r.key} — ${r.doc.t}  (${sh[r.key]?.t || 'لا معرض له بعد: يُجمع في البناء إن كانت له مجموعة في wikis.json'})`);
    r.doc.sum.forEach((b, i) => console.log(`  [${i}] ${b.h || ''}${b.i ? `  ← ${[].concat(b.i).join(' ؛ ')}` : ''}  ${b.p.replace(/\s+/g, ' ').slice(0, 110)}…`));
    for (const [f, c] of sh[r.key]?.l || []) console.log(`    • ${f}${c ? `  (${c})` : ''}`); }
  else for (const x of films) { const n = sh[x.key]?.l?.length || 0, set = x.doc.sum.filter(b => b.i).length; if (set < x.doc.sum.length) console.log(JSON.stringify({ k: x.key, title: x.doc.t, beats: x.doc.sum.length, set, shots: n })); }
} else if (cmd === 'clips') {
  // مقاطع المشاهد (E121): لكل جزء له ملخص ومقاطع رسمية (Clip، وإلا ما سواه) لم يُختر منها شيء: مشاهده بأرقامها، ومقاطعه بأرقامها ونوعها واسمها،
  // فيُختار لكل حدث مقطعه (v في المشهد). arg: مفتاح عمل وحده (m155)، أو عدد الأجزاء (الافتراضي 8)
  let media = {}; try { media = JSON.parse(fs.readFileSync(path.join(root, 'data/generated/recaps/media.json'), 'utf8')); } catch {}
  const one = /^[tmag]\d+$/.test(arg || '') ? arg : null, max = one ? 1e9 : +arg || 8; let shown = 0, left = 0;
  for (const r of all.filter(x => !x.errs.length && (!one || x.key === one))) {
    const parts = r.kind === 'tv' ? Object.entries(r.doc.s || {}).map(([n, p]) => [`${r.key}/s${n}`, p, [...(media[`${r.key}/s${n}/vl`] || []), ...(media[`${r.key}/vl`] || [])]]) : [[r.key, r.doc, media[`${r.key}/vl`] || []]];
    for (const [k, p, vl] of parts) { if (!Array.isArray(p?.sum) || !vl.length) continue;
      // وفي المسلسل ما يسمّي حلقته يلتحق بها في البناء وحده (فلا يُعرض هنا)
      const sn = r.kind === 'tv' ? +k.split('/s')[1] : 0, auto = x => sn && clipEp(x[2], sn) != null;
      const used = new Set(p.sum.flatMap(b => [].concat(b.v || []))), cand = vl.filter(x => !used.has(x[0]) && !auto(x) && (one || !['Trailer', 'Teaser', 'Opening Credits'].includes(x[1])));
      if (!cand.length || (!one && p.sum.some(b => b.v))) continue;   // جزء اختيرت مقاطعه مرة لا يُعاد
      if (shown >= max) { left++; continue; } shown++;
      console.log(`\n## ${k} — ${r.doc.t}${r.kind === 'movie' ? '' : ''}  (${path.relative(root, r.file)})`);
      p.sum.forEach((b, i) => console.log(`  [${i}]${b.e ? ` ح${b.e.join(',')}` : ''} ${b.h || ''}${b.v ? `  ← ${[].concat(b.v).join(' ')}` : ''}  ${b.p.replace(/\s+/g, ' ').slice(0, 110)}…`));
      for (const x of [...new Map(cand.map(x => [x[0], x])).values()]) console.log(`    • ${x[0]}  ${x[1]}  ${x[2]}${x[4] ? `  (${x[4]})` : ''}`); } }
  console.log(JSON.stringify({ shown, left }));
} else { console.log('الأوامر: pending [عدد] | check | show <مفتاح> | short [عدد أو مفتاح] | shots [مفتاح فيلم] | clips [مفتاح أو عدد]'); process.exit(1); }
