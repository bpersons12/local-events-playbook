# Chrome sweep brief (Claude in Chrome)

Today is <TODAY>. Sweep the sources that fetch tools could not read. **Read-only. Open your own new tab and close it at the end. Do not sign in, book, buy or submit anything. Stop at quantity or checkout screens. If a login wall or a CAPTCHA appears, record "blocked" and move on.**

## Sources to open
1. Aggregators that returned 403 or a blank page: <URLS>
2. Instagram profiles (logged out): <HANDLES> (record the date of the newest caption; flag accounts with no posts in a year)
3. Facebook pages (expect a login wall; record "blocked")
4. Ticketing or availability pages for <VENUES> on <DATES>, with <N> seats (stop before checkout)
5. Calendar pages that rendered as images or embeds: <URLS>
6. Cinema listings for <THEATERS> on <DATES>

## Output: `results/chrome-sweep.md`
1. Table: `URL | Result (Read OK / blocked / DNS failure / parked domain / redirect to spam / wrong handle)`
2. Item rows, one per line:
`UPDATE|NEW|REMOVE · title · days · area · type · time · address · price · phone · source URL · H/M/L · evidence (e.g. IG post Dec 22 <YEAR>) · fits <GROUP> Y/N · note`
3. Dead sources, so nobody retries them.

Do not edit `src/data.js`. The data owner merges your rows.
