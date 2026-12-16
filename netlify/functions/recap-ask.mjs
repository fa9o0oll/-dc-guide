// دالة «ما فات» (E120، /api/recap-ask): حين تعرض صفحةٌ عملاً لم تكمله وينقصه ملخص (جزء شاهدته، أو ما قبل الجزء الذي ينتظرك)،
// تطلبه دفعة واحدة فيُكتب في data/recaps/requests.json على فرع requests، لا على main، فلا يعيد بناء الموقع ولا نشره. ويكتبه المرور الآلي
// (docs/GAMES-CARE.md، قسم «ملخصات ما فات»: node scripts/recaps-care.mjs pending).
// محمية بكلمة سر «أضف لعبة» (ADD_GAME_PASSWORD، وإلا «أضف فيلماً» ADD_FILM_PASSWORD) كدالة «ترجمها لي». GH_TOKEN رمز GitHub بصلاحية الكتابة.
// المفاتيح تُقرأ من متغيرات Netlify ولا تُكتب في أي ملف. ولا يصل من سجل صاحب الموقع إلا ما يلزم الكاتب: مفتاح العمل، والأجزاء التي ينقصها
// ملخص، ومفاتيح ما قبله في سلسلته، واسمه. وعمل +18 (ad) بمفتاحه وحده: لا يدخل اسمه الطلب ولا عنوان الإيداع (E69).
import { createHash, timingSafeEqual } from 'node:crypto';

const REPO = process.env.GH_REPO || 'fa9o0oll/-dc-guide', BRANCH = 'main', REQ_BRANCH = 'requests', FILE = 'data/recaps/requests.json', KEEP = 600, MAX = 40;
export const KEY = /^[tmag]\d{1,8}$/, NEED = { t: /^[sp]\d{1,3}$/, m: /^[sp]$/, a: /^[sp]$/, g: /^[sp]$/ };
export const PORTALS = ['films', 'drama', 'anime', 'games', 'dc', 'marvel', 'fate'];
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const digest = x => createHash('sha256').update(String(x)).digest(), same = (a, b) => timingSafeEqual(digest(a), digest(b));
const wait = ms => new Promise(r => setTimeout(r, ms));
const password = () => process.env.ADD_GAME_PASSWORD || process.env.ADD_FILM_PASSWORD;
const clean = s => String(s || '').replace(/[^\p{L}\p{N} .,:;!?'’&()+\-\/☆]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 100);

// الطلب كما يُحفظ، أو null إن لم يصلح
export function tidy(x, portal) {
  const k = String(x?.k || ''); if (!KEY.test(k)) return null;
  const need = [...new Set((Array.isArray(x.need) ? x.need : []).map(String).filter(n => NEED[k[0]].test(n)))].sort().slice(0, 40); if (!need.length) return null;
  const after = k[0] === 't' ? [] : [...new Set((Array.isArray(x.after) ? x.after : []).map(String).filter(a => KEY.test(a) && a[0] === k[0] && a !== k))].slice(0, 40);
  return { k, need, ...(after.length ? { after } : {}), ...(x.ad ? { ad: 1 } : { title: clean(x.title) }), p: portal };
}
// يضيف الطلبات إلى الملف على فرع requests (يُنشأ الفرع من رأس main إن لم يوجد) بإيداع واحد. يعيد عدد ما أُضيف أو زِيد عليه، و0 إن كان كله مطلوباً من قبل.
// يعيد المحاولة إن تغيّر الملف بين القراءة والكتابة
export async function request(asks) {
  const api = `https://api.github.com/repos/${REPO}`, file = `${api}/contents/${FILE}`, gh = st => Object.assign(new Error('GitHub ' + st), { gh: st });
  const headers = { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'watch-guide-recap-ask' };
  for (let attempt = 0; attempt < 3; attempt++) {
    const cur = await fetch(`${file}?ref=${REQ_BRANCH}`, { headers }); let doc = { ar: [] }, sha;
    if (cur.status === 200) { const j = await cur.json(); sha = j.sha; try { doc = JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')); } catch {} if (!doc || !Array.isArray(doc.ar)) doc = { ar: [] }; }
    else if (cur.status === 404) {   // الملف غير موجود، أو الفرع نفسه
      const br = await fetch(`${api}/git/ref/heads/${REQ_BRANCH}`, { headers });
      if (br.status === 404) { const main = await fetch(`${api}/git/ref/heads/${BRANCH}`, { headers }); if (!main.ok) throw gh(main.status);
        const mk = await fetch(`${api}/git/refs`, { method: 'POST', headers, body: JSON.stringify({ ref: `refs/heads/${REQ_BRANCH}`, sha: (await main.json()).object.sha }) }); if (!mk.ok && mk.status !== 422) throw gh(mk.status); }
      else if (!br.ok) throw gh(br.status);
    } else throw gh(cur.status);
    const by = new Map(doc.ar.map(x => [x.k, x])), now = new Date().toISOString(); let n = 0;
    for (const a of asks) { const old = by.get(a.k);
      if (!old) { by.set(a.k, { ...a, at: now }); n++; continue; }
      const need = [...new Set([...(old.need || []), ...a.need])].sort(), grew = need.length > (old.need || []).length || (a.after && (a.after.length !== (old.after || []).length));
      if (grew) { by.set(a.k, { ...old, need, ...(a.after ? { after: a.after } : {}) }); n++; } }
    if (!n) return 0;
    doc.ar = [...by.values()].slice(-KEEP);
    const named = asks.filter(a => a.title).map(a => a.title), msg = `recaps: ${asks.length === 1 ? (named[0] || '#' + asks[0].k) : `${asks.length} works${named.length ? ` (${named.slice(0, 3).join(', ')}${named.length > 3 ? '…' : ''})` : ''}`}`;
    const put = await fetch(file, { method: 'PUT', headers, body: JSON.stringify({ message: msg, branch: REQ_BRANCH, ...(sha ? { sha } : {}), content: Buffer.from(JSON.stringify(doc, null, 1) + '\n').toString('base64') }) });
    if (put.ok) return n;
    if (put.status !== 409 && put.status !== 422) throw gh(put.status);
    await wait(400);
  }
  throw new Error('GitHub conflict');
}

export default async req => {
  if (req.method !== 'POST') return json(405, { error: 'POST only' });
  if (!password()) return json(500, { error: 'إعدادات الخادم ناقصة: كلمة السر (ADD_GAME_PASSWORD أو ADD_FILM_PASSWORD) غير موجودة في Netlify.' });
  let b; try { b = await req.json(); } catch { return json(400, { error: 'طلب غير صالح.' }); }
  if (!b?.password || !same(b.password, password())) { await wait(700); return json(401, { error: 'password' }); }
  const portal = PORTALS.includes(b.portal) ? b.portal : '', asks = (Array.isArray(b.ask) ? b.ask : []).slice(0, MAX).map(x => tidy(x, portal)).filter(Boolean);
  if (!portal || !asks.length) return json(400, { error: 'طلب غير صالح.' });
  if (!process.env.GH_TOKEN) return json(500, { error: 'إعدادات الخادم ناقصة: GH_TOKEN غير موجود في Netlify.' });
  try { const n = await request(asks); return json(200, { state: n ? 'asked' : 'exists', n }); }
  catch (e) { if (e.gh === 401 || e.gh === 403 || e.gh === 404) return json(502, { error: 'تعذّر تسجيل الطلب في GitHub: الرمز GH_TOKEN غير صالح أو بلا صلاحية الكتابة على المستودع.' });
    console.error(e); return json(502, { error: 'تعذّر تسجيل الطلب الآن. حاول بعد قليل.' }); }
};
export const config = { path: '/api/recap-ask' };
