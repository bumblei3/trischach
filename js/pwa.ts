// PWA bootstrap: service worker registration + install prompt handling.
// Kept as a separate module (not inline) so a strict CSP
// `script-src 'self'` can block all injected/inline scripts.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

// Register Service Worker for PWA offline support.
// Race-Schutz: Dieses Modul kann erst NACH dem window-load ausgeführt werden
// (Modul-Reihenfolge hinter main.ts' Top-Level-Await) — ein reiner
// load-Listener hat das Ereignis dann schon verpasst und der SW wurde nie
// registriert (mit den schnellen selbst gehosteten Fonts deterministisch
// reproduziert). Bei readyState "complete" sofort registrieren.
if ("serviceWorker" in navigator) {
  const registerServiceWorker = () => {
    navigator.serviceWorker
      .register("sw.js")
      .then((registration) => {
        console.log("[PWA] Service Worker registered:", registration.scope);

        // Check for updates periodically
        setInterval(
          () => {
            registration.update();
          },
          60 * 60 * 1000,
        ); // Every hour
      })
      .catch((error) => {
        console.warn("[PWA] Service Worker registration failed:", error);
      });
  };

  if (document.readyState === "complete") {
    registerServiceWorker();
  } else {
    window.addEventListener("load", registerServiceWorker, { once: true });
  }
}

// Handle install prompt
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const installBtn = document.getElementById("install-btn");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e as BeforeInstallPromptEvent;
  console.log("[PWA] Install prompt available");
  if (installBtn) installBtn.style.display = "inline-block";
});

window.addEventListener("appinstalled", () => {
  console.log("[PWA] App installed");
  if (installBtn) installBtn.style.display = "none";
  deferredPrompt = null;
});

// Install button click handler
installBtn?.addEventListener("click", async () => {
  if (!deferredPrompt) {
    console.log("[PWA] No deferred prompt available");
    return;
  }
  // The prompt event is single-use: consume it up front (and hide the
  // button) so a dismissed prompt can never leave a dead button behind
  // whose next click throws InvalidStateError. A later
  // beforeinstallprompt event re-arms and re-shows the button.
  const prompt = deferredPrompt;
  deferredPrompt = null;
  if (installBtn) installBtn.style.display = "none";
  try {
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    console.log("[PWA] Install prompt outcome:", outcome);
  } catch (err) {
    console.warn("[PWA] Install prompt failed:", err);
  }
});
