/**
 * UI language (i18n), stage 1: static chrome texts only.
 *
 * Covers the visible texts, titles and aria-labels of the static
 * index.html elements (main controls, settings modal). Dynamically
 * generated strings in main.ts (toasts, menus, tutorial, analysis)
 * stay German for now — they are applied by id-keyed dictionaries
 * here only where the element exists in the static markup.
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
