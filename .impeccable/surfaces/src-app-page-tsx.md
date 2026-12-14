---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: []
---

## Scope
Welcome screen before entering the site (`/`), Persuade mode. The guest chooses to enter the site or to sign in.

## Audience and job
Members of the public, the press and RID staff arriving at EWIM. Within seconds they should know three things: this is RID's earthquake and dam-safety system, it measures at the dams, and how to get in.

## Direction contract
THESIS: The welcome screen of the old EWIM site, rebuilt in the frame of demo-rio-northern. It rejects the old site's modal over a blurred map. Instead, a real dam fills the screen and a seismic trace runs beneath it.
OWN-WORLD:
- Full-bleed Bhumibol arch-dam photo under a deep-navy gradient from the left and bottom (#04121f).
- RID blue #004490 on the primary button; the white login pill sits top right.
- Sarabun at weight 800 for the title.
- A thin white seismograph line along the bottom edge.
STORY: The visitor sees the dam, reads the system name and the developer credit, and sees 66 instruments, 37 dams and the latest event. They then press "เข้าเยี่ยมชมเว็บไซต์" or "ลงชื่อเข้าใช้".
FIRST VIEWPORT:
- Bottom-left block, about 1100px max: RID logo, a rule, then a two-line title of 32–68px.
- Below it, the developer credit line.
- Facts row: 66 เครื่องวัด, 37 เขื่อน/อ่างเก็บน้ำ, latest event M3.2 with timestamp.
- Primary button "เข้าเยี่ยมชมเว็บไซต์".
- Top right: "ลงชื่อเข้าใช้" pill.
- Bottom-right corner: photo credit. The note "ข้อมูลจำลอง" sits directly under the facts row.
- A seismic trace across the full width, under the block.
FORM: The welcome layout of demo-rio-northern, pinned by the user ("คล้าย demo-rio-northern", "อิง ref จากเว็บ ewim เดิม"). seed: none (pinned)
MOTION:
- Signature: the seismic trace draws in from left to right, then keeps scrolling slowly as a live drum.
- The burst flashes once, after the trace has drawn in.
- The photo settles from scale 1.06 to 1.
- The content block lifts in with a short stagger, 600ms, ease-out-expo.
- All of it is off under prefers-reduced-motion.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- Where "เข้าเยี่ยมชมเว็บไซต์" leads: the 3D map is not built yet.
- The login flow.

## Adaptations (finish review, round 1)
- The latest event shows an absolute Thai timestamp, not a relative time. The demo data is static, so "x hours ago" would imply live data, which PRODUCT.md forbids.
- The status claim "เขื่อนอยู่ในเกณฑ์ปกติทั้ง 37 แห่ง" was removed. It was not approved, and it would assert safety from simulated data.

## Adaptations (user, 2569-12-11)

- Layout re-aligned to อุทกเหนือ (demo-rio-northern intro): logo | rule | name on one grid row; credit, facts and button centred under the name on desktop; left-aligned at ≤760px. Button arrow leads with a nudge.
- Legibility: stronger scrim, photo dimmed to 0.86, two-layer text shadow on all on-photo text.
- The on-page "ข้อมูลจำลอง" note was removed at the user's request. The figures remain simulated; label them elsewhere (e.g. map page) before any public showing.
