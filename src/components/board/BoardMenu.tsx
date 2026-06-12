"use client";

// Board menu: appearance, labels manager, export (JSON / Markdown / CSV),
// import, and board deletion.

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BOARD_EMOJI, GRADIENTS, LABEL_COLORS, labelColor } from "@/lib/palette";
import { useBoard } from "./store";
import { Dialog, Menu, MenuItem, MenuSeparator } from "@/components/ui";
import { useToast } from "@/components/toast";
import {
  IconCheck,
  IconDots,
  IconDownload,
  IconImage,
  IconLabel,
  IconPencil,
  IconTrash,
  IconUpload,
  IconX,
} from "@/components/icons";

export function BoardMenu() {
  const { board, deleteBoard } = useBoard();
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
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

  return (
    <>
      <Menu
        align="right"
        label="Board menu"
        button={
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink">
            <IconDots size={16} />
          </span>
        }
      >
        {(close) => (
          <>
            <MenuItem icon={<IconImage size={15} />} onClick={() => { close(); setAppearanceOpen(true); }}>
              Background &amp; icon
            </MenuItem>
            <MenuItem icon={<IconLabel size={15} />} onClick={() => { close(); setLabelsOpen(true); }}>
              Labels
            </MenuItem>
            <MenuSeparator />
            <a
              href={`/api/boards/${board.id}/export?format=json`}
              download
              onClick={close}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-2"
            >
              <span className="text-ink-faint"><IconDownload size={15} /></span>
              Export JSON <span className="ml-auto font-mono text-[10px] text-ink-faint">re-importable</span>
            </a>
            <a
              href={`/api/boards/${board.id}/export?format=markdown`}
              download
              onClick={close}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-2"
            >
              <span className="text-ink-faint"><IconDownload size={15} /></span>
              Export Markdown
            </a>
            <a
              href={`/api/boards/${board.id}/export?format=csv`}
              download
              onClick={close}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface-2"
            >
              <span className="text-ink-faint"><IconDownload size={15} /></span>
              Export CSV
            </a>
            <MenuItem icon={<IconUpload size={15} />} onClick={() => { close(); importRef.current?.click(); }}>
              Import board from JSON…
            </MenuItem>
            <MenuSeparator />
            <MenuItem danger icon={<IconTrash size={15} />} onClick={() => { close(); setDeleteOpen(true); }}>
              Delete board…
            </MenuItem>
          </>
        )}
      </Menu>

      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importBoard(f);
          e.target.value = "";
        }}
      />

      <AppearanceDialog open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
      <LabelsDialog open={labelsOpen} onClose={() => setLabelsOpen(false)} />

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete board">
        <div className="p-5">
          <p className="text-sm text-ink-soft">
            Delete <strong className="text-ink">{board.name}</strong> with everything on it? This
            can&rsquo;t be undone — export it to JSON first if you might want it back.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setDeleteOpen(false)} className="rounded-lg border border-line px-3.5 py-2 text-sm hover:bg-surface-2">
              Cancel
            </button>
            <button
              onClick={() => void deleteBoard()}
              className="rounded-lg bg-danger px-3.5 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Delete forever
            </button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

function AppearanceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { board, setBoardAppearance } = useBoard();
  return (
    <Dialog open={open} onClose={onClose} title="Background & icon">
      <div className="p-5">
        <p className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-faint">Background</p>
        <div className="flex flex-wrap gap-2">
          {GRADIENTS.map((g) => (
            <button
              key={g.key}
              title={g.name}
              onClick={() => setBoardAppearance({ gradient: g.key })}
              className={`h-9 w-12 rounded-lg transition-transform hover:scale-105 ${
                board.gradient === g.key ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""
              }`}
              style={{ background: g.css }}
              aria-label={`Background ${g.name}`}
            />
          ))}
        </div>
        <p className="mb-1.5 mt-4 font-mono text-[11px] uppercase tracking-wider text-ink-faint">Icon</p>
        <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto">
          <button
            onClick={() => setBoardAppearance({ emoji: null })}
            className={`rounded-md px-2 py-1 text-xs ${board.emoji === null ? "bg-accent-soft text-accent" : "text-ink-faint hover:bg-surface-2"}`}
          >
            none
          </button>
          {BOARD_EMOJI.map((e) => (
            <button
              key={e}
              onClick={() => setBoardAppearance({ emoji: e })}
              className={`rounded-md px-1.5 py-1 text-base leading-none ${board.emoji === e ? "bg-accent-soft" : "hover:bg-surface-2"}`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

function LabelsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { board, addLabel, updateLabel, deleteLabel } = useBoard();
  const [name, setName] = useState("");
  const [color, setColor] = useState(LABEL_COLORS[0].key);
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  async function create() {
    const n = name.trim();
    if (n === "") return;
    setName("");
    await addLabel(n, color);
  }

  return (
    <Dialog open={open} onClose={onClose} title="Board labels">
      <div className="p-5">
        <ul className="space-y-1.5">
          {board.labels.map((l) => {
            const c = labelColor(l.color);
            return (
              <li key={l.id} className="flex items-center gap-2">
                {editing === l.id ? (
                  <>
                    <input
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          if (editName.trim() !== "") updateLabel(l.id, { name: editName.trim() });
                          setEditing(null);
                        }
                        if (e.key === "Escape") setEditing(null);
                      }}
                      className="h-7 flex-1 rounded-md border border-accent bg-surface-2 px-2 text-sm outline-none"
                      maxLength={60}
                    />
                    <div className="flex gap-0.5">
                      {LABEL_COLORS.map((lc) => (
                        <button
                          key={lc.key}
                          onClick={() => updateLabel(l.id, { color: lc.key })}
                          className={`h-5 w-5 rounded ${l.color === lc.key ? "ring-2 ring-accent ring-offset-1 ring-offset-surface" : ""}`}
                          style={{ background: lc.bg }}
                          aria-label={`Color ${lc.name}`}
                        />
                      ))}
                    </div>
                    <button
                      onClick={() => {
                        if (editName.trim() !== "") updateLabel(l.id, { name: editName.trim() });
                        setEditing(null);
                      }}
                      aria-label="Save label"
                      className="rounded-md p-1.5 text-ok hover:bg-surface-2"
                    >
                      <IconCheck size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="h-7 flex-1 rounded-md px-2.5 text-sm font-semibold leading-7" style={{ background: c.bg, color: c.fg }}>
                      {l.name}
                    </span>
                    <button
                      onClick={() => {
                        setEditing(l.id);
                        setEditName(l.name);
                      }}
                      aria-label={`Edit label ${l.name}`}
                      className="rounded-md p-1.5 text-ink-faint hover:bg-surface-2 hover:text-ink"
                    >
                      <IconPencil size={14} />
                    </button>
                    <button
                      onClick={() => deleteLabel(l.id)}
                      aria-label={`Delete label ${l.name}`}
                      className="rounded-md p-1.5 text-ink-faint hover:bg-danger/10 hover:text-danger"
                    >
                      <IconX size={14} />
                    </button>
                  </>
                )}
              </li>
            );
          })}
          {board.labels.length === 0 && <p className="text-sm text-ink-faint">No labels yet.</p>}
        </ul>

        <div className="mt-5 border-t border-line pt-4">
          <p className="mb-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-faint">New label</p>
          <div className="flex items-center gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void create();
              }}
              placeholder="Label name…"
              className="h-8 flex-1 rounded-md border border-line bg-surface-2 px-2.5 text-sm outline-none placeholder:text-ink-faint focus:border-accent"
              maxLength={60}
            />
            <button
              onClick={() => void create()}
              disabled={name.trim() === ""}
              className="h-8 rounded-md bg-accent px-3 text-xs font-medium text-accent-ink hover:bg-accent-strong disabled:opacity-50"
            >
              Add
            </button>
          </div>
          <div className="mt-2 flex gap-1">
            {LABEL_COLORS.map((lc) => (
              <button
                key={lc.key}
                onClick={() => setColor(lc.key)}
                className={`h-6 w-7 rounded-md transition-transform hover:scale-105 ${color === lc.key ? "ring-2 ring-accent ring-offset-1 ring-offset-surface" : ""}`}
                style={{ background: lc.bg }}
                aria-label={`Color ${lc.name}`}
              />
            ))}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
