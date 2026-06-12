"use client";

// Cmd/Ctrl-K quick switcher — find boards and cards everywhere, jump to them.

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { SearchResult } from "@/lib/types";
import { gradientCss } from "@/lib/palette";
import { IconSearch, IconColumns } from "./icons";
import { Kbd } from "./ui";

export function QuickSwitcher() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Global hotkey
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setResults([]);
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  // Debounced search
  useEffect(() => {
    if (!open) return;
    if (query.trim() === "") {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) {
          const data = (await res.json()) as SearchResult[];
          setResults(data);
          setSelected(0);
        }
      } catch {
        // network failures just leave the previous results in place
      } finally {
        setLoading(false);
      }
    }, 160);
    return () => clearTimeout(t);
  }, [query, open]);

  const go = useCallback(
    (r: SearchResult) => {
      setOpen(false);
      if (r.kind === "board") router.push(`/b/${r.id}`);
      else router.push(`/b/${r.boardId}?card=${r.id}`);
    },
    [router]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelected((s) => Math.min(s + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelected((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter" && results[selected]) {
      e.preventDefault();
      go(results[selected]);
    }
  };

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${selected}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  if (!open) return null;

  return (
    <div
      className="fade-in fixed inset-0 z-[90] flex items-start justify-center bg-[var(--overlay)] p-4 pt-[14vh] backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="pop-in w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <IconSearch className="text-ink-faint" size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search boards and cards…"
            className="w-full bg-transparent py-3.5 text-[15px] outline-none placeholder:text-ink-faint"
            aria-label="Search boards and cards"
          />
          <Kbd>esc</Kbd>
        </div>
        <div ref={listRef} className="max-h-[46vh] overflow-y-auto p-2">
          {query.trim() === "" ? (
            <p className="px-3 py-6 text-center text-sm text-ink-faint">
              Type to search every board and card.
            </p>
          ) : results.length === 0 && !loading ? (
            <p className="px-3 py-6 text-center text-sm text-ink-faint">
              Nothing matches &ldquo;{query}&rdquo;.
            </p>
          ) : (
            results.map((r, i) => (
              <button
                key={`${r.kind}-${r.id}`}
                data-index={i}
                onClick={() => go(r)}
                onMouseMove={() => setSelected(i)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${
                  i === selected ? "bg-accent-soft" : ""
                }`}
              >
                {r.kind === "board" ? (
                  <>
                    <span
                      className="grain flex h-8 w-8 flex-none items-center justify-center overflow-hidden rounded-lg text-sm"
                      style={{ background: gradientCss(r.gradient) }}
                    >
                      <span className="relative z-10">{r.emoji ?? <IconColumns className="text-white" />}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.name}</span>
                      <span className="block font-mono text-[11px] text-ink-faint">board</span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-line bg-surface-2 text-ink-faint">
                      <IconColumns size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {r.title}
                        {r.archived && (
                          <span className="ml-2 font-mono text-[10px] text-ink-faint">archived</span>
                        )}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-ink-faint">
                        {r.boardEmoji ? `${r.boardEmoji} ` : ""}
                        {r.boardName} · {r.listName}
                      </span>
                    </span>
                  </>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
