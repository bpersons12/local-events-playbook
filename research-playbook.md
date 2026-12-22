# Research playbook: finding current events in a place

Goal: a short list of things that are really happening on specific dates, each with a time, a place, a price, a phone number and a source you actually opened.

## 1. The layered method

Work top-down. Higher layers are cheap and broad; lower layers are slow and specific. Stop adding layers for a topic when two layers agree.

| Layer | Sources | Notes |
|---|---|---|
| 1. Official aggregators | State or regional tourism site, county tourism council, chamber of commerce | Best "dated 2026" evidence. Detail pages found by search often read better than the index page, which may not render |
| 2. Town and public calendars | Town hall, parks and recreation, public library, school and university calendars, church bulletins | Often image-only or stale. Library calendars say what is closed |
| 3. Local news and "this week" lists | Local papers, TV station lists, community Patch-style sites | Check the publish date. Year-end roundups from last year are everywhere |
| 4. Venue sites | Brewery, winery, restaurant, theater, museum, mansion or attraction pages | The source of truth for hours and prices. Look for a "holiday hours" or "events" page |
| 5. Venue Instagram | Open each profile logged out | Gives dated captions: the best proof that something is on this week. Note the post date |
| 6. Venue Facebook | Login wall | Use a signed-in browser (Claude in Chrome) or Meta AI on a phone |
| 7. Ticketing and booking pages | Reservation and ticket pickers, cinema listings | Show real availability and holiday-only menus. Stop before checkout |
| 8. Musicians' own sites | Gig pages for a named performer | Often the only place a weekly jazz set is listed |
| 9. Regional music listing sites | Local jazz or live-music calendars (some embed a Google Calendar that Chrome can read) | One regional listing site beat three national aggregators |
| 10. Eventbrite and similar | Eventbrite, Songkick, Bandsintown, AllEvents, JamBase | Low yield for small venues. Many return 403 or zero results |

## 2. What worked and what failed (this run)

Worked:
- Instagram profiles opened logged out in Chrome, with captions dated within days.
- Official venue "live events" pages; ticket pickers for prices and sold-out status.
- A regional music calendar embedded as a Google Calendar.
- Meta AI for leads that no search engine could see (see section 8).
- Searching a musician's name instead of the venue.

Failed or misleading:
- **403 and JS-only sites**: several aggregators and venue sites returned 403 to fetch tools or rendered nothing without JavaScript. Retry in a real browser before giving up.
- **Stale roundups**: "Things to do this Christmas" pages from the previous year, with identical event names.
- **Snippets with no year**: a search snippet that says "Dec 24" proves nothing.
- **Parked or dead domains**: a local events site was a domain-for-sale page; another had no DNS; another redirected to a spam site. Record these so nobody retries them.
- **Wrong-place matches**: a restaurant with the right name in another state. Always check the address.
- **Chains and generic "open" listings** as filler: "restaurant X is open Dec 24" is not an event. Cut them.
- **Closed venues** still listed by aggregators. Check the newest social post.

## 3. Verification rules

1. **Year check.** The page must say the target year, or have a dated post in the last 3 weeks. Prior-year info is Low at best.
2. **Evidence date.** Store a short evidence string with a date: `Official page, Dec 22` or `Instagram post, Dec 21`. It is what the page shows as "Checked <date>".
3. **Never infer holiday hours from regular hours.** If the holiday hours are not stated, write "hours not posted, call".
4. **Hours conflicts.** When two sources disagree (official page vs listing site), keep the official one, say so in the note, and add a call-first line.
5. **Recurring events.** Map the weekday explicitly ("Wednesday trivia, so Dec 23") and flag holiday-week cancellations. Default to M.
6. **Do not fabricate.** Missing time, price or phone: "not listed". An honest short list beats a padded one.
7. **Read-only.** No sign-ins, bookings, purchases or form submissions during research.
8. **Verify the top picks twice**, by a second agent, and again on the morning of day one.

## 4. Confidence levels and "call first"

| Level | Meaning |
|---|---|
| H | Official page or the venue's own dated post lists this date |
| M | Recurring weekly schedule, or a current-year third-party listing not confirmed on an official page |
| L | Past-year info, social chatter, inferred, or a single unverified post |

Rules that worked: every L item needs a CTA with an exact question ("Call 555-0100 and ask if the Wednesday set runs on Dec 23"); every ranked non-H item needs one too. On the final page the H/M/L labels were removed from the UI. Only three plain tags remain: **Call first**, **Book ahead**, **Unconfirmed**. Confidence still drives ranking and the curation bar. (Feedback: "what is the point of the call-first block?" The block was dropped; the tag and an inline phone number stayed.)

## 5. Holiday-specific tips

- **Christmas Eve**: most attractions close by 2 pm. Restaurants run set menus (often prix fixe, email-only reservations). Breweries and wineries may open a short day.
- **Christmas night**: very thin. Verified options were a few reserved dinners, a couple of cinema openings, and light displays. Say so on the page rather than padding.
- **Cinema**: new releases open Dec 25. Showtimes are often not posted until a day before.
- **Month-end blocked days**: do not list anything on a blocked day. Mention a conflict (a game on the blocked day) in one line only.
- **Early-year listing windows** ("Nov 27 to Dec 26, Fri and Sat") do not confirm a specific date. Call.

## 6. Topic recipes

- **Music by genre.** Do not search "live music". Search by taste: jazz, blues, oldies, folk, bluegrass; by setting: hotel lounge, brunch, winery, piano bar, VFW or Elks hall; and by musician. Add a `genre` and end time to each row so the page can show a "Live music" block per day.
- **Food specials.** Search "Christmas Eve dinner <town> <year>", then open booking pages (OpenTable, Resy, Tock) for the date. Capture price per person, seating times, and whether booking is email-only.
- **Daytime and morning.** Run a separate pass for 8 to 11:30 am and 11:30 to 4 pm: brunch, coffee, matinees, museums, wineries and breweries open by day, walks. Record dated hours.
- **Games.** Bars with trivia, arcades, simulators, bowling, shuffleboard. Give the group's physical limits (mobility, standing time) a flag.
- **Museums, memberships and reciprocals.** Check if anyone holds a membership. Record what it includes (free general admission? discounted specials only?), the reciprocal program, ID requirements, and holiday closures.
- **Movies.** Keep acclaimed releases only (critic score threshold, say 85 percent on a review aggregator). Name the one or two theaters, link the showtime page, and say "showtimes not listed" when true.
- **Sports.** Filter by the group's teams only, plus truly high-profile games. List date, time, channel, and whether it is home or away. Say honestly that no bar is confirmed to show it.

## 7. Using Claude in Chrome for blocked sites

- Work in your **own new tab**; do not touch the user's tabs.
- **Read-only.** Navigate, read page text, screenshot. No sign-in, no booking, no form submission; stop at a quantity picker or availability screen.
- Log out of social sites first, or accept the login wall; do not sign in.
- Record each source as read OK, blocked, or wrong handle (a table in `chrome-sweep.md`).
- Convert findings into rows: `UPDATE | NEW | REMOVE`, item, day, time, address, price, phone, link, confidence, evidence date.
- Use `templates/chrome-sweep-brief.md`.

## 8. Meta AI (Muse) prompt pattern

For Facebook and Instagram content that nothing else can see: paste a prompt into Meta AI on a phone, one prompt per fresh chat, and paste the reply back.

Pattern (full text in `templates/meta-ai-prompts.md`):
1. Today's date, location, the dates needed, "posts from the last 3 weeks only, nothing from last year".
2. A named list of venues, plus "also find adjacent options within 60 minutes, at least 15".
3. A **fixed pipe-separated output** with a link and a post date per line, so replies are mergeable.
4. "SEEN or COULD NOT SEE" per place; "unknown" for anything not actually seen; "do not infer hours from regular hours".

Limits: it guesses and sometimes invents. Treat every reply as leads. Require a link and a post date for each claim, require "not sure" as an allowed answer, and downgrade to M or L until a venue page, a dated post you can open, or a phone call confirms. In this run Meta AI confirmed several items and surfaced new leads, but it also contradicted official pages on a few points.

## 9. Output of a research angle

Compact table sorted by date: `Date | Time | Name | Town | Price/Tix | Conf | URL | Note`, then three lines: **Top 3 picks**, **Spillover** (finds outside the angle), **Gaps** (what you searched and could not verify). Under 600 words.
