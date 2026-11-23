---
name: Eje Operativo - Precision Engineering (Light)
colors:
  background: '#F8FAFC'
  on-background: '#1E293B'
  surface: '#FFFFFF'
  surface-container-low: '#F8FAFC'
  surface-container: '#F1F5F9'
  surface-container-high: '#E2E8F0'
  on-surface: '#1E293B'
  on-surface-heading: '#0F2942'
  on-surface-variant: '#475569'
  on-surface-muted: '#64748B'
  outline: '#CBD5E1'
  outline-variant: '#E2E8F0'
  primary: '#0F2942'
  on-primary: '#FFFFFF'
  primary-accent-line: '#1E3A5F'
  secondary: '#1D63DC'
  secondary-hover: '#154CB0'
  on-secondary: '#FFFFFF'
  secondary-container: '#EFF6FF'
  on-secondary-container: '#1D63DC'
  secondary-container-border: '#BFDBFE'
  accent-decorative: '#38BDF8'
  success: '#047857'
  success-container: '#ECFDF5'
  success-container-border: '#A7F3D0'
  warning: '#B45309'
  warning-container: '#FFFBEB'
  warning-container-border: '#FDE68A'
  error: '#DC2626'
  on-error: '#FFFFFF'
  error-text: '#B91C1C'
  error-container: '#FEF2F2'
  error-container-border: '#FECACA'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.025em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.03em
  metric-display:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: '800'
    lineHeight: 44px
    letterSpacing: -0.03em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 1rem
  gutter-lg: 2rem
  margin: 2rem
  margin-sm: 1rem
  margin-lg: 3rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

# Eje Operativo — Light

## Scope

Brand of the agency **Eje Operativo**, used on everything the end client sees (clinics, law firms, accounting offices…):

- Commercial proposals (agent 4 and 4.2) and every printed / PDF document.
- The public diagnostic survey (`/diagnostico/:id`) in light mode. Its dark mode uses `DESIGN-eje-operativo-dark.md`.
- Documents generated from the diagnostic that reach the client.

PDFs always print with this light theme. Logos: `logo-eje-operativo.svg` and `isotipo-eje-operativo*.svg` in this folder.

## Brand & Style

This design system embodies commercial engineering, systematic execution, and architectural precision for mid-market B2B leaders and Operations Directors. It is built to project decisive operational competence, eliminating marketing fluff in favor of hard-edged structural clarity, undeniable performance metrics, and low-latency interaction models.

The aesthetic fuses **Modern Technical Corporate** with **Engineered Precision**:
- **Structured and Objective:** Interfaces rely on balanced density, clear division lines, tabular numeric readouts, and rigorous typographic hierarchies.
- **Architectural Credibility:** Ample negative space balanced by crisp 1px structural framing, high-contrast data callouts, and dense, scannable data layouts.
- **Emotional Impact:** The UI projects institutional stability, deterministic reliability, and executive authority.

## Colors

The front matter is the single source of truth; every hex in this section matches it.

- **Primary (`#0F2942` - Deep Slate Blue):** Institutional authority, also the logo's square. Used for headings, section headers, the letterhead bar and executive callouts.
- **Secondary (`#1D63DC` - Active Cobalt):** Operational signal color, exclusively for interaction: primary buttons, links, switches, progress indicators. Hover `#154CB0`.
- **Decorative Accent (`#38BDF8` - Sky):** The isotype's accent. Only for lines, dots and graphic details, **never for text** on light backgrounds (insufficient contrast).
- **Body Text (`#1E293B` - Technical Charcoal):** Paragraphs, table cells, data labels.
- **Canvas (`#F8FAFC` - Ice Grey)** and **Cards (`#FFFFFF`)**.
- **Dividers (`#CBD5E1` and `#E2E8F0`):** Hairline borders, table separators, resting control perimeters.

### Usage Hierarchy
- **Canvas Base:** `#F8FAFC` for app shells and backgrounds; `#FFFFFF` for cards, tables and forms. Printed documents use `#FFFFFF`.
- **Text Contrast:** `#0F2942` for titles; `#1E293B` for body; `#475569` for secondary text; `#64748B` for metadata and timestamps **only on `#FFFFFF` or `#F8FAFC`** (on `#F1F5F9` use `#475569`).
- **Interactive States:** Buttons and links `#1D63DC`, hover `#154CB0`, 2px `#1D63DC` focus ring offset by 2px white space.

### Verified Contrast (WCAG 2.1, ≥ 4.5:1 for normal text)
| Pair | Ratio |
|---|---|
| `#1E293B` on `#FFFFFF` | 14.6 |
| `#0F2942` on `#F8FAFC` | 14.2 |
| `#FFFFFF` on `#1D63DC` (button) | 5.4 |
| `#1D63DC` on `#FFFFFF` (link) | 5.4 |
| `#64748B` on `#FFFFFF` | 4.8 |
| `#047857` on `#ECFDF5` (success badge) | 5.2 |
| `#B91C1C` on `#FEF2F2` (error badge) | 5.9 |
| `#B45309` on `#FFFBEB` (warning badge) | 4.8 |

## Typography

1. **Display & Headings (Plus Jakarta Sans):** Section titles, document headers, metric figures. Tight tracking (`-0.02em` to `-0.025em`).
2. **Body & Interface (Inter):** Body copy, tables, forms, contract terms.
3. **Numbers & Metrics:** `font-variant-numeric: tabular-nums` in every table and amount, so investment figures align vertically.

## Layout & Spacing

8pt spatial cadence and 12-column grid.

- **Desktop (>= 1280px):** 12 columns, max container `1440px`, `2rem` gutters, `3rem` margins.
- **Tablet (768px - 1279px):** 8 columns, `1.5rem` gutters, `2rem` margins.
- **Mobile (< 768px):** 4 columns, `1rem` gutters and margins. Tables scroll horizontally or become cards.
- **Rhythm:** `space-xs`/`space-sm` inside a component; `space-xl` (`2.5rem`) between separate sections.

## Elevation & Depth

Crisp, opaque surface layers and 1px borders; no soft floating blurs.

- **Surface Layering:**
  - Base viewport: `#F8FAFC`
  - Panels & Cards: `#FFFFFF` with `1px solid #E2E8F0`
  - Inset Fields & Table Headers: `#F1F5F9`
  - Executive Callouts: `#0F2942` with `#FFFFFF` text
- **Shadows:**
  - **Flat:** `none` (hierarchy from `#E2E8F0` hairlines).
  - **Interactive Hover:** `0 1px 3px 0 rgba(15, 41, 66, 0.08), 0 1px 2px -1px rgba(15, 41, 66, 0.08)`
  - **Floating (Modals, Dropdowns):** `0 10px 15px -3px rgba(15, 41, 66, 0.12), 0 4px 6px -4px rgba(15, 41, 66, 0.06)` with `1px solid #CBD5E1`.
- **No glassmorphism** (same rule in the dark theme): no `backdrop-filter`, every surface is opaque. Shadows are not printed.

## Shapes

- **Micro-Components (Inputs, Buttons, Badges):** `4px` (`0.25rem`).
- **Macro-Containers (Cards, Modals, Panels):** `8px` (`0.5rem`).
- **Status Indicators & Avatars:** circular (`rounded-full`). The isotypes keep their own rounding (`rx=12` on 56) as brand marks.

## Components

### Buttons
- **Primary:** `#1D63DC` background, `#FFFFFF` text, `4px` radius, padding `0.625rem 1.25rem`, Inter SemiBold (`label-lg`). Hover `#154CB0`. Focus-visible: 2px offset ring `#1D63DC`.
- **Secondary:** `#FFFFFF` background, `1px solid #CBD5E1`, `#0F2942` text. Hover: `#F8FAFC` background, `#0F2942` border.
- **Destructive:** `#DC2626` background, `#FFFFFF` text, `4px` radius.

### Input Fields & Selectors
- `40px` height, `0.75rem` lateral padding, `1px solid #CBD5E1` on `#FFFFFF`.
- **Focus:** `1px solid #1D63DC` plus a `3px` ring `rgba(29, 99, 220, 0.15)`.
- **Labels:** above the field, Inter Medium (`label-md`) `#1E293B`; optional flags `#64748B`.

### Badges & Status Indicators
- `22px` height, `4px` radius, uppercase, `0.03em` tracking, `11px`.
- **Active / Done:** `#ECFDF5` background, `#047857` text, `1px solid #A7F3D0`.
- **In Progress:** `#EFF6FF` background, `#1D63DC` text, `1px solid #BFDBFE`.
- **Warning:** `#FFFBEB` background, `#B45309` text, `1px solid #FDE68A`.
- **Attention Required:** `#FEF2F2` background, `#B91C1C` text, `1px solid #FECACA`.

### Data Tables & Spec Sheets
- **Headers:** `#F8FAFC` background, `1px solid #E2E8F0` bottom border, Inter SemiBold (`label-md`), uppercase, `#475569`.
- **Rows:** min `48px` (`40px` in print), `1px solid #F1F5F9` separators, `#1E293B` text, tabular figures, amounts right-aligned. Hover `#F8FAFC`.

### Cards & Investment Blocks
- **Standard Card:** `#FFFFFF`, `1px solid #E2E8F0`, `8px` radius, `1.5rem` padding.
- **Investment Highlight Box:** `#0F2942` base, `#FFFFFF` text, `#1E3A5F` top accent line, totals in `metric-display`. Prints with `print-color-adjust: exact`.

### Document Letterhead (proposals / PDF)
- `logo-eje-operativo.svg` on the left, agency data on the right, `4px` bottom bar in `#0F2942`.
- Section titles (`##`) in Plus Jakarta Sans `#0F2942` with a `#1D63DC` side bar; callouts (`>`) on `#EFF6FF` with a `#1D63DC` left border.

### Process Steps (work plan)
- `1px solid #CBD5E1`, `#FFFFFF` fill, `3px` left strip: `#1D63DC` (in progress), `#047857` (done), `#E2E8F0` (pending).
