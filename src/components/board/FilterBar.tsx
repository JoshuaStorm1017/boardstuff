"use client";

// Combinable board filters: labels (any-of) AND due window AND free text.

import { labelColor } from "@/lib/palette";
import { useBoard, cardMatchesFilters, filtersActive, type DueFilter } from "./store";
import { IconFilter, IconSearch, IconX } from "@/components/icons";

const DUE_OPTIONS: Array<{ key: DueFilter; label: string }> = [
  { key: "any", label: "Any due" },
  { key: "overdue", label: "Overdue" },
  { key: "week", label: "This week" },
  { key: "scheduled", label: "Has due date" },
  { key: "none", label: "No due date" },
];

export function FilterBar() {
  const { board, filters, setFilters } = useBoard();
  const active = filtersActive(filters);

  const matchCount = active
    ? board.lists.reduce((n, l) => n + l.cards.filter((c) => cardMatchesFilters(c, filters)).length, 0)
    : 0;

  function toggleLabel(id: string) {
    setFilters({
      ...filters,
      labelIds: filters.labelIds.includes(id)
        ? filters.labelIds.filter((x) => x !== id)
        : [...filters.labelIds, id],
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 px-5 pb-2.5">
      <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-faint">
        <IconFilter size={12} /> filter
      </span>

      {/* Text */}
      <div className="relative">
        <IconSearch size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint" />
        <input
          value={filters.text}
          onChange={(e) => setFilters({ ...filters, text: e.target.value })}
          placeholder="Card text…"
          className="w-44 rounded-full border border-line bg-surface py-1.5 pl-8 pr-3 text-xs outline-none placeholder:text-ink-faint focus:border-accent"
          aria-label="Filter cards by text"
        />
      </div>

      {/* Due */}
      <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-0.5">
        {DUE_OPTIONS.map((o) => (
          <button
            key={o.key}
            onClick={() => setFilters({ ...filters, due: o.key })}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
              filters.due === o.key
                ? o.key === "overdue"
                  ? "bg-danger text-white"
                  : "bg-accent text-accent-ink"
                : "text-ink-faint hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      {/* Labels */}
      <div className="flex flex-wrap items-center gap-1">
        {board.labels.map((l) => {
          const c = labelColor(l.color);
          const on = filters.labelIds.includes(l.id);
          return (
            <button
              key={l.id}
              onClick={() => toggleLabel(l.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                on ? "ring-2 ring-offset-1 ring-offset-bg" : "opacity-60 hover:opacity-100"
              }`}
              style={{ background: c.bg, color: c.fg, ...(on ? ({ "--tw-ring-color": c.bg } as React.CSSProperties) : {}) }}
            >
              {l.name}
            </button>
          );
        })}
      </div>

      {active && (
        <>
          <span className="font-mono text-[11px] text-ink-soft">
            {matchCount} match{matchCount === 1 ? "" : "es"}
          </span>
          <button
            onClick={() => setFilters({ labelIds: [], due: "any", text: "" })}
            className="flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] text-ink-faint hover:border-line-strong hover:text-ink"
          >
            <IconX size={11} /> Clear
          </button>
        </>
      )}
    </div>
  );
}
