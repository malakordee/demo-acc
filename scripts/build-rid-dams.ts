// Builds public/data/rid-dams.geojson, the map's "all RID dams" layer, from the kb page
// "รายชื่อเขื่อนและอ่างเก็บน้ำทั้งหมด (RID MIS)" (https://kb.ma-la-kor.com/doc/rid-mis-RJRrxL8fYH) saved as Markdown:
//   bun scripts/build-rid-dams.ts <page.md>
// Dams that already stand on the map with instruments (DAMS in ewim-data.ts) are left out, so none shows twice.
import { readFileSync, writeFileSync } from "node:fs";
import { SITES, distanceKm } from "../src/lib/ewim-data";

const [src] = process.argv.slice(2);
if (!src) throw new Error("usage: bun scripts/build-rid-dams.ts <page.md>");

const cells = (line: string) => line.split("|").slice(1, -1).map((c) => c.trim());
const table = readFileSync(src, "utf8").split("\n").filter((l) => l.startsWith("|"));
const head = cells(table[0]);
const rows = table.slice(2).map((l) => Object.fromEntries(cells(l).map((c, i) => [head[i], c])));

/** instrumented dams whose MIS row cannot be found by name and distance: id → [name, province] in MIS */
const BY_HAND: Record<string, [string, string]> = {
  "nam-chun": ["แม่จุน", "พะเยา"], // 0.16 km apart, another name
  "huai-khian": ["ห้วยเคียน", "พะเยา"], // the demo's own position is ~80 km off
};
/** not in the MIS list at all */
const NOT_IN_MIS = new Set(["huai-pa-rai", "pa-la-u"]);

const taken = new Set<(typeof rows)[number]>();
for (const site of SITES.filter((s) => s.kind === "dam")) {
  if (NOT_IN_MIS.has(site.id)) continue;
  const hand = BY_HAND[site.id];
  const name = site.name.replace(/^(อ่างเก็บน้ำ|เขื่อน)/, "");
  const hits = rows.filter((r) =>
    hand
      ? r.name === hand[0] && r.province_name_th === hand[1]
      : (r.name.includes(name) || name.includes(r.name)) && distanceKm(site.lat, site.lng, +r.lat, +r.long) < 2,
  );
  if (hits.length !== 1) throw new Error(`${site.id}: ${hits.length} rows in MIS, expected 1`);
  taken.add(hits[0]);
}

const SIZE: Record<string, number> = { เล็ก: 1, กลาง: 2, ใหญ่: 3 };
const num = (s: string) => (s === "" ? undefined : Number(s));
const rest = rows.filter((r) => !taken.has(r));
const features = rest.map((r) => {
  const lat = Number(r.lat), lng = Number(r.long), size = SIZE[r.project_size_name];
  if (!(lat > 5 && lat < 21 && lng > 97 && lng < 106) || !size) throw new Error(`bad row: ${r.name}`);
  // two reservoirs on one coordinate: one dot covers the other, so each names its twin
  const twin = rest.find((o) => o !== r && o.lat === r.lat && o.long === r.long)?.name;
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: [lng, lat] },
    properties: { name: r.name, size, province: r.province_name_th, district: r.district_name_th || undefined, year: num(r.completed_year), height: num(r.dam_height), cap: num(r.normal_water_capacity), twin },
  };
});
writeFileSync("public/data/rid-dams.geojson", JSON.stringify({ type: "FeatureCollection", features }));
const by = (n: number) => features.filter((f) => f.properties.size === n).length;
console.log(`${rows.length} rows, ${taken.size} already on the map, ${features.length} written (ใหญ่ ${by(3)}, กลาง ${by(2)}, เล็ก ${by(1)})`);
