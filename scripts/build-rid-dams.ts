// Builds public/data/rid-dams.geojson, the map's "all RID dams" layer, from the kb page
// "รายชื่อเขื่อนและอ่างเก็บน้ำทั้งหมด (RID MIS)" (https://kb.ma-la-kor.com/doc/rid-mis-RJRrxL8fYH) saved as Markdown:
//   bun scripts/build-rid-dams.ts <page.md>
// Dams with an ACC instrument (DAMS in ewim-data.ts, MIS rows too) are left out, so none shows twice.
import { readFileSync, writeFileSync } from "node:fs";
import { SITES, distanceKm } from "../src/lib/ewim-data";

const [src] = process.argv.slice(2);
if (!src) throw new Error("usage: bun scripts/build-rid-dams.ts <page.md>");

const cells = (line: string) => line.split("|").slice(1, -1).map((c) => c.trim());
const table = readFileSync(src, "utf8").split("\n").filter((l) => l.startsWith("|"));
const head = cells(table[0]);
const rows = table.slice(2).map((l) => Object.fromEntries(cells(l).map((c, i) => [head[i], c])));

const taken = new Set<(typeof rows)[number]>();
for (const site of SITES) {
  // name and province: many names repeat across the country
  const hits = rows.filter((r) => `เขื่อน${r.name}` === site.name && r.province_name_th === site.province);
  if (hits.length !== 1 || distanceKm(site.lat, site.lng, +hits[0].lat, +hits[0].long) > 0.1) throw new Error(`${site.name}: ${hits.length} rows in MIS`);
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
