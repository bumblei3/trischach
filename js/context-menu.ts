/** The menu that opens on a long press or right click on a piece. */

import { factionName, pieceName, t } from "./i18n.ts";
import type { Piece } from "./pieces.ts";

export function showContextMenu(
  piece: Piece,
  position: { clientX: number; clientY: number },
  hasMoves: boolean,
  onAction: (action: string | undefined) => void,
): void {
  const existing = document.getElementById("piece-context-menu");
  if (existing) existing.remove();

  const menu = document.createElement("div");
  menu.id = "piece-context-menu";
  menu.className = "piece-context-menu";
  menu.style.left = `${position.clientX}px`;
  menu.style.top = `${position.clientY}px`;

  const header = document.createElement("div");
  header.className = "context-menu-header";
  header.textContent = `${piece.symbol} ${pieceName(piece.type)} (${factionName(piece.faction)})`;
  menu.appendChild(header);

  const divider = document.createElement("div");
  divider.className = "context-menu-divider";
  menu.appendChild(divider);

  const addItem = (action: string, icon: string, label: string): void => {
    const btn = document.createElement("button");
    btn.className = "context-menu-item";
    btn.dataset.action = action;
    const iconSpan = document.createElement("span");
    iconSpan.className = "context-menu-icon";
    iconSpan.textContent = icon;
    const labelSpan = document.createElement("span");
    labelSpan.textContent = label;
    btn.append(iconSpan, labelSpan);
    menu.appendChild(btn);
  };

  if (hasMoves) {
    addItem("show-moves", "🎯", t("ctxShowMoves"));
  }

  addItem("undo", "↩️", t("ctxUndo"));
  addItem("save", "💾", t("ctxSave"));
  addItem("copy", "📋", t("ctxCopy"));

  const divider2 = document.createElement("div");
  divider2.className = "context-menu-divider";
  menu.appendChild(divider2);

  const dangerBtn = document.createElement("button");
  dangerBtn.className = "context-menu-item context-menu-danger";
  dangerBtn.dataset.action = "deselect";
  const dangerIcon = document.createElement("span");
  dangerIcon.className = "context-menu-icon";
  dangerIcon.textContent = "✕";
  const dangerLabel = document.createElement("span");
  dangerLabel.textContent = t("cancel");
  dangerBtn.append(dangerIcon, dangerLabel);
  menu.appendChild(dangerBtn);

  document.body.appendChild(menu);
  requestAnimationFrame(() => {
    const rect = menu.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    if (rect.right > viewportWidth - 10) {
      menu.style.left = `${viewportWidth - rect.width - 10}px`;
    }
    if (rect.bottom > viewportHeight - 10) {
      menu.style.top = `${viewportHeight - rect.height - 10}px`;
    }
  });

  menu.querySelectorAll(".context-menu-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      onAction((btn as HTMLElement).dataset.action);
      hideContextMenu();
    });
  });

  const closeOnClick = (e: MouseEvent) => {
    if (!menu.contains(e.target as Node)) {
      hideContextMenu();
      document.removeEventListener("click", closeOnClick);
    }
  };
  setTimeout(() => document.addEventListener("click", closeOnClick), 0);
}

function hideContextMenu(): void {
  const existing = document.getElementById("piece-context-menu");
  if (existing) existing.remove();
}
