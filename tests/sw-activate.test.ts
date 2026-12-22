import { expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const swPath = join(dirname(fileURLToPath(import.meta.url)), "..", "sw.js");

test("activate löscht nur eigene alte Caches, nicht die der Nachbarseiten", async () => {
  const code = readFileSync(swPath, "utf8");
  const version = /CACHE_VERSION = "(v\d+)"/.exec(code)![1];
  const names = [
    "trischach-static-v1",
    "trischach-dynamic-v1",
    `trischach-static-${version}`,
    `trischach-dynamic-${version}`,
    "schach9x9-v9",
    "base3-v100",
    "workbox-precache-v2-https://bumblei3.github.io/mageknight/",
  ];
  const deleted: string[] = [];
  const caches = {
    keys: async () => names,
    delete: async (name: string) => deleted.push(name),
  };
  const handlers = new Map<string, (event: unknown) => void>();
  const self = {
    addEventListener: (type: string, fn: (event: unknown) => void) =>
      handlers.set(type, fn),
    clients: { claim: vi.fn() },
    skipWaiting: vi.fn(),
  };
  new Function("self", "caches", "console", code)(self, caches, {
    log: () => {},
  });

  let done: Promise<unknown> | undefined;
  handlers.get("activate")!({
    waitUntil: (promise: Promise<unknown>) => {
      done = promise;
    },
  });
  await done;

  expect(deleted).toEqual(["trischach-static-v1", "trischach-dynamic-v1"]);
});
