// إضافات «قائمة أفلامي» في المستودع (data/films/added.json) بإيداع واحد عبر واجهة GitHub، من الخادم (E108: مسلسلات مكتبتك في Trakt).
// الإيداع على main بلا [skip ci]، فيبنيها البناء الذي يشغّله وتظهر في القائمة بعد دقائق. وعنوانه عددها وحده بلا أسماء (فلا يحمل اسم عمل +18).
// GH_TOKEN (رمز GitHub بصلاحية الكتابة على المستودع) في Netlify، كما في دالة «أضف فيلماً»، ولا يُكتب في ملف ولا سجل.
const REPO = process.env.GH_REPO || 'fa9o0oll/-dc-guide', BRANCH = 'main', FILE = 'data/films/added.json', T = 8000;
const wait = ms => new Promise(r => setTimeout(r, ms));
const fail = (code, msg) => Object.assign(new Error(msg || code), { code });

// entries: [{ tmdb, kind, title, year, from }]. يعيد عدد ما أُضيف (ما كان في الملف بنوعه ورقمه لا يُعاد)
export async function appendAdded(entries, label) {
  if (!process.env.GH_TOKEN) throw fail('setup', 'GH_TOKEN غير موجود في Netlify');
  const api = `https://api.github.com/repos/${REPO}/contents/${FILE}`, at = new Date().toISOString();
  const headers = { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'watch-guide-accounts' };
  for (let attempt = 0; attempt < 3; attempt++) {
    const cur = await fetch(`${api}?ref=${BRANCH}`, { headers, signal: AbortSignal.timeout(T) }); let list = [], sha;
    if (cur.status === 200) { const j = await cur.json(); sha = j.sha; list = JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')); }
    else if (cur.status !== 404) throw fail('gh', 'GitHub read ' + cur.status);
    const have = new Set(list.map(x => (x.kind || 'movie') + x.tmdb)), fresh = entries.filter(e => !have.has(e.kind + e.tmdb) && have.add(e.kind + e.tmdb)).map(e => ({ ...e, at }));
    if (!fresh.length) return 0;
    const put = await fetch(api, { method: 'PUT', headers, signal: AbortSignal.timeout(T), body: JSON.stringify({ message: `films: import ${fresh.length} from ${label}`, branch: BRANCH, ...(sha ? { sha } : {}),
      content: Buffer.from(JSON.stringify([...list, ...fresh], null, 1) + '\n').toString('base64') }) });
    if (put.ok) return fresh.length;
    if (put.status !== 409 && put.status !== 422) throw fail('gh', 'GitHub write ' + put.status);
    await wait(400);
  }
  throw fail('gh', 'GitHub conflict');
}
