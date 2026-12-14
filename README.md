# Wheel Meal

A web app made for a phone's browser first, with a wider layout for a desktop window. It finds
places to eat near you, lets you filter in plain words and picks one, by a wheel or by a Plinko
board. It comes in six themes, chosen in Settings. Nothing runs on a server: the place lookup and the filters
run in the browser.

## How it behaves

- The lookup takes every named fast food place, restaurant, cafe, ice cream shop and bakery
  that OpenStreetMap has within the radius. A place that is not on that map cannot appear.
- Every one of those places can go on the wheel, restaurants and fast food alike. The page does
  not link to or ask about any delivery app.
- The filter reads food types (burgers, tacos), chains (Taco Bell), cuisines (Italian,
  Ethiopian, Chinese), distance, "open now" and "delivers", with "no" or "anything but" to leave
  things out. A cuisine is matched against the map's own `cuisine` tags and the place's name, so
  Japanese also takes in ramen and sushi places. About sixty cuisines are known by name
  (`WORLD_CUISINES` in `src/core/foodbook.ts`); any other cuisine tag and any place name in the
  loaded area is learned from the map. A known cuisine with no place nearby, and a word that
  matches nothing, each get a plain line under the filter.
- Settings has the theme picker. Drive-In is the default. Classic is a 90s cel-anime title card. Pastel is
  the same drawing in soft colours with a thin line. Midnight is dark, with chrome type and a
  neon underglow, after late-90s street racing. City Pop is a coral sunset over a teal sea.
  Drive-In is a cherry and mint diner under a striped awning. Minimal is quiet: one typeface,
  hairlines, four warm colours and a dial for a wheel. A theme is a set of colour variables
  (`html[data-skin=...]` in `src/styles.css`) over one of two page designs.
- Kara, the hostess, is in every theme and wears an outfit for each: her carhop dress in Classic
  and Minimal (muted there), a magical maid dress in Pastel, a race queen's dress and chequered
  flag in Midnight, a seaside dress in City Pop and a diner uniform in Drive-In. She is drawn by
  code, in `src/kara/kara.ts`: one set of parts, five poses, five outfits. `tools/kara-sheet.mjs`
  lays the outfits side by side.
- There are two ways to pick, switched above the wheel: the wheel, and Plinko, where a ball
  falls through pegs into a slot and the slot is the pick. Both use the same places, filters,
  vibration and reviewer. The pick is made the same way for both; the board only shows it. A
  Plinko board has at most 8 slots, so with more places each drop puts the pick and 7 others on
  the board.
- The wheel holds as many places as Settings says: any number, or All. When the list is longer
  than the wheel, fast food, chains and places tagged for delivery are three times as likely to
  be dealt as the rest. Past about 120 wedges the names are left off the wheel.
- After a spin the pick shows in place, in the bubble under the wheel, with the effect behind
  the wheel. Nothing opens over the page. "Spin Again" takes the pick off the wheel and spins.
- The phone vibrates with a tick as wedges pass, from the tap to the stop, and with a longer
  buzz on the pick, in browsers that support vibration. Settings can turn it off.
- The page background is never a fixed layer. Safari on an iPhone does not draw fixed layers
  under its bars and fills those strips with the body's colour or the colour of a fixed element
  at that edge, so the sky scrolls with the page and two thin strips (iOS only, `.edge` in
  `index.html`) carry the colour of its top and bottom.
- From 900 px wide the wheel sits on the left with the location, filter, Kara and the buttons
  beside it, and Settings opens as a dialog in the middle of the window.
- Reviews live in a panel at the right edge. The reviewer's chibi stands whole on the far
  corner of Kara's box, across from her name, and opens the panel; in Minimal it stands at the
  end of the status line. Wayne mode is a switch inside the panel. Settings can hide the chibi;
  the review link under a pick stays.
- The burst behind a pick is never cut by a box of the layout. It fades out by its own mask, the
  page itself clips anything past its edges, and where the window has room it is sized so the
  whole ring fits.
- If the app has not drawn a few seconds after the page loads (for example from an incomplete cached copy), the page fetches a fresh copy once, and after that shows a plain message with a Load again button. An error while drawing shows the same kind of message instead of a blank page.
- Settings has an "Only places on DoorDash" switch, off by default. DoorDash has no lookup a web page can use, so a place counts when its map entry links to DoorDash or names it as a delivery partner, or when it is a chain that DoorDash carries in most of the US (the app's own list). Local places that are on DoorDash with no sign on the map are left off while it is on.

## Open it

`dist/index.html` is the whole app in one file (code, art and typefaces included). It has to be
opened from a web address. Serve it from any static web host: a homelab web server, or for a
quick try on your own network, run this in the folder that holds the file and open the address
it prints from your phone:

    python3 -m http.server 8080

Opening the file straight from a phone's storage does not work everywhere: some Android
browsers show it as plain text. Opening it as a file in a desktop browser works.

- Over plain `http://` on your network: the wheel, zip code lookup and filters work.
- "Use My Location" needs `https://` (or `localhost`); browsers refuse location otherwise.
- The review player is meant for a web address too; `https://` is the safe choice.

## What it talks to

- OpenStreetMap's Overpass service for nearby places (free, no key). Three public servers are
  tried: `overpass.private.coffee`, `ovp.dresel.systems` (its North America data) and
  `overpass-api.de`. The first is asked at once; each next one starts when the one before fails
  or stays quiet for 1.2 seconds, and the first good answer wins. When none answers, the page
  lists what each server said, with no location in it.
- The last answers are kept on the device (the browser's local storage, three areas at most),
  so opening the app again in the same area shows the places at once. A kept answer is used for
  a day; after that the servers are asked again, and an older copy is shown only if they fail.
- Zippopotam.us, then OpenStreetMap's Nominatim, to turn a US zip code into a spot on the map.
- Links out to Google Maps, the place's own website when the map gives one, and YouTube.

The reviews panel covers two channels: Reviewbrah is TheReportOfTheWeek
(`@TheReportOfTheWeek`), and Wayne mode is Wayne Dang (`@DangItsWayne`).

- With no key, it links to each channel's own search on YouTube for the pick and for the places
  on the wheel.
- With a YouTube Data API key in `config.json`, it plays the channel's video about the pick in
  the panel, and only when a video is known to be about that place. The app reads the titles of
  every video on the channel (the channel's uploads list, kept for a week) and plays one only
  when its title names the place's chain as whole words: "Taco Bell" for a Taco Bell, and so
  on. A place the app and the map do not know as a chain needs its whole name in the title,
  and a name of one word or of common words only ("The Pie Slice", "Golden Wok") never
  matches. It does not ask YouTube's search for the place, because search always answers with
  some video, related or not. A place with no matching title shows "No review of ... on this
  channel." and no video, and the list of other places offers only those with a review.
  The rules are in `src/core/youtube.ts`.
- Of the matching videos it plays one that other sites are allowed to play, a full-length one
  before a short clip. The key is sent only to `www.googleapis.com`. Reading a channel's list
  costs about one unit of the key's daily allowance for every 50 videos. It is read in the
  background once the places have loaded, so the panel can answer at once, and then kept for a
  week on the device.
- No search runs without an end. Each request to YouTube gets six seconds and one more try;
  after that the panel says that YouTube is answering slowly and offers Try Again, which
  carries on from the page it stopped at.
- The player needs the app opened from a web address (see "Open it").

### A key for every visitor

`config.json`, next to the page, can hold one YouTube Data API key that every visitor uses, so
nobody has to type one. Put the key between the quotes on the `youtubeKey` line. The page reads
the file each time it opens, so a change needs no rebuild. It is the only place a key can go;
Settings has no key box. The file is public, so restrict the key in Google Cloud to the site's address
(as a website restriction) and to the YouTube Data API, and remember that every visitor draws
on the same daily allowance.

## Change it

    npm install
    npm test         # logic checks
    npm run build    # writes dist/index.html
    npm run dev      # live preview while editing

`tools/walkthrough.mjs` drives the built file in a headless browser with sample places and saves
screenshots; `tools/sitecheck.mjs` checks over http the failed-lookup screen, `config.json`, the kept places
on a reload and a YouTube that stops answering. `design-src/chibi_gen.py` draws the two reviewer chibis.

## Not yet tried on a real device

Location on a phone, the feel of the vibration and the Safari background fix have not
been tried on a real device. The map lookup and the YouTube lookup and player have been tried
on the live page in a desktop-class browser.

## Credits

Place data © OpenStreetMap contributors (ODbL). Typefaces: Dela Gothic One, Mochiy Pop One, Zen Maru
Gothic and Jost, each under the SIL Open Font License (see `licenses/`).
