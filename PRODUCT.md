# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 16 (App Router) + TypeScript + Bun + Tailwind v4, matching ewim-admin-web and maeyom-web. 3D (later surfaces): MapLibre for the map and globe, three.js for the underground cross-section and dam models. Decided by the user on 10 Dec 2026.

## Users

- Members of the public and the press who want to know whether a recent earthquake affected Thai dams. They enter as guests, with no login.
- RID dam-safety officers and executives who sign in to review events and dam status.
- Control-room staff who watch a large display.

## Product Purpose

This is a demo of the replacement public site for EWIM (ระบบฐานข้อมูลและการเตือนภัยแผ่นดินไหวสำหรับงานด้านความปลอดภัยเขื่อน). EWIM is the Royal Irrigation Department's earthquake monitoring and dam-safety system. The site shows:

- recent earthquakes
- ground motion (PGA) measured at instruments on the dams
- each dam's impact level: ปกติ, เฝ้าระวัง or เตือนภัย

It replaces the old site at ewim.rid.go.th.

## Positioning

The site measures shaking at the dams themselves: the demo carries the 61 instruments of the ACC project (kb "ACC: รายการเครื่องวัด 61 เครื่อง (งบกลาง 98 ล้าน)") at 42 dams, on RID's own MIS list of 1,393 dams and reservoirs, and nothing else (user, 22 Dec 2026; before that, EWIM's 77 instruments). The ACC instruments are planned, not yet installed, so their readings are simulated. Generic earthquake feeds only report the epicentre. EWIM reports what each dam felt.

## Operating Context

- The old site opens on a welcome screen with two choices: "เข้าเยี่ยมชมเว็บไซต์", which lets anyone in as a guest, and "ลงชื่อเข้าใช้", which is the login.
- Traffic spikes right after a felt earthquake.
- The demo runs locally on port 3500.

## Capabilities and Constraints

- Impact levels follow ICOLD 1988 PGA thresholds: below 0.02 g, 0.02–0.2 g, and above 0.2 g.
- The ICOLD screening radius depends on magnitude: 0 / 25 / 50 / 80 / 125 / 200 km.
- Demo data is simulated. It must be labelled as simulated and must not be presented as live.
- Still undecided:
  - the login flow
  - who may enter ewim-admin-web
  - whether the level names follow the old site (Alert/Alarm) or admin (เฝ้าระวัง/เตือนภัย)

## Brand Commitments

- RID (กรมชลประทาน) logo.
- Product name taken verbatim from the old site: "ระบบฐานข้อมูลและการเตือนภัยแผ่นดินไหว" / "สำหรับงานด้านความปลอดภัยเขื่อน".
- No developer credit line on the welcome page (removed at the user's request, 12 Dec 2026).
- The welcome screen's structure follows the sibling demo demo-rio-northern: a full-bleed dam photo, a logo lockup, a facts row, a primary enter button and a login pill at the top right.
- Thai UI, Sarabun font.

## Evidence on Hand

- Figures from the old site on 10 Dec 2026: 66 instruments, 37 dams. The latest event was M3.2 in Myanmar, depth 10 km.
- KB requirements summary: artifact "ข้อกำหนดหน้าเว็บ EWIM".
- There are no testimonials or usage statistics. Do not invent them.

## Product Principles

- Dam safety first: every figure answers "were the dams affected?"
- Never imply live data when it is simulated.
- Keep continuity with the old site's names and wording, so existing users recognise it.
- Public entry needs no login.

## Accessibility & Inclusion

Thai-language public audience. Text must be readable over photography, and status must never rely on colour alone.
