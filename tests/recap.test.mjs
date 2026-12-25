// يفحص «لم تكتمل» و«ما فات» (E120): صيغة الملخصات وبناءها بصورها (بلا شبكة)، ودالة الطلب (/api/recap-ask، GitHub مُحاكى)،
// ثم الصفحات: رف «قائمة أفلامي» من سجل مسلسلات مُحاكى (مواسم tests/fixtures/films-tv.mjs)، والقارئ (مشاهد بلقطات حلقاتها، و«قبل أن تكمل»،
// وبلا حرق، والجزء الذي لم يُكتب يُطلب مرة وتُعرض حلقاته، ومنتصف الموسم، والمسلسل المستقل الحلقات)، و«لن أكمله» وتراجعه، والرجوع،
// وزر «ذكّرني بما فات» في بطاقة المسلسل، ورف «أنمياتي» ودليل مارفل بهويتيهما.
//   node tests/recap.test.mjs
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { tvFixture } from './fixtures/films-tv.mjs';
import { checkRecap, matchChar, charsFor, clipEp, fullness } from '../scripts/lib-recaps.mjs';
import { seasonOf, pickImage, epTitles, tagWorks, tagsIn, rankFilm, untaggedOk, catWorks, catInfo, actorIn, fileSeason, parseShots, ownFace, faceCrop } from '../scripts/lib-wiki.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(new URL('..', import.meta.url).pathname), siteDir = path.join(root, 'site');
const fails = [], check = (n, ok, d = '') => { console.log(`${ok ? '  ✓' : '  ✗'} ${n}${ok ? '' : ' — ' + JSON.stringify(d).slice(0, 900)}`); if (!ok) fails.push(n); };
const AR = 'يكتشف البطل أن المدينة التي عاد إليها ليست كما تركها، فالعصابة التي هرب منها تبحث عنه، والمرأة التي أحبها تعيش باسم جديد وتخفي عن زوجها كل شيء.';
const beat = (h, e) => ({ h, e, p: `${AR}\n\n${AR}` });

// ---------- الصيغة
console.log('== صيغة الملخصات (scripts/lib-recaps.mjs)');
const good = { t: 'Banshee', s: { 1: { sum: [beat('العودة', [1]), beat('الشريف الجديد', [2, 3])], src: ['https://en.wikipedia.org/wiki/Banshee_(TV_series)'] }, 3: { pre: { at: AR + AR, who: [['Lucas Hood', 'لص خرج من السجن وانتحل شخصية شريف البلدة.']], open: ['من أرسل القاتل؟'] }, src: ['https://banshee.fandom.com/wiki/Banshee'] } } };
let r = checkRecap('tv', 41727, good); check('مسلسل بمشاهد و«قبل أن تكمل» صالح، وفهرسه s1 p3', !r.errs.length && r.tokens.join(' ') === 's1 p3', r);
r = checkRecap('tv', 1, { t: 'X', s: { 1: { pre: good.s[3].pre, src: good.s[3].src } } }); check('لا «قبل» للموسم الأول', r.errs.some(e => /الموسم الأول/.test(e)), r.errs);
r = checkRecap('tv', 1, { t: 'X', s: { 1: { sum: [beat('أ', [1])] } } }); check('ملخص بلا مصادر مرفوض', r.errs.some(e => /src/.test(e)), r.errs);
r = checkRecap('tv', 1, { t: 'X', s: { 1: { sum: [{ h: 'A', e: [1], p: 'Only English text here, long enough to pass the length check of a beat.' }], src: good.s[1].src } } }); check('نص بلا عربية مرفوض', r.errs.some(e => /عربي/.test(e)), r.errs);
r = checkRecap('tv', 1, { t: 'X', s: { 1: { sum: [beat('أ', [1])], src: good.s[1].src, img: 'x' } } }); check('حقل غير معروف (رابط صورة) مرفوض', r.errs.some(e => /غير معروفة/.test(e)), r.errs);
r = checkRecap('tv', 1, { t: 'X', s: { 1: { sum: [{ h: 'أ', e: ['1'], p: AR }], src: good.s[1].src } } }); check('أرقام الحلقات أعداد', r.errs.some(e => /\.e:/.test(e)), r.errs);
r = checkRecap('anime', 5114, { t: 'FMA', sum: AR + AR, pre: good.s[3].pre, src: good.s[1].src }); check('جزء أنمي: s وp', !r.errs.length && r.tokens.join(' ') === 's p', r);
r = checkRecap('tv', 42009, { t: 'Black Mirror', anth: 1 }); check('مسلسل مستقل الحلقات: x وحده', !r.errs.length && r.tokens.join() === 'x', r);
r = checkRecap('movie', 155, { t: 'TDK', sum: [{ h: 'أ', p: AR, v: 'GoodClip123', c: ['The Joker'] }, { h: 'ب', p: AR, v: ['GoodClip123', 'Other_Clip-9'] }], src: good.s[1].src }); check('المشهد يقبل مقطعاً رسمياً أو اثنين (v) وشخصيات تظهر صورتها (c)', !r.errs.length, r.errs);
r = checkRecap('movie', 155, { t: 'TDK', sum: [{ h: 'أ', p: AR, v: 'bad key!', c: 'Joker' }], src: good.s[1].src }); check('مقطع برقم غير صالح وc بلا قائمة مرفوضان', r.errs.some(e => /\.v:/.test(e)) && r.errs.some(e => /\.c:/.test(e)), r.errs);

// ---------- لقطة الحدث في مشهد الفيلم (E129)
r = checkRecap('movie', 155, { t: 'TDK', sum: [{ h: 'أ', p: AR, i: 'Joker Interrogated.png' }, { h: 'ب', p: AR, i: ['A.jpg', "Dent's Coin.jpeg"] }], src: good.s[1].src }); check('المشهد يقبل لقطة من معرض الفيلم أو حتى ثلاثاً (i)', !r.errs.length, r.errs);
{ const bad = i => checkRecap('movie', 155, { t: 'TDK', sum: [{ h: 'أ', p: AR, i }], src: good.s[1].src }).errs.some(e => /\.i:/.test(e));
  check('ولا رابط ولا ملف غير صورة ولا أربع، ولا لقطة معرض في مسلسل', bad('https://x.com/a.png') && bad('clip.webm') && bad(['a.png', 'b.png', 'c.png', 'd.png']) && bad([]) && checkRecap('tv', 1, { t: 'X', s: { 1: { sum: [{ h: 'أ', e: [1], p: AR, i: 'a.png' }], src: good.s[1].src } } }).errs.some(e => /\.i:/.test(e)), ''); }
{ const g = parseShots(['==Promotional==', '<gallery>', 'Hero Poster.jpg|Poster', '</gallery>', '==Screenshots==', '<gallery widths=200>', 'File:Tony Stark Chest Wound.png', 'TStark-CaveHat-IM.jpg|Stark in the [[Cave|cave]]', 'Iron Man Deleted Scene.png', 'IMG 0023.png', '</gallery>', '===Behind the Scenes===', '<gallery>', 'Favreau On Set.jpg', '</gallery>'].join('\n'), { title: 'Iron Man' });
  check('معرض الفيلم: لقطات قسمه بترتيبها وشروحها، بلا ملصق ولا كواليس ولا مشهد محذوف ولا اسم لا يقول ما فيه', JSON.stringify(g) === JSON.stringify([['Tony Stark Chest Wound.png'], ['TStark-CaveHat-IM.jpg', 'Stark in the cave']]), g);
  check('قص الوجه من لقطته العريضة', faceCrop('https://static.wikia.nocookie.net/w/images/d/df/A.jpg/revision/latest/scale-to-width-down/400?cb=2') === 'https://static.wikia.nocookie.net/w/images/d/df/A.jpg/revision/latest/smart/width/300/height/400?cb=2', '');
  const L = [['Obadiah Stane Hugs Tony Stark.jpeg'], ['James Rhodes & Tony Stark.png'], ['James Rhodes (2008).png'], ['ObadiahStane-IM.jpg'], ['Iron Man.png'], ['Tony Stark (Iron Man 2008).png']], o = (...n) => ownFace(n, L, 'Iron Man');
  check('وصورة الشخصية منها حين يكون اسمها وحده في الملف، ولا صورة لها مع غيرها ولا اسم الفيلم نفسه', o('James Rhodes', 'War Machine') === 'James Rhodes (2008).png' && o('Obadiah Stane') === 'ObadiahStane-IM.jpg' && o('Tony Stark', 'Iron Man') === 'Tony Stark (Iron Man 2008).png' && o('Raza') === null, [o('James Rhodes'), o('Obadiah Stane'), o('Tony Stark', 'Iron Man')]); }

// ---------- «تذكّر» (E130)
{ const rem = [{ k: 'power', h: 'قوته لها ثمن', p: AR, c: 'Lucas Hood', e: 2 }, { k: 'link', f: 'Pilot Movie', h: 'خيط قديم', p: AR }], S = (rem, pre) => checkRecap('tv', 1, { t: 'X', s: { 1: { sum: [beat('أ', [1])], ...(rem ? { rem } : {}), src: good.s[1].src }, 2: { pre: { at: AR + AR, ...(pre ? { rem: pre } : {}) }, src: good.s[1].src } } }).errs;
  check('«تذكّر» في الجزء وفي «قبل أن تكمل»: نوع وعنوان وشرح وصورة', !S(rem, [{ ...rem[0], e: [1, 2] }]).length, S(rem, [{ ...rem[0], e: [1, 2] }]));
  check('ونوع غير معروف، وخيط بلا عمله، ورقم حلقة بلا موسمها في «قبل أن تكمل»، ولقطة معرض في مسلسل: مرفوضة', S([{ ...rem[0], k: 'x' }]).some(e => /\.k:/.test(e)) && S([{ ...rem[1], f: undefined }]).some(e => /\.f:/.test(e)) && S(rem, [rem[0]]).some(e => /\.e:/.test(e)) && S([{ ...rem[1], i: 'a.png' }]).some(e => /\.i:/.test(e)), ''); }

// ---------- الكمال (E128)
{ const eps = (n, per, k = 1) => ({ sum: Array.from({ length: Math.ceil(n / k) }, (_, i) => ({ h: 'أ', e: Array.from({ length: Math.min(k, n - i * k) }, (_, j) => i * k + j + 1), p: 'ا'.repeat(per * k) })) });
  const a = fullness('anime', eps(24, 450), 24), b = fullness('tv', eps(10, 450), 45), c = fullness('anime', eps(102, 350, 3), 24), d = fullness('anime', eps(24, 450, 2), 24), f = fullness('movie', { sum: [{ p: 'ا'.repeat(2000) }] }, 126);
  check('حد الكمال: حلقة قصيرة 450 وطويلة 800، والأنمي فوق ستين 350 بثلاث حلقات في المشهد، والفيلم 5000', a.n >= a.want && !a.wide && b.want === 8000 && b.n < b.want && c.want === 35700 && !c.wide && d.wide === 12 && f.want === 5000 && f.n < f.want, { a, b, c, d, f }); }

// ---------- صور الشخصيات ومقاطع المشاهد (E121)
console.log('== صورة الشخصية عند ذكرها ومقطع الحدث في مشهده (E121)');
const UBW = [['Shirou Emiya', 'Shirou', ['Emiyan'], 'U1'], ['Rin Toosaka', 'Rin', ['Rin Tohsaka', 'Red Devil'], 'U2'], ['Artoria Pendragon', 'Artoria', ['Saber (セイバー)', 'King of Knights'], 'U3'], ['Archer', 'Archer', ['Faker'], 'U4'],
  ['Gilgamesh', 'Gilgamesh', ['Archer', 'King of Heroes'], 'U5'], ['Kiritsugu Emiya', 'Kiritsugu', ['Magus Killer'], 'U6'], ['Taiga Fujimura', 'Taiga', ['Fuji-nee'], 'U7'], ['Kojirou Sasaki', 'Kojirou', ['Assassin (アサシン)'], 'U8'],
  ['Soichirou Kuzuki', 'Soichirou', [], 'U9'], ['Issei Ryuudou', 'Issei', [], 'U10']].map(([n, f, a, u]) => ({ n, f, a, u }));
const mc = n => matchChar(n, UBW)?.u || null;
check('الاسم كما كُتب يطابق شخصيته: الكامل، وأسماؤه الأخرى (Saber)، واسمه الأول (Taiga)، والرومنة بأشكالها (Tohsaka، Souichirou)', mc('Shirou Emiya') === 'U1' && mc('Rin Tohsaka') === 'U2' && mc('Saber') === 'U3' && mc('Taiga') === 'U7' && mc('Sasaki Kojiro') === 'U8' && mc('Souichirou Kuzuki') === 'U9' && mc('Assassin') === 'U8', ['Shirou Emiya', 'Rin Tohsaka', 'Saber', 'Taiga', 'Sasaki Kojiro', 'Souichirou Kuzuki', 'Assassin'].map(mc));
{ const L = [{ n: 'Kiritsugu Emiya', f: 'Kiritsugu', a: ['Magus Killer', 'EMIYA (Assassin)'], u: 'K' }, { n: 'U.A. Robo', f: 'U.A. Robo', a: [], u: 'R' }, { n: 'Toshigtsugu Kudou', f: 'Toshigtsugu', a: ['Second Generation One For All User'], u: 'KD' }, { n: 'Touya Todoroki', f: 'Touya', a: ['Dabi'], u: 'T' }];
  check('لا مطابقة خاطئة: EMIYA ليس «EMIYA (Assassin)»، و«U.A.» ليست شخصية، و«All For One» ليس «One For All User»، و«Toya Todoroki (Dabi)» بلقبه', matchChar('EMIYA', L) === null && matchChar('U.A.', L) === null && matchChar('All For One', L) === null && matchChar('Toya Todoroki (Dabi)', L)?.u === 'T', ''); }
check('اسم من كلمتين في اسم آخر للشخصية (Present Mic في «Voice Hero: Present Mic»)', matchChar('Present Mic', [{ n: 'Hizashi Yamada', f: 'Hizashi', a: ['Voice Hero: Present Mic (プレゼント・マイク)'], u: 'PM' }, { n: 'Shouta Aizawa', f: 'Shouta', a: ['Eraser Head'], u: 'SA' }])?.u === 'PM', '');
check('الاسم الكامل قبل الاسم الآخر (Archer لا Gilgamesh)، واسم العائلة وحده لا يطابق (Emiya اثنان، Ryuudou معبد)', mc('Archer') === 'U4' && mc('Emiya') === null && mc('Ryuudou') === null && mc('Fuyuki') === null, ['Archer', 'Emiya', 'Ryuudou', 'Fuyuki'].map(mc));
const cf = charsFor({ sum: [{ p: 'يلتقي «شيرو» (Shirou Emiya) بـ«رين» (Rin Tohsaka) في «فويوكي» (Fuyuki).', c: ['Saber'] }], pre: { at: 'x', who: [['Taiga', 'معلمته.']] } }, UBW);
check('رسوم الجزء: ما في مشاهده وc و«تذكّر»، بأسمائه كما كُتبت', JSON.stringify(cf) === JSON.stringify({ 'Shirou Emiya': 'U1', 'Rin Tohsaka': 'U2', Saber: 'U3', Taiga: 'U7' }), cf);
check('حلقة المقطع من اسمه بصيغه، وقائمة المسلسل كله تشترط الموسم', clipEp('Peaky Blinders | Series 2, Episode 6 Clip', 2) === 6 && clipEp('The Blacklist S02E06 Promo', 2) === 6 && clipEp('2x06 Sneak Peek', 2) === 6 && clipEp('Episode 206 Promo', 2) === 6
  && clipEp('Episode 6 Clip', 3) === 6 && clipEp('Episode 6 Clip', 3, true) === null && clipEp('S1E3 Clip', 2) === null && clipEp('Official Trailer', 1) === null, '');

check('صور الأعمال الحية: موسم الصورة من اسمها («S03»، «509»، «1303»، «Bonnie5»، «2x10»)، لا من السنوات ولا المقاسات', seasonOf('Eleven S03 portrait.png') === 3 && seasonOf('Terry-509.jpg') === 5 && seasonOf('Missouri Moseley 1303.png') === 13 && seasonOf('Bonnie5.jpg') === 5 && seasonOf('2x10-21.jpg') === 2
  && seasonOf('EllenSeason6-Ep17.jpg') === 6 && seasonOf('Lee Shaw in 1952.jpg') === null && seasonOf('300px-Max Miller.jpg') === null && seasonOf('Jessie Eden 9.jpg') === null, '');
{ const info = f => ({ 'Old.jpg': { first: '2014-01-01', latest: '2014-02-01' }, 'New.jpg': { first: '2019-01-01', latest: '2019-02-01' } })[f], titles = epTitles([{ n: 10, episodes: [{ name: 'Halt & Catch Fire' }] }]);
  check('ولا حرق: صورة من موسم لم يشاهده تُترك، وما لا موسم فيه لا يُقبل إلا قبل عرض ما لم يشاهده، واسم حلقة لاحقة في الملف دليل عليها، والتبويب أحدث موسم شاهده', pickImage([['', 'Old.jpg']], { upto: 3, guard: '2015-01-01', info }) === 'Old.jpg' && pickImage([['', 'New.jpg']], { upto: 3, guard: '2015-01-01', info }) === null
    && pickImage([['', 'Halt & Catch Fire 10.jpg']], { upto: 3, titles, info: () => ({ latest: '2010-01-01' }) }) === null && pickImage([['S5', 'a.jpg'], ['S2', 'b.jpg'], ['S1', 'c.jpg']], { upto: 4 }) === 'b.jpg' && pickImage([['Season 1', '2x10-21.jpg']], { upto: 1 }) === null
    && pickImage([['', 'Sonya MK1 Render.png'], ['', 'Netflix witcher s4 face.png']], { upto: 3 }) === null, ''); }

// الأفلام والعوالم: من أي عمل الصورة؟ (اسم العمل في الملف، وتصنيفات الصفحة)
{ const { list, byTag, alias } = tagWorks([{ k: 'm297762', t: 'Wonder Woman', y: 2017, seen: true, d0: '2017-06-02', kind: 'film' }, { k: 'm464052', t: 'Wonder Woman 1984', y: 2020, seen: false, d0: '2020-12-16', kind: 'film' },
    { k: 'm141052', t: 'Justice League', y: 2017, seen: true, d0: '2017-11-17', kind: 'film', al: ['JL'] }, { k: 'm9312', t: 'Mortal Kombat', y: 1995, seen: false, d0: '1995-08-18', kind: 'film' }, { k: 'm460465', t: 'Mortal Kombat', y: 2021, seen: true, d0: '2021-04-23', kind: 'film' },
    { k: 'm931285', t: 'Mortal Kombat II', y: 2026, seen: false, d0: '2026-05-15', kind: 'film' }, { k: 'm299534', t: 'Avengers: Endgame', y: 2019, seen: true, d0: '2019-04-26', kind: 'film' }, { k: 'm24428', t: 'The Avengers', y: 2012, seen: true, d0: '2012-05-04', kind: 'film' },
    { k: 't88329', t: 'Hawkeye', y: 2021, seen: false, d0: '2021-11-24', kind: 'series' }]);
  const at = s => tagsIn(s, byTag).map(h => h.w.k).join();
  check('علامة العمل في اسم الملف: الأطول يغلب ما في داخله، واسم مشترك بلا سنته لا يدل', at('Steve Trevor - WW84.png') === 'm464052' && at('JL Wonder Woman.jpg') === 'm141052,m297762' && at('Wonder Woman 1984 poster.jpg') === 'm464052'
    && at('Mortal Kombat 2021 Scorpion character poster.jpg') === 'm460465' && at('Mortal Kombat II Character Posters 05.jpg') === 'm931285' && at('Mortal-kombat-poster.jpg') === '' && at('AvengersEndgame38.png') === 'm299534' && at('Avengers-movie-screencaps com-335.png') === 'm24428',
    ['Steve Trevor - WW84.png', 'JL Wonder Woman.jpg', 'Wonder Woman 1984 poster.jpg', 'Mortal Kombat 2021 Scorpion character poster.jpg', 'Mortal Kombat II Character Posters 05.jpg', 'Mortal-kombat-poster.jpg', 'AvengersEndgame38.png', 'Avengers-movie-screencaps com-335.png'].map(at));
  const ctx = { cur: 'm297762', list, byTag, alias }, pg = (t, cats, tabs, im = [], rd = []) => ({ t, cats, tabs, im, rd }), top = (p, n, c = ctx) => rankFilm(p, n, c)[0]?.f || null;
  check('ولا حرق: صورة من فيلم لم يشاهده تُترك (Steve Trevor في Wonder Woman 1984)، وصورة من فيلم شاهده تُقبل (Diana في Justice League)، واسم الشخصية لا يدل على الفيلم الذي يحمل اسمها',
    top(pg('Steve Trevor', ['Wonder Woman (film) Characters', 'Wonder Woman 1984 Characters'], [['', 'Steve Trevor - WW84.png']], ['Trevor handcuffs Max Lord.jpg']), ['Steve Trevor']) === null
    && top(pg('Wonder Woman', ['Wonder Woman (film) Characters', 'Wonder Woman 1984 Characters'], [['Wonder Woman', 'JL Wonder Woman.jpg'], ['Diana Prince', 'Wonder Woman.jpg']], [], ['Diana Prince']), ['Diana Prince']) === 'JL Wonder Woman.jpg'
    && rankFilm(pg('Wonder Woman', ['Wonder Woman (film) Characters'], [['', 'Wonder Woman.jpg']]), ['Wonder Woman'], ctx)[0]?.need === true, '');
  const hk = pg('Hawkeye', ['The Avengers Characters', 'Avengers: Endgame Characters', 'Hawkeye (TV series) Characters'], [['', 'Hawkeye Infobox.jpg']], ['Hawkeye AvengersEndgame38.png', 'Hawkeye 2021 Kate.png', 'Clint Avengers-movie-screencaps com-335.png', 'Barton Family AvengersEndgame.png', 'Thor AvengersEndgame.png'], ['Clint Barton']), r = rankFilm(hk, ['Clint Barton'], { ...ctx, cur: 'm24428' });
  check('اسم الشخصية الذي هو اسم مسلسل لم يشاهده (Hawkeye) لا يُسقط صورتها إلا بسنته، وتصنيف المسلسل يمنع صورة الصندوق التي لا علامة فيها، وصور الصفحة بلا اسمها لا تُقبل، والجزء نفسه أولاً',
    r.map(x => x.f).join('|') === 'Clint Avengers-movie-screencaps com-335.png|Hawkeye AvengersEndgame38.png', r);
  { const t = tagWorks([{ k: 'm211387', t: 'Marvel One-Shot: Agent Carter', y: 2013, seen: true }, { k: 't61550', t: "Marvel's Agent Carter", y: 2015, seen: false, kind: 'series' }]);
    check('اسم العمل بلا علامة الشركة («Marvel\'s Agent Carter» هو «Agent Carter»)، فاسم مشترك لا يدل، وتصنيف المسلسل يُعرف', !tagsIn('Agent-carter-2.jpg', t.byTag).length && catInfo(['Agent Carter (TV series) Characters'], t.list).bad, ''); }
  { const t = tagWorks([{ k: 'm100402', t: 'Captain America: The Winter Soldier', y: 2014, seen: true, kind: 'film' }, { k: 't88396', t: 'The Falcon and the Winter Soldier', y: 2021, seen: false, kind: 'series' }]);
    check('اختصار بجانبه اختصار لا نعرفه ليس دليلاً («Sam & Sharon TF&TWS»)، ووحده دليل («AzzanoRogers-TWS»)', rankFilm({ t: 'Sharon Carter', cats: [], tabs: [], im: ['Sam & Sharon TF&TWS.jpeg', 'Sharon AzzanoRogers-TWS.png'], rd: [] }, ['Sharon Carter'], { cur: 'm100402', ...t }).map(c => c.f).join() === 'Sharon AzzanoRogers-TWS.png', ''); }
  check('تصنيفات الأعمال في الصفحة بنوعها وسنتها', catWorks(['Hawkeye (TV series) Characters', 'Mortal Kombat (2021 film) Characters', 'Batman Characters', 'Venom characters'], list).map(w => w.k).join() === 't88329,m460465', '');
  check('تصنيفات الصفحة دليل حين تسمّي أعمالاً شاهدها كلها: تصنيف لعمل لا نعرفه («Spider-Man: Home») يُبطله، والوصف العام والسلسلة كلها (gen) لا',
    catInfo(['Avengers: Endgame Characters', 'Created Characters', 'Deceased Characters'], list).trust && !catInfo(['Avengers: Endgame Characters', 'Spider-Man: Home characters'], list).trust
    && !catInfo(['Avengers: Endgame Characters', 'Batman Characters'], list).trust && catInfo(['Avengers: Endgame Characters', 'Batman Characters'], list, /^batman$/).trust && catInfo(['Hawkeye (TV series) Characters'], list).bad, '');
  const c1 = { need: true, catted: true }, c0 = { need: true, catted: false };
  check('صورة الصندوق بلا علامة: في صفحة لها تصنيفات أعمال لا تُحرس إلا من الجديد، وإلا فمن أول ما لم يشاهده', untaggedOk(c1, { latest: '2024-05-04' }, { guard: '1994-08-18', lag: '2025-05-15' }) && !untaggedOk(c0, { latest: '2024-05-04' }, { guard: '1994-08-18', lag: '2025-05-15' }) && untaggedOk(c1, {}, { lag: null }) && !untaggedOk(c1, {}, { lag: '2025-05-15' }), ''); }

// اسم الشخصية الذي هو اسم فيلم له تتمة (Joker وJoker: Folie à Deux)، واسم آخر للعمل (Snyder Cut)، واسم الممثل في الملف، وصور GIF
{ const { list, byTag, pre, one } = tagWorks([{ k: 'm475557', t: 'Joker', y: 2019, seen: true, d0: '2019-10-04', kind: 'film' }, { k: 'm889737', t: 'Joker: Folie à Deux', y: 2024, seen: false, d0: '2024-10-04', kind: 'film' },
    { k: 'm141052', t: 'Justice League', y: 2017, seen: true, d0: '2017-11-17', kind: 'film' }, { k: 'm791373', t: "Zack Snyder's Justice League", y: 2021, seen: false, d0: '2021-03-18', kind: 'film', al: ['Snyder Cut', 'ZSJL'] }]);
  const ctx = { cur: 'm475557', list, byTag, pre, one, chars: new Set(['arthurfleck']) }, pg = (t, cats, tabs, im = []) => ({ t, cats, tabs, im, rd: [] });
  check('اسم الشخصية لا يدل على فيلمها إن كان له تتمة لم يشاهدها («Arthur Fleck as The Joker»)، وسنته تدل («Bruce Wayne Joker 2019»)',
    rankFilm(pg('Arthur Fleck', ['Joker (film) Characters', 'Joker: Folie à Deux Characters'], [['', 'Arthur Fleck.jpg']], ['Arthur Fleck as The Joker.jpg', 'Joker Arthur Fleck.png']), ['Arthur Fleck'], ctx).length === 0
    && rankFilm(pg('Bruce Wayne (Phillipsverse)', ['Joker (film) Characters'], [['', 'Bruce Wayne Joker 2019.png']]), ['Bruce Wayne'], ctx)[0]?.s >= 3, '');
  check('الاسم الآخر للعمل يُعرف به («Justice League Snyder Cut» ليس Justice League)', tagsIn('Superman-Black-Suit-in-Justice-League-Snyder-Cut-Ending (1).jpg', byTag).some(h => h.w.k === 'm791373') && tagsIn('ZSJL Diana.png', byTag)[0]?.w.k === 'm791373' && !tagsIn('Batman SC 01.jpg', byTag).length
    && rankFilm(pg('Superman', ['Justice League (film) Characters'], [['', 'Superman-Black-Suit-in-Justice-League-Snyder-Cut-Ending (1).jpg'], ['', 'JL Superman.gif']]), ['Clark Kent'], { ...ctx, cur: 'm141052' }).length === 0, '');
  const cast = new Set(['baharsoomekh', 'tobinbell']);
  check('اسم ممثل في اسم الملف يُسقطه (قد تكون صورته هو)، إلا أن يكون اسم الشخصية نفسها', actorIn('Bahar-Soomekh-Lynn-Denlon-Saw-III.jpg', cast) && !actorIn('Saw VI John Kramer Jigsaw 1.jpg', cast) && !actorIn('Tobin Bell.jpg', cast, new Set(['tobinbell']))
    && pickImage([['', 'Bahar-Soomekh-Lynn-Denlon-Saw-III.jpg']], { deny: f => actorIn(f, cast) }) === null, ''); }

// مسلسل من عالم في الدليلين: صورة فيها اسم عمل آخر لم يشاهده تُترك («Rick Flag, Sr (PM2)»، «Darcy Lewis - WandaVision»)، واسم المسلسل نفسه يدل، وموسمها من اسمها
{ const { list, byTag, pre, alias } = tagWorks([{ k: 't219543', t: 'Creature Commandos', y: 2024, seen: true, d0: '2024-12-05', kind: 'series', al: ['CC'] }, { k: 't110492', t: 'Peacemaker', y: 2022, seen: false, d0: '2022-01-13', kind: 'series', al: ['PM1', 'PM2'] },
    { k: 't91363', t: 'What If...?', y: 2021, seen: true, d0: '2021-08-11', kind: 'series' }, { k: 't85271', t: 'WandaVision', y: 2021, seen: false, d0: '2021-01-15', kind: 'series' }]);
  const ctx = { cur: 't219543', list, byTag, pre, alias }, pg = (t, tabs, im = []) => ({ t, cats: [], tabs, im, rd: [] });
  const r1 = rankFilm(pg('Rick Flag, Sr.', [['', 'Rick Flag, Sr (PM2).jpg']]), ['Rick Flag Sr.'], ctx), r2 = rankFilm(pg('Circe', [['', 'Circe profile - CC.png']]), ['Circe'], ctx), r3 = rankFilm(pg('Darcy Lewis', [['', 'Darcy Lewis - WandaVision.jpg']]), ['Darcy Lewis'], { ...ctx, cur: 't91363' });
  check('مسلسل من عالم: لا صورة باسم عمل لم يشاهده منه، وصورة باسمه هو منه', r1.length === 0 && r2[0]?.cur === true && r2[0].s >= 3 && r3.length === 0, [r1, r2, r3]);
  { const t = tagWorks([{ k: 'm299534', t: 'Avengers: Endgame', y: 2019, seen: true, kind: 'film' }]); check('صورة من صفحة الشخصية باسمها الأول أو كاملاً، لا باسم العائلة وحده («Janet van Dyne» في صفحة Hope van Dyne)', rankFilm(pg('Wasp', [], ['Janet van Dyne (Endgame).png', 'Hope van Dyne (Endgame).png']), ['Hope van Dyne'], { cur: 'm1', ...t }).map(c => c.f).join() === 'Hope van Dyne (Endgame).png', ''); }
  { const t = tagWorks([{ k: 'm497698', t: 'Black Widow', y: 2021, seen: true, kind: 'film' }]); check('اختصار من حرفين ليس دليلاً إلا في alias («Howard Stark BW»)', rankFilm(pg('Howard Stark', [], ['Howard Stark BW.png']), ['Howard Stark'], { cur: 'm1', ...t }).length === 0, ''); }
  check('موسم الصورة من تبويبها أو اسمها أو اسم حلقة فيها', fileSeason('Season 2', 'a.jpg').s === 2 && fileSeason('', 'What If S3 Thor.png').s === 3 && fileSeason('', 'Bonnie5.jpg').w === 5 && fileSeason('', 'Halt & Catch Fire 10.jpg', epTitles([{ n: 4, episodes: [{ name: 'Halt & Catch Fire' }] }])).s === 4, ''); }

// ---------- البناء بصوره، بلا شبكة
console.log('== البناء (scripts/build-recaps.mjs)');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'recaps-')), W = (f, o) => { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), typeof o === 'string' ? o : JSON.stringify(o)); };
W('data/recaps/tv/41727.json', good); W('data/recaps/tv/42009.json', { t: 'Black Mirror', anth: 1 });
W('data/recaps/tv/9.json', { t: 'Broken', s: { 1: { sum: 'قصير', src: [] } } });
W('data/recaps/anime/5114.json', { t: 'FMA', sum: [beat('الأخوان', [1, 2])], src: good.s[1].src });
W('data/recaps/game/1020.json', { t: 'GTA', sum: [beat('ليبرتي', null), beat('الخيانة', null)].map(b => ({ h: b.h, p: b.p })), src: good.s[1].src });
W('site/films/data/episodes/t41727.json', { id: 't41727', seasons: [{ n: 1, poster: '/po1.jpg', episodes: [{ n: 1, name: 'Pilot', nameAr: 'البداية', still: '/st1.jpg', date: '2013-01-11' }, { n: 2, name: 'Meet the New Boss', still: '/st2.jpg' }, { n: 3, name: 'The Rave', still: '' }] },
  { n: 2, episodes: [{ n: 1, name: 'The Thunder Man', date: '2014-01-10' }] }, { n: 3, episodes: [{ n: 1, name: 'The Fire Trials', date: '2015-01-09' }] }] });
W('data/recaps/wikis.json', { groups: [{ w: 'banshee', keys: ['t41727'] }, { w: 'dcmovies', keys: ['m272', 'm155'], v: ['{n} (Nolanverse)', '{n}'], gen: '^batman$' }] });
W('site/anime/data/eps/5114.json', { id: 5114, eps: [{ n: 1, t: 'Two Who Challenge the Sun', st: '/a1.jpg', ta: 'اللذان تحدّيا الشمس' }, { n: 2, t: 'The First Day', st: '/a2.jpg' }] });
W('site/anime/data/catalog.json', { anime: [{ id: 5114, t: 'FMA', tm: { k: 'tv', id: 31911, s: 1 } }] });
W('site/games/data/games.json', [{ id: 1020, title: 'GTA', art: 'ar1', shots: ['sc1', 'sc2'], videos: [{ id: 'abcdefghijk', name: 'Trailer' }] }]);
W('site/films/data/films.json', { films: [{ id: 'm155', title: 'The Dark Knight', date: '2008-07-16', col: 263 }, { id: 'm272', title: 'Batman Begins', date: '2005-06-10', col: 263 }] });
// E121: فيلم اختار الملخص لمشهديه مقطعين (أحدهما ليس من مقاطعه الرسمية)، وأنمي بأسماء شخصياته كما كُتبت
W('data/recaps/movie/155.json', { t: 'The Dark Knight', rem: [{ k: 'why', h: 'لماذا انتهى', p: AR, i: 'Joker Interrogated.png' }, { k: 'secret', h: 'سر الجوكر', p: AR, c: 'The Joker' }], sum: [{ h: 'الاستجواب', i: ['Joker Interrogated.png', 'Not In Gallery.png'], p: `يستجوب «باتمان» (Batman) «الجوكر» (The Joker) في القسم. ${AR}`, v: 'TdkInterrog' }, { h: 'المستشفى', p: `${AR} ويهرب «لاو» (Lau)، وتموت «رايتشل دوز» (Rachel Dawes). ${AR}`, v: ['BadClip9999'] }], src: good.s[1].src });
W('data/recaps/movie/272.json', { t: 'Batman Begins', pre: { at: `شاهدت أوسط الثلاثية، وهذا أولها. ${AR}`, who: [['Bruce Wayne', 'وريث غوثام.']], open: ['كيف صار باتمان؟'] }, src: good.s[1].src });
W('data/recaps/anime/6000.json', { t: 'UBW', sum: [{ h: 'الليلة الأولى', e: [1], p: `يلتقي «شيرو إيميا» (Shirou Emiya) بـ«رين توهساكا» (Rin Tohsaka) و«سيبر» (Saber)، وبيت «إيميا» (Emiya) خالٍ. ${AR}` },
  { h: 'الخطف', e: [2], c: ['Rin Tohsaka'], p: `${AR} وتصل «تايغا» (Taiga) متأخرة، ويراقبهم «زوكين ماتو» (Zouken Matou).` }], src: good.s[1].src });
W('data/generated/recaps/shots.json', { m155: { t: 'The Dark Knight (film)/Gallery', at: '2026-12-01', l: [['Joker Interrogated.png']], u: { 'Joker Interrogated.png': 'https://static.wikia.nocookie.net/dcmovies/images/jk.png' } } });
W('data/generated/recaps/media.json', { 'm155/img': ['/bd1.jpg', '/bd2.jpg'], 't41727/s1/v': [{ k: 'XyzRecap123', n: 'Season 1 Recap', y: 'Recap' }], 'a5114/ch': { 'Elric, Edward': 'https://cdn.myanimelist.net/images/characters/9/72533.webp' },
  't41727/s1/vl': [['XyzRecap123', 'Recap', 'Season 1 Recap', 1, '2013-03-01'], ['BansheeCl01', 'Clip', 'Banshee Season 1 Episode 1 Clip: The Bar', 1, '2013-01-10'], ['BansheePr02', 'Trailer', 'Banshee Episode 2 Preview', 1, '2013-01-15']],
  'm155/vl': [['TdkInterrog', 'Clip', 'The Dark Knight - Interrogation Scene', 1, '2008-07-01'], ['TdkTrailer1', 'Trailer', 'Official Trailer', 1, '2008-05-01']],
  'w|banshee': { v: 2, at: new Date().toISOString().slice(0, 10), p: { 'Lucas Hood': { t: 'Lucas Hood', ch: true, cats: [], tabs: [['Season 1', 'Lucas S1.jpg'], ['Season 3', 'Lucas S3.jpg']] }, 'Carrie Hopewell': { t: 'Carrie Hopewell', ch: true, cats: [], tabs: [['', 'Carrie.jpg']] } },
    f: { 'Lucas S1.jpg': ['https://static.wikia.nocookie.net/banshee/images/lucas1.jpg', '2013-01-20', '2013-01-20'], 'Lucas S3.jpg': ['https://static.wikia.nocookie.net/banshee/images/lucas3.jpg', '2015-02-01', '2015-02-01'], 'Carrie.jpg': ['https://static.wikia.nocookie.net/banshee/images/carrie.jpg', '2016-05-01', '2016-05-01'] } },
  'a6000/chl': UBW.map(c => [c.n, c.f, c.a, `https://s4.anilist.co/file/anilistcdn/character/large/${c.u}.png`]), 'a6000/chx2': { 'Zouken Matou': 'https://s4.anilist.co/file/anilistcdn/character/large/zk.png', Fuyuki: null },
  // ثلاثية نولان: شاهد The Dark Knight وحده (مجموعته في TMDB: Batman Begins وThe Dark Knight Rises لم يشاهدهما)
  c263: [[272, 'Batman Begins', '2005-06-10'], [155, 'The Dark Knight', '2008-07-16'], [49026, 'The Dark Knight Rises', '2012-07-17']],
  'w|dcmovies': { v: 2, at: '2026-01-01', p: {
    'Batman (Nolanverse)': { t: 'Bruce Wayne (Nolanverse)', ch: true, cats: ['Batman Begins Characters', 'The Dark Knight Characters', 'The Dark Knight Rises Characters'], tabs: [['', 'DKR Batman2.jpg']], im: ['Batman The Dark Knight interrogation.jpg', 'BB Batman cave.jpg'], rd: ['Batman (Nolanverse)'] },
    'The Joker (Nolanverse)': { t: 'The Joker (Nolanverse)', ch: true, cats: ['The Dark Knight Characters', 'Batman Characters'], tabs: [['', 'Tdk-the-joker-the-dark-knight-23424563-2320-1008.jpg']], im: [] },
    'Lau (Nolanverse)': 0, Lau: { t: 'Lau', ch: true, cats: ['The Dark Knight Characters', 'Batman Characters'], tabs: [['', 'Mr. Lau.jpg']], im: [] },
    'Rachel Dawes (Nolanverse)': 0, 'Rachel Dawes': { t: 'Rachel Dawes', ch: true, cats: ['Batman Begins Characters', 'The Dark Knight Characters'], tabs: [['', 'Rachel Dawes Lockheart.jpg']], im: ['Rachel Dawes Gyllenhaal.jpg'] } },
    f: Object.fromEntries(['DKR Batman2.jpg', 'Batman The Dark Knight interrogation.jpg', 'Tdk-the-joker-the-dark-knight-23424563-2320-1008.jpg', 'Mr. Lau.jpg', 'Rachel Dawes Lockheart.jpg', 'Rachel Dawes Gyllenhaal.jpg'].map((f, i) => [f, [`https://static.wikia.nocookie.net/dcmovies/images/${i}.jpg`, '2012-01-01', '2014-07-04']])) } });
const out = execFileSync('node', [path.join(root, 'scripts/build-recaps.mjs')], { env: { ...process.env, RECAPS_ROOT: tmp, RECAPS_OFFLINE: '1' }, encoding: 'utf8' });
const R = f => JSON.parse(fs.readFileSync(path.join(tmp, f), 'utf8'));
check('السطر يعدّ المكتوب وينبّه على الخاطئ', /RECAPS 7 مكتوبة/.test(out) && /RECAP ✗ tv\/9/.test(out), out);
{ const m = R('site/films/data/recaps/m155.json'), b = R('site/films/data/recaps/t41727.json').s[1], a = R('site/anime/data/recaps/a6000.json');
  check('مقطع المشهد الذي اختاره الملخص باسمه ونوعه، وما ليس من مقاطع العمل يسقط ويُنبَّه عليه، ولا يتكرر في آخر الجزء', m.sum[0].v?.[0]?.k === 'TdkInterrog' && m.sum[0].v[0].y === 'Clip' && /Interrogation/.test(m.sum[0].v[0].n) && !m.sum[1].v && /BadClip9999/.test(out) && m.v?.map(x => x.k).join() === 'TdkTrailer1', { s: m.sum.map(x => x.v), v: m.v });
  check('E129: مشهد الفيلم بلقطة حدثه من معرضه، وما ليس فيه يسقط ويُنبَّه عليه، ولا صورة عامة في فيلم اختيرت لقطاته', JSON.stringify(m.sum[0].i) === JSON.stringify(['https://static.wikia.nocookie.net/dcmovies/images/jk.png']) && !m.sum[1].i && !m.img && /Not In Gallery/.test(out), { i: m.sum.map(b => b.i), img: m.img });
  check('E130: «تذكّر» الفيلم بلقطة معرضه، وصاحبها يُطلب رسمه', m.rem?.length === 2 && m.rem[0].u === 'https://static.wikia.nocookie.net/dcmovies/images/jk.png' && !m.rem[0].i && m.rem[1].c === 'The Joker', m.rem);
  check('المسلسل: مقطع الحلقة يلتحق بمشهدها وحده (لا بمشهد الحلقتين)، وآخر الموسم ملخصه الرسمي وإعلانه', b.sum[0].v?.[0]?.k === 'BansheeCl01' && b.sum[0].v[0].a === 1 && !b.sum[1].v && b.v?.map(x => x.k).join() === 'XyzRecap123,BansheePr02', { s: b.sum.map(x => x.v), v: b.v });
  check('الأنمي: رسوم شخصياته بأسمائها كما كُتبت (Rin Tohsaka وSaber وTaiga)، لا اسم عائلة وحده، وما وُجد في سلسلته بالبحث (Zouken Matou)', JSON.stringify(Object.keys(a.ch || {})) === JSON.stringify(['Shirou Emiya', 'Rin Tohsaka', 'Saber', 'Taiga', 'Zouken Matou']) && /U2\.png$/.test(a.ch['Rin Tohsaka']) && /zk\.png$/.test(a.ch['Zouken Matou']), a.ch);
  check('العمل الحي: صورة الشخصية من موسوعته بموسم شاهده («تذكّر» قبل الموسم الثالث بصورة الموسم الأول)، ولا صورة عُدّلت بعد عرض ما لم يشاهده', JSON.stringify(b.ch || null) === 'null' && /lucas1\.jpg$/.test(R('site/films/data/recaps/t41727.json').s[3].ch?.['Lucas Hood'] || '') && !R('site/films/data/recaps/t41727.json').s[3].ch?.['Carrie Hopewell'], R('site/films/data/recaps/t41727.json').s[3].ch);
  check('الفيلم: صور شخصياته من فيلم شاهده (The Joker وBatman باسم الفيلم في الملف، وLau صفحته في The Dark Knight وحده)، ولا من الذي لم يشاهده (DKR، وRachel في Batman Begins أيضاً)',
    JSON.stringify(m.ch || null) === JSON.stringify({ Batman: 'https://static.wikia.nocookie.net/dcmovies/images/1.jpg', 'The Joker': 'https://static.wikia.nocookie.net/dcmovies/images/2.jpg', Lau: 'https://static.wikia.nocookie.net/dcmovies/images/3.jpg' }), m.ch);
  check('سطر البناء يعدّ مقاطع المشاهد والرسوم', /مقاطع المشاهد: 1 اختارها الملخص، و1 بحلقتها، و1 ليست من مقاطع العمل/.test(out), out.split('\n').filter(l => /مقاطع/.test(l))); }
check('الفهرس في بيانات كل بوابة', R('site/films/data/recaps.json').t41727 === 's1 p3' && R('site/films/data/recaps.json').t42009 === 'x' && !R('site/films/data/recaps.json').t9 && R('site/anime/data/recaps.json').a5114 === 's' && R('site/games/data/recaps.json').g1020 === 's', [R('site/films/data/recaps.json'), R('site/anime/data/recaps.json')]);
const t1 = R('site/films/data/recaps/t41727.json');
check('لقطات حلقات الموسم وملصقه من ملف الحلقات المبني (وما لا لقطة له يسقط)', t1.s[1].st?.[1]?.[0] === '/st1.jpg' && t1.s[1].st[1][1] === 'البداية' && t1.s[1].st[2][1] === 'Meet the New Boss' && !t1.s[1].st[3] && t1.s[1].po === '/po1.jpg', t1.s[1]);
check('مقطع الموسم من المحفوظ، ولا مقطع للموسم الذي ينتظره (لا ملخص له)', t1.s[1].v?.[0]?.k === 'XyzRecap123' && !t1.s[3].v && !t1.s[3].st, t1.s);
const a1 = R('site/anime/data/recaps/a5114.json');
check('الأنمي: لقطات حلقاته ورسوم شخصياته ومسلسله في TMDB', a1.st?.[1]?.[0] === '/a1.jpg' && a1.st[1][1] === 'اللذان تحدّيا الشمس' && a1.ch?.['Elric, Edward'] && a1.tv?.[0] === 31911, a1);
const g1 = R('site/games/data/recaps/g1020.json'); check('اللعبة: فنها ولقطاتها ومقطعها من ملف «ألعابي»', g1.img?.join() === 'ar1,sc1,sc2' && g1.v?.[0]?.k === 'abcdefghijk', g1);
check('المستقل الحلقات بلا صور', JSON.stringify(R('site/films/data/recaps/t42009.json')) === '{"t":"Black Mirror","anth":1,"s":{}}', R('site/films/data/recaps/t42009.json'));
fs.rmSync(tmp, { recursive: true, force: true });

// ---------- دالة الطلب
console.log('== دالة الطلب (/api/recap-ask)');
process.env.GH_TOKEN = 'test-token'; process.env.ADD_FILM_PASSWORD = 'open-sesame-42'; delete process.env.ADD_GAME_PASSWORD;
const res = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const GH = { branch: true, file: null, sha: 0, puts: [] };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opt = {}) => { const u = new URL(url), m = opt.method || 'GET'; if (u.hostname !== 'api.github.com') return realFetch(url, opt);
  if (opt.headers?.Authorization !== 'Bearer test-token') return res(401, {});
  if (m === 'GET' && u.pathname.endsWith('/contents/data/recaps/requests.json')) return GH.file ? res(200, { sha: 's' + GH.sha, content: Buffer.from(GH.file).toString('base64') }) : res(404, {});
  if (m === 'GET' && u.pathname.endsWith('/git/ref/heads/requests')) return res(200, { object: { sha: 'r1' } });
  if (m === 'PUT' && u.pathname.endsWith('/contents/data/recaps/requests.json')) { const b = JSON.parse(opt.body); if (b.branch !== 'requests' || (GH.file ? 's' + GH.sha : undefined) !== b.sha) return res(409, {}); GH.file = Buffer.from(b.content, 'base64').toString('utf8'); GH.sha++; GH.puts.push(b.message); return res(200, {}); }
  return res(404, {}); };
const { default: ask, config: askCfg } = await import('../netlify/functions/recap-ask.mjs');
const post = async b => { const x = await ask(new Request('https://x/api/recap-ask', { method: 'POST', body: JSON.stringify(b) })); return { status: x.status, ...(await x.json()) }; };
check('المسار /api/recap-ask', askCfg.path === '/api/recap-ask');
let p = await post({ password: 'nope', portal: 'films', ask: [{ k: 't1', need: ['s1'] }] }); check('كلمة سر خاطئة: 401 ولا كتابة', p.status === 401 && !GH.puts.length, p);
p = await post({ password: 'open-sesame-42', portal: 'evil', ask: [{ k: 't1', need: ['s1'] }] }); check('بوابة غير معروفة مرفوضة', p.status === 400, p);
p = await post({ password: 'open-sesame-42', portal: 'films', ask: [{ k: 'x1', need: ['s1'] }, { k: 't2', need: ['q'] }] }); check('مفتاح أو جزء غير صالح: لا شيء يُطلب', p.status === 400 && !GH.puts.length, p);
p = await post({ password: 'open-sesame-42', portal: 'films', ask: [{ k: 't41727', need: ['s2', 'p3', 's2', 'bad'], title: 'Banshee<script>' }, { k: 'a5114', need: ['p'], after: ['a1', 'a2', 't9', 'a5114'], title: 'FMA' }, { k: 'm1', need: ['s'], ad: 1, title: 'Secret' }] });
let doc = JSON.parse(GH.file || '{"ar":[]}'), b1 = doc.ar.find(x => x.k === 't41727'), b2 = doc.ar.find(x => x.k === 'a5114'), b3 = doc.ar.find(x => x.k === 'm1');
check('دفعة واحدة بإيداع واحد على فرع requests', p.status === 200 && p.state === 'asked' && GH.puts.length === 1 && doc.ar.length === 3 && /^recaps: 3 works/.test(GH.puts[0]), [p, GH.puts]);
check('الأجزاء منظّفة، والاسم بلا رموز، وما قبله من نوعه وحده', b1.need.join() === 'p3,s2' && /^Banshee/.test(b1.title) && !/[<>]/.test(b1.title) && b1.p === 'films' && b2.after.join() === 'a1,a2' && b2.need.join() === 'p', [b1, b2]);
check('عمل +18 بمفتاحه وحده بلا اسم', b3.ad === 1 && !('title' in b3) && !GH.puts[0].includes('Secret'), [b3, GH.puts[0]]);
p = await post({ password: 'open-sesame-42', portal: 'films', ask: [{ k: 't41727', need: ['s2'], title: 'Banshee' }] }); check('المطلوب من قبل: موجود ولا إيداع', p.state === 'exists' && GH.puts.length === 1, p);
p = await post({ password: 'open-sesame-42', portal: 'anime', ask: [{ k: 't41727', need: ['s1'], title: 'Banshee' }] }); doc = JSON.parse(GH.file);
check('جزء جديد لعمل مطلوب يُضاف إلى طلبه', p.state === 'asked' && doc.ar.find(x => x.k === 't41727').need.join() === 'p3,s1,s2' && GH.puts.length === 2, doc.ar);
globalThis.fetch = realFetch;

// ---------- الصفحات
const { films, eps } = tvFixture(JSON.parse(fs.readFileSync(path.join(siteDir, 'films/data/films.json'), 'utf8')));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
// ملخصات المسلسلات المُحاكاة: Banshee كُتب موسمه الأول وما قبل الثالث (الثاني لم يُكتب)، وفي ملفه ملخص للثالث لا يجوز أن يظهر
const RC = { films: { t41727: 's1 p3 s3', t86831: 'x' }, anime: { a59193: 'p' } };
const RAWDOCS = {};   // data/recaps كما في المستودع ولم يُبنَ بعد (raw.githubusercontent.com)
const DOCS = { t41727: { t: 'Banshee', s: { 1: { sum: [{ h: 'العودة إلى البلدة', e: [1], p: `يعود «لوكاس هود» (Lucas Hood) إلى البلدة. ${AR}\n\n${AR}`, v: [{ k: 'BansheeCl01', n: 'Banshee Season 1 Episode 1 Clip', y: 'Clip', a: 1 }] }, { h: 'الشريف الجديد', e: [2, 3], c: ['Lucas Hood'], p: `${AR} ويسميه الناس «الشريف» (The Sheriff).\n\n${AR}` }], ch: { 'Lucas Hood': 'https://cdn.myanimelist.net/images/characters/1/9.webp', 'The Sheriff': 'https://cdn.myanimelist.net/images/characters/1/9.webp' }, src: ['https://en.wikipedia.org/wiki/Banshee_(season_1)'], st: { 1: ['/st-t41727-1-1.jpg', 'The Pilot'], 2: ['/st-t41727-1-2.jpg', 'A Gathering Storm'], 3: ['/st-t41727-1-3.jpg', 'Ashes and Silk'] }, po: '/s1.jpg', v: [{ k: 'XyzRecap123', n: 'Banshee Season 1 Recap', y: 'Recap' }] },
  3: { sum: [{ h: 'حرق', e: [1], p: 'SPOILER-S3 ' + AR }], pre: { at: `انتهى الموسم الثاني والبلدة على حافة الحرب. ${AR}`, who: [['Lucas Hood', 'لص انتحل شخصية الشريف، وما زال سره مهدداً.'], ['Carrie Hopewell', 'شريكته القديمة، تعيش باسم جديد.']], open: ['هل يكشف أحد هوية لوكاس؟', 'ماذا سيفعل رابيت بعد نجاته؟'] }, src: ['https://banshee.fandom.com/wiki/Season_2'] } } },
  t86831: { t: 'Love, Death & Robots', anth: 1, s: {} },
  a59193: { t: 'Mushoku Tensei III', pre: { at: `عاد روديوس إلى بيته بعد المتاهة. ${AR}`, who: [['Rudeus Greyrat', 'بطل القصة.'], ['Sylphiette', 'زوجته الأولى.']], open: ['أين إيريس؟'] }, src: ['https://en.wikipedia.org/wiki/Mushoku_Tensei'], ch: { 'Greyrat, Rudeus': 'https://cdn.myanimelist.net/images/characters/1/1.webp' } } };
const server = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]);
  const J = o => { s.writeHead(200, { 'content-type': MIME['.json'] }); s.end(JSON.stringify(o)); };
  if (u === '/films/data/films.json') return J(films);
  let m = /^\/films\/data\/episodes\/(t\d+)\.json$/.exec(u); if (m) { if (!eps[m[1]]) { s.writeHead(404); return s.end(); } return J(eps[m[1]]); }
  m = /^\/(films|anime|games)\/data\/recaps\.json$/.exec(u); if (m) return J(RC[m[1]] || {});
  m = /\/data\/recaps\/([tmag]\d+)\.json$/.exec(u); if (m) { if (!DOCS[m[1]]) { s.writeHead(404); return s.end(); } return J(DOCS[m[1]]); }
  let f = path.join(siteDir, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } let b = fs.readFileSync(f); if (/\.(html|js)$/.test(f)) b = Buffer.from(b.toString('utf8').replaceAll('__BUILD__', 'v1'));
  s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(b); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const svg = (w, h, c) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c}"/></svg>`;
const browser = await chromium.launch();
const range = (s, a, b) => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => [`${s}-${a + i}`, 1]));
const DAY = 864e5, now = Date.now();
const LOG = { films: {}, eps: { t41727: { ...range(1, 1, 10), ...range(2, 1, 10) }, t1891: range(1, 1, 5), t225180: range(1, 1, 4), t86831: range(1, 1, 18) },
  lw: { t41727: now - 400 * DAY, t1891: now - 30 * DAY, t225180: now - 3600e3, t86831: now - 90 * DAY } };
async function open(portal, seed, { w = 390, h = 860, hash = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 700, hasTouch: w < 700, locale: 'ar-SA' }), asks = [];
  await ctx.route(/image\.tmdb\.org|ytimg|myanimelist|igdb/, r => r.fulfill({ contentType: 'image/svg+xml', body: svg(342, 513, '#5b3b2b') }));
  await ctx.route(u => !u.href.startsWith(base) && !/image\.tmdb\.org|ytimg|myanimelist|igdb|youtube/.test(u.href), r => r.abort());
  await ctx.route(/raw\.githubusercontent\.com\/fa9o0oll\/-dc-guide\/main\/data\/recaps\//, r => { const m = /recaps\/(\w+)\/(\d+)\.json/.exec(r.request().url()), d = m && RAWDOCS[`${m[1]}/${m[2]}`];
    return d ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(d) }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '404: Not Found' }); });
  await ctx.route(/\/api\/recap-ask/, async r => { asks.push(JSON.parse(r.request().postData())); await r.fulfill({ contentType: 'application/json', body: '{"state":"asked","n":1}' }); });
  await ctx.route(/\/api\/(?!recap-ask)/, r => r.abort());
  await ctx.addInitScript(sd => { try { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('adult.auto', '0'); for (const [k, v] of Object.entries(sd)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch {} }, seed);
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errs.push(m.text()); });
  await page.goto(`${base}/${portal}/${hash}`); await page.waitForTimeout(1600);
  return { ctx, page, errs, asks }; }

console.log('== «قائمة أفلامي»: رف «لم تكتمل»');
{ const { ctx, page, errs, asks } = await open('films', { 'filmsg.progress': LOG, 'filmsg.pass': 'pw', 'films.hall': 'tv' });
  const cards = await page.$$eval('#unf .rc-c', l => l.map(c => ({ k: c.dataset.rcOpen, t: c.innerText.replace(/\s+/g, ' ') })));
  check('الرف بهوية أفلامي، وفيه ما توقفت عنه وحده (لا ما شاهدت منه قبل ساعة)', await page.$eval('#unf', e => !e.hidden && e.dataset.skin === 'films') && cards.some(c => c.k === 't41727') && cards.some(c => c.k === 't1891') && cards.some(c => c.k === 't86831') && !cards.some(c => c.k === 't225180'), cards);
  const bc = cards.find(c => c.k === 't41727'), rc = cards.find(c => c.k === 't1891');
  check('بطاقته: أين توقفت وما ينتظره ومتى آخر مشاهدة', /توقفت بعد الموسم الثاني/.test(bc?.t) && /الموسم الثالث ينتظرك/.test(bc?.t) && /آخر مشاهدة قبل سنة/.test(bc?.t) && /توقفت عند الحلقة 5 من الموسم الأول/.test(rc?.t), [bc, rc]);
  check('الأقرب مشاهدةً أولاً', cards.findIndex(c => c.k === 't1891') < cards.findIndex(c => c.k === 't41727'), cards.map(c => c.k));
  await page.waitForTimeout(600);
  // والموسم الذي توقفت في منتصفه يُطلب ملخصه أيضاً (يُكتب كاملاً، والقارئ يقطعه عند آخر حلقة شاهدتها)
  check('ما ينقص يُطلب دفعة واحدة: موسم Rome الذي توقفت في منتصفه، وموسم Banshee الثاني', asks.length === 1 && asks[0].portal === 'films' && asks[0].password === 'pw' && JSON.stringify(asks[0].ask) === JSON.stringify([{ k: 't1891', need: ['s1'], title: 'Rome' }, { k: 't41727', need: ['s2'], title: 'Banshee' }]), asks);
  await page.click('#unf .rc-c[data-rc-open="t41727"]'); await page.waitForTimeout(900);
  const rd = await page.evaluate(() => { const d = document.querySelector('.rc-d'), b = d?.querySelector('.rc-in'); return { open: !!d?.open, skin: d?.dataset.skin, text: b?.innerText || '', parts: [...b.querySelectorAll('.rc-p')].map(x => x.querySelector('.rc-pn').innerText), beats: b.querySelectorAll('.rc-beat').length, shots: [...b.querySelectorAll('.rc-shot img')].map(i => i.getAttribute('src')),
    thumbs: b.querySelectorAll('.rc-th').length, vid: b.querySelector('.rc-vids:not(.rc-bv) .rc-vid')?.dataset.rcYt, bv: [...b.querySelectorAll('.rc-p[data-i="0"] .rc-beat')].map(x => [...x.querySelectorAll('.rc-bv .rc-vid')].map(v => v.dataset.rcYt).join('+')), faces: [...b.querySelectorAll('.rc-p[data-i="0"] .rc-beat')].map(x => [...x.querySelectorAll('.rc-faces b')].map(y => y.innerText).join('+')), face: !!b.querySelector('.rc-faces .rc-face img') && [...b.querySelectorAll('.rc-faces img')].every(i => i.referrerPolicy === 'no-referrer'), who: [...b.querySelectorAll('.rc-who b')].map(x => x.innerText), open: b.querySelectorAll('.rc-open li').length, src: [...b.querySelectorAll('.rc-src a')].map(a => a.innerText), eps: b.querySelectorAll('.rc-p[data-i="1"] .rc-eps li').length, state: history.state?.rc }; });
  check('القارئ مفتوح بخطوة في السجل، وكاشفه «في الحلقات السابقة»', rd.open && rd.skin === 'films' && rd.state === 'r:t41727' && rd.text.includes('في الحلقات السابقة') && rd.text.includes('Banshee'), rd.state);
  check('الأجزاء كما شاهدها: الموسمان الأول والثاني', rd.parts.join('|') === 'الموسم الأول|الموسم الثاني', rd.parts);
  check('مشاهد الموسم الأول بلقطات حلقاتها (ولقطة حلقة ثانية في مشهد الحلقتين)', rd.beats === 2 && rd.shots.length === 2 && /w780\/st-t41727-1-1\.jpg$/.test(rd.shots[0]) && rd.thumbs === 1 && rd.text.includes('العودة إلى البلدة'), rd);
  check('مقطع الموسم الرسمي: صورته وزر تشغيل (لا مشغّل قبل الضغط)', rd.vid === 'XyzRecap123' && !(await page.$('.rc-d iframe')), rd.vid);
  check('E121: مقطع الحلقة في مشهدها نفسه بعد نصه (ولا يتكرر في آخر الموسم)', rd.bv.join('|') === 'BansheeCl01|' && rd.text.includes('مقطع من الحلقة'), rd.bv);
  check('E121: صورة الشخصية باسمها العربي عند أول ذكر لها، وفي المشهد الذي يسمّيها (c) مرة أخرى، ولقبها برسمها نفسه لا يكررها، وتُطلب بلا Referer (موسوعات Fandom تعيد معه صورة بديلة)', rd.faces.join('|') === 'لوكاس هود|لوكاس هود' && rd.face, rd.faces);
  check('الموسم الثاني لم يُكتب: «يُكتب الآن» وحلقاته العشر كما شاهدها', rd.text.includes('ملخص هذا الجزء يُكتب الآن') && rd.eps === 10, rd.eps);
  check('«قبل أن تكمل الموسم الثالث»: أين توقفت ومن تتذكر وما زال معلّقاً', rd.text.includes('قبل أن تكمل') && rd.text.includes('أين توقفت القصة') && rd.who.join() === 'Lucas Hood,Carrie Hopewell' && rd.open === 2, rd.who);
  check('بلا حرق: ملخص الموسم الثالث لا يظهر', !rd.text.includes('SPOILER-S3'), '');
  check('المصادر بأسماء صفحاتها، ووقت القراءة', rd.src.includes('Banshee (season 1)') && rd.src.includes('banshee: Season 2') && /يُقرأ في/.test(rd.text), rd.src);
  await page.click('.rc-d .rc-vids:not(.rc-bv) [data-rc-yt]'); await page.waitForTimeout(300);
  check('الضغط يشغّل المقطع في مكانه (youtube-nocookie)', /youtube-nocookie\.com\/embed\/XyzRecap123/.test(await page.$eval('.rc-d iframe', f => f.src).catch(() => '')), '');
  await page.goBack(); await page.waitForTimeout(400);
  check('الرجوع يغلق القارئ وحده', !(await page.evaluate(() => document.querySelector('.rc-d')?.open)) && !(await page.evaluate(() => document.getElementById('sheet')?.open)), '');
  await page.click('#unf .rc-c[data-rc-open="t1891"]'); await page.waitForTimeout(800);
  const mid = await page.evaluate(() => { const b = document.querySelector('.rc-d .rc-in'); return { parts: [...b.querySelectorAll('.rc-pn')].map(x => x.innerText), eps: b.querySelectorAll('.rc-eps li').length, pre: !!b.querySelector('.rc-pre'), go: b.querySelector('.rc-go')?.innerText }; });
  check('منتصف الموسم: «الموسم الأول حتى الحلقة 5» بحلقاته الخمس، و«أكمل من الحلقة 6»', mid.parts.join() === 'الموسم الأول حتى الحلقة 5' && mid.eps === 5 && !mid.pre && /أكمل من الحلقة 6/.test(mid.go), mid);
  await page.click('.rc-d [data-rc-x]'); await page.waitForTimeout(400);
  // وحين يُكتب ملخص الموسم كله: مشاهده حتى آخر حلقة شاهدتها وحدها (مشهد يمتد إلى ما بعدها لا يظهر)، ثم ما بعدها حتى حيث توقفت حلقاتٍ، ولا مقطع للموسم
  RC.films.t1891 = 's1'; DOCS.t1891 = { t: 'Rome', s: { 1: { sum: [beat('الفيلق الثالث عشر', [1]), beat('الذهب والنسر', [2]), beat('عبور النهر', [3]), { h: 'حرق', e: [4, 6], p: 'SPOIL-ROME ' + AR }, { h: 'بلا رقم', p: 'NO-EP ' + AR }], src: ['https://en.wikipedia.org/wiki/Rome_(TV_series)'], st: { 1: ['/st-r1.jpg', 'Stolen Eagle'], 2: ['/st-r2.jpg', 'How Titus Pullo Brought Down the Republic'], 3: ['/st-r3.jpg', 'An Owl in a Thornbush'] }, v: [{ k: 'RomeTrailer1', n: 'Rome Season 1', y: 'Trailer' }] } } };
  await page.reload(); await page.waitForTimeout(1600); await page.click('#unf .rc-c[data-rc-open="t1891"]'); await page.waitForTimeout(900);
  const cut = await page.evaluate(() => { const b = document.querySelector('.rc-d .rc-in'); return { beats: b.querySelectorAll('.rc-beat').length, eps: [...b.querySelectorAll('.rc-eps li b')].map(x => x.innerText), text: b.innerText, vid: !!b.querySelector('.rc-vid'), shots: b.querySelectorAll('.rc-shot img').length }; });
  check('منتصف الموسم بملخص: مشاهد الحلقات 1–3، ثم الحلقتان 4 و5 كما شاهدهما، بلا حرق ولا مقطع', cut.beats === 3 && cut.shots === 3 && cut.eps.join() === '4,5' && !cut.text.includes('SPOIL-ROME') && !cut.text.includes('NO-EP') && cut.text.includes('وما بعدها حتى حيث توقفت') && !cut.vid, { ...cut, text: cut.text.slice(0, 80) });
  await page.click('.rc-d [data-rc-x]'); await page.waitForTimeout(400); delete RC.films.t1891; delete DOCS.t1891;
  // ما كتبه المرور الآلي ولم يُبنَ بعد (الموسم الثاني من Banshee): نصه من المستودع في الحال، ولقطاته من ملف الحلقات
  RAWDOCS['tv/41727'] = { t: 'Banshee', at: '2026-12-17', s: { 2: { sum: [{ h: 'العودة إلى العصابة', e: [1], p: 'RAW-S2-E1 ' + AR }, { h: 'الثأر', e: [2], p: 'RAW-S2-E2 ' + AR }], src: ['https://en.wikipedia.org/wiki/Banshee_(season_2)'] } } };
  await page.reload(); await page.waitForTimeout(1600); await page.click('#unf .rc-c[data-rc-open="t41727"]'); await page.waitForTimeout(1200);
  const rw = await page.evaluate(() => { const li = [...document.querySelectorAll('.rc-d .rc-p')].find(x => /الثاني/.test(x.querySelector('.rc-pn')?.textContent || '')); return li && { beats: li.querySelectorAll('.rc-beat').length, shots: li.querySelectorAll('.rc-shot img').length, text: li.innerText, src: document.querySelector('.rc-d .rc-src')?.innerText || '' }; });
  check('ما كُتب ولم يُبنَ يظهر في الحال: مشهدا الموسم الثاني بلقطتيهما من ملف الحلقات، ومصدره', !!rw && rw.beats === 2 && rw.shots === 2 && rw.text.includes('RAW-S2-E1') && /Banshee \(season 2\)/.test(rw.src), rw && { ...rw, text: rw.text.slice(0, 60) });
  await page.click('.rc-d [data-rc-x]'); await page.waitForTimeout(400); delete RAWDOCS['tv/41727'];
  await page.click('#unf .rc-c[data-rc-open="t86831"]'); await page.waitForTimeout(800);
  check('مسلسل مستقل الحلقات: يقول إنه لا يحتاج ملخصاً', /حلقاته مستقلة/.test(await page.$eval('.rc-d .rc-in', b => b.innerText)), '');
  await page.click('.rc-d [data-rc-x]'); await page.waitForTimeout(400);
  // «لن أكمله»: يخرج من الرف (P.skip يُزامَن) والتراجع يعيده
  await page.click('#unf .rc-c[data-rc-open="t41727"]'); await page.waitForTimeout(700); await page.click('.rc-d [data-rc-drop]'); await page.waitForTimeout(700);
  const gone = await page.evaluate(() => ({ card: !!document.querySelector('#unf .rc-c[data-rc-open="t41727"]'), skip: JSON.parse(localStorage.getItem('filmsg.progress')).skip?.t41727, open: document.querySelector('.rc-d')?.open }));
  check('«لن أكمله» يغلق القارئ ويخرجه من الرف', !gone.card && gone.skip === 1 && !gone.open, gone);
  await page.click('#toast button'); await page.waitForTimeout(400);
  check('والتراجع يعيده', !!(await page.$('#unf .rc-c[data-rc-open="t41727"]')) && !(await page.evaluate(() => JSON.parse(localStorage.getItem('filmsg.progress')).skip?.t41727)), '');
  // زر «ذكّرني بما فات» في بطاقة المسلسل: القارئ فوق البطاقة، والرجوع إليها
  await page.evaluate(() => { location.hash = '#t41727'; }); await page.waitForTimeout(1200);
  const btn = await page.$('#sheet[open] .rc-open'); check('في بطاقة المسلسل زر «ذكّرني بما فات»', !!btn, '');
  if (btn) { await btn.click(); await page.waitForTimeout(700); const both = await page.evaluate(() => [document.querySelector('.rc-d')?.open, document.getElementById('sheet')?.open]);
    await page.goBack(); await page.waitForTimeout(500); const after = await page.evaluate(() => [document.querySelector('.rc-d')?.open, document.getElementById('sheet')?.open]);
    check('يفتح القارئ فوق البطاقة، والرجوع يعيد البطاقة', both[0] && both[1] && !after[0] && after[1], [both, after]); }
  await page.reload(); await page.waitForTimeout(1600);
  check('لا يُعاد الطلب نفسه في الزيارة التالية', asks.length === 1, asks.length);
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }

console.log('== زائر بلا كلمة السر');
{ const { ctx, page, asks } = await open('films', { 'filmsg.progress': LOG, 'films.hall': 'tv' });
  await page.click('#unf .rc-c[data-rc-open="t41727"]'); await page.waitForTimeout(800);
  check('لا طلب، والجزء الناقص «لم يُكتب بعد»', !asks.length && /لم يُكتب ملخص هذا الجزء بعد/.test(await page.$eval('.rc-d .rc-in', b => b.innerText)), asks);
  await ctx.close(); }

console.log('== «السلاسل»: كل ما شاهدته منها ولو كان بعد ما فاتك (Saw)');
{ const SAW = ['m246355', 'm176', 'm215', 'm214', 'm663', 'm11917', 'm22804', 'm41439', 'm298250'];
  const { ctx, page, asks } = await open('films', { 'filmsg.progress': { films: Object.fromEntries(SAW.map(id => [id, 'watched'])), eps: {}, lw: {} }, 'filmsg.pass': 'pw', 'films.hall': 'grid' });
  const card = await page.evaluate(() => { const c = [...document.querySelectorAll('#unf .rc-c')].find(c => /Saw/.test(c.getAttribute('aria-label') || '')); return c && { label: c.getAttribute('aria-label'), key: c.dataset.rcOpen }; });
  check('Saw في الرف: «شاهدت 9 أجزاء منها» لا اثنين', !!card && /شاهدت 9 أجزاء منها/.test(card.label), card);
  if (card) { await page.click(`#unf .rc-c[data-rc-open="${card.key}"]`); await page.waitForTimeout(900);
    const rd = await page.evaluate(() => { const b = document.querySelector('.rc-d .rc-in'); return { parts: [...b.querySelectorAll('.rc-pn')].map(x => x.textContent), cut: b.querySelector('.rc-cut')?.textContent || '' }; });
    check('القارئ: الأجزاء التسعة بترتيب أحداثها (Saw II وJigsaw معها)، و«وهذا ما فاتك» قبل Saw X', rd.parts.length === 9 && rd.parts.includes('Saw II') && rd.parts.at(-1) === 'Jigsaw' && /وهذا ما فاتك/.test(rd.cut), rd); }
  const all = asks.flatMap(a => a.ask), mine = all.filter(e => SAW.includes(e.k)), pre = all.find(e => e.k === 'm951491');
  check('ويُطلب ملخص التسعة، و«قبل أن تكمل» Saw X بعدها كلها', mine.length === 9 && pre?.need?.join() === 'p' && pre.after?.length === 9, { n: mine.length, pre });
  await ctx.close(); }
// «اقرأ ملخصه» في بطاقة فيلم شاهدته من سلسلة لم تكتمل (صاحب الموقع: «هذا الفلم انا شفته … وين الملخص؟»): يفتح القارئ على جزئه
{ RC.films.m215 = 's'; DOCS.m215 = { t: 'Saw II', rem: [{ k: 'power', h: 'قوته لها ثمن', p: AR, u: 'https://static.wikia.nocookie.net/saw/images/a/ab/3.png/revision/latest/scale-to-width-down/900?cb=1' }, { k: 'link', f: 'Saw', h: 'خيط من أوله', p: AR }], sum: [{ h: 'البيت', p: AR, i: ['https://static.wikia.nocookie.net/saw/images/1.png', 'https://static.wikia.nocookie.net/saw/images/2.png'] }, { h: 'الخزنة', p: AR, i: ['https://evil.example/x.png'] }], src: ['https://en.wikipedia.org/wiki/Saw_II'] };
  const SAW = ['m246355', 'm176', 'm215', 'm214', 'm663', 'm11917', 'm22804', 'm41439', 'm298250'];
  const { ctx, page, errs } = await open('films', { 'filmsg.progress': { films: Object.fromEntries(SAW.map(id => [id, 'watched'])), eps: {}, lw: {} }, 'filmsg.pass': 'pw', 'films.hall': 'grid' }, { hash: '#m215' });
  const btn = await page.$('#sheet [data-rc-open][data-rc-at="m215"]');
  check('بطاقة Saw II فيها «اقرأ ملخصه»', !!btn && /اقرأ ملخصه/.test(await btn.innerText()), '');
  if (btn) { await btn.click(); await page.waitForTimeout(1100);
    const r = await page.evaluate(() => { const li = [...document.querySelectorAll('.rc-d .rc-p')].find(x => x.querySelector('.rc-pn')?.textContent === 'Saw II'), b = li?.getBoundingClientRect(); return { open: li?.classList.contains('open'), top: b ? Math.round(b.top) : null, h: innerHeight, sheet: document.querySelector('#sheet')?.open }; });
    check('يفتح القارئ على ملخص Saw II نفسه، مفتوحاً وأمامك، فوق بطاقته', r.open && r.top != null && r.top >= 0 && r.top < r.h * 0.5 && r.sheet, r);
    const ev = await page.evaluate(() => [...document.querySelectorAll('.rc-d .rc-p.open .rc-beat')].map(b => ({ i: [...b.querySelectorAll('.rc-evt img')].map(x => x.getAttribute('src')), ref: b.querySelector('.rc-evt img')?.referrerPolicy || '', z: b.querySelector('.rc-evt [data-zoom]')?.dataset.zoomTitle || '' })));
    check('E129: لقطة الحدث في رأس مشهدها، والثانية مصغّرة تحتها، بعنوان المشهد وبلا Referer، ولا صورة من غير الموسوعة', ev.length === 2 && ev[0].i.length === 2 && ev[0].i[0].endsWith('/1.png') && ev[0].ref === 'no-referrer' && ev[0].z === 'البيت' && !ev[1].i.length, ev);
    const mm = await page.evaluate(() => { const b = document.querySelector('.rc-d .rc-p.open .rc-remb'), li = [...(b?.querySelectorAll('.rc-mem') || [])]; return { n: li.length, t: b?.innerText || '', src: li[0]?.querySelector('img')?.getAttribute('src'), z: li[0]?.querySelector('[data-zoom]')?.dataset.zoom, nu: li[1]?.classList.contains('nu'), over: li.some(x => x.scrollWidth > x.clientWidth + 1 || x.querySelector('.rc-mt').scrollHeight > x.clientHeight + 1), after: !!(b?.compareDocumentPosition(b.parentNode.querySelector('.rc-beats')) & 2) }; });
    check('E130: خانة «تذكّر» بعد مشاهد الجزء: لوحة بلقطتها المقصوصة وتكبيرها بالأصل، وأخرى بعلامتها وباسم العمل الذي جاء منه خيطها، ولا نص مقطوع', mm.n === 2 && /تذكّر/.test(mm.t) && /خيط من\s*Saw/.test(mm.t) && /\/smart\/width\/760\/height\/400\?cb=1$/.test(mm.src) && /scale-to-width-down\/900/.test(mm.z) && mm.nu && !mm.over && mm.after, mm);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    check('والرجوع منه إلى بطاقة الفيلم', !(await page.$('.rc-d[open]')) && await page.evaluate(() => document.querySelector('#sheet')?.open), ''); }
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }

console.log('== «أنمياتي» ودليل مارفل');
{ const rec = { v: 1, a: { 39535: { s: 'completed', p: 11, e: '2021-03-22' }, 45576: { s: 'completed', p: 12, e: '2021-12-20' }, 51179: { s: 'completed', p: 12, e: '2023-09-25' }, 55888: { s: 'completed', p: 12, e: '2025-08-17' },
    22297: { s: 'completed', p: 13, e: '2019-01-10' }, 28701: { s: 'completed', p: 12, e: '2019-01-20' }, 25537: { s: 'completed', p: 1, e: '2019-02-01' } } };
  const { ctx, page, errs } = await open('anime', { 'animeg.progress': rec, 'animeg.pass': 'pw' });
  const c = await page.$eval('#unf', e => ({ hidden: e.hidden, skin: e.dataset.skin, cards: [...e.querySelectorAll('.rc-c')].map(x => x.innerText.replace(/\s+/g, ' ')), ribbon: !!e.querySelector('.rc-ribbon') })).catch(() => null);
  check('رف «يُتبع»: السلسلة التي أكملت مواسمها الأولى وينتظرك ما بعدها', c && !c.hidden && c.skin === 'anime' && c.ribbon && c.cards.some(t => /Mushoku Tensei/.test(t) && /الموسم الثالث ينتظرك/.test(t)), c);
  // فيلم Unlimited Blade Works (2010) قبل مسلسله في الخط الرئيسي لا يُعدّ مع ثلاثية Heaven's Feel بعده
  check('والفيلم بترتيبه بين أفلامه المتجاورة: «توقفت بعد الفيلم الأول، الفيلم الثاني ينتظرك» في Heaven\'s Feel', c?.cards.some(t => /Fate\/stay night/.test(t) && /توقفت بعد الفيلم الأول/.test(t) && /الفيلم الثاني ينتظرك/.test(t)), c?.cards);
  await page.click('#unf .rc-c'); await page.waitForTimeout(900);
  const a = await page.evaluate(() => { const b = document.querySelector('.rc-d .rc-in'); return { k: b.querySelector('.rc-k')?.innerText, parts: b.querySelectorAll('.rc-p').length, av: !!b.querySelector('.rc-who .rc-av img'), mono: b.querySelector('.rc-who li:nth-child(2) .rc-av')?.dataset.l }; });
  check('«ما سبق» بأجزائه الأربعة، ورسم الشخصية في «تذكّر» وحرف من لا رسم له', a.k === 'ما سبق' && a.parts === 4 && a.av && a.mono === 'S', a);
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }
{ const eps2 = { ...range(1, 1, 9), ...range(2, 1, 9) };
  // جهاز صُحّح سجله من قبل (E124) ثم أُزيلت «شاهدته» عن الموسمين: ملخص المسلسل نفسه
  const { ctx, page, errs } = await open('marvel', { 'marvelg.progress': { v: 1, works: {}, eps: { 'what-if-2021': eps2 }, shield: {} }, 'marvelg.progress.aw': '1' });
  const c = await page.$eval('#unf', e => ({ skin: e.dataset.skin, cards: [...e.querySelectorAll('.rc-c')].map(x => x.innerText.replace(/\s+/g, ' ')), cap: !!e.querySelector('.rc-cap') })).catch(() => null);
  check('دليل مارفل: What If…? بعد موسمين، بمربع تعليق «يُتبع…»', c && c.skin === 'marvel' && c.cap && c.cards.some(t => /What If/.test(t) && /الموسم الثالث ينتظرك/.test(t)), c);
  await page.click('#unf .rc-c'); await page.waitForTimeout(700);
  check('«في الأعداد السابقة»', (await page.$eval('.rc-d .rc-k', k => k.innerText)) === 'في الأعداد السابقة', '');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // «اقرأ ملخصه» في تفاصيل المسلسل: القارئ على آخر موسم شاهدته منه
  await page.evaluate(() => document.querySelector('[data-act=open][data-id="what-if-2021"]')?.click()); await page.waitForSelector('#sheet .rc-go', { timeout: 4000 }).catch(() => {});
  const go = await page.$('#sheet .rc-go'); if (go) { await go.click(); await page.waitForTimeout(900); }
  const w = await page.evaluate(() => { const o = [...document.querySelectorAll('.rc-d .rc-p.open .rc-pn')].map(x => x.textContent); return { o, open: !!document.querySelector('.rc-d[open]') }; });
  check('دليل مارفل: «اقرأ ملخصه» في تفاصيل What If…? يفتح القارئ على موسمه الثاني', !!go && w.open && w.o.includes('الموسم الثاني'), w);
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }
// E124: الموسمان اكتملت حلقاتهما فصارا «شاهدته» عند التحميل، فالمسلسل من خط عالمه: «اقرأ ملخصه» يفتح ملخص عالم مارفل السينمائي على What If…? نفسه
{ const eps2 = { ...range(1, 1, 9), ...range(2, 1, 9) };
  const { ctx, page, errs } = await open('marvel', { 'marvelg.progress': { v: 1, works: {}, eps: { 'what-if-2021': eps2 }, shield: {} } });
  await page.evaluate(() => document.querySelector('[data-act=open][data-id="what-if-2021"]')?.click()); await page.waitForSelector('#sheet .rc-go', { timeout: 4000 }).catch(() => {});
  const go = await page.$('#sheet .rc-go'); if (go) { await go.click(); await page.waitForTimeout(900); }
  const w = await page.evaluate(() => ({ st: JSON.parse(localStorage.getItem('marvelg.progress')).works, head: document.querySelector('.rc-d[open] h2')?.textContent, o: [...document.querySelectorAll('.rc-d .rc-p.open .rc-pn')].map(x => x.textContent) }));
  check('E124: والموسمان «شاهدته» من حلقاتهما، و«اقرأ ملخصه» يفتح ملخص عالمه على What If…? وموسمه الثاني', w.st['what-if-2021#1'] === 'watched' && w.st['what-if-2021#2'] === 'watched' && /عالم مارفل السينمائي/.test(w.head || '') && w.o.some(t => /What If/.test(t) && /الموسم الثاني/.test(t)), w);
  check('بلا أخطاء في الصفحة', !errs.length, errs);
  await ctx.close(); }

await browser.close(); server.close();
console.log(fails.length ? `\n❌ ${fails.length} فشل` : '\n✅ «لم تكتمل» و«ما فات» سليمان');
process.exit(fails.length ? 1 : 0);
