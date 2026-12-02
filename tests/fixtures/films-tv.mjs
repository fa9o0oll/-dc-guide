// مسلسلات «قائمة أفلامي» لفحص قاعتها (E106): مواسم كل مسلسل وما عُرض منها (sa) في films.json الحقيقي، وملف حلقات لكل مسلسل،
// بمواعيد محسوبة من اليوم (فما يُعرض وما لم يُعرض ثابت أياً كان يوم الفحص)
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
export const today = iso(Date.now()), day = n => iso(Date.parse(today) + n * DAY);
// [الموسم، عدد حلقاته، بعد كم يوم من اليوم أول حلقة (سالب: مضى)، بين حلقة وأخرى بالأيام]
export const PLAN = {
  t225180: [[1, 8, -900, 0], [2, 8, 47, 7]],                                   // BLUE EYE SAMURAI: موسم عُرض كله، والثاني بعد 47 يوماً
  t1891: [[1, 12, -7000, 7], [2, 10, -6600, 7]],                               // Rome: انتهى
  t41727: [[1, 10, -4700, 7], [2, 10, -4300, 7], [3, 10, -3900, 7], [4, 8, -3500, 7]],   // Banshee: انتهى
  t86831: [[1, 18, -2400, 0], [2, 8, -1700, 0], [3, 9, -1300, 0], [4, 10, -560, 0]],     // Love, Death & Robots
  t97173: [[1, 6, -1750, 0]], t157008: [[1, 6, -1300, 0]],
  t1153: [[1, 13, -10600, 7], [2, 13, -10200, 7], [3, 13, -9800, 7], [4, 14, -9400, 7]],
  t213562: [[1, 8, -28, 7]] };                                                 // Crystal Lake: يُعرض الآن، حلقته الخامسة اليوم
const NAMES = ['The Pilot', 'A Gathering Storm', 'Ashes and Silk', 'The Long Road', 'What the River Knows', 'Steel and Snow', 'The Last Lantern', 'Homecoming', 'Masks', 'Undertow', 'Echoes', 'The Reckoning', 'Old Debts', 'Cold Open'];
export function tvFixture(films) { const eps = {};
  for (const f of films.films) { const plan = PLAN[f.id]; if (f.kind !== 'tv') continue; delete f.sa; delete f.next; if (!plan) continue;
    const seasons = plan.map(([n, c, start, gap], si) => ({ n, episodes: Array.from({ length: c }, (_, i) => ({ n: i + 1, name: NAMES[(i + si * 3) % NAMES.length], nameAr: i === 0 && si === 0 ? 'البداية' : null,
      date: day(start + i * gap), runtime: 40 + (i % 5) * 3, still: `/st-${f.id}-${n}-${i + 1}.jpg`, rating: Math.round((7 + ((i * 3 + si) % 20) / 10) * 10) / 10, votes: 20,
      overviewEn: `Episode ${i + 1}: old alliances are tested.`, overviewAr: i === 1 ? 'تتكشف خيوط المؤامرة.' : null })) }));
    eps[f.id] = { id: f.id, tmdb: f.tmdb, seasons };
    f.sa = seasons.map(s => [s.n, s.episodes.length, s.episodes.filter(e => e.date <= today).length]);
    const up = seasons.flatMap(s => s.episodes.map(e => ({ s: s.n, e: e.n, date: e.date }))).find(x => x.date > today); if (up) f.next = up; else if (f.status === 'Returning Series') delete f.next; }
  return { films, eps }; }
