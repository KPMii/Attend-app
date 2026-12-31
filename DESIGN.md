---
name: Dumalo
description: Offline-first QR attendance — trustworthy, always available, record-first.
colors:
  registry-blue: "#305CDE"
  registry-blue-tint: "#F0F3FF"
  paper: "#FBFBFF"
  white: "#FFFFFF"
  surface: "#F4F5FA"
  ink: "#171C2E"
  ink-soft: "#434654"
  muted: "#55596B"
  faint: "#85899B"
  hairline: "#F1F1F6"
  hairline-strong: "#ECECE7"
  placeholder: "#AEB2C2"
  alert-red: "#D90000"
  alert-red-tint: "#FFD8D4"
  success-green: "#287A3E"
  success-tint: "#EEF9F0"
  caution-amber: "#B07A18"
  present-lime: "#C8F04D"
  late-amber: "#F2C14E"
  absent-coral: "#F2816B"
typography:
  display:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.2
  headline:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 800
    lineHeight: 1.3
  title:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: "12px"
  pill: "13px"
  md: "14px"
  lg: "16px"
  xl: "20px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "20px"
components:
  card:
    backgroundColor: "{colors.white}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.xl}"
    padding: "20px"
  button-primary:
    backgroundColor: "{colors.registry-blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    height: "52px"
  pill-button:
    backgroundColor: "{colors.registry-blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.pill}"
    height: "44px"
  field:
    backgroundColor: "{colors.registry-blue-tint}"
    rounded: "{rounded.sm}"
    height: "52px"
---

# Design System: Dumalo

## Overview

**Creative North Star: "The Campus ID"**

Dumalo presents attendance as a credential. Every surface is a clean, official page — the signed pass a student holds up, the register a faculty member reads, the report an admin relies on. The visual voice is calm and official: generous whitespace, one Registry Blue accent, and high legibility, with nothing decorative competing against the record.

The palette is institutional rather than playful: a single blue carries every action and active state, near-neutral inks carry the text, and semantic colors appear only where a status must be unambiguous (success, warning, error). Dark surfaces are reserved for the moments that are genuinely dark — the camera/scanner and its sheets — so the rest of the product stays light-first and trustworthy.

Visual directions explicitly rejected: gradients and glassmorphism, and rainbow multi-accent theming. The system earns trust through restraint, not flourish.

**Key Characteristics:**

- A single Registry Blue accent plus restrained semantic status colors
- Flat, tonal surface layering — surfaces are separated by fill and hairline, not shadow
- Rounded, reassuring geometry (12–20px radii, pill buttons)
- Inter at weights 400–800, high legibility
- Light-first; dark surfaces reserved for the camera and session moments

## Colors

A calm, institutional palette built on one Registry Blue and cool near-neutral inks, with reserved semantic colors and a lime confined to dark session surfaces.

### Primary

- **Registry Blue** (#305CDE): the brand accent. Buttons, links, active/focused fields, the scanner's scan window and count pill, and the QR pass's brand mark.
- **Registry Blue Tint** (#F0F3FF): the blue-washed fill behind input fields and secondary chip backgrounds.

### Neutral

- **Paper** (#FBFBFF): the page background behind every light screen.
- **Card White** (#FFFFFF): cards, sheets, and dialogs that sit on the paper.
- **Surface** (#F4F5FA): an alternate surface for nested or dimmed areas.
- **Ledger Ink** (#171C2E): primary text and headings.
- **Soft Ink** (#434654): secondary text.
- **Muted Gray** (#55596B): body copy and labels.
- **Faint Gray** (#85899B): meta text and de-emphasized values.
- **Hairline** (#F1F1F6): card and field borders, dividers.
- **Hairline Strong** (#ECECE7): stronger borders where separation must read clearly.
- **Placeholder** (#AEB2C2): input placeholder text.

### Semantic

- **Alert Red** (#D90000) with **Alert Red Tint** (#FFD8D4): errors and destructive actions.
- **Confirmation Green** (#287A3E) with **Confirmation Tint** (#EEF9F0): success.
- **Caution Amber** (#B07A18): warnings.

### Dark-session accents

Used only on the dark scanner, session, and report surfaces:

- **Present Lime** (#C8F04D): present/positive status.
- **Late Amber** (#F2C14E): late status.
- **Absent Coral** (#F2816B): absent/error status.

### Named Rules

**The One Blue Rule.** Registry Blue is the only accent on light surfaces; every other color is either a neutral or a status. Semantic colors appear only where a status is being communicated.

**The Light-First Rule.** Screens are light by default. Dark surfaces are reserved for the camera/scanner and its sheets, where the darkened canvas is functional, not a theme.

**The Lime Stays Dark Rule.** Present Lime (#C8F04D) lives only on dark session and report surfaces; never on a light screen.

## Typography

**Display / Body / Label Font:** Inter (weights 400, 500, 600, 700, 800), the single family. A neutral, highly legible grotesque that reads as calm and official, never decorative.

### Hierarchy

- **Display** (800, 26px, 1.2): screen titles.
- **Headline** (800, 17px, 1.3): section headings, card titles, sheet titles.
- **Title** (600, 15px, 1.4): list row labels, form labels, field titles.
- **Body** (400, 15px, 1.4): body text, field input, meta values.
- **Label** (600, 12px, 1.4): captions, meta text, copyright.

Button and pill-button text sits at 15px / 700 — the same scale, stepped up in weight to signal action.

## Layout

A single-column, scrollable layout with generous horizontal breathing room. Screens use 20px horizontal padding and 32px bottom padding with a 12px gap between blocks. Cards are padded 20px with a 12px internal gap. Section headings sit outside and above their card with an 8px top margin. The card is a content container, never a wrapper for its own title. Touch targets are a minimum of 44px tall.

## Elevation & Depth

Flat and tonal: surfaces are distinguished by fill (Paper vs Card White vs Surface) and 1px hairline borders, not by shadow. Depth comes from color contrast, not elevation.

*Legacy note:* the current light-mode card (`box-shadow: 0 3px 8px rgba(0,0,0,0.04)`) and button (`box-shadow: 0 2px 7px` at 20% brand blue) still emit faint shadows in code. Under the flat doctrine these are being removed in favor of pure fill + hairline separation.

## Shapes

Rounded and reassuring, never sharp. Cards use a 20px radius, buttons 13px, input fields 12px, feedback cards and dialogs 16px, bottom sheets 24px on their top corners, and the scanner's count pill a fully rounded 20px. Borders are 1px hairlines; there is no clipping or decorative mask work.

## Components

- **Card** — white, 20px radius, 1px hairline border, 20px padding, 12px gap. Holds section content only; its title stays outside.
- **Section heading** — plain 17px / 800 ink text sitting above the card.
- **Button (primary)** — full-width, 52px tall, Registry Blue, 13px radius, white 15px / 700 text; disabled at 0.4 opacity.
- **Pill button** — compact, 44px tall, ~22px horizontal padding, 13px radius, same blue-on-white recipe.
- **Field (input)** — 52px tall, Registry Blue Tint fill, 12px radius, 15px horizontal padding.
- **Destructive button** — Alert Red Tint fill with Alert Red 15px / 700 text (e.g. Log Out).
- **List row** — minimum 44px tall, title (15px / 600 ink) over meta (13px muted), chevron at the right.
- **QR pass card** — 300px wide, white, 20px radius, 1px border; brand mark in Registry Blue, name in 17px / 800.
- **Scanner (dark)** — black backdrop with a Registry Blue corner frame and scan line, a blue count pill, and a dark sheet (#1C1C1E) with system-blue actions.

## Do's and Don'ts

### Do:

- Do use Registry Blue (#305CDE) as the only accent on light surfaces.
- Do keep cards white with a 20px radius, 1px #F1F1F6 border, and 20px padding.
- Do place section titles outside and above cards as plain 17px / 800 text.
- Do set type in Inter at weights 400–800.
- Do reserve dark surfaces for the scanner and session moments.
- Do distinguish surfaces with fill and hairline borders rather than shadows.

### Don't:

- Don't use gradients or glassmorphism anywhere.
- Don't introduce a second accent color or rainbow multi-accent theming.
- Don't move section titles inside cards or add icon-box headers.
- Don't use Present Lime (#C8F04D) on light surfaces.
- Don't add profile-photo avatars or round initial placeholders.
