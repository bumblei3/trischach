// Offline-PWA-Regressionstest (bewusst NICHT aus ./base — base.ts stubbt den
// Service Worker für alle Specs, genau dadurch blieb dieser Defekt unsichtbar).
//
// Der Build wird unter dem echten Ausspiel-Subpath /trischach/ serviert.
// Erwartet: Der SW installiert (Precache), und nach einer Offline-Umschaltung
// rendert das Brett aus dem Cache weiter — inkl. der dynamisch importierten
// Chunks (game/board/ai-core/puzzle …), die im Precache enthalten sein müssen.
//
// Historischer Defekt: STATIC_ASSETS nutzte absolute Root-Pfade ("/main.js")
// und eine veraltete Chunk-Liste. Unter /trischach/ liefert der Root 404,
// cache.addAll() verwirft die gesamte Installation → SW redundant, offline
// ging gar nichts.
import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import { existsSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const DIST = join(process.cwd(), "dist");
const SUBPATH = "/trischach";
const MIME: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".map": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

test("PWA: service worker installs and the board renders offline", async ({
  page,
}) => {
  // CI-Runner sind deutlich langsamer (Vite-Dev-Server läuft parallel) —
  // Precache-Polling großzügig dimensionieren statt 20 s.
  test.setTimeout(120_000);
  test.skip(
    !existsSync(join(DIST, "index.html")),
    "dist/ fehlt — erst `npm run build` (CI baut vor Playwright)",
  );

  const server = createServer(async (req, res) => {
    try {
      const raw = req.url ?? "/";
      const p = decodeURIComponent(raw.split("?")[0] ?? "");
      if (p === "/favicon.ico") {
        res.writeHead(204);
        return res.end();
      }
      if (!p.startsWith(SUBPATH)) {
        res.writeHead(404);
        return res.end("not found");
      }
      const rel = p.slice(SUBPATH.length) || "/";
      const file = normalize(join(DIST, rel === "/" ? "index.html" : rel));
      if (!file.startsWith(DIST)) {
        res.writeHead(403);
        return res.end();
      }
      const data = await readFile(file);
      res.writeHead(200, {
        "content-type": MIME[extname(file)] || "text/plain",
      });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as { port: number }).port;

  try {
    await page.goto(`http://localhost:${port}${SUBPATH}/`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    // Auf den befüllten Precache warten (nicht nur auf reg.active — die
    // Aktivierung kann der laufenden addAll-Installation vorauslaufen, und
    // main.js landet per Laufzeit-Fetch im Cache, bevor addAll durch ist).
    // Die Chunk-Namen vergibt der Build, daher aus dist/ gelesen.
    const chunks = readdirSync(DIST).filter(
      (f) => f.endsWith(".js") && f !== "sw.js",
    );
    expect(chunks).toContain("main.js");
    expect(chunks).toContain("puzzle.js");
    const wanted = chunks.map((f) => `/${f}`);
    let precacheReady = false;
    let lastMissing: string[] = [...wanted];
    for (let attempt = 0; attempt < 120; attempt++) {
      const probe = await page
        .evaluate(async (w) => {
          const reg = await navigator.serviceWorker.getRegistration();
          const urls: string[] = [];
          for (const name of await caches.keys()) {
            const cache = await caches.open(name);
            for (const req of await cache.keys()) urls.push(req.url);
          }
          return {
            active: reg?.active?.state ?? null,
            installing: reg?.installing?.state ?? null,
            cacheNames: (await caches.keys()).length,
            urls: urls.length,
            missing: w.filter((x) => !urls.some((u) => u.endsWith(x))),
          };
        }, wanted)
        .catch((e) => ({ error: String(e), missing: [...wanted] }));
      if ("missing" in probe) lastMissing = probe.missing;
      if ("missing" in probe && probe.missing.length === 0) {
        precacheReady = true;
        break;
      }
      await page.waitForTimeout(500);
    }
    expect(
      precacheReady,
      `Precache wurde nicht vollständig (fehlend: ${lastMissing.join(", ")})`,
    ).toBe(true);

    // Der Precache muss den kompletten Chunk-Satz des Builds enthalten.
    const precached = await page.evaluate(
      async ({ subpath, chunks }) => {
        const reg = await navigator.serviceWorker.getRegistration();
        const names = await caches.keys();
        const urls: string[] = [];
        for (const name of names) {
          const cache = await caches.open(name);
          for (const req of await cache.keys()) urls.push(req.url);
        }
        const has = (suffix: string) =>
          urls.some((u) => u.endsWith(`/${suffix}`));
        return {
          caches: names,
          reg: {
            installing: reg?.installing?.state ?? null,
            waiting: reg?.waiting?.state ?? null,
            active: reg?.active?.state ?? null,
            scope: reg?.scope ?? null,
          },
          urls: urls.slice(0, 40),
          main: has("main.js"),
          fonts: urls.some((u) => u.endsWith(".woff2")),
          // Lazy-/Chunk-Dateien, die main.ts zur Laufzeit importiert:
          lazy: chunks.map(has),
          subpath,
        };
      },
      { subpath: SUBPATH, chunks },
    );
    expect(
      precached.main,
      `main.js nicht precached: ${JSON.stringify(precached)}`,
    ).toBe(true);
    expect(
      precached.lazy.every(Boolean),
      `Lazy-Chunks fehlen im Precache: ${JSON.stringify(precached)}`,
    ).toBe(true);
    expect(
      precached.fonts,
      `Selbst gehostete Fonts fehlen im Precache: ${JSON.stringify(precached)}`,
    ).toBe(true);

    // Offline-Reload: das Brett muss komplett aus dem Cache rendern.
    await page.context().setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
    await expect
      .poll(async () => page.locator("#board-svg [class*='piece']").count(), {
        timeout: 15000,
      })
      .toBeGreaterThan(20);
  } finally {
    await page.context().setOffline(false);
    await new Promise<void>((r) => {
      server.closeAllConnections();
      server.close(() => r());
    });
  }
});
