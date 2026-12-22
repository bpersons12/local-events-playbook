# Starter

Generic version of the events page. All content is fictional (Maple Harbor, Port Alder; phone numbers 555-01xx).

```bash
node build.js            # src/* -> index.html (single file)
node tests/test-logic.js # rule checks, should end "0 failed"
```

## Customize
1. `src/data.js`: replace `DAYS`, `AREAS`, `TYPES`, `E`, `TIPS`. Keep the field meanings in `../web-page-playbook.md`.
2. `src/logic.js`: set `USERS` (the fixed picker list; placeholder `['Alex','Blake','Casey','Drew']`), optional `NEAR` nicknames, `DAY_LABELS`, and the storage keys and code prefix (`trip.*`, `TRIP1`) if you run more than one trip on one host.
3. `src/ui.js`: set `COMBINER` (the person who builds the combined list), the title strings (`Maple Harbor Weekend`), the hero sentence. Day keys `22`..`27` are hard-coded in `WEEKDAY`, `parseHash` and `todayView`; change them together.
4. `src/template.html`: title, description, no-JS text.
5. Add a test for every data rule you adopt.

## Notes
- `index.html` is generated; do not hand-edit it.
- The test that forbids network calls must change if you add a backend.
- Dec 26 is a "blocked day" in the example; remove the rule from tests if yours is different.
