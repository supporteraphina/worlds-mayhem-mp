# DESIGN.md — Worlds Mayhem (Riot Esports Broadcast Desk & Tactical War Room)

## 1. Visual North Star
**Modern LCK / LEC / League of Legends World Championship Broadcast Desk & Tactical Scouting Room.**
- **Mode:** Operate (high-frequency roster, draft, transfer, standings, and match workspace).
- **NOT** LoLdle 2016 fantasy gold-box chrome.
- **NOT** generic `#09090b` zinc/white shadcn/Vercel SaaS dashboard.
- **Signature Move:** Clean **Blue-Side (`#1D7AFC`) vs Red-Side (`#E5484D`)** broadcast polarity + **Riot Championship Gold (`#C89B3C`)** reserved strictly for Worlds trophies, Challenger tier, and subtle architectural accents + **layered cool broadcast-slate tonal depth** (no neon glows, no card-in-card clutter).

## 2. Color Tokens (`:root`)
- `--bg-canvas: #0B1018` (Deep Broadcast Rift Slate)
- `--bg-surface-1: #111824` (Primary panels, tables, roster rail)
- `--bg-surface-2: #182232` (Elevated interactive cards, table headers, hover rows)
- `--bg-surface-3: #1F2D42` (Active selection, pressed/selected tabs)
- `--border-subtle: #1E2A3B` (1px hairline dividers)
- `--border-default: #28374E` (Interactive inputs & secondary buttons)
- `--border-strong: #3B5070` (Hover/active control borders)
- `--text-primary: #F1F5FA`
- `--text-secondary: #97A9C2`
- `--text-muted: #7689A3`
- `--accent-blue: #1D7AFC` / `--accent-blue-hi: #4595FF` / `--accent-blue-soft: rgba(29, 122, 252, 0.14)` (Primary CTA, Blue Side, focus rings)
- `--accent-red: #E5484D` / `--accent-red-hi: #FF6B70` / `--accent-red-soft: rgba(229, 72, 77, 0.14)` (Red Side, rival targets, defeat)
- `--accent-gold: #C89B3C` / `--accent-gold-hi: #E5B95C` / `--accent-gold-soft: rgba(200, 155, 60, 0.14)` (Worlds Championship, Challenger tier, trophies ONLY)
- `--status-win: #22C58B` (Win, positive delta, budget, ready)

## 3. Typography (3 Strict Roles)
- **Display (`--font-display`):** `'Barlow Condensed', system-ui, sans-serif` (600, 700, 800) — Broadcast headers, Team names, Stage titles, Player IGNs. Crisp athletic proportion.
- **UI Body (`--font-body`):** `'Plus Jakarta Sans', system-ui, sans-serif` (400, 500, 600, 700) — Sentence-case labels, copy, tables, buttons. Never tracked ALL-CAPS eyebrows.
- **Telemetry (`--font-mono`):** `'JetBrains Mono', ui-monospace, monospace` (500, 600, 700) — Strictly for OVR, KDA, Win%, Budget (`$`), Room Codes, and years (`tabular-nums`).

## 4. Hard Anti-Slop Rules (Non-Negotiable)
1. **No tracked ALL-CAPS eyebrow pills** above headings.
2. **No middle-dot chains (`A · B · C`)** and **no arrows glued to button text (`Start →`)**.
3. **No generic 3- or 4-column icon-in-box feature strips** on the Landing page.
4. **No nested bordered cards (card inside a card)** — use tonal elevation (`surface-1` → `surface-2`) + `1px solid var(--border-subtle)` hairlines and overhead top highlight (`inset 0 1px 0 rgba(255,255,255,0.06)`).
5. **No side-stripe accent bars** (`border-left: 3px solid ...` on rounded boxes).
6. **No orphan grid slots** (16 crests = `8×2` / `4×4`; 10 palettes = `5×2`; 3 spun draft teams = **3 side-by-side vertical broadcast columns** of 5 role rows `TOP → SUP`, zero 6th filler cell).
7. **No 9-pill navbar clutter** — hide phase-irrelevant buttons in Lobby/Draft, use flat broadcast navigation links separated by clean hairlines.
8. **No duplicate CTAs** — one clear primary Blue-Side (`#1D7AFC`) CTA per viewport.
9. **No emojis as UI icons** — use Lucide icons (`strokeWidth={1.75}`) exclusively.
10. **Scroll to top on phase/round transitions** and show instant initials/monogram placeholders while external images load.
