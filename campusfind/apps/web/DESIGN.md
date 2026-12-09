---
name: CampusFind
description: Gravity-Rain Garden visual design system for the verified campus lost-and-found web application.
world: "dream-surreal-impossible-worlds-gravity-rain-garden"
colors:
  dusk-garden: "#1E2624"
  night-grain: "#151C1A"
  moss-stone: "#252F2C"
  moss-elevated: "#2D3935"
  cloud-clear: "#E7E8E2"
  stone-muted: "#B6BBB7"
  moss-botanical: "#8DA38D"
  orbit-black: "#0F1113"
  cloud-blue: "#6AA7FF"
  cloud-red: "#FF6B6B"
  amber-pending: "#F5C469"
typography:
  display:
    fontFamily: "Quicksand, Nunito, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Quicksand, Nunito, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Quicksand, Nunito, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "Nunito, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Nunito, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.04em"
rounded:
  md: "14px"
  lg: "20px"
  xl: "24px"
  pill: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.cloud-clear}"
    textColor: "{colors.orbit-black}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "46px"
  button-secondary:
    backgroundColor: "{colors.dusk-garden}"
    textColor: "{colors.cloud-clear}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "46px"
  input-field:
    backgroundColor: "{colors.night-grain}"
    textColor: "{colors.cloud-clear}"
    rounded: "{rounded.md}"
    height: "48px"
  card-surface:
    backgroundColor: "{colors.moss-stone}"
    textColor: "{colors.cloud-clear}"
    rounded: "{rounded.lg}"
---

# Design System: CampusFind

## Overview

**Creative North Star: "Gravity-Rain Garden"**

CampusFind inhabits a calm dusk-lit garden where directional rain encodes the three states of campus lost-and-found: lost items bend along Cloud Red streams, found items rise on Cloud Blue paths, and verified returns settle into quiet Cloud Clear orbital rings. The system completely replaces the previous forest-green/cream editorial look while keeping every product workflow, Indonesian language commitment, privacy boundary, and real API data contract intact.

Public discovery surfaces (`Home`, `Reports`, `ReportDetail`, `CommunityActivity`) balance poetic atmosphere with immediate actionability. Operational surfaces (`StudentDashboard`, `AdminDashboard`, `CreateReport`, `EditReport`, `MyReports`, `Login`, `Register`) preserve the exact same palette and token vocabulary under Operate-mode restraint: level typography, crisp 1px hairlines, clear state badges, and scannable tables.

**Key Characteristics:**
- Dusk Garden (`#1E2624`) canvas with layered Moss Stone (`#252F2C`) surfaces and Night Grain (`#151C1A`) recessed inputs.
- Directional rain color semantics: Cloud Red (`#FF6B6B`) for Lost, Cloud Blue (`#6AA7FF`) for Found & interactive focus, Moss/Cloud Clear (`#8DA38D` / `#E7E8E2`) for Returned & primary action pills.
- Rounded humanist `Quicksand` display/heading voice paired with legible `Nunito` UI/body typography.
- Honest visual proof hierarchy: real uploaded photos always take precedence; photo-less items render Gravity-Rain Garden SVG illustrations carrying an explicit `Ilustrasi` badge.

## Colors

The palette pairs a calm, low-glare dusk green-gray ground with high-contrast pale cloud ink (`>= 10:1`) and three directional rain accents that double as CampusFind's domain status system.

### Primary
- **Cloud Clear** (`#E7E8E2`): Primary text across all dark surfaces and fill color for high-emphasis primary pill buttons (paired with Orbit Black `#0F1113` text).
- **Cloud Blue** (`#6AA7FF`): Found-item (`FOUND`) directional accent, active nav indicator dot, interactive focus ring, input focus border, and links.

### Secondary
- **Cloud Red** (`#FF6B6B`): Lost-item (`LOST`) directional accent, unread notification badge, rejection states, and destructive hover feedback.
- **Moss Botanical** (`#8DA38D`): Returned (`RETURNED`) & verified status tone, footer trust signal, and subtle botanical metadata.

### Neutral
- **Dusk Garden** (`#1E2624`): Page canvas ground.
- **Night Grain** (`#151C1A`): Recessed form inputs, search fields, table headers, modal sub-panels, and footer base.
- **Moss Stone** (`#252F2C`) & **Moss Elevated** (`#2D3935`): Primary cards, panels, stat capsule strip, modals, and hover elevations.
- **Stone Muted** (`#B6BBB7`): Secondary copy, captions, and metadata (`>= 6.5:1` contrast against `#1E2624`).
- **Orbit Black** (`#0F1113`): High-contrast text inside Cloud Clear buttons and dark pill tags.

## Typography

`Quicksand` (weights 400–700) provides the gentle, rounded display voice for headings and tabular numbers, while `Nunito` (weights 400–800) handles body prose, forms, buttons, and admin data tables cleanly. Body copy uses `text-wrap: pretty` and maintains 56–65ch line measure; all functional text stays `>= 11px`.

## Layout

- Centered `1280px` max container (`width: min(1280px, calc(100% - 48px))` desktop, `calc(100% - 32px)` mobile).
- Desktop hero uses a `1.12fr / 0.88fr` two-column composition pairing the working search + lost/found CTA cluster on the left with the 10-second auto-rotating Community Spotlight inside an animated SVG orbital gravity-rain field on the right; collapses cleanly to a single vertical column at `<= 1024px`.
- Clickable 3-column statistics strip renders as a unified horizontal capsule (`border-radius: 999px` on desktop, `22px` stacked card on mobile).

## Elevation & Depth

Depth is expressed through tonal layering (`#151C1A` recessed → `#1E2624` ground → `#252F2C` card → `#2D3935` elevated hover) paired with `1px solid rgba(231, 232, 226, 0.14–0.28)` hairline borders and soft offset shadows (`0 20px 48px rgba(8, 12, 11, 0.42)`) on floating cards and modals.

## Shapes

- Pill geometry (`999px`) for primary/secondary buttons, search bars, tab bars, filter selects, status badges, and desktop stat legend strip.
- Generous soft corners (`14px` inputs, `20px` cards, `24px` modals and hero banners).
- Orbital double-ring emblem (`CampusFind°`) shared between Navbar and Footer.

## Components

- **Navbar:** Sticky dusk bar (`rgba(30, 38, 36, 0.92)`), orbital brand mark, inline links with a `5px` Cloud Blue rain-dot active indicator, NotificationBell dropdown, and Cloud Clear primary CTA pill.
- **CommunitySpotlight:** Auto-rotates real verified public API reports every 10 seconds with orbital SVG backdrop reactive to active report type (`LOST` red / `FOUND` blue / `RETURNED` clear), zero fake rotation on 1 item, clean empty state on 0 items, and `clearInterval` cleanup.
- **ReportMedia:** Prioritizes real uploaded photos; falls back to 12 Gravity-Rain Garden SVG illustrations with a mandatory `Ilustrasi` (or `Ilustrasi · Bukan foto asli` on detail) badge.
- **AnimatedSelect & Modals:** Custom accessible ARIA listbox dropdowns and dialog modals on Moss Stone surfaces with Cloud Blue focus outlines (`2px solid #6AA7FF`).

## Do's and Don'ts

- **Do** keep every dark surface layered cleanly from the four Dusk Garden neutrals and preserve `>= 4.5:1` text contrast.
- **Do** keep directional rain colors semantically consistent (`#FF6B6B` Lost, `#6AA7FF` Found/Focus, `#8DA38D`/`#E7E8E2` Returned).
- **Do** keep the `Ilustrasi` badge visible whenever a report has no real uploaded photo.
- **Don't** add eyebrow/kicker labels above headings, decorative grid-line backgrounds, nested card borders, or white light-mode panels inside Dusk Garden screens.
