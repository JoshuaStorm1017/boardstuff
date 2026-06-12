"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { BoardSummary } from "@/lib/types";
import { BOARD_EMOJI, GRADIENTS, gradientCss } from "@/lib/palette";
import { Dialog, Kbd, Menu, MenuItem, MenuSeparator, ThemeToggle } from "@/components/ui";
import { useToast } from "@/components/toast";
import { IconDots, IconPencil, IconPlus, IconSearch, IconTrash, IconUpload } from "@/components/icons";

export function HomeView({ initialBoards }: { initialBoards: BoardSummary[] }) {
  const [boards, setBoards] = useState(initialBoards);
  const [createOpen, setCreateOpen] = useState(false);
  const [renaming, setRenaming] = useState<BoardSummary | null>(null);
  const [deleting, setDeleting] = useState<BoardSummary | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const router = useRouter();

  async function importBoard(file: File) {
    let doc: unknown;
    try {
      doc = JSON.parse(await file.text());
    } catch {
      toast("That file isn't valid JSON.");
      return;
    }
    const res = await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doc),
    }).catch(() => null);
    if (!res || !res.ok) {
      const err = res ? ((await res.json().catch(() => null)) as { error?: string } | null) : null;
      toast(err?.error ?? "Import failed.");
      return;
    }
    const { id } = (await res.json()) as { id: string };
    toast("Board imported.", "info");
    router.push(`/b/${id}`);
  }

  async function deleteBoard(b: BoardSummary) {
    setBoards((all) => all.filter((x) => x.id !== b.id));
    setDeleting(null);
    const res = await fetch(`/api/boards/${b.id}`, { method: "DELETE" }).catch(() => null);
    if (!res || !res.ok) {
      toast("Couldn't delete the board.");
      router.refresh();
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-6 pb-24">
      <header className="flex items-center justify-between gap-4 py-8">
        <div className="rise-in">
          <h1 className="font-display text-3xl font-bold tracking-tight">
            Board<span className="text-accent">Stuff</span>
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            Unlimited boards. Every feature on. All of it on your own machine.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
            className="hidden items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-faint transition-colors hover:border-line-strong hover:text-ink sm:flex"
          >
            <IconSearch size={14} />
            <span>Search</span>
            <Kbd>⌘K</Kbd>
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-ink-faint">
            Your boards · {boards.length}
          </h2>
          <button
            onClick={() => importRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-ink-soft hover:bg-surface hover:text-ink"
          >
            <IconUpload size={14} /> Import board
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importBoard(f);
              e.target.value = "";
            }}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((b, i) => (
            <div key={b.id} className="rise-in group relative" style={{ animationDelay: `${Math.min(i * 45, 360)}ms` }}>
              <Link
                href={`/b/${b.id}`}
                className="grain block h-36 overflow-hidden rounded-2xl shadow-sm ring-1 ring-black/5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
                style={{ background: gradientCss(b.gradient) }}
              >
                <div className="relative z-10 flex h-full flex-col justify-between p-4 text-white">
                  <div className="flex items-start justify-between">
                    <span className="text-2xl drop-shadow-sm">{b.emoji ?? ""}</span>
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold leading-tight drop-shadow-sm">
                      {b.name}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-white/85">
                      {b.cardCount} card{b.cardCount === 1 ? "" : "s"} · {b.listCount} list
                      {b.listCount === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
              </Link>
              <div className="absolute right-3 top-3 z-20 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                <Menu
                  align="right"
                  label={`Board actions for ${b.name}`}
                  button={
                    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-black/25 text-white backdrop-blur-sm hover:bg-black/40">
                      <IconDots size={15} />
                    </span>
                  }
                >
                  {(close) => (
                    <>
                      <MenuItem
                        icon={<IconPencil size={15} />}
                        onClick={() => {
                          close();
                          setRenaming(b);
                        }}
                      >
                        Rename board
                      </MenuItem>
                      <MenuSeparator />
                      <MenuItem
                        danger
                        icon={<IconTrash size={15} />}
                        onClick={() => {
                          close();
                          setDeleting(b);
                        }}
                      >
                        Delete board…
                      </MenuItem>
                    </>
                  )}
                </Menu>
              </div>
            </div>
          ))}

          <button
            onClick={() => setCreateOpen(true)}
            className="rise-in flex h-36 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-strong text-ink-faint transition-all hover:border-accent hover:text-accent"
            style={{ animationDelay: `${Math.min(boards.length * 45, 400)}ms` }}
          >
            <IconPlus size={22} />
            <span className="text-sm font-medium">New board</span>
          </button>
        </div>

        {boards.length === 0 && (
          <p className="mt-10 text-center text-sm text-ink-faint">
            No boards yet — create one, or run <code className="font-mono">npm run setup</code> to get the demo board.
          </p>
        )}
      </main>

      <CreateBoardDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => router.push(`/b/${id}`)}
      />

      <RenameBoardDialog
        board={renaming}
        onClose={() => setRenaming(null)}
        onRenamed={(id, name) => setBoards((all) => all.map((x) => (x.id === id ? { ...x, name } : x)))}
      />

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} title="Delete board">
        <div className="p-5">
          <p className="text-sm text-ink-soft">
            Delete <strong className="text-ink">{deleting?.name}</strong> and every list, card and
            checklist on it? This can&rsquo;t be undone — consider exporting it to JSON first.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              onClick={() => setDeleting(null)}
              className="rounded-lg border border-line px-3.5 py-2 text-sm hover:bg-surface-2"
            >
              Cancel
            </button>
            <button
              onClick={() => deleting && deleteBoard(deleting)}
              className="rounded-lg bg-danger px-3.5 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Delete forever
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function CreateBoardDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [gradient, setGradient] = useState(GRADIENTS[0].key);
  const [emoji, setEmoji] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function create() {
    if (name.trim() === "" || busy) return;
    setBusy(true);
    const res = await fetch("/api/boards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), gradient, emoji }),
    }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      toast("Couldn't create the board.");
      return;
    }
    const data = (await res.json()) as { id: string };
    setName("");
    setEmoji(null);
    onClose();
    onCreated(data.id);
  }

  return (
    <Dialog open={open} onClose={onClose} title="New board">
      <form
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <div
          className="grain mb-4 flex h-24 items-end overflow-hidden rounded-xl p-4"
          style={{ background: gradientCss(gradient) }}
        >
          <span className="relative z-10 font-display text-lg font-semibold text-white drop-shadow-sm">
            {emoji ? `${emoji} ` : ""}
            {name || "Untitled board"}
          </span>
        </div>

        <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-ink-faint">
          Name
        </label>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. House renovation"
          className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-sm outline-none placeholder:text-ink-faint focus:border-accent"
          maxLength={120}
        />

        <label className="mb-1.5 mt-4 block font-mono text-[11px] uppercase tracking-wider text-ink-faint">
          Background
        </label>
        <div className="flex flex-wrap gap-2">
          {GRADIENTS.map((g) => (
            <button
              type="button"
              key={g.key}
              title={g.name}
              onClick={() => setGradient(g.key)}
              className={`h-9 w-12 rounded-lg transition-transform hover:scale-105 ${
                gradient === g.key ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""
              }`}
              style={{ background: g.css }}
              aria-label={`Background ${g.name}`}
            />
          ))}
        </div>

        <label className="mb-1.5 mt-4 block font-mono text-[11px] uppercase tracking-wider text-ink-faint">
          Icon
        </label>
        <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
          <button
            type="button"
            onClick={() => setEmoji(null)}
            className={`rounded-md px-2 py-1 text-xs ${emoji === null ? "bg-accent-soft text-accent" : "text-ink-faint hover:bg-surface-2"}`}
          >
            none
          </button>
          {BOARD_EMOJI.map((e) => (
            <button
              type="button"
              key={e}
              onClick={() => setEmoji(e)}
              className={`rounded-md px-1.5 py-1 text-base leading-none ${
                emoji === e ? "bg-accent-soft" : "hover:bg-surface-2"
              }`}
            >
              {e}
            </button>
          ))}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line px-3.5 py-2 text-sm hover:bg-surface-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={name.trim() === "" || busy}
            className="rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-ink hover:bg-accent-strong disabled:opacity-50"
          >
            Create board
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function RenameBoardDialog({
  board,
  onClose,
  onRenamed,
}: {
  board: BoardSummary | null;
  onClose: () => void;
  onRenamed: (id: string, name: string) => void;
}) {
  const [name, setName] = useState("");
  const toast = useToast();

  useEffect(() => {
    if (board) setName(board.name);
  }, [board]);

  async function save() {
    if (!board || name.trim() === "") return;
    const next = name.trim();
    onRenamed(board.id, next);
    onClose();
    const res = await fetch(`/api/boards/${board.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: next }),
    }).catch(() => null);
    if (!res || !res.ok) toast("Couldn't rename the board.");
  }

  return (
    <Dialog open={board !== null} onClose={onClose} title="Rename board">
      <form
        className="p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-accent"
          maxLength={120}
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line px-3.5 py-2 text-sm hover:bg-surface-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={name.trim() === ""}
            className="rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-ink hover:bg-accent-strong disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </form>
    </Dialog>
  );
}
