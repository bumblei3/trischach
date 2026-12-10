/**
 * UI language (i18n).
 *
 * Static index.html texts are keyed by element id (STATIC_UI_TEXTS,
 * STATIC_UI_ATTRS). Everything generated at runtime resolves through
 * t() at render time (DYNAMIC_UI_TEXTS). Since stage 4 every visible
 * text has an English version; `scripts/i18n-sweep.mjs` checks the
 * running app for German leftovers.
 */

export type UiLanguage = "de" | "en";

export const LANGUAGE_STORAGE_KEY = "trischach-language";

export function parseUiLanguage(value: unknown): UiLanguage {
  return value === "en" ? "en" : "de";
}

/** Load the persisted UI language (falls back to German). */
export function loadUiLanguage(): UiLanguage {
  try {
    const stored =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(LANGUAGE_STORAGE_KEY)
        : null;
    return parseUiLanguage(stored);
  } catch {
    /* localStorage unavailable — use default */
    return "de";
  }
}

/** Persist a UI language. */
export function saveUiLanguage(lang: UiLanguage): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    }
  } catch {
    /* localStorage unavailable — ignore */
  }
}

type Bilingual = Record<UiLanguage, string>;

/** Visible texts by element id (index.html static markup). */
export const STATIC_UI_TEXTS: Record<string, Bilingual> = {
  "rotate-btn": { de: "🔃 Drehen", en: "🔃 Rotate" },
  "restart-btn": { de: "🔄 Neu", en: "🔄 New" },
  "undo-btn": { de: "↩ Rückgängig", en: "↩ Undo" },
  "analyze-btn": { de: "🔍 Analysieren", en: "🔍 Analyze" },
  "save-btn": { de: "💾 Speichern", en: "💾 Save" },
  "load-btn": { de: "📂 Laden", en: "📂 Load" },
  "copy-btn": { de: "📋 Kopieren", en: "📋 Copy" },
  "stats-btn": { de: "📊 Statistik", en: "📊 Statistics" },
  "report-btn": { de: "💬 Problem melden", en: "💬 Report problem" },
  "replay-export-full": { de: "💾 Ganze Partie", en: "💾 Whole game" },
  "replay-analyze": { de: "🔍 Analysieren", en: "🔍 Analyze" },
  "settings-title": { de: "⚙️ Einstellungen", en: "⚙️ Settings" },
  "tutorial-replay-btn": { de: "❓ Nochmal anzeigen", en: "❓ Show again" },
  "tab-general": { de: "Allgemein", en: "General" },
  "tab-learning": { de: "Lernen", en: "Learning" },
  "tab-opening-book": { de: "Eröffnungsbuch", en: "Opening book" },
  "group-game-heading": { de: "Spiel", en: "Game" },
  "rps-setting-label": {
    de: "Schere-Stein-Papier (RPS)",
    en: "Rock–Paper–Scissors (RPS)",
  },
  "sound-setting-label": { de: "Ton", en: "Sound" },
  "animations-setting-label": { de: "Animationen", en: "Animations" },
  "depth-setting-label": { de: "KI-Tiefe", en: "AI depth" },
  "depth-hint": {
    de: "In der Eröffnung spielt die KI einzügig. Die Tiefe gilt, sobald weniger als 25 Figuren stehen.",
    en: "In the opening the AI plays single-ply. Depth applies once fewer than 25 pieces remain.",
  },
  "personality-setting-label": { de: "KI-Modus", en: "AI mode" },
  "opt-personality-balanced": { de: "⚖️ Ausgewogen", en: "⚖️ Balanced" },
  "opt-personality-aggressive": { de: "⚔️ Aggressiv", en: "⚔️ Aggressive" },
  "opt-personality-defensive": { de: "🛡️ Defensiv", en: "🛡️ Defensive" },
  "opt-personality-tactical": { de: "🎯 Taktisch", en: "🎯 Tactical" },
  "group-appearance-heading": { de: "Darstellung", en: "Appearance" },
  "skin-setting-label": { de: "Farben", en: "Colors" },
  "opt-skin-default": {
    de: "🎨 Klassisch (Elemente)",
    en: "🎨 Classic (elements)",
  },
  "language-setting-label": { de: "Sprache", en: "Language" },
  "group-promotion-heading": { de: "Umwandlung", en: "Promotion" },
  "auto-queen-setting-label": {
    de: "Automatische Damen-Umwandlung",
    en: "Automatic queen promotion",
  },
  "group-learning-heading": { de: "Lernen", en: "Learning" },
  "learning-desc": {
    de: "Führt viele KI-Selbstspiele durch, um das Eröffnungsbuch durch Erfahrung zu verbessern. Die gelernten Gewichte bleiben in diesem Browser und werden beim nächsten Spielstart geladen.",
    en: "Runs many AI self-play games to improve the opening book through experience. The learned weights stay in this browser and are loaded on the next game start.",
  },
  "ab-games-setting-label": { de: "Anzahl Spiele", en: "Number of games" },
  "ab-depth-setting-label": { de: "KI-Tiefe", en: "AI depth" },
  "ab-max-moves-setting-label": {
    de: "Max. Züge pro Spiel",
    en: "Max. moves per game",
  },
  "ab-personalities-setting-label": {
    de: "Persönlichkeiten (Mehrfachauswahl)",
    en: "Personalities (multiple choice)",
  },
  "run-auto-battle-learning": {
    de: "🚀 Lernen starten",
    en: "🚀 Start learning",
  },
  "resume-auto-battle-learning": { de: "▶️ Fortsetzen", en: "▶️ Resume" },
  "group-opening-book-heading": { de: "Eröffnungsbuch", en: "Opening book" },
  "ob-desc": {
    de: "Zeigt das geladene Eröffnungsbuch und die Gewichte aus den Selbstspielen.",
    en: "Shows the loaded opening book and the weights from self-play games.",
  },
  "ob-label-positions": { de: "Positionen", en: "Positions" },
  "ob-label-variations": { de: "Variationen", en: "Variations" },
  "ob-label-max-depth": { de: "Max. Tiefe (Ply)", en: "Max. depth (plies)" },
  "ob-label-learned": { de: "Gelernte Positionen", en: "Learned positions" },
  "ob-label-compiled": { de: "Zuletzt kompiliert", en: "Last compiled" },
  "ob-label-updated": { de: "Zuletzt aktualisiert", en: "Last updated" },
  "group-ob-actions-heading": { de: "Aktionen", en: "Actions" },
  "ob-refresh": { de: "🔄 Aktualisieren", en: "🔄 Refresh" },
  "ob-export-learned": {
    de: "📥 Gelernte Daten exportieren",
    en: "📥 Export learned data",
  },
  "ob-reset-learned": {
    de: "🗑️ Lernen zurücksetzen",
    en: "🗑️ Reset learning",
  },
  "opt-play-as-empty": { de: "Runde zu dritt", en: "Three-player round" },
  "opt-play-as-fire": { de: "Ich spiele Feuer", en: "I play Fire" },
  "opt-play-as-water": { de: "Ich spiele Wasser", en: "I play Water" },
  "opt-play-as-nature": { de: "Ich spiele Natur", en: "I play Nature" },
  status: { de: "Wähle eine Figur", en: "Select a piece" },
  "faction-panel-fire-name": { de: "🔥 Feuer", en: "🔥 Fire" },
  "faction-panel-water-name": { de: "🌊 Wasser", en: "🌊 Water" },
  "faction-panel-nature-name": { de: "🌿 Natur", en: "🌿 Nature" },
  "header-subtitle": {
    de: "3 Fraktionen · Schere-Stein-Papier · Hexagon-Schach",
    en: "3 factions · rock-paper-scissors · hexagon chess",
  },
  "turn-label": { de: "Am Zug: ", en: "To move: " },
  "game-btn-group-label": { de: "Spiel", en: "Game" },
  "file-btn-group-label": { de: "Datei", en: "File" },
  "modes-btn-group-label": { de: "Modi", en: "Modes" },
  "rps-hint-nature": { de: "schlägt 🌊", en: "beats 🌊" },
  "rps-hint-fire": { de: "schlägt 🌿", en: "beats 🌿" },
  "rps-hint-water": { de: "schlägt 🔥", en: "beats 🔥" },
};

interface AttrTexts {
  title?: string;
  ariaLabel?: string;
}

/** title / aria-label texts by element id. */
export const STATIC_UI_ATTRS: Record<string, Record<UiLanguage, AttrTexts>> = {
  "rotate-btn": {
    de: { title: "Brett drehen (120°)", ariaLabel: "Brett drehen (120°)" },
    en: { title: "Rotate board (120°)", ariaLabel: "Rotate board (120°)" },
  },
  "restart-btn": {
    de: { title: "Neues Spiel starten", ariaLabel: "Neues Spiel starten" },
    en: { title: "Start new game", ariaLabel: "Start new game" },
  },
  "undo-btn": {
    de: {
      title: "Letzten Zug zurücknehmen",
      ariaLabel: "Letzten Zug zurücknehmen",
    },
    en: { title: "Take back last move", ariaLabel: "Take back last move" },
  },
  "analyze-btn": {
    de: {
      title: "Aktuelle Position analysieren (Engine)",
      ariaLabel: "Aktuelle Position analysieren (Engine)",
    },
    en: {
      title: "Analyze current position (engine)",
      ariaLabel: "Analyze current position (engine)",
    },
  },
  "save-btn": {
    de: {
      title: "Spiel als .tspn speichern",
      ariaLabel: "Spiel als .tspn speichern",
    },
    en: { title: "Save game as .tspn", ariaLabel: "Save game as .tspn" },
  },
  "load-btn": {
    de: { title: "Spiel aus .tspn laden", ariaLabel: "Spiel aus .tspn laden" },
    en: { title: "Load game from .tspn", ariaLabel: "Load game from .tspn" },
  },
  "copy-btn": {
    de: {
      title: "Spiel in Zwischenablage kopieren",
      ariaLabel: "Spiel in Zwischenablage kopieren",
    },
    en: {
      title: "Copy game to clipboard",
      ariaLabel: "Copy game to clipboard",
    },
  },
  "puzzle-btn": {
    de: { title: "Puzzle (Matt in N)", ariaLabel: "Puzzle (Matt in N)" },
    en: { title: "Puzzle (mate in N)", ariaLabel: "Puzzle (mate in N)" },
  },
  "stats-btn": {
    de: { title: "Statistiken anzeigen", ariaLabel: "Statistiken anzeigen" },
    en: { title: "Show statistics", ariaLabel: "Show statistics" },
  },
  "report-btn": {
    de: { title: "Problem melden", ariaLabel: "Problem melden" },
    en: { title: "Report problem", ariaLabel: "Report problem" },
  },
  "tutorial-btn": {
    de: { title: "Tutorial anzeigen", ariaLabel: "Tutorial anzeigen" },
    en: { title: "Show tutorial", ariaLabel: "Show tutorial" },
  },
  "settings-btn": {
    de: { title: "Einstellungen", ariaLabel: "Einstellungen" },
    en: { title: "Settings", ariaLabel: "Settings" },
  },
  "darkmode-btn": {
    de: {
      title: "Dark Mode umschalten (D)",
      ariaLabel: "Dark Mode umschalten",
    },
    en: { title: "Toggle dark mode (D)", ariaLabel: "Toggle dark mode" },
  },
  "install-btn": {
    de: { title: "Als App installieren", ariaLabel: "Als App installieren" },
    en: { title: "Install as app", ariaLabel: "Install as app" },
  },
  "play-as": {
    de: { title: "Gegen die KI spielen", ariaLabel: "Gegen die KI spielen" },
    en: { title: "Play against the AI", ariaLabel: "Play against the AI" },
  },
  "replay-first": {
    de: { title: "Zum Anfang", ariaLabel: "Zum Anfang" },
    en: { title: "To start", ariaLabel: "To start" },
  },
  "replay-prev": {
    de: { title: "Zurück", ariaLabel: "Zurück" },
    en: { title: "Back", ariaLabel: "Back" },
  },
  "replay-play": {
    de: { title: "Abspielen", ariaLabel: "Abspielen" },
    en: { title: "Play", ariaLabel: "Play" },
  },
  "replay-next": {
    de: { title: "Vorwärts", ariaLabel: "Vorwärts" },
    en: { title: "Forward", ariaLabel: "Forward" },
  },
  "replay-last": {
    de: { title: "Zum Ende", ariaLabel: "Zum Ende" },
    en: { title: "To the end", ariaLabel: "To the end" },
  },
  "replay-export": {
    de: {
      title: "Aktuelle Position als .tspn exportieren",
      ariaLabel: "Aktuelle Position als .tspn exportieren",
    },
    en: {
      title: "Export current position as .tspn",
      ariaLabel: "Export current position as .tspn",
    },
  },
  "replay-export-full": {
    de: {
      title: "Gesamte Partie als .tspn exportieren",
      ariaLabel: "Gesamte Partie als .tspn exportieren",
    },
    en: {
      title: "Export whole game as .tspn",
      ariaLabel: "Export whole game as .tspn",
    },
  },
  "replay-analyze": {
    de: {
      title: "Position analysieren (Engine)",
      ariaLabel: "Position analysieren (Engine)",
    },
    en: {
      title: "Analyze position (engine)",
      ariaLabel: "Analyze position (engine)",
    },
  },
  "settings-close": {
    de: { ariaLabel: "Einstellungen schließen" },
    en: { ariaLabel: "Close settings" },
  },
  "board-svg": {
    de: { ariaLabel: "Spielbrett" },
    en: { ariaLabel: "Game board" },
  },
  "game-btn-group": {
    de: { ariaLabel: "Spiel" },
    en: { ariaLabel: "Game" },
  },
  "file-btn-group": {
    de: { ariaLabel: "Datei" },
    en: { ariaLabel: "File" },
  },
  "modes-btn-group": {
    de: { ariaLabel: "Modi" },
    en: { ariaLabel: "Modes" },
  },
  "promotion-overlay": {
    de: { ariaLabel: "Figur für Beförderung wählen" },
    en: { ariaLabel: "Choose a piece for promotion" },
  },
};

const DOCUMENT_TITLES: Record<UiLanguage, string> = {
  de: "TriSchach – 3-Fraktionen Schach mit Schere-Stein-Papier",
  en: "TriSchach – 3-faction chess with rock-paper-scissors",
};

/** Apply the static UI language to the document (missing ids are skipped). */
export function applyStaticLanguage(
  lang: UiLanguage,
  doc: Document = document,
): void {
  for (const [id, entry] of Object.entries(STATIC_UI_TEXTS)) {
    const el = doc.getElementById(id);
    // Skip no-op writes: assigning textContent (even to the same value)
    // can reset <option> selection in some DOM implementations.
    if (el && el.textContent !== entry[lang]) el.textContent = entry[lang];
  }
  for (const [id, entry] of Object.entries(STATIC_UI_ATTRS)) {
    const el = doc.getElementById(id);
    if (!el) continue;
    const attrs = entry[lang];
    if (attrs.title !== undefined && el.title !== attrs.title) {
      el.title = attrs.title;
    }
    if (
      attrs.ariaLabel !== undefined &&
      el.getAttribute("aria-label") !== attrs.ariaLabel
    ) {
      el.setAttribute("aria-label", attrs.ariaLabel);
    }
  }
  doc.documentElement.setAttribute("lang", lang);
  doc.title = DOCUMENT_TITLES[lang];
}

// ─── Dynamic texts (stage 2) ───────────────────────────────────────
// Runtime-generated strings resolved through t() at render time.
// Coach messages, combat-overlay sentences, menus, tutorial and
// analysis texts stay German for now (next stages).

let currentLanguage: UiLanguage = loadUiLanguage();

export function setUiLanguage(lang: UiLanguage): void {
  currentLanguage = lang;
}

export function getUiLanguage(): UiLanguage {
  return currentLanguage;
}

export const DYNAMIC_UI_TEXTS: Record<string, Bilingual> = {
  autoBattleStart: { de: "🤖 Automatisch", en: "🤖 Auto-play" },
  autoBattleStop: { de: "⏹ Automatisch stoppen", en: "⏹ Stop auto-play" },
  aiDepthPrefix: { de: "KI", en: "AI" },
  depth1: { de: "Leicht", en: "Easy" },
  depth2: { de: "Mittel", en: "Medium" },
  depth3: { de: "Schwer", en: "Hard" },
  depth4: { de: "Extrem", en: "Extreme" },
  "faction-fire": { de: "Feuer 🔥", en: "Fire 🔥" },
  "faction-water": { de: "Wasser 🌊", en: "Water 🌊" },
  "faction-nature": { de: "Natur 🌿", en: "Nature 🌿" },
  thinking: { de: "KI denkt…", en: "AI is thinking…" },
  winner: { de: "🏆 {faction} hat gewonnen!", en: "🏆 {faction} wins!" },
  hintMove: { de: "Zug: {san}", en: "Move: {san}" },
  keyboardHelp: {
    de: "Tastatur: Pfeiltasten wählen ein Feld, Enter/Space zieht, D Dunkelmodus, Esc schließt, ? Hilfe",
    en: "Keyboard: arrow keys select a field, Enter/Space moves, D dark mode, Esc closes, ? help",
  },
  autoGamesLabel: { de: "🤖 Automatisch:", en: "🤖 Auto-played:" },
  rpsAdvantage: {
    de: "Vorteil — du schlägst normal",
    en: "Advantage — you hit normally",
  },
  rpsDisadvantage: {
    de: "Nachteil — DU wirst geschlagen!",
    en: "Disadvantage — YOU get beaten!",
  },
  rpsNeutral: {
    de: "Neutral — klassischer Schlag",
    en: "Neutral — classic hit",
  },
  coachGameOver: { de: "Partie beendet", en: "Game over" },
  coachThinking: { de: "{faction} denkt…", en: "{faction} is thinking…" },
  coachCheck: {
    de: "⚠️ Schach — {faction} muss dem Schach entkommen",
    en: "⚠️ Check — {faction} must escape check",
  },
  coachSelectFigure: {
    de: "Wähle eine Figur von {faction}",
    en: "Select a piece of {faction}",
  },
  coachOnlyBadAttacks: {
    de: "Ziel wählen — ⚠️ {count} roter Schlag(e): du stirbst (RPS)",
    en: "Choose a target — ⚠️ {count} red hit(s): you die (RPS)",
  },
  coachMixedAttacks: {
    de: "Ziel: grün = Vorteil · rot = du stirbst · {moves} Züge",
    en: "Target: green = advantage · red = you die · {moves} moves",
  },
  coachGoodAttacks: {
    de: "Ziel wählen — {count} günstige Schläge (grün) · {moves} Züge",
    en: "Choose a target — {count} favorable hits (green) · {moves} moves",
  },
  coachNoMoves: {
    de: "Keine legalen Züge — wähle eine andere Figur",
    en: "No legal moves — select another piece",
  },
  coachSelectTarget: {
    de: "Ziel wählen — {moves} Züge · {attacks} Angriffe",
    en: "Choose a target — {moves} moves · {attacks} attacks",
  },
  coachPromotion: {
    de: "Umwandlung wählen (Q/R/B/N)",
    en: "Choose promotion (Q/R/B/N)",
  },
  coachTurn: { de: "{faction} am Zug", en: "{faction} to move" },
  combatWon: {
    de: "{attacker} besiegt {defender}!",
    en: "{attacker} defeats {defender}!",
  },
  combatDefended: {
    de: "{defender} wehrt ab! {attacker} verliert!",
    en: "{defender} fends it off! {attacker} loses!",
  },
  eliminated: {
    de: "💀 {faction} ist eliminiert!",
    en: "💀 {faction} is eliminated!",
  },
  checkmated: {
    de: "♚ Schachmatt! {faction} ist eliminiert!",
    en: "♚ Checkmate! {faction} is eliminated!",
  },
  stalemated: {
    de: "🤖 Patt! {faction} ist eliminiert!",
    en: "🤖 Stalemate! {faction} is eliminated!",
  },
  check: { de: "⚠️ Schach!", en: "⚠️ Check!" },
  combatWinner: { de: "🏆 {faction} gewinnt!", en: "🏆 {faction} wins!" },
  confirmDisadvantage: {
    de: "Bei Nachteil stirbt DEINE Figur — der Verteidiger bleibt.\nTrotzdem angreifen?",
    en: "At a disadvantage YOUR piece dies — the defender survives.\nAttack anyway?",
  },
  invalidField: {
    de: "Ungültiges Feld — wähle ein markiertes Ziel",
    en: "Invalid field — select a marked target",
  },
  // ── Stage 4: menus, toasts, tutorial, analysis, puzzles, learning ──
  close: { de: "Schließen", en: "Close" },
  back: { de: "Zurück", en: "Back" },
  cancel: { de: "Abbrechen", en: "Cancel" },
  menu: { de: "📋 Menü", en: "📋 Menu" },
  error: { de: "Fehler", en: "Error" },
  errorTitle: { de: "⚠️ Fehler", en: "⚠️ Error" },
  errorWithMessage: { de: "❌ Fehler: {message}", en: "❌ Error: {message}" },
  copied: { de: "✅ Kopiert!", en: "✅ Copied!" },
  copyFailed: { de: "❌ Fehler", en: "❌ Failed" },
  loadFailed: {
    de: "Fehler beim Laden: {message}",
    en: "Loading failed: {message}",
  },
  exportFailedAlert: {
    de: "Export fehlgeschlagen: {message}",
    en: "Export failed: {message}",
  },

  // Pieces, factions, difficulty
  pieceKing: { de: "König", en: "King" },
  pieceQueen: { de: "Dame", en: "Queen" },
  pieceRook: { de: "Turm", en: "Rook" },
  pieceBishop: { de: "Läufer", en: "Bishop" },
  pieceKnight: { de: "Springer", en: "Knight" },
  piecePawn: { de: "Bauer", en: "Pawn" },
  factionFire: { de: "Feuer", en: "Fire" },
  factionWater: { de: "Wasser", en: "Water" },
  factionNature: { de: "Natur", en: "Nature" },
  difficultyEasy: { de: "Leicht", en: "Easy" },
  difficultyMedium: { de: "Mittel", en: "Medium" },
  difficultyHard: { de: "Schwer", en: "Hard" },
  cellLabelPiece: {
    de: "Hex {coord}, {faction} {piece}",
    en: "Hex {coord}, {faction} {piece}",
  },
  cellLabelZone: {
    de: "Hex {coord} ({faction})",
    en: "Hex {coord} ({faction})",
  },

  // Statistics dashboard
  statsTitle: { de: "📊 Statistiken", en: "📊 Statistics" },
  statsGames: { de: "Partien:", en: "Games:" },
  statsManual: { de: "👤 Manuell:", en: "👤 Manual:" },
  statsFire: { de: "🔥 Feuer:", en: "🔥 Fire:" },
  statsWater: { de: "💧 Wasser:", en: "💧 Water:" },
  statsNature: { de: "🌿 Natur:", en: "🌿 Nature:" },
  statsDraws: { de: "🤝 Remis:", en: "🤝 Draws:" },
  statsManualWins: { de: "Manuelle Siege:", en: "Manual wins:" },
  statsPuzzles: { de: "Puzzles:", en: "Puzzles:" },
  statsSolved: { de: "✅ Gelöst:", en: "✅ Solved:" },
  statsHints: { de: "💡 Hinweise:", en: "💡 Hints:" },
  statsDailyStreak: { de: "🔥 Tages-Serie:", en: "🔥 Daily streak:" },
  statsBest: { de: "Bestwert:", en: "Best:" },
  statsReset: { de: "🗑 Zurücksetzen", en: "🗑 Reset" },
  statsFeedbackReset: { de: "↺ Feedback zurücksetzen", en: "↺ Reset feedback" },
  statsFeedback: { de: "💬 Feedback", en: "💬 Feedback" },
  statsFeedbackLine: {
    de: "{clicks} Klicks, {submits} Abgaben",
    en: "{clicks} clicks, {submits} submissions",
  },

  // Feedback form
  feedbackIntro: {
    de: "Der Text bleibt in diesem Browser. Auf GitHub öffnen legt das Issue an, du sendest es dort selbst ab. Dafür brauchst du ein GitHub-Konto.",
    en: "The text stays in this browser. Open on GitHub creates the issue; you submit it there yourself. You need a GitHub account for that.",
  },
  feedbackRatingLabel: { de: "Bewertung (1–5):", en: "Rating (1–5):" },
  feedbackStar1: { de: "1 Stern", en: "1 star" },
  feedbackStars: { de: "{n} Sterne", en: "{n} stars" },
  feedbackNoRating: { de: "Noch keine Bewertung", en: "No rating yet" },
  feedbackRatingOf: { de: "{n} von 5", en: "{n} of 5" },
  feedbackTextLabel: { de: "Dein Feedback:", en: "Your feedback:" },
  feedbackPlaceholder: {
    de: "Was gefällt dir? Was könnte besser sein?",
    en: "What do you like? What could be better?",
  },
  feedbackPreview: { de: "📋 Vorschau anzeigen", en: "📋 Show preview" },
  feedbackBackToStats: {
    de: "← Zurück zur Statistik",
    en: "← Back to statistics",
  },
  feedbackThanks: { de: "💬 Danke!", en: "💬 Thank you!" },
  feedbackThanksText: {
    de: "Dein Entwurf ist fertig. Auf GitHub öffnen legt das Issue an, du sendest es dort selbst ab. Kopieren bleibt. Wir haben nichts automatisch gesendet.",
    en: "Your draft is ready. Open on GitHub creates the issue; you submit it there yourself. Copying works too. Nothing was sent automatically.",
  },
  feedbackOpenGithub: { de: "Auf GitHub öffnen", en: "Open on GitHub" },
  feedbackCopy: { de: "📋 Kopieren", en: "📋 Copy" },
  feedbackEdit: { de: "✏️ Bearbeiten", en: "✏️ Edit" },
  feedbackDone: { de: "Fertig", en: "Done" },
  feedbackCopiedShort: { de: "✓ Kopiert!", en: "✓ Copied!" },
  feedbackPopupCopied: {
    de: "Popup blockiert, Entwurf kopiert",
    en: "Popup blocked, draft copied",
  },
  feedbackPopupBlocked: { de: "Popup blockiert", en: "Popup blocked" },
  feedbackModeSolo: { de: "Solo {faction}", en: "Solo {faction}" },
  feedbackModeThree: { de: "Runde zu dritt", en: "Three-player game" },

  // Feedback draft (GitHub issue text)
  draftRating1: { de: "sehr schlecht", en: "very bad" },
  draftRating2: { de: "schlecht", en: "bad" },
  draftRating3: { de: "okay", en: "okay" },
  draftRating4: { de: "gut", en: "good" },
  draftRating5: { de: "sehr gut", en: "very good" },
  draftRatingUnknown: { de: "unbekannt", en: "unknown" },
  draftRatingLine: {
    de: "**Bewertung:** {rating} von 5 ({word})",
    en: "**Rating:** {rating} of 5 ({word})",
  },
  draftGameHeading: { de: "## Partie", en: "## Game" },
  draftPlayer: { de: "- Spieler: {player}", en: "- Player: {player}" },
  draftMode: { de: "- Modus: {mode}", en: "- Mode: {mode}" },
  draftAuto: { de: "- Automatisch: {value}", en: "- Auto-play: {value}" },
  draftYes: { de: "ja", en: "yes" },
  draftNo: { de: "nein", en: "no" },
  draftMoves: { de: "- Züge: {moves}", en: "- Moves: {moves}" },
  draftFooter: {
    de: "*Dieses Feedback wurde von trischach vorbereitet. Bitte auf GitHub posten.*",
    en: "*This feedback was prepared by trischach. Please post it on GitHub.*",
  },
  draftTitle: { de: "Feedback: {rating} von 5", en: "Feedback: {rating} of 5" },
  draftTruncated: { de: "[gekürzt]", en: "[truncated]" },

  // Move log, context menu, promotion, replay
  moveJumpTitle: { de: "Klicken zum Anspringen", en: "Click to jump" },
  moveJumpLabel: { de: "Zu Zug {n} springen", en: "Jump to move {n}" },
  moveJumpLabelSan: {
    de: "Zu Zug {n} springen: {san}",
    en: "Jump to move {n}: {san}",
  },
  ctxShowMoves: { de: "Mögliche Züge anzeigen", en: "Show possible moves" },
  ctxUndo: { de: "Zug zurücknehmen", en: "Take back move" },
  ctxSave: { de: "Spiel speichern", en: "Save game" },
  ctxCopy: { de: "TSPN kopieren", en: "Copy TSPN" },
  promotionTitle: {
    de: "Bauer promoviert! Wähle eine Figur:",
    en: "Pawn promoted! Choose a piece:",
  },
  promotionKey: { de: "{piece} (Taste: {key})", en: "{piece} (key: {key})" },
  promotionAutoQueen: {
    de: "Immer automatisch zur Dame promovieren",
    en: "Always promote to queen automatically",
  },
  replayMove: { de: "Zug {n} / {total}", en: "Move {n} / {total}" },
  analyzing: { de: "Analysiere…", en: "Analyzing…" },
  analysisFailed: { de: "Analyse fehlgeschlagen", en: "Analysis failed" },

  // Analysis panel
  analysisStatus: { de: "Status:", en: "Status:" },
  analysisGameOver: { de: "Partie beendet", en: "Game over" },
  analysisRecommends: { de: "Engine empfiehlt", en: "Engine suggests" },
  analysisNoMove: {
    de: " · kein Zug · {faction}",
    en: " · no move · {faction}",
  },
  analysisMatePlus: { de: "Matt+", en: "Mate+" },
  analysisMateMinus: { de: "Matt−", en: "Mate−" },
  rpsExplainAdvantage: {
    de: "Schlägt eine {faction}-Figur, die du im Stein-Schere-Papier-Zyklus schlägst (Vorteil).",
    en: "Hits a {faction} piece that you beat in the rock-paper-scissors cycle (advantage).",
  },
  rpsExplainDisadvantage: {
    de: "Greift eine {faction}-Figur an, gegen die du im RPS-Zyklus im Nachteil bist (Risiko: du verlierst im Tausch).",
    en: "Attacks a {faction} piece that beats you in the RPS cycle (risk: you lose the exchange).",
  },
  rpsExplainNeutral: {
    de: "Greift eine {faction}-Figur an (neutral im RPS-Zyklus).",
    en: "Attacks a {faction} piece (neutral in the RPS cycle).",
  },
  rpsYouBeat: { de: "schlägst {factions}", en: "beats {factions}" },
  rpsYouLose: { de: "unterliegst {factions}", en: "loses to {factions}" },
  rpsBalanced: { de: "RPS-Lage ausgeglichen.", en: "RPS situation balanced." },
  rpsStanding: {
    de: "Deine {faction}-Seite {parts} im RPS-Zyklus.",
    en: "Your {faction} side {parts} in the RPS cycle.",
  },

  // Puzzles
  puzzleClose: { de: "Schließen", en: "Close" },
  puzzleDaily: { de: "Tagespuzzle", en: "Daily puzzle" },
  puzzleSolvedTag: { de: "GELÖST", en: "SOLVED" },
  puzzleStreak: { de: "🔥 Tages-Serie:", en: "🔥 Daily streak:" },
  puzzleTotal: { de: "Gesamt:", en: "Total:" },
  puzzleDailyBtn: { de: "📅 Tagespuzzle", en: "📅 Daily puzzle" },
  puzzleDailyAgainBtn: {
    de: "📅 Tagespuzzle (nochmal)",
    en: "📅 Daily puzzle (again)",
  },
  puzzleGenerate: { de: "🔄 Neu generieren", en: "🔄 Generate new" },
  puzzleRpsBtn: { de: "🎯 RPS-Taktik", en: "🎯 RPS tactics" },
  puzzleContinue: { de: "▶️ Fortsetzen", en: "▶️ Continue" },
  puzzleBestTime: { de: "🏅 Bestzeit:", en: "🏅 Best time:" },
  puzzleLoadingDaily: {
    de: "Lade Tagespuzzle...",
    en: "Loading daily puzzle...",
  },
  puzzleLoading: { de: "Lade Puzzles...", en: "Loading puzzles..." },
  puzzleDailyFailed: {
    de: "Konnte Tagespuzzle nicht laden.",
    en: "Could not load the daily puzzle.",
  },
  puzzleNoneFound: { de: "Keine Puzzles gefunden.", en: "No puzzles found." },
  puzzleChoose: { de: "Wähle ein Puzzle", en: "Choose a puzzle" },
  puzzleMateIn: { de: "Matt in {n}", en: "Mate in {n}" },
  puzzleNoRps: {
    de: "Keine RPS-Taktik-Puzzles verfügbar.",
    en: "No RPS tactics puzzles available.",
  },
  puzzleInvalidPosition: {
    de: "Ungültige Puzzle-Position.",
    en: "Invalid puzzle position.",
  },
  puzzleRpsTitle: { de: "🎯 RPS-Taktik", en: "🎯 RPS tactics" },
  puzzleToMove: { de: "Am Zug:", en: "To move:" },
  puzzleRpsPrompt: {
    de: "Wähle eine Figur und schlage die richtige gegnerische Figur (RPS-Vorteil!).",
    en: "Select a piece and capture the right enemy piece (RPS advantage!).",
  },
  puzzleRpsNew: { de: "🔄 Neues Puzzle", en: "🔄 New puzzle" },
  puzzleRpsCorrect: { de: "Richtig!", en: "Correct!" },
  puzzleRpsWrong: { de: "Falsch.", en: "Wrong." },
  puzzleSolution: { de: "Lösungsweg", en: "Solution" },
  puzzleHint: { de: "💡 Hinweis", en: "💡 Hint" },
  puzzleGiveUp: { de: "🏳 Aufgeben", en: "🏳 Give up" },
  puzzleRestart: { de: "🔄 Neustart", en: "🔄 Restart" },
  puzzleSolvedTitle: { de: "🎉 Gelöst!", en: "🎉 Solved!" },
  puzzleFailedTitle: { de: "😔 Gescheitert", en: "😔 Failed" },
  puzzleMated: { de: "Matt gesetzt!", en: "Checkmate delivered!" },
  puzzleWrongMove: { de: "Falscher Zug", en: "Wrong move" },
  puzzleTime: { de: "Zeit:", en: "Time:" },
  puzzleMoves: { de: "Züge:", en: "Moves:" },
  puzzleHintUsed: { de: "Hinweis genutzt", en: "Hint used" },
  puzzleCorrectWas: { de: "Richtig:", en: "Correct:" },
  puzzleAgain: { de: "🔄 Nochmal", en: "🔄 Again" },
  rpsInvalidPosition: { de: "Ungültige Position.", en: "Invalid position." },
  rpsInvalidMove: { de: "Ungültiger Zug.", en: "Invalid move." },
  rpsOutcomeAdvantage: {
    de: "RPS-Vorteil: du schlägst die gegnerische Figur im Zyklus.",
    en: "RPS advantage: you beat the enemy piece in the cycle.",
  },
  rpsOutcomeDisadvantage: {
    de: "RPS-Nachteil: du verlierst diesen Tausch — beiß nicht in die Falle.",
    en: "RPS disadvantage: you lose this exchange — don't take the bait.",
  },
  rpsOutcomeNeutral: {
    de: "Neutraler Schlag — nicht der taktische Schlüsselzug.",
    en: "Neutral hit — not the key tactical move.",
  },
  rpsPuzzleRationale: {
    de: "Schlägt eine {faction} Figur, die du im Stein-Schere-Papier-Zyklus schlägst (Vorteil).",
    en: "Hits a {faction} piece that you beat in the rock-paper-scissors cycle (advantage).",
  },

  // Learning (settings) and opening book
  learnPickPersonality: {
    de: "⚠️ Bitte mindestens eine Persönlichkeit wählen!",
    en: "⚠️ Please select at least one personality!",
  },
  learnInitializing: { de: "Initialisiere...", en: "Initializing..." },
  learnProgress: {
    de: "Spiel {n} / {total} ({pct}%)",
    en: "Game {n} / {total} ({pct}%)",
  },
  learnDone: {
    de: "✅ Fertig! {games} Spiele gespielt.",
    en: "✅ Done! {games} games played.",
  },
  learnResumedDone: {
    de: "✅ Fortgesetzt & abgeschlossen! {games} Spiele insgesamt.",
    en: "✅ Resumed & finished! {games} games in total.",
  },
  learnStatsLine: {
    de: "🔥 Feuer: {fire} | 🌊 Wasser: {water} | 🌿 Natur: {nature} | 🤝 Unentschieden: {draws}",
    en: "🔥 Fire: {fire} | 🌊 Water: {water} | 🌿 Nature: {nature} | 🤝 Draws: {draws}",
  },
  learnPositions: {
    de: "📚 Gelernte Positionen: {n}",
    en: "📚 Learned positions: {n}",
  },
  learnSaved: {
    de: "💾 In diesem Browser gespeichert. Beim nächsten Spielstart aktiv.",
    en: "💾 Saved in this browser. Active from the next game start.",
  },
  learnToastDone: {
    de: "✅ Lernen abgeschlossen ({games} Spiele)",
    en: "✅ Learning finished ({games} games)",
  },
  learnToastResumed: {
    de: "✅ Lernen fortgesetzt und abgeschlossen ({games} Spiele)",
    en: "✅ Learning resumed and finished ({games} games)",
  },
  learnFailed: { de: "❌ Lernen fehlgeschlagen", en: "❌ Learning failed" },
  learnResumeFailed: {
    de: "❌ Fortsetzen fehlgeschlagen",
    en: "❌ Resume failed",
  },
  learnNothingToResume: {
    de: "⚠️ Nichts zum Fortsetzen gefunden",
    en: "⚠️ Nothing to resume",
  },
  learnNoPersonalities: {
    de: "⚠️ Keine Persönlichkeiten konfiguriert!",
    en: "⚠️ No personalities configured!",
  },
  bookLoading: {
    de: "🔄 Lade das Eröffnungsbuch…",
    en: "🔄 Loading the opening book…",
  },
  bookRefreshed: {
    de: "✅ Statistiken aktualisiert",
    en: "✅ Statistics updated",
  },
  bookNoLearned: {
    de: "⚠️ Keine gelernten Daten vorhanden",
    en: "⚠️ No learned data available",
  },
  bookExported: {
    de: "📥 Gelernte Daten exportiert",
    en: "📥 Learned data exported",
  },
  bookExportFailed: { de: "❌ Export fehlgeschlagen", en: "❌ Export failed" },
  bookResetConfirm: {
    de: "⚠️ Alle gelernten Daten zum Eröffnungsbuch wirklich löschen?\nDies kann nicht rückgängig gemacht werden.",
    en: "⚠️ Really delete all learned opening book data?\nThis cannot be undone.",
  },
  bookResetBlocked: {
    de: "⚠️ Löschen fehlgeschlagen (Speicher blockiert)",
    en: "⚠️ Delete failed (storage blocked)",
  },
  bookResetDone: { de: "🗑️ Lernen zurückgesetzt", en: "🗑️ Learning reset" },

  // Tutorial
  tutorialSkip: { de: "Überspringen", en: "Skip" },
  tutorialNext: { de: "Weiter", en: "Next" },
  tutorialStart: { de: "Los geht's", en: "Let's go" },
  tutorialBoardTitle: { de: "Das Brett", en: "The board" },
  tutorialBoardBody: {
    de: "TriSchach wird auf einem hexagonalen Dreiecksfeld gespielt — drei Fraktionen teilen sich ein gemeinsames Zentrum.",
    en: "TriSchach is played on a hexagonal triangle board — three factions share a common centre.",
  },
  tutorialBoard1: {
    de: "🔥 Feuer, 🌊 Wasser und 🌿 Natur starten in eigenen Ecken",
    en: "🔥 Fire, 🌊 Water and 🌿 Nature start in their own corners",
  },
  tutorialBoard2: {
    de: "Figuren ziehen wie im klassischen Schach, angepasst auf Hex-Koordinaten",
    en: "Pieces move as in classic chess, adapted to hex coordinates",
  },
  tutorialBoard3: {
    de: "Drehe die Ansicht mit 2-Finger-Swipe (120°-Schritte), um deine Fraktion nach unten zu bringen",
    en: "Rotate the view with a two-finger swipe (120° steps) to bring your faction to the bottom",
  },
  tutorialRpsTitle: { de: "Schere-Stein-Papier", en: "Rock-paper-scissors" },
  tutorialRpsBody: {
    de: "Jede Fraktion schlägt eine andere. Das entscheidet Kämpfe zusätzlich zur Figurenstärke.",
    en: "Each faction beats another. This decides fights on top of piece strength.",
  },
  tutorialRps1: {
    de: "🔥 Feuer schlägt 🌿 Natur",
    en: "🔥 Fire beats 🌿 Nature",
  },
  tutorialRps2: {
    de: "🌿 Natur schlägt 🌊 Wasser",
    en: "🌿 Nature beats 🌊 Water",
  },
  tutorialRps3: {
    de: "🌊 Wasser schlägt 🔥 Feuer",
    en: "🌊 Water beats 🔥 Fire",
  },
  tutorialRps4: {
    de: "Vorteil: normaler Schlag. Nachteil: Konter — der Angreifer fällt!",
    en: "Advantage: normal capture. Disadvantage: counter — the attacker falls!",
  },
  tutorialVictoryTitle: { de: "Siegbedingung", en: "How to win" },
  tutorialVictoryBody: {
    de: "Es geht nicht um Schachmatt im Zweier-Sinn: wer als Letzter noch einen König hat, gewinnt.",
    en: "It is not about checkmate in the two-player sense: whoever still has a king last wins.",
  },
  tutorialVictory1: {
    de: "Fällt ein König (Matt oder Patt), scheidet die ganze Fraktion aus",
    en: "If a king falls (mate or stalemate), the whole faction is out",
  },
  tutorialVictory2: {
    de: "Die verbleibenden Figuren dieser Fraktion verschwinden vom Brett",
    en: "The remaining pieces of that faction leave the board",
  },
  tutorialVictory3: {
    de: "Zuletzt stehender König = Sieg. Viel Erfolg!",
    en: "Last king standing = victory. Good luck!",
  },
};

/** Resolve a dynamic text in the current UI language (key fallback). */
export function t(key: string, params?: Record<string, string>): string {
  const entry = DYNAMIC_UI_TEXTS[key];
  if (!entry) return key;
  let text = entry[currentLanguage];
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, value);
    }
  }
  return text;
}

const PIECE_KEYS: Record<string, string> = {
  king: "pieceKing",
  queen: "pieceQueen",
  rook: "pieceRook",
  bishop: "pieceBishop",
  knight: "pieceKnight",
  pawn: "piecePawn",
};

const FACTION_KEYS: Record<string, string> = {
  fire: "factionFire",
  water: "factionWater",
  nature: "factionNature",
};

/** Piece name in the current UI language ("pawn" → "Bauer"/"Pawn"). */
export function pieceName(type: string): string {
  const key = PIECE_KEYS[type];
  return key ? t(key) : type;
}

/** Faction name without emoji in the current UI language. */
export function factionName(faction: string): string {
  const key = FACTION_KEYS[faction];
  return key ? t(key) : faction;
}

/** Difficulty tier label ("easy" | "medium" | "hard"). */
export function difficultyName(tier: string): string {
  return tier === "easy"
    ? t("difficultyEasy")
    : tier === "medium"
      ? t("difficultyMedium")
      : t("difficultyHard");
}

/** BCP 47 locale for dates and numbers in the current UI language. */
export function uiLocale(): string {
  return currentLanguage === "en" ? "en-GB" : "de-DE";
}
