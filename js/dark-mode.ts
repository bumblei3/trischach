/**
 * Light and dark theme. Storage access is guarded: blocked storage (sandboxed
 * iframe, private mode) must not abort the start of the app.
 */

const button = () => document.getElementById("dark-mode-btn");

export function loadDarkModePreference(): void {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem("trischach-dark-mode");
  } catch {
    saved = null;
  }
  if (saved === "light") {
    document.documentElement.setAttribute("data-theme", "light");
    button()?.classList.add("active");
  } else {
    document.documentElement.removeAttribute("data-theme");
    button()?.classList.remove("active");
  }
}

function persistDarkMode(value: string): void {
  try {
    localStorage.setItem("trischach-dark-mode", value);
  } catch (e) {
    console.warn("Failed to save dark mode:", e);
  }
}

export function toggleDarkMode(): void {
  const isLight =
    document.documentElement.getAttribute("data-theme") === "light";
  if (isLight) {
    document.documentElement.removeAttribute("data-theme");
    button()?.classList.remove("active");
    persistDarkMode("dark");
  } else {
    document.documentElement.setAttribute("data-theme", "light");
    button()?.classList.add("active");
    persistDarkMode("light");
  }
}
