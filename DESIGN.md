---
name: Pixelcode
description: Pixel-art codes any phone camera can scan, made on a fuse-bead pegboard.
colors:
  mat: "#1c3bd4"
  tray: "#f5f0e4"
  tray-edge: "#c9bf9f"
  white: "#ffffff"
  cell: "#fffdf7"
  cell-edge: "#e6dfcb"
  chip-bg: "#f4efe2"
  ink: "#14141b"
  ink-soft: "#4b4b5c"
  tint: "#dfe6ff"
  yellow: "#ffd23f"
  yellow-edge: "#b8890a"
  good: "#0b6b36"
  warn: "#8a4b00"
  bad: "#b0201a"
  idle: "#5b5b6b"
typography:
  display:
    fontFamily: "'Unbounded Variable', system-ui, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Unbounded Variable', system-ui, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 650
    lineHeight: 1.2
  caption:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.85rem"
    fontWeight: 600
    lineHeight: 1.3
  url:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "1.125rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "0.5rem"
  md: "0.85rem"
  lg: "1.25rem"
  xl: "1.6rem"
  pill: "999px"
spacing:
  xs: "0.3rem"
  sm: "0.7rem"
  md: "1rem"
  lg: "1.5rem"
components:
  button-primary:
    backgroundColor: "{colors.yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0.7rem 1.15rem"
    height: "2.9rem"
  button-secondary:
    backgroundColor: "#ffffff"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0.7rem 1.15rem"
    height: "2.9rem"
  button-disabled:
    backgroundColor: "#e6e0d0"
    textColor: "#5d5848"
  choice:
    backgroundColor: "{colors.chip-bg}"
    textColor: "{colors.ink}"
    rounded: "0.8rem"
    padding: "0.45rem 0.6rem"
    height: "2.75rem"
  compartment:
    backgroundColor: "{colors.cell}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
  tray:
    backgroundColor: "{colors.tray}"
    rounded: "1.5rem"
    padding: "0.9rem"
---

# Design System: Pixelcode

## Overview

**Creative North Star: "The Bead Board"**

A fuse-bead pegboard. The page is a cobalt mat studded with a regular grid of round pegs; the code sits on a frosted board in the middle of it, and every control lives in a cream sorting tray of white compartments, like a hobbyist's bead box. The product makes a scannable code for a link, so the code is the one object that is allowed to be loud. Everything around it is tactile, warm and plainly labelled.

The interface is an operate surface: someone pastes a link, glances at the board, and saves. It uses chunky edges, one yellow action colour and one display face for character, and keeps body copy in the system font so the tool feels fast and native. Trust is carried by words and a status colour, never by decoration: "Scan verified" is a green check with a sentence, not a badge animation.

**Key Characteristics:**
- Dimensional, but made of plain CSS: hard bottom edges (`0 3px 0`) read as thick plastic, a soft blur reads as the table below.
- One cobalt field, one cream tray, one yellow action. Status colours appear only on status.
- Round things are pegs and beads (status dot, palette swatches, the stud grid); rectangles are trays and tiles.
- Plain language over jargon: "Scan check", "Make it scan", "Save size", "Center".
- One authored motion: the code settles onto the board.

## Colors

A saturated cobalt mat, a warm cream tray, and one yellow. Neutrals are tinted warm so they sit with the cream; the only cool neutral is the tint used for secondary text on the mat.

### Primary
- **Mat Cobalt** (#1c3bd4): The page background and the studded surface. Also the focus ring colour inside the tray and plate, where the ring sits on cream.

### Secondary
- **Bead Yellow** (#ffd23f): Primary buttons, selected highlights on the link field, and the focus ring on the mat. Its edge colour **Yellow Edge** (#b8890a) is the 3 px bottom edge of every primary button.

### Neutral
- **Tray Cream** (#f5f0e4): The tray and the result plate. Its edge **Tray Edge** (#c9bf9f) is the bottom edge under tray surfaces and secondary buttons.
- **Pure White** (#ffffff): Button faces, chips and the link field, the brightest surface on the page.
- **Compartment White** (#fffdf7) with **Cell Edge** (#e6dfcb): The compartments inside the tray.
- **Choice Beige** (#f4efe2): The resting face of a choice, so it reads as slightly recessed against white.
- **Ink** (#14141b): All primary text and the selected-choice outline.
- **Ink Soft** (#4b4b5c): Helper text, at least 4.5:1 on cream.
- **Mat Tint** (#dfe6ff): The tagline and helper text on the mat.

### Status
- **Verified Green** (#0b6b36), **Caution Amber** (#8a4b00), **Failure Red** (#b0201a), **Idle Slate** (#5b5b6b): the status dot, its check chips and notices. Each is paired with an icon or word, never colour alone.

### Named Rules
**The One Action Rule.** Yellow marks the step that gets the person to a finished code: the two Save buttons, or "Make it scan" when a fix is needed. Nothing decorative is yellow.

**The Status Is Earned Rule.** Green appears only after the scan check has actually decoded the code. Before that, the dot is slate.

## Typography

**Display Font:** Unbounded Variable (self-hosted via `@fontsource-variable/unbounded`, fallback system-ui)
**Body Font:** The system UI stack (system-ui, Segoe UI, Roboto)
**Mono Font:** `ui-monospace` stack, for the link only

**Character:** Unbounded is wide, round and heavy, like moulded plastic letters; it is used for the wordmark and for the status headline only. Everything that has to be read quickly is the system font at normal weight, so the tool never feels like a poster.

### Hierarchy
- **Display** (800, 1.4rem, 1.1, -0.02em): The "Pixelcode" wordmark.
- **Title** (700, 1.05rem, 1.2): The status headline in the plate ("Scan verified").
- **Body** (400, 1rem, 1.5): Helper and explanatory copy, 65-75ch at most.
- **Label** (650, 0.9rem): Buttons, choice labels, compartment headings and chips.
- **Caption** (600, 0.85rem): Chips, fine print and file hints. The build also uses 0.75-0.95rem steps for small helper text; fold new small text into Caption or Label rather than adding another size.
- **URL** (500, 1.125rem mono): The link field, so characters never collide.

### Named Rules
**The Two Voices Rule.** Display face for the brand and the verdict. System face for everything else. Do not set body text, buttons or labels in the display face.

## Layout

A single page with a "bench": a full-width link bar, then two columns. The code board and result plate sit on the left; the tray of controls fills the right. At a 1440 x 900 viewport the first screen shows the link, the board, the verdict and the Save buttons together; the board's width shrinks with viewport height (`clamp(18rem, 100dvh - 30rem, 33rem)`) so Save never falls below the fold.

Below 62rem the bench becomes one column in the order link, board, plate (verdict and Save), tray. The board is sticky only when the viewport is at least 62rem wide and 50rem tall, so it never covers the controls on short windows. The tray is a container: it has one column when narrow and a six-column grid from 34rem, where Palette, Center and Size span the row and Shape and Pattern sit side by side.

Spacing is rem-based: 0.3 (tight), 0.7 (between compartments), 1 (gutter), 1.5 (between columns). Content is capped at 96rem. All touch targets are at least 44 px high (checked by the e2e suite) and there is no horizontal scroll at 360 px.

## Elevation & Depth

Depth is made from hard edges, then a soft shadow. A raised surface has a solid, offset bottom edge in a darker shade of its own colour (the thickness of the plastic), plus a blurred shadow tinted with the mat's deep blue (never black). Pressing a button removes most of the edge and moves it down 2 px, so it feels like it sinks into the board.

### Shadow Vocabulary
- **Thick edge, tray** (`0 0.4rem 0 var(--tray-edge), 0 1.2rem 2rem rgb(5 15 90 / 0.3)`): The tray and the plate.
- **Thick edge, board** (`inset 0 0 0 2px rgb(255 255 255 / 0.3), 0 0.5rem 0 rgb(5 15 90 / 0.4), 0 1.2rem 2rem rgb(5 15 90 / 0.35)`): The frosted frame around the code.
- **Key edge** (`0 3px 0 var(--tray-edge), 0 6px 10px rgb(60 50 20 / 0.15)`): Secondary buttons; the primary uses `--yellow-edge` in the same shape.
- **Well** (`inset 0 2px 5px rgb(80 65 30 / 0.22), inset 0 0 0 2px var(--cell-edge)`): A recessed compartment, such as an empty slot.
- **Selected choice** (`0 3px 0 var(--ink)`): A chosen option lifts on an ink edge.

### Named Rules
**The Plastic Edge Rule.** A raised thing gets a hard coloured edge first and a blur second. Never use blur alone, and never a grey or black drop shadow on cream.

## Shapes

Generous, rounded rectangles, like moulded trays. Radii step up with the size of the object: 0.5rem for small insets, 0.85rem for buttons, 1.25rem for compartments, 1.5-1.6rem for the tray and the board. The board's inner canvas is 1.05rem so the board frame reads as concentric. Circles are reserved for beads: the stud grid, palette swatches and the status dot. Chips and the Example badge are pills.

There are no thin 1 px hairlines; borders are 2 px and structural (selected outline, quiet button).

## Components

### Buttons
- **Shape:** 0.85rem corners, at least 2.9rem tall (2.6rem for small).
- **Primary:** Bead Yellow with Ink text and a 3 px Yellow Edge. Used for Save PNG, Save SVG and "Make it scan".
- **Secondary:** White with a Tray Edge key edge. Used for "Upload a picture".
- **Quiet:** White with a 2 px ink border.
- **Hover / Active:** Hover lifts 1 px. Active sinks 2 px and the edge shrinks to 1 px. Transition 0.12 s, exponential ease-out.
- **Disabled:** Beige face and a muted brown label (still at least 4.5:1), no edge, `not-allowed` cursor. Save is disabled until a code has passed the scan check, and while a save is running.

### Choices (palette, shape, pattern, center, size)
- **Style:** A native radio inside a label. The resting face is Choice Beige with a transparent 2 px border; the control is at least 2.75rem tall.
- **State:** Hover goes to white with a warm border. Checked goes to white with an Ink border and an Ink bottom edge. Focus draws a 3 px ring offset 2 px. Disabled options ("Your picture", "Yours") are visibly dimmer, not removed.
- **Content:** Palette choices show four beads in the palette's colours; shape and sprite choices show a real preview of the thing.

### Link field
- **Style:** A white field on the mat with 0.9rem corners, mono type at 1.125rem and a hard blue-black bottom edge. The label sits above it in white, on the mat. Focus draws the yellow ring; an invalid link draws a red 3 px ring.
- **Behaviour:** Bare hosts get `https://`; hints and warnings appear in the plate, not under the field.

### Result plate
- **Order:** The verdict (dot + headline + one sentence), Save buttons, a fix action when one applies, notices, check chips ("Clean", "Small print", "Soft focus", "Compressed photo"), the decoded link, advice, then fine print.
- **Status dot:** A 2.5rem bead with an inset highlight; the tone comes from `--tone`. It contains a check, an exclamation or a dot, so it is not colour alone.
- **Chips:** Pills with a 2 px tone-coloured border and an icon. Pass is green, a limit is amber.

### The Board (signature)
- A frosted 16 percent white frame with a thick edge, holding the code on a near-white face. While the example is showing it is 50 percent opaque with an "Example" badge, so nobody saves it by mistake. A new code settles in with a 0.7 s radial animation, which is off under `prefers-reduced-motion`.

## Do's and Don'ts

### Do:
- **Do** keep Save and the verdict in the first desktop viewport (1440 x 900 and 1280 x 720).
- **Do** use `--tone` and an icon together for any status.
- **Do** give every raised element a hard bottom edge in a darker shade of its own colour.
- **Do** keep the focus ring visible: yellow on the mat, cobalt on cream, 3 px, 3 px offset.
- **Do** keep copy plain and literal: say what the scan check did ("Read back as your exact link, even small, blurred and compressed") and what it did not (a software decoder, not a phone).

### Don't:
- **Don't** use brand names for the bead style (no Perler, no Hama); say "beads" and "pegboard".
- **Don't** style text with gradients, nest cards inside cards, or use a coloured left border as an accent.
- **Don't** use colour alone to say a code is good or bad.
- **Don't** make the board larger than the viewport height allows, or sticky on short windows.
- **Don't** add inline styles or inline scripts: the CSP forbids them, and the UI sets styles through the CSSOM.
