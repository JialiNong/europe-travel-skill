#!/usr/bin/env node
// Helper for the europe-travel skill's user data (profile, trip contexts, place dossiers, query log).
// 帮 agent 处理数据目录：找目录、初始化、记一次查询并判断要不要建地点档案。
// No dependencies, Node 18+.
//
//   node travel.mjs where                         # which data folder is in use
//   node travel.mjs init [--from <profile.md>] [--force]
//   node travel.mjs log --place "<name>" --module <city-culture|town-stay|route|hostel|outline|other>
//                       [--trip <id>] [--note "<text>"] [--date YYYY-MM-DD]
//   node travel.mjs recent [--days 30]
//   node travel.mjs slug "<name>"
import { appendFile, copyFile, mkdir, readdir, readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const skillDir = path.join(here, "..");
const WINDOW_DAYS = 30;
const DOSSIER_THRESHOLD = 2;
const MODULES = ["city-culture", "town-stay", "route", "hostel", "outline", "review", "other"];

const [, , cmd, ...rest] = process.argv;
const args = parseArgs(rest);

try {
  if (cmd === "where") await where();
  else if (cmd === "init") await init();
  else if (cmd === "log") await log();
  else if (cmd === "recent") await recent();
  else if (cmd === "slug") out({ slug: slugify(args._.join(" ")) });
  else {
    console.error("Usage: node travel.mjs <where|init|log|recent|slug> [options]  (see the top of this file)");
    process.exit(1);
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

function parseArgs(list) {
  const a = { _: [] };
  for (let i = 0; i < list.length; i++) {
    const k = list[i];
    if (k.startsWith("--")) {
      const next = list[i + 1];
      if (next === undefined || next.startsWith("--")) a[k.slice(2)] = true;
      else { a[k.slice(2)] = next; i++; }
    } else a._.push(k);
  }
  return a;
}
function out(obj) { console.log(JSON.stringify(obj, null, 2)); }

// Lowercase, strip accents, map letters NFKD can't split, non-alphanumerics → "-".
export function slugify(name) {
  const map = { "ł": "l", "ø": "o", "æ": "ae", "œ": "oe", "ß": "ss", "đ": "d", "ð": "d", "þ": "th", "ı": "i" };
  return String(name || "")
    .toLowerCase()
    .replace(/[łøæœßđðþı]/g, (c) => map[c])
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9一-鿿]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Candidates in priority order; the first existing folder wins.
function candidates() {
  const list = [];
  if (process.env.EUROPE_TRAVEL_HOME) list.push({ source: "EUROPE_TRAVEL_HOME", dir: path.resolve(process.env.EUROPE_TRAVEL_HOME.replace(/^~(?=$|\/)/, os.homedir())) });
  list.push({ source: "home", dir: path.join(os.homedir(), ".europe-travel") });
  list.push({ source: "bundled", dir: path.join(skillDir, "user") });
  return list;
}
// Writable data folder: the first existing non-bundled one; the bundled copy is a fallback for reading.
function dataDir({ create = false } = {}) {
  const c = candidates();
  const writable = c.filter((x) => x.source !== "bundled");
  const hit = writable.find((x) => existsSync(x.dir));
  if (hit) return hit;
  if (create) return writable[0]; // EUROPE_TRAVEL_HOME if set, otherwise ~/.europe-travel
  const bundled = c.find((x) => x.source === "bundled" && existsSync(x.dir));
  return bundled || null;
}
// profile.md: the first candidate that actually has one, so a bundled profile still works
// when the writable folder only holds trips and history so far.
function profilePath() {
  const hit = candidates().find((x) => existsSync(path.join(x.dir, "profile.md")));
  return hit ? path.join(hit.dir, "profile.md") : null;
}

async function where() {
  const hit = dataDir();
  const profile = profilePath();
  out({
    dataDir: hit ? hit.dir : null,
    source: hit ? hit.source : null,
    profile,
    newUser: !profile,
    hint: profile ? undefined : "No profile.md anywhere: new user. Follow SKILL.md step 1 (新用户), or run `node travel.mjs init`.",
    checked: candidates().map((x) => x.dir),
  });
}

async function init() {
  const target = dataDir({ create: true });
  await mkdir(path.join(target.dir, "places"), { recursive: true });
  await mkdir(path.join(target.dir, "trips"), { recursive: true });
  const profile = path.join(target.dir, "profile.md");
  let wrote = false;
  if (!existsSync(profile) || args.force) {
    const from = typeof args.from === "string" ? path.resolve(args.from) : path.join(skillDir, "memory", "profile.template.md");
    await copyFile(from, profile);
    wrote = true;
  }
  out({ dataDir: target.dir, profile, profileWritten: wrote, note: wrote ? undefined : "profile.md already exists; pass --force to overwrite it" });
}

async function readDossiers(dir) {
  const placesDir = path.join(dir, "places");
  const byAlias = new Map();
  if (!existsSync(placesDir)) return byAlias;
  for (const f of await readdir(placesDir)) {
    if (!f.endsWith(".md")) continue;
    const name = f.slice(0, -3);
    const text = await readFile(path.join(placesDir, f), "utf8");
    byAlias.set(slugify(name), name);
    const fm = text.match(/^---\n([\s\S]*?)\n---/);
    if (!fm) continue;
    const place = fm[1].match(/^place:\s*(.+)$/m);
    if (place) byAlias.set(slugify(place[1]), name);
    const aliases = fm[1].match(/^aliases:\s*\[(.*)\]\s*$/m);
    if (aliases) aliases[1].split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean).forEach((al) => byAlias.set(slugify(al), name));
  }
  return byAlias;
}

async function readHistory(dir) {
  const file = path.join(dir, "history.jsonl");
  if (!existsSync(file)) return [];
  return (await readFile(file, "utf8")).split("\n").filter((l) => l.trim()).flatMap((l) => {
    try { return [JSON.parse(l)]; } catch { return []; } // skip a corrupt line instead of failing the whole log
  });
}

function today() { return new Date().toISOString().slice(0, 10); }
function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }

async function log() {
  if (typeof args.place !== "string" || !args.place.trim()) throw new Error('--place "<name>" is required');
  if (typeof args.module !== "string" || !MODULES.includes(args.module)) throw new Error(`--module must be one of ${MODULES.join(" / ")}`);
  const date = typeof args.date === "string" ? args.date : today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("--date must be YYYY-MM-DD");

  const target = dataDir({ create: true });
  await mkdir(target.dir, { recursive: true });
  const dossiers = await readDossiers(target.dir);
  const canon = (s) => dossiers.get(s) || s;
  const slug = canon(slugify(args.place));

  const entry = { date, place: args.place.trim(), slug, module: args.module };
  if (typeof args.trip === "string") entry.trip = args.trip;
  if (typeof args.note === "string") entry.note = args.note;
  await appendFile(path.join(target.dir, "history.jsonl"), JSON.stringify(entry) + "\n", "utf8");

  const history = await readHistory(target.dir);
  const recentSame = history.filter((h) => canon(h.slug || slugify(h.place)) === slug && daysBetween(h.date, date) >= 0 && daysBetween(h.date, date) < WINDOW_DAYS);
  const dossierPath = path.join(target.dir, "places", `${slug}.md`);
  const dossier = existsSync(dossierPath) || [...dossiers.values()].includes(slug);
  out({
    dataDir: target.dir,
    logged: entry,
    slug,
    count30: recentSame.length,
    dossier,
    dossierPath,
    createDossier: !dossier && recentSame.length >= DOSSIER_THRESHOLD,
    recent: recentSame,
  });
}

async function recent() {
  const hit = dataDir();
  if (!hit) return out({ dataDir: null, entries: [] });
  const days = Number(args.days) || WINDOW_DAYS;
  const t = today();
  const entries = (await readHistory(hit.dir)).filter((h) => { const d = daysBetween(h.date, t); return d >= 0 && d < days; });
  const counts = {};
  for (const e of entries) counts[e.slug || slugify(e.place)] = (counts[e.slug || slugify(e.place)] || 0) + 1;
  out({ dataDir: hit.dir, days, counts, entries });
}
