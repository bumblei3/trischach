#!/usr/bin/env node
// Copy static assets to dist/ after vite build

import fs from "fs";
import { buildPrecacheList } from "./precache-list.mjs";

const assets = [
  // NOTE: index.html is intentionally NOT copied here. Vite already builds it
  // into dist/index.html with the correct hashed/module-rewritten script tag
  // (src="js/main.ts" -> /main.js). Copying the raw repo index.html over the
  // Vite output would overwrite that rewrite and break the deployed app
  // (browser would fetch js/main.ts, which 404s in production).
  { src: "manifest.json", dest: "dist/manifest.json" },
  { src: "puzzles.json", dest: "dist/puzzles.json" },
  // Gelerntes Eröffnungsbuch (Selfplay-Seed, 89 Stellungen): wird zur Laufzeit
  // per fetch geladen — ohne Kopie war das Weighted Learning in Produktion
  // seit jeher tot (404 bei jedem Laden, nur geloggt).
  { src: "opening-book.learned.json", dest: "dist/opening-book.learned.json" },
  // sw.js wird unten speziell behandelt (Precache-Liste aus dist/ generieren).
  { src: "css", dest: "dist/css", isDir: true },
  { src: "icons", dest: "dist/icons", isDir: true },
];

for (const asset of assets) {
  const src = asset.src;
  const dest = asset.dest;

  if (!fs.existsSync(src)) {
    console.warn(`⚠️  Source not found: ${src}`);
    continue;
  }

  if (asset.isDir) {
    fs.cpSync(src, dest, { recursive: true });
    console.log(`📁 Copied ${src}/ → ${dest}/`);
  } else {
    fs.copyFileSync(src, dest);
    console.log(`📄 Copied ${src} → ${dest}`);
  }
}

console.log("✅ Assets copied to dist/");

// Service Worker: Precache-Liste aus dem echten Build-Verzeichnis erzeugen.
// Die frühere Handliste in sw.js war still veraltet (fehlende Chunks,
// absolute Root-Pfade → 404 unter dem Pages-Subpath → Installation verworfen).
const distJs = fs.existsSync("dist")
  ? fs
      .readdirSync("dist")
      .filter(
        (f) => f.endsWith(".js") || f.endsWith(".css") || f.endsWith(".woff2"),
      )
  : [];
const distIcons = fs.existsSync("dist/icons")
  ? fs.readdirSync("dist/icons")
  : [];
const distAssets = fs.existsSync("dist/assets")
  ? fs.readdirSync("dist/assets")
  : [];
const precache = buildPrecacheList(distJs, distIcons, distAssets);
const swTemplate = fs.readFileSync("sw.js", "utf8");
if (!swTemplate.includes("__PRECACHE_ASSETS__")) {
  console.warn(
    "⚠️  sw.js ohne __PRECACHE_ASSETS__-Platzhalter — Precache leer",
  );
}
const swOut = swTemplate.replace(
  "/* __PRECACHE_ASSETS__ */",
  precache.map((e) => JSON.stringify(e)).join(", "),
);
fs.writeFileSync("dist/sw.js", swOut);
console.log(`📄 Generated dist/sw.js (${precache.length} precache entries)`);
