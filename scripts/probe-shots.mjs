// مؤقت على فرع العمل: لوحة صغيرة من لقطات مختارة، تُطبع في السجل
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { wikiFiles } from './lib-wiki.mjs';
const [w, ...files] = fs.readFileSync('scripts/probe-list.txt', 'utf8').trim().split('\n'), u = {}; for (let i = 0; i < files.length; i += 40) Object.assign(u, await wikiFiles(w, files.slice(i, i + 40), 400));
fs.mkdirSync('/tmp/o', { recursive: true }); let n = 0; const got = [];
await Promise.all(files.map(async (f, i) => { const x = u[f]?.[0]; if (!x) return console.log('NOURL', f); const r = await fetch(x); if (!r.ok) return console.log('HTTP', r.status, f); fs.writeFileSync(`/tmp/o/${String(i).padStart(3, '0')}.img`, Buffer.from(await r.arrayBuffer())); got.push(i); n++; }));
console.log('GOT', n, JSON.stringify(u[files[0]]));
const L = fs.readdirSync('/tmp/o').sort(); for (let s = 0; s * 24 < L.length; s++) { execFileSync('montage', [...L.slice(s * 24, s * 24 + 24).flatMap(x => ['-label', x.slice(0, 3), `/tmp/o/${x}[0]`]), '-thumbnail', '230x130', '-geometry', '+3+3', '-tile', '4x', '-quality', '55', `/tmp/s${s}.jpg`]);
  console.log(`B64 ${s} ` + fs.readFileSync(`/tmp/s${s}.jpg`).toString('base64')); }
