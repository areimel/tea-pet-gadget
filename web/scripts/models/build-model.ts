// Build public/models/<id>.glb from models/<id>/model.yaml. Run from web/:
//   npx tsx scripts/models/build-model.ts [id...]
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { splitComponents } from "./components.ts";
import { parseModelConfig } from "./config.ts";
import { buildGlb, type OutMesh } from "./export.ts";
import { creasedMesh, disc } from "./geometry.ts";
import { assignParts, keepComponents } from "./select.ts";
import { loadStl } from "./source.ts";
import { parseStl } from "./stl.ts";
import { applyToSoup, makeTransform } from "./transform.ts";
import type { Vec3 } from "./components.ts";

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export async function buildModel(id: string, root = WEB): Promise<{ glb: Uint8Array; report: string[] }> {
  const cfg = parseModelConfig(readFileSync(join(root, "models", id, "model.yaml"), "utf8"));
  const stl = await loadStl(id, cfg.source.url, cfg.source.sha256, join(root, "models", ".cache"));
  const all = splitComponents(parseStl(stl));
  const named = assignParts(keepComponents(all, cfg.keep), cfg.parts);
  // Centre on the bounding box of everything kept.
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const { component: c } of named) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c.min[i]); hi[i] = Math.max(hi[i], c.max[i]); }
  const centre = lo.map((v, i) => (v + hi[i]) / 2) as Vec3;
  const t = makeTransform(cfg.orient.front, cfg.orient.up, cfg.units, centre);

  const meshes: OutMesh[] = named.map(({ part, component }) => ({
    name: part.name, material: part.material, ...creasedMesh(applyToSoup(component.soup, t), cfg.smooth),
  }));
  for (const slot of ["glass", "screen"] as const) {
    const d = cfg[slot];
    const c = t.point(d.center);
    meshes.push({ name: slot, material: slot, ...disc(c[0], c[1], c[2], d.radius * cfg.units, d.segments) });
  }
  const glb = await buildGlb(meshes);
  const report = [`${id}: ${cfg.name}`, `  components in file: ${all.length}, kept: ${named.length}`];
  for (const { part, component } of named) report.push(`  ${part.name}: ${component.triangles} triangles`);
  report.push(`  size: ${(glb.length / 1024).toFixed(1)} KiB`);
  return { glb, report };
}

async function main() {
  const dir = join(WEB, "models");
  const ids = process.argv.slice(2);
  const targets = ids.length ? ids : readdirSync(dir).filter((n) => statSync(join(dir, n)).isDirectory() && !n.startsWith("."));
  mkdirSync(join(WEB, "public", "models"), { recursive: true });
  for (const id of targets) {
    const { glb, report } = await buildModel(id);
    const out = join(WEB, "public", "models", `${id}.glb`);
    writeFileSync(out, glb);
    console.log([...report, `  wrote ${out}`].join("\n"));
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
}
