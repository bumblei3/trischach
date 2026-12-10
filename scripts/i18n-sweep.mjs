/* global process */
// i18n-Sweep: startet die App auf Englisch, öffnet alle Bildschirme und
// listet sichtbare Texte und Attribute, die noch deutsch aussehen.
// Aufruf: node scripts/i18n-sweep.mjs [baseUrl]   (Default http://localhost:4173)
import { chromium } from "@playwright/test";

const BASE = process.argv[2] ?? "http://localhost:4173";
const GERMAN =
  /[äöüÄÖÜß]|\b(der|die|das|den|dem|des|ein|eine|einen|und|oder|nicht|kein|keine|Keine|ist|sind|wird|wurde|mit|für|von|zum|zur|auf|bei|nach|noch|Zug|Züge|Spiel|Spiele|Partie|Partien|Fehler|Figur|Figuren|Brett|Feld|Hinweis|Zurück|Laden|Lade|Neu|Fertig|Remis|Sieg|Siege|Lernen|Gegner|Tiefe|Stern|Sterne|Bewertung|Kopieren|Bearbeiten|Speichern|Abbrechen|Weiter|Gelöst|Manuell|Danke|Vorschau|Matt|Schach|Feuer|Wasser|Natur|Gesamt|Bestwert|Tagespuzzle|Fortsetzen|Menü|Lösungsweg|Persönlichkeit|Persönlichkeiten|Statistik|Statistiken|Einstellungen|Eröffnungsbuch|Positionen|Varianten|Aktualisiert|Überspringen|Los|Schwierigkeit|Leicht|Mittel|Schwer|Drehen|Rückgängig|Analysieren|Spieler|Runde|Runden|Unentschieden|Zurücksetzen|Exportieren|Importieren|Ziehe|Wähle|Klicke|Sprache|Dunkel|Ton|Animation|Geschwindigkeit|Schließen|Datei|Modi|Ansicht|Ziel|Ziele|Angriff|Angriffe)\b/;

const found = new Map();
async function collect(page, screen) {
  const items = await page.evaluate(() => {
    const out = [];
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return (
        r.width > 0 &&
        r.height > 0 &&
        s.visibility !== "hidden" &&
        s.display !== "none"
      );
    };
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const txt = n.textContent.trim();
      if (!txt || !n.parentElement || !visible(n.parentElement)) continue;
      if (n.parentElement.closest("script,style,#move-log,.move-log,pre"))
        continue;
      out.push(txt);
    }
    for (const el of document.querySelectorAll(
      "[title],[aria-label],[placeholder]",
    )) {
      if (!visible(el)) continue;
      for (const a of ["title", "aria-label", "placeholder"]) {
        const v = el.getAttribute(a);
        if (v && !/^Coord:/.test(v)) out.push(`@${a}: ${v}`);
      }
    }
    return out;
  });
  for (const raw of items) {
    if (!GERMAN.test(raw.replace(/^@[\w-]+: /, ""))) continue;
    // Brett-Beschriftungen je Feld zu einem Muster zusammenfassen.
    const t = raw.replace(/Hex -?\d+,-?\d+/, "Hex q,r");
    if (!found.has(t)) found.set(t, new Set());
    found.get(t).add(screen);
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("dialog", (d) => {
  if (GERMAN.test(d.message())) {
    found.set(`dialog: ${d.message()}`, new Set(["dialog"]));
  }
  d.dismiss().catch(() => {});
});
await page.addInitScript(() => {
  localStorage.setItem("trischach-language", "en");
});
await page.goto(BASE);
await page.waitForSelector("#board-svg .piece", { timeout: 20000 });
await page.waitForTimeout(500);

const step = async (name, fn) => {
  try {
    await fn();
    await page.waitForTimeout(400);
    await collect(page, name);
  } catch (e) {
    console.error(`[${name}] übersprungen: ${e.message.split("\n")[0]}`);
  }
};
const closeOverlays = async () => {
  await page.keyboard.press("Escape").catch(() => {});
  await page.evaluate(() =>
    document
      .querySelectorAll(".visible")
      .forEach((e) => e.classList.remove("visible")),
  );
};

// Tutorial (erster Start) — alle Schritte
await step("tutorial-1", async () => {
  await page.click("#tutorial-btn").catch(() => {});
  await page.waitForSelector("#tutorial-skip", { timeout: 3000 });
});
for (let i = 2; i <= 4; i++) {
  await step(`tutorial-${i}`, async () => {
    await page.click("#tutorial-next", { timeout: 2000 });
  });
}
await closeOverlays();
await step("main", async () => {});

// Figur wählen (Coach), Kontextmenü
await step("select-piece", async () => {
  const piece = page.locator("#board-svg .piece").first();
  await piece.click({ force: true });
});
await step("context-menu", async () => {
  const piece = page.locator("#board-svg .piece").first();
  await piece.click({ button: "right", force: true });
});
await closeOverlays();

// Statistik, Feedback, Danke
await step("stats", async () => page.click("#stats-btn"));
await step("feedback-form", async () => page.click("#stats-feedback-btn"));
await step("feedback-rated", async () =>
  page.click('.feedback-star[data-rating="4"]'),
);
await step("feedback-thanks", async () => {
  await page.fill("#feedback-text", "test");
  await page.click("#feedback-show-draft-btn");
});
await closeOverlays();
await step("report", async () => page.click("#report-btn"));
await closeOverlays();

// Puzzles
await step("puzzle-menu", async () => page.click("#puzzle-btn"));
await step("puzzle-daily", async () => page.click("#puzzle-daily-btn"));
await step("puzzle-hint", async () => page.click("#puzzle-hint-btn"));
await closeOverlays();
await step("puzzle-menu-2", async () => page.click("#puzzle-btn"));
await step("puzzle-list", async () => page.click("#puzzle-generate-btn"));
await closeOverlays();
await step("puzzle-menu-3", async () => page.click("#puzzle-btn"));
await step("rps-tactic", async () => page.click("#puzzle-rps-btn"));
await closeOverlays();

// Einstellungen, alle Tabs
await step("settings", async () => page.click("#settings-btn"));
await step("settings-learning", async () => page.click("#tab-learning"));
await step("settings-opening-book", async () =>
  page.click('[data-tab="opening-book"]'),
);
await closeOverlays();

// Analyse, Zug, Replay
await step("analyze", async () => page.click("#analyze-btn"));
await step("after-ai-move", async () => {
  await page.click("#auto-battle-btn");
  await page.waitForTimeout(4000);
  await page.click("#auto-battle-btn");
});
await step("move-log", async () => {});
await browser.close();

const rows = [...found.entries()].sort((a, b) =>
  [...a[1]][0].localeCompare([...b[1]][0]),
);
for (const [t, screens] of rows) {
  const where =
    screens.size > 6 ? `(${screens.size} Ansichten)` : [...screens].join(",");
  console.log(`${where.padEnd(32)} ${t.slice(0, 140)}`);
}
console.log(`\n${rows.length} deutsche Texte sichtbar (Sprache: en)`);
