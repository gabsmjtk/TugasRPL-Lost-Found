---
name: CampusFind
description: Campus Wayfinding & Radar visual design system for the verified campus lost-and-found web application.
colors:
  chalk-paper: "#F4F6FA"
  slate-soft: "#EAEFF7"
  enamel-white: "#FFFFFF"
  graphite-ink: "#111622"
  slate-muted: "#4B566B"
  wayfinding-cobalt: "#1438B8"
  cobalt-deep: "#0E288A"
  signal-orange: "#E84E1B"
  verified-emerald: "#0D8A65"
  beacon-gold: "#F4C430"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Archivo, sans-serif"
    fontSize: "3.875rem"
    fontWeight: 800
    lineHeight: 1.03
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Bricolage Grotesque, Archivo, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Archivo, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  data:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.75rem"
    fontWeight: 700
rounded:
  md: "14px"
  lg: "18px"
  xl: "22px"
  pill: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "48px"
components:
  button-lost:
    backgroundColor: "{colors.signal-orange}"
    textColor: "{colors.enamel-white}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "46px"
  button-primary:
    backgroundColor: "{colors.wayfinding-cobalt}"
    textColor: "{colors.enamel-white}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "46px"
  card-surface:
    backgroundColor: "{colors.enamel-white}"
    textColor: "{colors.graphite-ink}"
    rounded: "{rounded.lg}"
---

# Design System: CampusFind

## Overview

**Creative North Star: "Campus Wayfinding & Radar"**

CampusFind combines the high-legibility clarity of university architectural wayfinding signage (Wayfinding Cobalt `#1438B8` enamel bands on bright Chalk Paper `#F4F6FA`) with an active campus radar metaphor: a brief session-scoped welcome radar animation (`CampusRadarSplash`) greets visitors by sweeping and locking campus item pins into the verified CampusFind emblem, and a live interactive radar canvas (`CampusRadarCanvas`) pulses behind the homepage hero in response to the 10-second auto-rotating Community Spotlight.

## Colors

- **Wayfinding Cobalt (`#1438B8`)**: Primary navigation band, primary search/submit actions, active focus rings, and Returned-item signal.
- **Signal Orange (`#E84E1B`)**: Lost-item (`LOST`) primary action and alert badges.
- **Verified Emerald (`#0D8A65`)**: Found-item (`FOUND`) badges, verification notes, and approval confirmations.
- **Beacon Gold (`#F4C430`)**: Active navigation underline, radar sweep lock highlight, and editorial emphasis on cobalt banners.
- **Chalk Paper (`#F4F6FA`) & Enamel White (`#FFFFFF`)**: Bright high-contrast grounds for outdoor campus legibility paired with Graphite Ink (`#111622`) and Slate Muted (`#4B566B`).

## Typography

`Bricolage Grotesque` (weights 600–800) drives headings and numeric counters; `Archivo` (weights 400–700) provides crisp UI/form/table legibility; `JetBrains Mono` (weights 600–700) marks counters, `1 / 8` spotlight indices, and `Ilustrasi` badges.

## Components & Motion

- **CampusRadarSplash:** Once-per-session 2.1s radar welcome overlay with skip control (`Lewati` / `Escape`), `Putar sambutan` replay trigger in footer, and automatic bypass under `prefers-reduced-motion`.
- **CampusRadarCanvas:** Lightweight 60fps canvas rendering concentric cobalt radar rings, rotating sweep beam, and reactive campus signal pins (`LOST` orange, `FOUND` emerald, `RETURNED` cobalt).
- **CommunitySpotlight & ReportMedia:** 10-second auto-rotating live API spotlight with synchronized progress track, real photo priority, and 12 Wayfinding-harmonized SVG illustrations carrying clear `Ilustrasi` badges.
