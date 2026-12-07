/**
 * Baut die Precache-Liste für den Service Worker aus den tatsächlich
 * gebauten dist/-Dateien. Ersetzt die frühere Handliste in sw.js, die
 * still veraltete: Chunk-Namen fehlten (ai-core2.js, game2.js, …) und
 * absolute Root-Pfade ("/main.js") liefen unter dem Pages-Subpath
 * /trischach/ ins 404 — cache.addAll() verwirft dann die ganze Installation.
 *
 * Alle Einträge sind relativ zum SW-Scope ("./…"), damit sie unter jedem
 * Ausspiel-Pfad funktionieren. sw.js selbst wird NICHT precached (die
 * Update-Prüfung des Browsers muss immer die frische SW-Datei sehen).
 */
export function buildPrecacheList(
  distFiles = [],
  iconFiles = [],
  assetFiles = [],
) {
  const fixed = [
    "./index.html",
    "./css/style.css",
    "./manifest.json",
    "./puzzles.json",
    "./opening-book.learned.json",
  ];
  const built = distFiles
    .filter(
      (f) =>
        (f.endsWith(".js") || f.endsWith(".css") || f.endsWith(".woff2")) &&
        f !== "sw.js",
    )
    .sort()
    .map((f) => `./${f}`);
  const icons = iconFiles
    .filter((f) => f.endsWith(".svg"))
    .sort()
    .map((f) => `./icons/${f}`);
  // Selbst gehostete Fonts (Fontsource-woff2 im dist-Root bzw. assets/): ohne
  // Precache-Eintrag wäre die Schrift offline nur ein Fallback.
  const fonts = assetFiles
    .filter((f) => f.endsWith(".woff2"))
    .sort()
    .map((f) => `./assets/${f}`);
  return [...new Set([...fixed, ...built, ...icons, ...fonts])];
}
