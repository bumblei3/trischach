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
  "replay-back": { de: "↩️ Zur Partie", en: "↩️ To my game" },
  "replay-continue": { de: "▶️ Ab hier spielen", en: "▶️ Play from here" },
  "replay-export-full": { de: "💾 Ganze Partie", en: "💾 Whole game" },
  "replay-analyze": { de: "🔍 Analysieren", en: "🔍 Analyze" },
  "settings-title": { de: "⚙️ Einstellungen", en: "⚙️ Settings" },
  "tutorial-replay-btn": { de: "❓ Nochmal anzeigen", en: "❓ Show again" },
  "group-game-heading": { de: "Spiel", en: "Game" },
  "rps-setting-label": {
    de: "Schere-Stein-Papier (RPS)",
    en: "Rock–Paper–Scissors (RPS)",
  },
  "sound-setting-label": { de: "Ton", en: "Sound" },
  "coords-setting-label": {
    de: "Koordinaten auf dem Brett",
    en: "Coordinates on the board",
  },
  "mate-warning-setting-label": { de: "Matt-Warnung", en: "Mate warning" },
  "animations-setting-label": { de: "Animationen", en: "Animations" },
  "depth-setting-label": {
    de: "KI-Tiefe im Endspiel",
    en: "AI depth in the endgame",
  },
  "depth-hint": {
    de: "Wirkt erst, wenn weniger als 25 Figuren stehen. Vorher spielt die KI immer gleich.",
    en: "Only applies once fewer than 25 pieces remain. Before that the AI always plays the same.",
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
  "play-as-label": { de: "Gegen die KI spielen", en: "Play against the AI" },
  "opt-play-as-empty": { de: "👥 Runde zu dritt", en: "👥 Three-player round" },
  "opt-play-as-fire": { de: "🔥 Feuer", en: "🔥 Fire" },
  "opt-play-as-water": { de: "🌊 Wasser", en: "🌊 Water" },
  "opt-play-as-nature": { de: "🌿 Natur", en: "🌿 Nature" },
  "easy-start-btn": { de: "🌱 Leichter Einstieg", en: "🌱 Easy start" },
  status: { de: "Wähle eine Figur", en: "Select a piece" },
  "move-history-heading": { de: "📜 Verlauf", en: "📜 History" },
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
    de: { ariaLabel: "Gegen die KI spielen" },
    en: { ariaLabel: "Play against the AI" },
  },
  "opt-play-as-fire": {
    de: { title: "Du spielst Feuer, die KI spielt die anderen" },
    en: { title: "You play Fire, the AI plays the others" },
  },
  "opt-play-as-nature": {
    de: { title: "Du spielst Natur, die KI spielt die anderen" },
    en: { title: "You play Nature, the AI plays the others" },
  },
  "opt-play-as-water": {
    de: { title: "Du spielst Wasser, die KI spielt die anderen" },
    en: { title: "You play Water, the AI plays the others" },
  },
  "easy-start-btn": {
    de: {
      title:
        "Die KI setzt dich in deinen ersten 10 Zügen nicht matt, danach hält sie sich immer seltener zurück",
    },
    en: {
      title:
        "The AI does not checkmate you during your first 10 moves, then holds back less and less",
    },
  },
  "opt-play-as-empty": {
    de: { title: "Ohne KI: alle drei Fraktionen selbst ziehen" },
    en: { title: "No AI: move all three factions yourself" },
  },
  "replay-back": {
    de: {
      title: "Zurück zur eigenen Partie",
      ariaLabel: "Zurück zur eigenen Partie",
    },
    en: { title: "Back to my own game", ariaLabel: "Back to my own game" },
  },
  "replay-continue": {
    de: {
      title: "Von dieser Stellung aus weiterspielen",
      ariaLabel: "Von dieser Stellung aus weiterspielen",
    },
    en: {
      title: "Go on playing from this position",
      ariaLabel: "Go on playing from this position",
    },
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
  aiDepthPrefix: { de: "Tiefe", en: "Depth" },
  depth1: { de: "niedrig", en: "low" },
  depth2: { de: "mittel", en: "medium" },
  depth3: { de: "hoch", en: "high" },
  depth4: { de: "sehr hoch", en: "very high" },
  "faction-fire": { de: "Feuer 🔥", en: "Fire 🔥" },
  "faction-water": { de: "Wasser 🌊", en: "Water 🌊" },
  "faction-nature": { de: "Natur 🌿", en: "Nature 🌿" },
  thinking: { de: "KI denkt…", en: "AI is thinking…" },
  winner: { de: "🏆 {faction} hat gewonnen!", en: "🏆 {faction} wins!" },
  gameDrawn: { de: "🤝 Unentschieden", en: "🤝 Draw" },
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
  rpsDuel: {
    de: "Duell — gleich viel oder mehr wert, du schlägst",
    en: "Duel — worth as much or more, you capture",
  },
  rpsNeutral: {
    de: "Neutral — klassischer Schlag",
    en: "Neutral — classic hit",
  },
  coachGameOver: { de: "Partie beendet", en: "Game over" },
  coachCheck: {
    de: "⚠️ Schach — {faction} muss dem Schach entkommen",
    en: "⚠️ Check — {faction} must escape check",
  },
  coachSelectFigure: {
    de: "Wähle eine Figur",
    en: "Select a piece",
  },
  coachDuelWeaker: {
    de: "Duell: Du schlägst, was gleich viel oder mehr wert ist als deine Figur",
    en: "Duel: you can capture whatever is worth as much as your piece or more",
  },
  coachDuelStronger: {
    de: "Duell: {faction} kann jetzt gleich starke oder stärkere Figuren schlagen",
    en: "Duel: {faction} can now capture pieces of equal or higher value",
  },
  coachDuelThreat: {
    de: "Duell: {faction} kann deine Figuren mit ! schlagen",
    en: "Duel: {faction} can capture your pieces marked !",
  },
  "badge-loses": { de: "hier verlierst du", en: "you lose here" },
  "badge-threat": { de: "kann geschlagen werden", en: "can be captured" },
  coachGrace: {
    de: "Wähle eine Figur · noch {n} Züge ohne Schach",
    en: "Select a piece · no check for {n} more moves",
  },
  coachGraceLast: {
    de: "Wähle eine Figur · letzter Zug ohne Schach",
    en: "Select a piece · last move without check",
  },
  replayNoMoves: {
    de: "In der Wiederholung kannst du nicht ziehen. „Ab hier spielen“ macht daraus eine Partie.",
    en: "You cannot move during the replay. “Play from here” turns it into a game.",
  },
  graceBlocked: {
    de: "In den ersten zwei Runden darf niemand Schach geben.",
    en: "Nobody may give check in the first two rounds.",
  },
  coachOnlyBadAttacks: {
    de: "Ziel wählen — ⚠️ Rot mit ✕: deine Figur verliert den Kampf",
    en: "Choose a target — ⚠️ Red with ✕: your piece loses the fight",
  },
  coachMixedAttacks: {
    de: "Ziel wählen — Grün: du gewinnst · Rot mit ✕: du verlierst",
    en: "Choose a target — Green: you win · Red with ✕: you lose",
  },
  coachGoodAttacks: {
    de: "Ziel wählen — Grün: du gewinnst den Kampf",
    en: "Choose a target — Green: you win the fight",
  },
  coachMateDanger: {
    de: "Vorsicht: Auf gestrichelten Feldern droht dir Matt",
    en: "Careful: dashed cells let an opponent mate you",
  },
  mateDangerTitle: { de: "Danach droht Matt", en: "Allows mate" },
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
  combatContinue: { de: "Tippen für weiter", en: "Tap to continue" },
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
  rpsExplainDuel: {
    de: "Schlägt eine {faction}-Figur, die gleich viel oder mehr wert ist. Das geht nur im Duell.",
    en: "Captures a {faction} piece worth as much or more. Only possible in a duel.",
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
  puzzleDaily: { de: "Heute:", en: "Today:" },
  puzzleSolvedTag: { de: "GELÖST", en: "SOLVED" },
  puzzleStreak: { de: "🔥 Tages-Serie:", en: "🔥 Daily streak:" },
  puzzleTotal: { de: "Gesamt:", en: "Total:" },
  puzzleDailyBtn: { de: "📅 Tagespuzzle", en: "📅 Daily puzzle" },
  puzzleDailyAgainBtn: {
    de: "📅 Tagespuzzle (nochmal)",
    en: "📅 Daily puzzle (again)",
  },
  puzzleGenerate: { de: "🎲 Puzzle auswählen", en: "🎲 Choose a puzzle" },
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
  puzzleSolution: { de: "Lösung", en: "Solution" },
  puzzleYouAre: { de: "Du bist:", en: "You are:" },
  puzzleTaskMany: {
    de: "Setze in {n} Zügen matt.",
    en: "Checkmate in {n} moves.",
  },
  puzzleTaskOne: {
    de: "Setze mit diesem Zug matt.",
    en: "Checkmate with this move.",
  },
  puzzleReply: { de: "{faction} antwortet …", en: "{faction} replies …" },
  puzzleHintPiece: { de: "Zieh mit dieser Figur", en: "Move this piece" },
  puzzleHintTarget: {
    de: "Zieh auf das markierte Feld",
    en: "Move to the marked cell",
  },
  puzzleGaveUp: { de: "Aufgegeben", en: "You gave up" },
  puzzleShowSolution: { de: "👁 Lösung zeigen", en: "👁 Show solution" },
  puzzleSolutionMove: {
    de: "{n}. {faction}: {piece}",
    en: "{n}. {faction}: {piece}",
  },
  puzzleSolutionMate: {
    de: "{n}. {faction}: {piece} setzt matt",
    en: "{n}. {faction}: {piece} mates",
  },
  puzzleHint: { de: "💡 Hinweis", en: "💡 Hint" },
  puzzleGiveUp: { de: "🏳 Aufgeben", en: "🏳 Give up" },
  puzzleSolvedTitle: { de: "🎉 Gelöst!", en: "🎉 Solved!" },
  puzzleFailedTitle: { de: "😔 Gescheitert", en: "😔 Failed" },
  puzzleMated: { de: "Matt gesetzt!", en: "Checkmate delivered!" },
  puzzleWrongMove: { de: "Falscher Zug", en: "Wrong move" },
  puzzleTime: { de: "Zeit:", en: "Time:" },
  puzzleMoves: { de: "Züge:", en: "Moves:" },
  puzzleHintUsed: { de: "Hinweis genutzt", en: "Hint used" },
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
    de: "Mit „Drehen“ oder zwei Fingern drehst du das Brett",
    en: "Turn the board with “Rotate” or two fingers",
  },
  soloOutTitle: { de: "Du bist raus", en: "You are out" },
  soloOutBody: {
    de: "Dein König ist gefallen. Die anderen beiden spielen weiter.",
    en: "Your king has fallen. The other two play on.",
  },
  soloWonTitle: { de: "Du hast gewonnen!", en: "You won!" },
  soloDrawTitle: { de: "Unentschieden", en: "Draw" },
  resumeTitle: { de: "Weiterspielen?", en: "Keep playing?" },
  resumeBody: {
    de: "Deine letzte Partie ist noch offen. Züge bisher: {n}",
    en: "Your last game is still open. Moves so far: {n}",
  },
  resumeGo: { de: "Weiterspielen", en: "Keep playing" },
  resumeFailed: {
    de: "Die letzte Partie passt nicht mehr zu den neuen Regeln",
    en: "Your last game no longer fits the new rules",
  },
  soloNewGame: { de: "Neue Partie", en: "New game" },
  soloTakeBack: { de: "Zug zurücknehmen", en: "Take back move" },
  soloSearching: {
    de: "Ich suche deinen letzten Ausweg …",
    en: "Looking for your last way out …",
  },
  soloChanceLast: {
    de: "Bei deinem letzten Zug gab es noch einen Ausweg.",
    en: "Your last move still had a way out.",
  },
  soloChanceEarlier: {
    de: "Den letzten Ausweg gab es vor {n} Zügen.",
    en: "Your last way out was {n} moves ago.",
  },
  soloChanceBack: { de: "Zeig mir den Ausweg", en: "Show me the way out" },
  soloChanceHint: {
    de: "Mit dem markierten Zug bleibst du im Spiel",
    en: "The marked move keeps you in the game",
  },
  soloWatch: { de: "Weiter zuschauen", en: "Keep watching" },
  soloShowBoard: { de: "Brett ansehen", en: "Show board" },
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
  tutorialRpsDuel: {
    de: "Sind nur noch zwei übrig, schlägt auch der Schwächere: alles, was gleich viel oder mehr wert ist",
    en: "Once only two are left, the weaker one can capture too: anything worth as much or more",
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
  tutorialVictoryGrace: {
    de: "In den ersten zwei Runden darf niemand Schach geben",
    en: "Nobody may give check in the first two rounds",
  },
  tutorialVictory2: {
    de: "Die verbleibenden Figuren dieser Fraktion verschwinden vom Brett",
    en: "The remaining pieces of that faction leave the board",
  },
  tutorialVictory3: {
    de: "Neu hier? Mit „🌱 Leichter Einstieg“ setzt dich die KI anfangs nicht matt",
    en: "New here? With “🌱 Easy start” the AI does not checkmate you early on",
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
