// أسماء الأعمال والشخصيات بنطقها لا بترجمتها (E132)، فيما يأتي من المصادر لا من نصوصنا: العناوين العربية في TMDB وWikidata مترجمة حرفياً غالباً
// («المنتقمون»، «الرجل النملة»)، وكذلك نبذات TMDB العربية التي لم نترجمها بعد.
// data/names/titles.json: اسم كل عمل بنطقه بمفتاحه (m رقم الفيلم في TMDB، وt المسلسل، وg اللعبة في IGDB). وما ليس فيه لا يُعرض له اسم عربي حتى يُكتب،
// فاسمه الإنجليزي فوقه دائماً. وعنوان المصدر يبقى للبحث وحده (arx)، فمن يكتب «المنتقمون» يجد The Avengers كما كان.
// وفي links أسماء ما اقتُبست منه الألعاب أو إليه وعوالمها، بمفتاح اسمها الإنجليزي.
// data/names/words.json: أسماء شخصيات وفرق تُبدّل داخل نبذات المصدر وعناوينه، بترتيبها (الأطول أولاً).
import { readFileSync } from 'node:fs';
const rd = f => JSON.parse(readFileSync(new URL('../data/names/' + f, import.meta.url), 'utf8'));
const { titles: TITLES, links: LINKS } = rd('titles.json'), AR = 'ء-ي';
const WORDS = rd('words.json').words.map(([from, to]) => [new RegExp(`(?<![${AR}])((?:و|ف)?)${from}(?![${AR}ً-ْ])`, 'g'), to]);
// data/names/ghayn.json: أسماء أجنبية يكتبها TMDB بالغين، ونكتبها بالقاف («ماغي» ← «ماقي»)، بحروف العطف والجر قبلها
const G = rd('ghayn.json').names.sort((a, b) => b.length - a.length), GL = G.filter(n => n.length > 3);   // والقصير لا يُلصق به حرف («بلوغ» ليست ب+«لوغ»)
const GHAYN = new RegExp(`(?<![${AR}])(?:((?:و|ف)?[بلك]?)(${GL.join('|')})|(${G.join('|')}))(?![${AR}ً-ْ])`, 'g');
export const qaf = s => s ? s.replace(GHAYN, (_, p, n, m) => m ? m.replaceAll('غ', 'ق') : p + n.replaceAll('غ', 'ق')) : s;
export const say = s => s ? qaf(WORDS.reduce((t, [re, to]) => t.replace(re, (_, w) => w + to), s)) : s;
// عنوان حلقة: أسماء الأبطال تُبدّل فيه إن ذكرها عنوانها الإنجليزي وحده («سقط الرجل الحديدي» في Homeland ليس آيرون مان)
const HERO = /avengers|justice league|spider-?man|batman|iron man|ant-?man|black widow|winter soldier|star wars|suicide squad|green lantern/i;
export const sayTitle = (ar, en) => HERO.test(en || '') ? say(ar) : qaf(ar);
export const titleOf = key => TITLES[key] || '';
// عنوان العمل كما يُعرض (titleAr)، وعنوان المصدر للبحث (arx) إن خالفه
export function nameWork(o, key) { const src = o.arx || o.titleAr || '', now = titleOf(key); delete o.arx; if (!src && !now) return o; o.titleAr = now; if (src && src !== now) o.arx = src; return o; }
export function nameLinks(g) { for (const w of [g.universe, ...(g.from || []), ...(g.into || [])]) if (w?.en) w.ar = LINKS[w.en] || ''; return g; }
// فهارس الاقتراحات (titles.json في الأفلام والألعاب): الاسم العربي في الخانة 5، وعنوان المصدر للبحث في الخانة 7. تُعاد على الفهرس المحفوظ بلا ضرر
export function nameRows(items, keyOf) { let n = 0;
  for (const r of items) { const src = r[7] || r[5] || '', now = titleOf(keyOf(r)), keep = src && src !== now ? src : undefined; if ((r[5] || '') === now && r[7] === keep) continue;
    r[5] = now || 0; if (keep) { r[6] ??= 0; r[7] = keep; } else r.length = Math.min(r.length, 7); n++; }
  return n; }
