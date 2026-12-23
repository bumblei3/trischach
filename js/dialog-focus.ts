/**
 * dialog-focus.ts – Fokus-Falle für modale Overlays.
 *
 * Aktiviert beim Öffnen eines Dialogs (`.visible`-Klasse am Overlay):
 * Fokus geht ins Overlay, Tab/Shift+Tab zirkulieren innerhalb, beim Schließen
 * wird der Fokus auf das öffnende Element zurückgegeben. Optional schließt
 * Escape über einen konfigurierten Schließen-Button.
 *
 * `watchDialogOverlay` beobachtet die `.visible`-Klasse (und Inhaltswechsel)
 * per MutationObserver — damit greift die Falle unabhängig davon, welche
 * Stelle im Code das Overlay öffnet oder schließt.
 */

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]),' +
  ' select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface DialogFocusHandle {
  release: () => void;
}

interface WatchOptions {
  /** Erstziel des Fokus beim Öffnen (Standard: erstes fokussierbares Element). */
  resolveInitialFocus?: (container: HTMLElement) => HTMLElement | null;
  /** CSS-Selektor eines Schließen-Buttons, den Escape auslöst (optional). */
  closeOnEscapeSelector?: string;
}

type FocusableEl = HTMLElement & { checkVisibility?: () => boolean };

/** Alle aktuell fokussierbaren Elemente im Container (sichtbar, nicht deaktiviert). */
export function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((el) => {
    const f = el as FocusableEl;
    // Versteckte Elemente (z. B. inaktive Settings-Tabs) nicht mitnehmen.
    // checkVisibility fehlt in manchen Test-DOMs — dann nicht filtern.
    if (typeof f.checkVisibility === "function" && !f.checkVisibility()) {
      return false;
    }
    return true;
  });
}

function focusElement(el: HTMLElement | null | undefined): void {
  if (el && typeof el.focus === "function") el.focus();
}

interface Trap {
  container: HTMLElement;
  previouslyFocused: Element | null;
  onKeyDown: (e: KeyboardEvent) => void;
  handle: DialogFocusHandle;
}

// Nur ein Dialog trappt gleichzeitig (oberster gewinnt).
const traps = new Map<HTMLElement, Trap>();

function releaseTrap(container: HTMLElement, restoreFocus: boolean): void {
  const trap = traps.get(container);
  if (!trap) return;
  traps.delete(container);
  document.removeEventListener("keydown", trap.onKeyDown, true);
  const prev = trap.previouslyFocused;
  const active = document.activeElement;
  const focusIsInsideOrLost =
    container.contains(active) || active === document.body || active === null;
  if (
    restoreFocus &&
    prev &&
    document.contains(prev) &&
    focusIsInsideOrLost &&
    typeof (prev as HTMLElement).focus === "function"
  ) {
    (prev as HTMLElement).focus();
  }
}

/**
 * Aktiviert die Falle für `container` und fokussiert `initialFocus`
 * (oder das erste fokussierbare Element). Erneutes Aktivieren desselben
 * Containers behält das ursprüngliche Rückgabe-Ziel und fokussiert nur neu
 * (z. B. beim Weiterblättern im Tutorial, wo der Inhalt getauscht wird).
 */
export function activateDialogFocus(
  container: HTMLElement,
  initialFocus?: HTMLElement | null,
  closeOnEscapeSelector?: string,
): DialogFocusHandle {
  const existing = traps.get(container);
  if (existing) {
    focusElement(
      initialFocus && container.contains(initialFocus)
        ? initialFocus
        : (focusableElements(container)[0] ?? container),
    );
    return existing.handle;
  }

  // Ein anderer aktiver Dialog gibt die Falle still ab (kein Fokus-Klau).
  for (const other of [...traps.keys()]) releaseTrap(other, false);

  const previouslyFocused = document.activeElement;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && closeOnEscapeSelector) {
      const closeBtn = container.querySelector<HTMLElement>(
        closeOnEscapeSelector,
      );
      if (closeBtn) {
        e.preventDefault();
        closeBtn.click();
      }
      return;
    }
    if (e.key !== "Tab") return;
    const els = focusableElements(container);
    if (els.length === 0) {
      e.preventDefault();
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    const idx = active ? els.indexOf(active) : -1;
    if (e.shiftKey) {
      if (idx <= 0) {
        e.preventDefault();
        focusElement(els[els.length - 1]);
      }
    } else if (idx === -1 || idx === els.length - 1) {
      e.preventDefault();
      focusElement(els[0]);
    }
    // Sonst: natürlicher Tab innerhalb des Containers.
  };

  const trap: Trap = {
    container,
    previouslyFocused,
    onKeyDown,
    handle: {
      release: () => releaseTrap(container, true),
    },
  };
  traps.set(container, trap);
  document.addEventListener("keydown", onKeyDown, true);

  const target =
    initialFocus && container.contains(initialFocus)
      ? initialFocus
      : (focusableElements(container)[0] ?? container);
  if (target === container && !container.hasAttribute("tabindex")) {
    container.setAttribute("tabindex", "-1");
  }
  focusElement(target);
  return trap.handle;
}

/** Gibt die Falle für `container` frei und restauriert den Fokus. */
export function deactivateDialogFocus(container: HTMLElement): void {
  releaseTrap(container, true);
}

const watched = new WeakSet<HTMLElement>();

/**
 * Hält die Falle an die `.visible`-Klasse eines Overlays gekoppelt.
 * Wird die `.visible` entfernt, wird freigegeben und der Fokus restauriert;
 * wird der Inhalt bei offenem Overlay getauscht (Tutorial-Schritte,
 * Puzzle-Ergebnis) und der Fokus geht dabei verloren (→ body), wird er auf
 * das Anfangsziel zurückgeholt. Gibt eine Disconnect-Funktion zurück.
 */
export function watchDialogOverlay(
  container: HTMLElement,
  options?: WatchOptions,
): () => void {
  if (watched.has(container)) return () => {};
  watched.add(container);

  const resolveInitial = () =>
    options?.resolveInitialFocus?.(container) ?? null;

  // A closed overlay is only transparent: keep Tab away from its buttons.
  const syncInert = () => {
    container.inert = !container.classList.contains("visible");
  };
  syncInert();

  const observer = new MutationObserver(() => {
    syncInert();
    if (!container.classList.contains("visible")) {
      deactivateDialogFocus(container);
      return;
    }
    if (!traps.has(container)) {
      activateDialogFocus(
        container,
        resolveInitial(),
        options?.closeOnEscapeSelector,
      );
      return;
    }
    const active = document.activeElement;
    if (active === null || active === document.body) {
      focusElement(
        resolveInitial() ?? focusableElements(container)[0] ?? container,
      );
    }
  });
  observer.observe(container, {
    attributes: true,
    attributeFilter: ["class"],
    childList: true,
    subtree: true,
  });

  if (container.classList.contains("visible")) {
    activateDialogFocus(
      container,
      resolveInitial(),
      options?.closeOnEscapeSelector,
    );
  }

  return () => {
    observer.disconnect();
    container.inert = false;
    watched.delete(container);
    deactivateDialogFocus(container);
  };
}
