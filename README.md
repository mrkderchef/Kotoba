# Kotoba 言葉 – Japanisch lernen

Private Lern-App (PWA) für iPhone und Mac. Keine Abhängigkeiten, kein Build-Schritt – reine HTML/CSS/JS-Dateien.

## Was drin ist

### 📖 Lesen (Hauptmodus)

Geschichten über Allgemeinwissen – Philosophie, Geschichte, Natur, Geographie, Weltall – auf Deutsch, mit eingewobenen japanischen Wörtern. Je besser du ein Wort kannst, desto weniger Hilfe bekommt es im Text:

| Stand | Im Text |
|---|---|
| neu / vergessen | 🌊 海 mit Lesung (うみ) und Übersetzung |
| gelernt | 海 mit Lesung |
| sitzt (≥ 3 Wochen) | nur 海 |

- **52 Geschichten** in der Bibliothek (`data/stories/`, eingebunden über `data/stories.js`), ab Geschichte 5 mit echten japanischen Sätzen und kleinen Grammatik-Häppchen (は/です, の, あります, を/ます, ません, ました, か, から).
- **Nach jeder Geschichte ein Mini-Quiz** mit neuen und fälligen Wörtern sowie drei Wissensfragen. Bei jeder Vokabel tippst du zur japanischen Schreibung die Lesung in Rōmaji und die deutsche Bedeutung ein. Die Lösung mit Aussprache und Beispielsatz erscheint nach dem Prüfen. Dasselbe Format gilt für die Wiederholung und Kapitelsets.
- Wörter antippen → Details, Aussprache, alle Fundstellen. Wer beim Lesen ein „gelerntes“ Wort nachschaut, bekommt es heute nochmal in der Wiederholung.
- **Zeichen & Wortbausteine:** In den Wortdetails siehst du jedes Schriftzeichen mit seiner Bedeutung (Kanji) bzw. seiner Rolle als Lautschrift (Kana). Bei ausgewählten Zusammensetzungen kommen Wortbausteine mit Lesung dazu, z. B. 朝 (Morgen) + ご飯 (Mahlzeit) → 朝ご飯 (Frühstück). Unregelmäßige Lesungen und nicht wörtlich übersetzbare Wörter werden erklärt. Auch in Quiz-Auflösungen, Legacy-Vokabeln und aufgedeckten Lernkarten aufklappbar; komplett offline. Zeichenbedeutungen und redaktionell geprüfte Zusammensetzungen stehen in `data/kanji-parts.js`.
- **Wörter → Kapitelsets:** Beliebige Geschichten zu einem benannten Übungsset kombinieren (z. B. Kapitel 15, 16 und 17), speichern, bearbeiten und wiederholt üben. Alle enthaltenen Wörter kommen dran, auch ungelernte; doppelte Wörter nur einmal. Fehler werden in der Runde wiederholt. Sets werden mit synchronisiert und im Backup gesichert; das freie Üben verändert den Wiederholungsplan nicht.

### 🗂️ Legacy

Der bisherige Karteikarten-Modus, unverändert:

| Bereich | Inhalt |
|---|---|
| **Kana** | Hiragana & Katakana in Reihen mit Eselsbrücken, Tests, Schwachstellen. |
| **Vokabeln** | ~360 Alltagswörter, 96 N5-Kanji, eigene Vokabeln. Spaced Repetition wie Anki. |
| **Phrasen** | 12 Situationen, ~150 Sätze, Kultur-Tipps. |

### Allgemein

**Grammatik lernen:** 68 eigenständige Lektionen in sieben Bereichen, von ersten Aussagen über Ortsangaben, Zeit, Verb- und Adjektivformen bis zu Bitten, Erlaubnis, Vergleichen und Alltagssatzmustern. Jede Lektion hat ein Lernziel, einen Bauplan, eine schrittweise Erklärung, zwei japanische Beispiele mit Romaji und Aussprache sowie typische Stolperstellen. Ihr eigener Test enthält eine Verständnisfrage, zwei Lücken und einen neuen Satz zum Bauen oder Tippen (insgesamt 272 Aufgaben). Alle Lektionen sind unabhängig vom Lesefortschritt zugänglich, durchsuchbar und nach Bereich oder Lernstand filterbar. Bestanden ab drei von vier Antworten ohne Hilfe; Hilfen und eingeblendete Lösungen zählen nicht als selbstständig richtig. Fehler lassen sich gezielt wiederholen; ein Teiltest ersetzt keinen vollständigen Test. Gelesene Lektionen, Bestehen und Bestwerte werden über die vorhandene Abschnittsstatistik synchronisiert und im Backup gesichert; Antworten zählen zur Lernaktivität. Grammatik-Häppchen in Geschichten verlinken passende Lektionen. Neue Lektionen stehen in `data/grammar-lessons.js`; Inhalt, Tests und Offline-Cache werden durch `node scripts/check.mjs` geprüft.

Das bisherige **Formelblatt & Lernprofil** bleibt mit wa, ga, no, ni, o, de, ka sowie masu, masen, mashita und masen deshita erreichbar. Die Formelwiederholung und Lückenübungen aus freigeschalteten Story-Sätzen bleiben verfügbar. Direkt im Satztest gibt es weiterhin ein aufklappbares Formelblatt zu den im Satz vorkommenden Grundregeln.

**Satztest:** Die Aufgaben entstehen automatisch aus den japanischen Beispielsätzen, Übersetzungen und Grammatik-Häppchen der Geschichten. Ein Satz wird freigeschaltet, wenn die Geschichte fertig gelesen ist und alle darin markierten Lernwörter mindestens einmal richtig wiederholt wurden (Intervall ≥ 1 Tag; passende Legacy- und eigene Vokabeln zählen mit). Neue Geschichten erweitern den Test automatisch, ohne separate Aufgabenliste. Nach dem Story-Quiz gibt es einen direkten Einstieg; im Satztest kann nach Geschichte gefiltert werden. Übersetzen, mit Wortbausteinen Sätze bilden oder beides gemischt – Antworten werden selbst auf Romaji getippt. Grammatik-Hinweis, Musterlösung, Aussprache, eigene Bewertung anderer gültiger Formulierungen und gezielte Fehlerwiederholung sind enthalten. Die Test-Statistik wird synchronisiert und zählt zur Lernaktivität, unabhängig vom Wiederholungsplan. Auch offline nutzbar.

Streak, Aktivitäts-Heatmap, Sprachausgabe (japanische Systemstimme), Dark Mode, offline nutzbar, Sync per GitHub Gist (inkl. Wortschatz und Lesefortschritt), Backup als JSON.

Im Wörtertest wechselst du mit `Enter` von der Lesung zur Bedeutung, prüfst die Antwort und gehst zur nächsten Aufgabe. `R` liest die aufgelöste Vokabel vor. Bei Wissensfragen wählt `1`–`4` die Antwort. Bei Legacy-Karteikarten deckt die Leertaste die Antwort auf oder bewertet mit „Gut“, `1`–`4` bewertet und `Z` macht die letzte Bewertung rückgängig.

Weitere Geschichten können später als Dateien in `data/stories/` ergänzt und in `data/stories.js` eingebunden werden. Der automatische Geschichten-Generator ist noch nicht implementiert.

## Lokal starten (Mac)

```bash
cd ~/Desktop/japanisch
python3 -m http.server 8000
```
Dann <http://localhost:8000> öffnen.

Inhalte, Quiz-Daten und die Vollständigkeit des Offline-Caches prüfen: `node scripts/check.mjs`.

## Online stellen (nötig fürs iPhone)

Das iPhone braucht eine HTTPS-Adresse. Am einfachsten über **GitHub Pages** (kostenlos):

1. Repository auf GitHub anlegen (z. B. `kotoba`) und diesen Ordner hochladen.
2. Repo → *Settings → Pages* → Source: *Deploy from a branch*, Branch `main`, Ordner `/ (root)`.
3. Nach ~1 Minute läuft die App unter `https://<dein-name>.github.io/kotoba/`.

Alternativ: Ordner per Drag & Drop auf <https://app.netlify.com/drop> ziehen (geht auch mit privatem Repo).

Bei Änderungen an App-Dateien die Cache-Versionsnummer in `sw.js` erhöhen und die Dateien gemeinsam hochladen. Die App übernimmt die neue Version, sobald alle Dateien verfügbar sind.

## Als App installieren

- **iPhone:** URL in Safari öffnen → Teilen → *Zum Home-Bildschirm*.
- **Mac:** URL in Safari öffnen → *Ablage → Zum Dock hinzufügen…* (eigenes Fenster, Icon im Dock/Launchpad).

## Sync zwischen iPhone und Mac

Der Fortschritt wird in einem **privaten (geheimen) GitHub Gist** gespeichert:

1. <https://github.com/settings/tokens/new?scopes=gist&description=Kotoba%20Sync> – Token (classic) nur mit Scope **gist** erstellen.
2. In der App: *Einstellungen → Sync* → Token einfügen. Auf beiden Geräten denselben Token.

Die App findet/erstellt das Gist automatisch. Synchronisiert wird beim Öffnen, nach dem Lernen und beim Schließen. Gleichzeitiges Lernen auf beiden Geräten ist kein Problem: Die Stände werden pro Karte zusammengeführt (neuere Bewertung gewinnt, Statistiken werden pro Gerät addiert).

Der Token liegt nur lokal auf dem Gerät und wird nie mit synchronisiert.

## Struktur

```
index.html, manifest.webmanifest, sw.js   App-Hülle, Installierbarkeit, Offline-Cache
css/app.css                               Design (hell/dunkel)
js/app.js                                 Router
js/store.js                               Zustand, Speichern, Merge für Sync
js/srs.js                                 Spaced-Repetition-Algorithmus
js/cards.js                               Kartenkatalog
js/sync.js                                GitHub-Gist-Sync
js/romaji.js                              Kana ⇄ Romaji
js/stories.js                             Geschichten: Text-Parser, Hilfestufen, Wortschatz
js/views/read.js                          Lesen, Quiz, Wiederholung, Wörterliste
js/views/                                 Weitere Seiten (Legacy: Kana, Vokabeln, Phrasen …; Einstellungen)
data/stories.js, data/stories/            Geschichten-Bibliothek (Syntax in data/stories.js)
data/words.js                             Wortschatz für den Lesemodus
data/                                     Legacy-Inhalte (Kana, Vokabeln, Kanji, Phrasen)
```

Neue Vokabeln/Phrasen dauerhaft hinzufügen: einfach in `data/vocab.js` bzw. `data/phrases.js` ergänzen (Romaji werden automatisch erzeugt). Bestehende Einträge nicht umsortieren – Phrasen werden über ihre Position identifiziert.

## Tägliche Erinnerung (Push auf dem iPhone)

Ein GitHub-Actions-Job (`.github/workflows/reminder.yml`, stündlich) liest den Fortschritt aus dem Sync-Gist und schickt eine Push-Nachricht – nur wenn du bis zur gewählten Uhrzeit noch nicht gelernt hast.

Einmalig einrichten: Repo → *Settings → Secrets and variables → Actions* → zwei Secrets anlegen:
- `GIST_TOKEN` – derselbe Token wie für den Sync (Scope `gist`)
- `VAPID_PRIVATE_KEY` – privater Schlüssel aus `.secrets/VAPID_PRIVATE_KEY.txt` (liegt nur lokal, nicht im Repo)

Dann in der App (vom Home-Bildschirm geöffnet, iOS 16.4+): *Einstellungen → Tägliche Erinnerung* einschalten.
Testen: Repo → *Actions → Lern-Erinnerung → Run workflow* schickt sofort eine Nachricht an alle Geräte.
