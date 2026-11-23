---
name: Eje Operativo - Executive Kinetic (Dark)
colors:
  background: '#091929'
  on-background: '#F1F5F9'
  surface: '#0F2942'
  surface-container-low: '#0C2034'
  surface-container: '#13273E'
  surface-container-high: '#1B3A5C'
  on-surface: '#F1F5F9'
  on-surface-variant: '#CBD5E1'
  on-surface-muted: '#94A3B8'
  outline: 'rgba(56, 189, 248, 0.14)'
  outline-subtle: 'rgba(56, 189, 248, 0.08)'
  outline-strong: 'rgba(125, 211, 252, 0.28)'
  outline-input: 'rgba(148, 163, 184, 0.24)'
  divider: 'rgba(148, 163, 184, 0.08)'
  primary: '#1D63DC'
  primary-hover: '#1A56C9'
  on-primary: '#F1F5F9'
  secondary: '#38BDF8'
  on-secondary: '#091929'
  tertiary: '#7DD3FC'
  success: '#34D399'
  warning: '#FBBF24'
  error: '#F87171'
  error-strong: '#FCA5A5'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.015em
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.015em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 26px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: 0em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
    letterSpacing: 0em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
    letterSpacing: 0em
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.04em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-mobile: 0.75rem
  margin: 2rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

# Eje Operativo — Dark

## Scope

Dark counterpart of `DESIGN-eje-operativo-light.md`, for the agency's client-facing screens when the visitor picks dark mode. Today that is **only the public diagnostic survey** (`/diagnostico/:id`). It is screen-only: printing and PDFs always use the light theme. Logos: `logo-eje-operativo-oscuro.svg` and `isotipo-eje-operativo*-oscuro.svg` in this folder.

## Brand & Style

An executive, high-precision dark interface for B2B commercial engineering and automation. It communicates operational discipline and clear business leverage without theatrical hype or visual clutter.

- **Audience:** owners and managers of mid-sized businesses (clinics, law firms, accounting offices), operations and technical directors.
- **Impression:** pragmatic, deterministic, premium. Calm and readable rather than flashy.

### Visual Style
- **Structured Foundations:** deep slate canvases built from the logo's navy.
- **Active Accents:** cobalt for primary actions; sky/cyan for focus, progress and live states.
- **Restraint:** decoration limited to hairlines and soft, low-opacity tints. **No glassmorphism** (no `backdrop-filter`), same rule as the light theme: every surface is opaque. Translucent *fills* for chips and badges are allowed.

## Colors

The front matter is the single source of truth; every hex in this section matches it.

### Color Tiers & Roles
- **Canvas Base (`#091929`):** root background.
- **Surface 1 (`#0F2942`):** panels, tables, main modules (the logo's navy).
- **Surface 2 (`#13273E`):** cards, dropdowns, popovers.
- **Surface 3 (`#1B3A5C`):** hover states, nested panels, modals (the dark isotype's square).
- **Primary Interactive (`#1D63DC`, hover `#1A56C9`):** primary CTAs and committed states. **Background only, never as text**: cobalt text on `#0F2942` is 2.7:1. For links and highlighted text use `#38BDF8` or `#7DD3FC`.
- **Technical Secondary (`#38BDF8`):** links, focus, progress, active steps.
- **Tertiary Accent (`#7DD3FC`):** micro-highlights and KPI deltas (the dark isotype's accent).
- **Content Primary (`#F1F5F9`):** headlines, key values, column headers.
- **Content Secondary (`#CBD5E1`):** body copy.
- **Content Muted (`#94A3B8`):** metadata, timestamps, placeholders.
- **Semantic:** success `#34D399`, warning `#FBBF24`, error `#F87171` (`#FCA5A5` for small text on Surface 3).
- **Outlines:** `rgba(56, 189, 248, 0.14)` hairlines with a faint cyan tone.

### Verified Contrast (WCAG 2.1, ≥ 4.5:1 for normal text)
| Pair | Ratio |
|---|---|
| `#F1F5F9` on `#091929` | 16.2 |
| `#CBD5E1` on `#13273E` | 10.2 |
| `#94A3B8` on `#1B3A5C` (worst surface) | 4.5 |
| `#F1F5F9` on `#1D63DC` (button) | 5.0 |
| `#F1F5F9` on `#1A56C9` (button hover) | 6.0 |
| `#38BDF8` on `#0F2942` (link) | 6.9 |
| `#F87171` on `#0F2942` (error) | 5.4 |

## Typography

- **Headings & Key Metrics (`Plus Jakarta Sans`):** section headers and figures.
- **Interface Copy & Tables (`Inter`):** forms, options, body text.
- **Tabular Numerics:** `font-feature-settings: "tnum" 1` on every number and amount.

## Layout & Spacing

- **Desktop (1200px+):** 12 columns, 24px gutters, 32px margins, max 1440px.
- **Tablet (768px - 1199px):** 8 columns, 16px gutters, 24px margins.
- **Mobile (<768px):** 4 columns, 12px gutters, 16px margins; cards stack.
- **Rhythm:** 8px cadence (`space-xs` to `space-xl`).

## Elevation & Depth

Tonal surface layering plus cyan hairlines; no muddy drop shadows, no blur.

- **Level 0 (Canvas):** `#091929`.
- **Level 1 (Panels):** `#0F2942`, `1px solid rgba(56, 189, 248, 0.08)`, no shadow.
- **Level 2 (Cards):** `#13273E`, `1px solid rgba(56, 189, 248, 0.14)`, shadow `0 8px 24px -4px rgba(0, 0, 0, 0.45)`.
- **Level 3 (Modals, Overlays):** `#1B3A5C`, `1px solid rgba(125, 211, 252, 0.28)`, shadow `0 16px 36px -8px rgba(0, 0, 0, 0.65), 0 0 20px -2px rgba(29, 99, 220, 0.18)`.

### Focus Glow
On `:focus-visible`: `box-shadow: 0 0 0 1px #38BDF8, 0 0 14px -2px rgba(56, 189, 248, 0.40)`. Respect `prefers-reduced-motion` for any pulse animation.

## Shapes

- **Buttons, Inputs, Badges, Tabs:** `4px`.
- **Cards & Containers:** `8px`.
- **Large Overlays:** `12px`.
- **Pills** only for status indicators (dots, live capsules). Buttons and inputs stay rectangular.

## Components

### Buttons
- **Primary CTA:** `#1D63DC` background, `#F1F5F9` text, `1px solid rgba(255, 255, 255, 0.12)`. Hover `#1A56C9` with `box-shadow: 0 0 16px rgba(29, 99, 220, 0.4)`. Active `transform: scale(0.99)`.
- **Secondary:** `rgba(19, 39, 62, 0.7)` background, `#38BDF8` text, `1px solid rgba(56, 189, 248, 0.25)`. Hover `#1B3A5C` background, `#38BDF8` border.
- **Ghost:** transparent, `#CBD5E1` text. Hover `rgba(27, 58, 92, 0.4)`, text `#F1F5F9`.

### Chips & Status Badges
- Padding `0.25rem 0.5rem`, `label-sm`, uppercase.
- **Active:** `rgba(56, 189, 248, 0.12)` background, `#7DD3FC` text, `1px solid rgba(56, 189, 248, 0.3)`, optional 6px pulsing dot.
- **Idle:** `rgba(148, 163, 184, 0.1)` background, `#94A3B8` text, `1px solid rgba(148, 163, 184, 0.2)`.

### Cards & Panels
- `#0F2942` on the `#091929` canvas, `1px solid rgba(56, 189, 248, 0.12)`.
- Internal dividers `rgba(148, 163, 184, 0.08)`.

### Input Fields & Selectors
- `#091929` background, `1px solid rgba(148, 163, 184, 0.24)`, `#F1F5F9` text, `#94A3B8` placeholder.
- `40px` height.
- **Focus:** border `#38BDF8` plus `0 0 0 1px #38BDF8`.

### Checkboxes & Radio Buttons
- `1.5px solid rgba(148, 163, 184, 0.4)` on `#091929`.
- Checked: `#1D63DC` fill, `#38BDF8` border, `#F1F5F9` check mark.

### Option Cards (survey)
- `#13273E`, `1px solid rgba(56, 189, 248, 0.14)`, `8px` radius.
- Selected: `#1B3A5C` fill, `1px solid #38BDF8`, check icon `#7DD3FC`.

### Tables
- Rows alternate `#0F2942` / `#0C2034`.
- Headers `#091929`, `2px solid rgba(56, 189, 248, 0.2)` bottom border, `label-md` `#94A3B8`.
- Cell padding `0.5rem 1rem`; numbers right-aligned with tabular digits.
