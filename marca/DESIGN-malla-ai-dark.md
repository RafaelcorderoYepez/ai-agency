---
name: Malla AI - Obsidian Mesh (Dark)
colors:
  background: '#090D16'
  on-background: '#F8FAFC'
  surface: '#111827'
  surface-container: '#1E293B'
  surface-glass: 'rgba(17, 24, 39, 0.75)'
  on-surface: '#F8FAFC'
  on-surface-variant: '#CBD5E1'
  on-surface-muted: '#94A3B8'
  border-subtle: '#1F2937'
  border-structural: '#334155'
  primary: '#10B981'
  primary-hover: '#34D399'
  on-primary: '#090D16'
  secondary: '#06B6D4'
  secondary-bright: '#22D3EE'
  on-secondary: '#090D16'
  tertiary: '#64748B'
  status-pending: '#64748B'
  status-running: '#06B6D4'
  status-success: '#10B981'
  status-warning: '#F59E0B'
  status-error: '#EF4444'
  error-text: '#F87171'
typography:
  headline-xl:
    fontFamily: Space Grotesk
    fontSize: 3rem
    fontWeight: '700'
    lineHeight: 3.5rem
  headline-xl-mobile:
    fontFamily: Space Grotesk
    fontSize: 2rem
    fontWeight: '700'
    lineHeight: 2.5rem
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 2.25rem
    fontWeight: '600'
    lineHeight: 2.75rem
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 1.75rem
    fontWeight: '600'
    lineHeight: 2.25rem
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 1.5rem
    fontWeight: '600'
    lineHeight: 2rem
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
  body-lg:
    fontFamily: Inter
    fontSize: 1.125rem
    fontWeight: '400'
    lineHeight: 1.75rem
  body-md:
    fontFamily: Inter
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.5rem
  body-sm:
    fontFamily: Inter
    fontSize: 0.75rem
    fontWeight: '400'
    lineHeight: 1.25rem
  label-lg:
    fontFamily: JetBrains Mono
    fontSize: 0.875rem
    fontWeight: '500'
    lineHeight: 1.25rem
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 0.75rem
    fontWeight: '500'
    lineHeight: 1rem
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 0.6875rem
    fontWeight: '400'
    lineHeight: 0.875rem
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-lg: 1.5rem
  margin: 1rem
  margin-md: 1.5rem
  margin-lg: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
  space-2xl: 3rem
---

# Malla AI — Dark (default)

## Scope

**Malla AI** is the internal app the agency Eje Operativo uses to run its pipeline. This dark theme is its default and covers everything only the agency team sees:

- The agents dashboard (`/`), CRM (`/crm`), clients and payments (`/clientes`), settings.
- The consultant's diagnostic panel (`/diagnostico/:id/admin`).
- Internal notifications (e.g. the daily CRM email).

**Not** for anything the end client sees: the public survey, proposals and PDFs use the Eje Operativo brand (`DESIGN-eje-operativo-*.md`). Landings built by agent 5.3 use the client business's own brand. Logos: `logo-malla-ai-oscuro.svg` and `isotipo-malla-ai*-oscuro.svg` in this folder.

## Brand & Style

Mission-critical software engineering and autonomous AI operations: a command console for running agents, leads and clients at speed.

**Dark High-Contrast Technical Modernism** with restrained glass:
- **Obsidian Grounding:** deep, low-reflectance backgrounds for long working sessions.
- **Luminescent Telemetry:** emerald (`#10B981`) and cyan (`#06B6D4`) signal live execution and agent states.
- **Architectural Density:** tight, legible type and purposeful grouping.

## Colors

The front matter is the single source of truth; every hex in this section matches it.

### Palette Roles
- **Primary (`#10B981` Emerald, hover `#34D399`):** successful execution, primary actions, completed agents. Buttons use dark text `#090D16`.
- **Secondary (`#06B6D4` Cyan, bright `#22D3EE`):** in-progress tasks, links, live connections.
- **Tertiary (`#64748B` Slate):** idle and inactive states, as **dots, lines and icons only**. On `#111827` it is 3.7:1, so muted *text* uses `#94A3B8`.
- **Surfaces:** canvas `#090D16` (the logo's square), cards `#111827`, badges and inputs `#1E293B`, borders `#1F2937` (subtle) and `#334155` (structural).
- **Text:** primary `#F8FAFC`, secondary `#CBD5E1`, muted `#94A3B8`.

### Agent State Semantics
- **Pending / Idle:** `#64748B` (dot) with `#94A3B8` text.
- **Running:** `#06B6D4`.
- **Success:** `#10B981`.
- **Warning / Review Required:** `#F59E0B`.
- **Error:** `#EF4444` (dot and border), `#F87171` for error text.

### Verified Contrast (WCAG 2.1, ≥ 4.5:1 for normal text)
| Pair | Ratio |
|---|---|
| `#F8FAFC` on `#090D16` | 18.6 |
| `#CBD5E1` on `#111827` | 12.0 |
| `#94A3B8` on `#1E293B` (worst surface) | 5.7 |
| `#090D16` on `#34D399` (button hover) | 10.1 |
| `#22D3EE` on `#1E293B` (CLI accent) | 8.1 |
| `#10B981` on `#111827` | 7.0 |
| `#F87171` on `#111827` (error text) | 6.4 |
| `#EF4444` on `#111827` | 4.7 |

## Typography

1. **Space Grotesk (Headings & Metrics):** page titles, agent card labels, key figures.
2. **Inter (Body & UI):** forms, CRM tables, agent instructions.
3. **JetBrains Mono (Labels, Telemetry & Logs):** JSON blocks, n8n logs, currency codes (`CLP`, `PEN`, `USD`), status chips.

All numbers in tables and amounts use tabular figures.

## Layout & Spacing

8pt grid with 4pt micro-adjustments.

- **Desktop (1280px+):** sidebar plus main workspace; gutter `1.5rem`, margin `2rem`.
- **Tablet (768px - 1279px):** collapsed navigation, drawers for detail panels; gutter `1rem`, margin `1.5rem`.
- **Mobile (< 768px):** single stacked column, horizontally scrollable tables; gutter and margin `1rem`.

Padding: `space-xs` (4px) for badges and dots, `space-sm` (8px) for compact cells and button groups, `space-md` (16px) for card interiors.

## Elevation & Depth

**Luminescent Stratification** instead of drop shadows:

1. **Floor:** `#090D16`. Optional dot matrix `rgba(255, 255, 255, 0.03)` every 24px, only on canvas-like views.
2. **Tier 1 (Cards, Sidebars):** `#111827`, `1px solid #1F2937`.
3. **Tier 2 (Popovers, Floating Panels, Active Cards):** `rgba(17, 24, 39, 0.75)` with `backdrop-filter: blur(12px)` and `1px solid rgba(16, 185, 129, 0.2)`.
4. **Active Glows:**
   - Success / Active: `box-shadow: 0 0 16px -2px rgba(16, 185, 129, 0.35)`
   - Running: `box-shadow: 0 0 16px -2px rgba(6, 182, 212, 0.35)`
5. **Modals:** `rgba(9, 13, 22, 0.85)` with `backdrop-filter: blur(16px)` and `1px solid #334155`.

**Implementation caveat:** `backdrop-filter` (like `filter`) turns the element into the containing block of its `position: fixed` descendants. Never put fixed elements (toasts, floating menus, print portals) inside a blurred container; render them as siblings or through a portal to `<body>`. Respect `prefers-reduced-motion` for pulses and glows.

## Shapes

- **Base (8px):** form controls, table rows, dropdowns.
- **Large (16px):** agent cards, diagnostic modules, pricing cards.
- **Pill / Full:** status dots, connector pins, live indicators.

## Components

### 1. Buttons
- **Primary:** `#10B981` background, `#090D16` text, weight 600. Hover `#34D399` with `box-shadow: 0 0 12px rgba(16, 185, 129, 0.4)`.
- **Secondary:** `#1E293B` surface, `1px solid #334155`, `#F8FAFC` text. Hover border `#06B6D4`.
- **Destructive:** transparent, `1px solid #EF4444`, `#F87171` text; hover `rgba(239, 68, 68, 0.1)`.

### 2. Agent Cards (pipeline)
- `#111827` cards, `1px solid #1F2937`, `16px` radius.
- **Header:** agent name (Investigador, Marketing, Comercial…) in Space Grotesk 600 with a status dot (pulsing while running).
- **Body:** prerequisites, output column and the last run's date; JSON previews in JetBrains Mono.

### 3. Dense Data Tables (CRM & Clients)
- Rows 36px–40px, Inter `body-md`, `#F8FAFC` text.
- Horizontal dividers `#1F2937`, no zebra stripes; hover `rgba(255, 255, 255, 0.02)`.
- WhatsApp action as an outlined pill (`#10B981`) that opens a `wa.me` link; nothing is sent automatically. Stage shown as a status chip.

### 4. Pricing & Amounts
- Figures in Space Grotesk with the currency code in JetBrains Mono (`USD`, `CLP`, `PEN`).

### 5. Badges & Chips
- JetBrains Mono 11px uppercase: 10% fill of the state color, 1px border at 40% opacity, bright text in the same hue (`#94A3B8` text for pending).

### Future ideas (not implemented)
A `⌘K` command palette, a DAG canvas for agent workflows and token/latency metrics per run are possible directions for the app. They are not requirements of this system.
