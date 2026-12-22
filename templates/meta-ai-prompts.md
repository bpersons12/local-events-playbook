# Meta AI (Muse) prompts

Paste on a phone, one prompt per fresh chat. Fixed pipe-separated replies so the answers can be pasted back and merged. Treat every reply as unverified leads: require a link and a post date, allow "not sure", and confirm by venue page or phone before ranking above M.

## Prompt A: verify named venues
Today is <TODAY>. I am in <CITY>, <REGION> on <DATES>. Use Facebook and Instagram posts, event pages and Google listings from the last 3 weeks only. Nothing from last year or earlier.

Check these places: <VENUES>.

PART 1: check each place above. PART 2: those places are only a starting list. Also look for adjacent options I did not name (bars, restaurants, breweries, wineries, venues, theaters, lanes, arcades, churches, libraries, town halls) within about <RADIUS> minutes of <CITY> posting live music, trivia, special menus, holiday-night openings or one-off events for those dates. <PREFERRED_AREA> is my preference but not a limit: list the best finds anywhere in range, nearest first. Add at least 15 adjacent finds, spread across the area. Also look for MORNING (8 to 11:30 am) and MID-DAY (11:30 am to 4 pm) options on <DAYS>, with opening hours for those dates and early closings on the eve.

Reply with ONLY lines in this exact format, one per place, no intro or summary:
PART | PLACE | TOWN | SEEN or COULD NOT SEE | open <EVE DATE> (hours) | open <HOLIDAY EVENING> (hours) | open <LAST DATE> (hours) | what is on each date (live music act, trivia, special menu: name, time, price) | phone | link to the post or page | date of that post

(PART is "1 named" or "2 adjacent".)
Rules: write "unknown" for any field you did not actually see. Do not infer hours from regular hours. If a page is closed to you, say COULD NOT SEE. An adjacent find with no link is left out. End with one line starting NOTES: with anything surprising (closed, sold out, cancelled, moved).

## Prompt B: discover events
Today is <TODAY>. Find real events on <DATES> within about <RADIUS> minutes of <CITY>, <REGION> (<TOWNS>). Use Facebook events, Instagram, Eventbrite, venue pages and local news. Only events with a <YEAR> date. For <GROUP>: <PREFERENCES> (for example: live music by genre, trivia, special dinners, lights, theater, one-off community events from towns, libraries, churches and historical societies, museums and tours).

Reply with ONLY lines in this exact format, one event per line, sorted by date:
DATE | TIME start-end | EVENT | VENUE | TOWN | PRICE | PHONE or BOOKING LINK | EVENT LINK | WHERE YOU SAW IT | POST DATE

Rules: give a link for every line; if you cannot give a link, leave the event out. Write "unknown" for any field you did not see. Do not make up events. Aim for 15 to 25 real lines.

## Prompt C: one venue or organization in depth
Today is <TODAY>. 1) Find the official events page and latest posts for <VENUE>. List every event dated <DATES> with time, price, how to book, link, and its holiday hours. 2) For <ORGANIZATION> (a museum group, say), list what is open on <DATES> with hours, whether members get in free, whether a named evening event is free or discounted for members, and the member phone or email. Line format: ITEM | DATE | TIME | PRICE | BOOKING | LINK | WHERE YOU SAW IT | POST DATE. Write "unknown" for anything not seen.

## Fallback line (append to any prompt if it starts guessing)
If you are not certain, write "not sure" in that field. A short true list is better than a long guessed one.
