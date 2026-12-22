import { expect, test, describe } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { buildPrecacheList } from "../scripts/precache-list.mjs";

/**
 * Der SW-Precache wird beim Build aus dist/ generiert. Diese Tests sichern,
 * dass die Liste vollständig, subpath-sicher (relativ) und SW-selbst-frei
 * bleibt — die drei Eigenschaften, deren Verlust die PWA offline brach.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("buildPrecacheList", () => {
  test("includes every built JS chunk scope-relative", () => {
    const list = buildPrecacheList(
      [
        "main.js",
        "main.css",
        "game2.js",
        "board2.js",
        "ai-core2.js",
        "puzzle.js",
      ],
      ["icon-192.svg"],
    );
    expect(list).toContain("./main.js");
    expect(list).toContain("./main.css");
    expect(list).toContain("./game2.js");
    expect(list).toContain("./board2.js");
    expect(list).toContain("./ai-core2.js");
    expect(list).toContain("./puzzle.js");
    expect(list).toContain("./icons/icon-192.svg");
    expect(list).toContain("./index.html");
    expect(list).toContain("./manifest.json");
    expect(list).toContain("./opening-book.learned.json");
  });

  test("includes self-hosted woff2 fonts (dist root and assets/)", () => {
    const list = buildPrecacheList(
      ["main.js", "outfit-latin-400-normal.woff2"],
      [],
      ["ai-worker-abc123.js"],
    );
    expect(list).toContain("./outfit-latin-400-normal.woff2");
    // Worker-Chunk bleibt unprecached (Pass-through per Design).
    expect(list.some((e) => e.includes("ai-worker-abc123"))).toBe(false);
  });

  test("never precaches the service worker script itself", () => {
    const list = buildPrecacheList(["sw.js", "main.js"], []);
    expect(list).not.toContain("./sw.js");
    expect(list).toContain("./main.js");
  });

  test("all entries are scope-relative (no absolute root paths)", () => {
    const list = buildPrecacheList(
      ["main.js", "ai-worker.js"],
      ["icon-72.svg"],
    );
    for (const entry of list) {
      expect(entry.startsWith("./"), `${entry} ist nicht scope-relativ`).toBe(
        true,
      );
      expect(entry.startsWith("/")).toBe(false);
    }
  });

  test("ignores source maps and non-SVG icon files, dedupes", () => {
    const list = buildPrecacheList(
      ["main.js", "main.js", "main.js.map"],
      ["icon-192.svg", "generate-icons.cjs"],
    );
    expect(list.filter((e) => e === "./main.js")).toHaveLength(1);
    expect(list.some((e) => e.includes(".map"))).toBe(false);
    expect(list.some((e) => e.includes("generate-icons"))).toBe(false);
  });
});

describe("sw.js template contract", () => {
  const sw = readFileSync(join(repoRoot, "sw.js"), "utf8");

  test("contains the build-time precache placeholder", () => {
    expect(sw).toContain("/* __PRECACHE_ASSETS__ */");
  });

  test("has no absolute root asset paths left", () => {
    // "/main.js" & Co. liefen unter /trischach/ ins 404.
    expect(sw).not.toMatch(/"\/[a-z-]+\.(js|css|json|png)"/);
    expect(sw).not.toContain('"/icons/');
  });

  test("copy-assets generates the precache from dist/", () => {
    const copy = readFileSync(
      join(repoRoot, "scripts", "copy-assets.mjs"),
      "utf8",
    );
    expect(copy).toContain("buildPrecacheList");
    expect(copy).toContain("__PRECACHE_ASSETS__");
  });

  test("index.html loads no external fonts (self-hosted via Fontsource)", () => {
    const html = readFileSync(join(repoRoot, "index.html"), "utf8");
    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("fonts.gstatic.com");
    const css = readFileSync(join(repoRoot, "css", "style.css"), "utf8");
    expect(css).toContain("@fontsource/outfit/latin-400.css");
  });
});
