"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { BoardDTO } from "@/lib/types";
import { gradientCss } from "@/lib/palette";
import { BoardProvider, useBoard } from "./store";
import { BoardCanvas } from "./BoardCanvas";
import { CalendarView } from "./CalendarView";
import { FilterBar } from "./FilterBar";
import { CardModal } from "./CardModal";
import { ActivityPanel, ArchivePanel } from "./Panels";
import { BoardMenu } from "./BoardMenu";
import { Kbd, ThemeToggle } from "@/components/ui";
import {
  IconActivity,
  IconArchive,
  IconCalendar,
  IconColumns,
  IconHome,
  IconSearch,
} from "@/components/icons";

export function BoardShell({
  initialBoard,
  initialCardId,
}: {
  initialBoard: BoardDTO;
  initialCardId: string | null;
}) {
  return (
    <BoardProvider initialBoard={initialBoard}>
      <BoardShellInner initialCardId={initialCardId} />
    </BoardProvider>
  );
}

type View = "board" | "calendar";
type Panel = "activity" | "archive" | null;

function BoardShellInner({ initialCardId }: { initialCardId: string | null }) {
  const { board, renameBoard } = useBoard();
  const [view, setView] = useState<View>("board");
  const [panel, setPanel] = useState<Panel>(null);
  const [openCardId, setOpenCardId] = useState<string | null>(initialCardId);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(board.name);

  // Keep the URL shareable: /b/:id?card=:cardId while a card is open.
  const openCard = useCallback((cardId: string) => {
    setOpenCardId(cardId);
    const url = new URL(window.location.href);
    url.searchParams.set("card", cardId);
    window.history.replaceState(null, "", url.toString());
  }, []);

  const closeCard = useCallback(() => {
    setOpenCardId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("card");
    window.history.replaceState(null, "", url.toString());
  }, []);

  useEffect(() => {
    document.title = `${board.name} · BoardStuff`;
  }, [board.name]);

  function commitName() {
    setEditingName(false);
    const next = nameDraft.trim();
    if (next !== "" && next !== board.name) renameBoard(next);
    else setNameDraft(board.name);
  }

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      {/* Gradient identity banner */}
      <div className="grain absolute inset-x-0 top-0 h-40 opacity-90" style={{ background: gradientCss(board.gradient) }} />
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-transparent via-[var(--bg)]/40 to-[var(--bg)]" />

      {/* Header */}
      <header className="relative z-10 flex items-center gap-2.5 px-5 pb-3 pt-4">
        <Link
          href="/"
          title="All boards"
          className="flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-white/25 bg-black/20 text-white backdrop-blur-sm transition-colors hover:bg-black/35"
        >
          <IconHome size={15} />
        </Link>

        {board.emoji && <span className="text-xl drop-shadow-sm">{board.emoji}</span>}

        {editingName ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitName();
              if (e.key === "Escape") {
                setNameDraft(board.name);
                setEditingName(false);
              }
            }}
            className="rounded-lg border border-white/40 bg-black/25 px-2.5 py-1 font-display text-lg font-bold text-white outline-none backdrop-blur-sm"
            maxLength={120}
          />
        ) : (
          <button
            onClick={() => {
              setNameDraft(board.name);
              setEditingName(true);
            }}
            className="rounded-lg px-2 py-1 text-left font-display text-lg font-bold text-white drop-shadow-sm transition-colors hover:bg-black/20"
            title="Click to rename"
          >
            {board.name}
          </button>
        )}

        {/* View toggle */}
        <div className="ml-3 flex rounded-lg border border-white/25 bg-black/20 p-0.5 backdrop-blur-sm">
          <button
            onClick={() => setView("board")}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              view === "board" ? "bg-surface text-ink shadow-sm" : "text-white/85 hover:text-white"
            }`}
          >
            <IconColumns size={13} /> Board
          </button>
          <button
            onClick={() => setView("calendar")}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              view === "calendar" ? "bg-surface text-ink shadow-sm" : "text-white/85 hover:text-white"
            }`}
          >
            <IconCalendar size={13} /> Calendar
          </button>
        </div>

        <span className="flex-1" />

        <button
          onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
          className="hidden items-center gap-2 rounded-lg border border-white/25 bg-black/20 px-2.5 py-1.5 text-xs text-white/85 backdrop-blur-sm hover:text-white md:flex"
        >
          <IconSearch size={13} /> Search <Kbd>⌘K</Kbd>
        </button>

        <button
          onClick={() => setPanel(panel === "activity" ? null : "activity")}
          title="Board activity"
          aria-pressed={panel === "activity"}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-sm transition-colors ${
            panel === "activity"
              ? "border-white bg-surface text-ink"
              : "border-white/25 bg-black/20 text-white hover:bg-black/35"
          }`}
        >
          <IconActivity size={15} />
        </button>
        <button
          onClick={() => setPanel(panel === "archive" ? null : "archive")}
          title="Archive"
          aria-pressed={panel === "archive"}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-sm transition-colors ${
            panel === "archive"
              ? "border-white bg-surface text-ink"
              : "border-white/25 bg-black/20 text-white hover:bg-black/35"
          }`}
        >
          <IconArchive size={15} />
        </button>

        <ThemeToggle />
        <BoardMenu />
      </header>

      {/* Filters */}
      <div className="relative z-10">
        <FilterBar />
      </div>

      {/* Main area */}
      <main className="relative z-0 min-h-0 flex-1">
        {view === "board" ? <BoardCanvas onOpenCard={openCard} /> : <CalendarView onOpenCard={openCard} />}

        {panel === "activity" && <ActivityPanel onClose={() => setPanel(null)} />}
        {panel === "archive" && <ArchivePanel onClose={() => setPanel(null)} onOpenCard={openCard} />}
      </main>

      {openCardId && <CardModal cardId={openCardId} onClose={closeCard} />}
    </div>
  );
}
