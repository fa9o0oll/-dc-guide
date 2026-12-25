// مؤقت على فرع العمل: لوحة صغيرة من لقطات مختارة، تُطبع في السجل
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { wikiFiles } from './lib-wiki.mjs';
const [w, ...files] = fs.readFileSync('scripts/probe-list.txt', 'utf8').trim().split('\n'), u = {}; for (let i = 0; i < files.length; i += 40) Object.assign(u, await wikiFiles(w, files.slice(i, i + 40), 400));
fs.mkdirSync('/tmp/o', { recursive: true }); let n = 0; const got = [];
const q = files.map((f, i) => [f, i]); const get = async x => { for (let t = 0; t < 3; t++) try { return await fetch(x, { signal: AbortSignal.timeout(15000) }); } catch { await new Promise(r => setTimeout(r, 800)); } return null; };
await Promise.all(Array.from({ length: 6 }, async () => { for (let z; (z = q.shift());) { const [f, i] = z, x = u[f]?.[0]; if (!x) { console.log('NOURL', f); continue; } const r = await get(x); if (!r?.ok) { console.log('HTTP', r?.status, f); continue; } fs.writeFileSync(`/tmp/o/${String(i).padStart(3, '0')}.img`, Buffer.from(await r.arrayBuffer())); n++; } }));
console.log('GOT', n, JSON.stringify(u[files[0]]));
const L = fs.readdirSync('/tmp/o').sort(); for (let s = 0; s * 24 < L.length; s++) { execFileSync('montage', [...L.slice(s * 24, s * 24 + 24).flatMap(x => ['-label', x.slice(0, 3), `/tmp/o/${x}[0]`]), '-thumbnail', '230x130', '-geometry', '+3+3', '-tile', '4x', '-quality', '55', `/tmp/s${s}.jpg`]);
  console.log(`B64 ${s} ` + fs.readFileSync(`/tmp/s${s}.jpg`).toString('base64')); }
