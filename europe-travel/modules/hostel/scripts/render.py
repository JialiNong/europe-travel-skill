#!/usr/bin/env python3
"""Render a hostel price-comparison JSON file into one standalone HTML page (styles and script inlined, works offline).
把青旅比价 JSON 渲染成一个独立的 HTML 文件（样式和脚本都内联，离线也能打开）。

Usage / 用法: python3 render.py <hostels.json> [output.html]
Standard library only, so it also runs in sandboxes without Node (e.g. ChatGPT's code interpreter).
"""
import html
import json
import re
import sys
from pathlib import Path

TEMPLATE_DIR = Path(__file__).resolve().parent.parent / "template"


def is_loc(v):
    return isinstance(v, dict) and len(v) > 0 and all(k in ("zh", "en") for k in v)


def is_text(v):
    """A text field is a non-empty string or a localized object such as {"zh": "…", "en": "…"}."""
    return (isinstance(v, str) and v != "") or (is_loc(v) and any(isinstance(x, str) and x for x in v.values()))


def text(v, lang=None):
    if isinstance(v, str):
        return v
    if is_loc(v):
        return v.get("en" if lang == "en" else "zh") or v.get("zh") or v.get("en") or ""
    return ""


def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


STATUSES = ("ok", "no-match", "no-female", "sold-out", "not-listed", "not-found", "blocked", "unverified")


def validate(d):
    """Only checks what rendering needs; see schema/hostel.schema.json for the full format."""
    p = []
    if not isinstance(d, dict):
        return ["the top level must be an object"]
    for k in ("title", "city", "checkin", "checkout", "queriedAt"):
        if not is_text(d.get(k)):
            p.append(f'missing text field "{k}"')
    if d.get("nights") is not None and not is_num(d["nights"]):
        p.append('"nights" must be a number')
    hostels = d.get("hostels")
    if not isinstance(hostels, list):
        p.append('"hostels" must be an array (use [] when nothing qualifies)')
        return p
    for i, h in enumerate(hostels):
        hid = f"hostel #{i + 1}"
        if not isinstance(h, dict):
            p.append(f"hostels[{i}] must be an object")
            continue
        if not is_text(h.get("name")):
            p.append(f"{hid}: missing name")
        offers = h.get("offers")
        if not isinstance(offers, list):
            p.append(f'{hid}: "offers" must be an array')
            continue
        for j, o in enumerate(offers):
            if not is_text(o.get("channel")):
                p.append(f"{hid}: offers[{j}] is missing channel")
            if o.get("status") is not None and o["status"] not in STATUSES:
                p.append(f"{hid}: offers[{j}].status must be one of {' / '.join(STATUSES)}")
            for k in ("perNight", "total"):
                if o.get(k) is not None and not is_num(o[k]):
                    p.append(f"{hid}: offers[{j}].{k} must be a number")
    return p


def main():
    if len(sys.argv) < 2:
        sys.exit("Usage: python3 render.py <hostels.json> [output.html]")
    src = Path(sys.argv[1])
    try:
        data = json.loads(src.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        sys.exit(f"Could not parse JSON: {e}")
    problems = validate(data)
    if problems:
        sys.exit("The JSON does not match the expected format:\n- " + "\n- ".join(problems))

    shell = (TEMPLATE_DIR / "shell.html").read_text(encoding="utf-8")
    style = (TEMPLATE_DIR / "style.css").read_text(encoding="utf-8")
    script = (TEMPLATE_DIR / "render.js").read_text(encoding="utf-8")
    # Escape "</" so text inside the JSON can never close the <script> tag early.
    payload = json.dumps(data, ensure_ascii=False, indent=2).replace("</", "<\\/")
    lang = data.get("lang")
    title = text(data.get("title"), lang) or f"{text(data.get('city'), lang)} 青旅比价"
    parts = {"TITLE": html.escape(title), "STYLE": style, "DATA": payload, "SCRIPT": script}
    # One pass over the shell, so placeholder-like text inside the data is never replaced.
    out = re.sub(r"\{\{(TITLE|STYLE|DATA|SCRIPT)\}\}", lambda m: parts[m.group(1)], shell)
    dst = Path(sys.argv[2]) if len(sys.argv) > 2 else src.with_suffix(".html")
    dst.write_text(out, encoding="utf-8")
    print(f"Wrote {dst} ({len(data['hostels'])} hostels, {len(out.encode('utf-8'))} bytes)")


if __name__ == "__main__":
    main()
