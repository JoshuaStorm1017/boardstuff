"use client";

// Slide-in side panels: per-board activity feed, and the archive (cards + lists).

import { useEffect, useState } from "react";
import type { ActivityDTO } from "@/lib/types";
import { formatTimestamp } from "@/lib/dates";
import { useBoard } from "./store";
import { IconActivity, IconArchive, IconX } from "@/components/icons";

export function SidePanel({
  title,
  icon,
  onClose,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside className="pop-in absolute inset-y-0 right-0 z-30 flex w-80 flex-col border-l border-line bg-surface shadow-2xl">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold">
          <span className="text-ink-faint">{icon}</span> {title}
        </h2>
        <button onClick={onClose} aria-label="Close panel" className="rounded-md p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink">
          <IconX size={15} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
    </aside>
  );
}

export function ActivityPanel({ onClose }: { onClose: () => void }) {
  const { board } = useBoard();
  const [items, setItems] = useState<ActivityDTO[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/boards/${board.id}/activity?limit=80`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ActivityDTO[] | null) => {
        if (!cancelled && data) setItems(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [board.id]);

  return (
    <SidePanel title="Activity" icon={<IconActivity size={15} />} onClose={onClose}>
      {items === null ? (
        <p className="text-xs text-ink-faint">Loading…</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-ink-faint">Nothing has happened yet.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => (
            <li key={a.id} className="border-l-2 border-line pl-3 text-[13px] leading-snug">
              <p className="text-ink">{a.message}</p>
              <p className="mt-0.5 font-mono text-[10.5px] text-ink-faint">{formatTimestamp(a.createdAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </SidePanel>
  );
}

export function ArchivePanel({
  onClose,
  onOpenCard,
}: {
  onClose: () => void;
  onOpenCard: (cardId: string) => void;
}) {
  const { board, restoreCard, restoreList, deleteCard, deleteList } = useBoard();
  const [tab, setTab] = useState<"cards" | "lists">("cards");

  return (
    <SidePanel title="Archive" icon={<IconArchive size={15} />} onClose={onClose}>
      <div className="mb-4 flex rounded-lg border border-line p-0.5">
        {(["cards", "lists"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
              tab === t ? "bg-accent text-accent-ink" : "text-ink-faint hover:text-ink"
            }`}
          >
            {t} ({t === "cards" ? board.archivedCards.length : board.archivedLists.length})
          </button>
        ))}
      </div>

      {tab === "cards" ? (
        board.archivedCards.length === 0 ? (
          <p className="text-xs text-ink-faint">No archived cards.</p>
        ) : (
          <ul className="space-y-2.5">
            {board.archivedCards.map(({ card, listName }) => (
              <li key={card.id} className="rounded-xl border border-line bg-surface-2 p-3">
                <button onClick={() => onOpenCard(card.id)} className="block w-full text-left text-[13.5px] font-medium hover:text-accent">
                  {card.title}
                </button>
                <p className="mt-0.5 font-mono text-[10.5px] text-ink-faint">from {listName}</p>
                <div className="mt-2 flex gap-1.5">
                  <button
                    onClick={() => void restoreCard(card.id)}
                    className="rounded-md bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-ink hover:bg-accent-strong"
                  >
                    Restore
                  </button>
                  <button
                    onClick={() => deleteCard(card.id)}
                    className="rounded-md px-2.5 py-1 text-[11px] text-danger hover:bg-danger/10"
                  >
                    Delete forever
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : board.archivedLists.length === 0 ? (
        <p className="text-xs text-ink-faint">No archived lists.</p>
      ) : (
        <ul className="space-y-2.5">
          {board.archivedLists.map((list) => (
            <li key={list.id} className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="text-[13.5px] font-medium">{list.name}</p>
              <p className="mt-0.5 font-mono text-[10.5px] text-ink-faint">
                {list.cards.length} card{list.cards.length === 1 ? "" : "s"}
              </p>
              <div className="mt-2 flex gap-1.5">
                <button
                  onClick={() => void restoreList(list.id)}
                  className="rounded-md bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-ink hover:bg-accent-strong"
                >
                  Restore
                </button>
                <button
                  onClick={() => deleteList(list.id)}
                  className="rounded-md px-2.5 py-1 text-[11px] text-danger hover:bg-danger/10"
                >
                  Delete forever
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SidePanel>
  );
}
