/**
 * BoardStuff ordering engine.
 *
 * Every orderable thing (lists in a board, cards in a list, checklists in a
 * card, items in a checklist) carries a float `position`. Items are sorted by
 * position ascending. Inserting between two neighbours takes the midpoint;
 * appending adds a fixed gap. Floats run out of precision after enough
 * midpoint splits, so every placement is checked — when the midpoint can no
 * longer sit strictly between its neighbours the whole sequence is rebalanced
 * onto fresh, evenly spaced positions.
 *
 * This module is pure (no database, no I/O) so it can be unit-tested hard —
 * reorder + cross-list-move edge cases are the thing sloppy kanban clones
 * always get wrong.
 */

/** Gap used for the first item and for appends/rebalances. */
export const GAP = 1024;

/**
 * Minimum distance allowed between two adjacent positions before we consider
 * the space exhausted and force a rebalance. Comfortably above float-64
 * epsilon so equality bugs never get a chance.
 */
export const MIN_SEPARATION = 1e-6;

export interface Placement {
  /** The position the moved/inserted item should take. */
  position: number;
  /**
   * True when the sequence ran out of room and positions for ALL items are
   * being handed back. When set, `rebalanced` maps every index of the FINAL
   * sequence (existing items with the new item already inserted at `index`)
   * to its fresh position.
   */
  needsRebalance: boolean;
  /** Fresh positions for the final sequence, only when needsRebalance. */
  rebalanced: number[] | null;
}

/** Midpoint between two neighbours, or null if there's no usable room. */
export function between(before: number | null, after: number | null): number | null {
  if (before === null && after === null) return GAP;
  if (before === null) {
    // Insert at head: half the first position. Both the new gap (after/2) and
    // the new head value must stay strictly above MIN_SEPARATION.
    const half = after! / 2;
    if (!(half > MIN_SEPARATION)) return null;
    return half;
  }
  if (after === null) return before + GAP;
  const mid = before + (after - before) / 2;
  // Both resulting gaps must stay strictly above MIN_SEPARATION — this is the
  // invariant the whole engine guarantees (also guards float collapse where
  // mid === before or mid === after).
  if (!(mid - before > MIN_SEPARATION) || !(after - mid > MIN_SEPARATION)) return null;
  return mid;
}

/** Evenly spaced fresh positions for `count` items: GAP, 2*GAP, 3*GAP ... */
export function freshPositions(count: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push((i + 1) * GAP);
  return out;
}

/**
 * Compute the position for inserting a new item into a sequence of existing
 * positions (sorted ascending) at `index`. Index is clamped to [0, length].
 */
export function placeAt(sortedPositions: number[], index: number): Placement {
  const sorted = assertSorted(sortedPositions);
  const i = clamp(index, 0, sorted.length);
  const before = i > 0 ? sorted[i - 1] : null;
  const after = i < sorted.length ? sorted[i] : null;
  const pos = between(before, after);
  if (pos !== null) {
    return { position: pos, needsRebalance: false, rebalanced: null };
  }
  // Out of room: rebalance the final sequence (existing + the new item).
  const fresh = freshPositions(sorted.length + 1);
  return { position: fresh[i], needsRebalance: true, rebalanced: fresh };
}

/**
 * Compute the position for MOVING an existing item (currently at `fromIndex`
 * in the sequence) to `toIndex` within the same sequence. Indices refer to the
 * sequence as currently rendered (with the item still in place) — exactly
 * what a drag-and-drop UI reports. Internally the item is removed first, then
 * re-inserted, which is the edge case naive implementations get wrong.
 */
export function moveWithin(sortedPositions: number[], fromIndex: number, toIndex: number): Placement {
  const sorted = assertSorted(sortedPositions);
  const from = clamp(fromIndex, 0, sorted.length - 1);
  const to = clamp(toIndex, 0, sorted.length - 1);
  const without = sorted.slice(0, from).concat(sorted.slice(from + 1));
  return placeAt(without, to);
}

/**
 * Decide whether a list of positions has degraded enough (duplicate or
 * absurdly close neighbours) that it should be rebalanced defensively.
 */
export function isDegenerate(sortedPositions: number[]): boolean {
  for (let i = 1; i < sortedPositions.length; i++) {
    if (!(sortedPositions[i] - sortedPositions[i - 1] > MIN_SEPARATION)) return true;
  }
  return sortedPositions.some((p) => !Number.isFinite(p));
}

function clamp(n: number, lo: number, hi: number): number {
  if (Number.isNaN(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function assertSorted(positions: number[]): number[] {
  // Defensive copy + sort. Positions come straight from the DB ordered by
  // position asc, but a stable re-sort costs little and guarantees the
  // invariant the math relies on.
  return [...positions].sort((a, b) => a - b);
}
