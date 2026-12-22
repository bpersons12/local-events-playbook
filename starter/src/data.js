/* DATA: everything the page shows. Edit here, then run `node build.js` in the starter folder.
   ALL ITEMS BELOW ARE FICTIONAL. Maple Harbor does not exist; phone numbers use the 555-0100 range.
   Fields (see ../../web-page-playbook.md for the full table):
   id (stable slug, never an array index), t title, d days ['22','23','24','25','27','any'],
   a area (loc | new | far), y type key from TYPES, c confidence h/m/l,
   s/e start/end 'HH:MM' (24h) or null, w human time text, where, addr (for Maps), pr price,
   ph phone (string, or [[label,num],...]), l source link, l2 second source link, n notes,
   cta (what to do + exact question; required for Low), ev evidence string with a date, dr drive minutes (est.),
   rank {day:1..5} = top picks that day (3-5 per day), book (book ahead), call (call first),
   flex (can leave early / seat early; not flagged late), late (explicit override),
   mus:true + genre (live-music block), part ('am'|'mid'|'eve' for untimed items), fav (group favourite). */
const DATA_VERSION = '2026-12-22.1';

/* Day keys are hard-coded in ui.js (view names d22, d23 ...) and in tests. To change the dates,
   search the starter for '22' and "d22" and update DAYS, WEEKDAY, parseHash and todayView together. */
const DAYS = [
{"k":"22","ab":"Tue","num":"22","n":"Tue Dec 22","s":"","note":"Example note: one plain sentence about the day, facts only."},
{"k":"23","ab":"Wed","num":"23","n":"Wed Dec 23","s":"","note":"Example note. Book the dinner today."},
{"k":"24","ab":"Thu","num":"24","n":"Thu Dec 24","s":"Christmas Eve","note":"Example note. Expect early closings."},
{"k":"25","ab":"Fri","num":"25","n":"Fri Dec 25","s":"Christmas, evening only","note":"Example note. Options are thin. Nothing starts before 4:00 pm."},
{"k":"27","ab":"Sun","num":"27","n":"Sun Dec 27","s":"","note":"Example note. Brunch with music, then the museum."},
{"k":"any","ab":"Any","num":"","n":"Any day","s":"open most days","note":""}
];
const AREAS = [
{"k":"loc","n":"Maple Harbor area","ab":"Maple Harbor"},
{"k":"new","n":"Port Alder","ab":"Port Alder"},
{"k":"far","n":"The city and farther","ab":"The city"}
];
const TYPES = [
{"k":"food","n":"Food & special menus"},
{"k":"music","n":"Live music"},
{"k":"trivia","n":"Trivia & bar nights"},
{"k":"lights","n":"Lights"},
{"k":"games","n":"Games & interactive fun"},
{"k":"shows","n":"Shows, theater & holiday films"},
{"k":"movies","n":"Movies"},
{"k":"out","n":"Museums, tours & outdoors"},
{"k":"sports","n":"Games on TV / in person"}
];
/* Old ids that were merged or renamed. An old shared list still imports because resolveKey follows this map. */
const ALIASES = {
 "old-harbor-trivia": "harbor-brewing-trivia"
};
const E = [
{"id":"harbor-brewing-trivia","t":"Trivia night at Example Harbor Brewing","d":["22"],"a":"loc","y":"trivia","c":"h","s":"19:00","e":"21:00","w":"7–9 pm","where":"Example Harbor Brewing, 1 Example St, Maple Harbor","addr":"1 Example St, Maple Harbor","pr":"Free to play","ph":"555-0100","l":"https://example.com/harbor-brewing/events","n":"Fictional official events page lists this date.","cta":"","ev":"Official events page, Dec 22","dr":10,"rank":{"22":3}},
{"id":"lantern-lights","t":"Lantern Lights at Example Gardens","d":["22","23","27"],"a":"new","y":"lights","c":"m","s":"17:00","e":"20:00","w":"5–8 pm","where":"Example Gardens, 2 Sample Ave, Port Alder","addr":"2 Sample Ave, Port Alder","pr":"$20 adults","ph":"555-0101","l":"https://example.com/gardens/lights","n":"Timed tickets. Closed Dec 24 and 25.","cta":"Call 555-0101 and ask if timed tickets are sold out for tonight.","ev":"Third-party listing, Dec 20","dr":30,"book":true,"rank":{"22":5,"27":4}},
{"id":"jazz-trio-bistro","t":"Jazz trio at Sample Bistro","d":["23"],"a":"new","y":"music","mus":true,"genre":"jazz","c":"m","s":"19:00","e":"20:30","w":"7:00–8:30 pm","where":"Sample Bistro, 3 Demo Rd, Port Alder","addr":"3 Demo Rd, Port Alder","pr":"No cover","ph":"555-0102","l":"https://example.com/bistro/music","n":"Weekly Wednesday set. Dinner is separate.","cta":"Call 555-0102 and ask if the Wednesday set runs on Dec 23.","ev":"Venue Instagram post, Dec 21","dr":30,"call":true,"rank":{"23":4}},
{"id":"eve-prix-fixe","t":"Christmas Eve prix-fixe at Sample Inn","d":["24","25"],"a":"loc","y":"food","c":"h","s":"17:00","e":"21:00","w":"5–9 pm","where":"Sample Inn, 4 Placeholder Ln, Maple Harbor","addr":"4 Placeholder Ln, Maple Harbor","pr":"$95 per person","ph":"555-0103","l":"https://example.com/inn/holiday-dinner","l2":"https://example.com/inn/reservations","n":"Reservations by email only.","cta":"","ev":"Official page, Dec 18","dr":5,"book":true,"call":true,"flex":true,"rank":{"24":5,"25":5}},
{"id":"sunday-brunch-music","t":"Sunday brunch with live music at Example Winery","d":["27"],"a":"new","y":"music","mus":true,"genre":"acoustic folk","c":"m","s":"10:00","e":"13:00","w":"10 am–1 pm","where":"Example Winery, 5 Vine Rd, Port Alder","addr":"5 Vine Rd, Port Alder","pr":"Menu prices","ph":"555-0104","l":"https://example.com/winery/brunch","n":"Solo acoustic player listed on the winery page.","cta":"Call 555-0104 and ask for a table for 4 at 11:00.","ev":"Official page, Dec 19","dr":35,"flex":true,"rank":{"27":5}},
{"id":"harbor-museum","t":"Maple Harbor Maritime Museum","d":["any"],"a":"loc","y":"out","c":"m","s":null,"e":null,"w":"Open daily 10 am–4 pm, closed Dec 24 and 25","where":"Maple Harbor Maritime Museum, 6 Dock St, Maple Harbor","addr":"6 Dock St, Maple Harbor","pr":"$12","ph":"555-0105","l":"https://example.com/museum","n":"Fictional museum. Daylight item, shown in each day's own list.","cta":"Call 555-0105 and ask for holiday-week hours.","ev":"Official page, Dec 15","dr":8,"part":"mid"}
];
/* "Where to check" box: places that probably have something but publish nothing findable */
const TIPS = {
  "intro": "These places had nothing posted. Call to ask:",
  "places": [
    ["Example Tavern, Maple Harbor", "555-0106"],
    ["Sample Pub, Port Alder", "555-0107"]
  ],
  "links": [
    ["Example county tourism events calendar", "https://example.com/tourism/events"],
    ["Example town library calendar", "https://example.com/library/calendar"]
  ]
};
