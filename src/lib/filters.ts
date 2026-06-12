// Board filter predicate — pure so it can be unit-tested and shared.
// Filters combine: (any selected label) AND (due window) AND (text).

import type { CardDTO } from "./types";
import { dueStatus, isDueThisWeek } from "./dates";

export type DueFilter = "any" | "overdue" | "week" | "scheduled" | "none";

export interface FilterState {
  labelIds: string[];
  due: DueFilter;
  text: string;
}

export const EMPTY_FILTERS: FilterState = { labelIds: [], due: "any", text: "" };

export function filtersActive(f: FilterState): boolean {
  return f.labelIds.length > 0 || f.due !== "any" || f.text.trim() !== "";
}

export function cardMatchesFilters(card: CardDTO, f: FilterState, now: Date = new Date()): boolean {
  if (f.labelIds.length > 0 && !f.labelIds.some((id) => card.labelIds.includes(id))) return false;
  if (f.due === "overdue" && dueStatus(card.dueDate, now) !== "overdue") return false;
  if (f.due === "week" && !isDueThisWeek(card.dueDate, now)) return false;
  if (f.due === "scheduled" && !card.dueDate) return false;
  if (f.due === "none" && card.dueDate) return false;
  const text = f.text.trim().toLowerCase();
  if (
    text !== "" &&
    !card.title.toLowerCase().includes(text) &&
    !card.description.toLowerCase().includes(text)
  ) {
    return false;
  }
  return true;
}
