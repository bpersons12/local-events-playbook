# Local events playbook

A reusable method for "what is happening in <place> between <dates>, for <group>?", plus a small shareable web page to hand the answer to that group. It was distilled from one real run: a holiday week for a small group, researched by about 40 agents in a few hours and shipped as one static HTML file with save-and-compare picks.

Live sync across phones is optional; see `sync-and-safe-deploy.md`. Everything here is generic. Nothing in it is an account detail, a credential, or a real person's data.

## Quick start: 10 steps from "new trip" to "link sent"

1. **Define the inputs.** City or region, exact dates (and blocked or evening-only days), group size, ages, tastes (music genre, food, games, sports teams), distance tiers, and the fixed list of people who will pick. Write them into `templates/research-brief.md` (replace the `<PLACEHOLDERS>`).
2. **Pick the host and the name list now.** Decide where the page will live (see `web-page-playbook.md`, Hosting) and who the pickers are. Both change code and copy, so late changes cost rework.
3. **Wave 1 research.** Launch 10 to 15 cheap agents in parallel, one angle each (`templates/angle-brief.md`): town calendars, venue sites, music, food and holiday menus, lights, museums, games, sports, movies, daytime.
4. **Review the research.** Run a coverage audit, a recency check, and a persona review (`agent-orchestration.md`). Write `lead-synthesis.md`: corrections, removals, additions, known gaps.
5. **Sweep blocked sources.** Use Claude in Chrome for 403, JS-only and login-walled pages, and Meta AI on a phone for Facebook (`templates/chrome-sweep-brief.md`, `templates/meta-ai-prompts.md`).
6. **Curate.** Apply the bar in `templates/curation-brief.md`. Cut chains, bare "open" listings, stale years, anything with no link or phone. 100 good items beat 150.
7. **Build the page.** Copy `starter/`, replace `src/data.js`, set `USERS`, run `node build.js` and `node tests/test-logic.js`. One agent owns `data.js`, another owns the UI.
8. **QA.** Run the checklist in `web-page-playbook.md`: tests, 375 px browser check, iOS Simulator, print, no-JS, link check, one more recency pass on the top picks.
9. **Host it.** Deploy the single file to a static host you own. Open the live URL on a phone. Confirm saves survive a reload. If you added sync, use the safe-deploy flow in `sync-and-safe-deploy.md`.
10. **Send the link** in the group text, with one line: "Open in Safari, not inside Messages. Tap the heart to save. Tap Send my picks when done." Re-verify the top 10 the morning of day one.

## Index

| File | What it covers |
|---|---|
| `research-playbook.md` | Layered search method, what worked and failed, verification rules, confidence levels, tips by topic, Chrome and Meta AI use |
| `agent-orchestration.md` | Fan-out pattern, roles, file ownership, curation bar, common mistakes, brief templates |
| `web-page-playbook.md` | Page architecture, data schema, design and copy rules, picks feature, mobile and QA checklists, caching, hosting |
| `sync-and-safe-deploy.md` | Optional live sync for a fixed group: Worker plus KV design, guards, freeze switch, free-tier arithmetic, threat model, safe deploy, backup and restore, link preview, QA |
| `lessons.md` | What we would do differently |
| `templates/` | Fill-in briefs: research, angle, Chrome sweep, curation, Meta AI prompts |
| `starter/` | Runnable generic page with six fictional items and tests |
| `sync/` | Worker, example config, deploy and backup scripts, tests and runbook for the optional live sync (see `sync-and-safe-deploy.md`) |

## Using the starter

```bash
cd starter
node build.js            # writes index.html (single file, no network calls)
node tests/test-logic.js # rule checks
open index.html
```

Node 18 or newer, no dependencies, no `npm install`.
