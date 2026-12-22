# Research brief: things to do near <CITY>, <DATES>

## PART 1: Shared instructions for every agent (read fully before searching)

**Party:** <GROUP> (ages, ability limits, size). They like: <PREFERENCES>. Dislike or exclude: <EXCLUSIONS>.
**Base:** <CITY>, <REGION>.

**Today is <TODAY>.** Target dates:

| Date | Day | Window |
|---|---|---|
| <DATE> | <DAY> | <all day / evening only / today so same-day only> |
| <DATE> | <DAY> | **BLOCKED. Skip entirely.** |

**Geography tiers (drive time from base):**
- Tier 1, local (preferred): <TOWNS, minutes>
- Tier 2, nearby city or bridge or toll away: <TOWNS, minutes>
- Tier 3, big city 35 to 50 min: include only if special
- Tier 4, stretch: label "stretch"; marquee items only

**Capture for every item:**
1. Name
2. Exact date(s) and start/end times
3. Venue and town (street address)
4. Price or ticket range; reservation needed; sold out or limited
5. Source URL you actually opened
6. Confidence: **High** official <YEAR> page lists the date; **Med** recurring schedule or <YEAR> third-party listing; **Low** past-year, social chatter or inferred
7. Phone number
8. One line on why it fits <GROUP>

**Verification rules (strict):**
- Confirm the listing is for <YEAR>. Prior-year info is Low, or leave it out.
- Recurring weekly events: map the weekday to the date and flag holiday-week cancellations. Default Med.
- Holiday closures: for any item on an eve or holiday, state the holiday hours found or "holiday hours not confirmed". Never infer from regular hours.
- No fabrication. Write "not found" instead of guessing. An honest short list beats a padded one.
- Research only: do not buy, register, sign in or submit any form.

**Output format (under ~600 words):** a compact table sorted by date, columns `Date | Time | Name | Town | Price/Tix | Conf | URL | Note`, then three lines: **Top 3 picks**; **Spillover** (great finds outside your lane, one line each); **Gaps** (what you searched and could not verify). Write to `results/<angle>.md`.

**Stay in your lane.** Each agent has one angle below. Put finds from neighbors' territory under Spillover.

## PART 2: Angles (one agent each)

Copy `angle-brief.md` once per angle. Typical set: 1 calendar of town and library events; 2 tourist-city events; 3 big-city events; 4 sports; 5 lights; 6 markets; 7 museums and indoor attractions; 8 bars, trivia, games; 9 food and holiday menus; 10 music and theater; 11 holiday-night options; 12 last day; 13 activities; 14 daytime; 15 news sweep.
