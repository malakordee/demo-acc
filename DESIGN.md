---
name: EWIM (demo)
description: RID earthquake and dam-safety system. Public entry is a real dam under a navy shade with a seismograph running beneath it; the operations console (/map) is a full-screen 3D map with floating glass panes, in one light theme of blue, grey and white, as อุทกเหนือ (user's call, 13 Dec 2026; brown removed).
colors:
  rid-blue: "#004490"
  rid-blue-lift: "#0a56ad"
  night-reservoir: "#04121f"
  on-photo: "#ffffff"
  on-photo-soft: "rgba(255, 255, 255, 0.84)"
  on-photo-muted: "rgba(255, 255, 255, 0.68)"
  hairline: "rgba(255, 255, 255, 0.28)"
  focus-sky: "#7dd3fc"
  # operations console (/map): one light theme
  console-bg: "#eceef1"
  console-surface: "#ffffff"
  console-surface-2: "#f4f5f7"
  console-raise: "#ffffff"
  console-ink: "#1c2229"
  console-ink-2: "#4a525b"
  console-ink-3: "#5d656e"
  water-blue: "#0b4a8f"
  water-blue-hover: "#083a72"
  water-blue-soft: "#e6eef7"
  seis: "#1d5fa8"
  seis-soft: "#e6eef7"
  seis-ink: "#0b4a8f"
  quake-24h: "#1f5fa6"
  quake-7d: "#6b8fb8"
  quake-30d: "#a9bccf"
  status-normal: "#1b7038"
  status-watch: "#7d5a00"
  status-alarm: "#b42318"
  status-offline: "#5f666e"
  status-normal-soft: "#e3f2e9"
  status-watch-soft: "#fcf3cc"
  status-alarm-soft: "#fde4e1"
  status-offline-soft: "#eceef0"
  # console: glass and the selected-event head
  hero-from: "#0b4a8f"
  hero-to: "#082f5e"
typography:
  display:
    fontFamily: "Sarabun, Leelawadee UI, Tahoma, sans-serif"
    fontSize: "clamp(30px, 3.5vw, 64px)"
    fontWeight: 800
    lineHeight: 1.45
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Sarabun, Leelawadee UI, Tahoma, sans-serif"
    fontSize: "0.62em"
    fontWeight: 600
  numeral:
    fontFamily: "Sarabun, Leelawadee UI, Tahoma, sans-serif"
    fontSize: "clamp(30px, 2.6vw, 48px)"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "tnum"
  title:
    fontFamily: "Sarabun, Leelawadee UI, Tahoma, sans-serif"
    fontSize: "clamp(16px, 1.15vw, 21px)"
    fontWeight: 700
  body:
    fontFamily: "Sarabun, Leelawadee UI, Tahoma, sans-serif"
    fontSize: "clamp(15px, 1.1vw, 19px)"
    fontWeight: 500
    lineHeight: 1.55
  label:
    fontFamily: "Sarabun, Leelawadee UI, Tahoma, sans-serif"
    fontSize: "clamp(14px, 1.05vw, 18px)"
    fontWeight: 600
  caption:
    fontFamily: "Sarabun, Leelawadee UI, Tahoma, sans-serif"
    fontSize: "clamp(13px, 0.95vw, 15px)"
    fontWeight: 500
rounded:
  hairline: "2px"
  sm: "6px"
  control: "10px"
  md: "12px"
  panel: "14px"
  sheet: "16px"
  pill: "9999px"
spacing:
  inline: "10px"
  cluster: "clamp(18px, 2vw, 36px)"
  page-gutter: "clamp(28px, 5vw, 96px)"
components:
  button-primary:
    backgroundColor: "{colors.rid-blue}"
    textColor: "{colors.on-photo}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    padding: "clamp(13px, 1vw, 18px) clamp(24px, 2vw, 36px)"
  button-primary-hover:
    backgroundColor: "{colors.rid-blue-lift}"
  login-pill:
    backgroundColor: "rgba(255, 255, 255, 0.94)"
    textColor: "{colors.rid-blue}"
    rounded: "{rounded.pill}"
    height: "42px"
    padding: "0 18px"
  login-pill-hover:
    backgroundColor: "{colors.rid-blue}"
    textColor: "{colors.on-photo}"
---

# Design System: EWIM (demo)

## Overview

**Creative North Star: "The Dam at Dusk, Listening"**

The world is a real dam, photographed full bleed, with the night drawn over it from the left and from below. Everything the visitor reads sits directly on that photograph in white, anchored bottom left, and a thin seismograph line runs across the full width beneath it like a drum recorder that never stops. The photograph is the surface; there is no card, panel or modal between the visitor and the dam.

The system is RID's: one institutional blue (the brand blue shared with ewim-admin-web) is spent on the single action that matters, and Sarabun carries every word, heavy for the name and the numbers, quieter for the labels. The welcome layout follows the sibling demo demo-rio-northern, pinned by the user; the build differs from the direction contract in small values (title 30 to 64px instead of 32 to 68px, a 700ms rise instead of 600ms, the photo settling from 1.07 instead of 1.06), and the build values are the ones recorded here.

The old EWIM site's modal over a blurred map is the confirmed rejection: the entry is the place itself, not a dialog floating over a placeholder.

**Key Characteristics:**
- Full-bleed dam photograph under a navy gradient shade, content bottom left.
- White type on photo, with hierarchy by white opacity rather than by hue.
- RID blue reserved for the primary action, the login pill's hover and text selection.
- Sarabun at 800 for the title and the figures; tabular numerals.
- A live seismograph strip as the one continuous motion; all motion off under reduced motion.

## Colors

A night palette: one deep navy shade, one institutional blue, and a ladder of whites laid over a photograph.

### Primary
- **RID Blue** (`rid-blue`): the brand blue of RID and ewim-admin-web. Fills the primary "enter" button, colours the login pill's label, fills the pill on hover, and is the text-selection colour.
- **RID Blue, Lifted** (`rid-blue-lift`): hover state of the primary button only; a slightly lighter, brighter step so the press reads against the dark shade.

### Neutral
- **Night Reservoir** (`night-reservoir`): the page ground, the browser theme colour, and the colour of the shade gradients over the photograph (at 0.86 to 0.08 alpha from the left, 0.88 to 0 from the bottom; 0.95 to 0.45 bottom-up on narrow screens).
- **On-Photo White** (`on-photo`): the title, the figures and button labels.
- **On-Photo Soft** (`on-photo-soft`): the subtitle line and fact labels.
- **On-Photo Muted** (`on-photo-muted`): tertiary detail such as the event timestamp.
- **Hairline** (`hairline`): the vertical dividers between facts.
- **Focus Sky** (`focus-sky`): the global focus ring and plain text links on placeholder pages; a light sky blue chosen because RID Blue disappears on the navy shade.

### Named Rules
**The One Blue Rule.** RID Blue appears on one action per screen (the primary button) plus the login pill's text and hover. It never tints backgrounds, borders or text blocks.

**The White Ladder Rule.** Hierarchy on the photograph comes from white at full, 0.84 and 0.68 opacity. New text on photo picks a rung of that ladder rather than a new hue.

## Typography

**Display Font:** Sarabun (with Leelawadee UI, Tahoma, sans-serif)
**Body Font:** Sarabun (same stack)

**Character:** One Thai-first humanist family across every role, loaded at weights 400 to 800 with Thai and Latin subsets. Weight does the work that a second family would: 800 for the system name and the figures, 500 to 600 for everything that explains them.

### Hierarchy
- **Display** (800, clamp(30px, 3.5vw, 64px), 1.45, -0.01em): the product name; Thai tone marks and tails (ฐ ญ) need the taller line so stacked lines never touch, and the subtitle sits 0.4em below at 1.5; balanced wrapping and a soft text shadow so it holds over any part of the photograph. 27px under 720px.
- **Headline** (600, 0.62em of the display, On-Photo Soft): the second line of the product name, set as a block span inside the title.
- **Numeral** (800, clamp(30px, 2.6vw, 48px), 1, tabular figures): the fact figures (instruments, dams, magnitude).
- **Title** (700, clamp(16px, 1.15vw, 21px)): primary button label; the login pill uses 700 at 15px.
- **Label** (600, clamp(14px, 1.05vw, 18px)): fact labels, set after their figure on the baseline.
- **Caption** (500, clamp(13px, 0.95vw, 15px)): the simulated-data note; the photo credit drops to 12px.

### Named Rules
**The Heavy Name Rule.** Only the product name and the figures take weight 800. Everything else stays at 700 or below so the two heavy elements read as the page's subject and its evidence.

**The Tabular Figures Rule.** Every figure that may be compared or updated uses tabular numerals.

## Layout

A single full-viewport stage (100dvh), content anchored bottom left in a block of at most 1100px. Page padding is the page gutter on the sides, 96px at the top (84px narrow) and clamp(88px, 13vh, 150px) at the bottom (132px narrow), which leaves a band for the seismograph strip under the content. The login pill is absolutely placed top right at clamp(20px, 3vw, 40px) by clamp(20px, 3vw, 48px); the photo credit sits in the bottom-right corner, 14px by 10px from the edges. The login pill does not leave the page: as in อุทกเหนือ, it opens a sign-in card (src/app/login-pop.tsx) that grows out of the pill (460ms, Web Animations) and shrinks back into it on close (Escape, the × button, or a click on the dimmed photo). The card is the same size as อุทกเหนือ's: white, 440px wide and at least 640px tall (both capped by the viewport), 20px radius, set 14px under the pill and inset from the screen edge on desktop (full width with 12px margins on phones); the photo dims (no blur) behind it while the pill stays above the shade. It holds the RID logo, "เข้าสู่ระบบเจ้าหน้าที่", two read-only demo fields and the blue "เข้าสู่ระบบ" button, which opens /map.

From 1100px the block is centred on one axis inside the left half of the photo; from 1400px that column runs from clamp(24px, 9vw, 200px) to 56% of the width, which moves the block in from the left edge so it balances the dam and the sign-in card on the right (user's call, 12 Dec 2026). The content stacks: logo lockup (logo, 3px vertical rule, title), facts row (clamp(32px, 3.6vw, 60px) below the name; the developer credit line was removed at the user's request, 12 Dec 2026), simulated-data note, actions. The facts row is a wrapping flex row; each fact is figure then label on a shared baseline, separated by hairline dividers with the cluster gap on each side.

At 720px and below: the lockup stacks vertically and drops its rule, the shade switches to a single bottom-up gradient, the photo shifts its focal point to 70% 40%, and the third fact (the latest event) wraps to its own full-width line without a divider. All sizes in between are fluid clamps tied to viewport width, so the layout scales to control-room displays without a breakpoint.

## Elevation & Depth

Depth comes from the photograph and the shade, not from stacked surfaces. The only shadows separate an object from the photograph behind it: the login pill, the primary button, the logo (as a drop-shadow filter) and the white type (as text shadows). The seismograph sits between the shade and the content (z-index -1 above the shade's -2 and the photo's -3).

### Shadow Vocabulary
- **Pill lift** (`box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28)`): the near-white login pill.
- **Action lift** (`box-shadow: 0 8px 22px rgba(0, 20, 50, 0.45)`): the primary button; navy-tinted so it sinks into the shade.
- **Logo lift** (`filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.45))`): the RID logo.
- **Type halo** (`text-shadow: 0 2px 16px rgba(0, 0, 0, 0.45)`): the display title; the photo credit uses a tight `0 1px 3px rgba(0, 0, 0, 0.6)`.

### Named Rules
**The Lift-Off-Photo Rule.** A shadow exists only to pull one object off the photograph. No panels, no layered cards, no shadow used for state.

## Shapes

Soft but institutional. The primary action has gently rounded corners (12px); the login pill is fully round (9999px); the lockup's rule is a 3px bar with 2px rounding. Dividers are 1px hairlines. The seismograph is the one organic line: a 1.3px non-scaling white stroke with rounded joins, faded out at both ends by a horizontal mask (transparent to solid over the outer 6%).

## Components

### Buttons
Confident and few: one primary per screen, one pill for sign-in.
- **Shape:** gently rounded (12px).
- **Primary:** RID Blue fill, white 700 label, padding clamp(13px, 1vw, 18px) by clamp(24px, 2vw, 36px), 12px gap to a trailing arrow icon at 1.15em, action lift shadow.
- **Hover / Focus:** fill steps to RID Blue, Lifted over 150ms; the arrow slides 4px right over 200ms on the expo ease-out. Focus is the global 3px Focus Sky ring at 3px offset.

### Login Pill
- **Style:** near-white fill (white at 0.94), RID Blue 700 label at 15px, 42px tall, 18px horizontal padding, an 18px stroked sign-in icon with 8px gap, pill lift shadow.
- **Hover:** inverts to RID Blue fill with white label over 150ms.
- **Placement:** always top right, fades in at 500ms.

### Logo Lockup (signature)
The RID logo at clamp(84px, 7.5vw, 136px), a 3px white rule at 0.55 opacity stretched to the title's height, then the two-line product name. Gap clamp(18px, 2vw, 32px). Under 720px it stacks and the rule is hidden.

### Facts Row (signature)
Figure-first pairs: the numeral sits before its label on a shared baseline, 10px apart; facts are divided by hairlines. The event fact pairs its magnitude with a two-line label (place, then the timestamp in On-Photo Muted at 0.82em). Directly beneath it sits the simulated-data note in caption type, because demo figures must never read as live.

### Seismic Trace (signature)
A deterministic seismogram (background noise with one P and S arrival and a decaying coda), drawn as a white polyline at 0.62 opacity over a faint 1px baseline at 0.12. It spans the full width, clamp(60px, 9vh, 96px) tall and 34px above the bottom (52px tall, 68px up on narrow screens). It is decorative and hidden from assistive tech.
- **Motion:** draws in left to right by clip over 2.2s, then scrolls as a drum (two tiled copies, 48s linear loop). The event burst, overdrawn at 2.2px full white, flashes once at 2.7s.

### Entrance
The photo settles from scale 1.07 with blur and dimming over 2.4s. Content blocks rise 18px with a 4px blur clearing over 700ms, staggered 90ms apart from 250ms. Everything uses `cubic-bezier(0.16, 1, 0.3, 1)` and is switched off under `prefers-reduced-motion`.

## Do's and Don'ts

### Do:
- **Do** put content straight onto the shaded photograph in white, bottom left, max 1100px wide.
- **Do** spend RID Blue on exactly one primary action per screen (The One Blue Rule).
- **Do** build text hierarchy from the white ladder (1, 0.84, 0.68) and Sarabun weight.
- **Do** set figures in Sarabun 800 with tabular numerals, and place the simulated-data note right under any demo figures.
- **Do** use the 3px Focus Sky ring at 3px offset for every focusable element.
- **Do** drive all entrance and signature motion from `cubic-bezier(0.16, 1, 0.3, 1)` and disable it under reduced motion.

### Don't:
- **Don't** float the entry in a modal or panel over a blurred map; that is the old site's welcome, which this world replaces.
- **Don't** use RID Blue for backgrounds, borders or body text, or for focus rings on the navy shade.
- **Don't** add shadows except to lift a single object off the photograph (The Lift-Off-Photo Rule).
- **Don't** add a second continuous animation alongsid## Operations Console (/map)

**North Star: "The Glass Control Room".** The console keeps the old EWIM arrangement people already know: the 3D map fills the screen and every tool floats over it. The navbar, map controls and camera follow the sibling demo อุทกเหนือ (demo-rio-northern), pinned by the user on 11 Dec 2026. Mode is Operate: stable positions and scanability win, and the spectacle is spent on the selected-event head and its rolling seismograph. An earlier build that framed the map beside a ledger was rejected as too far from EWIM. Violet was tried for seismic data and rejected, and so, later, was dark earth brown, then slate; after a blue-only spell, brown came back on 13 Dec 2026 as the smallest share of one light theme (white > grey > blue > brown); the dark theme and its toggle were removed the same day.

### Composition
- **Navbar (transparent).** No bar, only a soft scrim from the top edge (white) so the title reads over any basemap. The navbar carries no theme colour of its own. Left: a white glass pill (the same as the search and the right-hand pills) holding the RID logo at 46px, a 1px divider, then the name on two lines; the pill keeps the name readable over the light map and over the black space around the globe (13 Dec 2026). On phones the pill is just a round frame for the logo. Centre: a 46px glass search pill, up to 440px wide. Right: the map-theme switch (one white glass pill holding two buttons, sun "สว่าง" and moon "มืด", the picked one filled RID blue; icons only on phones, 44px each), and a blue "ตารางผลกระทบ" pill. The switch replaced the simulated-data pill on 13 Dec 2026; the "ข้อมูลจำลอง" label lives on in every panel footer.
- **Left: the event column.** A floating panel built the same way as the tool panel on the right:
  - 400px wide (360px under 1180px), just under the navbar and above the stats bar
  - pane surface, 1px line, 20px radius on every corner, the glass shadow; no fade and no side line
  - a header row: a blue-soft circle with the wave icon, the blue title with a one-line summary, and the ทั้งหมด pill
  - a scrolling body of cards (the surface, 14px radius), with the scrollbar on the left edge, away from the map: a ช่วงเวลาและขนาด card (range chips and magnitude select; the timeline chart was removed at the user's request on 12 Dec 2026), the selected-event card, then a ลำดับเหตุการณ์ card with the rail
  - list first, detail on demand: under the filter card the panel shows a summary list of every event in range (count in the card title). Each row is a bordered 56px card with a magnitude tile in its class colour (M and the value in navy), the place, date, time and depth, a blue-soft "ต้องตรวจเขื่อนในรัศมี ICOLD" tag from M4, and the time-ago with a chevron. Choosing a row, or an event on the map, opens the detail (the selected-event card) under a blue-soft "รายการเหตุการณ์" back pill; the back pill returns to the list
  - every card in both panels has a 1px line on all four edges, and the scroll body leaves 12px under the last card
  - on mobile it becomes a bottom sheet with rounded top corners

  The user asked for cards inside the panel to match the right side, so the detector's nested-cards finding here is intentional. It holds, top to bottom:
  - the title "เหตุการณ์แผ่นดินไหว" in an outlined wave icon, and a "ทั้งหมด N" text link that opens the table sheet
  - the range chips (24 ชม. / 7 วัน / 30 วัน; the active one is filled blue) and the magnitude filter
  - (timeline chart removed from the panel; the Timeline component stays in console.tsx, unused, with its keyboard model: one tab stop, ←/→ step, Home/End, 24px hit areas)
  - the magnitude-over-time spikes, drawn at the column's own width so the dates stay legible
  - the selected-event box (below)
  - "ลำดับเหตุการณ์": a seismic rail. A faint blue line runs down the list; each event is a node whose size and colour are its magnitude class. The selected one is ringed blue.
  - Choosing a dam turns the column into the dam page, with a way back to the event.
- **Selected-event box.** One surface with a 16px radius and a soft shadow. Only its head is drenched in water blue: the white magnitude seal (blue figures, two expanding rings), the place, the time and how long ago, then depth, coordinates and source. Below the head, on the plain surface:
  - a seismograph strip on surface-2: the caption names the dam and instrument in blue ink; the blue record draws itself, then keeps rolling left under a fixed blue pen on the right edge, like a drum recorder
  - two plain figures split by a 1px hairline: the ICOLD radius in blue and the dams over 0.02 g in a lighter blue. No boxes and no side stripes
  - "เขื่อนที่รับแรงสั่นมากที่สุด" with the top three dams
- **Bottom: the instrument stats bar (as in อุทกเหนือ).** One glass pill, centred, with segments split by hairlines: total instruments (blue figure, dams and stations beside it), the peak PGA in 24 hours (blue figure), then ปกติ, เฝ้าระวัง, เตือนภัย, ออฟไลน์ with glyph and count. เฝ้าระวัง and เตือนภัย sit on their soft status fills. Each status segment toggles that level on the map; a hidden one turns dashed and faded.
- **Right: the tool rail (as in อุทกเหนือ).** Three 64px-wide tiles with 15px labels (แสดงผลแผนที่ on two lines) stacked down the right edge: แผนที่, แสดงผลแผนที่ (was ชั้นข้อมูล; user, 22 Dec 2026), เกณฑ์. The active tile is filled blue, and its 300px panel opens to its left:
  - แผนที่: a 2×2 basemap grid with small swatches (แผนที่เรียบ, ภูมิประเทศ, ดาวเทียม, ถนน), and switches for ภูมิประเทศ 3 มิติ, ลูกโลก and the watch-area shade
  - แสดงผลแผนที่: the heatmap (ความรุนแรงการสั่น, on by default, or off) with its colour key, and switches for faults, the ICOLD ring and PGA columns
  - เกณฑ์ (open by default on desktop): the four ICOLD levels with their PGA rules on soft status fills, the magnitude list (class colour, size and ICOLD radius), the age-fade key, and the heatmap key
- **Map controls.** Bottom right, under the rail: the zoom pair joined in one 40px column, then หันทิศเหนือ (north up and flat), มุมมองรวมประเทศไทย and เต็มจอ (also on the F key). The scale sits bottom left; credits fold into an (i).
- **Table sheet.** A modal over the map with tabs ผลกระทบรายเขื่อน (the dam × event matrix, sticky dam column, cells with log-scale bars) and รายการเหตุการณ์ (with CSV export). Escape closes it, then the tool panel, then the dam page.
- **Up to 1180px.** The column narrows to 380px. The stats bar drops the peak-PGA segment and the small notes.
- **Up to 760px.**
  - The status segments become a scrolling chip row under the navbar.
  - The event column becomes a bottom sheet of at most 50dvh, without the spikes.
  - The tool rail stays on the right under the chip row; its panel opens beside it.
  - The map controls are hidden, as in อุทกเหนือ.
  - Targets are 44px.

### Camera (อุทกเหนือ)
- **Opening:** pitch 45°, bearing −8°; max pitch 80°; terrain exaggeration 1.6.
- **Zoom buttons:** 300ms.
- **North:** returns to bearing 0 and pitch 0 over 800ms.
- **Home:** frames Thailand at 45° / −8° over 1600ms.
- **Choosing an event:** frames its ICOLD circle nearly from above, at pitch 18° and bearing 0° (user, 22 Dec 2026), on the capsule and brief's line rather than the middle of the map right of the list, over 1600ms, maximum zoom 10.
- **Choosing a dam:** flies to zoom 12, pitch 62°, bearing −18° over 1800ms.
- **Framing:** every camera move is padded by the panes on screen, so the subject never lands under a pane.
- **Reduced motion:** every move jumps.

### Colour roles
- **Water Blue** (`water-blue`) is the theme: dams, reservoirs, the Thailand outline, every action, the event band (`hero-from` to `hero-to`) and pressed controls.
- **Palette (user's call, 13 Dec 2026): blue, grey and white only, as อุทกเหนือ.** White owns the cards. Grey comes from the map and the frosted glass over it, hairlines and secondary text. RID blue carries actions, headings, icon tiles and the selected-event head. No brown anywhere.
- **Three steps, never white on white (user, 13 Dec 2026: zoomed in with a panel open the page read all white).** Thailand's ground on the plain basemap is pale steel: the light canvas at brightness 0.92 under a #b9c9dc wash (0.42 at zoom 5 easing to 0.2 at zoom 12), with the hillshade raised to 0.45. The panes (event column, tool panel, left stack head, event detail) are steel glass, rgba(221,230,240,0.9) with a 14px blur, a white 0.55 hairline and a two-step neutral shadow; their round icon tiles turn white. The cards stay flat white on top. This replaces the pale grey 0.84 glass below.
- **Panes, as อุทกเหนือ** (demo-rio-northern css/cards.css `.mp`; user, 13 Dec 2026): the right tool panel and the left stack's title card are pale grey glass, rgba(244,247,250,0.84) with no blur, a white 0.6 hairline, 20px radius and a soft 0 8px 22px lift. The head has a 40px round #e3edf8 icon tile with a blue glyph, an RID blue title and a blue subtitle (#24507f, the solid form of rio's blue at 0.7, so it keeps 5:1 on glass over the darkest map). The footer is white 0.45 with ink-2 text.
- **Cards** are flat white, 14px radius, no border and no shadow, one per section. Anything inside a card (toggle rows, the heatmap scale, the fault chips, list rows) sits on #f6f8fa, 10px radius, no border; segmented controls sit on #eef2f6 with the active option filled RID blue. Event cards float on the map on their own, so they keep a soft 0 2px 8px lift; the selected one gets a full 2px blue inset ring. Both sides balance: the two rails and the two stacks start 22px under the navbar and end on the same line 96px above the bottom.
- **Seismic blue** (`seis`, `seis-ink`, `seis-soft`, the `quake-*` age steps; CSS `--c-seis*`, `--c-q*`) is a brighter step of the water blue for seismic chrome: the seismograph record, the rail's age steps and the ICOLD ring on the map.
- **Data scales (user-specified, 11 Dec 2026; defined in src/lib/ewim-data.ts):**
  - Magnitude classes, one per ICOLD radius step: < 4 `#f2ec3a`, 4–4.9 `#f0d200`, 5–5.9 `#f2b400`, 6–6.9 `#d99a26`, 7–7.9 `#fb8a00`, ≥ 8 `#ff5a00`, with a `#2a1d08` outline. Used by quake dots, the selected epicentre, timeline bars and the event rail. Age is shown by fading, not by hue: solid within 24 h, then evenly down to 0.35 at 30 days (`quakeFade` in site-icons.ts).
  - Station status fills: ปกติ `#1b7a3a`, เฝ้าระวัง `#f5c400`, เตือนภัย `#d92d20` (red, user's call), ออฟไลน์ `#737373` (map badges, glyphs, bars). Text uses the darker `status-*` tokens so it passes 4.5:1; yellow badges carry a dark glyph.
  - Shaking surface (heatmap): PGA on a log scale, over all of Thailand and nothing outside its outline. The data are the dams with a live ACC instrument and only those (38 of 42), each at the PGA its pin shows for the selected event; the epicentre is not a data point. Between dams the colour is an estimate, made of two weighted means on log10 PGA (shakeSurface in map-view.tsx, true km): a loose mean of the dams around (Gaussian, 160 km) that falls to the not-felt line far from all of them, and over it each dam's own circle (60 km), which is exactly that dam's value at the dam. So the colour spreads evenly round every instrument, peaks at the dam and never passes the highest dam. All live dams count whatever the status filter hides. The stops run blue, light blue, green, yellow, orange, red: up to 0.0017 g (not felt) `#5f8ff0` → 0.0035 g `#3db8e8` → 0.008 g `#4fc274` → 0.02 g `#f0d23a` (ICOLD watch) → 0.07 g `#f08a2c` → 0.2 g `#d6302a` (ICOLD alarm). The colours are solid and the layer has one opacity over the whole country (0.82 light, 0.62 dark), with a hard edge at the border and coast; it lies over the ICOLD ring's fill, so the ring does not tint half a circle. The key says the colour between dams is estimated; no UI text names an outside standard for the colour order. (User, 22 Dec 2026: "ใช้จุดศูนย์กลางเป็นเขื่อนแทน", "ให้สีแผ่ไปทั่วพื้นแผนที่ประเทศไทยเลย", circles spreading from each instrument, then "ให้เขียวไปถึงฟ้าเลย", which replaces the "no blue" rule of 11 Dec 2026.)
- **Status** (`status-*` on their `-soft` grounds) is used only for the four ICOLD levels, and always with a glyph.
- **Glass:** panes are white at 0.92 to 0.97 with a 14px blur. Shadows are neutral grey, never coloured glows.
- **Theme through accents, not fills.** Blue shows in type, outlines and icons, never as filled heads. The tool rail, tool panel and map buttons have a 1.5px water-blue outline with blue titles and icons. Every heading is water blue (column, panel and section titles). The brighter seismic blue stays on seismic chrome only. The event column header is a 42px tile holding the wave icon, the title, a one-line summary (count in range and time since the latest event), and a blue-soft "ทั้งหมด" pill; a blue hairline fading to the right sits under it. The active range chip is filled blue. The only drenched surface is the selected-event head.
- **Light basemap and layering:** the near-white canvas is dimmed (brightness max 0.8, contrast +0.12) and the map ground is blue-grey `#c2ccd7`. Each layer gets its own value: the column `rgba(234,240,247,.95)`, floating glass near-white at 0.97 with a deeper two-step shadow, inner strips surface-2 `#eaeff5`, lines at 0.15 / 0.26. White never sits directly on white.
- **Never a side stripe.** No thick left or right edge on cards, tiles, rows or callouts, even to carry a theme colour.
- **Theme:** the panes, cards and controls have one light theme (`<html data-theme="light">` is fixed, ThemeScript clears the old `ewim-theme-2` key; the native list follows `color-scheme: light`). Only the MAP switches (user, 13 Dec 2026): `PALETTE.dark` is the dark map (Esri World_Dark_Gray_Base as `b-dark`, black shade outside Thailand, light labels, blue outline) and is the default; `PALETTE.light` is the earlier light map (World_Light_Gray_Base at brightness 0.92, the steel `thai-tint` on Thailand, dark labels on white halos, brown borders). The choice is kept in localStorage `ewim-map-theme`. Label images and badge sprites are drawn for both themes up front, so switching only changes paint and layout properties.

**The Contrast Floor Rule.** Every text and ground pair holds 4.5:1, including type on the event band and white on the blue range chip.

### Motion
One grammar, exponential ease-out (`cubic-bezier(0.16, 1, 0.3, 1)`).
- **Entrance:** the navbar drops in. The event column slides in from the left, the tool rail from the right, and the stats bar rises; rail rows stagger in.
- **Choosing an event (signature):**
  - the band re-enters and the magnitude counts up
  - the seismogram draws over 2.4s
  - the top-five bars grow in order of distance from the epicentre, about 3ms per km
  - the camera frames the ring, and the ring grows over 1.1s
- **Continuous:** two rings expand from the magnitude seal, and the selected timeline spike pulses. Nothing in the navbar loops.
- **Small:**
  - lists slide in
  - cards lift 1px on hover
  - map buttons scale to 1.06 on hover and 0.95 on press
  - switches slide their knob
- **Reduced motion:** nothing travels, scales, draws or loops. Panes, lists, the sheet and table rows fade over 0.25s. The seismogram and bars appear whole, the rings are hidden, and colour transitions stay.

### Type
Sarabun throughout:
- navbar name 18px at 800, subtitle 14px at 600
- pane titles 15 to 17px at 800
- event place 18px at 800
- magnitude seal 27px at 800
- tile counts 24px at 800
- body 13 to 14px
- labels 12 to 12.5px

Every figure uses tabular numerals.

### Shape and depth
Radius scale:
- `sm` 6px: basemap and heat buttons
- `control` 10–12px: map buttons, tiles, list cards
- `panel` 16px: event band, stats bar, tool tiles and panel, sheet
- `pill`: navbar pills, chips and the search

The magnitude seal and the layers button are circles. Elevation is the glass shadow only. The event band runs edge to edge inside its pane, so it does not read as a card inside a card.

**Scrollbars (whole site, globals.css).** A slim pill thumb in the page ink at about 26%, blue on hover and drag, with no arrow buttons and no track box. Firefox gets the thin native bar in the same ink.

**Dropdowns.** The closed select:
- a 36px control on the raised surface
- a blue chevron that turns over when open
- a blue-soft fill on hover
- 44px tall on mobile

Where the browser supports a customizable select (appearance: base-select), the open list is our own:
- a raised surface with a 12px radius and the glass shadow
- 34px rows with a 10px radius
- a blue-soft fill on hover and a blue check on the chosen row
- a short fade-in when it opens

Elsewhere the native list follows the theme through color-scheme.

### Map
MapLibre with AWS terrarium DEM (terrain exaggeration 1.6, plus hillshade that fades in from zoom 4 to 4.7 so the coarse low-zoom DEM never darkens the grey map). Basemaps: plain (Esri Canvas light grey, neutral (saturation −0.4, brightness 0.96)), terrain (OpenTopoMap), satellite (Esri World Imagery), streets (Esri World Street Map). Space around the globe is black (sky #000, horizon #0a1626, a blue atmosphere haze #4f7fb5; user's call, 13 Dec 2026). The opening globe is lit by a low sun rising behind its upper-left limb (user, 15 Dec 2026: "ให้มีเส้นขอบฟ้า เหมือนแสงจากพระอาทิตย์ ให้ดูอลังการ"): src/app/map/globe-space.ts puts a fixed starfield, a golden sunrise line hugging the limb (fading to a faint blue rim on the night side) and a soft, small sun half hidden by the limb (kept low: "ไม่ต้องพระอาทิตย์เด่นขนาดนี้", no lens streak) behind the map canvas, and MapLibre's atmosphere is lit from the same side (style light, viewport anchor, [1.5, 230, 38]; atmosphere-blend 1 up to zoom 3). It is placed on every drawn frame (the map's "render" event, so the rim never trails a dragged globe) on the limb as actually drawn: projected points along 24 great circles from the centre give the outline, an ellipse once the camera tilts or the centre moves off the middle of the view (a wheel zoom about the pointer, the flight's pitch), follows the globe during the flight, and keeps following while it fades out on landing; reduced motion never shows it. Same in both map themes. The map opens on a clean globe (globe projection, the disc filling ~78% of the shorter side, centred on Thailand): navy sea, slate land, white Thailand, and no names, markers, faults, borders or overlays. The globe always opens as the Earth, never an empty disc: its continents come from a small local file (public/data/world-land-110m.geojson, Natural Earth 1:110m land, 76 KB) that fades out between zoom 3.4 and 4.5 as the detailed country tiles take over. Its islands that straddle 180° (Fiji, Chukotka, Wrangel) are cut into two pieces at the antimeridian, and the world-wide shade outside Thailand draws without antialiasing: a ring that jumped from 179° to −180°, and the shade's own edge along 180°, each drew a thin line round the globe (user, 14 Dec 2026). The canvas is hidden with no transition (a transition set together with it faded the empty disc out, a blue flash); the 0.45 s fade-in is set only when the flight starts. The map canvas is hidden from the moment the map is created (before its style loads, when it would be an empty water-coloured disc) and stays hidden until that file has drawn, plus up to 1.5 s for the remote tiles and names (5 s hard cap), fades in over 0.45 s, and 0.25 s later makes one straight ease in to the home view (no zoom-out arc, so far fewer tile levels load on the way): Thailand whole with the neighbours around it (94–108.5°E, 5–21°N), pitch 30°, bearing −6° (2.8 s, cubic ease-in-out; the hillshade and the 3D terrain stay off during the flight and ease in 0.75 s after landing, because elevation tiles are the heaviest load and made the flight stutter; user, 13 Dec 2026). A drag, wheel or key during the opening ends it where the user took over; reduced motion jumps straight to the home view. During the flight the names, markers, faults, borders and overlays fade in with the zoom (from 45% to 90% of the way from the globe zoom to the home zoom); on landing they are at their normal strength, and only then do the panels come in. They are laid out from the start, hidden with every animation paused, and landing only sets data-intro="done" on the console element (no React re-render on that frame), so nothing heavy lands on the last frames of the flight (navbar, then the left column, the right rail and panel, then the status bar and map buttons, 60 ms apart, a 0.5 s rise and fade). "มุมมองรวมประเทศไทย" returns to the same view. Once landed, the map is fenced to the watch area, as in อุทกเหนือ: zoom-out stops where Thailand and every country whose earthquakes reach it are in view (Myanmar, Laos, Cambodia, Vietnam, Malaysia, the Andaman–Sumatra subduction zone), panning is bounded, and basemap tiles are only fetched near it. Thailand is the one place that stands out: clear of any shade, outlined in Water Blue with a soft halo. Every other country looks the same (user, 13 Dec 2026): the sea is deep navy (#0f2844 at 0.94 over the basemap) and land is slate (#566170 at 0.96, Natural Earth country polygons from the MapLibre demo tiles), so land and water read apart at a glance; country borders are light (#dde3ea) and the islands and coasts carry their own country names (Andaman and Nicobar Islands (India), Sumatra (Indonesia), southern Myanmar), shown only from zoom 6 so the opening view is not crowded; names under it (neighbours' cities, countries, seas) flip to light ink on a dark halo, while Thai province names stay dark on white that the layers card can switch off. Labels are our own, not the English Esri reference layer: Thai province names inside Thailand (the strongest text on the map), Thai country and sea names, and the neighbours' cities in their romanised names, quieter. They are drawn to canvas images in Sarabun because MapLibre's glyph renderer cannot stack Thai vowels and tone marks; they step aside on the streets and OpenTopoMap basemaps, which carry their own names. The image sits inside `text-field` so a name that is blocked by a marker moves round its point (below, above, the sides, the corners) instead of vanishing; names draw above fault lines and under every marker. Province borders (Natural Earth 1:10m admin-1, src/lib/thai-provinces.json) are thin and quiet under the national outline. Faults are the real active-fault traces of the Department of Mineral Resources (กรมทรัพยากรธรณี 2562; 590 lines in 16 zones, from EWIM via demo-fdsn), simplified to ~60 m in public/data/fault-lines.geojson. Each zone has its own colour (FAULT_ZONES in src/lib/ewim-data.ts): none is brown, yellow or orange, which belong to the magnitude scale, and none is the status red. Each line is solid over a thin contrasting casing, with no dashes. The layers panel lists the zones under the fault switch as chips in their map colour; a chip switches its zone off (the chip fades and its swatch goes dashed). The tooltip gives the fault, its zone, length and MCE. Data: src/lib/place-labels.json (Natural Earth 1:10m populated places, Thai names added). Geometry: src/lib/focus-region.json, built from Natural Earth 1:50m. The heatmap is the shaking field of the selected event: PGA estimated from magnitude, depth and distance (the same attenuation the mock readings use), drawn at the same full strength over Thailand and its neighbours (94–107°E, 4.5–23.5°N), so an epicentre across the border reads as clearly as one in Thailand; it fades out over the last 10% toward the edges of that box, so it never ends in a straight cut; it sits above the hillshade and the outside shade, under every border, name and marker, at 0.82 (user, 13 Dec 2026; it used to sit under both and came out washed). Two demo cases show it off: M8.1 in Shan State, Myanmar, near the Chiang Rai border, and M6.4 at Si Sawat, Kanchanaburi, both more than a day old so the 24-h station status is unchanged. It is on by default; it is never interpolated from the stations. There are no PGA columns or poles on the map; the user asked for them removed on 11 Dec 2026. PGA lives in the tooltip, the event column and the dam page.

**Map symbols (src/app/map/site-icons.ts), direction A (user, 17 Dec 2026).** Shape answers "what is it", colour answers "does it need inspecting". This follows the systems in use: USGS and TMD draw earthquakes as circles sized by magnitude and never coloured by it, USGS ShakeMap draws stations as triangles, and USGS ShakeCast keeps green/yellow/red for inspection priority alone. Before this, the M4–5 yellows (#f0d200, #f2b400) sat next to the watch yellow (#f5c400), earthquakes and stations were both circles, and dams and reservoirs were both squares.
- เขื่อน: a rounded square with a slim dam wall seen from the side and two short waves against it (as Maki's dam icon); the wall is filled so it holds at 20px. The glyph keeps the white small (no ground line) so the status fill carries the badge (user, 17 Dec 2026: "เขื่อน ดูเล็ก เเละไม่เด่น เหมือนสีขาวเยอะไป"), and the square draws at 1.02, level with the drop and the triangle
- อ่างเก็บน้ำ: a water drop standing on its point, with two waves
- สถานีตรวจวัด: a triangle standing on its point, with a seismogram alone (no base line; user: "ตัดขีดล่างออก เหลือเเต่เส้นคลื่น") on its optical centre
- The drop and the triangle stand on their points ("กลับด้าน 3 เหลี่ยมและหยดน้ำ"), so they read as pins on the spot. The triangle draws at 1.04 and the drop at 0.97, so the three look the same size.
- แผ่นดินไหว (user, 17 Dec 2026: "วงกลม แค่วงเดียวพอ เเละมีสีเหมือนเดิม ขอบไม่ต้องหนา เเล้วเป็นคลื่นออกมา คล้ายอุทกเหนือ"; it replaced a neutral target tried the same day): one solid disc in its magnitude-class colour with a thin dark edge (1.3px) and a soft drop shadow. Size tells the magnitude (icon size 0.4 at M1.5 to 1.26 at M8, times 0.9–1.1 with zoom), and age fades the whole disc, edge included, in its own colour: solid within 24 h, then a little fainter each day to 0.35 at 30 days (user, 22 Dec 2026: "ให้เหมือนกันทั้งหมด"; it replaced three steps whose oldest was a ring). One curve, `quakeFade` in site-icons.ts, serves the map, the symbol key and the criteria card; both keys show it as seven discs from "24 ชม. เข้มสุด" to "30 วัน จางสุด". The selected event and the event list's magnitude discs stay solid. With no event selected, only the latest event's disc pulses, however old it is (user, 22 Dec 2026: "เปลี่ยนเป็นเฉพาะเหตุการณ์ล่าสุดพอ"; it replaced every event of the last 24 h), and when a filter hides that event nothing pulses. It pulses like อุทกเหนือ's station dots: a filled disc of the same colour at 80% with a thin dark edge, 12px past the dot each side (made clearer on request: "ลองให้คลื่นชัดกว่านี้หน่อย"), swelling from 0.4x to 1.6x and fading, every 1.8s, ease-out (.qsoft). The selected event keeps the same disc with the white waves. The criteria card's magnitude key draws the same discs at their map sizes.
- ออฟไลน์: the same silhouette on a solid grey fill with a white glyph (user, 17 Dec 2026: "ทำไมออฟไลน์ ไม่เป็นพื้นหลังเทา"). A hollow version, as ShakeMap and Grillo draw a station without data, was tried the same day and melted into the light map. (`draw()` keeps its `hollow` option, unused.)

Site fills carry the ICOLD level in deep tones so the white glyph always reads (a dark grey glyph, #3f4650, on the watch yellow, 6.6:1; navy-black stood apart, user 17 Dec 2026: "ไอคอนเขื่อนให้เป็นสีเทาเข้ม ดำดูเเปลกเเยกเกินไป"). The outline is white.

**Instrument fan** (user, 17 Dec 2026: "เขื่อนนึงมีหลาย sensor เวลา hover ที่เขื่อน ให้มีสถานีเป็น animation ออกมารอบๆ ให้รู้ว่ามีกี่ตัว เเล้วกดดูรายละเอียดได้"). Hovering a dam or reservoir badge fans its instruments out below it, since the tooltip sits above: each is a small station triangle (28px) in its own level colour, set on a faded donut band (32px wide, round ends, at least 150° of arc so it reads as half a donut with a clear ring round the badge; white at 72% on the light map, navy at 72% on the dark one, with a hairline edge in the other tone; no tethers, user: "ให้มีโดนัทพื้นหลัง จาง เลือกสีให้เหมาะสม เเล้วไม่ต้องมีเส้นเชื่อม"). They slide out from the centre on that arc (radius 52px, 58° apart; 46° from four; a full ring past five) while the band grows from 0.6x, 40ms apart, 0.38s ease-out, transform and opacity only. Hovering one shows its code, place on the dam, level and PGA on a dark label under it (level words in lighter tints there); a press opens the dam, as an instrument dot does when zoomed in. The fan stays while the pointer is on the badge or the fan, folds 280ms after it leaves both, and closes when the map moves. HTML marker (openFan in map-view.tsx, .fan in console.css).

**Event detail v5** (event-detail.tsx; user, 17 Dec 2026: "จัด Layout filter เเละ header ใหม่ ให้กินพื้นที่บรรทัดน้อยกว่านี้ / ให้เเสดงรายละเอียดทุกเหตุการณ์ แต่ให้โฟกัสในแต่ละเหตุการณ์ได้ / mockup ข้อมูลทำให้สมจริง เเตกต่างกันไปในแต่ละเหตุการณ์"; the switcher picked from three options).
- One event only (user, 21 Dec 2026: "เอาแถบบนสุดออก ... กล่องนี้แสดงเฉพาะเหตุการณ์นั้นๆที่กดเข้ามาจากแผนที่หรือว่าหน้าแรกเท่านั้นพอ"): the detail shows the event it was opened on, from the map or the list. The switcher strip, its filter pill, the event menu and the "ทั้งหมด" every-event view were removed; to see another event, close the detail and pick it.
- Every station, with a check box for the affected (user, 22 Dec 2026: "ให้สามารถดูเอ่อสถานีทั้งหมดได้แต่ว่าให้มีติ๊กเลือกเฉพาะอันที่ได้รับผลกระทบ", replacing the affected-only tabs of 21 Dec 2026): every tab opens on all stations. "เฉพาะที่ได้รับผลกระทบ", on the line that says "ได้รับผลกระทบ n จาก N", is off at first and is one setting shared by the four tabs; it narrows them to the instruments that recorded the event clearly (S/N 3 or more) and the dams one of them reached or the ICOLD radius covers. The count, the head figures and the Word/PDF report always keep to the affected. The rest are marked, never counted: a "สัญญาณอ่อน" tag and grey trace, dashed spectrum lines listed after a divider (offline stations have no spectrum), and in the tables a muted value with "ใกล้สัญญาณรบกวน". Affected dams lead the dam table. "พอดีช่วงสั่น" fits to the clear records when there are any. The map's brief shows the three nearest instruments with a record, weak ones included, so every event has three rows (user, 22 Dec 2026: "ตรวจสอบเหตุการณ์ทุกอันด้วยที่อยู่หน้าแรก"); offline ones are skipped there.
- The head is one card: identity (medallion, place, time, depth, coordinates, the fault's mechanism and strike, and an aftershock when there is one) with the five facts as compact figures in the same card instead of a second row of cards; ✕ floats on its corner.
- The record section keeps its tools in one row; the key, an ⓘ with the zoom help, and the station-group chips share one line (the chips scroll sideways when tight). A station label is two lines (code and dam, then distance and PGA; D5-95 in its title), with a 58px trace band.
- The simulated records differ by event (eventSource in ewim-record.ts, from the event id): strike and mechanism set the radiation pattern (which stations and which horizontal axis shake hardest; dip-slip events put more into the vertical); the stress drop sets frequency content and how impulsive a record is; daytime events carry more cultural noise at the dams; from M5.5 an aftershock arrives 38–93 s later; about one record in twelve has a telemetry gap of 2–9 s, hatched on the trace and tagged ขาดช่วง. PGA stays tied to the same attenuation as the map, so levels agree with the map and the brief.

**Record section v6** (user, 17 Dec 2026: "กราฟไม่เอา scroll mouse เพื่อซูมเเละคลิกซ้าย + ลาก ให้มีปุ่มกดซูมแต่ละอัน / Default เวลาแสดงกราฟ อยากให้รูปคลื่นดูชัดเเละสวยกว่านี้"). Zoom is by buttons only: no wheel, no drag, no double click. The toolbar zooms and pans the shared time axis. Per-row − / + / ⤢ buttons were tried and taken out for now (user, 17 Dec 2026: "เอาออกก่อน"). The axis can travel over the whole record (or the first 120 / 300 s); "พอดีช่วงสั่น" is only where the view starts, so shaking past it is reached by a slim scrollbar under the traces (10px, tinted track, thumb sized to the shown share), a sideways trackpad swipe or Shift + wheel, or ‹ ›; "รีเซ็ต" returns to the start window ("กราฟ เลื่อนดูกราฟที่หายไปไม่ได้"). Station labels v6 (18 Dec 2026: "จัด layout ใหม่ดีกว่า เห็นเหลือที่เยอะ เเต่ทุกอย่างเล็กเกิน", replacing a brief scrolling-name try): a 196px column (132px under 760px) with three lines centred in the 84px row: the code tag (13.5px) and PGA (15px bold, level colour); the whole dam name (13px, two lines at most); the distance (12px) sharing its line with any gap or weak-signal tag, so every row keeps one height. Station cards v7 (18 Dec 2026: "แสดงแบบนี้ โดยจัด layout ใส่ card ใส่สีให้ดูดี", after the earlier EWIM label: code, angular distance, distance, PGA, weak signal ⓘ): a 212px column (140px under 760px); each label is a card inset 6px in its row, radius 11, a 22% level-colour border and a soft tint, no coloured left edge ("ไม่เอาขอบสี"); line 1 the code tag on the surface and a small PGA caption with the value (15px bold, level colour; under 0.0001 g reads "< 0.0001 g"; "ออฟไลน์" when offline); line 2 the dam name (13px 600, one line, full name in the title); line 3 "9.8° · 1087 กม." with the gap chip and a grey "สัญญาณอ่อน ⓘ" chip (focusable, S/N in the title), which drop to their own line only when a four-figure distance leaves no room. The default window is "พอดีช่วงสั่น": from 4 s before the first P to 6 s after strong shaking ends (the last sample above 20% of the peak) at the nearest stations (within 1.6× the nearest distance, at least 60 km), so near traces span the width instead of a sliver of 120 s. Rows are 84px with 8px of air above and below the trace; the line is 1.25px.

**Dam and station panel colour** (SitePanel; user, 17 Dec 2026: "เพิ่มสีสันให้เด่นกว่านี้ ตอนนี้ดูจางไปหมด โดยไม่ให้มีสีพื้นหลังใหญ่ๆ"). Colour sits in small solid pieces, never in a tinted area: level chips filled in their level colour (white text, dark grey on the watch yellow, no glyph), fact values and instrument codes in RID blue, each reading in its level ink, the picked reading large (20px) beside the ICOLD heading, the ICOLD bar in full-strength zones with a navy needle cased in white, and one colour per waveform axis (Z RID blue, N–S teal #0e8a7d, E–W violet #7a3fb8). The "สถานะรวม" row lost its pale level wash for a hairline. On the dark map the card headings take the dark theme's colour (they had kept the light theme's navy text fill).

**Mouse hint** (MapHint in console.tsx; user, 17 Dec 2026: "ถ้าไม่กดอะไร ให้หายไปพร้อมสัญลักษณ์ เพิ่มไอคอนเมนูไว้บนปุ่ม Fullscreen"). The hint shown on landing leaves together with the symbol key: when the key docks into its button, the hint shrinks and flies into its own button, a mouse icon in the map controls just above Fullscreen (the same 560ms fly-in as the key, then the button gives a small bump). A wheel, a right-drag, a touch, its ✕ or the 12s fallback fold it the same way. The mouse button brings it back out of itself (440ms); reduced motion only fades. Asked for from the button with an event brief up, the hint shows anyway, lifted 14px above the brief and over the floating panes (z 45; user: "แนะนำใช้เมาส์ โดยรายละเอียดทับ"); the landing hint still steps aside for any panel, and nothing shows over the full event detail. On desktop it is a large band (44×62px mice, 17px headings; user: "ให้แนะนำใหญ่กว่านี้"), the foot of the map being its alone since the symbol key moved up: the key now opens level with the top of the right-hand pane (or of the right rail when no pane is open), left of it ("สัญลักษณ์เลื่อนขึ้นบน ... จัด layout ให้ดูดี สมดุล"). The key is as wide as its longest name (236–300px; "ความกว้างน้อยกว่านี้"), every name on one line, the earthquake row breaking into name and note; every row is 36px, each badge in the same 34×32 box centred on the badge ("เว้นระยะห่างระหว่างบรรทัดให้สมดุล"); its badges are the map's own canvas images (symbolImageUrl in site-icons.ts: raised, shaded, glossed, with the contact shadow; "สัญลักษณ์ให้เหมือนในแผนที่ด้วย เป็น 3D"), and each group, the earthquake and the instruments, sits in its own card ("ใส่ card ครอบ แผ่นดินไหว เเละเครื่องวัดด้วย"). The key now stands 10s before it docks, up from 4.5s (user, 21 Dec 2026: "เพิ่มเวลา popup สัญลักษณ์"); hover still holds it.

Each symbol is a raised 3D badge that always faces the viewer: lit from the top (gradient, gloss, a bevel lip, a glyph with a cast shadow), with a soft contact shadow just under it. No pole or stick under the badge.

Past zoom 10.5 the badges give way to the individual instrument dots.

Every quake on the map wears the neutral target above (it replaced the magnitude-coloured dots and seismogram badges on 17 Dec 2026). Hovering any quake names it as แผ่นดินไหว with its magnitude, place, time and depth; a click selects it.

The selected epicentre sends out seismic waves: three solid rings in the event's magnitude colour that spread from the badge and fade, one every ~0.9 s (still rings under reduced motion). The ICOLD radius is a quiet solid line; no dashed rings anywhere. Badges never stack: site badges collide and the worst ICOLD level keeps its spot (the rest appear as you zoom in), the epicentre badge clears the space around itself, and the selected quake drops its plain dot so only the badge marks it.

The เกณฑ์ panel's legend draws the same silhouettes. Selecting an event frames its ICOLD radius and grows the ring over 1.1s; under reduced motion the camera jumps and the ring appears at full size.

### Console do's and don'ts
- **Do** keep the composition: events on the left, instrument status along the bottom, tools on the right, the map behind everything.
- **Do** give every on-map object a non-pointer path: search, the status tiles, the top-five list, the event cards, the timeline and the table sheet.
- **Do** keep the simulated-data badge visible on every console view (the navbar pill; on phones the event band still marks its source as จำลอง).
- **Don't** make the panes or cards dark: the theme switch changes the map only. Status and magnitude keep their data colours.
- **Don't** give the navbar a solid bar or a looping indicator.
- **Don't** box content inside a pane, or introduce a radius outside the scale above.

### Panels v5 (13 Dec 2026)

- **Cards** in both floating panels are a darker grey (`#dde2e8`) with a 1px line on all four edges and a soft two-layer shadow. The header, body and cards share one 12px edge inset; cards sit 10px apart.
- **No text straight on grey.** Lists, legends, keys, switches and the selected-event card sit on white inner cards (10px radius, hairline border), so text never sinks into the grey.
- **Headings** (panel titles and card titles) are plain dark blue `#0b3a70`, no outline or shadow (the white outline was dropped with the brown, 13 Dec 2026).
- **List mode:** the event list scrolls inside its own card, so the card's rounded bottom edge stays in view.
- **Motion:** cards rise in (8px, 380ms, ease-out-expo) one after another when a panel opens or its view changes; the first ten list rows follow with a 25ms stagger. Rows lift 1px on hover. Everything is off under `prefers-reduced-motion`.
- The range chips are UI, not seismic data, so they stay blue.

### Left menu v6 (13 Dec 2026)

- The left side mirrors the right: a **rail of two tiles** (`.rail-left`: เหตุการณ์, เครื่องวัด; same `.rtile` as the right rail). Pressing the open tile again closes its view. On phones both views start closed.
- **เหตุการณ์** opens a floating stack (`.lstack`) with no panel behind it: a white-glass title card (count, latest, "ทั้งหมด"), then one white card per event (`.qcard`), newest first, after old EWIM's event list. Each card has a magnitude tile (64px, magnitude colour), the place and time-ago, the Thai date and time, depth and coordinates, and an ICOLD tag from M4. The selected event has a blue ring. Picking a card (or a quake on the map) opens the detail card in the same stack, with the "รายการเหตุการณ์" back pill.
- **เครื่องวัด** opens the same stack with instrument status cards (`.gcard`): a total card, then one card per ICOLD level with instrument and site counts. A level card hides or shows that level on the map; a hidden level greys out and reads "ซ่อนอยู่".
- **Motion:** cards slide in from the left (18px, 420ms, ease-out-expo), each 40ms after the one above (up to 12). On hover a card keeps its size (a width change would jolt the gliding place name); only its edge turns blue and its shadow deepens. Off under reduced motion.
- No filters for now (range stays 30 days, all magnitudes); they come back later.
- A dam's detail still opens in the old panel (`.evcol--site`), beside the left rail.

### Left column v9 (13 Dec 2026)

- The left side is one flow column (`.lcol`): the tab bar (เหตุการณ์ / เครื่องวัด) at the top, then the title card, the filter, then the cards. Nothing is positioned on its own, so parts cannot overlap. It ends above the bottom-left map controls.
- **Filter** replaces "ทั้งหมด": a "ตัวกรอง" pill in the title card (an amber dot when a filter is on) drops open a white card with two segmented controls, ช่วงเวลา (24 ชม. / 7 วัน / 30 วัน) and ขนาดขั้นต่ำ (ทุกขนาด / M 2+ / M 3+ / M 4+, each with its magnitude dot), and a footer with the count shown and "ล้างตัวกรอง". It opens by animating its grid row height.
- **Event cards** list the biggest magnitude first (ties: newest first). The magnitude is a 98px medallion on the right (a white ring, a magnitude-colour sphere with a highlight and a coloured glow), slightly taller than the card so it breaks the card's top and bottom edges. No pulse ring or halo, selected or not (user, 22 Dec 2026). On hover the medallion grows a little and tilts.
- Cards slide out from beyond the screen's left edge, one after another.

### Event card v10 (13 Dec 2026)

- **Three lines, fixed height (78px):** place / Thai date and time · time-ago / depth plus either the ICOLD tag (M 4+) or the coordinates. Each line ends in an ellipsis rather than wrapping.
- **Medallion on the edge:** the 92px magnitude circle is centred on the card's right edge, half outside the card and taller than it.
- **Select, then open:** the first press (or picking the quake on the map) selects the card. It stretches about 60px further out over the map (550ms ease-out-expo), its medallion springs up 10% with a soft halo, and a "รายละเอียด ›" link slides in. A second press opens the detail card. Picking on the map scrolls the card into view.
- The list's scroll box reaches 100px past the column so the stretched card is not clipped. Only the cards catch the pointer there, so the map stays clickable around them.

### Map priority (user, 13 Dec 2026)

- **Symbols before faults.** Fault lines are context: zoomed out (z5) they are thinner and at half strength, reaching full strength by z8. Layer order, bottom to top: faults, quake dots, quake badges, dam and station symbols, the selected epicentre.
- **Severity first.** Quake dots and badges draw larger magnitudes on top. Station dots draw alarm over watch over normal over offline. When dam badges collide zoomed out, the worst ICOLD level keeps its spot and green gives way, across the whole map: each level is its own symbol layer (alarm above watch above normal and offline), because a sort key only orders badges inside one tile. Badges of the same level can still hide each other where they sit on top of one another. Quake badges and the epicentre never push a dam symbol out.
- **A picked symbol rises on blue light** (user, 13 Dec 2026; no ring). The picked dam badge (or, zoomed in, its instrument dots) lifts 40px (dots 42px; 26/28 until 21 Dec 2026) off the map with a small overshoot, then floats gently. Under it an upright cone of blue light (user, 15 Dec 2026: "กรวยหงาย") rises from a bright spot on a soft blue glow and opens up to the symbol, which sits in the rim of its mouth; thin edges draw the funnel. Each theme has its own blues: deeper and saturated on the light map, brighter on the dark one. Since 21 Dec 2026 the light is a hologram beam (user: "แสงโฮโลแกรม มีแอนิเมชันขึ้นมาสวยๆเด่นๆ", colours "เหมาะกับสิ่งแวดล้อมรอบ"): a soft halo, a hollow shell of light with glowing walls and a narrow core, fine interlace rows drifting up, motes rising (no climbing scan bands: tried, and taken out the same day, "แสงวิ่งขึ้นมันดูแปลกๆ"), an emitter disc on the ground that sends out a ring every 1.6 s, and two sparks running round the rim of the mouth. On pick it projects up from the ground with a bright leading edge (0.7 s) as the symbol rises. Its colour stands apart from the map (user, same day: "ไม่ได้สีเหมือนกันกับแผนที่ ... ไม่ให้มันกลืนไปกับแผนที่"): the map is all cool (water, navy sea, slate and grey land, blue outlines, green and teal faults) and its warm hues are taken (magnitudes, the status red), so the beam is hot magenta cooling to violet at the mouth around a near-white core, with a magenta ground spot. Light map: brown instead (user, same day: "ธีมสว่าง ... เปลี่ยนสีกรวยเป็นสีน้ำตาล"), copper off the ground deepening to earth brown at the mouth, with a copper ground spot; dark map: back to bright cyan with near-white motes (user, same day: "มืดก็เป็นสีฟ้าเหมือนเดิม"), so the magenta is gone from both. It is a MapLibre image that redraws itself (~30 fps) only while shown (map-view.tsx drawBeam/selBeam); reduced motion draws it once, whole. The risen badge has no contact shadow, so no shadow floats up and down with it (user, 21 Dec 2026: "เงาของสัญลักษณ์ที่มันลอยขึ้นลงอยู่เอาออกด้วย"; its own *-lift images in site-icons.ts). The picked feature leaves its normal layer while risen, so it is never drawn twice; the risen copy keeps the tooltip and click. Reduced motion shows the risen state without movement.
- **Hover goes to the symbol.** The fault hit band is 8px, and a fault tooltip only shows when no symbol is under the pointer. The tooltip itself never takes the pointer, so a symbol under it stays clickable.
- **Province borders read clearly** (user, 13 Dec 2026): #5a6570, 0.7 → 1.9px and 0.5 → 0.9 opacity from z4 to z10. From z5, the province under the pointer gets an RID blue outline (2 → 3.2px) and a 9% blue wash; it clears when the pointer leaves Thailand.
- **Neighbours' province lines** (user, 13 Dec 2026): solid light grey #c3cad2 on the dark outside shade, 0.7 → 1.6px, fading in from z4 to 0.6 by z4.6 and 0.85 by z10. They stay thinner than the country borders and have no hover.

### Event card v11 (13 Dec 2026)

- No ICOLD tag on the list card (the detail card still covers ICOLD). Lines: place (15.5px bold) / Thai date and time / two quiet grey tags: depth (down-arrow icon) and time-ago (clock icon).
- Height 86px; medallion 96px on the right edge. The card warms toward the medallion with a faint wash of the magnitude colour (18%, 28% when selected).
- A place name that does not fit glides left to show the rest, pauses, and glides back (`Marquee`, speed by overflow length), with a soft fade at the right edge. Under reduced motion it ends in "…" instead.
- Phones: no "รายละเอียด" link and no tag icons, so the text keeps its room; the filter button is 44px tall.
- Cards and medallions hold on a light, zoomed-in map: the cards have a darker hairline and a two-layer shadow, and each medallion has a dark 1.5px outer ring. The tab bar and title card get the same edge.
- **Colour without fills (v12):** the date line is RID blue (600 weight). The tags have no fill, only a hairline outline, and each icon has its own colour: depth in deep teal `#0f766e`, time-ago in slate, or green (text `#166a32`) when the event is under 24 hours old. The selected card's place name turns blue.
- **Relief everywhere** (user, 13 Dec 2026): the hillshade sits over the water shade and the slate land, so the neighbours show their mountains the way Thailand does (the sea picks up a faint seafloor texture but stays navy). Order: basemap, water shade, land, hillshade, shaking field, borders, names, markers.

### Right rail v2 (13 Dec 2026)

- The three tool tiles (แผนที่ / แสดงผลแผนที่ / เกณฑ์) sit in one white-glass dock (5px padding, 20px radius, the same edge and shadow as the left tab bar). At rest a tile is transparent: its icon sits in a soft blue disc over a slate label. Hover tints the tile blue-soft and lifts the disc a touch. The open tool fills blue with a white icon on a translucent disc.
- Changing any event filter replays the list's entrance (the list is keyed on the filter) and scrolls it back to the top.

### Event detail (user, 13 Dec 2026)

Sources: poc-fdsn (KB "EWIM: PoC FDSN ในเบราว์เซอร์") and the event page of ewim-admin-web. All values are simulated (src/lib/ewim-record.ts).

**Opening and placement**
- The panel opens on a second press of the selected event card, or by picking the selected epicentre on the map.
- It is a wide pane over the map: min(62vw, 1120px), from the left edge down to 24px above the bottom.
- The map frames the event on the right. The tool panel, stats bar and zoom buttons step aside, and the left column goes inert.
- Esc or the close button closes it.

**Scrolling**
- The whole pane scrolls as one. The tab bar pins at the top, so the event band and the facts scroll away and the tables and records get the full height.

**Sections 1 to 7**

1. **Event band.** On the RID blue hero, with no fill on the meta:
   - the magnitude medallion
   - place, date and time-ago
   - meta: depth, epicentre, magnitude type (ML/Mw), source, event id (monospace) and last update
2. **Facts.** One white strip of five, split by 1px hairlines:
   - ICOLD radius
   - dams in radius out of dams assessed
   - เฝ้าระวัง count
   - เตือนภัย count
   - top dam PGA, with a link that opens that dam
3. **ผลรายเขื่อน.** Columns: dam, distance, radius, in-radius tag, PGA (5 decimals, with a level bar), level chip, instruments reporting, criteria set, computed time. A "เฉพาะในรัศมีหรือเกินเกณฑ์" checkbox filters the rows.
4. **PGA รายสถานี.** Columns: X (E), Y (N), Z, the larger horizontal, level, note (S/N, or ใกล้สัญญาณรบกวน below 3), review state. It can be sorted nearest first or by PGA.
5. **ภาพคลื่น.** A record section, nearest first, with each row scaled to itself.
   - Controls: Z/N/E switch, a display filter (none, 0.1–8 Hz, 1–5 Hz), and a time window (120 s, 300 s by default, all). The group chips (dams or each network) went with the network stations on 22 Dec 2026.
   - Markers: an origin line ("เกิดเหตุ" labelled on the first row only), predicted P in seismic blue and S in amber, PGA as a dashed purple line, and a pale blue D5-95 band whose tooltip gives the duration.
   - Weak stations draw in grey with a "สัญญาณอ่อน" tag. Offline stations read "ไม่มีข้อมูล".
6. **สเปกตรัม.**
   - Response spectrum: a full-width log-log chart of Sa (5% damping, 50 periods from 0.05 to 10 s) for the chosen station, with values marked at 0.2 and 1.0 s and a crosshair readout. Under it, a table of PGA, PGV, D5-95, Sa 0.2 and Sa 1.0. A row picks the station.
   - อัตราขยายของพื้นที่: a station and reference pair. The default is crest against base in the most shaken dam that has both, as the KB requires. Under the pair: ratios of PGA, Sa 0.2 and Sa 1.0 plus the pair's spacing, and a ratio chart on an octave scale with a dashed line at 1.
7. **Tools.** In the tab bar: the PGA definition (larger horizontal, or an RotD50 estimate), which changes every figure, and ส่งออก CSV for the current tab. Spectrum export includes Sa at all 50 periods. Files have a UTF-8 BOM so Excel reads the Thai.

**Footer**
- The provenance line: simulated data, ICOLD 1988, the PGA window, and P/S times predicted from a simple velocity model close to IASP91.

### Map popup v2 (13 Dec 2026)

- The hover popup is a white card that holds on white land: a dark hairline, a white halo ring and a two-layer shadow. Its tip has the same edge.
- The popup opens beside the symbol it describes, never over it (user, 13 Dec 2026): its offset on each side is worked out from that symbol's drawn box at the current zoom (dam pins with their pole, quake badges, station dots), with a 6px gap.
- Badge images are 36px wide (the 32px badge plus 2px for its shadow) with no icon padding, because MapLibre hides a symbol whose whole image box touches a placed one (user, 14 Dec 2026: badges vanished zoomed out with a clear gap between them). The tooltip hit test tries every symbol under the pointer and counts only the visible badge; badges have no pole while poles are off. While statuses are filtered (status bar or layers panel) the map adds up to the status bar: every badge of the shown statuses is drawn even where it touches another, a badge takes the worst level of its shown instruments (not the foundation judgement), and a badge standing for 2–9 instruments carries a small navy number disc on its top-right corner. Demo stations sit at least ~9 km from any other site (user, 14 Dec 2026).
- Hover work runs at most once per frame on the latest pointer position (symbol and fault lookup, and the province highlight), so moving the mouse over the map does not stutter.
- Left badge by kind: a magnitude disc (magnitude colour, dark ring) for quakes; an ICOLD level dot for dams, stations and instruments; a short fault-colour bar for faults. Then the title (14px bold), a blue second line (date or type), and a third line where the level word takes its status colour.
- Clickable things end in a blue-soft hint row: "กดเพื่อดูเหตุการณ์นี้ ›" or "กดเพื่อดูรายละเอียดเขื่อน ›". It fades in over 180ms (off under reduced motion).

**Event detail v2 (user, 13 Dec 2026)**

- **Tabs.** ภาพคลื่น is the first tab and the default. Arrow keys, Home and End move between tabs.
  - v2 (user, 21 Dec 2026: "อย่าใส่พื้นหลังที่ใหญ่ ... เพิ่มให้มันมีสีสันหน่อย"): no filled pill or blue block. The strip sits on a 1px hairline; each tab is a 26px icon disc plus its label. Each tab has its own colour, taken from what it shows: ภาพคลื่น seismic blue (the trace), ผลรายเขื่อน magnitude amber (`--c-m3`, darkened in light), PGA รายสถานี the PGA mark's magenta (`--rs-pga`), สเปกตรัม the P mark's green (`--rs-p`). At rest the disc is a 14% tint with the icon in colour. The picked tab fills its disc (white glyph in light, dark glyph in dark), sets the label bold ink, and sits on a 3px underline in its colour. Hover shows the underline at 35%. Labels stay ink, never coloured, so they hold 4.5:1. Dark uses `--c-m3` for the dams tab, not `--c-m2`, which reads as the เฝ้าระวัง yellow. On a phone the strip scrolls and its right edge fades.
- **Tables v2 (ผลรายเขื่อน and PGA รายสถานี; user, 21 Dec 2026: "ปรับในตารางต่อเลยทั้งสองแท็บ").** No tinted blocks. The head row takes the card's own surface over a 1.5px blue-tinted rule, not a grey band. The level is its glyph plus the word in the level's text colour, with no pill. "ในรัศมี" is a blue ring and blue word, and "นอกรัศมี" is muted words. PGA cells carry a 56px log-scale bar in the level's fill with a tick at 0.02 g (ICOLD watch), then the figure in bold and a quiet "g". Head-row keys carry a dot in the column's colour: PGA magenta (`--rs-pga`), and on the station table X (E) violet, Y (N) teal and Z blue, the dam pane's axis colours. The station sort switch is the shared segmented control (`.evd__seg`: `--c-seg` track, active option filled RID blue), the same as the แกน switch on the wave tab, and opens on "PGA มากสุดก่อน" (user, 22 Dec 2026). "ใกล้สัญญาณรบกวน" is watch-coloured words with a dotted underline. คำนวณเมื่อ is muted. The ชุดเกณฑ์ column was removed (user, 22 Dec 2026: "เอาชุดเกณฑ์ตัวนี้ออกไปเลย"); the foot line already names ICOLD 1988. The remaining dam columns fit the pane: 6px cell gaps, a 40px bar, and long dam names break onto two lines inside their chip.
  - v3, same day ("ชื่อเขื่อน ชื่อเซ็นเซอร์ มันมีพื้นหลังไฮไลท์", "ลองใส่การ์ดแยกข้อมูลแล้วก็แยกสี", "หัวตารางทำให้มันดูดีกว่านี้"): each row is its own light card (hairline, 10px corners, 6px apart). Identities carry small tinted chips by kind: dam name amber, station code PGA magenta, the dam's best sensor code seismic blue, the station's S/N teal. Names stay ink. The head row is a slim rounded strip in solid light blue (blue 9% over the surface, 13% in dark) with bold water-blue labels on one line.
  - The dam name chip takes the dam's ICOLD level ("ผลรายเขื่อน ให้เปลี่ยนเป็นสีตามเกณฑ์"): status fill at 13% (22% for เฝ้าระวัง, whose yellow is pale) with a hairline in the same fill; the name stays ink and the ระดับ column still carries glyph and word. The station code chip follows the station's level the same way ("PGA และสถานีเหมือนกัน").
- **Head.** There is no colour band. The head and the facts strip form one white card.
  - Top: the medallion (dark 1.5px ring with a halo in the magnitude colour), the place, the date in RID blue, a time-ago pill, and depth and epicentre tags.
  - Under a hairline: magnitude type, source, event id and last update, in a four-column row.
  - The close button is a grey circle.
- **Head v3 (user, 14 Dec 2026), replaces the two bullets above.** About half the old height, flat white, no colour wash and no tinted tiles.
  - Top row: a 56px medallion, the place in blue, then one meta line (date, time-ago pill, depth, epicentre). Magnitude type, source, event id and last update are dropped.
  - Under a hairline, the five facts in one strip split by 1px hairlines, label over value: ICOLD radius, dams in radius as "n / assessed", เฝ้าระวัง, เตือนภัย, top dam PGA with the dam link on the same line. Counts are blue; non-zero status counts take the status ink; zero reads grey. Below 860px the strip wraps to two columns.
- **Wave marks v3 (user, 14 Dec 2026).** The trace is a muted seismic blue; P is green, S is orange-red, PGA is a magenta dashed line. P and S tags sit in a strip above the trace and PGA (and "เกิดเหตุ") in a strip below it, so no tag sits on the wave. Tags are solid with white text and no glow. PGA is marked on every axis; off its own axis the tag names the axis ("PGA·E").
- **Dropdowns.** Native selects are replaced by our own listbox (`Dropdown`).
  - Button: grey label, value in blue, a chevron that turns over.
  - List: white, 12px radius, a check on the chosen option and a grey hint line under each option.
  - Keyboard: arrows, Home, End, Enter and Esc.
- **Scrollbars.** Slim rounded thumbs in grey-blue, turning blue on hover, kept clear of the pane's rounded corners. Firefox falls back to a thin scrollbar.
- **Wave motion.** Each trace is drawn in from left to right, nearest station first, with a 45ms step between rows. The P, S, PGA and D5-95 marks fade in as the pen passes. It replays when the axis, filter or window change. It runs on the compositor (a white cover that shrinks with scaleX), and reduced motion turns it off.
- **Spectrum colour.**
  - Period bands behind the chart: short (blue tint), mid (teal tint) and long (lilac tint).
  - A blue area fill under the curve, and dotted Ss/S1 lines at 0.2 s and 1.0 s.
  - Under the plot, a strip coloured on the same shaking scale as the map's heatmap (blue when not felt, light blue, green at 0.008 g, yellow at 0.02 g, orange, red at 0.2 g). The table's Sa cells carry swatches on the same scale.
  - The ratio chart tints amplification warm above 1 and reduction cool below.
- **Loading.** The pane and head paint first and the records follow a frame later. The facts hold their places with grey bars, and the body says it is computing.
- **Data.** Stations more than 250 km away are generated at 10 Hz.
- **Keyboard and touch (audit follow-up).**
  - Tab and Shift+Tab stay inside the open pane.
  - Closing the pane, with the close button or Esc, returns focus to the event card. Closing it by opening a dam keeps focus in the dam panel.
  - Each record row's label shows the D5-95 duration as text, not in a tooltip.
  - On touch screens, every pane control is at least 44px.
- **CSS.** The pane's styles are now one block in `console.css`, headed "Event detail pane". It holds the base rules first, then `@supports`, then max-width queries from widest to narrowest, with reduced motion last.
- While the pointer is on another card, the open card eases back to the normal width, its medallion settles and its "รายละเอียด" link hides; the card under the pointer lifts its medallion a little. It stretches out again when the pointer leaves (pointer devices only).
- **Head v4 (user, 13 Dec 2026): separate cards, colour without fills.**
  - The head is its own white card.
  - Provenance (magnitude type, source, event id, last update) sits below it as four small outlined cards. Each card has a 28px icon ring in its own hue: blue, teal, indigo or sky. On phones the rings are dropped.
  - The impact facts are five separate outlined cards. Each card has:
    - its own icon ring: blue for the radius, teal for dams in the radius, amber for watch, red for alarm, indigo for the top dam PGA;
    - the figure in the same hue, turning grey when a count is zero;
    - one qualifier line beneath: the radius basis, the assessed total, the PGA range, or the dam as a link.
  - The PGA figure carries a swatch on the map's shaking scale.
  - Colour only ever appears as rings, figures and swatches, never as a background fill.

### Status focus v2 (13 Dec 2026)

- Pressing a status in the bottom bar shows that status alone: events, the shaking field, fault lines and the ICOLD ring step off the map, and the camera frames every instrument of that status (flat, north up, 70px margin).
- No pulse rings. The map dims (navy wash at 32%), and each point sits on a solid plate in its status colour with a white rim, over a soft glow of the same colour. Plate and glow grow in over 600ms (static under reduced motion). Pressing the status again brings everything back and returns to the selected event.

### Event list head v2 (13 Dec 2026)

- No head card and no title line on screen (the title stays for screen readers). Only the filter button remains: a white pill (42px tall, dark hairline, two-layer shadow) floating on the column's left line, flush with the tab bar and the cards. The medallions keep the right side to themselves. Its filter panel still opens beside the column.
- v3: the filter button is a small floating pill (34px tall, 16px icon, 13px label) with no strip behind it, and a 44px hit area kept round it. The column steps tab bar, 12px, button, 12px, first card. It fills blue while its panel is open or a filter is on.
- Hover v2: the card under the pointer now slides out to the right as far as the open card does, while the open card eases back. A closed card's text block keeps its resting width (container units off the list row), so the card grows into empty space and the scrolling place name never restarts mid-glide.

### Performance rules (13 Dec 2026)

- No backdrop blur on anything over the map. The map redraws continuously (ripples, waves, 3D terrain on a globe), and each blur was recomputed on every one of those frames. Panes carry their contrast with opacity instead (white panes 93%, steel panes 96%).
- Map ripple and wave loops run at about 25 fps and hold still while the camera moves. The selected-site float runs at 30 fps after its first rise.
- Event-card text that scrolls is measured once its box stops changing (220ms after the last resize), never per frame of a width glide. Crossing the gap between cards does not pump the open card: it waits 200ms before stretching out again.
- 3D terrain switches on only from zoom 8 in (with its layer on). In the overview the relief is the hillshade; terrain there doubled every frame's drawing (render to texture, then drape). MSAA is off on the map canvas.
- Epicentre ripples and the selected event's waves are HTML markers (`.qrip`, `.qwave`) animated in CSS, not WebGL layer paint. The map draws only when the camera moves (measured: 0 draw calls in 4s while still, with 12 ripples and the waves running). The old `quake-ripple-*` and `quake-wave-*` layers stay in the style but stay transparent. Never drive a looping effect through `setPaintProperty` again.

### Event list hover v3 (14 Dec 2026)

Cards never change `width` on hover any more: a width transition re-lays-out and repaints on the main thread every frame and stuttered whenever the map or React was busy ("กระตุกตอนยืดหด รายการ"). The hovered card slides right with `translateX(32px)` and the open card eases to `scale(.94)` from its left edge; widths stay at their resting values. Hover motion in the list is transform-only from here on.

**Close in the head** (21 Dec 2026, with the strip gone): the 34px close disc sits at the head card's right edge, centred on its height, with the same look and motion as before (it pops in, fills navy on hover); the head reserves 56px on the right for it, so facts that wrap to a second line never run under it. It takes focus when the detail opens. (From 18 to 21 Dec 2026 it ended the event strip in the pane's top-right corner.)

**Head shows every fact** (user, 18 Dec 2026, chose "หัวเห็นข้อมูลครบ" over the earlier one-line trim): the source line under the place (time, depth, coordinates, fault, aftershock) may take a second line, breaking only between facts; each fact opens with its dot in a 14px slot and the line is pulled 14px left under a clip-path, so no line starts with a dot. The five figures sit 7px apart each side so the place name fits. The head is 77px when the source line wraps, 62px when it does not.

**Strong-shaking band** (user, 18 Dec 2026, picked "แถบพื้นหลังสีเข้ม" as unexplained): the D5-95 shade is now a faint seismic wash with a bracket along the foot of each row, named "ช่วงสั่นแรง" once at the far end of the top row (the PGA tag sits near its start) and in the key, whose title explains D5-95. The weak-signal rows draw the bracket in grey. Later the same day (voice, checked against poc-fdsn: "ครอบคลุม S และเกือบถึง P") the band became the D5-95 of the axis on screen, not of the PGA axis: Arias intensity from a second before P with the pre-event noise power taken off each sample. On Z it starts just after P; on a horizontal, between P and S (radial) or at S (transverse). The horizontal P coda was raised a little so it is never absent. Its name sits at the band's start unless the PGA tag is in the first 30% of it, then at the end.

**Origin on the time scale** (user, 21 Dec 2026: "ย้ายเกิดเหตุลงมาไว้ที่สเกลบาร์"): "เกิดเหตุ" left the top row and sits on the time scale as a small grey pill 14px after its 0, tied to the origin line by a 6px tick; past 86% of the width it flips to the left of the 0. The origin line through the rows stays, unlabelled.

**Event report, Word and PDF** (event-report.ts; user, 21 Dec 2026: "ปุ่ม Word และ PDF ... ลองให้ทำรีพอร์ตออกมา ประมาณนี้", on RID's earthquake_report.pdf, then "ใส่สรุปรายละเอียดให้มันดูดีกว่านี้หน่อย ... ให้มันดูเป็นทางการหน่อย"). The two buttons in the event detail export one A4 report for the event that is open, in the shape of a Thai government report: the department's letterhead (logo, กรมชลประทาน, the system name, a report number EWIM 2569/MMDD-HHMM from the event's Bangkok time, the issue time), a "ข้อมูลจำลอง" band under it and in every page's footer, the title, then six numbered sections: 1 the verdict for the dams (the worst level in a framed line) with six summary figures; 2 the event facts; 3 the narrative in the old report's own sentences ("ตามที่ได้เกิดเหตุการณ์แผ่นดินไหวบริเวณพื้นที่ ...", "ไม่พบเขื่อนในรัศมีที่อาจจะได้รับผลกระทบ ...") with the PGA result added; 4 a map figure; 5 the dams table (the detail's affected dams, in-radius rows tinted); 6 the ICOLD radius and PGA level tables; then a signature block. The map is SVG drawn from the site's own geodata (land, borders, faults, Thai place names), framed on the ICOLD circle and the dams that matter, the key in the emptier right-hand corner, so it needs no tiles. PDF prints the report from a hidden frame (browser Save as PDF, vector text, file named after the event); Word is a real .docx (docx package) in Leelawadee UI, because TH Sarabun New is missing on many machines and Word then mixed two substitute faces in a line.

**Event brief width, symbol key size, mouse hint timing** (user, 21 Dec 2026). With no right-hand pane open the event brief is a little wider than before (up to 940px, was 840px at 1600px) and centred in the free map between the event list's discs and the map controls, so the gaps either side match ("เพิ่มความยาว ... ช่องว่างสมดุลซ้ายขวา", then "เพิ่มจากก่อนหน้านิดเดียวพอ"). The symbol key is about a quarter larger (names 16.5px, notes 14.5px, title 17px, 46px rows, 44px badges; "ขยาย ... ป๊อปอัพให้ใหญ่กว่านี้หน่อย อ่านไม่ค่อยชัด"); beside the button alone it stands on the controls' foot so it never runs off a short screen. The mouse hint keeps its own time: 5s with the symbol key's draining bar along its foot (hover holds it), then it folds into its button; it no longer leaves together with the symbol key ("ให้ 5 วิพอ แล้วก็ซ่อนเข้าไป ไม่ต้องไปพร้อมกับเกณฑ์กับสัญลักษณ์บนแผนที่", "ให้มีหลอดข้างใต้โหลด 5 วิ").

**One centre line for the capsule and the brief** (user, 21 Dec 2026: "กล่องรายละเอียดด้านล่าง ... เยื้องกับแถบสเตตัสเครื่องวัดข้างบน ... ให้อยู่กึ่งกลางของกันและกัน", "ถ้าเปิดเมนูมามันก็จะเบี้ยวอีก", then "แท็บข้างบน พอเลื่อนแล้วมันดูแปลกๆ ให้ฟิกไว้ตรงกลางเหมือนเดิม" and "ลองปรับให้แบบนี้เลย"). The navbar capsule stays 40px right of the middle of the screen ("ทั้งคู่ขยับขวาอีกนิดนึง") whether the right-hand pane is open or not (stopping short of the logo and theme switch on narrow screens), and the brief centres on the same line. Its width is whatever room both sides of that line allow, 20px clear of the event column and of the pane or the map controls, up to 940px and at least 560px (--eb-axis, --eb-half); opening the pane shrinks it evenly from both sides so it stays under the capsule and clear of the pane.
**Filter open: the brief steps right** (user, 22 Dec 2026: "เวลาเปิดกดฟิลเตอร์ข้างบน ... ให้กล่องรายละเอียดอันนี้หลบไปทางขวา", "ถ้ามีเมนูขวาเปิดอยู่ก็ให้หลบย่อขึ้นไปข้างบน"). While the event list's filter popover is open the brief leaves the centre line and slides 20px clear of the popover, up to the map controls (--eb-fl, --eb-fw; up to 940px, at least 560px). An open right-hand pane it runs in under ends above it and scrolls inside (data-filter-clash). Both go back when the popover closes. A press in the brief or that pane leaves the popover open, so nothing moves away from under the pointer. Below about 1420px wide there is no room for 560px beside the popover, so the popover covers the brief's left edge.

**Spectrum tab, one line per station** (SpecChart in event-detail.tsx; user, 21 Dec 2026: "แสดงเฉพาะสถานีที่ได้รับผลกระทบ ... คนละสถานีจะเป็นกราฟคนละเส้น ลองดูตัวอย่างใน FDSN ... แสดงผลใหญ่ไปหน่อย"). After poc-fdsn's response-spectrum view: every affected station (the same set as the other tabs) is a quiet ink line on one compact chart (760×236, was 300 tall with a single station and a table beside it); the line under the pointer, or picked with the arrow keys, turns RID blue with dots at 0.2 and 1 s and the head names the station with its distance and Sa at those periods. Dashed lines at 0.2 and 1 s (Ss, S1), the band past 8 s shaded "คาบยาว เชื่อถือได้น้อย", "ความหน่วง 5%" at the axis end, and a linear / log switch for the Sa axis (linear by default, as in poc-fdsn). The per-station table and the shaking-colour strip under the old chart are gone from this tab.

**Event brief: origin, zoom and scroll** (user, 21 Dec 2026, on the M7.7 Myanmar brief: "ไม่เห็นมี ... เส้นเกิดเหตุ", "ทำให้เลื่อนดูได้เหมือนหน้ารายละเอียดทั้งหมด"). The brief's time axis always opens 3 s before the origin, so the origin line and its "เกิดเหตุ" label show for every event (a far event's window used to start just before its first P, at +60 s for the M7.7), and runs to the end of the last coda. It zooms and pans like the full detail's traces: a compact copy of its zoom group in the caption line (‹ − range + › รีเซ็ต, 28px buttons), a thin scrollbar under the axis while zoomed in, and a sideways swipe or Shift + wheel over the traces; traces are rebuilt for the window. The looping strip of v3 is gone (the waves have held still since v4). The place in the head takes up to two lines and the date line ends in "…" instead of gliding: a glide caught mid-way read as a cut-off name ("ระเทศเมียนมา").

**Event brief: origin line on every event** (user, 22 Dec 2026: "ปรับให้มีเส้นเหตุการณ์ทั้งหมด"). When the brief took over the detail's record section it also took its window, which starts just before the first P, so 12 of the 14 events lost the origin line. The brief's window opens 3 s before the origin again (RecordSection's `mini`); the detail still opens at the first P. On a narrow brief a time number that "เกิดเหตุ" would cover gives way to it, and the P tag moves left of its line where the S tag would cover it.

**Opening view on the capsule line** (user, 21 Dec 2026: "ให้แผนที่ประเทศไทยอยู่ตรงกลางๆพื้นที่ว่าง", then "ยังอยู่ขวาเยอะไป ... ให้อยู่ประมาณรูปตัวอย่าง" with a screenshot, and "กดรายละเอียดแล้วปิด ซูมออกเยอะไป เอาให้มันพอดี"). HOME is Thailand's own box widened evenly (94.24–108.74°E, 5.04–21.04°N). homeCamera() in map-view.tsx fits it to the open map at no tilt, then tilts it (30°, −6°), with the country's centre on the navbar capsule's line (40px right of the screen's middle) and 16px above the middle of the open map. The opening flight, "มุมมองรวมประเทศไทย" and closing an event all use it, so closing an event returns to exactly the opening view: it used to fit at the event's 50° tilt, and above a brief still on screen, which left Thailand smaller.

**Spectrum lines: six by default, coloured by distance, a station list** (user, 21 Dec 2026: "ทำไมเส้นมันเยอะจัง เขียนรายละเอียดข้างล่างด้วยว่ามีตัวไหนบ้าง", then "สีเด่นๆ เข้มๆ สวยๆ แต่ให้มันดูออกว่าเส้นไหนเป็นอันไหน", agreed: by distance, near warm, far cool). The chart opens on the six stations with the highest PGA. Lines on show spread over a deep warm-to-cool ramp in order of distance from the epicentre (#d01c3a red, #f0531f, #f29a00, #12a37a, #1f74e0, #5b34c9 indigo), keyed by a small ramp bar ("สีตามระยะจากศูนย์กลาง ใกล้ไปไกล"). Pointing at a line, or at its name, draws it thicker and fades the rest to 14%. Under the chart every affected station is listed in PGA order (swatch, code, dam, distance, Sa 0.2 s); a press shows or hides its line, and "6 อันดับแรก", "ทั้งหมด", "ซ่อนทั้งหมด" switch sets. The Sa axis fits the lines on show.

**Shorter event brief** (user, 22 Dec 2026: "ความสูงลดลงได้ไหม", "เหลือแค่ 2 อัน"). The brief at the foot of the map shows the two nearest instruments (was three); the camera and the side panes take its real height. The full detail keeps every station.

**The brief folds down** (user, 22 Dec 2026: "ให้สามารถกดแล้วพับลงไปด้านล่างได้ ... หาจุดที่มันเหมาะสมแล้วก็ใส่อนิเมตด้วย", then "เปลี่ยน text เป็นย่อกับขยายแทน"). A pull tab (92 by 26px, chevron and ย่อ / ขยาย) stands on the middle of the brief's top edge, the pane's own fill, away from the ✕ on the corner. Pressed, the box slides past the screen's bottom edge until only its title row shows (about 70px: magnitude, place, time, and รายละเอียดทั้งหมด where it fits on that row); the tab or a press anywhere on the strip brings it back. Tried and dropped: a second round button beside the ✕ (too easy to close the event by mistake) and a strip floating 24px up (an empty band under it). Motion is `translate` only, 420ms down and 500ms up on an exponential ease-out, and a press mid-way turns it round from where it is; under reduced motion it jumps and only the contents fade. Folding is not closing: the event stays selected, and the brief stays folded while other events are picked; closing the event resets it. The map's ground stays still on a fold, and the next event picked is framed in the taller map. The side panes and the narrow-screen event list follow the strip's height through --brief-h.

**Event list order** (user, 22 Dec 2026: "ตัวกรองเหตุการณ์ให้ default เป็นเหตุการณ์ล่าสุด"). The list opens newest first and ล้างตัวกรอง returns to it; largest and shallowest first stay as choices.

**Symbol key stays out** (user, 22 Dec 2026: "เวลาคลิกจุดอื่นไม่ต้องให้ปิดป๊อปอัพไปจนกว่าจะกดกากบาทเอง"). Opened from its button, the key stays while the map is used, until its ✕ or that button; a press elsewhere no longer folds it, and Esc does only from inside it. The first showing after landing still folds on its own timer. It keeps its full height: with an event brief up the brief moves left to end 36px short of it, as it does for a tool pane (user: "เปิดเมนูทางขวาไปด้วย ให้ขยับกล่องไปทางซ้ายอีกนิดนึง"); only where that would leave the brief under 600px, or a tool pane is open, does the key stand above the brief and scroll. Its dam section titles the grid row "ขนาดเขื่อน / อ่างเก็บน้ำ" (user, same day: "เขียนบอกดีๆด้วยว่าขนาดของเขื่อนหรือว่าอะไร").

**Heatmap reading** (user, 22 Dec 2026: "ปุ่มเปิดปิด heat map ถ้ากดเปิดให้มีตัวเลือกเพิ่มว่าจะให้ใช้ค่าจากฐานเขื่อนหรือจุดที่มีค่า PGA สูงสุด"). While the heatmap is on, "ใช้ค่าจาก" under its switch picks each dam's base instrument (default) or its highest reading, and says how many dams that is. At the base, a dam without a live base instrument gives its highest reading instead (user: "ให้ใช้เป็น PGA ที่สูงสุดแทน"), and the line under the choice counts them. Picking an event clears the last colours, lets the camera all but land (from its last slow half second), then uncovers the new ones over the country in 2.6s with one circle from the epicentre, its front a white edge that fades before the end (user: "ให้ซูมเข้ามาให้เสร็จก่อน"; later the same day the user moved the start from the measured dams to the epicentre). The circle only uncovers: the colours still come from the dams alone, never from the distance to the epicentre. It starts slower, while it crosses the framed area, and speeds up over the rest; for an epicentre abroad it starts at the nearest point of the border, so there is no empty wait; changing the reading, or reduced motion, shows them whole at once. It turns the heatmap only: pins and panes keep judging at the foundation. A crest/base choice and the dam size filter were tried under the navbar the same day and taken out.

**The other RID dams** (user, 22 Dec 2026: "ข้อมูลเขื่อนทั้งหมด 1,300 กว่าเขื่อน ... อยากจะลองใส่ลงไปในแผนที่"). A switch in the layers panel, "เขื่อนอื่นของกรมชลประทาน", on by default and first in its card, adds the 1,351 dams and reservoirs of the RID MIS list that have no instrument (the list's 1,393 less the 42 with an ACC one). They are context, not readings: the dam's own drop in a held-back water blue (`#4f7ba8`, both themes; plain dots until the user asked for "สัญลักษณ์เหมือนเดิม" the same day) in three sizes for ใหญ่ / กลาง / เล็ก, never green or another status colour, under every quake and badge. MIS does not tell a dam from a reservoir, so all wear the one pin; the symbol key lists it as "ไม่มีเครื่องวัด". No pin merges or hides at any zoom: they lie over each other (user, same day: "เวลาซูมออกแล้วมันทับกันไม่ต้องใส่เป็นตัวเลขแล้ว ให้แสดงเป็นสัญลักษณ์ซ้อนทับกันไปเลย"; it replaced numbered discs). On top: alarm, then watch, normal, offline, then the blue pins, the larger dam over the smaller, and between equals the southern one. The blue pins stand behind the measured ones (user, same day: "ทำให้ไม่ต้องเด่นเท่าเขื่อนที่มีเครื่องวัด"): about a quarter smaller, flat, with a thin soft rim, no gloss and no ground shadow, and the size grid only from zoom 7. They stay opaque, so they read on every heatmap colour. Under the pointer the pin comes up to `#1f6fc0`, 1.3 times as large, and it answers within 12px of its middle. What a dam is called goes by its MIS size (user, same day): ใหญ่ is a เขื่อน, กลาง and เล็ก an อ่างเก็บน้ำ, written before the name wherever one is shown (`damName`), the reports included; the MIS names in the data stay as they are, and the two are never written together as "เขื่อน / อ่างเก็บน้ำ" (user: "แยกกันให้ชัดเจนตามขนาดไปเลย"): the size filter and the symbol key name each size with its own word, totals count the two apart, and a count of both is "แห่ง". The tooltip and a press take the pin on top. The tip names the dam, its size class, district, height, capacity and year, and says it has no instrument. Data: `public/data/rid-dams.geojson`, written by `scripts/build-rid-dams.ts` from the kb page, fetched on the first switch-on. Under the switch three chips filter by RID's own size class from the kb (ใหญ่ 9, กลาง 434, เล็ก 908; user, 22 Dec 2026: "เพิ่มฟิลเตอร์เขื่อน ... ตามขนาดในข้อมูล KB ... default เป็นเลือกใหญ่และกลาง"): large and medium start on, small off. The three are stacked pills after the size buttons of RID's Data Pooling site (pooling.rid.go.th; user, 22 Dec 2026): a disc and a 3x3 grid filled 9, 4 or 1, without that site's blue, green and orange (user, same day: "ในขนาดไม่ต้องเอาสีมาใส่ ... แค่ตัวช่องสี่เหลี่ยมเล็กๆ 9 ช่องพอ"). Colour stays with the criteria: a level for a measured dam, water blue for one with no instrument. A pill that is off is an empty outline with a grey grid. The 42 instrumented dams are never filtered.

**Data set: RID MIS dams and ACC instruments only** (user, 22 Dec 2026: "จะใช้เฉพาะที่มาจาก MIS กับเครื่องวัดที่มาจากโครงการ ACC 61เครื่องนะ นอกนั้นตัดทิ้งทั้งหมด"). 42 dams with 61 instruments; the EWIM instruments and the Geo01–Geo16 network stations are gone, and with them the station triangle on the map, its row in the symbol key, the group chips and every "n สถานี" count. All dams wear a drop with a 3x3 grid on it, filled by RID size class: nine cells large, four medium, one small, the empty cells faint (user, 22 Dec 2026: "เปลี่ยนสัญลักษณ์เขื่อนทั้งหมดที่พอร์ตใหม่เป็นรูปหยดน้ำแล้วไอคอนให้เป็นสี่เหลี่ยม 9 ช่องเหมือนรูปตัวอย่างบ่งบอกตามขนาดของเขื่อน", after pooling.rid.go.th). The status colour means measured, water blue means no instrument. A dam with instruments carries their number on a small disc at the drop's upper right shoulder, in its level colour with the drop's own ring (user, same day: "กลมๆที่อยู่ที่สัญลักษณ์เขื่อน ลองเปลี่ยนเป็นตัวเลขให้ที ที่ระบุจำนวนเครื่องวัดที่ติดอยู่ที่เขื่อน"; it replaced a triangle, a number, then one dot per instrument). In the symbol key alone the measured sample is water blue like the unmeasured one (user, same day), at full strength and with its number; the line beside it says the pin's colour follows the impact. The numbers on the map add up to 61. The square dam badge and the reservoir's waves are no longer used. Names stand as MIS has them, with no type word in front, and the type reads "เขื่อน/อ่างเก็บน้ำ" with the size class (user, 22 Dec 2026: "เอาใส่ตามที่ข้อมูล MIS ที่ถูกต้องเลย"). The dam panel shows size class, height, capacity and year from MIS. Instruments are numbered ACC-01 to ACC-61 after the list's running order. The ACC instruments are not installed yet (draft TOR on 8 Dec 2026), so readings, and which seven are offline, are simulated.
