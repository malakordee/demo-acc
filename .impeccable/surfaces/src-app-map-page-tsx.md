---
version: 1
slug: "src-app-map-page-tsx"
primary_target: "src/app/map/page.tsx"
related_targets: ["src/app/map/console.tsx"]
---

# /map: operations console

Mode: Operate. Audience: public and press after a felt quake, RID dam-safety officers, control-room displays. Task: answer "which dams felt which earthquake, and how hard" in one look, then drill into a dam's instruments and record.

Constraints: all data simulated and labelled so; Thai UI; blue = water and actions, brown = earth and seismic; light and dark themes; status never by colour alone. The user rejected the first build for looking like the FDSN portal (full-bleed map, floating event list and station panel, tool rail, bottom dock).

## Direction contract

THESIS: The console is a ledger of dams against earthquakes. The answer lives in a matrix (rows = dams and stations, columns = the events that shook them), set beside a framed 3D map. It refuses the seismic-portal arrangement: full-bleed map with floating event list, station drawer and tool rail.

OWN-WORLD: Warm paper and blue-black panes in the existing water-blue / earth-brown tokens, framed by 1px brown-tinted rules like a surveyor's register. Cells are flat tinted squares with tabular figures; the selected event is a blue-washed column. No floating glass over the map.

STORY: The visitor sees the selected quake's verdict (how many dams in the ICOLD radius, how many past 0.02 g), scans the column to find the dams, compares with earlier events across the row, opens a dam to read its instruments and waveform.

FIRST VIEWPORT: 56px header (logo, name, search, simulated badge, theme). Left 1fr: map pane with an inline toolbar row (basemap tabs, data-layer toggle row that expands in place), map below, seismograph strip of events beneath it (filters at its left). Right 600px: ledger pane, event verdict block on top, tabs ผลกระทบ / เหตุการณ์ทั้งหมด, then the dam × event matrix filling the height.

FORM: dam × event impact ledger beside a framed map. seed: none (pinned) "ทำตามแนะนำมาให้ก่อนได้เลย ไม่ต้อง grilling หรือมีคำถามอะไร" and "UX/UI คล้าย poc-fdsn เกินไป ปรับเป็นรูปแบบอื่น".

Signature interaction: choosing an event (timeline spike, column header or table row) washes its column blue, re-sorts the ledger by that event's PGA and frames its ICOLD ring on the map; choosing a row opens the dam in place inside the ledger pane.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
