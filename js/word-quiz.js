import { toHiragana, toRomaji } from './romaji.js';
import { $, esc, speakBtn } from './ui.js';
import { wordPartsHtml } from './word-parts.js';

function normalizeReading(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[’ʼ]/g, "'").replace(/[\s・-]/gu, '')
    .replace(/[āâ]/g, 'aa').replace(/[īî]/g, 'ii').replace(/[ūû]/g, 'uu')
    .replace(/[ēê]/g, 'ee').replace(/[ōô]/g, 'ou').replace(/oo/g, 'ou');
}

export function matchesWordReading(input, solution) {
  const answer = normalizeReading(input);
  if (!/^[a-z0-9']+$/.test(answer) || !/[a-z]/.test(answer)) return false;
  const expected = normalizeReading(solution);
  return answer === expected || normalizeReading(toRomaji(toHiragana(answer))) === expected;
}

function normalizeMeaning(value) {
  return value.normalize('NFKC').toLowerCase().trim()
    .replace(/^[„“"‚‘']+|[.!?…„“”"‚‘’']+$/gu, '').trim()
    .replace(/\s+/g, ' ')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
}

export function matchesWordMeaning(input, solution) {
  const answer = normalizeMeaning(input);
  if (!answer) return false;
  const gloss = solution.replace(/\s*\([^()]*\)/g, '');
  const meanings = gloss.replace(/(\p{L}+)\/(in|innen|r|e|n|er)\b/gu, '$1; $1$2')
    .split(/\s*[,;/]\s*/u);
  const withoutArticle = answer.replace(/^(?:der|die|das|ein|eine) /, '');
  return [solution, gloss, ...meanings].some(meaning => {
    const expected = normalizeMeaning(meaning);
    return !!expected && (answer === expected || withoutArticle === expected);
  });
}

export function wordSolutionHtml(item) {
  return `<div class="wc">
    ${item.e ? `<span class="wc-e">${esc(item.e)}</span>` : ''}
    <div class="wc-main">
      <div class="wc-jp jp" lang="ja">${esc(item.w)}${item.w !== item.k ? ` <span class="wc-k">${esc(item.k)}</span>` : ''}</div>
      <div class="ro">${esc(item.ro)}</div>
      <div class="wc-de">${esc(item.de)}</div>
      ${item.note ? `<div class="note">${esc(item.note)}</div>` : ''}
    </div>
    ${speakBtn(item.k)}
  </div>${wordPartsHtml(item, { collapsible: true })}`;
}

export function renderWordAnswer(host, item, onAnswer) {
  host.innerHTML = `
    <div class="q-jp jp" lang="ja">${esc(item.w)}</div>
    <form class="form word-answer" autocomplete="off">
      <label>Lesung (Rōmaji)
        <input name="reading" lang="ja-Latn" type="text" required enterkeyhint="next" autocapitalize="none" autocorrect="off" spellcheck="false">
        <small data-result="reading" hidden></small>
      </label>
      <label>Deutsche Bedeutung
        <input name="meaning" lang="de" type="text" required enterkeyhint="done" autocapitalize="none" autocorrect="off" spellcheck="false">
        <small data-result="meaning" hidden></small>
      </label>
      <div class="row-btns word-answer-actions">
        <button class="btn primary" type="submit">Prüfen</button>
        <button class="btn ghost" type="submit" formnovalidate>Weiß ich nicht</button>
      </div>
    </form>`;
  const form = $('form', host);
  const reading = form.elements.namedItem('reading');
  const meaning = form.elements.namedItem('meaning');

  reading.onkeydown = e => {
    if (e.key !== 'Enter' || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) meaning.focus();
  };
  form.onsubmit = e => {
    e.preventDefault();
    if (reading.readOnly) return;
    const readingOk = matchesWordReading(reading.value, item.ro);
    const meaningOk = matchesWordMeaning(meaning.value, item.de);
    for (const [input, ok] of [[reading, readingOk], [meaning, meaningOk]]) {
      input.readOnly = true;
      input.dataset.correct = ok;
      const feedback = $(`[data-result="${input.name}"]`, form);
      feedback.className = ok ? 'ok' : 'bad';
      feedback.textContent = ok ? '✓ Richtig' : input.value.trim() ? '✗ Falsch' : '– Offen';
      feedback.hidden = false;
    }
    $('.word-answer-actions', form).hidden = true;
    onAnswer(readingOk && meaningOk);
  };
  reading.focus({ preventScroll: true });
}
