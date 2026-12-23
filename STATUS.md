# trischach — Status (Stand: 2026-12-23)

Kurze Ist-Seite des Repos `bumblei3/trischach`. Wie es dazu kam (Ursachen,
Messungen, Verifikation jeder Runde): [`docs/HISTORY.md`](docs/HISTORY.md).

**Regel für diese Datei:** Sie bleibt eine Bildschirmseite. Wer eine Runde
abschließt, aktualisiert hier Tabelle und betroffene Zeile und schreibt den
ausführlichen Absatz oben in `docs/HISTORY.md`.

## Gesundheit

| Gate       | Befehl                        | Ergebnis                                     | Gemessen          |
| ---------- | ----------------------------- | -------------------------------------------- | ----------------- |
| Typecheck  | `npm run typecheck`           | grün                                         | lokal, 2026-12-23 |
| Lint       | `npm run lint`                | grün                                         | lokal, 2026-12-23 |
| Unit-Tests | `npm test`                    | **1052/1052** (79 Files)                     | lokal, 2026-12-23 |
| E2E        | `npm run test:e2e`            | **99/99**                                    | lokal, 2026-12-23 |
| Coverage   | `npm test -- --coverage`      | 99,85 % Stmts / 92,84 % Branch               | lokal, 2026-12-10 |
| Build      | `npm run build`               | grün; main.js 24,8 KB                        | gzip, 2026-12-23  |
| CI         | CI / CD auf `main`            | grün inkl. E2E, CodeQL, Deploy               | v1.23.0           |
| Sprache    | `node scripts/i18n-sweep.mjs` | 0 deutsche Texte auf Englisch (25 Ansichten) | lokal und live    |

**Node 26 verwenden** (`engines: >=26 <27`), so läuft auch die CI.

## Release-Linie

| Version     | Inhalt                                                | Stand                   |
| ----------- | ----------------------------------------------------- | ----------------------- |
| v1.22.1     | Zurück zur Partie, Export und Laden repariert         | 2026-12-23              |
| **v1.23.0** | Ab hier spielen, Wiederholung und Automatik repariert | **2026-12-23, aktuell** |

## Engine — geparkt

- Stärke: so stark wie _ein_ depth1-Gegner, nicht stärker. 35,0 % gegen
  depth1 bei drei Fraktionen (fair wären 33 %), n=20, Spread 0,0 pp, Buch aus.
- Ursache belegt: `minimax()` ist ein **Maximax** (Gegner-Knoten maximieren
  die eigene Bewertung). Die paranoide Variante (Gegner minimieren) ist
  gemessen schlechter: 17,5 % gegen depth1. Im 3-Parteien-Kingmaker-Spiel
  ist keine der beiden Annahmen richtig.
- Alle übrigen Hebel gemessen flach oder negativ (Maxⁿ, NNUE, TD(λ),
  Tablebases, Post-Elim-Minimax, Persönlichkeiten). Tabelle in der Historie.
- Bench ist wall-clock-budgetiert: Zahlen gegen `random` sind Rauschen,
  nur depth1 ist stabil. Einzelläufe sind keine Evidenz (`--repeats=N`).

## Offene Punkte

- **Playtest:** Es gibt keine Daten von echten Spielern. Der Feedback-Kanal
  (Statistik → Feedback, Problem melden) existiert, ist aber ungenutzt.
- **Start-JS +3,7 KB** seit Stufe 4 (zweisprachige Texte am Brett-Chunk).
  Rückholbar, indem die englischen Texte erst bei Bedarf geladen werden.
  Bei dieser Größe bewusst nicht gemacht.
- **Schwierigkeitsstufen:** Die KI-Tiefe wirkt kaum. Ein Versuch mit
  absichtlichen Fehlern trennte die Stufen nicht messbar (Historie, 2026-12-22).
  Auch ein Matt-Schutz allein bringt zu wenig. Für Anfänger gibt es stattdessen
  „Leichter Einstieg“ (Historie, 2026-12-23).
- **Engine:** Eine Suche, die zum Kingmaker-Spiel passt (etwa Maxⁿ mit
  besserer Eval), ist der einzige offene Hebel. Ohne neue Idee nicht anfassen.

## Erledigt (jüngste Runden)

- 2026-12-23: v1.23.0 veröffentlicht.
- 2026-12-23: Zufallstest im Browser, Wiederholung und Automatik repariert.
- 2026-12-23: v1.22.1 veröffentlicht.
- 2026-12-23: Zurück zur Partie, Export und Laden repariert.
- 2026-12-23: v1.22.0 veröffentlicht.
- 2026-12-23: `ai-core.ts` in Teile aufgeteilt.
- 2026-12-23: Weiterspielen nach dem Neuladen.
- 2026-12-23: v1.21.2 veröffentlicht.
- 2026-12-23: Rückgängig nimmt eine Umwandlung ganz zurück.
- 2026-12-23: v1.21.1 veröffentlicht.
- 2026-12-23: Letzter Ausweg hält länger, kein falsches Remis nach Rückgängig.
- 2026-12-23: v1.21.0 veröffentlicht.
- 2026-12-23: Puzzles in drei Stufen, freitags ein schweres Tagespuzzle.
- 2026-12-23: Letzter Ausweg, nach dem Matt zurück zur entscheidenden Stelle.
- 2026-12-23: v1.20.0 veröffentlicht.
- 2026-12-23: `main.ts` weiter aufgeteilt (1770 statt 2567 Zeilen), Figurenmenü repariert.
- 2026-12-23: Kampffenster wegklickbar, „Leichter Einstieg“ läuft langsam aus.
- 2026-12-23: Matt-Puzzles: Gegner antwortet selbst, alle richtigen Züge zählen.
- 2026-12-23: v1.19.0 veröffentlicht.
- 2026-12-23: Verlauf markiert Felder, Brett am Handy ruhig, KI-Tiefe umbenannt.
- 2026-12-23: „Leichter Einstieg“, die KI setzt anfangs nicht matt.
- 2026-12-23: Partie gegen die KI aus `main.ts` nach `js/solo-game.ts` gezogen.
- 2026-12-23: Brett dreht sich auch bei früher gewählter Fraktion.
- 2026-12-23: v1.18.0 veröffentlicht.
- 2026-12-23: Rückgängig gegen die KI, Meldung beim Ausscheiden, Brett dreht sich mit.
- 2026-12-23: KI wandelt Bauern nicht mehr sofort um (#254 zurückgenommen).
- 2026-12-22: v1.17.0 veröffentlicht.
- 2026-12-22: Matt-Warnung, gefährliche Zielfelder sind gestrichelt.
- 2026-12-22: v1.16.0 veröffentlicht.
- 2026-12-22: Toter Code entfernt, der Compiler meldet jetzt Ungenutztes.
- 2026-12-22: Übersehenes Matt behoben, KI zählt Bauern bis zum nächsten Rand.
- 2026-12-22: v1.15.0 veröffentlicht.
- 2026-12-22: Bauern wandeln sich am ganzen Brettrand um.
- 2026-12-22: Ruhigeres Brett, heller Modus, Partieende richtig angezeigt.
- 2026-12-22: v1.14.0 veröffentlicht.
- 2026-12-22: Schonfrist, in den ersten zwei Runden kein Schach.
- 2026-12-22: Spielstart gegen die KI als Knöpfe, klarere Hinweise, Kampfleiste oben.
- 2026-12-22: v1.13.0 veröffentlicht.
- 2026-12-22: Startspieler wechselt mit jeder Partie.
- 2026-12-22: Wiedergabe zeigt exakt die gespielte Partie, Balken gedrittelt.
- 2026-12-22: Aufstellung für alle gleich, Eröffnungsbuch entfernt.
- 2026-12-22: v1.12.0 veröffentlicht.
- 2026-12-22: Brett und Knöpfe passen ohne Scrollen, Umwandlung für alle gleich.
- 2026-12-22: CI installiert den Browser in Sekunden statt Minuten, Cache verkleinert.
- 2026-12-22: v1.11.0 veröffentlicht.
- 2026-12-22: Toten Code und Push-Attrappen entfernt.
- 2026-12-22: Matt-Regel geklärt, der König darf nicht mehr in den eigenen Tod ziehen.
- 2026-12-22: Züge gleiten, Linie für den letzten Zug, Kampfleiste statt Fenster.
- 2026-12-22: Solo-Gegner kennt den Partieverlauf, weniger Hin- und Herziehen.
- 2026-12-22: v1.10.1 veröffentlicht.
- 2026-12-22: Lernlauf entfernt, er erreichte den Solo-Gegner nie.
- 2026-12-22: Solo-Gegner bleibt im Endspiel nicht mehr stehen (Suche ohne Zug).
- 2026-12-22: NNUE-Code entfernt (vom Spiel nie genutzt).
- 2026-12-22: Statistik und Feedback nach `js/stats-feedback.ts` gezogen.
- 2026-12-22: Replay-Steuerung nach `js/replay-controls.ts` gezogen.
- 2026-12-22: Lernlauf speichert nach jeder Partie, Fortsetzen ist wiederholbar.
- 2026-12-22: Auto-Battle-Lernen (zwei Kopien → eine) und Buch-Tab ausgelagert.
- 2026-12-22: Puzzle-Modus aus `main.ts` nach `js/puzzle-mode.ts` gezogen.
- 2026-12-22: Dependabot-Konfiguration repariert (#218), Altlasten entfernt.
- 2026-12-10: v1.10.0 getaggt; base3 nachgezogen. STATUS auf eine Seite,
  Historie nach `docs/HISTORY.md`.
- 2026-12-10: i18n Stufe 4 — Menüs, Tutorial, Puzzles, Analyse und
  Brett-Beschriftungen zweisprachig; Sweep-Skript (191 → 0).
- 2026-12-08: i18n Stufen 1–3, Matt-Brett per Tastatur/Maus,
  Lazy-Book-Guard, deterministische Engine-Tests, Tagespuzzle-E2E.

## Nächster sinnvoller Schritt

Der Playtest. Die Engine ist geparkt, die Tests sind breit, die Oberfläche
ist zweisprachig. Was fehlt, sind Daten von echten Spielern.
