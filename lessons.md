# Lessons: what we would do differently

Candid list from one run (about 40 agents, 100 curated items, 4 design passes).

## Research
1. **Start with Chrome for blocked sources.** Several early waves burned time on 403s, JS-only pages and image-only calendars, then Chrome read them in minutes. Open venue Instagram pages (logged out, dated captions) and ticket pickers first.
2. **Search by taste, not by category.** "Live music" found almost nothing; genre, setting and musician name found the real leads.
3. **Ask for exclusions on day one.** Sports teams, genres, "no dance lessons", mobility limits and "home by 9:30" arrived after the first draft and forced removals.
4. **Ask Meta AI earlier**, with the fixed reply format and required post dates. It surfaced Facebook-only leads, but never trust it without a link.
5. **Record dead sources** (parked domains, spam redirects, no DNS) so no agent retries them.
6. **Check the address.** A same-named restaurant in another state nearly shipped.
7. **Check the evidence date on every Instagram or news item**, and keep it in the data.

## Process
8. **Curate before design.** We polished layout around 153 items, then cut to 101. Do the curation pass first; the design gets simpler when the list is honest.
9. **Decide host and name list early.** The first plan assumed a private artifact that the group could not open; the name list changed share text, import and tests.
10. **One agent per file.** Collisions on `data.js` and `ui.js` cost hours. Everyone else writes a patch file.
11. **Do not rerun generator scripts** after hand edits; they rebuild from an old backup. Back up before every merge.
12. **Tests should check rules, not ids.** Tests tied to deleted ids broke on every curation.
13. **Keep a name-to-id table of agents** and check it before sending a message. One correction went to the wrong agent.
14. **Write the lead synthesis early** and say it overrides older reports.
15. **Plan a final recency pass** for the morning of day one. Same-day hours change.

## Design and copy
16. **Start plain.** We built cards, carousels, modals, badges and festive decoration, then removed most of it after feedback. Begin with the NYT-style list.
17. **Cut research language from the page.** No confidence badges, "unconfirmed" everywhere, or "CTA". Users want: time, place, price, phone, next step.
18. **Say "who is picking" once** at the top, not per page.
19. **A "to call first" block repeated the tags.** Keep the tag and an inline phone, drop the block.
20. **Wording for older relatives matters**: big targets, a text they can read, no pasted codes unless needed.
21. **Decorative animation is the first thing to cut.** Keep only motion tied to a tap.

## Hosting and data
22. **Storage is per origin.** Changing the URL after people saved picks loses them; pick the host before sending.
23. **Fix the two-tab storage bug up front** (re-read before write).
24. **Pasting codes is the weakest step.** If sync matters, plan it from the start (`sync-and-safe-deploy.md`) rather than after the design.
25. **Verify on a real phone**, not only a simulator, before sending.

## Sync and deploy
26. **Secrets take about 45 seconds to propagate.** A check run right after setting or deleting one sees old answers. The deploy script waits up to about 90 seconds before it calls that a failure.
27. **A failed step in a chain silently skipped the step that printed the links.** Do not chain checks with `&&` when you need the output. Run steps one by one and print each result.
28. **Never trust "sync on".** A flag proves nothing. Do a real network check and show the last good check time in the footer.
29. **Collision rule for agents sharing files.** One owner per file, patch files for everyone else, and say so in each brief. Two agents in the same file lost work again.
30. **Use the safe-deploy script, not a bare deploy.** It tests, backs up, deploys, then checks the live site against the backup.
31. **Mobile at 320 px.** Tab labels that fit at 375 scrolled sideways at 320. Test both, and shorten labels (a bare count instead of a word plus count).
32. **Test on real Safari.** Chromium tests miss WebKit behavior, and DNS or network filters can block a brand-new Workers address. Check on a real phone on cellular as well as Wi-Fi.
33. **Clear phone site data before emptying the server**, or phones send their lists straight back. Take a backup first.
34. **Subagent claims are data, not approvals.** The lead verifies before any deploy.

## Cheat sheet
Chrome first, taste-based search, curate first, host and names decided at step 2, one agent per file, rules-based tests, plain design, a final recency pass, and safe-deploy over bare deploy.
