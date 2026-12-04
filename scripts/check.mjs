// Inhalts- und Offline-Prüfung ohne zusätzliche Abhängigkeiten: node scripts/check.mjs
import assert from 'node:assert/strict';
import { readdir, readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { STORIES } from '../data/stories.js';
import { WORDS } from '../data/words.js';
import { VOCAB } from '../data/vocab.js';
import { WORD_PARTS } from '../data/kanji-parts.js';
import { wordParts, wordPartsHtml } from '../js/word-parts.js';
import { matchesWordMeaning, matchesWordReading } from '../js/word-quiz.js';
import { toRomaji } from '../js/romaji.js';
import { matchesSentence, sentencePool, sentenceKey, sentenceCatalog, buildSentenceCatalog, learnedSentenceWords, sentenceStories } from '../js/sentences.js';
import { allStories, parseStory, storyWords, wordSetChapters, wordSetWords } from '../js/stories.js';
import { GRAMMAR_RULES, GRAMMAR_GROUPS } from '../data/grammar.js';
import { grammarRule, grammarTopic, grammarKey, grammarMatches, formulaQuestions, storyGrammarQuestions } from '../js/grammar.js';
import { state, merge } from '../js/store.js';
import { GRAMMAR_LESSONS, LESSON_UNITS } from '../data/grammar-lessons.js';
import { grammarLesson, lessonQuestions, lessonExample, matchesLessonAnswer, lessonKey, lessonProgress, finishLessonTest, filterLessons, lessonsForStory } from '../js/grammar-lessons.js';

const root = new URL('../', import.meta.url);
const pool = new Set(WORDS.map(w => w[0]));
// Every shipped word must be reconstructible, with meanings for all its kanji.
for (const [w, k, de] of [...WORDS, ...VOCAB.flatMap(c => c.words)]) {
  assert(matchesWordReading(toRomaji(k), toRomaji(k)), `${w}: Rōmaji-Musterlösung akzeptieren`);
  assert(matchesWordMeaning(de, de), `${w}: deutsche Musterlösung akzeptieren`);
  const parts = wordParts(w);
  assert.equal(parts.map(p => p.char).join(''), w, `${w}: Zeichenfolge vollständig und in Reihenfolge`);
  assert(parts.every(p => p.meaning && p.meaning !== 'Bedeutung noch nicht hinterlegt'), `${w}: Zeichenbedeutung fehlt`);
  assert(wordPartsHtml({ w, k, de }).includes('Zeichen & Wortbausteine'), `${w}: Erklärung verfügbar`);
  const chunks = WORD_PARTS[w];
  if (chunks) {
    assert.equal(chunks.map(p => p[0]).join(''), w, `${w}: Wortbausteine ergeben das Wort`);
    assert.equal(chunks.map(p => p[1]).join(''), k, `${w}: Bausteinlesungen ergeben die Wortlesung`);
  }
}
assert(matchesWordReading('ŌKII', 'ookii'), 'Rōmaji mit Makron und Großbuchstaben');
assert(matchesWordReading('sya', 'sha'), 'Alternative Rōmaji-Umschrift');
assert(!matchesWordReading('oki', 'ookii'), 'Falsche Vokallänge ablehnen');
assert(!matchesWordReading('おおきい', 'ookii'), 'Rōmaji statt Kana erwarten');
assert(!matchesWordReading('kinen', "kin'en"), 'Silbengrenze nach ん beachten');
assert(matchesWordMeaning(' der Mensch ', 'Mensch, Person'), 'Alternative deutsche Bedeutung mit Artikel');
assert(matchesWordMeaning('Lehrerin', 'Lehrer/in'), 'Weibliche Form der deutschen Bedeutung');
assert(matchesWordMeaning('gross', 'groß'), 'Ersatzschreibung für ß');
assert(matchesWordMeaning('Morgen', 'Morgen (Tageszeit)'), 'Optionaler deutscher Zusatz');
assert(!matchesWordMeaning('hier', 'das hier'), 'Demonstrativpronomen in der Bedeutung verlangen');
assert(!matchesWordMeaning('sehr groß', 'groß'), 'Zusätzliche Wörter bei der Bedeutung erkennen');
assert.deepEqual(wordParts('朝ご飯').map(p => p.kind), ['Kanji', 'Hiragana', 'Kanji'], 'Frühstück hat zwei Kanji und ein Hiragana');
assert.deepEqual(WORD_PARTS['朝ご飯'].map(p => p[0]), ['朝', 'ご飯'], 'Frühstück besteht aus Morgen und Mahlzeit');
assert.equal(wordParts('おいしい')[0].meaning, 'Lautschrift', 'お ist nicht immer eine höfliche Vorsilbe');
assert.equal(wordParts('お茶')[0].meaning, 'höfliche Vorsilbe', 'Höfliches お in お茶');
assert.deepEqual(wordParts('日曜日').map(p => p.char), ['日', '曜', '日'], 'Wiederholte Kanji bleiben erhalten');
assert.equal(wordParts('時々')[1].meaning, 'wiederholt 時', 'Wiederholungszeichen erklären');
assert.equal(wordParts('コーヒー')[1].kind, 'Längenzeichen', 'Katakana-Vokallänge erklären');
assert.equal(wordParts('𠮷')[0].meaning, 'Bedeutung noch nicht hinterlegt', 'Unbekannte eigene Kanji nicht mit erfundener Bedeutung versehen');
assert.equal(wordParts('𠮷').length, 1, 'Unicode-Zeichen außerhalb der BMP erhalten');
assert(!WORD_PARTS['今日'], 'Keine erfundene Aufteilung unregelmäßiger Lesungen');
assert(wordPartsHtml({ w: '今日', de: 'heute' }).includes('gehört zum ganzen Wort'), 'Hinweis zur unregelmäßigen Lesung');
assert(!wordPartsHtml({ w: '<img>', de: '<script>' }).includes('<script>'), 'Eigene Wörter und Übersetzungen escapen');
const oldRomaji = state.settings.showRomaji;
state.settings.showRomaji = false;
assert(!wordPartsHtml({ w: '朝ご飯', de: 'Frühstück' }).includes('class="ro"'), 'Keine Baustein-Romaji bei deaktivierter Anzeige');
state.settings.showRomaji = oldRomaji;
assert.equal(pool.size, WORDS.length, 'Doppelte Wörter');
assert.equal(new Set(STORIES.map(s => s.id)).size, STORIES.length, 'Doppelte Geschichten-IDs');
for (const file of await readdir(new URL('data/stories/', root))) {
  if (!file.endsWith('.js')) continue;
  const { STORIES: block } = await import(new URL(`data/stories/${file}`, root));
  for (const story of block) assert(STORIES.includes(story), `${file}: Geschichte ${story.id} nicht eingebunden`);
}
for (const s of STORIES) {
  assert(/^[\w-]+$/.test(s.id), `Ungültige Route: ${s.id}`);
  for (const field of ['title', 'topic', 'emoji', 'text']) assert(s[field]?.trim(), `${s.id}: ${field} fehlt`);
  assert(!/^>.*\.\.\./m.test(s.text), `${s.id}: unfertiger Satz`);
  for (const m of s.text.matchAll(/\{([^{}|]+)(?:\|([^{}|]+)\|([^{}|]+))?\}/g)) {
    assert(pool.has(m[1]), `${s.id}: Wort ${m[1]} fehlt`);
  }
  assert.equal(s.quiz.length, 3, `${s.id}: drei Wissensfragen erwartet`);
  for (const q of s.quiz) {
    assert.equal(q.length, 5, `${s.id}: vier Antworten erwartet`);
    assert(q.every(t => typeof t === 'string' && t.trim()), `${s.id}: leere Quiz-Antwort`);
    assert.equal(new Set(q.slice(1)).size, 4, `${s.id}: doppelte Quiz-Antwort`);
  }
}

// Kapitelsets enthalten alle Wörter der gewählten Geschichten, auch ohne Lernstand.
const setChapters = allStories().slice(14, 17);
const setIds = setChapters.map(s => s.id);
const setWords = wordSetWords([setIds[1], setIds[0], setIds[2], setIds[1], 'unbekannt']);
assert.deepEqual(wordSetChapters([setIds[1], setIds[0], setIds[2], setIds[1], 'unbekannt']), setChapters, 'Kapitel 15–17 in Bibliotheksreihenfolge und ohne Duplikate');
assert.deepEqual(setWords, [...new Set(setChapters.flatMap(storyWords))], 'Genau die Wörter aller gewählten Kapitel');
assert(setWords.length > 15, 'Kapitelset darf nicht auf die 15 Wörter des freien Übens begrenzt sein');
assert.deepEqual(wordSetWords([]), [], 'Leere Kapitelauswahl');
assert.deepEqual(wordSetWords(['unbekannt']), [], 'Unbekannte Kapitel');
assert.deepEqual(wordSetWords([setIds[0]]), storyWords(setChapters[0]), 'Einzelnes Kapitel');
assert.deepEqual(wordSetWords(allStories().map(s => s.id)), [...new Set(allStories().flatMap(storyWords))], 'Alle Kapitel kombinieren ohne Wörter zu verlieren oder zu verdoppeln');
const oldSet = { name: 'Kapitel 15–17', chapters: setIds, u: 1 };
const changedSet = { ...oldSet, name: 'Mein Set', u: 2 };
const deletedSet = { del: true, u: 3 };
assert.deepEqual(merge({ wordSets: { test: oldSet } }, { wordSets: { test: changedSet } }).wordSets.test, changedSet, 'Neuere Set-Bearbeitung gewinnt beim Sync');
assert.deepEqual(merge({ wordSets: { test: deletedSet } }, { wordSets: { test: oldSet } }).wordSets.test, deletedSet, 'Gelöschtes Set bleibt nach Sync gelöscht');
assert.deepEqual(merge({}, { wordSets: { test: oldSet } }).wordSets.test, oldSet, 'Alte Backups ohne Kapitelsets werden unterstützt');
assert.deepEqual(merge({ wordSets: { a: oldSet } }, { wordSets: { b: changedSet } }).wordSets, { a: oldSet, b: changedSet }, 'Sets verschiedener Geräte bleiben erhalten');

const sentences = sentenceCatalog();
const sourceLines = allStories().flatMap(story => parseStory(story.text).flatMap(block => block.t === 'jp' ? block.lines : []));
assert.equal(sentences.length, sourceLines.length, 'Alle bestehenden Beispielsätze müssen nutzbar sein');
assert.equal(new Set(sentences.map(s => s.id)).size, sentences.length, 'Doppelte Satz-IDs');
const complete = {
  read: Object.fromEntries(STORIES.map(s => [s.id, { n: 1 }])),
  srs: Object.fromEntries(WORDS.map(w => [`s:${w[0]}`, { i: 1 }])),
};
assert.equal(sentencePool('all', null, complete).length, sentences.length, 'Vollständiger Lernstand schaltet alle Beispiele frei');
assert.equal(sentencePool('all', null, { read: {}, srs: complete.srs }).length, 0, 'Ungelesene Grammatik sperren');
assert.equal(sentencePool('all', null, { read: complete.read, srs: {} }).length, 0, 'Unbekannte Wörter sperren');
assert.equal(sentencePool('all', null, {}).length, 0, 'Leerer Lernstand');
for (const s of sentences) {
  assert(/^[\w-]+$/.test(s.id), `Ungültige Satz-ID: ${s.id}`);
  for (const field of ['de', 'jp', 'kana', 'ro', 'task', 'note', 'title']) assert(s[field]?.trim(), `${s.id}: ${field} fehlt`);
  assert(s.words.length && s.words.every(w => w.trim()), `${s.id}: Wortbausteine fehlen`);
  assert(!/[一-龯㐀-䶿{}《》]/.test(s.ro), `${s.id}: nicht lesbare Romaji`);
  assert(matchesSentence(s.ro, s), `${s.id}: Musterlösung wird abgelehnt`);
  assert(matchesSentence(s.ro.toUpperCase().replaceAll(' ', ''), s), `${s.id}: Großschreibung / Wortabstände`);
  assert(!matchesSentence('', s) && !matchesSentence('... !', s), `${s.id}: leere Antwort erkannt`);
  assert(!matchesSentence('keine ahnung', s), `${s.id}: falsche Antwort erkannt`);
  const progress = { read: { [s.story]: { n: 1 } }, srs: Object.fromEntries(s.required.map(w => [`s:${w}`, { i: 1 }])) };
  assert(sentencePool(s.story, [s.id], progress).some(x => x.id === s.id), `${s.id}: passender Lernstand`);
  progress.srs[`s:${s.required[0]}`].i = 0;
  assert.equal(sentencePool(s.story, [s.id], progress).length, 0, `${s.id}: ein unbekanntes Wort reicht zum Sperren`);
}
const mond = sentences.filter(s => s.story === 'mond');
const partial = { read: { mond: { n: 1 } }, srs: { 's:月': { i: 1 }, 's:白い': { i: 1 } } };
assert.deepEqual(sentencePool('all', null, partial).map(s => s.id), [mond[0].id], 'Nur Sätze mit bekannten Wörtern');
assert.deepEqual(sentenceStories(partial).map(s => [s.id, s.available]), [['mond', 1]], 'Geschichtenfilter zählt nur freigeschaltete Sätze');
assert.equal(sentencePool('samurai', null, partial).length, 0, 'Geschichtenfilter');
assert.equal(sentencePool('mond', [mond[1].id], partial).length, 0, 'Fehler-Runde darf keine gesperrten Wörter freischalten');
assert.equal(sentencePool('mond', ['nicht-vorhanden'], complete).length, 0, 'Unbekannte Satz-ID');
const legacy = { read: partial.read, srs: { 'v:月:jd': { i: 1 }, 'v:白い:jd': { i: 2 } } };
assert.equal(sentencePool('mond', null, legacy).length, 1, 'Bereits gelernte Legacy-Wörter zählen');
const custom = { read: partial.read, srs: { 'c:moon:jd': { i: 1 }, 's:白い': { i: 1 } }, custom: { moon: { w: '月', k: 'つき' } } };
assert.equal(sentencePool('mond', null, custom).length, 1, 'Bereits gelernte eigene Wörter zählen');
custom.custom.moon.del = true;
assert(!learnedSentenceWords(custom).has('月'), 'Gelöschte eigene Wörter zählen nicht');
const fixture = { id: 'new-story', title: 'Neue Geschichte', emoji: '🌙', n: 99, text: '! Erste Grammatik.\n\n> {月}は{白い}です。 | Der Mond ist weiß.\n\n! Zweite Grammatik.\n\n> {空}は{青い}です。 | Der Himmel ist blau.' };
const generated = buildSentenceCatalog([fixture]);
assert.equal(generated.length, 2, 'Neue Geschichten erzeugen ohne Aufgabendatei Sätze');
assert.deepEqual(generated.map(s => s.note), ['Erste Grammatik.', 'Zweite Grammatik.'], 'Grammatik des jeweiligen Blocks zuordnen');
const reordered = buildSentenceCatalog([{ ...fixture, text: '> {海}は{大きい}です。 | Das Meer ist groß.\n\n' + fixture.text }]);
assert.equal(generated[0].id, reordered[1].id, 'Stabile IDs trotz eingefügter Beispiele');
assert.equal(buildSentenceCatalog([{ ...fixture, text: '> {月}です。' }]).length, 0, 'Fehlende Übersetzung nicht abfragen');
assert.equal(buildSentenceCatalog([{ ...fixture, text: '> {Unbekannt}です。 | Unbekannt.' }]).length, 0, 'Fehlende Wortschlüssel nicht abfragen');
const tea = sentences.find(s => s.jp === '侍はお茶を飲みます。');
assert(matchesSentence('SAMURAI ha ocha wo nomimasu!', tea), 'Partikelschreibweise ha / wo');
assert(matchesSentence('ｓａｍｕｒａｉ　ｗａ　ｏｃｈａ　ｏ　ｎｏｍｉｍａｓｕ。', tea), 'Vollbreite lateinische Zeichen');
assert(!matchesSentence('samurai ni ocha o nomimasu', tea), 'Falsche Partikel nicht akzeptieren');
assert(!matchesSentence('samurai wa ocha o nomimasen', tea), 'Falsche Verbform nicht akzeptieren');
assert(!matchesSentence(tea.ro + ' extra', tea), 'Zusätzliche Wörter nicht ignorieren');
assert(!matchesSentence(tea.jp, tea), 'Romaji-Eingabe erwartet');
const tooth = sentences.find(s => s.jp.includes('歯も痛い'));
assert(matchesSentence(tooth.ro.replaceAll(' ', ''), tooth), 'ha als Wort für Zahn erhalten');
assert(!matchesSentence(tooth.ro.replace('ha mo', 'wa mo'), tooth), 'Zahn ist kein Thema-Partikel');
assert(matchesSentence('umi wa ōkii desu', mond[2]), 'Makrons');
assert(!matchesSentence('umi wa oki desu', mond[2]), 'Vokallänge muss erhalten bleiben');
assert.equal(sentences.find(s => s.jp === '店は九時に開きます。').ro, 'mise wa ku ji ni akimasu.', 'Kontextlesung von 九時');
assert.equal(sentences.find(s => s.jp === 'この食べ物は何ですか。').ro, 'kono tabemono wa nan desu ka.', 'Kontextlesung von 何ですか');
assert.notEqual(sentenceKey(tea.id, 'translate'), sentenceKey(tea.id, 'build'), 'Getrennte Statistik der Modi');

assert.equal(new Set(GRAMMAR_RULES.map(r => r.id)).size, GRAMMAR_RULES.length, 'Eindeutige Grammatik-Regeln');
for (const r of GRAMMAR_RULES) {
  assert(Object.hasOwn(GRAMMAR_GROUPS, r.group), `${r.id}: Grammatik-Gruppe`);
  for (const field of ['label', 'kana', 'role', 'formula', 'explain', 'remember', 'question', 'caution']) assert(r[field]?.trim(), `${r.id}: ${field} fehlt`);
  assert.equal(r.example.length, 2, `${r.id}: Romaji-Beispiel und Bedeutung`);
  assert(grammarMatches(r.label.toUpperCase(), r), `${r.id}: Großschreibung`);
  assert(!grammarMatches('', r) && !grammarMatches('keine ahnung', r), `${r.id}: falsche Eingabe`);
}
assert(grammarMatches('ha', grammarRule('wa')), 'Partikel-Schreibweise ha');
assert(grammarMatches('wo', grammarRule('o')), 'Partikel-Schreibweise wo');
assert(grammarMatches('MASENDESHITA', grammarRule('masen-deshita')), 'Verbendung ohne Wortabstand');
assert(!grammarMatches('ni', grammarRule('no')), 'no / ni unterscheiden');
assert(!grammarMatches('ga', grammarRule('wa')), 'wa / ga unterscheiden');
assert(!grammarMatches('ishita', grammarRule('mashita')), 'mashita ist die vollständige Endung');
assert(!grammarMatches('masen', grammarRule('masen-deshita')), 'Vergangenheit der Verneinung unterscheiden');
assert.equal(grammarTopic('unbekannt'), 'all', 'Ungültiges Grammatik-Thema');
assert.deepEqual(formulaQuestions('no-ni').map(q => q.rule), ['no', 'ni'], 'no / ni gezielt wiederholen');
assert.deepEqual(formulaQuestions('wa-ga').map(q => q.rule), ['wa', 'ga'], 'wa / ga gezielt wiederholen');
assert.equal(formulaQuestions('verbs').length, 4, 'Vier höfliche Verbformen');
assert.equal(formulaQuestions('no').length, 1, 'Einzelne Formel wiederholen');
assert.equal(storyGrammarQuestions().length, 0, 'Grammatik-Satzübungen folgen dem echten leeren Lernstand');
const grammarExercises = storyGrammarQuestions('all', sentences);
assert(grammarExercises.length > 100, 'Satzübungen aus dem vorhandenen Inhalt erzeugen');
assert.equal(new Set(grammarExercises.map(q => q.id)).size, grammarExercises.length, 'Eindeutige Lücken-Aufgaben');
for (const q of grammarExercises) {
  assert(grammarRule(q.rule), `${q.id}: Regel fehlt`);
  assert(matchesSentence(q.before + grammarRule(q.rule).label + q.after, q.sentence), `${q.id}: Lücke korrekt rekonstruieren`);
}
assert(storyGrammarQuestions('no-ni', sentences).every(q => ['no', 'ni'].includes(q.rule)), 'Satzübungen nach Thema filtern');
const conjugationFixture = { id: 'fixture', ro: 'kinou benkyou shimashita. mizu o nomimasen deshita.', required: [] };
const conjugations = storyGrammarQuestions('verbs', [conjugationFixture]);
assert.deepEqual(conjugations.map(q => q.rule), ['mashita', 'masen-deshita'], 'Längste Endung und mehrere Verben erkennen');
assert.equal(conjugations[0].before, 'kinou benkyou shi', 'shi bleibt als Verb-Stamm stehen');
assert.equal(storyGrammarQuestions('particles', [{ id: 'word', ro: 'kawakami san no kaban desu.', required: [] }]).filter(q => ['wa', 'ka'].includes(q.rule)).length, 0, 'Partikeln innerhalb von Wörtern nicht abfragen');
assert.equal(storyGrammarQuestions('ni', [{ id: 'choice', ro: 'koohii ni shimasu.', required: [] }]).length, 0, 'Spezialmuster ni shimasu gehört nicht zur Grundregel');
const mergedGrammar = merge({ ...state, quiz: { [grammarKey('no')]: { mac: { r: 1, w: 2, t: 1 } } } }, { ...state, quiz: { [grammarKey('no')]: { phone: { r: 3, w: 1, t: 2 } } } });
assert.deepEqual(Object.keys(mergedGrammar.quiz[grammarKey('no')]).sort(), ['mac', 'phone'], 'Grammatikprofil wird zwischen Geräten zusammengeführt');

// Lessons cover the story grammar and work without any reading prerequisites.
assert.equal(new Set(GRAMMAR_LESSONS.map(l => l.id)).size, GRAMMAR_LESSONS.length, 'Eindeutige Lektions-IDs');
for (const lesson of GRAMMAR_LESSONS) {
  assert(/^[\w-]+$/.test(lesson.id), `${lesson.id}: stabile Route`);
  assert(LESSON_UNITS[lesson.unit], `${lesson.id}: Lernbereich`);
  for (const field of ['title', 'goal', 'formula', 'caution']) assert(lesson[field]?.trim(), `${lesson.id}: ${field} fehlt`);
  assert.equal(lesson.explain.length, 2, `${lesson.id}: Erklärung und Aufbau`);
  assert(lesson.explain.every(s => s.trim()), `${lesson.id}: leere Erklärung`);
  assert.equal(lesson.examples.length, 2, `${lesson.id}: zwei erklärte Beispiele`);
  assert(!lesson.examples.some(ex => ex.marked === lesson.transfer.marked), `${lesson.id}: neuer Transfersatz`);
  for (const ex of [...lesson.examples, lesson.transfer]) {
    assert(ex.jp && ex.de && ex.marked, `${lesson.id}: vollständiges Beispiel`);
    assert.equal([...ex.marked.matchAll(/\[/g)].length, 1, `${lesson.id}: genau ein Lernziel`);
    assert(!/[\[\]一-龯㐀-䶿]/.test(lessonExample(ex).ro), `${lesson.id}: lesbare Romaji`);
  }
  assert.equal(lesson.check.choices.length, 3, `${lesson.id}: drei Verständnisantworten`);
  assert.equal(new Set(lesson.check.choices).size, 3, `${lesson.id}: verschiedene Verständnisantworten`);
  assert(lesson.check.choices.includes(lesson.check.answer), `${lesson.id}: korrekte Auswahl vorhanden`);
  const tasks = lessonQuestions(lesson.id);
  assert.deepEqual(tasks.map(q => q.kind), ['choice', 'gap', 'gap', 'build'], `${lesson.id}: eigener vollständiger Test`);
  for (const q of tasks) {
    assert(matchesLessonAnswer(q.kind === 'build' ? q.ro : q.answer, q, lesson), `${lesson.id}/${q.id}: Musterlösung akzeptieren`);
    assert(!matchesLessonAnswer('', q, lesson), `${lesson.id}/${q.id}: leere Antwort ablehnen`);
    assert(!matchesLessonAnswer('keine ahnung', q, lesson), `${lesson.id}/${q.id}: falsche Antwort ablehnen`);
    if (q.kind !== 'choice') {
      assert(matchesLessonAnswer((q.kind === 'build' ? q.ro : q.answer).toUpperCase().replaceAll(' ', ''), q, lesson), `${lesson.id}/${q.id}: Großschreibung und Abstände`);
      assert(!matchesLessonAnswer((q.kind === 'build' ? q.ro : q.answer) + ' extra', q, lesson), `${lesson.id}/${q.id}: Zusatzwörter nicht ignorieren`);
    } else for (const wrong of q.choices.filter(x => x !== q.answer)) assert(!matchesLessonAnswer(wrong, q, lesson), `${lesson.id}: falsche Auswahl`);
  }
  assert(lesson.stories.every(id => STORIES.some(s => s.id === id)), `${lesson.id}: gültige Geschichtenverweise`);
}
for (const s of allStories()) if (parseStory(s.text).some(b => b.t === 'tip')) assert(lessonsForStory(s.id).length, `${s.id}: Grammatik als Lektion zugänglich`);
assert.deepEqual(lessonQuestions('unknown'), [], 'Unbekannte Lektion liefert keine Aufgaben');
assert(filterLessons('Erlaubnis').some(l => l.id === 'permission'), 'Lektion nach Lernziel finden');
assert(filterLessons('', 'te').every(l => l.unit === 'te'), 'Lernbereich filtern');
const destination = grammarLesson('destination'), destinationTasks = lessonQuestions(destination.id);
assert(matchesLessonAnswer('e', destinationTasks[1], destination), 'Bewegungsziel auch mit e');
assert(matchesLessonAnswer(destinationTasks[3].ro.replace(' ni ', ' e '), destinationTasks[3], destination), 'Gültige alternative Zielmarkierung im Satz');
const oldSections = structuredClone(state.sections);
const lessonResults = lessonQuestions('desu').map(q => ({ id: q.id, correct: true, hinted: false }));
try {
  delete state.sections[lessonKey('desu')];
  assert(!finishLessonTest('desu', lessonResults.slice(0, 1)).full, 'Einzelne Fehlerwiederholung ist kein vollständiger Test');
  assert(!lessonProgress('desu').passed, 'Teiltest schaltet keine Lektion auf bestanden');
  assert(!finishLessonTest('desu', lessonResults, { retry: true }).full, 'Auch eine Wiederholung aller Fehler ersetzt keinen neuen kompletten Test');
  assert(!lessonProgress('desu').passed, 'Fehlerwiederholung erhält ihren eigenen Status');
  assert(!finishLessonTest('desu', lessonResults.map(r => ({ ...r, hinted: true }))).passed, 'Lösungen mit Hilfe reichen nicht zum Bestehen');
  assert(finishLessonTest('desu', lessonResults.map((r, i) => ({ ...r, correct: i !== 0 }))).passed, 'Drei von vier ohne Hilfe bestehen');
  finishLessonTest('desu', lessonResults);
  assert.equal(lessonProgress('desu').best, 100, 'Bestwert nach komplettem Test');
  finishLessonTest('desu', lessonResults.map(r => ({ ...r, correct: false })));
  assert.equal(lessonProgress('desu').best, 100, 'Bestwert bleibt bei späteren Fehlern erhalten');
  assert(lessonProgress('desu').passed, 'Bestandene Lektion bleibt bestanden');
  assert(filterLessons('', 'all', 'passed').some(l => l.id === 'desu'), 'Bestandene Lektionen filtern');
  assert(!filterLessons('', 'all', 'open').some(l => l.id === 'desu'), 'Offene Lektionen filtern');
} finally { state.sections = oldSections; }
const lessonSync = merge({ sections: { [lessonKey('desu')]: { learned: true, best: 50, passed: false } } }, { sections: { [lessonKey('desu')]: { learned: false, best: 100, passed: true } } });
assert.deepEqual(lessonSync.sections[lessonKey('desu')], { learned: true, best: 100, passed: true }, 'Lektionsfortschritt und Bestwerte synchronisieren');

const worker = await readFile(new URL('sw.js', root), 'utf8');
const context = { self: { addEventListener() {} } };
vm.runInNewContext(`${worker}\nglobalThis.assets = CORE;`, context);
const assets = new Set(context.assets);
for (const path of assets) await access(new URL(path, root));
// Jedes statisch importierte Modul muss auch beim ersten Offline-Start vorhanden sein.
const visited = new Set();
async function checkModule(url) {
  const path = './' + fileURLToPath(url).slice(fileURLToPath(root).length);
  if (visited.has(path)) return;
  visited.add(path);
  assert(assets.has(path), `Offline-Cache fehlt: ${path}`);
  const source = await readFile(url, 'utf8');
  for (const m of source.matchAll(/\b(?:import|export)\s+(?:[^;]*?\s+from\s+)?['"]([^'"]+)['"]/g)) {
    if (m[1].startsWith('.')) await checkModule(new URL(m[1], url));
  }
}
await checkModule(new URL('js/app.js', root));
console.log(`OK: ${STORIES.length} Geschichten, ${WORDS.length} Wörter, Kapitelsets, ${sentences.length} Satzaufgaben, ${GRAMMAR_LESSONS.length} Grammatik-Lektionen mit ${GRAMMAR_LESSONS.flatMap(l => lessonQuestions(l.id)).length} Testaufgaben, ${GRAMMAR_RULES.length} Grammatik-Regeln, ${grammarExercises.length} Grammatik-Lücken, Lernstand, Romaji, Sync und ${visited.size} Offline-Module geprüft.`);
