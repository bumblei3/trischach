import { expect, test, describe } from "vitest";
import {
  Hex,
  hexKnightMoves,
  hexToPixel,
  hexCorners,
  hexPolygonPoints,
} from "../js/hex.ts";

describe("Hex coordinates", () => {
  test("constructor calculates s correctly", () => {
    const hex = new Hex(1, 2);
    expect(hex.q).toBe(1);
    expect(hex.r).toBe(2);
    expect(hex.s).toBe(-3);
  });

  test("equals returns true for identical coordinates", () => {
    const hex1 = new Hex(1, -2);
    const hex2 = new Hex(1, -2);
    const hex3 = new Hex(2, -2);
    expect(hex1.equals(hex2)).toBe(true);
    expect(hex1.equals(hex3)).toBe(false);
  });

  test("add combines coordinates", () => {
    const hex1 = new Hex(1, -2);
    const hex2 = new Hex(3, 1);
    const result = hex1.add(hex2);
    expect(result.q).toBe(4);
    expect(result.r).toBe(-1);
    expect(result.s).toBe(-3);
  });

  test("subtract subtracts coordinates", () => {
    const hex1 = new Hex(3, -2);
    const hex2 = new Hex(1, 1);
    const result = hex1.subtract(hex2);
    expect(result.q).toBe(2);
    expect(result.r).toBe(-3);
    expect(result.s).toBe(1);
  });

  test("distance calculates correct distance", () => {
    const origin = new Hex(0, 0);
    expect(origin.distance(new Hex(0, 0))).toBe(0);
    expect(origin.distance(new Hex(1, 0))).toBe(1);
    expect(origin.distance(new Hex(1, -2))).toBe(2);
    expect(origin.distance(new Hex(2, -3))).toBe(3);

    const hex1 = new Hex(1, 1);
    const hex2 = new Hex(4, -2); // s = -2
    expect(hex1.distance(hex2)).toBe(3);
  });

  test("rotateCW and rotateCCW perform correct 60-degree rotations", () => {
    const hex = new Hex(1, 0); // E
    // CCW rotation of E is NE (1, -1)
    expect(hex.rotateCCW().equals(new Hex(1, -1))).toBe(true);
    // CW rotation of E is SE (0, 1)
    expect(hex.rotateCW().equals(new Hex(0, 1))).toBe(true);
  });

  test("toString returns string representation", () => {
    expect(new Hex(1, -2).toString()).toBe("Hex(1, -2)");
  });
});

describe("Hex geometry and conversions", () => {
  test("hexCorners returns 6 corners", () => {
    const pixel = { x: 0, y: 0 };
    const corners = hexCorners(pixel, 36);
    expect(corners.length).toBe(6);
    // Each corner should be exactly 'size' distance from origin
    for (const c of corners) {
      const dist = Math.sqrt(c.x * c.x + c.y * c.y);
      expect(dist).toBeCloseTo(36, 4);
    }
  });

  test("hexPolygonPoints returns correct SVG string", () => {
    const pixel = { x: 0, y: 0 };
    const pts = hexPolygonPoints(pixel, 36);
    // Should contain 6 coordinate pairs separated by space
    expect(pts.split(" ").length).toBe(6);
    expect(pts).toContain(",");
  });
});

describe("Hex helpers", () => {
  test("hexKnightMoves returns exactly 6 moves", () => {
    const origin = new Hex(0, 0);
    const moves = hexKnightMoves(origin);
    expect(moves.length).toBe(6);
    // All knight moves should be distance 2
    expect(moves.every((m) => origin.distance(m) === 2)).toBe(true);
  });
});
