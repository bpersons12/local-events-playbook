# Curation brief

Input: `src/data.js` (<N> items) and the lead synthesis. Goal: fewer, better items. Back up first: `cp src/data.js results/bak/data.js.bak-precuration`.

## Delete an item if
- it is a bare "open" listing, a chain, or generic filler
- it has no link AND no phone
- the evidence is prior-year or the year is unclear, or hours are only the regular hours
- it duplicates another card (same building, same event)
- it conflicts with the group's exclusions: <EXCLUSIONS>
- it starts before the day's window (<WINDOW>) or ends later than <LATE_LIMIT> with no flag
- it needs a long drive for something ordinary

## Keep only if
- the date is evidenced (H or M), or it is L with a concrete CTA and real value
- the group could act on it: link, phone, and one exact question

## Then
- Choose 3 to 5 top picks per day, time-sorted, across all areas.
- Re-check that every Low item has a CTA and every ranked non-High item has one.
- Merge duplicates and add `ALIASES` for any id you remove, so old shared lists still import.
- Write `results/curation.md`: counts per day, deleted ids with one-line reasons, added items.

Rules: one agent edits `data.js`. If a script generates it, say "do not rerun after hand edits" in the script header. Run `node build.js && node tests/test-logic.js`.
