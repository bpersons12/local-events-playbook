# Web page playbook: a simple shareable events page

Goal: one self-contained HTML file a group can open on a phone, browse by day, and save picks with a heart. For a small fixed group, picks can sync live; see `sync-and-safe-deploy.md`. Working page code is in `starter/`; the sync server and deploy scripts are in `sync/`.

## 1. Architecture

```
src/data.js       content only: DAYS, AREAS, TYPES, ALIASES, E (items), TIPS
src/logic.js      pure functions, no DOM: sorting, keys, storage, share text, merge. Unit-tested
src/ui.js         DOM rendering and events
src/style.css     one stylesheet
src/template.html shell with /*CSS*/ /*DATA*/ /*LOGIC*/ /*UI*/ /*NOSCRIPT*/ markers
build.js          inlines everything into index.html (no network calls)
tests/test-logic.js  node-only checks, no framework
```

Why: one file works at any URL, in a text message preview with JS off (no-JS list), and prints. Content lives apart from code so one agent can own `data.js`. `logic.js` has no DOM so tests run in plain Node with `vm`. Edit, run `node build.js`, run the tests.

## 2. Data schema (one object per item in `E`)

| Field | Meaning |
|---|---|
| `id` | Stable slug. Never an array index. Saved lists store ids |
| `t` | Title |
| `d` | Day keys it occurs: `'22','23','24','25','27'` or `'any'` |
| `a` | Area: `loc` (local), `new` (next tier), `far` |
| `y` | Type key from `TYPES` (food, music, trivia, lights, games, shows, movies, out, sports) |
| `c` | Confidence `h` / `m` / `l`. Not shown to users; drives ranking and the curation bar |
| `s`, `e` | Start and end, `'HH:MM'` 24 h, or null |
| `w` | Human time text (`7–9 pm`) |
| `part` | `am` / `mid` / `eve` for untimed items so they sort into Morning, Midday, Evening |
| `where`, `addr` | Venue and town; street address for the Maps link |
| `pr` | Price text |
| `ph` | Phone string, or `[[label,number],...]` |
| `l`, `l2` | Source link and an optional second source (booking page) |
| `n` | One plain note |
| `cta` | What to do plus the exact question. Required for Low and for ranked non-High |
| `ev` | Evidence string with a date. Shown as "Checked Dec 22, 2026" |
| `dr` | Drive minutes (estimate) |
| `rank` | `{day: 1..5}` top picks for that day. 3 to 5 per day, time-sorted |
| `book`, `call` | Tags "Book ahead", "Call first" |
| `flex` | Can leave early or seat early. Not flagged late |
| `late` | Explicit late override. Late means ends after 21:30 |
| `mus`, `genre` | Appears in the day's Live music block; genre label |
| `fav` | Group favourite line |
| `ALIASES` | `{oldId: newId}` so a list saved before a merge still imports |

Day keys (`'22'`...) are strings tied to the view names (`d22`). To use other dates, change `DAYS`, `WEEKDAY`, `parseHash` and `todayView` in `ui.js` together.

## 3. Design principles that survived feedback

Early versions (cards, carousels, modals, badges, a hero star, a festive spec) were rebuilt twice. What stayed:
- **NYT-interactive plainness.** Serif headings, text, thin rules. A dateline and a plain H1. No hero art, no how-to line, no callout intros.
- **Time-first rows**: `time | title, place, up to two tags | heart`. Tap a row to expand in place: hours, Maps link, tap-to-call phone, price, source, checked date, note, next step.
- **Top picks per day first**, across all areas, time-sorted. Then areas as **closed disclosures** (`<details>`), each with Morning / Midday / Evening / Time not listed. All closed on load.
- **No modals.** No name gate. Back swipe and scroll behave.
- **No all caps.** Sentence case everywhere.
- **One accent color**, light theme only. No dark mode, no gradients, no emoji icons.
- **No AI-tell callouts or pills.** No count pills, no "Best pick" badges.
- **Tags limited to**: Call first, Book ahead, Unconfirmed. (Late is shown as plain text.)
- A **"Where to check"** box for the gaps: phones to call and calendar links.
- A **Live music** block per day (by time, with genre and end time), for the family member who cares.
- A **Games on TV / in person** group, never in top picks unless a primary-team or high-profile game.
- Heart **Save** instead of the word.

### Copy style guide (8 bullets)
1. Write like a sibling who did the homework and is texting it. Facts first: time, place, price, what to do next.
2. Short sentences, one idea each. No semicolon chains.
3. No adjectives unless they are facts ("heated", "free", "21+"). Cut cozy, classic, lively, charming, splurge.
4. No exclamation marks, no emoji, no "Copied!".
5. Call lines are plain instructions: "Call 555-0100 and ask for a table for 5 at 5:00."
6. Say what is known and what is not in one clause: "Hours not posted. Call to check." Drop research words: confidence, evidence, CTA, snippet, roundup, listing, "fetched".
7. Never address family roles inside item text ("suits the parents", "good for grandparents"). Everyone reads the same page. Use facts: "ends 9:15, home by 10". Treat places neutrally: drive time, never "a stretch".
8. Say "not listed" for missing data, never "Not found". Dates as "Dec 25", times as "5:00 pm".

## 4. The picks feature

- **Fixed user list** (`USERS` in `logic.js`; placeholder array in the starter). A near-match map (`NEAR`) accepts a common spelling variant of a listed name.
- **Who's picking** appears **once**, at the top of the page, not on every tab. First heart tap with no name saves anyway and scrolls to that block.
- **Heart save**: 44 px button, `aria-pressed`, "Saved" text in the expanded row.
- **Per-day keys**: an item on several days saves under the item id plus a day suffix after an at sign (for example `lantern-lights` with day 23), so each day is separate.
- **Share text** (readable first, code last):
```
FAMILY PICKS from Alex, Dec 22, 2026
Wed Dec 23 | 7 pm | Jazz trio at Sample Bistro | Sample Bistro, Port Alder | id:jazz-trio-bistro
CODE: TRIP1:Alex:jazz-trio-bistro,<id-with-day-suffix>
```
- **Live picks via sync, plain copy of the list.** With sync on (`sync-and-safe-deploy.md`), each person's hearts save to the server under their name and every phone shows the others' picks on a Family view within a minute or two. Sharing means the live view, not pasting and combining codes. Keep a plain copy-the-list button (readable text, no code) for sending a list to someone outside the group. The starter's paste-and-combine code is the no-server fallback only.
- **Hearts** are the only pick control. Un-hearting must stay un-hearted: the server merges per pick, so a removal carries over and is not revived by another device.
- **Sticky name.** Choosing a name once is remembered on that phone. A name change turns sync off until the person turns it back on, so one person's picks are never added to another's list.
- **Personal `#u=<Name>` links.** Send each person a link ending in a fragment with their name. Opening it preselects the name and starts sync with no setup. The plain address also works; the person picks a name once. The fragment is never sent to the server.
- **Storage**: `localStorage` with an in-memory fallback if it throws (Private Browsing, previews). A notice tells the user when saves will not persist. Storage is **per origin**: a new URL starts everyone empty, so say "Your picks live on this phone only. Send them to the family." in the helper text.
- Importing relies on ids being stable: `ALIASES` + tests.

## 5. Mobile checklist (iPhone first)

- Test at **375 px** and 320 px; `scrollWidth === innerWidth` (no horizontal scroll).
- All tap targets **at least 44 px** (hearts, tabs 52 px, buttons).
- Body text at least 16 px; secondary text not under 14 px; inputs 16 px to prevent zoom.
- `viewport-fit=cover` and `env(safe-area-inset-*)` padding; sticky day bar under 56 px.
- `tel:` links on phones, Apple Maps links on addresses, `format-detection` off so numbers are not double-linked.
- No nested sideways scrolling. No carousels.
- No-JS fallback (`<noscript>` list of every item by day), and a print view (every item once per day).
- Tell people: "Open this link in Safari, not inside Messages."

## 6. QA checklist

1. `node tests/test-logic.js` passes; tests assert rules, not ids.
2. Browser at 375 and 1024 px: no console errors; hearts persist after reload; Saved, Family, share, import with Undo.
3. iOS Simulator (Safari): taps, safe areas, keyboard, text selection, share sheet or copy fallback.
4. Print preview and JS-off view list every item (test compares counts).
5. Link check: every `l` and `l2` returns 200, or is recorded as known-blocked; Maps and `tel:` links well formed.
6. Blocked-day rule: nothing on blocked days; nothing on the holiday evening before the window opens.
7. Data rules: ids unique, every Low item has a CTA, every item has an evidence date.
8. Recency pass: re-open the top 10 sources the morning of day one.
9. Search the built page for stray credentials and personal data.
10. Open the live URL on a real phone before sending it.

## 7. Caching

- **No service worker.** It shows the stale copy first, the failure you most want to avoid.
- Use a static host's default headers (revalidate on every load; unchanged page costs a 304).
- Show an **"Updated <date>"** stamp from a build hash, and a quiet "A newer version is available. Reload." line, found by fetching the page itself with `cache: 'no-cache'` (not `no-store`, not a separate `version.json`).
- **Two-tab bug**: each tab reads picks once and writes the whole list back, so saving in tab B erases tab A's save. Re-read storage before each write (or listen to the `storage` event).
- iOS can restore a tab with no network request, so a tab left open since day one may be stale; the version line handles that.
- Home Screen web apps have separate storage from Safari: do not promote adding to Home Screen.

## 8. Animation: what is purposeful

Ship only motion that answers a tap or follows the scroll; nothing that starts alone, loops or covers text. Good: heart "pop" 150 ms, "Copied" line fade 250 ms. Cut: falling snow, flickering lights, auto-playing anything. If a decorative flourish is requested, keep it small, off in print and behind a remembered "Motion" toggle, and honor `prefers-reduced-motion`.

## 9. Hosting options

| Option | Fit | Trade-offs |
|---|---|---|
| claude.ai artifact | Fast draft for the owner | **Owner-only** unless shared from claude.ai; the group cannot open a copy-pasted link. Storage may throw; no service workers, `window.print` or Web Share |
| Netlify Drop (drag a folder or file) | Easiest public URL | Claim the project (needs an account) or it can expire. Dropping updates on the same project keeps the URL. Default revalidating headers |
| GitHub Pages | Free, versioned | `max-age=600`: a copy can be 10 minutes old. Needs a repo; the repo or Pages site may be public |
| Cloudflare Pages | Free static hosting | Unclaimed drag-and-drop previews are short-lived; keep default headers |
| Netlify Functions + Blobs | Picks synced across phones (no pasting) | Adds a server: you must handle name validation, abuse, size limits and privacy; free-tier limits apply; the "no network calls" test must change |
| Cloudflare Worker with static assets and KV | Live picks for a small fixed group, free tier | Same server duties, plus a runbook. Method, guards and deploy script in `sync-and-safe-deploy.md` and `sync/` |

Caveats:
- Moving hosts changes the origin, so saved picks are lost. Choose the host before sending the link.
- Free tiers can change; check current limits before depending on them.
- A static single file needs no backend. Sync is a nice-to-have for 4 to 5 people; add it only if you will own a deploy and a runbook (`sync-and-safe-deploy.md`).
- If the host account is deleted, the URL dies. Keep `src/` and `build.js` in a repo so you can redeploy.
- Do not put account details, tokens or personal data in the page or this repo.
