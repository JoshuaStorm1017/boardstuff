/**
 * Server-side placement: bridges the pure ordering engine (ordering.ts) to
 * the database, inside a transaction.
 *
 * UI indexes refer to what the user sees — non-archived, non-template cards
 * (or non-archived lists). Positions, however, are computed against the FULL
 * sequence (archived + templates included) so no two rows in a list ever
 * collide, even after restores. The UI index is mapped to a full-sequence
 * index via the reference row it would displace.
 */

import type { Prisma, PrismaClient } from "@prisma/client";
import { placeAt } from "./ordering";

export type Tx = Prisma.TransactionClient | PrismaClient;

function clampIndex(n: number, max: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(Math.floor(n), max));
}

/**
 * Compute (and if necessary rebalance) the position for a card placed at
 * visible index `uiIndex` in `listId`. `excludeCardId` is the card being
 * moved (excluded from the sequence). Returns the position to write.
 */
export async function placeCardInList(
  tx: Tx,
  listId: string,
  uiIndex: number,
  excludeCardId?: string
): Promise<number> {
  const all = await tx.card.findMany({
    where: { listId, ...(excludeCardId ? { id: { not: excludeCardId } } : {}) },
    orderBy: { position: "asc" },
    select: { id: true, position: true, archived: true, isTemplate: true },
  });
  const visible = all.filter((c) => !c.archived && !c.isTemplate);
  const ui = clampIndex(uiIndex, visible.length);
  const refId = ui < visible.length ? visible[ui].id : null;
  const fullIndex = refId === null ? all.length : all.findIndex((c) => c.id === refId);
  const placement = placeAt(all.map((c) => c.position), fullIndex);
  if (!placement.needsRebalance) return placement.position;

  // Rebalance: placement.rebalanced holds fresh positions for the final
  // sequence — existing rows with the moving row already inserted at fullIndex.
  const fresh = placement.rebalanced!;
  for (let i = 0; i < all.length; i++) {
    const finalIndex = i < fullIndex ? i : i + 1;
    await tx.card.update({ where: { id: all[i].id }, data: { position: fresh[finalIndex] } });
  }
  return fresh[fullIndex];
}

/** Same as placeCardInList but for lists within a board. */
export async function placeListInBoard(
  tx: Tx,
  boardId: string,
  uiIndex: number,
  excludeListId?: string
): Promise<number> {
  const all = await tx.list.findMany({
    where: { boardId, ...(excludeListId ? { id: { not: excludeListId } } : {}) },
    orderBy: { position: "asc" },
    select: { id: true, position: true, archived: true },
  });
  const visible = all.filter((l) => !l.archived);
  const ui = clampIndex(uiIndex, visible.length);
  const refId = ui < visible.length ? visible[ui].id : null;
  const fullIndex = refId === null ? all.length : all.findIndex((l) => l.id === refId);
  const placement = placeAt(all.map((l) => l.position), fullIndex);
  if (!placement.needsRebalance) return placement.position;

  const fresh = placement.rebalanced!;
  for (let i = 0; i < all.length; i++) {
    const finalIndex = i < fullIndex ? i : i + 1;
    await tx.list.update({ where: { id: all[i].id }, data: { position: fresh[finalIndex] } });
  }
  return fresh[fullIndex];
}

/** Position for appending to the end of any position sequence. */
export function appendPosition(positions: number[]): number {
  const placement = placeAt(positions, positions.length);
  // Appending never needs a rebalance (it always adds GAP to the max).
  return placement.position;
}
