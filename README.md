# Europe Travel

**English** · [中文](README.zh-CN.md)

**One AI-agent skill for planning trips in Europe the way a seasoned budget traveller would, and that remembers what you like.** A single entry point reads your travel profile, keeps a context for each trip, starts a dossier for any place you keep coming back to, and hands the actual research to four focused modules:

| Module | What it does | Example |
|---|---|---|
| **city-culture** | Culture-first day plans for mid-to-large cities: official tourism sites filtered by your taste, current exhibitions, big concerts and English stand-up, themed free walking tours, local films and books | [London, Easter 2027](https://jialinong.github.io/europe-travel-skill/europe-travel/modules/city-culture/examples/london-2027-03.html) |
| **town-stay** | Stays in a small town *and* every village within one hour by public transport, Booking vs Airbnb, plus outdoor coaches and top komoot hikes | [Garmisch-Partenkirchen](https://jialinong.github.io/europe-travel-skill/europe-travel/modules/town-stay/examples/garmisch-2027-01.html) |
| **route** | A → B routes that booking sites miss: hub expansion, night trains, daytime buses that skip expensive gateways, real fares on operator sites | [Leipzig → Vienna](https://jialinong.github.io/europe-travel-skill/europe-travel/modules/route/examples/leipzig-vienna.html) |
| **hostel** | Every hostel in a city, one dorm bed (women's, mixed or any, from your profile), priced on Booking, Hostelworld, the official site, Airbnb and Google's other channels | [Bern (demo data)](https://jialinong.github.io/europe-travel-skill/europe-travel/modules/hostel/examples/bern-demo.html) |

The entry point also does two things on its own: a **multi-city outline** ("two weeks in the UK, London and Ireland first": orders, nights per stop, which module to run where) and a **post-trip review** that records the moments that made you happy, so the next recommendations look for more of them.

**Live demos:** [jialinong.github.io/europe-travel-skill](https://jialinong.github.io/europe-travel-skill/) (every page switches between 中文 and English at the top right).

It works with any agent that can browse the web: Claude, Claude Code, Cursor, Codex, ChatGPT, Gemini.

<p>
  <img src="docs/screenshots/city-culture-screenshot-desktop.png" alt="City plan page" width="420">
  <img src="docs/screenshots/route-screenshot-desktop.png" alt="Route comparison page" width="420">
</p>

> This repo replaces three earlier repos, [europe-route-finder-skill](https://github.com/JialiNong/europe-route-finder-skill), [europe-town-stay-finder-skill](https://github.com/JialiNong/europe-town-stay-finder-skill) and [europe-city-culture-planner-skill](https://github.com/JialiNong/europe-city-culture-planner-skill), plus a hostel skill that was never published. Each module keeps its workflow, schema, template and examples unchanged.

---

## How it works

```mermaid
flowchart TD
  U[User: 4 days in London / how to get to Les Arcs / hostels in Bern] --> E[SKILL.md entry point]
  E --> P[(profile.md<br/>permanent taste & rules)]
  E --> T[(trips/ID/trip.md<br/>this trip's context)]
  E --> D[(places/PLACE.md<br/>dossier, after 2 asks in 30 days)]
  E -->|dispatch| C[city-culture]
  E -->|dispatch| S[town-stay]
  E -->|dispatch| R[route]
  E -->|dispatch| H[hostel]
  C & S & R & H --> J[JSON] --> X[fixed template → bilingual HTML page]
  X --> T
```

1. **Read the profile.** Who you are as a traveller: home city, rail passes, "no overnight buses", hostel room type, what you love in a city, and a log of the moments that made a trip. No profile yet? It asks one round of questions (at most six) and writes one.
2. **Dispatch.** City, small town, getting there, a hostel bed, or a whole multi-city trip. Several at once run in a sensible order: route first (arrival times shape the plan), then the city, then where to sleep.
3. **Keep a trip context.** Dates, stops, budget and *this trip's* exceptions ("travelling with a friend this time") live in `trip.md`, so modules stop re-asking. They override the permanent profile.
4. **Remember places you keep asking about.** Every lookup appends one line to `history.jsonl`. The second time a place comes up within 30 days, it gets a dossier: what you asked, what you liked, what you rejected (never suggested again).
5. **Run the module** exactly as its `MODULE.md` says, then suggest the one natural next step (a route with an overnight stop → compare hostels in that city).

## Your data stays out of the repo

The profile and trip history are personal, so they never live in the skill folder (which gets overwritten on update, and is public here). Three locations, in order (writes go to the first existing one of 1–2; `profile.md` is read from the first location that has it):

1. the folder in `EUROPE_TRAVEL_HOME`
2. `~/.europe-travel/`
3. `europe-travel/user/` inside the skill (for uploading a private copy to Claude; git-ignored)

```
<data folder>/
├── profile.md          permanent: fixed facts, taste, happy & healing moments, lessons learned
├── history.jsonl       one line per lookup
├── places/<place>.md   dossiers
└── trips/<trip-id>/    trip.md + every page generated for that trip
```

Point `EUROPE_TRAVEL_HOME` at an iCloud or Obsidian folder to share it between devices and agents. Templates and the format are in [`europe-travel/memory/`](europe-travel/memory/). The author's own profile is published as an example in [`examples/profile-jiali.md`](europe-travel/examples/profile-jiali.md); the agent never uses it for anyone else.

## Setup

```bash
git clone https://github.com/JialiNong/europe-travel-skill.git
cd europe-travel-skill
npm run init                      # creates ~/.europe-travel/ with an empty profile (or let the agent interview you)
# or start from the example:
node europe-travel/scripts/travel.mjs init --from europe-travel/examples/profile-jiali.md
```

| Agent | How |
|---|---|
| **Claude Code** | Open the repo; `CLAUDE.md` and `.claude/skills/europe-travel` are picked up automatically. Or copy `europe-travel/` into `~/.claude/skills/`. |
| **Claude (claude.ai / desktop)** | `npm run package` and upload `europe-travel.zip` as a skill. To bring your profile along, first copy it to `europe-travel/user/profile.md` (the zip then contains your personal data, so don't share it). If you had the four separate skills installed, remove them so they don't compete for the same requests. |
| **Cursor / Codex / Gemini CLI** | Open the repo; `AGENTS.md`, `.cursor/rules/` and `GEMINI.md` point the agent at the entry point. |
| **ChatGPT** | Upload the zip to a custom GPT or a chat with code interpreter; the Python renderers need only the standard library. |

## Design decisions

| Decision | Why |
|---|---|
| **One entry point, four modules** instead of four skills | With separate skills, the agent had to guess which one to trigger and each one re-asked the same questions. One router reads the context once and passes it on. Modules still work alone. |
| **Two layers of memory: permanent profile + per-trip context** | "I never take overnight buses" and "this time I'm with a friend" are different kinds of facts. Mixing them made one-off exceptions leak into future trips. |
| **Dossiers only after a repeat** (2 lookups in 30 days) | Most places are asked about once. Creating a file every time would bury the few that matter. |
| **Happy & healing moments as data** | Recommendations reference concrete past experiences ("like the Copenhagen harbour ferry") instead of generic categories, and get better after every trip review. |
| **The agent writes data, fixed templates render the page** | Fewer tokens, the same layout every time, and every module's text fields go through the same HTML allowlist (`<b> <i> <a> <br>`, http(s) links only), so scraped text can't inject script into a shared page. |
| **Zero-dependency tooling** | `render.mjs` / `render.py` per module, one dispatcher (`scripts/render.mjs`) that picks the module from the JSON, and `scripts/travel.mjs` for the data folder. Node 18+ or Python 3 stdlib. |
| **Safety rules** | Never books, pays, logs in or enters personal data; never bypasses captchas; uses websites' normal interfaces only. Unverified prices are marked as such. |

## Project structure

```
europe-travel/                     ← the skill (zip this folder for Claude)
├── SKILL.md                       ← entry point: profile → dispatch → trip context → dossiers
├── memory/                        ← format + templates for profile, trip, place
├── examples/profile-jiali.md      ← the author's profile, as an example
├── scripts/
│   ├── render.mjs                 ← renders any module's JSON
│   └── travel.mjs                 ← where / init / log / recent
└── modules/
    ├── city-culture/  MODULE.md, schema/, template/, scripts/, examples/
    ├── town-stay/     …
    ├── route/         …
    └── hostel/        …
AGENTS.md · CLAUDE.md · GEMINI.md · .cursor/rules/ · .claude/skills/
index.html                         ← GitHub Pages index of the four demo pages
```

## Known gaps

- The multi-city outline answers in the conversation; it has no page template yet.
- `SKILL.md` and `MODULE.md` files are written in Chinese. Agents follow them in any language.

## License

MIT
