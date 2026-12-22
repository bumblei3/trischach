// ─── Security: HTML escaping for dynamic values rendered via innerHTML ──
// All externally-sourced data (puzzle SAN strings, captured-piece symbols
// from loaded game files) must be escaped before being interpolated into an
// innerHTML template, otherwise a crafted .tspn/.json file is a stored-XSS
// vector. Internal enums (FACTION_COLORS, PIECE_TYPE names) are safe.

export function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
