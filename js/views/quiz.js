// Test alter Vokabeln: gewichtete Zufallsauswahl aus allem, was du schon gelernt hast.
// Unabhängig vom Anki-Zeitplan – beeinflusst nur die eigene Test-Statistik.
import { state, save, bump, quizRecord, quizStats } from '../store.js';
import { vocabItems, customItems } from '../cards.js';
import { speak } from '../speech.js';
import { renderWordAnswer, wordSolutionHtml } from '../word-quiz.js';
import { header, esc, $, go } from '../ui.js';

const SIZES = [['10', '10'], ['20', '20'], ['50', '50'], ['0', '∞']];
const quizKey = item => `${item.key}:jd`;

// Alle Vokabeln, die schon mindestens einmal in der täglichen Wiederholung dran waren
export function learnedPool() {
  return [...vocabItems(), ...customItems()].filter(i => state.srs[`${i.key}:jd`]);
}

// Je schlechter du ein Wort kannst, desto öfter kommt es dran
function weight(item, now) {
  const s = quizStats(quizKey(item));
  const err = (s.w + 0.5) / (s.n + 1.5);              // Fehlerquote (ungetestet ≈ 0,33)
  const c = state.srs[`${item.key}:jd`];
  const srsWeak = c ? Math.min(1, (c.l || 0) * 0.25 + Math.max(0, 2.5 - (c.e ?? 2.5))) : 0;
  const young = c && c.i < 7 ? 0.3 : 0;                // frisch gelernt = noch wackelig
  const mins = s.t ? (now - s.t) / 60000 : Infinity;
  const recency = Math.min(1, Math.max(0.03, mins / 60)); // gerade erst gefragt -> seltener
  return (0.15 + err * 2 + srsWeak + young) * recency;
}

function pick(items, exclude) {
  const now = Date.now();
  const list = items.filter(item => !exclude.has(item.key));
  const pool = list.length ? list : items;
  const ws = pool.map(item => weight(item, now));
  let x = Math.random() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { x -= ws[i]; if (x <= 0) return pool[i]; }
  return pool[pool.length - 1];
}

export function renderStart(root) {
  const pool = learnedPool();
  const stats = pool.map(item => ({ item, s: quizStats(quizKey(item)) }));
  const weakest = stats
    .filter(x => x.s.n >= 2 && x.s.w > 0)
    .sort((a, b) => b.s.w / b.s.n - a.s.w / a.s.n || b.s.w - a.s.w)
    .slice(0, 8);
  const tested = stats.filter(({ s }) => s.n).length;
  let size = '20';

  root.innerHTML = `
    ${header('Alte Vokabeln testen', '#/vocab')}
    <main class="page">
      <div class="row-btns"><a class="btn primary" href="#/quiz" aria-current="page">🎯 Wörtertest</a><a class="btn" href="#/sentences">✍️ Satztest</a></div>
      <section class="card">
        <div class="card-title">🎯 Test-Modus</div>
        <p>Tippe zu jeder japanischen Schreibung die Lesung in Rōmaji und die deutsche Bedeutung ein. Wörter, die du oft falsch hast, kommen häufiger dran.</p>
        <p class="muted small-note">Läuft unabhängig von der täglichen Wiederholung und verschiebt dort nichts. ${tested ? `Bisher getestet: ${tested} Wörter.` : ''}</p>
      </section>
      ${!pool.length ? `
        <section class="card"><p>Lerne zuerst eine Vokabel in der täglichen Wiederholung.</p>
        <a class="btn primary wide" href="#/review/vocab,custom">Vokabeln lernen</a></section>` : `
      <section class="card">
        <div class="sub-title">Anzahl</div>
        <div class="seg small" id="size">${SIZES.map(([k, n]) => `<a href="#" data-v="${k}" class="${k === size ? 'on' : ''}">${n}</a>`).join('')}</div>
        <button class="btn primary big" id="start" style="margin-top:14px">Test starten</button>
      </section>`}
      ${weakest.length ? `
      <section class="card">
        <div class="card-title">Deine Wackelkandidaten</div>
        <ul class="words">${weakest.map(({ item, s }) => `
          <li class="word"><div class="w-jp"><span class="jp w">${esc(item.w)}</span></div>
          <div class="w-de">${esc(item.de)}</div>
          <div class="w-side"><span class="st st-learning">${Math.round((s.w / s.n) * 100)} % falsch</span></div></li>`).join('')}
        </ul>
        <a class="btn wide" href="#/quiz/run?n=20&keys=${encodeURIComponent(weakest.map(x => x.item.key).join('|'))}">Nur diese üben</a>
      </section>` : ''}
    </main>`;

  const sizes = $('#size', root);
  if (!sizes) return;
  sizes.onclick = e => {
    const a = e.target.closest('[data-v]');
    if (!a) return;
    e.preventDefault();
    size = a.dataset.v;
    sizes.querySelectorAll('a').forEach(x => x.classList.toggle('on', x === a));
  };
  $('#start', root).onclick = () => go(`#/quiz/run?n=${size}`);
}

export function renderRun(root, _, q) {
  const keys = q.keys ? new Set(q.keys.split('|')) : null;
  const pool = learnedPool().filter(i => !keys || keys.has(i.key));
  if (!pool.length) return go('#/quiz');
  const total = +q.n || 0; // 0 = endlos
  const recent = [];       // zuletzt gefragte Wörter nicht direkt wiederholen
  const retry = [];        // falsche Wörter kommen nach ein paar Karten nochmal
  const results = [];
  let cur = null, asked = 0;
  const exit = '#/quiz';

  root.innerHTML = `
    <header class="top session">
      <a class="back" href="${exit}" aria-label="Beenden">✕</a>
      <h1>Wörtertest</h1>
      <span class="score" id="score"></span>
    </header>
    <main class="page review">
      <div class="qz-card card">
        <div class="kind" id="kind"></div>
        <div class="q-word"></div>
        <div class="q-fb" aria-live="polite"></div>
      </div>
      <div class="answer-bar" hidden><button class="btn primary big qz-next" type="button">Weiter <small>Enter</small></button></div>
    </main>`;
  const word = $('.q-word', root), feedback = $('.q-fb', root), nextBar = $('.answer-bar', root);
  const kind = $('#kind', root), score = $('#score', root), nextButton = $('.qz-next', root);

  function updateScore() {
    const right = results.filter(r => r.ok).length;
    score.innerHTML = `${total ? `${asked}/${total} · ` : `${asked} · `}<span class="ok">${right}</span>/${results.length}`;
  }

  function next() {
    if (total && asked >= total && !retry.length) return finish();
    const due = retry.findIndex(r => r.at <= asked);
    const isRetry = due >= 0 || !!(total && asked >= total);
    cur = isRetry ? retry.splice(Math.max(0, due), 1)[0].item : pick(pool, new Set(recent));
    if (!isRetry) asked++;
    recent.push(cur.key);
    if (recent.length > Math.min(5, Math.floor(pool.length / 2))) recent.shift();

    const s = quizStats(quizKey(cur));
    kind.textContent = isRetry ? 'Nochmal' : s.n ? `${Math.round((s.r / s.n) * 100)} % gewusst · ${Math.round(s.n)}× getestet` : 'Erstes Mal im Test';
    feedback.innerHTML = '';
    nextBar.hidden = true;
    window.scrollTo(0, 0);
    renderWordAnswer(word, cur, ok => answer(ok, isRetry));
    updateScore();
  }

  function answer(ok, isRetry) {
    if (!isRetry) {
      quizRecord(quizKey(cur), Number(ok));
      results.push({ item: cur, ok });
      bump('x');
      save();
      if (!ok) retry.push({ item: cur, at: asked + 3 });
    }
    feedback.innerHTML = `<div class="fb-head ${ok ? 'ok' : 'bad'}">${ok ? '✓ Richtig!' : isRetry ? '✗ Noch nicht gewusst' : '✗ Nicht ganz – kommt gleich nochmal'}</div>${wordSolutionHtml(cur)}`;
    if (state.settings.autoSpeak) speak(cur.k);
    updateScore();
    nextBar.hidden = false;
    nextButton.focus({ preventScroll: true });
  }

  nextButton.onclick = next;
  // Endlos-Modus: ✕ zeigt erst die Auswertung
  $('header .back', root).addEventListener('click', e => {
    if (!total && results.length && cur) { e.preventDefault(); finish(); }
  });
  const onKey = e => {
    if (!cur || nextBar.hidden || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.repeat) return;
    if (e.target.closest?.('input, textarea')) return;
    if (e.key === 'r') speak(cur.k);
    else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button, summary, a')) { e.preventDefault(); next(); }
  };
  document.addEventListener('keydown', onKey);

  function finish() {
    cur = null;
    const right = results.filter(r => r.ok).length;
    const pct = results.length ? Math.round((right / results.length) * 100) : 0;
    const missed = [...new Map(results.filter(r => !r.ok).map(r => [r.item.key, r.item])).values()];
    score.innerHTML = '';
    root.querySelector('.review').innerHTML = `
      <div class="card result">
        <div class="pct ${pct >= 90 ? 'ok' : pct >= 70 ? 'warn' : 'bad'}">${pct}%</div>
        <h2>${pct >= 90 ? 'すごい！' : pct >= 70 ? 'Gut dabei!' : 'Dranbleiben!'}</h2>
        <p class="muted">${results.length} Wörter getestet</p>
        ${missed.length ? `<div class="sub-title">Noch wackelig</div>
          <ul class="words">${missed.map(item => `<li class="word"><div class="w-jp"><span class="jp w">${esc(item.w)}</span><span class="ro">${esc(item.ro)}</span></div><div class="w-de">${esc(item.de)}</div><div class="w-side"></div></li>`).join('')}</ul>` : ''}
        <div class="row-btns col">
          ${missed.length ? `<a class="btn primary" href="#/quiz/run?n=${missed.length * 2}&keys=${encodeURIComponent(missed.map(item => item.key).join('|'))}">Nur die Fehler üben</a>` : ''}
          <button class="btn ${missed.length ? '' : 'primary'}" id="again">Neue Runde</button>
          <a class="btn ghost" href="${exit}">Fertig</a>
        </div>
      </div>`;
    $('#again', root).onclick = () => go(`#/quiz/run?n=${total || 20}`);
  }

  next();
  return () => {
    document.removeEventListener('keydown', onKey);
  };
}
