import { describe, it, expect } from "vitest";
import {
  GAP,
  MIN_SEPARATION,
  between,
  freshPositions,
  placeAt,
  moveWithin,
  isDegenerate,
} from "./ordering";

/** Simulate a full list as the API would: apply placement, return new sorted array. */
function applyInsert(positions: number[], index: number): number[] {
  const p = placeAt(positions, index);
  if (p.needsRebalance) return [...p.rebalanced!];
  return [...positions, p.position].sort((a, b) => a - b);
}

describe("between", () => {
  it("returns GAP for an empty sequence", () => {
    expect(between(null, null)).toBe(GAP);
  });

  it("halves the head position when inserting first", () => {
    expect(between(null, 1024)).toBe(512);
  });

  it("appends with a fixed gap", () => {
    expect(between(1024, null)).toBe(1024 + GAP);
  });

  it("takes the midpoint between neighbours", () => {
    expect(between(1024, 2048)).toBe(1536);
  });

  it("returns null when neighbours are too close", () => {
    expect(between(1, 1 + MIN_SEPARATION / 2)).toBeNull();
    expect(between(5, 5)).toBeNull();
    expect(between(7, 6)).toBeNull(); // inverted: no room by definition
  });

  it("returns null when the head position is exhausted", () => {
    expect(between(null, MIN_SEPARATION / 2)).toBeNull();
  });
});

describe("placeAt", () => {
  it("places the very first item at GAP", () => {
    const p = placeAt([], 0);
    expect(p.position).toBe(GAP);
    expect(p.needsRebalance).toBe(false);
  });

  it("clamps a wild index on an empty list", () => {
    expect(placeAt([], 99).position).toBe(GAP);
    expect(placeAt([], -5).position).toBe(GAP);
  });

  it("inserts at head, middle, end", () => {
    const seq = [1024, 2048, 3072];
    expect(placeAt(seq, 0).position).toBe(512);
    expect(placeAt(seq, 1).position).toBe(1536);
    expect(placeAt(seq, 2).position).toBe(2560);
    expect(placeAt(seq, 3).position).toBe(3072 + GAP);
  });

  it("clamps out-of-range indices instead of throwing", () => {
    const seq = [1024, 2048];
    expect(placeAt(seq, -10).position).toBe(512);
    expect(placeAt(seq, 10).position).toBe(2048 + GAP);
  });

  it("keeps ordering strictly increasing across thousands of random inserts", () => {
    let seq: number[] = [];
    for (let i = 0; i < 2000; i++) {
      const index = Math.floor(Math.random() * (seq.length + 1));
      seq = applyInsert(seq, index);
    }
    expect(seq.length).toBe(2000);
    for (let i = 1; i < seq.length; i++) {
      expect(seq[i]).toBeGreaterThan(seq[i - 1]);
    }
  });

  it("survives adversarial repeated head-insertion (the precision killer)", () => {
    let seq: number[] = [];
    let rebalances = 0;
    for (let i = 0; i < 500; i++) {
      const p = placeAt(seq, 0);
      if (p.needsRebalance) {
        rebalances++;
        seq = [...p.rebalanced!];
      } else {
        seq = [p.position, ...seq];
      }
      // Invariant: strictly ascending, all finite, all separated.
      for (let j = 1; j < seq.length; j++) {
        expect(seq[j] - seq[j - 1]).toBeGreaterThan(MIN_SEPARATION);
      }
    }
    // Halving 1024 exhausts MIN_SEPARATION long before 500 inserts,
    // so a rebalance MUST have happened — otherwise the guard is dead code.
    expect(rebalances).toBeGreaterThan(0);
    expect(seq.length).toBe(500);
  });

  it("survives adversarial repeated same-slot midpoint insertion", () => {
    let seq: number[] = [1024, 2048];
    for (let i = 0; i < 300; i++) {
      seq = applyInsert(seq, 1); // always squeeze into the same gap
    }
    expect(seq.length).toBe(302);
    for (let j = 1; j < seq.length; j++) {
      expect(seq[j] - seq[j - 1]).toBeGreaterThan(0);
    }
  });

  it("hands back a complete, valid rebalanced sequence when room runs out", () => {
    // Construct a pathologically tight pair around the insertion point.
    const tight = [1000, 1000 + MIN_SEPARATION / 4, 5000];
    const p = placeAt(tight, 1);
    expect(p.needsRebalance).toBe(true);
    expect(p.rebalanced).toHaveLength(4);
    expect(p.rebalanced).toEqual(freshPositions(4));
    expect(p.position).toBe(p.rebalanced![1]);
  });
});

describe("moveWithin (same-list reorder)", () => {
  // Helper that mirrors what the API does for a same-list move.
  function applyMove(positions: number[], from: number, to: number): number[] {
    const p = moveWithin(positions, from, to);
    const without = positions.slice(0, from).concat(positions.slice(from + 1));
    if (p.needsRebalance) return [...p.rebalanced!];
    return [...without, p.position].sort((a, b) => a - b);
  }

  it("moves an item down the list (the remove-then-insert index shift)", () => {
    // [A=1024, B=2048, C=3072, D=4096]; move A (idx 0) to idx 2.
    // After removing A: [B, C, D]; inserting at 2 → between C and D.
    const p = moveWithin([1024, 2048, 3072, 4096], 0, 2);
    expect(p.position).toBe(3584);
  });

  it("moves an item up the list", () => {
    // Move D (idx 3) to idx 1 → between A and B.
    const p = moveWithin([1024, 2048, 3072, 4096], 3, 1);
    expect(p.position).toBe(1536);
  });

  it("move to its own index is stable and keeps the same neighbourhood", () => {
    const seq = [1024, 2048, 3072];
    const p = moveWithin(seq, 1, 1);
    expect(p.needsRebalance).toBe(false);
    expect(p.position).toBeGreaterThan(1024);
    expect(p.position).toBeLessThan(3072);
  });

  it("moving the only item is a no-op placement at GAP", () => {
    const p = moveWithin([512], 0, 0);
    expect(p.position).toBe(GAP);
  });

  it("clamps from/to indices", () => {
    const seq = [1024, 2048, 3072];
    expect(() => moveWithin(seq, -4, 99)).not.toThrow();
    const p = moveWithin(seq, -4, 99);
    // from clamps to 0 (removes 1024), to clamps to last → append after 3072.
    expect(p.position).toBe(3072 + GAP);
  });

  it("random fuzz: 1500 random same-list moves preserve set + strict order", () => {
    let seq = freshPositions(12);
    for (let i = 0; i < 1500; i++) {
      const from = Math.floor(Math.random() * seq.length);
      const to = Math.floor(Math.random() * seq.length);
      seq = applyMove(seq, from, to);
      expect(seq.length).toBe(12);
      for (let j = 1; j < seq.length; j++) {
        expect(seq[j]).toBeGreaterThan(seq[j - 1]);
      }
    }
  });
});

describe("cross-list moves (placeAt against the destination)", () => {
  it("moving into an empty list lands at GAP", () => {
    expect(placeAt([], 0).position).toBe(GAP);
  });

  it("moving into the top of a populated list", () => {
    expect(placeAt([100, 200], 0).position).toBe(50);
  });

  it("moving into the bottom of a populated list", () => {
    expect(placeAt([100, 200], 2).position).toBe(200 + GAP);
  });

  it("simulated ping-pong between two lists never corrupts either", () => {
    let a = freshPositions(5);
    let b: number[] = [];
    for (let i = 0; i < 400; i++) {
      // Move the head card of whichever list is non-empty to a random slot
      // in the other list.
      const [src, dst] = a.length > 0 ? [a, b] : [b, a];
      const moving = src[0];
      const rest = src.slice(1);
      const idx = Math.floor(Math.random() * (dst.length + 1));
      const p = placeAt(dst, idx);
      const newDst = p.needsRebalance
        ? [...p.rebalanced!]
        : [...dst, p.position].sort((x, y) => x - y);
      if (a.length > 0) {
        a = rest;
        b = newDst;
      } else {
        b = rest;
        a = newDst;
      }
      void moving;
      for (const seq of [a, b]) {
        for (let j = 1; j < seq.length; j++) {
          expect(seq[j]).toBeGreaterThan(seq[j - 1]);
        }
      }
      expect(a.length + b.length).toBe(5);
    }
  });
});

describe("isDegenerate", () => {
  it("accepts healthy sequences", () => {
    expect(isDegenerate([])).toBe(false);
    expect(isDegenerate([1024])).toBe(false);
    expect(isDegenerate(freshPositions(50))).toBe(false);
  });

  it("flags duplicates, near-duplicates and non-finite junk", () => {
    expect(isDegenerate([5, 5])).toBe(true);
    expect(isDegenerate([5, 5 + MIN_SEPARATION / 10])).toBe(true);
    expect(isDegenerate([1, 2, Infinity])).toBe(true);
    expect(isDegenerate([NaN])).toBe(true);
  });
});

describe("freshPositions", () => {
  it("spaces items evenly starting at GAP", () => {
    expect(freshPositions(0)).toEqual([]);
    expect(freshPositions(3)).toEqual([GAP, 2 * GAP, 3 * GAP]);
  });
});
