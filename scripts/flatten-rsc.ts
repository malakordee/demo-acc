// Next 16's static export writes a page's prefetch payload as `<route>/__next.<seg>/__PAGE__.txt`, but the
// client asks for `<route>/__next.<seg>.__PAGE__.txt`; a plain web server answers 404 and client
// navigation falls back to a full page load. Copy every nested payload to the flat name it is asked for.
import { readdirSync, statSync, copyFileSync } from "node:fs";
import { join } from "node:path";

const walk = (dir: string): number => {
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      for (const f of readdirSync(p)) {
        if (f.endsWith(".txt") && !statSync(join(p, f)).isDirectory()) {
          copyFileSync(join(p, f), join(dir, `${name}.${f}`));
          n++;
        }
      }
    }
    n += walk(p);
  }
  return n;
};
console.log(`flatten-rsc: ${walk("out")} payloads`);
