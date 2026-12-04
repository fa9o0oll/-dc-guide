// يفحص خطوط الموقع العربية (E112): كل خط فيه حروف عربية تسجّل ميزات وصلها (init وmedi وfina) تحت نظام الكتابة arab.
// HarfBuzz (Chrome وAndroid وFirefox) يرجع إلى DFLT إن غاب arab فتتصل الحروف، وCoreText (كل متصفح على iPhone، وSafari على Mac)
// لا يشكّل العربية إلا به، فتظهر حروفاً منفصلة: كان هذا حال Handjet في «ألعابي» على iPhone. ويفحص أن الصفحات تطلب النسخة المصلّحة.
// node tests/fonts.test.mjs
import fs from 'node:fs'; import zlib from 'node:zlib';
const dir = new URL('../site/fonts/', import.meta.url), site = new URL('../site/', import.meta.url);
let fail = 0; const check = (name, ok, info) => { console.log(`  ${ok ? '✓' : '✗'} ${name}${ok ? '' : ' — ' + JSON.stringify(info)}`); if (!ok) fail++; };

// WOFF2: الجداول كلها في تيار Brotli واحد بترتيب دليلها بلا حشو؛ glyf وloca وhmtx قد تكون محوّلة فطولها في التيار طول تحويلها
const KNOWN = 'cmapheadhheahmtxmaxpnameOS/2postcvt fpgmglyflocaprepCFF VORGEBDTEBLCgasphdmxkernLTSHPCLTVDMXvheavmtxBASEGDEFGPOSGSUBEBSCJSTFMATHCBDTCBLCCOLRCPALSVG sbixacntavarbdatblocbslncvarfdscfeatfmtxfvargvarhstyjustlcarmortmorxopbdproptrakZapfSilfGlatGlocFeatSill'.match(/.{4}/g);   // 63 وسماً معروفاً بأرقامها في دليل الجداول، كل منها أربعة أحرف
function tables(buf) {
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('ليس WOFF2');
  const n = buf.readUInt16BE(12), packed = buf.readUInt32BE(20); let p = 48; const dirs = [];
  const b128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const c = buf[p++]; v = v * 128 + (c & 0x7f); if (!(c & 0x80)) return v; } throw new Error('UIntBase128'); };
  for (let i = 0; i < n; i++) { const fl = buf[p++], tag = (fl & 63) === 63 ? buf.toString('latin1', p, (p += 4)) : KNOWN[fl & 63], ver = fl >> 6, orig = b128();
    const tr = tag === 'glyf' || tag === 'loca' ? ver === 0 : ver !== 0; dirs.push({ tag, len: tr ? b128() : orig }); }
  const data = zlib.brotliDecompressSync(buf.subarray(p, p + packed)), out = {}; let o = 0;
  for (const d of dirs) { out[d.tag] = data.subarray(o, o + d.len); o += d.len; }
  return out;
}
// ScriptList وFeatureList في رأس GSUB/GPOS: الإزاحتان بعد رقم الإصدار
const layout = t => { if (!t) return null; const sl = t.readUInt16BE(4), fl = t.readUInt16BE(6), tags = (off, size) => Array.from({ length: t.readUInt16BE(off) }, (_, i) => t.toString('latin1', off + 2 + i * size, off + 6 + i * size));
  return { scripts: tags(sl, 6), features: [...new Set(tags(fl, 6))] }; };

console.log('\n== الخطوط العربية: وصل الحروف تحت arab');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.woff2')).sort(), arabic = files.filter(f => /arabic-(?!latin)/.test(f));
check('في الموقع خطوط عربية تُفحص', arabic.length >= 8, arabic);
for (const f of arabic) {
  let t; try { t = tables(fs.readFileSync(new URL(f, dir))); } catch (e) { check(`${f} يُقرأ`, false, e.message); continue; }
  const sub = layout(t.GSUB), pos = layout(t.GPOS), joins = ['init', 'medi', 'fina'].every(x => sub?.features.includes(x));
  check(`${f}: ميزات الوصل تحت arab في GSUB${t.GPOS ? ' وGPOS' : ''}`, joins && sub.scripts.includes('arab') && (!pos || pos.scripts.includes('arab')), { gsub: sub, gpos: pos?.scripts });
}

console.log('\n== الصفحات تطلب Handjet المصلّح (لا الأصل من Fontsource)');
const refs = ['hub.css', 'games.css', 'index.html', 'games/index.html'].map(p => [p, fs.readFileSync(new URL(p, site), 'utf8')]);
check('لا ذكر للملف القديم handjet-arabic-full-normal.woff2', refs.every(([, s]) => !s.includes('handjet-arabic-full-normal.woff2')), refs.filter(([, s]) => s.includes('handjet-arabic-full-normal.woff2')).map(([p]) => p));
check('والجديد في قاعدتي الخط وفي التحميل المسبق للقاعة وألعابي', refs.every(([, s]) => s.includes('handjet-arabic-full-arab.woff2')) && fs.existsSync(new URL('handjet-arabic-full-arab.woff2', dir)), refs.map(([p, s]) => [p, s.includes('handjet-arabic-full-arab.woff2')]));

console.log(fail ? `\n✗ ${fail} فحص فشل` : '\n✅ كل فحوص الخطوط نجحت'); process.exit(fail ? 1 : 0);
