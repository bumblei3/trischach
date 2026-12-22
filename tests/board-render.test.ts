/**
 * board-render.test.js — focused tests for BoardRenderer rendering/state
 * methods (renderPiece, setRotation, highlightCells, clearHighlights,
 * selectCell, removePiece). These exercise the
 * DOM-building branches that the rotate-gesture tests do not cover, with
 * real DOM assertions rather than "does not throw" only.
 */
import { expect, test, describe, beforeEach } from "vitest";
import { BoardRenderer, FACTION } from "../js/board.ts";
import { Hex } from "../js/hex.ts";
import { Piece, PIECE_TYPE } from "../js/pieces.ts";
import type { Faction } from "../js/types.ts";

describe("BoardRenderer — rendering & state", () => {
  let svgContainer: SVGSVGElement;
  let renderer: BoardRenderer;

  beforeEach(() => {
    document.body.innerHTML = '<svg id="board-svg"></svg>';
    svgContainer = document.getElementById(
      "board-svg",
    ) as unknown as SVGSVGElement;
    renderer = new BoardRenderer(svgContainer);
    renderer.render();
  });

  function makePiece(
    _id: string,
    faction: Faction,
    q: number,
    r: number,
    _symbol = "P",
  ): Piece {
    return new Piece(PIECE_TYPE.PAWN, faction, new Hex(q, r));
  }

  test("renderPiece adds a .piece group with the correct id and symbol", () => {
    const p = makePiece("p1", FACTION.FIRE, 0, 0, "♙");
    renderer.renderPiece(p);
    const el = renderer.pieceElements.get(p.id)!.element;
    expect(el.classList.contains("piece")).toBe(true);
    expect(el.classList.contains("piece-fire")).toBe(true);
    expect(el.dataset.pieceId).toBe(p.id);
    const symbol = el.querySelector(".piece-symbol")!;
    expect(symbol.textContent).toBe(p.symbol);
  });

  test("setRotation stores the angle", () => {
    renderer.setRotation(120);
    expect(renderer.currentRotation).toBe(120);
  });

  test("highlightCells adds the requested class to the target hex", () => {
    const cell = Array.from(renderer.cells.values())[0]!;
    renderer.highlightCells([cell.hex], "highlight-attack");
    const el = renderer.hexElements.get(cell.hex.key)!;
    expect(el.polygon.classList.contains("highlight-attack")).toBe(true);
    // default class when none supplied
    const cell2 = Array.from(renderer.cells.values())[1]!;
    renderer.highlightCells([cell2.hex]);
    const el2 = renderer.hexElements.get(cell2.hex.key)!;
    expect(el2.polygon.classList.contains("highlight-move")).toBe(true);
  });

  test("clearHighlights removes all highlight classes", () => {
    const cells = Array.from(renderer.cells.values()).slice(0, 3);
    renderer.highlightCells([cells[0]!.hex], "highlight-attack");
    renderer.highlightCells([cells[1]!.hex], "highlight-check");
    renderer.clearHighlights();
    for (const c of cells) {
      const el = renderer.hexElements.get(c.hex.key)!;
      expect(el.polygon.classList.contains("highlight-attack")).toBe(false);
      expect(el.polygon.classList.contains("highlight-check")).toBe(false);
      expect(el.polygon.classList.contains("highlight-move")).toBe(false);
    }
  });

  test("selectCell / clearSelection toggle the selected class", () => {
    const cell = Array.from(renderer.cells.values())[0]!;
    renderer.selectCell(cell.hex);
    const el = renderer.hexElements.get(cell.hex.key)!;
    expect(el.polygon.classList.contains("selected")).toBe(true);
    renderer.clearSelection();
    expect(el.polygon.classList.contains("selected")).toBe(false);
  });

  test("removePiece deletes the piece element from the DOM", () => {
    const p = makePiece("p2", FACTION.WATER, 1, 1, "♟");
    renderer.renderPiece(p);
    expect(renderer.pieceElements.has(p.id)).toBe(true);
    renderer.removePiece(p.id);
    expect(renderer.pieceElements.has(p.id)).toBe(false);
  });

  test("renderPiece re-renders an existing piece id without leaking elements", () => {
    const p = makePiece("p4", FACTION.FIRE, 0, 0, "♙");
    renderer.renderPiece(p);
    renderer.renderPiece(p); // second render of same id
    const groups = svgContainer.querySelectorAll(`[data-piece-id="${p.id}"]`);
    expect(groups.length).toBe(1);
  });

  test("a moved piece glides from its old hex, an unmoved one does not", () => {
    const p = makePiece("p7", FACTION.FIRE, 0, 0, "♙");
    renderer.renderPiece(p);
    const element = () => renderer.pieceElements.get(p.id)!.element;
    expect(element().classList.contains("piece-slide")).toBe(false);

    const from = element().getAttribute("transform");
    p.pos = new Hex(0, 1);
    renderer.renderPiece(p);
    const style = element().style;
    const at = (end: "from" | "to") =>
      `translate(${parseFloat(style.getPropertyValue(`--${end}-x`))},${parseFloat(style.getPropertyValue(`--${end}-y`))})`;
    expect(element().classList.contains("piece-slide")).toBe(true);
    expect(at("from")).toBe(from);
    expect(at("to")).toBe(element().getAttribute("transform"));

    renderer.renderPiece(p);
    expect(element().classList.contains("piece-slide")).toBe(false);
  });

  test("slideAttacker moves only the drawing, above the other pieces", () => {
    const attacker = makePiece("p8", FACTION.FIRE, 0, 0, "♙");
    const defender = makePiece("p9", FACTION.NATURE, 0, 1, "♟");
    renderer.renderPiece(attacker);
    renderer.renderPiece(defender);
    renderer.slideAttacker(attacker.id, defender.pos);
    const { element, hexKey } = renderer.pieceElements.get(attacker.id)!;
    expect(element.classList.contains("piece-slide")).toBe(true);
    expect(element.parentElement!.lastElementChild).toBe(element);
    expect(hexKey).toBe("0,0");
    expect(() => renderer.slideAttacker("none", defender.pos)).not.toThrow();
  });

  test("the last move gets one line below the pieces", () => {
    renderer.renderPiece(makePiece("p10", FACTION.FIRE, 0, 1, "♙"));
    const lines = () => svgContainer.querySelectorAll(".last-move-trail");
    renderer.highlightLastMove(new Hex(0, 0), new Hex(0, 1));
    renderer.highlightLastMove(new Hex(0, 0), new Hex(0, 1));
    expect(lines()).toHaveLength(1);
    const piece = svgContainer.querySelector(".piece")!;
    expect(
      lines()[0]!.compareDocumentPosition(piece) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    renderer.clearLastMove();
    expect(lines()).toHaveLength(0);
  });

  test("setRotation counter-rotates piece symbols so they stay upright", () => {
    const p = makePiece("p5", FACTION.FIRE, 0, 0, "♙");
    renderer.renderPiece(p);
    renderer.setRotation(120);
    expect(renderer.currentRotation).toBe(120);
    // The piece symbol must be rotated by -currentRotation so it remains
    // readable when the whole board is rotated.
    const el = renderer.pieceElements.get(p.id)!.element;
    const symbol = el.querySelector(".piece-symbol") as HTMLElement;
    expect(symbol.style.transform).toContain("rotate(-120deg)");
  });

  test("setRotation back to 0 restores upright symbols", () => {
    const p = makePiece("p6", FACTION.WATER, 1, 1, "♟");
    renderer.renderPiece(p);
    renderer.setRotation(240);
    renderer.setRotation(0);
    const el = renderer.pieceElements.get(p.id)!.element;
    const symbol = el.querySelector(".piece-symbol") as HTMLElement;
    expect(symbol.style.transform).toContain("rotate(0deg)");
  });
});
