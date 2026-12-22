/** Kurzer Hinweis am Bildschirmrand, verschwindet nach drei Sekunden. */
export function showHintToast(message: string): void {
  const existing = document.getElementById("puzzle-hint-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "puzzle-hint-toast";
  toast.className = "puzzle-hint-toast";
  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("visible"));

  setTimeout(() => {
    toast.classList.remove("visible");
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
