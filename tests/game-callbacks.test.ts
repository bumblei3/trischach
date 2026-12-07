/**
 * game-callbacks.test.js — exercises the optional event callbacks on Game
 * (onUpdate / onGameOver / onElimination / onPromotion). These `if (cb)` guard
 * branches were uncovered, so they never ran in the suite before.
 */
import { expect, test, describe, beforeEach, vi } from "vitest";
import { Game, GAME_STATE, GameResult } from "../js/game.ts";
import { FACTION, generateBoard } from "../js/board.ts";
import { Piece, PIECE_TYPE } from "../js/pieces.ts";
import { Hex } from "../js/hex.ts";

describe("Game event callbacks", () => {
  let game: Game;
  let boardCells;

  beforeEach(() => {
    game = new Game();
    boardCells = generateBoard();
    game.init(boardCells);
  });

  test("onUpdate fires after a normal move", () => {
    const firePawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 5));
    game.pieces = [firePawn];
    game._rebuildOccupiedMap();

    const onUpdate = vi.fn();
    game.onUpdate = onUpdate;

    game.handleCellClick(firePawn.pos);
    game.handleCellClick(new Hex(0, 4));
    expect(onUpdate).toHaveBeenCalled();
  });

  test("onPromotion fires when a pawn reaches its last rank", () => {
    // FIRE's last rank is the apex row r === -2. A FIRE pawn on (0,-1)
    // stepping to (0,-2) reaches its true promotion rank.
    const pawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, -1));
    game.pieces = [pawn];
    game._rebuildOccupiedMap();

    const onPromotion = vi.fn();
    game.onPromotion = onPromotion;

    game.handleCellClick(pawn.pos);
    const result = game.handleCellClick(new Hex(0, -2))!;
    expect(result.promotion).toBe(true);
    expect(onPromotion).toHaveBeenCalledTimes(1);
    expect(onPromotion).toHaveBeenCalledWith(pawn);
  });

  test("onPromotion survives undo (restore must not null subscriber callbacks)", () => {
    const pawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, -1));
    game.pieces = [pawn];
    game._rebuildOccupiedMap();

    const onPromotion = vi.fn();
    game.onPromotion = onPromotion;

    // First promotion reaches the last rank and completes.
    game.handleCellClick(pawn.pos);
    game.handleCellClick(new Hex(0, -2));
    expect(onPromotion).toHaveBeenCalledTimes(1);
    game.completePromotion(PIECE_TYPE.QUEEN);
    expect(pawn.type).toBe(PIECE_TYPE.QUEEN);

    // Undo the promotion: completePromotion pushed its own snapshot, so
    // the first undo restores the pending-promotion state and the second
    // the pawn move itself — pawn is a pawn again at (0,-1).
    expect(game.undo()).not.toBeNull();
    expect(game.undo()).not.toBeNull();
    expect(pawn.type).toBe(PIECE_TYPE.PAWN);
    expect(`${pawn.pos.q},${pawn.pos.r}`).toBe("0,-1");

    // Promoting again must fire the callback a second time. restore()
    // used to null onPromotion, silently killing every later promotion
    // notification (other callbacks — onUpdate etc. — were kept).
    game.handleCellClick(pawn.pos);
    const result = game.handleCellClick(new Hex(0, -2))!;
    expect(result.promotion).toBe(true);
    expect(onPromotion).toHaveBeenCalledTimes(2);
  });

  test("onGameOver fires with the winning faction when only one remains", () => {
    // Eliminate water + nature up front, fire is the sole survivor
    game.eliminatedFactions.add(FACTION.WATER);
    game.eliminatedFactions.add(FACTION.NATURE);
    game._rebuildOccupiedMap();

    const onGameOver = vi.fn();
    game.onGameOver = onGameOver;

    const firePawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 5));
    game.pieces = [firePawn];
    game._rebuildOccupiedMap();

    game.handleCellClick(firePawn.pos);
    const result = game.handleCellClick(new Hex(0, 4))!;

    expect(result.gameOver).toBe(true);
    expect(result.winner_faction).toBe(FACTION.FIRE);
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(FACTION.FIRE);
  });

  test("onElimination fires when a king is captured in combat", () => {
    // Fire beats Nature (advantage) -> the nature king dies
    const fireRook = new Piece(PIECE_TYPE.ROOK, FACTION.FIRE, new Hex(0, 4));
    const enemyKing = new Piece(PIECE_TYPE.KING, FACTION.NATURE, new Hex(0, 3));
    game.rpsEnabled = true;
    game.pieces = [fireRook, enemyKing];
    game.currentFactionIdx = 0; // fire to move
    game.currentFaction = FACTION.FIRE;
    game._rebuildOccupiedMap();

    const onElimination = vi.fn();
    game.onElimination = onElimination;

    game.handleCellClick(fireRook.pos);
    const result = game.handleCellClick(enemyKing.pos)!;

    expect(result.action).toBe("combat");
    expect(result.elimination).toBe(FACTION.NATURE);
    expect(onElimination).toHaveBeenCalledTimes(1);
    expect(onElimination).toHaveBeenCalledWith(FACTION.NATURE);
    expect(game.eliminatedFactions.has(FACTION.NATURE)).toBe(true);
  });

  test("callbacks are no-ops (never throw) when left unset", () => {
    const firePawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 5));
    game.pieces = [firePawn];
    game._rebuildOccupiedMap();
    game.onUpdate = null;
    game.onGameOver = null;
    game.onPromotion = null;
    game.onElimination = null;

    expect(() => {
      game.handleCellClick(firePawn.pos);
      game.handleCellClick(new Hex(0, 4));
    }).not.toThrow();
  });

  test("onDraw fires with 'repetition' on a threefold-repetition draw", () => {
    // The onDraw callback (game.ts) must report the draw type. Repetition is
    // one of the two draw outcomes; it was never exercised by the callback
    // suite, so the `if (this.onDraw) this.onDraw("repetition")` branch in
    // _updateDrawState stayed dark. Drive a 4-ply loop that returns to the
    // start position a 3rd time (Nature already eliminated, so the turn order
    // is just Fire -> Water) and assert onDraw received "repetition".
    game.rpsEnabled = false;
    game.eliminatedFactions.add(FACTION.NATURE);

    const fireKnight = new Piece(
      PIECE_TYPE.KNIGHT,
      FACTION.FIRE,
      new Hex(0, 0),
    );
    const waterKnight = new Piece(
      PIECE_TYPE.KNIGHT,
      FACTION.WATER,
      new Hex(0, 3),
    );
    game.pieces = [fireKnight, waterKnight];
    game._rebuildOccupiedMap();
    game.currentFactionIdx = 0; // FIRE
    game.currentFaction = FACTION.FIRE;
    game.state = GAME_STATE.SELECT_PIECE;

    const onDraw = vi.fn();
    game.onDraw = onDraw;

    // Seed the start position (as seen by _updateDrawState, currentFactionIdx
    // still 1 when it runs) twice, so the loop's return is the 3rd occurrence.
    game.currentFactionIdx = 1;
    const startHash = game._positionHash();
    game.currentFactionIdx = 0;
    game._positionHistory = new Map([
      [startHash, 2],
      ["some-other-pos", 1],
    ]);

    const play = (from: Hex, to: Hex): GameResult => {
      game.handleCellClick(from);
      return game.handleCellClick(to)!;
    };
    play(new Hex(0, 0), new Hex(-2, 1)); // Fire out
    play(new Hex(0, 3), new Hex(-1, 2)); // Water out
    play(new Hex(-2, 1), new Hex(0, 0)); // Fire back
    const last = play(new Hex(-1, 2), new Hex(0, 3)); // Water back -> start again

    expect(game.state).toBe(GAME_STATE.DRAW_REPETITION);
    expect(last.draw).toBe(true);
    expect(onDraw).toHaveBeenCalledTimes(1);
    expect(onDraw).toHaveBeenCalledWith("repetition");
  });

  test("onDraw fires with '50move' when the 50-move rule triggers", () => {
    // The second draw outcome: a quiet move that reaches 100 half-moves must
    // invoke onDraw("50move"). Mirrors the repetition case above for the
    // other branch of _updateDrawState. Seed the clock at 99 and play one
    // quiet knight move so it hits 100.
    game.rpsEnabled = false;
    game.eliminatedFactions.add(FACTION.NATURE);

    const fireKnight = new Piece(
      PIECE_TYPE.KNIGHT,
      FACTION.FIRE,
      new Hex(0, 0),
    );
    const waterKnight = new Piece(
      PIECE_TYPE.KNIGHT,
      FACTION.WATER,
      new Hex(0, 3),
    );
    game.pieces = [fireKnight, waterKnight];
    game._rebuildOccupiedMap();
    game.currentFactionIdx = 0; // FIRE
    game.currentFaction = FACTION.FIRE;
    game.state = GAME_STATE.SELECT_PIECE;
    game._halfmoveClock = 99; // one more half-move reaches the 100 limit

    const onDraw = vi.fn();
    game.onDraw = onDraw;

    game.handleCellClick(new Hex(0, 0));
    const result = game.handleCellClick(new Hex(-2, 1))!;

    expect(result.action).toBe("move");
    expect(game.state).toBe(GAME_STATE.DRAW_50MOVE);
    expect(result.draw).toBe(true);
    expect(onDraw).toHaveBeenCalledTimes(1);
    expect(onDraw).toHaveBeenCalledWith("50move");
  });

  // The tests above cover the combat-king-capture elimination call site
  // (game.ts onElimination in combat) and the main move-path onGameOver.
  // The OTHER call sites — checkmate/stalemate elimination, game over via
  // promotion, onUpdate after promotion/undo — had their `if (cb) cb()`
  // lines never executed with a callback set. These tests close that gap.

  function setupMatedFire(): Piece {
    game.rpsEnabled = false;
    const waterPawn = new Piece(PIECE_TYPE.PAWN, FACTION.WATER, new Hex(2, 2));
    game.pieces = [
      new Piece(PIECE_TYPE.KING, FACTION.FIRE, new Hex(0, 0)),
      new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(1, 0)),
      new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(1, -1)),
      new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, -1)),
      new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(-1, 0)),
      new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(-1, 1)),
      new Piece(PIECE_TYPE.ROOK, FACTION.WATER, new Hex(0, 3)),
      waterPawn,
    ];
    game._rebuildOccupiedMap();
    game.currentFactionIdx = 1; // WATER to move
    game.currentFaction = FACTION.WATER;
    game.state = GAME_STATE.SELECT_PIECE;
    return waterPawn;
  }

  test("onElimination fires when a move checkmates the next faction", () => {
    const waterPawn = setupMatedFire();
    const onElimination = vi.fn();
    game.onElimination = onElimination;

    game.handleCellClick(waterPawn.pos);
    const result = game.handleCellClick(game.validMoves[0]!)!;

    expect(result.checkmate).toBe(FACTION.FIRE);
    expect(result.elimination).toBe(FACTION.FIRE);
    expect(onElimination).toHaveBeenCalledTimes(1);
    expect(onElimination).toHaveBeenCalledWith(FACTION.FIRE);
    const fireKing = game.pieces.find(
      (p) => p.faction === FACTION.FIRE && p.type === PIECE_TYPE.KING,
    )!;
    expect(fireKing.alive).toBe(false);
    expect(game.capturedPieces[FACTION.WATER]).toContain(fireKing);
    // Water + Nature still alive -> the game continues.
    expect(result.gameOver).toBeFalsy();
    expect(game.state).not.toBe(GAME_STATE.GAME_OVER);
  });

  test("onGameOver fires when checkmate elimination leaves one faction", () => {
    const waterPawn = setupMatedFire();
    game.eliminatedFactions.add(FACTION.NATURE);
    const onElimination = vi.fn();
    const onGameOver = vi.fn();
    game.onElimination = onElimination;
    game.onGameOver = onGameOver;

    game.handleCellClick(waterPawn.pos);
    const result = game.handleCellClick(game.validMoves[0]!)!;

    expect(result.checkmate).toBe(FACTION.FIRE);
    expect(result.gameOver).toBe(true);
    expect(result.winner_faction).toBe(FACTION.WATER);
    expect(onElimination).toHaveBeenCalledTimes(1);
    expect(onElimination).toHaveBeenCalledWith(FACTION.FIRE);
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(FACTION.WATER);
    expect(game.state).toBe(GAME_STATE.GAME_OVER);
  });

  test("onElimination fires when a move stalemates the next faction", () => {
    game.rpsEnabled = false;
    const waterKing = new Piece(PIECE_TYPE.KING, FACTION.WATER, new Hex(7, -7));
    const firePawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 4));
    game.pieces = [
      waterKing,
      new Piece(PIECE_TYPE.KING, FACTION.FIRE, new Hex(0, 5)),
      new Piece(PIECE_TYPE.KING, FACTION.NATURE, new Hex(-3, 3)),
      firePawn,
    ];
    game._rebuildOccupiedMap();
    game.currentFactionIdx = 0;
    game.currentFaction = FACTION.FIRE;
    game.state = GAME_STATE.SELECT_PIECE;

    const onElimination = vi.fn();
    game.onElimination = onElimination;

    game.handleCellClick(firePawn.pos);
    const result = game.handleCellClick(game.validMoves[0]!)!;

    expect(result.stalemate).toBe(FACTION.WATER);
    expect(result.elimination).toBe(FACTION.WATER);
    expect(onElimination).toHaveBeenCalledTimes(1);
    expect(onElimination).toHaveBeenCalledWith(FACTION.WATER);
    expect(waterKing.alive).toBe(false);
    // Attribution follows the mover (Fire), not the next faction in turn.
    expect(game.capturedPieces[FACTION.FIRE]).toContain(waterKing);
  });

  test("onGameOver fires when a promotion ends the game", () => {
    for (const p of game.pieces) {
      if (p.faction !== FACTION.FIRE) p.alive = false;
    }
    game.eliminatedFactions.add(FACTION.WATER);
    game.eliminatedFactions.add(FACTION.NATURE);
    game._rebuildOccupiedMap();

    const pawn = game.pieces.find(
      (p) => p.faction === FACTION.FIRE && p.type === PIECE_TYPE.PAWN,
    )!;
    game.pendingPromotion = pawn;
    const onGameOver = vi.fn();
    game.onGameOver = onGameOver;

    const result = game.completePromotion(PIECE_TYPE.QUEEN)!;

    expect(result.gameOver).toBe(true);
    expect(result.winner_faction).toBe(FACTION.FIRE);
    expect(onGameOver).toHaveBeenCalledTimes(1);
    expect(onGameOver).toHaveBeenCalledWith(FACTION.FIRE);
    expect(game.state).toBe(GAME_STATE.GAME_OVER);
  });

  test("onUpdate fires after a normal promotion and the turn advances", () => {
    const pawn = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, -1));
    game.pieces = [
      pawn,
      new Piece(PIECE_TYPE.KING, FACTION.FIRE, new Hex(0, 0)),
      new Piece(PIECE_TYPE.KING, FACTION.WATER, new Hex(-6, 6)),
      new Piece(PIECE_TYPE.KING, FACTION.NATURE, new Hex(2, -2)),
    ];
    game._rebuildOccupiedMap();
    game.pendingPromotion = pawn;
    const onUpdate = vi.fn();
    game.onUpdate = onUpdate;

    const result = game.completePromotion(PIECE_TYPE.QUEEN)!;

    expect(pawn.type).toBe(PIECE_TYPE.QUEEN);
    expect(result.inCheck).toBe(false);
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(game.pendingPromotion).toBeNull();
    expect(game.currentFaction).toBe(FACTION.WATER);
    expect(game.state).toBe(GAME_STATE.SELECT_PIECE);
  });

  test("undo fires onUpdate and restore rebuilds capturedPieces from the snapshot", () => {
    game.rpsEnabled = true;
    const attacker = new Piece(PIECE_TYPE.PAWN, FACTION.FIRE, new Hex(0, 1));
    const defender1 = new Piece(PIECE_TYPE.PAWN, FACTION.NATURE, new Hex(0, 0));
    const defender2 = new Piece(
      PIECE_TYPE.PAWN,
      FACTION.NATURE,
      new Hex(0, -1),
    );
    game.pieces = [attacker, defender1, defender2];
    game._rebuildOccupiedMap();
    game.currentFactionIdx = 0;
    game.currentFaction = FACTION.FIRE;
    game.state = GAME_STATE.SELECT_PIECE;

    // Fire pawn captures both nature pawns in two moves (turn reset between).
    game.handleCellClick(new Hex(0, 1));
    game.handleCellClick(new Hex(0, 0));
    expect(defender1.alive).toBe(false);
    game.currentFactionIdx = 0;
    game.currentFaction = FACTION.FIRE;
    game.state = GAME_STATE.SELECT_PIECE;
    game.handleCellClick(new Hex(0, 0));
    game.handleCellClick(new Hex(0, -1));
    expect(defender2.alive).toBe(false);
    expect(game.capturedPieces[FACTION.FIRE]).toHaveLength(2);

    const onUpdate = vi.fn();
    game.onUpdate = onUpdate;
    const restored = game.undo()!;

    expect(restored).not.toBeNull();
    expect(onUpdate).toHaveBeenCalledTimes(1);
    // Restore replaced the piece objects — re-find by id.
    const revived2 = game.pieces.find((p) => p.id === defender2.id)!;
    expect(revived2.alive).toBe(true);
    expect(`${revived2.pos.q},${revived2.pos.r}`).toBe("0,-1");
    const attackerBack = game.pieces.find((p) => p.id === attacker.id)!;
    expect(`${attackerBack.pos.q},${attackerBack.pos.r}`).toBe("0,0");
    // The snapshot predates capture #2 but includes capture #1: the
    // captured list is rebuilt with defender1 only.
    expect(game.capturedPieces[FACTION.FIRE]).toHaveLength(1);
    expect(game.capturedPieces[FACTION.FIRE][0]!.id).toBe(defender1.id);
  });
});
