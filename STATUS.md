# trischach — Status (Stand: 2026-12-28)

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
| Unit-Tests | `npm test`                    | **1072/1072** (80 Files)                     | lokal, 2026-12-23 |
| E2E        | `npm run test:e2e`            | **100** grün, 2 übersprungen                 | lokal, 2026-12-23 |
| Coverage   | `npm test -- --coverage`      | 92,0 % Stmts / 87,4 % Branch                 | lokal, 2026-12-23 |
| Build      | `npm run build`               | grün; main.js 25,0 KB                        | gzip, 2026-12-23  |
| CI         | CI / CD auf `main`            | grün inkl. E2E, CodeQL, Deploy               | v1.24.0           |
| Sprache    | `node scripts/i18n-sweep.mjs` | 0 deutsche Texte auf Englisch (25 Ansichten) | lokal und live    |

**Node 26 verwenden** (`engines: >=26 <27`), so läuft auch die CI.

## Release-Linie

| Version     | Inhalt                                                | Stand                   |
| ----------- | ----------------------------------------------------- | ----------------------- |
| v1.23.0     | Ab hier spielen, Wiederholung und Automatik repariert | 2026-12-23              |
| **v1.24.0** | Neue Duell-Regel, Zeichen „!“ und „✕“ auf dem Brett   | **2026-12-28, aktuell** |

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

- 2026-12-28: v1.24.0 veröffentlicht.
- 2026-12-23: Zeichen „!“ und „✕“ für bedrohte Figuren im Duell und verlorene Kämpfe.
- 2026-12-23: Duell-Regel, die unterlegene Fraktion darf Gleichwertiges und Stärkeres schlagen.
- 2026-12-23: README an den Code angepasst, Coverage neu gemessen.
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

Älteres: [`docs/HISTORY.md`](docs/HISTORY.md).

## Nächster sinnvoller Schritt

Der Playtest. Die Engine ist geparkt, die Tests sind breit, die Oberfläche
ist zweisprachig. Was fehlt, sind Daten von echten Spielern.
