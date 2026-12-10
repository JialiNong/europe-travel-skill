#!/usr/bin/env node
// One render command for every module: reads the JSON, picks the module, runs that module's renderer.
// 总渲染脚本：按 JSON 判断是哪个模块，再调用那个模块自己的渲染脚本。
// Usage / 用法: node render.mjs <data.json> [output.html]     (Node 18+, no dependencies)
// The module is taken from a top-level "module" field, or guessed from the data's shape.
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const MODULES = ["city-culture", "town-stay", "route", "hostel"];

const [, , input, output] = process.argv;
if (!input) {
  console.error("Usage: node render.mjs <data.json> [output.html]");
  process.exit(1);
}
let data;
try {
  data = JSON.parse(await readFile(input, "utf8"));
} catch (e) {
  console.error(`Could not read JSON: ${e.message}`);
  process.exit(1);
}

function detect(d) {
  if (d && MODULES.includes(d.module)) return d.module;
  if (Array.isArray(d?.hostels)) return "hostel";
  if (Array.isArray(d?.routes)) return "route";
  if (Array.isArray(d?.stays) || d?.town) return "town-stay";
  if (Array.isArray(d?.days) || d?.city) return "city-culture";
  return null;
}
const mod = detect(data);
if (!mod) {
  console.error(`Can't tell which module this JSON is for. Add "module": one of ${MODULES.join(" / ")}.`);
  process.exit(1);
}
const script = path.join(here, "..", "modules", mod, "scripts", "render.mjs");
const r = spawnSync(process.execPath, [script, input, ...(output ? [output] : [])], { stdio: "inherit" });
process.exit(r.status ?? 1);
