import { expect, test, describe, beforeEach, vi } from "vitest";
import { BoardRenderer, FACTION } from "../js/board.ts";
import { Hex } from "../js/hex.ts";
import type { Piece } from "../js/types.ts";

/**
 * Tastatur-Bedienung des Bretts: Roving-Tabindex (genau ein Tab-Stopp statt 66),
 * Pfeiltasten-Navigation über das Hexgitter (inkl. Brett-Rotation) und das
 * Figuren-aria-label, das Screenreader beim Fokussieren einer Zelle vorlesen.
 */

let renderer: BoardRenderer;

function cellEl(q: number, r: number): SVGGElement {
  return renderer.hexElements.get(`${q},${r}`)!.group;
}

function keydown(el: SVGGElement, key: string): void {
  el.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
}

/** Keys aller Zellen mit tabindex="0" — muss immer genau einer sein. */
function tabStopKeys(): string[] {
  return [...renderer.hexElements.entries()]
    .filter(([, e]) => e.group.getAttribute("tabindex") === "0")
    .map(([key]) => key);
}

function makePiece(pos: Hex, type: Piece["type"] = "king"): Piece {
  return {
    id: "kb-piece",
    type,
    faction: FACTION.FIRE,
    pos,
    symbol: "K",
    alive: true,
    hasMoved: false,
  };
}

describe("Board keyboard navigation (roving tabindex)", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    const svg = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    ) as unknown as SVGSVGElement;
    document.body.appendChild(svg);
    renderer = new BoardRenderer(svg);
    renderer.render();
  });

  test("exactly one cell is a tab stop (the first), all others are -1", () => {
    expect(tabStopKeys()).toEqual(["0,0"]);
    const negatives = [...renderer.hexElements.values()].filter(
      (e) => e.group.getAttribute("tabindex") === "-1",
    );
    expect(negatives).toHaveLength(65);
  });

  test("ArrowRight moves the tab stop to the east neighbour, ArrowLeft back", () => {
    keydown(cellEl(0, 0), "ArrowRight");
    expect(tabStopKeys()).toEqual(["1,0"]);
    keydown(cellEl(1, 0), "ArrowLeft");
    expect(tabStopKeys()).toEqual(["0,0"]);
  });

  test("ArrowUp/ArrowDown round-trip along the NE/SW axis", () => {
    keydown(cellEl(0, 2), "ArrowUp");
    expect(tabStopKeys()).toEqual(["1,1"]);
    keydown(cellEl(1, 1), "ArrowDown");
    expect(tabStopKeys()).toEqual(["0,2"]);
  });

  test("arrow at the board edge stays put (no wrap, no crash)", () => {
    cellEl(-7, 7).dispatchEvent(new Event("focus"));
    keydown(cellEl(-7, 7), "ArrowLeft");
    expect(cellEl(-7, 7).getAttribute("tabindex")).toBe("0");
    expect(tabStopKeys()).toEqual(["-7,7"]);
  });

  test("arrows honour the 120° board rotation", () => {
    renderer.setRotation(120);
    // Auf dem um 120° gedrehten Brett liegt rechts der NW-Nachbar (0,-1).
    keydown(cellEl(0, 2), "ArrowRight");
    expect(tabStopKeys()).toEqual(["0,1"]);
  });

  test("focusing a cell by any means moves the roving tab stop there", () => {
    cellEl(-1, 2).dispatchEvent(new Event("focus"));
    expect(tabStopKeys()).toEqual(["-1,2"]);
  });

  test("pointerdown moves the roving tab stop to the clicked cell", () => {
    cellEl(0, 5).dispatchEvent(new Event("pointerdown"));
    expect(tabStopKeys()).toEqual(["0,5"]);
  });

  test("Enter and Space still select the focused cell", () => {
    const onCellClick = vi.fn();
    renderer.onCellClick = onCellClick;
    keydown(cellEl(0, 0), "Enter");
    keydown(cellEl(0, 0), " ");
    expect(onCellClick).toHaveBeenCalledTimes(2);
    expect(onCellClick.mock.calls[0]![0].key).toBe("0,0");
  });
});

describe("Board cell aria-labels (screenreader piece info)", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    const svg = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg",
    ) as unknown as SVGSVGElement;
    document.body.appendChild(svg);
    renderer = new BoardRenderer(svg);
    renderer.render();
  });

  test("empty base cell names its zone in German", () => {
    expect(cellEl(0, 6).getAttribute("aria-label")).toBe("Hex 0,6 (Feuer)");
    expect(cellEl(0, 0).getAttribute("aria-label")).toBe("Hex 0,0");
  });

  test("renderPiece writes piece + faction into the cell label and hides the glyph group", () => {
    renderer.renderPiece(makePiece(new Hex(0, 6)));
    expect(cellEl(0, 6).getAttribute("aria-label")).toBe(
      "Hex 0,6, Feuer König",
    );
    const pieceEl = document.querySelector(
      '[data-piece-id="kb-piece"]',
    ) as SVGGElement;
    expect(pieceEl.getAttribute("aria-hidden")).toBe("true");
  });

  test("removePiece restores the plain zone label", () => {
    renderer.renderPiece(makePiece(new Hex(0, 6)));
    renderer.removePiece("kb-piece");
    expect(cellEl(0, 6).getAttribute("aria-label")).toBe("Hex 0,6 (Feuer)");
  });

  test("animateMove carries the piece label to the target cell", async () => {
    const piece = makePiece(new Hex(0, 6));
    renderer.renderPiece(piece);
    const done = renderer.animateMove(
      { id: piece.id, pos: piece.pos },
      piece.pos,
      new Hex(0, 5),
    );
    // Das Label wechselt synchron mit dem Zug, nicht erst nach der Animation.
    expect(cellEl(0, 5).getAttribute("aria-label")).toBe(
      "Hex 0,5, Feuer König",
    );
    expect(cellEl(0, 6).getAttribute("aria-label")).toBe("Hex 0,6 (Feuer)");
    await done;
  });
});
