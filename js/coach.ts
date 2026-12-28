/**
 * Solo UX coach helpers for TriSchach: RPS capture previews + "what now?" messages.
 * Pure functions — no DOM dependency (easy to unit-test).
 */
import { getRPSResult } from "./board.ts";
import { attackResult, isDuel, isDuelCapture } from "./duel.ts";
import { t } from "./i18n.ts";
import type { Faction, RPSResult, Piece } from "./types.ts";
import type { Hex } from "./hex.ts";

export type CoachTone = "info" | "check" | "rps-good" | "rps-bad" | "warn";

export interface CoachMessage {
  text: string;
  tone: CoachTone;
}

export interface RpsBuckets {
  advantage: Hex[];
  disadvantage: Hex[];
}

const FACTION_EMOJI: Record<Faction, string> = {
  fire: "🔥",
  water: "🌊",
  nature: "🌿",
};

/** Short label for an RPS outcome from the attacker's perspective. */
export function describeRps(rps: RPSResult): string {
  if (rps === "advantage") return t("rpsAdvantage");
  if (rps === "disadvantage") return t("rpsDisadvantage");
  return t("rpsNeutral");
}

/** Title/tooltip for a capture cell. */
export function rpsCaptureTitle(
  attacker: Faction,
  defender: Faction,
  rps: RPSResult,
): string {
  const a = FACTION_EMOJI[attacker] || attacker;
  const d = FACTION_EMOJI[defender] || defender;
  return `${a} → ${d}: ${describeRps(rps)}`;
}

/** Build title from pieces; with `game` a duel is taken into account. */
export function rpsCaptureTitleFromPieces(
  attacker: Piece,
  defender: Piece,
  game?: Parameters<typeof isDuel>[0],
): string {
  if (game && isDuelCapture(game, attacker, defender)) return t("rpsDuel");
  const rps = getRPSResult(attacker.faction, defender.faction);
  return rpsCaptureTitle(attacker.faction, defender.faction, rps);
}

/** In a duel: what the weaker side may capture now, or has to fear. */
function duelText(game: {
  currentFaction: Faction;
  eliminatedFactions: Set<Faction>;
  duelThreats?: number;
}): string {
  const rival = (["fire", "water", "nature"] as Faction[]).find(
    (f) => f !== game.currentFaction && !game.eliminatedFactions.has(f),
  )!;
  if (getRPSResult(game.currentFaction, rival) === "disadvantage") {
    return t("coachDuelWeaker");
  }
  return t(game.duelThreats ? "coachDuelThreat" : "coachDuelStronger", {
    faction: t(`faction-${rival}`),
  });
}

/** Prompt to pick a piece; at the start with the moves left without check. */
function graceText(left: number): string {
  if (left <= 0) return t("coachSelectFigure");
  return left === 1
    ? t("coachGraceLast")
    : t("coachGrace", { n: String(left) });
}

/**
 * Coach line for the current game state (solo human or AI turn).
 * @param game Minimal game surface used by the UI
 */
export function getCoachMessage(game: {
  state: string;
  currentFaction: Faction;
  rpsEnabled: boolean;
  selectedPiece: Piece | null;
  validMoves: Hex[];
  validAttacks: Hex[];
  isKingInCheck: (_f: Faction) => boolean;
  getPieceAt: (_h: Hex) => Piece | null | undefined;
  isAIFaction?: (_f: Faction) => boolean;
  graceLeft?: number;
  eliminatedFactions: Set<Faction>;
  legacyDuel?: boolean;
  /** Pieces marked as capturable by the weaker side of a duel. */
  duelThreats?: number;
}): CoachMessage {
  const f = game.currentFaction;
  const name = t(`faction-${f}`);

  if (game.state === "game_over") {
    return { text: t("coachGameOver"), tone: "info" };
  }

  if (game.isKingInCheck(f)) {
    return {
      text: t("coachCheck", { faction: name }),
      tone: "check",
    };
  }

  if (game.isAIFaction?.(f)) {
    return { text: t("thinking"), tone: "info" };
  }

  if (game.state === "select_piece" || game.state === "SELECT_PIECE") {
    return {
      text: isDuel(game) ? duelText(game) : graceText(game.graceLeft ?? 0),
      tone: "info",
    };
  }

  if (game.state === "select_target" || game.state === "SELECT_TARGET") {
    const piece = game.selectedPiece;
    const nMoves = game.validMoves?.length ?? 0;
    const nAtk = game.validAttacks?.length ?? 0;

    if (game.rpsEnabled && piece && nAtk > 0) {
      let adv = 0;
      let dis = 0;
      for (const h of game.validAttacks) {
        const def = game.getPieceAt(h);
        if (!def) continue;
        const r = attackResult(game, piece, def);
        if (r === "advantage") adv++;
        else if (r === "disadvantage") dis++;
      }
      if (dis > 0 && adv === 0) {
        return {
          text: t("coachOnlyBadAttacks"),
          tone: "rps-bad",
        };
      }
      if (dis > 0) {
        return {
          text: t("coachMixedAttacks"),
          tone: "rps-bad",
        };
      }
      if (adv > 0) {
        return {
          text: t("coachGoodAttacks"),
          tone: "rps-good",
        };
      }
    }

    if (nMoves + nAtk === 0) {
      return {
        text: t("coachNoMoves"),
        tone: "warn",
      };
    }

    return {
      text: t("coachSelectTarget", {
        moves: String(nMoves),
        attacks: String(nAtk),
      }),
      tone: "info",
    };
  }

  if (game.state === "promotion" || game.state === "PROMOTION") {
    return { text: t("coachPromotion"), tone: "info" };
  }

  return { text: t("coachTurn", { faction: name }), tone: "info" };
}

/** Whether hex is in the disadvantage attack list. */
export function isDisadvantageHex(
  hex: Hex,
  rpsAttacks: RpsBuckets | null | undefined,
): boolean {
  if (!rpsAttacks?.disadvantage?.length) return false;
  return rpsAttacks.disadvantage.some((h) => h.equals(hex));
}
