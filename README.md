# Wheel Meal

A web app for a phone's browser. It finds fast food near you, lets you filter in plain words,
spins a wheel and opens the pick in DoorDash. Anime mode is the default; Zen is the other mode.
Nothing runs on a server: the place lookup and the filters run in the browser.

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
  or stays quiet for four seconds, and the first good answer wins. When none answers, the page
  lists what each server said, with no location in it.
- Zippopotam.us, then OpenStreetMap's Nominatim, to turn a US zip code into a spot on the map.
- Links out to DoorDash, Uber Eats, Grubhub, Google Maps and YouTube. DoorDash has no public
  list of nearby restaurants, so the pick opens as a DoorDash search for the place's name.

The reviews section covers two channels: Reviewbrah is TheReportOfTheWeek
(`@TheReportOfTheWeek`), and Wayne mode is Wayne Dang (`@DangItsWayne`).

- With no key, it links to each channel's own search on YouTube for the pick and for the places
  on the wheel.
- With a YouTube Data API key typed into Settings, it finds the channel's video about the pick
  and plays it in the section. A page cannot search a channel's videos by itself; YouTube's
  search needs a key. The key is kept in the browser's storage and sent only to
  `www.googleapis.com`. Google's getting-started page gives a new project about 100 searches a
  day by default, so answers are kept for a week.
- The player needs the app opened from a web address (see "Open it").

### A key for every visitor

`config.json`, next to the page, can hold one YouTube Data API key that every visitor uses, so
nobody has to type one. Put the key between the quotes on the `youtubeKey` line. The page reads
the file each time it opens, so a change needs no rebuild. A key typed in Settings is used
instead of it. The file is public, so restrict the key in Google Cloud to the site's address
(as a website restriction) and to the YouTube Data API, and remember that every visitor draws
on the same daily search limit.

## Change it

    npm install
    npm test         # logic checks
    npm run build    # writes dist/index.html
    npm run dev      # live preview while editing

`tools/walkthrough.mjs` drives the built file in a headless browser with sample places and saves
screenshots; `tools/sitecheck.mjs` checks the failed-lookup screen and `config.json` over http. `design-src/chibi_gen.py` draws the two reviewer chibis.

## Not yet tried on a real device

Location on a phone, the delivery apps' search links, and the YouTube search and player were
written without access to those services, so they are untested. The first live try of the map
lookup on a phone failed; the lookup now tries three servers and shows each one's reason.

## Credits

Place data © OpenStreetMap contributors (ODbL). Typefaces: Mochiy Pop One, Zen Maru Gothic and
Shippori Mincho B1, each under the SIL Open Font License (see `licenses/`).

## Hosting

`docs/index.html` is the built page, and GitHub Pages serves the `docs` folder of the `main`
branch. After a change, run `npm run build` and copy `dist/index.html` to `docs/index.html`. `docs/config.json` is the live copy of the site settings file; edit it there.
