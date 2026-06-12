"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { CardDTO, LabelDTO } from "@/lib/types";
import { dueStatus, formatDue } from "@/lib/dates";
import { labelColor } from "@/lib/palette";
import { IconChecklist, IconClock } from "@/components/icons";

/** Presentational card face — also used inside the DragOverlay. */
export function CardFace({
  card,
  labels,
  dragging,
  overlay,
}: {
  card: CardDTO;
  labels: LabelDTO[];
  dragging?: boolean;
  overlay?: boolean;
}) {
  const due = dueStatus(card.dueDate);
  const totalItems = card.checklists.reduce((n, cl) => n + cl.items.length, 0);
  const doneItems = card.checklists.reduce((n, cl) => n + cl.items.filter((i) => i.done).length, 0);
  const cardLabels = card.labelIds
    .map((id) => labels.find((l) => l.id === id))
    .filter((l): l is LabelDTO => Boolean(l));
  const hasDescription = card.description.trim() !== "";

  return (
    <div
      className={`group/card relative overflow-hidden rounded-xl border border-line bg-surface text-left transition-shadow ${
        dragging
          ? "opacity-40"
          : overlay
            ? "rotate-2 shadow-[var(--card-shadow-lift)] ring-2 ring-accent/60"
            : "shadow-[var(--card-shadow)] hover:shadow-[var(--card-shadow-lift)]"
      }`}
    >
      {card.coverImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={card.coverImage} alt="" className="h-28 w-full object-cover" draggable={false} />
      ) : card.coverColor ? (
        <div className="h-9 w-full" style={{ background: card.coverColor }} />
      ) : null}

      <div className="px-3 py-2.5">
        {cardLabels.length > 0 && (
          <div className="mb-1.5 flex flex-wrap gap-1">
            {cardLabels.map((l) => {
              const c = labelColor(l.color);
              return (
                <span
                  key={l.id}
                  className="rounded-full px-2 py-px text-[10px] font-semibold leading-4"
                  style={{ background: c.bg, color: c.fg }}
                  title={l.name}
                >
                  {l.name}
                </span>
              );
            })}
          </div>
        )}

        <p className="text-[13.5px] font-medium leading-snug text-ink">{card.title}</p>

        {(card.dueDate || totalItems > 0 || hasDescription) && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px]">
            {card.dueDate && (
              <span
                className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
                  due === "overdue"
                    ? "bg-danger/15 font-medium text-danger"
                    : due === "due-soon"
                      ? "bg-warn/20 font-medium text-[color-mix(in_oklab,var(--warn)_55%,var(--ink))]"
                      : "text-ink-faint"
                }`}
                title={due === "overdue" ? "Overdue" : due === "due-soon" ? "Due soon" : "Due date"}
              >
                <IconClock size={12} />
                {formatDue(card.dueDate)}
              </span>
            )}
            {totalItems > 0 && (
              <span
                className={`flex items-center gap-1 ${doneItems === totalItems ? "text-ok" : "text-ink-faint"}`}
                title="Checklist progress"
              >
                <IconChecklist size={12} />
                {doneItems}/{totalItems}
              </span>
            )}
            {hasDescription && (
              <span className="text-ink-faint" title="Has a description">
                ≡
              </span>
            )}
          </div>
        )}

        {totalItems > 0 && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                doneItems === totalItems ? "bg-ok" : "bg-accent"
              }`}
              style={{ width: `${totalItems === 0 ? 0 : (doneItems / totalItems) * 100}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** Sortable wrapper used on the board. */
export function CardItem({
  card,
  labels,
  onOpen,
}: {
  card: CardDTO;
  labels: LabelDTO[];
  onOpen: (cardId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: "card", listId: card.listId },
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(card.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen(card.id);
      }}
      role="button"
      tabIndex={0}
      aria-label={`Open card ${card.title}`}
      className="cursor-grab touch-none active:cursor-grabbing"
    >
      <CardFace card={card} labels={labels} dragging={isDragging} />
    </div>
  );
}
