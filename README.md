# BoardStuff

**A free, open-source Trello alternative.** Kanban boards — lists, drag-and-drop
cards, labels, due dates, checklists, card covers, a calendar view, full
export/import — **unlimited boards, every feature on**, self-hosted in a SQLite
file on your own machine.

Part of the "Stuff" suite by Josh Storm.

## Why self-host your boards?

A kanban board is lists + cards + drag-and-drop. Yet Trello's free plan caps a
Workspace at **10 boards**, limits you to **one Power-Up's worth** of the good
stuff, and bills **per user per month** once a team grows — and using it at all
now requires an **Atlassian account**, with every board living in Atlassian's
cloud. BoardStuff has no pricing page and no account:

| | Trello Free | BoardStuff |
|---|---|---|
| Boards | **10 per Workspace** | **Unlimited** |
| Cards / lists / checklists | ✓ | **Unlimited** |
| Advanced checklists, custom fields, automation | Paywalled / Power-Up-gated | **Built in, free** |
| Account required | **Atlassian account** | **None** |
| Where your boards live | Atlassian's cloud | **A SQLite file on your box** |
| Export your data | Limited | **JSON (exact round-trip) + Markdown + CSV** |
| Price | $0, then per-user/mo | $0, MIT |

- **Your data.** Every board, list, card, and comment lives in `prisma/dev.db`
  on your machine. Back it up by copying a file; there's no cloud to be locked
  out of.
- **No account, no lock-in.** No sign-up, no Atlassian account, no API keys, no
  OAuth, no telemetry. Export any board to JSON and it round-trips back in
  **exactly** — your boards are never stuck here.
- **Free.** MIT-licensed. No seats, no tiers, no 10-board cap, no Power-Up limits.

## Quick start (zero credentials)

```bash
npm install
npm run setup   # creates the SQLite db + seeds a demo board
npm run dev
```

Open **http://localhost:3106**. The seed gives you a "Welcome to BoardStuff"
board with lists, labelled cards, due dates, and checklists so it demos
instantly. Delete it from the UI (or wipe `prisma/dev.db` and re-run setup) when
you're ready to start your own.

## What's inside

### Core
- **Home** — board tiles with a gradient/emoji identity and live card count;
  create, rename, recolor, and delete boards. No cap, ever.
- **Lists** — create and rename inline, **drag to reorder**, archive and restore,
  with an optional per-list **WIP limit** that highlights when exceeded.
- **Cards** — create inline; **drag-and-drop within and between lists** with
  optimistic UI and positions that persist correctly. A rich card modal carries
  a title, a **Markdown description** (rendered), board-scoped colored **labels**,
  a **due date** (with overdue / due-soon highlighting on the card face),
  **checklists** with progress bars, and a per-card **activity log**.
- **Quick switcher (⌘K / Ctrl-K)** — fuzzy-search every board and card by text
  and jump straight to it, fully keyboard-driven (arrows + enter).
- **Slick UX** — light / dark theme (no flash on load), keyboard shortcuts,
  shareable card URLs, and card faces that show label, due, and checklist badges.

### Above and beyond
- **Filters per board** — by label, by due window (overdue / this week /
  scheduled / none), and free text, all combinable.
- **Card covers** — a solid color or an uploaded image — plus board emoji.
- **Calendar view** — every card with a due date laid out on a month grid.
- **Archive & restore** — for both cards and lists, with a per-board archive
  panel and a full **activity feed**.
- **Export / import (the anti-lock-in headline)** — a board exports to **JSON**
  that re-imports *exactly* (verified by the test suite), and to **Markdown** and
  **CSV** for your notes or spreadsheet.
- **Templates & duplication** — card templates, copy card, copy list (deep), and
  "move all cards" from one list to another.
- **Ordering engine** — a pure, **unit-tested** fractional-position engine
  (reorder + cross-list-move edge cases, with automatic rebalancing when float
  precision runs out) — the thing sloppy kanban clones always get wrong.

## Tests

```bash
npm test       # 49 unit tests: ordering engine, dates, filters, markdown
npm run e2e    # 203-check end-to-end acceptance run
```

`npm run e2e` needs a fresh `npm run setup` and the dev server running
(`npm run dev`) in another terminal. It drives the **real HTTP API** through the
full acceptance flow: create board/lists/cards → heavy reorder and cross-list
move sequences (verifying positions after every step) → **concurrent moves**
(firing many at once to catch the classic fractional-ordering race — no card
lost, no position collision, every list strictly ascending) → labels / due dates
/ checklists → overdue flagging → search → filter combinations → WIP / archive +
restore / copy / templates / move-all → activity feed → **export → wipe → import
→ exact round-trip** → Markdown/CSV shape → import validation.

> **On drag-and-drop feel:** the position **APIs** are verified exhaustively
> (including under concurrency). The final *feel* of dragging — pointer tracking,
> drop animations, cross-list previews — is best confirmed in a live browser;
> the suite proves the data layer underneath it is correct.

## Out of scope (for now)

Multi-user / real-time collaboration, notifications, Power-Up-style integrations,
and native mobile apps are intentionally out of scope. Maybe future; the board
view is the product.

## License

MIT — Copyright (c) 2026 Josh Storm. See [LICENSE](LICENSE).
