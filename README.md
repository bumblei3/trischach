# ⚔️ TriSchach

**[👉 Spiele die Live-Demo hier!](https://bumblei3.github.io/trischach/)**

**TriSchach** ist Schach für 3 Spieler auf einem Hexagon-Dreieck: Feuer, Wasser und Natur, verbunden durch eine Schere-Stein-Papier-Regel. Gespielt wird im Browser gegen eine Alpha-Beta-Engine mit Persönlichkeiten. Mit KI-Hilfe entwickelt.

## 🌟 Features

- **3 Fraktionen:** 🔥 Feuer, 🌊 Wasser und 🌿 Natur.
- **Symmetrisches Spielfeld:** Ein perfektes Hexagon-Dreieck mit 3 angedockten Startzonen, basierend auf Cube-Koordinaten.
- **🤖 Engine mit Suchtiefe & Persönlichkeiten:**
  - Alpha-Beta-Suche mit iterativer Vertiefung, Suchtiefe im Endspiel in vier Stufen einstellbar
  - Zobrist Transposition Table (262.144 Entries, ~2 MB)
  - Schlagzüge sortiert nach Beute und Einsatz (MVV-LVA), RPS-aware
  - Futility Pruning, Razoring, Null-Move Pruning (R=2)
  - Late Move Reductions (LMR) + Probcut
  - 4 KI-Persönlichkeiten: Ausgewogen, Aggressiv, Defensiv, Taktisch
  - **Adaptives Zeitmanagement** – Nutzt gesamte Bedenkzeit intelligent
  - **Web Worker (non-blocking)** – UI bleibt flüssig
- **Auto Battle Modus:** Engine gegen Engine (alle Fraktionen werden automatisch gespielt)
- **Schere-Stein-Papier (RPS) Kampf:** Zusätzliche taktische Ebene
- **Check-Escape Move Ordering:** Priorisiert König-Züge, Angreifer-Capture, Block-Züge
- **Matt-Warnung:** Zielfelder, nach denen dir sofort Matt droht, sind gestrichelt (abschaltbar)
- **Check-Visualisierung:** Pulsierender König + Sound bei Schach
- **Promotion UI:** Auto-Queen Option, Keyboard-Shortcuts (Q/R/B/N), Key-Hints
- **📱 Vollständige Mobile/Touch Unterstützung:**
  - Swipe-to-Rotate (2-Finger, 120°-Schritte)
  - Long-Press / Right-Click Kontextmenü auf Figuren
  - PWA: Installierbar, Offline-fähig (Service Worker)
- **📜 Spielverlauf & Replay:** TSPN-Format (Export/Import/Copy), Play/Pause/Step/Speed
- **📊 Statistik-Dashboard & Daily Puzzle:** Lokale Spielstatistiken, deterministisches Tagespuzzle, Streak-Tracking
- **Auditives Feedback:** Dynamische Soundeffekte (Web Audio API)
- **Modernes UI:** Glassmorphism-Design mit Neon-Farben, Dark Mode
- **Pure Vanilla Power:** 100% HTML, CSS, TypeScript (ES Modules), keine UI-Frameworks. Der Quellcode ist Vanilla; für das Deployment läuft ein Vite-Build (bundelt `js/*.ts` → `dist/`, kopiert Manifest, Puzzles, Service Worker, CSS und Icons). Performantes SVG-Rendering.

## 🎲 Spielregeln

Jede Fraktion startet mit 15 Figuren (1 König, 1 Königin, 2 Türme, 2 Läufer, 2 Springer, 7 Bauern) — 45 Figuren auf dem Brett. Die Bewegungsregeln basieren auf dem klassischen Schach, adaptiert auf das Hexagon-Raster. Ein Bauer wandelt sich um, sobald er das Ende des Bretts erreicht, also die Grundreihe eines Gegners.

### Das RPS-Prinzip

Das Herzstück von TriSchach:

- 🔥 **Feuer** schlägt 🌿 **Natur**
- 🌿 **Natur** schlägt 🌊 **Wasser**
- 🌊 **Wasser** schlägt 🔥 **Feuer**

**Die Kampfmechanik:**

- **Vorteil (z.B. Feuer → Natur):** Normaler Schlag. Angreifer besiegt Verteidiger.
- **Nachteil (z.B. Feuer → Wasser):** Konter-Schlag! Verteidiger bleibt, **Angreifer wird geschlagen**.
- **Duell (nur noch zwei Fraktionen):** Auch die unterlegene Fraktion schlägt, wenn das Ziel gleich viel oder mehr wert ist als die eigene Figur (Bauer 1, Springer und Läufer 3, Turm 5, Dame 9). Für den König gilt das nicht.
- **Neutral (Gleiche Fraktion oder RPS deaktiviert):** Klassischer Schach-Schlag.

### Schach und Matt

- **Schonfrist:** In den ersten zwei Runden (sechs Zügen) darf niemand Schach geben. So scheidet keiner aus, bevor er ins Spiel gefunden hat.
- **Jede** gegnerische Figur gibt Schach, auch eine, die beim Schlagen des Königs selbst fallen würde.
- Der König darf keine überlegene Figur angreifen, denn dabei würde er selbst fallen.
- Wer im Schach steht und keinen erlaubten Zug hat, ist matt und scheidet aus. Auch Patt scheidet aus.

### Siegbedingung

Fällt ein König, scheidet die gesamte Fraktion sofort aus. Wer als Letzter noch einen König auf dem Feld hat, gewinnt die Schlacht.

## 🚀 Installation & Start

1. Repository klonen:

   ```bash
   git clone https://github.com/bumblei3/trischach.git
   cd trischach
   ```

2. Abhängigkeiten installieren (Node 26):

   ```bash
   npm ci
   ```

3. Builden und lokal servieren:

   ```bash
   npm run build
   npx serve dist
   # öffne http://localhost:3000/
   ```

**Wichtig — der Build ist nicht optional.** `index.html` referenziert die Quellen als
`js/main.ts` / `js/pwa.ts`. Im Repo liegen ausschließlich `.ts`-Dateien (keine
`.js`); erst der Vite-Build transformiert sie und schreibt die Referenzen in
`dist/index.html` auf `./main.js` um. Ein statischer Server über das Repo-Root
funktioniert deshalb **nicht**: `python3 -m http.server` liefert `js/main.ts` mit
`Content-type: text/vnd.trolltech.linguist` aus, und der Browser verweigert das als
ES-Modul. Nur der Vite-Dev-Server (den auch die E2E-Suite nutzt) und der gebaute
`dist/`-Ordner funktionieren.

### PWA Installieren

- **Desktop/Chrome:** Klicke auf "Installieren" in der Adressleiste
- **Mobile Safari:** Teilen → "Zum Home-Bildschirm"
- **Offline:** Funktioniert nach erstem Besuch komplett offline

## 🛠️ Architektur

Die Codebase ist modular aufgebaut (Module in `js/`):

**Brett & Regeln**

- `index.html`: Struktur, UI-Layout, PWA Meta-Tags, SW-Registrierung
- `manifest.json`: PWA Manifest (Icons, Shortcuts, Kategorien)
- `sw.js`: Service Worker (Cache-First/Network-First)
- `css/style.css`: Design-System, Glassmorphism, Animationen, Responsive (900px Breakpoint)
- `js/hex.ts`: Mathematische Basis für Hex-Grid (Cube-Koordinaten, TS strict)
- `js/board.ts`: SVG-Board Renderer, Touch-Gesten (Swipe-Rotate, Long-Press), Pieces
- `js/pieces.ts`: Figuren-Eigenschaften, hex-basierte Zugmuster
- `js/game.ts`: Zentrale State-Machine, Spielregeln, RPS-Logik, Undo/Redo, Fraktions-Eliminierung (Schachmatt **und** Patt entfernen eine Fraktion)
- `js/game-check.ts`: Schach/Checkmate/Stalemate Detection (3-Spieler)
- `js/types.ts`: Typdefinitionen und Re-Exports

**Engine**

- `js/ai-core.ts`: die Suche, Einstieg für Hauptthread und Web Worker
- `js/ai-eval.ts`: Bewertung einer Stellung
- `js/ai-moves.ts`: erlaubte Züge, Ziehen und Zurücknehmen, Wiederholung
- `js/ai-transposition.ts`: Hash der Stellung und Speicher bekannter Stellungen
- `js/ai-values.ts`: Figurenwerte, RPS und Abtausch
- `js/ai-personality.ts`: Spielweisen und ihre Gewichte
- `js/engine-client.ts`: startet die Worker und fragt sie nach Zügen
- `js/ai.ts`: Main Thread Entry Point
- `js/ai-worker.ts`: Web Worker Wrapper für non-blocking Search

**Modi & UI**

- `js/replay.ts`: TSPN Format (Export/Import/Replay Controls)
- `js/puzzle.ts`: Mate-in-N Puzzles, Tagespuzzle
- `js/rps-puzzle.ts`: RPS-Taktik-Puzzles (Konter-Schlag wählen)
- `js/analysis.ts`: Analyse-Modus (PV-Linie + RPS-Erklärung)
- `js/mate-danger.ts`: Matt-Warnung (lässt ein Zug ein Matt zu?)
- `js/coach.ts`: Coach-Strip („Was jetzt?“-Zeile)
- `js/game-stats.ts`: Lokale Spielstatistiken (localStorage)
- `js/game-feedback.ts`: Feedback-Kanal (vorgefülltes GitHub-Issue)
- `js/tutorial.ts`: Erst-Run-Tutorial
- `js/starting-faction.ts`: Startspieler wechselt mit jeder Partie
- `js/skins.ts`: Brett-Skins
- `js/sounds.ts`: Audio Engine (Web Audio API, synthetisch)
- `js/pwa.ts`: Service-Worker-Registrierung, Install-Prompt-Flow
- `js/main.ts`: Einstiegspunkt, UI-Integration, Event-Handling
- `js/stats-feedback.ts`: Statistik-Übersicht und Feedback-Formular
- `js/replay-controls.ts`: Partie laden, Replay-Steuerung, Stellungsanalyse
- `js/puzzle-mode.ts`: Puzzle-Oberfläche (Menü, Matt-Puzzles, RPS-Taktik)
- `js/solo-game.ts`: Partie gegen die KI (KI-Züge, Rückgängig, Meldung am Ende)
- `js/duel.ts`: wer einen Angriff gewinnt, mit der Sonderregel für das Duell
- `js/solo.ts`: welche Fraktion der Mensch spielt
- `js/saved-game.ts`: laufende Partie übersteht das Neuladen
- `js/last-chance.ts`: „Letzter Ausweg“, sucht nach dem Matt die entscheidende Stelle
- `js/settings.ts`: gespeicherte Einstellungen
- `js/i18n.ts`: Texte, Deutsch und Englisch
- `js/dark-mode.ts`: heller und dunkler Modus
- `js/context-menu.ts`, `js/tutorial-dialog.ts`, `js/dialog-focus.ts`, `js/hint-toast.ts`: Figurenmenü, Tutorial-Fenster, Fokus in Dialogen, kurze Hinweise
- `js/*-loader.ts`, `js/lazy-retry.ts`: laden Teile erst bei Bedarf
- `js/easy-start.ts`: „Leichter Einstieg“ (die KI setzt den Menschen anfangs nicht matt)

**Build Pipeline (Production):** Vite bundelt ES Modules → `dist/` + `scripts/copy-assets.mjs` kopiert PWA-Assets.

## 🧪 Testing & Qualität

```bash
# Unit Tests (Vitest)
npm test

# E2E Tests (Playwright)
npm run test:e2e

# TypeScript Strict Check
npm run typecheck

# Linting
npm run lint
```

- **Unit Tests** ✅ (Vitest + Happy-DOM), aktuelle Zahlen in [`STATUS.md`](STATUS.md)
- **E2E Tests** ✅ (Playwright Chromium)
- **TypeScript Strict Mode** ✅ (0 Errors)
- **ESLint** ✅ (0 Errors)
- **Coverage Gates:** 80% Thresholds
  - Aktuelle Werte in [`STATUS.md`](STATUS.md)
  - Oberflächen-Code wie `js/main.ts` ist ausgenommen (Liste in `vitest.config.js`), den decken die E2E-Tests ab.

## 🤖 CI/CD

Dieses Projekt nutzt **GitHub Actions** (Node 26) mit parallelen Jobs:

| Job          | Trigger   | Blockierend | Beschreibung                               |
| ------------ | --------- | ----------- | ------------------------------------------ |
| `typecheck`  | Push/PR   | ja          | `tsc --noEmit`                             |
| `lint`       | Push/PR   | ja          | ESLint                                     |
| `unit-tests` | Push/PR   | ja          | Vitest + Coverage-Gate ≥80%                |
| `e2e-tests`  | Push/PR   | ja          | Bundle-Size-Gate, dann Playwright Chromium |
| `benchmark`  | Push/PR   | nein        | AI-Move-Timing (informativ)                |
| `codeql`     | Push/PR   | nein        | Security Scanning (JavaScript)             |
| `release`    | Tag `v*`  | ja          | Auto GitHub Release mit Release Notes      |
| `deploy`     | Push main | ja          | GitHub Pages Deploy                        |

**Quality Gates:**

- **Bundle Size Check** (im `e2e-tests`-Job, läuft _vor_ den E2E-Tests):
  `main.js ≤ 33000 B` gzip, `ai.js ≤ 18000 B`, `ai-worker.js ≤ 2000 B`.
  `ai.js` ist nur noch der Einstieg, die Suche selbst liegt in `ai-core.js` und wird nicht geprüft.
  Aktuelle Größe in [`STATUS.md`](STATUS.md).
- **Coverage enforcement** ≥80% auf PRs
- **Lint + Typecheck** blocking (fail on errors)
- **Deploy** hängt an `typecheck`, `lint`, `unit-tests`, `e2e-tests` und `codeql` —
  ein rotes E2E blockiert also das Deployment. `benchmark` und `codeql` sind mit
  `continue-on-error` markiert und brechen den Run nicht ab.

**Hinweis zum Bundle-Gate:** Die Schwellenwerte müssen bei legitimen Feature-Zuwächsen
mitgezogen werden — sonst bricht der `e2e-tests`-Job ab, _bevor_ die E2E-Tests
überhaupt starten, und alle offenen PRs erben den Fehler. Der echte Puffer liegt
im Code-Splitting: Puzzle, Replay und Analyse laden schon erst bei Bedarf.

## 📜 Lizenz

WTFPL – Do What The F*** You Want To Public License. Erstellt von [bumblei3](https://github.com/bumblei3). Siehe [LICENSE](./LICENSE).

---

## 🗺️ Roadmap / Ideen

### Erledigt

- [✅] **Weiterspielen** – die laufende Partie übersteht das Neuladen, „Ab hier spielen“ aus der Wiederholung
- [✅] **Für Einsteiger** – „Leichter Einstieg“, Matt-Warnung und „Letzter Ausweg“
- [✅] **Puzzle Mode** – "Mate in N" aus Selbstspielen (120 Puzzles: 65 Mate-in-1 und 55 Mate-in-2)
- [✅] **Mate-in-N Detection** – Quiescence erweitert, Eval Bar "Matt in 3"
- [✅] **Parallel Search** – Root-Move-Splitting über Web Worker (ohne SharedArrayBuffer)
- [✅] **Tutorial** – 3 Screens (Brett, RPS, Sieg), First-Run + Settings
- [✅] **Puzzle Uniqueness + Daily Streak** – deterministisches Tagespuzzle, Streak-Tracking
- [✅] **Replay-Analyse** – „Engine empfiehlt…“ mit Eval an der aktuellen Position,
  auch ohne geladene Partie über 🔍 Analysieren in der Spiele-Leiste
- [✅] **RPS-Taktik-Puzzles** – 🎯 Solo-Modus: RPS-Konter-Schlag wählen (Vorteil vs. Risiko)
- [✅] **Analyse-Modus vertiefen** – PV-Linie + RPS-Erklärung
- [✅] **RPS-Preview + Coach-Strip** – Tooltip/Confirm bei Nachteil, „Was jetzt?"-Zeile
- [✅] **Statistik-Dashboard + Feedback-Kanal** – lokale Stats, Issue-Template
- [✅] **Tastatur & Screenreader** – Brett per Pfeiltasten und Enter spielbar, Dialoge halten den Fokus
- [✅] **Deutsch/Englisch** – alle Texte, Umschalter in den Einstellungen
- [✅] **Code-Splitting** – Puzzle, Replay, Analyse und Coach laden erst bei Bedarf

### Bewusst entfernt

- **JS-NNUE Evaluation** – 660→128→32→1, TD-Training. Gemessen ohne Elo-Gewinn
  (depth 2: −26, depth 3: −17, CIs überlappen 0), deshalb radikal entfernt
  (~3500 Zeilen inkl. Gewichte, UI-Toggle, CI-Job). Die Suche ruft direkt
  `evaluateBoard` auf. Auch der Rest des zweiten Anlaufs (`js/nnue.ts`, drei
  Skripte) ist seit 2026-12-22 weg.
- **Endgame Tablebases** – 5 JSONs (~500 KB) + Probe-Hook. Die ≤4-Stein-Probe-Zone
  wird in echten Partien nie erreicht (erste Eliminierung bei 19–30 Steinen) —
  totes Bundle-Gewicht plus irreführende „perfect play"-Doku.
- **Pondering** – Der Background-Search-Code (ai-core + Worker-Handler) wurde nie
  aktiviert: `main.ts` rief `startPondering` nie auf (Main-Thread-Variante war
  auskommentiert, weil sie die UI einfriert, die Worker-Variante wurde nie
  beauftragt), sodass `stopPondering()` bei jedem Auto-Battle-Zug garantiert
  `null` lieferte. Entfernt statt als Feature beworben; eine echte
  Worker-Pondering-Variante bleibt eine mögliche künftige Baustelle.

### Offen (Solo-Fokus — kein Multiplayer)

- **Spielstärke:** Mehr Suchtiefe bringt gegen drei Fraktionen keinen messbaren
  Vorteil. Messregeln in [`bench/README.md`](./bench/README.md), Stand in
  [`STATUS.md`](./STATUS.md).
- **Kurze Partien:** Zwischen Engines ist die Hälfte nach etwa 17 Zügen vorbei.

**Bewusst nicht geplant:** Online Multiplayer (WebRTC), Distributed Match Runner.
