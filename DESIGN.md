# Pixel Alpha: design rules

The house style for every Pixel Alpha screen. It is written for whoever
builds the next one, person or AI agent.

The values live in code: `src/index.css` (`@theme inline` and the two theme
blocks). This file says how to use them.

`design_handoff_concept4/` is the original handoff the app was built from.
Where the two disagree, this file wins.

The shape follows Open Design's `DESIGN.md` convention
(github.com/nexu-io/open-design), so the same file can brief a design tool.

## Theme

- **The idea** is "Concept 4 Hybrid": the clarity of a trading terminal,
  with a warm, rounded layout that a newcomer is not afraid of.
- **The data reads like a terminal.** Figures are monospaced, labels are
  short and uppercase, gains are green and losses are red.
- **The frame is friendly.** Cards are rounded, spacing is generous, and
  the one accent is gold.
- **Dark is the default.** Light mode is a full twin, set by `data-theme`
  on `<html>` and stored in `localStorage['sinegu-theme']`. Every colour is
  a token, so a screen works in both themes without extra code.
- **Two exceptions use fixed colours**, because a theme switch must never
  change them: the printable invoice and the share images (the P&L card and
  the Telegram win card).

## Colour roles

| Role | Token (Tailwind) | Dark | Light | Use |
|---|---|---|---|---|
| Page | `bg-bg` | #0a0c11 | #faf7f1 | behind everything |
| Card | `bg-surface` | #0f1319 | #ffffff | every card |
| Inset | `bg-surface2` | #0b0e13 | #fbf8f2 | tiles, segmented controls and inputs inside a card |
| Line | `border-border` | #1f2732 | #ece2d2 | card and tile edges |
| Hairline | `border-hair` | #161d26 | #f0e8db | dividers inside a card |
| Text | `text-text` | #e7ecf3 | #1b1712 | figures and titles |
| Muted | `text-muted` | #8b94a3 | #6f6a60 | sub-lines and labels |
| Faint | `text-faint` | #5b6472 | #9a9284 | placeholders and disabled text only: about 3:1 on a card, too faint to read |
| Accent | `text-accent` / `bg-accent-soft` / `border-accent-line` | #d9ad55 | #b8862a | the one highlight: the active tab, the lead figure, icon chips |
| Gain | `text-green` | #2fd67a | #0fae76 | a positive P&L, a deposit |
| Loss | `text-red` | #ff5a5a | #e0492b | a negative P&L, a withdrawal |
| House roles | `teal`, `silver` | | | the collaborator badge, demo money |

- **Tints come from the token, never from a typed rgba.** For example:
  `bg-[color-mix(in_srgb,var(--green)_12%,transparent)]`, the
  `ui/Pill.tsx` pattern. A typed `rgba(255,90,90,…)` misses the light
  theme's red.
- **Gain and loss are never told apart by colour alone.** Always add a
  sign (+ / −), a direction (bar up / down) or a word.

## Typography

| Family | Token | Use |
|---|---|---|
| Bricolage Grotesque 600–800 | `font-display` | card titles, KPI values, headings |
| Plus Jakarta Sans 400–700 | `font-body` (default) | sentences, buttons, tabs |
| IBM Plex Mono 400–600 | `font-mono` | every figure, uppercase labels, dates in data, axis labels |

**The type scale has seven steps.** Use these sizes and no others:

| Step | Size | Typical use |
|---|---|---|
| label | 10.5px | mono, uppercase, `tracking-[0.07em]`: tile labels, table heads, axis |
| caption | 11.5px | sub-lines under a figure, chart footnotes |
| small | 12.5px | tabs, chips, table cells, card subtitles |
| body | 13.5px | sentences inside a card, notices |
| title | 15px | card title (`font-display font-extrabold`) |
| value | 18px | a metric tile's figure, a modal title |
| stat | 26px | a KPI card's lead figure (30px allowed for one hero figure per page) |

Figures always use tabular numerals (`tabular-nums`; Plex Mono has them),
so a column of numbers lines up and a tweening figure does not jitter.

## Spacing and radius

- **Spacing:**
  - `p-card` (20px) is the padding inside every card.
  - `gap-stack` (16px) separates the cards in a column and in a grid.
  - Tiles inside a card sit 10px apart.
  - `px-gutter` (24px) is the page edge.
  - On a phone (≤ 640px), card padding drops to 16px; nothing touches an edge.
- **Radius**, by what the thing is:

  | Token | Size | For |
  |---|---|---|
  | `rounded-card` | 16px | card |
  | `rounded-row` | 12px | tile inside a card |
  | `rounded-field` | 10px | input |
  | `rounded-seg` | 10px | segmented control |
  | `rounded-btn` | 8px | button |
  | `rounded-pill` | pill | pill or chip |
  | `rounded-[9px]` | 9px | icon chip, the only arbitrary radius allowed |

## Components

- **Card** = `rounded-card border border-border bg-surface p-card`.
  - Every card opens with the same header: a 28px icon chip (accent soft
    fill, accent line, a 16px lucide icon), the title (`title` step), and a
    one-line subtitle (`small`, muted).
  - Actions (a menu, a switch) sit at the header's right.
  - Built once: `components/analytics/CardHeader.tsx`. Use it, never a copy.
  - The card names its basis in the subtitle: "after fees" or "before fees".
- **KPI card**: a label (`label` step), the lead figure (`stat`), and one
  sub-line (`caption`). The lead figure is green or red by its sign; the
  page's single lead KPI may use the accent.
- **Metric tile** (inside a card): `rounded-row bg-surface2 border border-border`,
  then a label, a `value` figure and an optional caption.
  - When a figure needs explaining it gets an **info button** (ⓘ) that opens
    the explanation on tap as well as on hover. Never `title=`, which a
    phone cannot open. Built once: `components/analytics/InfoTip.tsx`.
- **Segmented control / tabs**: `ui/Tabs.tsx` or `ui/filters/Segmented`.
  - The active item is `bg-surface` and bold.
  - On a phone the control scrolls sideways or becomes a 2×2 grid; it never
    clips an item off the edge.
- **Filters**: the shared kit in `components/ui/filters`, with state in the
  URL (see `FilterPanel.tsx`).
- **Modal**: portaled to `<body>`.
  - It opens with focus inside, closes on Escape and on the scrim, and locks
    the page scroll while open (`hooks/useDialogFocus`).
  - Destructive actions go through `ui/ConfirmModal.tsx`.
- **Notices**: `ui/NoticeStrip.tsx`, or a muted `bg-surface2` box for a
  sentence about the view ("No closed trades in this view…").

## Charts

- **Every value chart has a y-axis** with 3–5 round tick values (`$0`,
  `$100`, `$200`). Hover adds detail; it is never the only way to read an
  amount. Ticks come from `lib/chartTicks.ts` (`niceTicks`, `fmtAxisMoney`).
- **Charts are drawn at their real pixel width.** Measure the box
  (`hooks/useElementWidth`). Never put a fixed-height SVG with a fixed viewBox inside
  a fluid box: on a phone its text shrinks to unreadable.
  - Labels stay at the `label` step at every width.
  - When they would collide, show fewer: every 2nd month, or the last 6
    months on a phone.
- **Zero is a line**, dashed, in `border`. Bars grow up (green) and down
  (red) from it.
- **One basis per chart**, the page's "Profit shown" switch. The other basis
  sits in the hover readout.
- **Colours for series** come from `lib/chart.ts` (`seriesColor`, or
  `distinctSeriesColors` when several series share one chart), never a
  new palette.
- **Axis labels carry `data-axis`**, so the figures check
  (`.claude/skills/screenshots/figures.mjs`) reads them as layout, not
  figures.

## Motion

- **First scroll-in**: AOS `fade-up` (700ms, once). Stagger with
  `data-aos-delay` in steps of 50.
- **A filter or tab swaps content**: the switched region replays
  `animate-[fadeup_0.35s_ease-out]` via a `key`. This does **not** apply to
  Performance Analytics: there the figures update in place, fade while
  loading, and show "Updating…".
- **Figures may glide to a new value** (`hooks/useTween`). Under
  `prefers-reduced-motion` they jump.
- No animation loops on data, and none longer than 700ms.

## Accessibility and touch

- **Text contrast** is 4.5:1, including 10.5px labels and axis values.
  Those use `text-muted`; `text-faint` does not reach 4.5:1.
- **Tap targets** are at least 44×44px on a phone.
- **Controls are real `<button>` / `<a>` / `<input>` elements.** An
  icon-only button carries `aria-label`.
- **SVG**: decorative charts are `aria-hidden`. Where a chart carries
  meaning, give a text alternative: the figures beside it, or `role="img"`
  plus a label.
- **Every page works from 360px wide up.** Check it at 390px and 1366px
  (the screenshots skill does both).

## Things to avoid

- Typed colours (`rgba(…)`, hex) where a token exists, and two reds on one
  page.
- Font sizes or radii outside the scales above.
- `title=` tooltips, and anything else that only hover can reveal.
- Fixed-height SVGs that squash on a phone; charts with no y-axis values.
- A card stretched across the full row to show three lines. Pair it with
  another, or let it size to its content.
- Copying the same card-header markup into a new file. Use the shared
  header.
- Invented numbers in marketing or empty states. Use real data or nothing.
- Gradient washes, left-border "callout" cards, emoji as icons.
