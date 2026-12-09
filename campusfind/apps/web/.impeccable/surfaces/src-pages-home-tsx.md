---
version: 1
slug: "src-pages-home-tsx"
primary_target: "src/pages/Home.tsx"
related_targets: ["src/pages/Reports.tsx","src/pages/ReportDetail.tsx","src/pages/StudentDashboard.tsx","src/pages/AdminDashboard.tsx"]
---

# Surface Brief — CampusFind Web (Campus Wayfinding & Radar)

- **Scope:** Full CampusFind redesign across public discovery, authentication, reporting forms, student workspace, admin moderation, activity timeline, and supporting dialogs.
- **Mode:** Persuade on Home and public discovery; Operate on reports, forms, StudentDashboard, and AdminDashboard; Read on CommunityActivity and HowToUseModal.
- **Audience & Action:** Students searching for lost items or reporting found items, and campus moderators verifying reports, reviewing claims/findings, and recording physical handovers.
- **Constraints:** Preserve every route, API contract, moderation/claim/finding/handover workflow, Indonesian copy, real API-backed data, privacy safeguards, and the visible Ilustrasi label whenever an original photo is absent.

## Direction contract

- **THESIS:** CampusFind becomes a bright campus wayfinding system with clear architectural-signage hierarchy, directional cobalt, signal-orange lost-item cues, verified-emerald found/approval cues, and a restrained radar motif.
- **OWN-WORLD:** Chalk Paper (#F4F6FA), Enamel White (#FFFFFF), Graphite Ink (#111622), Slate Muted (#4B566B), Wayfinding Cobalt (#1438B8), Signal Orange (#E84E1B), Verified Emerald (#0D8A65), and Beacon Gold (#F4C430); Bricolage Grotesque for display headings, Archivo for interface text, and JetBrains Mono for compact data labels.
- **STORY:** Visitors understand CampusFind as the campus moderated lost-and-found network, can search or report immediately, and can see public progress without exposing evidence, contact details, or internal moderator notes.
- **FIRST VIEWPORT:** A clear navigation bar, responsive search-led Home hero, accessible lost/found actions, a live Community Spotlight backed by public API data, and compact clickable live statistics.
- **MOTION:** CampusRadarCanvas provides a lightweight radar visual and respects prefers-reduced-motion; CampusRadarSplash is session-scoped, skippable, keyboard accessible, and restores focus when dismissed.

## Finish criteria

- All pages remain legible and usable from 320px mobile through desktop.
- Primary and destructive actions have readable contrast and clear focus indicators.
- Filters, forms, upload/delete photo interactions, item details, student claims, admin moderation, audit logs, and return handover keep their existing behavior.
- Activity entries expose public item title/category/location inline when available; older entries retain a useful message fallback and the detail link remains available.
- Public feeds never expose claim evidence, finder contact details, exact private finding locations, or internal moderation notes.
- Tests cover the key preserved workflows and the new visual interactions.
