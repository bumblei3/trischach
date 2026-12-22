// Global test setup - suppress expected warnings
const originalWarn = console.warn;

console.warn = (...args) => {
  if (args.join(" ").includes("Web Worker not supported")) return;
  originalWarn(...args);
};
