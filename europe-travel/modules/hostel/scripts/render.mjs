#!/usr/bin/env node
// Render a hostel price-comparison JSON file into one standalone HTML page (styles and script inlined, works offline).
// 把青旅比价 JSON 渲染成一个独立的 HTML 文件（样式和脚本都内联，离线也能打开）。
// Usage / 用法: node render.mjs <hostels.json> [output.html]
// No dependencies, Node 18+.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const templateDir = path.join(here, "..", "template");

const [, , input, outputArg] = process.argv;
if (!input) {
  console.error("Usage: node render.mjs <hostels.json> [output.html]");
  process.exit(1);
}

let data;
try {
  data = JSON.parse(await readFile(input, "utf8"));
} catch (e) {
  console.error(`Could not parse JSON: ${e.message}`);
  process.exit(1);
}

const problems = validate(data);
if (problems.length) {
  console.error("The JSON does not match the expected format:\n- " + problems.join("\n- "));
  process.exit(1);
}

const [shell, style, script] = await Promise.all(
  ["shell.html", "style.css", "render.js"].map((f) => readFile(path.join(templateDir, f), "utf8"))
);

// Escape "</" so text inside the JSON can never close the <script> tag early.
const json = JSON.stringify(data, null, 2).replace(/<\//g, "<\\/");
const parts = { TITLE: escapeHtml(text(data.title, data.lang) || `${text(data.city, data.lang)} 青旅比价`), STYLE: style, DATA: json, SCRIPT: script };
// One pass over the shell, so placeholder-like text inside the data is never replaced.
const html = shell.replace(/\{\{(TITLE|STYLE|DATA|SCRIPT)\}\}/g, (_, k) => parts[k]);

const output = outputArg || input.replace(/\.json$/i, "") + ".html";
await writeFile(output, html, "utf8");
console.log(`Wrote ${output} (${data.hostels.length} hostels, ${Buffer.byteLength(html)} bytes)`);

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}
// A text field is a non-empty string or a localized object such as {"zh": "…", "en": "…"}.
function isLoc(v) {
  return !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0 &&
    Object.keys(v).every((k) => k === "zh" || k === "en");
}
function isText(v) {
  return (typeof v === "string" && v !== "") || (isLoc(v) && Object.values(v).some((x) => typeof x === "string" && x !== ""));
}
function text(v, lang) {
  if (typeof v === "string") return v;
  if (isLoc(v)) return v[lang === "en" ? "en" : "zh"] || v.zh || v.en || "";
  return "";
}
function isNum(v) { return typeof v === "number" && Number.isFinite(v); }

// Only checks what rendering needs; see schema/hostel.schema.json for the full format.
function validate(d) {
  const STATUSES = ["ok", "no-match", "no-female", "sold-out", "not-listed", "not-found", "blocked", "unverified"];
  const p = [];
  if (typeof d !== "object" || d === null || Array.isArray(d)) return ["the top level must be an object"];
  for (const k of ["title", "city", "checkin", "checkout", "queriedAt"]) {
    if (!isText(d[k])) p.push(`missing text field "${k}"`);
  }
  if (d.nights != null && !isNum(d.nights)) p.push('"nights" must be a number');
  if (!Array.isArray(d.hostels)) {
    p.push('"hostels" must be an array (use [] when nothing qualifies)');
    return p;
  }
  d.hostels.forEach((h, i) => {
    const id = `hostel #${i + 1}`;
    if (!h || typeof h !== "object") return p.push(`hostels[${i}] must be an object`);
    if (!isText(h.name)) p.push(`${id}: missing name`);
    if (!Array.isArray(h.offers)) return p.push(`${id}: "offers" must be an array`);
    h.offers.forEach((o, j) => {
      if (!isText(o.channel)) p.push(`${id}: offers[${j}] is missing channel`);
      if (o.status != null && !STATUSES.includes(o.status)) p.push(`${id}: offers[${j}].status must be one of ${STATUSES.join(" / ")}`);
      if (o.perNight != null && !isNum(o.perNight)) p.push(`${id}: offers[${j}].perNight must be a number`);
      if (o.total != null && !isNum(o.total)) p.push(`${id}: offers[${j}].total must be a number`);
    });
  });
  return p;
}
