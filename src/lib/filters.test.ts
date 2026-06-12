import { describe, it, expect } from "vitest";
import { cardMatchesFilters, filtersActive, EMPTY_FILTERS } from "./filters";
import type { CardDTO } from "./types";

const NOW = new Date("2026-06-10T12:00:00");

function card(over: Partial<CardDTO>): CardDTO {
  return {
    id: "c1",
    listId: "l1",
    title: "Fix the gutter",
    description: "ladder needed",
    position: 1024,
    dueDate: null,
    coverColor: null,
    coverImage: null,
    archived: false,
    isTemplate: false,
    labelIds: [],
    checklists: [],
    createdAt: "2026-06-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    ...over,
  };
}

describe("filtersActive", () => {
  it("detects when anything is set", () => {
    expect(filtersActive(EMPTY_FILTERS)).toBe(false);
    expect(filtersActive({ ...EMPTY_FILTERS, text: "x" })).toBe(true);
    expect(filtersActive({ ...EMPTY_FILTERS, due: "overdue" })).toBe(true);
    expect(filtersActive({ ...EMPTY_FILTERS, labelIds: ["a"] })).toBe(true);
  });
});

describe("cardMatchesFilters", () => {
  it("matches everything with empty filters", () => {
    expect(cardMatchesFilters(card({}), EMPTY_FILTERS, NOW)).toBe(true);
  });

  it("labels: any-of semantics", () => {
    const f = { ...EMPTY_FILTERS, labelIds: ["a", "b"] };
    expect(cardMatchesFilters(card({ labelIds: ["b"] }), f, NOW)).toBe(true);
    expect(cardMatchesFilters(card({ labelIds: ["z"] }), f, NOW)).toBe(false);
    expect(cardMatchesFilters(card({ labelIds: [] }), f, NOW)).toBe(false);
  });

  it("due windows", () => {
    const overdue = card({ dueDate: "2026-06-09T09:00:00" });
    const thisWeek = card({ dueDate: "2026-06-13T09:00:00" });
    const later = card({ dueDate: "2026-07-09T09:00:00" });
    const none = card({});
    expect(cardMatchesFilters(overdue, { ...EMPTY_FILTERS, due: "overdue" }, NOW)).toBe(true);
    expect(cardMatchesFilters(later, { ...EMPTY_FILTERS, due: "overdue" }, NOW)).toBe(false);
    expect(cardMatchesFilters(thisWeek, { ...EMPTY_FILTERS, due: "week" }, NOW)).toBe(true);
    expect(cardMatchesFilters(later, { ...EMPTY_FILTERS, due: "week" }, NOW)).toBe(false);
    expect(cardMatchesFilters(none, { ...EMPTY_FILTERS, due: "none" }, NOW)).toBe(true);
    expect(cardMatchesFilters(later, { ...EMPTY_FILTERS, due: "none" }, NOW)).toBe(false);
    expect(cardMatchesFilters(later, { ...EMPTY_FILTERS, due: "scheduled" }, NOW)).toBe(true);
    expect(cardMatchesFilters(none, { ...EMPTY_FILTERS, due: "scheduled" }, NOW)).toBe(false);
  });

  it("text matches title OR description, case-insensitive", () => {
    expect(cardMatchesFilters(card({}), { ...EMPTY_FILTERS, text: "GUTTER" }, NOW)).toBe(true);
    expect(cardMatchesFilters(card({}), { ...EMPTY_FILTERS, text: "ladder" }, NOW)).toBe(true);
    expect(cardMatchesFilters(card({}), { ...EMPTY_FILTERS, text: "roof" }, NOW)).toBe(false);
  });

  it("filters COMBINE with AND across categories", () => {
    const c = card({ labelIds: ["a"], dueDate: "2026-06-09T09:00:00" }); // overdue + label a
    const f = { labelIds: ["a"], due: "overdue" as const, text: "gutter" };
    expect(cardMatchesFilters(c, f, NOW)).toBe(true);
    expect(cardMatchesFilters(c, { ...f, text: "roof" }, NOW)).toBe(false);
    expect(cardMatchesFilters(c, { ...f, labelIds: ["z"] }, NOW)).toBe(false);
    expect(cardMatchesFilters(card({ labelIds: ["a"] }), f, NOW)).toBe(false); // not overdue
  });
});
