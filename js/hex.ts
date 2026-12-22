/**
 * hex.ts – Cube Coordinate Hex Library for TriSchach
 * Based on https://www.redblobgames.com/grids/hexagons/
 * Uses pointy-top hexagons with axial (q,r) / cube (q,r,s) coordinates.
 */

export class Hex {
  public readonly q: number;
  public readonly r: number;
  public readonly s: number;

  constructor(q: number, r: number) {
    this.q = q;
    this.r = r;
    this.s = -q - r;
  }

  get key(): string {
    return `${this.q},${this.r}`;
  }

  equals(other: Hex): boolean {
    return this.q === other.q && this.r === other.r;
  }

  add(other: Hex): Hex {
    return new Hex(this.q + other.q, this.r + other.r);
  }

  subtract(other: Hex): Hex {
    return new Hex(this.q - other.q, this.r - other.r);
  }

  scale(factor: number): Hex {
    return new Hex(this.q * factor, this.r * factor);
  }

  distance(other: Hex): number {
    const vec = this.subtract(other);
    return Math.max(Math.abs(vec.q), Math.abs(vec.r), Math.abs(vec.s));
  }

  /** Rotate 60° clockwise around origin */
  rotateCW(): Hex {
    return new Hex(-this.r, -this.s);
  }

  /** Rotate 60° counter-clockwise around origin */
  rotateCCW(): Hex {
    return new Hex(-this.s, -this.q);
  }

  toString(): string {
    return `Hex(${this.q}, ${this.r})`;
  }
}

export const HEX_DIRECTIONS: readonly Hex[] = [
  new Hex(+1, 0), // E
  new Hex(+1, -1), // NE
  new Hex(0, -1), // NW
  new Hex(-1, 0), // W
  new Hex(-1, +1), // SW
  new Hex(0, +1), // SE
] as const;

export const HEX_DIAGONALS: readonly Hex[] = [
  new Hex(+2, -1), // ENE
  new Hex(+1, -2), // NNE
  new Hex(-1, -1), // NNW
  new Hex(-2, +1), // WSW
  new Hex(-1, +2), // SSW
  new Hex(+1, +1), // SSE
] as const;

/**
 * Get the hex knight-move targets (distance 2, not on a straight line).
 * There are 12 such positions on a hex grid.
 */
export function hexKnightMoves(hex: Hex): Hex[] {
  const moves: Hex[] = [];
  for (let dq = -2; dq <= 2; dq++) {
    for (let dr = -2; dr <= 2; dr++) {
      const ds = -dq - dr;
      if (Math.abs(ds) > 2) continue;
      const dist = Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
      if (dist !== 2) continue;
      // Exclude straight-line moves (one coordinate is 0)
      if (dq === 0 || dr === 0 || ds === 0) continue;
      moves.push(hex.add(new Hex(dq, dr)));
    }
  }
  return moves;
}

/**
 * Convert hex (axial) to pixel coordinates (pointy-top).
 */
export function hexToPixel(hex: Hex, size: number): { x: number; y: number } {
  const x = size * (Math.sqrt(3) * hex.q + (Math.sqrt(3) / 2) * hex.r);
  const y = size * ((3 / 2) * hex.r);
  return { x, y };
}

/**
 * Get the 6 corner points of a hex for SVG rendering (pointy-top).
 */
export function hexCorners(
  center: { x: number; y: number },
  size: number,
): Array<{ x: number; y: number }> {
  const corners: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    corners.push({
      x: center.x + size * Math.cos(angle),
      y: center.y + size * Math.sin(angle),
    });
  }
  return corners;
}

/**
 * Get SVG polygon points string for a hex.
 */
export function hexPolygonPoints(
  center: { x: number; y: number },
  size: number,
): string {
  return hexCorners(center, size)
    .map((c) => `${c.x},${c.y}`)
    .join(" ");
}
