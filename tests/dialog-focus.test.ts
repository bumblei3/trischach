import { expect, test, describe, beforeEach, vi } from "vitest";
import {
  activateDialogFocus,
  deactivateDialogFocus,
  focusableElements,
  watchDialogOverlay,
} from "../js/dialog-focus.ts";

/**
 * Fokus-Fallen für modale Overlays: Fokus rein, Tab zirkuliert, Schließen
 * restauriert den Opener. Der Watcher hängt an der `.visible`-Klasse.
 */

let opener: HTMLButtonElement;
let container: HTMLDivElement;
let b1: HTMLButtonElement;
let b2: HTMLButtonElement;
let b3: HTMLButtonElement;

function tab(shift = false): void {
  const target = (document.activeElement as HTMLElement) ?? document.body;
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey: shift,
      bubbles: true,
      cancelable: true,
    }),
  );
}

function makeDialog(): void {
  document.body.innerHTML = "";
  opener = document.createElement("button");
  opener.textContent = "Opener";
  document.body.appendChild(opener);
  container = document.createElement("div");
  b1 = document.createElement("button");
  b1.textContent = "Eins";
  b2 = document.createElement("button");
  b2.textContent = "Zwei";
  b3 = document.createElement("button");
  b3.textContent = "Drei";
  container.append(b1, b2, b3);
  document.body.appendChild(container);
}

describe("activateDialogFocus", () => {
  beforeEach(() => {
    makeDialog();
    opener.focus();
  });

  test("focuses the first focusable element on activation", () => {
    activateDialogFocus(container);
    expect(document.activeElement).toBe(b1);
  });

  test("honours an explicit initial focus target", () => {
    activateDialogFocus(container, b2);
    expect(document.activeElement).toBe(b2);
  });

  test("empty container focuses itself and swallows Tab", () => {
    const empty = document.createElement("div");
    empty.textContent = "Keine Steuerung";
    document.body.appendChild(empty);
    activateDialogFocus(empty);
    expect(document.activeElement).toBe(empty);
    expect(empty.getAttribute("tabindex")).toBe("-1");
    tab();
    expect(document.activeElement).toBe(empty);
    deactivateDialogFocus(empty);
  });

  test("re-activate with a target outside the container falls back to first", () => {
    activateDialogFocus(container);
    const outsider = document.createElement("button");
    document.body.appendChild(outsider);
    activateDialogFocus(container, outsider);
    expect(document.activeElement).toBe(b1);
    deactivateDialogFocus(container);
  });

  test("Tab on the last element wraps to the first", () => {
    activateDialogFocus(container);
    b3.focus();
    tab();
    expect(document.activeElement).toBe(b1);
  });

  test("Shift+Tab on the first element wraps to the last", () => {
    activateDialogFocus(container);
    tab(true);
    expect(document.activeElement).toBe(b3);
  });

  test("release restores focus to the opener", () => {
    const handle = activateDialogFocus(container);
    handle.release();
    expect(document.activeElement).toBe(opener);
  });

  test("re-activating keeps the original restore target", () => {
    // Tutorial-Schritte tauschen den Inhalt bei offener Falle: refokussieren,
    // aber das Rückgabe-Ziel bleibt der Opener.
    activateDialogFocus(container);
    activateDialogFocus(container, b3);
    expect(document.activeElement).toBe(b3);
    deactivateDialogFocus(container);
    expect(document.activeElement).toBe(opener);
  });

  test("Escape clicks the configured close button", () => {
    const closeBtn = document.createElement("button");
    closeBtn.className = "puzzle-close-btn";
    closeBtn.textContent = "✕";
    const onClick = vi.fn();
    closeBtn.addEventListener("click", onClick);
    container.appendChild(closeBtn);

    activateDialogFocus(container, null, ".puzzle-close-btn");
    closeBtn.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(onClick).toHaveBeenCalledTimes(1);
    deactivateDialogFocus(container);
  });

  test("activating a second dialog releases the first without stealing focus", () => {
    const first = document.createElement("div");
    const fb = document.createElement("button");
    first.appendChild(fb);
    document.body.appendChild(first);

    activateDialogFocus(first);
    expect(document.activeElement).toBe(fb);
    activateDialogFocus(container);
    expect(document.activeElement).toBe(b1);
    // Release des ersten (inzwischen inaktiven) Dialogs darf nichts tun.
    deactivateDialogFocus(first);
    expect(document.activeElement).toBe(b1);
    deactivateDialogFocus(container);
  });
});

describe("focusableElements", () => {
  test("skips disabled controls, hidden inputs and tabindex=-1", () => {
    makeDialog();
    const disabled = document.createElement("button");
    disabled.disabled = true;
    const hiddenInput = document.createElement("input");
    hiddenInput.type = "hidden";
    const roving = document.createElement("div");
    roving.setAttribute("tabindex", "-1");
    const link = document.createElement("a");
    link.setAttribute("href", "#");
    container.append(disabled, hiddenInput, roving, link);

    const els = focusableElements(container);
    expect(els).toContain(b1);
    expect(els).toContain(link);
    expect(els).not.toContain(disabled);
    expect(els).not.toContain(hiddenInput);
    expect(els).not.toContain(roving);
  });
});

describe("watchDialogOverlay", () => {
  beforeEach(() => {
    makeDialog();
    opener.focus();
  });

  test("traps while .visible is present and restores on removal", async () => {
    const disconnect = watchDialogOverlay(container);
    expect(document.activeElement).toBe(opener);

    container.classList.add("visible");
    // MutationObserver liefert asynchron (Microtask).
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement).toBe(b1);

    b3.focus();
    tab();
    expect(document.activeElement).toBe(b1);

    container.classList.remove("visible");
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement).toBe(opener);
    disconnect();
  });

  test("content swap while open refocuses into the new content", async () => {
    const disconnect = watchDialogOverlay(container);
    container.classList.add("visible");
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement).toBe(b1);

    // Tutorial-Schrittwechsel: Inhalt wird ersetzt, Fokus fällt auf body.
    const fresh = document.createElement("button");
    fresh.textContent = "Weiter";
    container.innerHTML = "";
    container.appendChild(fresh);
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement).toBe(fresh);
    disconnect();
  });

  test("disconnect releases the trap and restores the opener", async () => {
    const disconnect = watchDialogOverlay(container);
    container.classList.add("visible");
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement).toBe(b1);

    disconnect();
    expect(document.activeElement).toBe(opener);
  });

  test("activates immediately when the container is already visible at watch time", () => {
    container.classList.add("visible");
    const disconnect = watchDialogOverlay(container);
    // Synchronous activation — no MutationObserver round-trip needed.
    expect(document.activeElement).toBe(b1);
    b3.focus();
    tab();
    expect(document.activeElement).toBe(b1);
    disconnect();
    expect(document.activeElement).toBe(opener);
  });

  test("a second watchDialogOverlay on the same container is a no-op", async () => {
    const disconnect = watchDialogOverlay(container);
    const disconnectAgain = watchDialogOverlay(container);
    container.classList.add("visible");
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement).toBe(b1);

    // The duplicate watcher's disconnect must not release the real trap.
    disconnectAgain();
    b3.focus();
    tab();
    expect(document.activeElement).toBe(b1);

    disconnect();
    expect(document.activeElement).toBe(opener);
  });

  test("focusableElements excludes elements reporting checkVisibility=false", () => {
    // Inactive settings tabs report hidden via checkVisibility in real
    // browsers; the trap must not cycle into them.
    Object.defineProperty(b2, "checkVisibility", { value: () => false });
    expect(focusableElements(container)).toEqual([b1, b3]);
  });

  test("non-Tab keys (incl. Escape without close selector) do not move focus", () => {
    activateDialogFocus(container);
    b2.focus();
    const letter = new KeyboardEvent("keydown", {
      key: "a",
      bubbles: true,
      cancelable: true,
    });
    b2.dispatchEvent(letter);
    expect(letter.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(b2);

    const escape = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    b2.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(b2);
    deactivateDialogFocus(container);
  });
});
