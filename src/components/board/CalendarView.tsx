"use client";

// Month calendar — every visible card with a due date, laid out by day.

import { useMemo, useState } from "react";
import type { CardDTO } from "@/lib/types";
import { dueStatus } from "@/lib/dates";
import { labelColor } from "@/lib/palette";
import { useBoard, cardMatchesFilters, filtersActive } from "./store";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function CalendarView({ onOpenCard }: { onOpenCard: (cardId: string) => void }) {
  const { board, filters } = useBoard();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const active = filtersActive(filters);
  const cardsByDay = useMemo(() => {
    const map = new Map<string, Array<{ card: CardDTO; listName: string }>>();
    for (const list of board.lists) {
      for (const card of list.cards) {
        if (!card.dueDate) continue;
        if (active && !cardMatchesFilters(card, filters)) continue;
        const key = dayKey(new Date(card.dueDate));
        const arr = map.get(key) ?? [];
        arr.push({ card, listName: list.name });
        map.set(key, arr);
      }
    }
    return map;
  }, [board.lists, filters, active]);

  // Build the grid: weeks starting Monday, covering the whole month.
  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const start = new Date(first);
    const day = first.getDay(); // 0 = Sun
    start.setDate(first.getDate() - (day === 0 ? 6 : day - 1));
    const out: Date[] = [];
    const cursor = new Date(start);
    do {
      out.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    } while (cursor.getMonth() === month || out.length % 7 !== 0);
    return out;
  }, [year, month]);

  function shift(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  }

  const todayKey = dayKey(today);

  return (
    <div className="rise-in h-full overflow-y-auto px-5 pb-6">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="font-display text-lg font-semibold">
          {MONTHS[month]} <span className="text-ink-faint">{year}</span>
        </h2>
        <div className="flex items-center gap-1">
          <button onClick={() => shift(-1)} aria-label="Previous month" className="rounded-md border border-line bg-surface p-1.5 text-ink-soft hover:text-ink">
            <IconChevronLeft size={14} />
          </button>
          <button
            onClick={() => {
              setYear(today.getFullYear());
              setMonth(today.getMonth());
            }}
            className="rounded-md border border-line bg-surface px-2.5 py-1 font-mono text-xs text-ink-soft hover:text-ink"
          >
            today
          </button>
          <button onClick={() => shift(1)} aria-label="Next month" className="rounded-md border border-line bg-surface p-1.5 text-ink-soft hover:text-ink">
            <IconChevronRight size={14} />
          </button>
        </div>
        <span className="ml-auto font-mono text-[11px] text-ink-faint">
          cards with due dates{active ? " · filters on" : ""}
        </span>
      </div>

      <div className="grid grid-cols-7 overflow-hidden rounded-2xl border border-line bg-surface">
        {WEEKDAYS.map((d) => (
          <div key={d} className="border-b border-line bg-surface-2 px-2 py-1.5 text-center font-mono text-[10.5px] uppercase tracking-wider text-ink-faint">
            {d}
          </div>
        ))}
        {cells.map((date, i) => {
          const key = dayKey(date);
          const inMonth = date.getMonth() === month;
          const dayCards = cardsByDay.get(key) ?? [];
          const isToday = key === todayKey;
          return (
            <div
              key={i}
              className={`min-h-24 border-b border-r border-line p-1.5 [&:nth-child(7n+8)]:border-l-0 ${
                inMonth ? "" : "bg-bg-wash/60"
              }`}
            >
              <span
                className={`mb-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[11px] ${
                  isToday ? "bg-accent font-semibold text-accent-ink" : inMonth ? "text-ink-soft" : "text-ink-faint"
                }`}
              >
                {date.getDate()}
              </span>
              <div className="space-y-1">
                {dayCards.map(({ card, listName }) => {
                  const due = dueStatus(card.dueDate);
                  const firstLabel = card.labelIds
                    .map((id) => board.labels.find((l) => l.id === id))
                    .find(Boolean);
                  return (
                    <button
                      key={card.id}
                      onClick={() => onOpenCard(card.id)}
                      title={`${card.title} · ${listName}`}
                      className={`block w-full truncate rounded-md border px-1.5 py-1 text-left text-[11.5px] leading-tight transition-colors hover:border-accent ${
                        due === "overdue"
                          ? "border-danger/40 bg-danger/10 text-danger"
                          : due === "due-soon"
                            ? "border-warn/40 bg-warn/10"
                            : "border-line bg-surface-2"
                      }`}
                    >
                      {firstLabel && (
                        <span
                          className="mr-1 inline-block h-2 w-2 rounded-full align-middle"
                          style={{ background: labelColor(firstLabel.color).bg }}
                        />
                      )}
                      {card.title}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
