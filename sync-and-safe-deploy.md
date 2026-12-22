# Sync and safe deploy: live picks for a small fixed group

Optional add-on to the single-file page in `web-page-playbook.md`. Code lives in `sync/` (`sync/worker.js`, `sync/config.js`, `sync/wrangler.example.jsonc`, `sync/scripts/deploy-safe.mjs`, `sync/scripts/picks-data.mjs`, `sync/RUNBOOK-data-safety.md`, `sync/README.md`). Read those for exact behavior; this page explains the decisions. `sync/` holds the server side only: the client behavior described here (polling, footer, confirm flag) is a design for your page, not code in `starter/`.

Numbers for plan limits are marked "verify against current docs". Free tiers change.

## 1. When to add sync (and when not to)

Add it when:
- the group is small and fixed (here: five people, one list each),
- people will otherwise paste codes into a group text, and that step is the weakest part of the flow,
- you can accept one small server component and a short runbook.

Do not add it when:
- the page is a one-day handout and a plain copy of the list is enough,
- the audience is open (anyone can be a picker),
- nobody will own the deploy during the event.

The page must still work with sync off or down. Hearts save on the phone first. Sync only copies them around.

## 2. Architecture

One Worker serves the built page as static assets and answers a small `/api/picks` route. One KV namespace holds the data.

```
phone  --GET page-->  static assets (no Worker code runs)
phone  --/api/*--->   Worker  -->  KV (binding PICKS)
```

Key choices:

- **Worker with static assets, not Pages.** Config is `sync/wrangler.example.jsonc`: `assets.directory` points at the built page folder, and `run_worker_first` is set to `["/api/*"]`. Never set it to `true`. Past the daily request limit, Worker-first routes fail with 429, while plain asset requests stay free. Limiting Worker-first to `/api/*` keeps the page up when sync is out of budget.
- **One KV key per person**, named like `picks:v1:<Name>`. The value holds the list of pick ids, an update time, and a schema version. One shared key would cost fewer reads, but two people saving at once would overwrite each other, because KV is last write wins per key. With one key per person, only one person's own two devices can collide.
- **Last write wins per pick, not per list.** If two devices of one person each send their whole list, whichever lands last erases the other's recent hearts. Instead each save sends the full list plus `base`, the list as that device last saw it from the server. The Worker applies only the difference: stored list, plus what was added since `base`, minus what was removed since `base`. A heart on the phone and a heart on the laptop in the same minute both survive.
- **Remaining gap.** Two devices of one person saving through different Cloudflare locations within about a minute can still lose one pick, because KV is eventually consistent (about 60 seconds across locations; verify against current docs). Accept it and say "within a couple of minutes" in the helper text.
- **Names are a fixed list in the Worker.** A request for any other name is refused. The list lives in `sync/config.js`; keep the page's `USERS` the same.
- **Ids are validated**: a pattern, a length cap, a maximum count (about 300 per person), a body size cap. Unknown ids from a phone with an older page are kept and reported as a count, not shown.
- **Errors are always JSON** with a short code. At Cloudflare's own daily limit the reply may not be JSON, so the client treats anything unexpected as "down".
- **Response headers set by the Worker**: `Cache-Control: no-store`, no CORS headers at all. A `_headers` file in `dist/` applies to static assets only, not to Worker responses.

## 3. Guards against damage

The main risk is a bug (or a stale phone) that writes a shorter list and spreads it to every device. KV has no undo and no versioning, so the protection is built into the write path.

1. **Confirm flag for big removals.** A save that empties a list, or drops two or more picks that are more than half of it, is refused unless the request carries `confirm: true`. The decision uses the record in KV, not what the phone claims. Without the flag the Worker keeps the picks and returns the full list, which repairs the phone. Returning an error instead would leave the phone retrying forever.
2. **The page sends `confirm` only when each missing heart was tapped off by hand.** Never because of a name change, a reload, or a data reset.
3. **Snapshots with a TTL.** Before any save that drops a pick, the Worker copies the old record to `hist:v1:<Name>:<time>` and sets an expiry (14 days in this project). A save that only adds is copied at most once per person per 10 minutes. If the copy fails, the save fails and the phone retries. Snapshots are tiny.
4. **Phones refuse server answers that drop most of the local list.** If a response would remove two or more picks and more than half of the phone's list, the phone keeps its list and sends it back. The cost: a genuine mass removal on one device can be undone by the same person's other device. That is the right trade for a trip planner.
5. **Schema version.** Every record carries a version number. Older code that meets a newer version returns 503 instead of overwriting it.
6. **One bad record cannot break the others.** Reading five people tolerates one unreadable value.

Do not guard with an error on "any empty list": it blocks un-hearting your only pick.

## 4. Freeze switch and kill switch

One KV key, `ctl:mode`, with three values:

| Value | Reads | Writes | Use |
|---|---|---|---|
| absent or `on` | yes | yes | normal |
| `readonly` | yes | refused | investigating, restoring, comparing |
| `off` (or any typo) | refused | refused | kill switch |

- A typo counts as `off`, so a mistake fails safe.
- Setting it is one `wrangler kv key put` command with `--remote`. No deploy. Allow a minute or two to propagate.
- Off means sync is paused, not that the page is broken. The page keeps working and shows the footer state in section 6.
- Use `readonly` before any restore or bulk edit (section 9).

## 5. Free-tier arithmetic (method)

Do this on paper before launch. The numbers below are for a plan named Workers Free and KV Free; **verify against current docs**:

| Limit | Value to check |
|---|---|
| Worker requests | 100,000 per day (static asset requests are not counted against Worker-first routes) |
| KV reads | 100,000 per day |
| KV writes | 1,000 per day |
| KV deletes, lists | 1,000 per day each |
| Writes to the same key | 1 per second |
| Cross-location freshness | about 60 seconds |
| Daily reset | 00:00 UTC (convert to your local time and say so in the runbook) |

Method:

1. **Count calls per session.** One poll = one API GET. A GET that lists N people reads N keys, and bulk reads are billed per key.
2. **Normal day:** people x checks per person x keys per check = reads. Saves x writes per save = writes. A save reads the person's key and writes the key, plus a snapshot if it drops a pick.
3. **Heavy day:** devices x hours visible x 3600 / poll seconds = checks. Add a realistic burst of saves.
4. **Writes per save** is the key number. One normal save is 1 write. A save that removes a pick is 2 (record and snapshot). So heavy-day writes = saves + removals. With 500 saves, of which about 125 remove a heart, you land near 625 to 865 depending on how many removals also snapshot. That can be most of the 1,000.
5. **Reads alone** would allow hundreds of hours of visible page per day, so writes are the limit that matters.
6. If you cross a limit, KV operations of that type fail. Phones keep the picks and retry later. The page stays up.
7. **Limits are per account.** Other apps on the account share them.
8. Confirm the dashboard shows the free plan before you rely on "no charge".

## 6. Polling cadence, backoff, and visible state

- **Poll while the page is visible**, about every 45 to 60 seconds. Check once on returning to the page. Do not poll hidden tabs.
- **Debounce saves**: send 3 seconds after the last tap, or immediately when the page is hidden.
- **Backoff after failures**: double the wait, up to about 15 minutes. One miss is silent. After two, show one plain line.
- **Footer line, always present when sync is applicable**:
  - "Sync: on, last checked 4:08 pm"
  - "Sync: on, checking"
  - "Sync: paused, will retry"
  - "Sync: off"
  - Empty when the page is opened from a file or inside a frame.
- The "last checked" time is the time of the last good answer. People trust a clock more than the word "on".
- **Never trust a "sync on" setting without a network check.** A flag that says sync is on proves nothing. The live check in section 8 must make a real request.
- Reserve the footer's height so the line does not shift the layout.

## 7. Open mode versus shared-key mode

| | Open mode | Shared-key mode |
|---|---|---|
| Who can use the API | anyone who has the address | anyone with the address and the key |
| Setup | no secret | one Worker secret, and a link per person containing the key |
| Phone friction | none (pick a name once) | open the personal link first |
| Failure mode | none | expired or wrong key leaves a phone refusing; changing the secret takes time to propagate |
| Fits | five relatives, no sensitive data, address shared privately | a larger or less trusted group |

Pick open mode when the data is low stakes (a list of event ids per person) and the people are the only ones with the address. Say plainly what it means.

**Threat model, honestly:**
- The address is the only protection. Anyone who has it can read all five lists (they reveal where people plan to be and when) and can add, remove, or empty any list.
- A wipe is recoverable: the old list is snapshotted before any drop, and phones keep their own copies and refuse big server-side removals.
- A made-up list of junk ids can fill someone's list up to the cap. Unknown ids show as a count, and a restore with the exact option clears them.
- Someone could use up the day's free reads or writes. Sync then pauses until the daily reset. The page and hearts keep working.
- The Worker requires a custom request header and rejects cross-site requests (same-origin check, and the browser's fetch metadata). This stops other websites from reading or changing lists through a visitor's browser. It does not stop a script run by a person.
- Rate limiting per address is **approximate**: it is per running copy of the Worker and per location. It slows a casual abuser, not a patient one.
- Never put anything sensitive in a pick id. No names beyond the fixed list, no contact details.

Turning shared-key mode back on later needs no code deploy, only the secret and new links. After changing the secret allow 45 to 90 seconds; a check run too soon sees stale answers.

## 8. Safe-deploy script flow

Never run a bare `wrangler deploy`. Use `sync/scripts/deploy-safe.mjs <host>`. In a full build, also add a guard as the deploy's pre-step that refuses a bare deploy and a stale build.

Flow:

1. **Run the Worker tests** against a fake KV. Stop if any fail.
2. **Build** your page first, with the final origin in `SITE_ORIGIN` (section 11).
3. **Back up KV** to a file with `sync/scripts/picks-data.mjs`. Refuse to continue if the backup is empty or unreadable.
4. **Deploy** with Wrangler.
5. **Live check** with real requests:
   - the API answers in the expected mode, with the right refusals (no header, wrong origin),
   - each person's pick count is not lower than in the backup. A drop stops the script and points at the restore.
6. **Propagation wait.** If a secret was set or deleted, the check retries for up to about 90 seconds on 401 or 503 (usually it takes about 45). It prints one waiting line, then either passes or says to run the check again.
7. **Print the links last** and make that a separate step.

Script rules we learned the hard way:
- **Do not chain steps with `&&` when you need the output.** One failed step silently skipped the step that printed the links.
- Print each check's result even when a later one fails.
- With the kill switch set to off, pass a "paused" option so the last check expects the pause.
- Rollback is `wrangler versions list`, then `wrangler rollback <version id>`. It leaves KV alone. Pass the version id explicitly; deleting a secret can create a version of its own.

## 9. Backup and restore

- **Backup** is a JSON file of every `picks:` record and its snapshots, taken before each deploy and before anything risky. Keep it outside the public folder and out of git.
- **Restore** is `sync/scripts/restore-safe.sh`. It refuses to write unless the mode is `readonly` or `off` (frozen), so a restore cannot race live saves. Use the exact option to replace a list instead of merging.
- **Order**: freeze, take a fresh backup, restore, check counts, unfreeze, then tell people to reload.
- Full break-glass steps are in `sync/RUNBOOK-data-safety.md`.

**Clearing test data before launch:**
1. Clear site data on every test phone and browser first. Otherwise they send their lists again as soon as the server is emptied.
2. Take a backup.
3. Delete the `picks:` and `hist:` keys.
4. Remember that edge caches may show old reads for about a minute after a delete.

## 10. Address, rename, and teardown

**Address options**
- The free Cloudflare-provided Workers address is two labels: `<worker-name>.<account-subdomain>`. The account subdomain is shared by every Worker on the account, so choose it as carefully as the worker name.
- Free short-link services forward to the long address. Fine for a text message; the page's own origin stays the long one.
- A custom domain costs money and takes setup. Only worth it for something that lives past the event.

**Changing the account subdomain moves every Worker on the account at once, and the old address stops working immediately.** If you must rename it, deploy the renamed Worker first, confirm the new address, and then change the subdomain, or phones that saved picks lose their origin. Storage is per origin, so a new address means empty phone storage until sync restores it. Choose the final name before sending the first link.

**Teardown after the event**
1. Set the mode to off.
2. Take a backup and keep it somewhere private.
3. Delete the Worker (this also takes the page down).
4. List namespaces, then delete the picks namespace. This is permanent.
5. Remove any secret you set.
6. Records can also carry an expiry so they delete themselves shortly after the event; set it in the Worker.

## 11. Link preview and share image

A link in a group text should look like something.

- **Open Graph and Twitter tags** in the template: title, description, URL, image, card type `summary_large_image`.
- **One build setting, `SITE_ORIGIN`**, builds absolute URLs for the tags. Use no trailing slash. If it is wrong, the preview shows nothing.
- **Share image**: 1200 x 630 PNG, under 300 KB. Render it from a small HTML file with headless Chrome so it can be rebuilt.
- **apple-touch-icon**: 180 x 180 PNG for the Home Screen and some previews.
- **Header rule for images**: a cache time of a day for the PNGs, set in `_headers`. Make sure the rule replaces the global no-cache line rather than merging with it.
- **Test** by sending the link to yourself first. Messaging apps cache the preview per address. If it is wrong, resend with a changed query string.

## 12. Caching decision

- No service worker.
- Static assets are served with revalidate on every load; an unchanged page costs a 304.
- The page is one small file, so a full reload is cheap.
- A build stamp (hash) in the page, and a quiet "A newer version is available. Reload." line found by fetching the page with `no-cache`.
- iOS can restore a tab without a request, which is why the version line exists.

## 13. Action-triggered recurring animation

If you add a small recurring character or flourish, tie it to actions, not a timer.

- A global minimum gap between events (about 12 seconds).
- Per-trigger cooldowns (tab change 45 s, save 30 s, scroll rest 60 s, return after absence 90 s).
- Busy states block it: scrolling, typing, a toast or bubble open, page hidden, a request in flight.
- Nothing when idle. No timer, no loop, no animation frames while nothing happens.
- Off with reduced motion, and with a remembered Motion toggle.
- Never cover text or intercept taps.
- Test that an idle page for over a minute fires nothing.

## 14. QA checklist

Before deploy:
1. All tests pass.
2. **Cold review** by a fresh agent that did not write the code (section 7 of `agent-orchestration.md`). Give it the code and the runbook, not your conclusions.
3. Mobile at 320 and 375 px, no horizontal scroll. Tab labels must fit at 320.
4. Backup taken. Restore rehearsed on local KV.
5. Link preview checked locally.

After deploy:
1. Run the live check script, not just a manual look.
2. **Five-person live test**: each person's page (or a scripted stand-in) picks a name, saves hearts, reloads, and sees the others. Cover two devices for one person, two tabs, a hidden page that returns, an un-heart that stays gone, and attempts without the header or from another origin.
3. **The tester removes the hearts it added** so real lists start clean. Use a backup compare to confirm.
4. **Test on real Safari on a real phone.** Desktop Chromium tests miss WebKit quirks, and some DNS or network filters block a brand-new Workers address.
5. When clearing test data: **clear the phone's site data before emptying the server**, or phones re-send their lists.
6. **Take a backup first.**
7. Edge caches can show old reads for about a minute after deletes. Wait before concluding a delete failed.
8. Run the live check again the morning of day one.

## 15. API shape (for briefs and tests)

Keep the surface tiny so a cold reviewer can read all of it.

| Route | Purpose |
|---|---|
| `GET /api/picks` | Returns every listed person. A person who never synced shows as null |
| `PUT /api/picks/<Name>` | Body holds the full list, `base` (the list as last seen), the base time, and optionally `confirm` |
| anything else under `/api/` | 404 or 405 |

Rules for every route:
- A required custom header must be present, or the answer is 403.
- A request the browser labels cross-site is refused.
- Only JSON bodies are accepted; other types get 415, oversized bodies get 413.
- A rate-limit refusal is 429 with a "slow down" code.
- Every error body is `{ok:false, error:<code>}`, never free text.

Tests should assert rules, not data: "a save that empties a list without confirm keeps the list", "an unknown name is 404", "a record with a newer version is not overwritten".

## 16. What to tell the group

Short, in the first message, nothing about servers:

- "Open the link in Safari. Pick your name once. Tap the heart to save. Your picks show up for everyone within a couple of minutes."
- "The footer says when your phone last checked. If it says paused, your picks are still on your phone."
- "Everyone sees everyone's picks. Do not put anything private in them."

If you used personal links, send each person only their own link.

## 17. Break-glass quick reference

Keep these as commands in `sync/RUNBOOK-data-safety.md`, not in your memory.

1. Something looks wrong: set the mode to `readonly`. Reads keep working and writes stop.
2. Take a backup file, then compare counts per person against the last backup.
3. If a list was damaged, restore it from the snapshot or the backup with the restore script (needs a frozen mode).
4. Check the live site with the check script, then set the mode back to on.
5. Tell people to reload. Phones with a longer list will send it back, which is the intended repair.
6. If the Worker code is the problem, roll back to a named version. KV is untouched by a rollback.
7. If the namespace itself is gone, only backups and phones hold the data. This is the one case the design does not cover, which is why a backup comes before every risky step.
