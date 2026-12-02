// صور الحلقة في «أنمياتي» (/api/anime-stills?tv=&s=&e=، E105): كل ما في TMDB من صور لحلقة (stills)، لا صورتها الأولى وحدها التي يحملها
// ملف حلقات العمل. تُطلب حين تُفتح الحلقة، ومفتاح TMDB_API_KEY في Netlify فلا يصل إلى الصفحة. قراءة عامة بلا كلمة سر (بيانات TMDB العامة نفسها):
// أرقام فقط تُقبل، ولا يخرج إلا مسار الصورة ومقاسها. والرد يُحفظ في ذاكرة Netlify المشتركة (durable) شهراً، فلا تُستدعى الدالة للحلقة نفسها
// ثانية ولا تُسأل TMDB. المرجع: docs.netlify.com/build/caching/caching-overview وdeveloper.themoviedb.org/reference/tv-episode-images
// (بلا language تعود صور كل اللغات).
import { tmdb, hasKey } from '../../scripts/lib-tmdb.mjs';

const DAY = 86400, WAIT = 8000, MAX = 60;
const out = (status, body, days = 0) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8',
  ...(days ? { 'cache-control': `public, max-age=${DAY}`, 'netlify-cdn-cache-control': `public, durable, s-maxage=${days * DAY}`, 'netlify-vary': 'query=tv|s|e' } : { 'cache-control': 'no-store' }) } });
const int = (v, max) => /^\d{1,7}$/.test(v || '') && +v <= max ? +v : -1;
export const PATH = /^\/[A-Za-z0-9_-]{4,80}\.(?:jpg|jpeg|png|webp)$/;
// الصور كما رتّبتها TMDB، بلا تكرار، ومسارها وحده بشكله المعروف (لا يُمرَّر نص غريب إلى الصفحة)
export const pick = r => { const seen = new Set(), st = [];
  for (const x of r?.stills || []) { const p = String(x?.file_path || ''); if (!PATH.test(p) || seen.has(p)) continue; seen.add(p);
    const w = Math.round(+x.width) || 0, h = Math.round(+x.height) || 0; st.push(w > 0 && h > 0 ? [p, w, h] : [p]); }
  return st.slice(0, MAX); };

export default async req => {
  if (req.method !== 'GET') return out(405, { error: 'GET only' });
  const q = new URL(req.url).searchParams, tv = int(q.get('tv'), 9999999), s = int(q.get('s'), 500), e = int(q.get('e'), 9999);
  if (tv < 1 || s < 0 || e < 0) return out(400, { error: 'طلب غير صالح.' });
  if (!hasKey()) return out(500, { error: 'إعدادات الخادم ناقصة: TMDB_API_KEY غير موجود في Netlify.' });
  let timer;
  try {
    const r = await Promise.race([tmdb(`/tv/${tv}/season/${s}/episode/${e}/images`),
      new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error('timeout'), { status: 504 })), WAIT); })]);
    return out(200, { st: pick(r) }, 30);
  } catch (er) {
    if (er.status === 404) return out(200, { st: [] }, 7);   // لا حلقة بهذا الرقم في TMDB
    if (er.status === 401) return out(502, { error: 'مفتاح TMDB_API_KEY في Netlify غير صالح.' });
    console.error(er.message); return out(502, { error: 'تعذّر جلب صور الحلقة الآن.' });
  } finally { clearTimeout(timer); }
};

// والمسار العام /api/stills لمسلسلات «قائمة أفلامي» (E106): الدالة نفسها
export const config = { path: ['/api/anime-stills', '/api/stills'] };
