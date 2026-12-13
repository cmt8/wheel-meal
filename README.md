# Wheel Meal

A web app made for a phone's browser first, with a wider layout for a desktop window. It finds
places to eat near you, lets you filter in plain words, spins a wheel and opens the pick in
DoorDash. Anime mode is the default, drawn like a 90s cel-anime title card; Zen is the other
mode. Nothing runs on a server: the place lookup and the filters run in the browser.

## How it behaves

- The lookup takes every named fast food place, restaurant, cafe, ice cream shop and bakery
  that OpenStreetMap has within the radius. A place that is not on that map cannot appear.
- DoorDash is the only delivery app the page links to, and the wheel keeps to places that are
  likely on it. DoorDash has no lookup a web page can ask, so this is judged from the map: a
  place stays when its map entry points at DoorDash, when it is fast food or a chain, or when
  it is tagged as delivering. A place with none of these signs is left off, even if it is in
  fact on DoorDash.
- The wheel holds as many places as Settings says: any number, or All. When the list is longer
  than the wheel, fast food, chains and places tagged for delivery are three times as likely to
  be dealt as the rest. Past about 120 wedges the names are left off the wheel.
- After a spin the pick shows in place, in the bubble under the wheel, with the effect behind
  the wheel. Nothing opens over the page. "Spin Again" takes the pick off the wheel and spins.
- The phone vibrates with a tick as wedges pass, from the tap to the stop, and with a longer
  buzz on the pick, in browsers that support vibration. Settings can turn it off.
- From 900 px wide the wheel sits on the left with the location, filter, Kara and the buttons
  beside it, and Settings opens as a dialog in the middle of the window.
- Reviews live in a panel at the right edge. The reviewer's chibi sticks out of the edge and
  opens it; Wayne mode is a switch inside the panel.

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
- Links out to DoorDash, Google Maps and YouTube. When the map entry gives the place's own
  DoorDash page the pick opens there; otherwise it opens a DoorDash search for the place's name.

The reviews panel covers two channels: Reviewbrah is TheReportOfTheWeek
(`@TheReportOfTheWeek`), and Wayne mode is Wayne Dang (`@DangItsWayne`).

- With no key, it links to each channel's own search on YouTube for the pick and for the places
  on the wheel.
- With a YouTube Data API key in `config.json`, it finds the channel's video about the pick
  and plays it in the panel. A page cannot search a channel's videos by itself; YouTube's
  search needs a key. The key is sent only to `www.googleapis.com`. Google's getting-started
  page gives a new project about 100 searches a day by default, so a search runs only while the
  panel is open and answers are kept for a week.
- The player needs the app opened from a web address (see "Open it").

### A key for every visitor

`config.json`, next to the page, can hold one YouTube Data API key that every visitor uses, so
nobody has to type one. Put the key between the quotes on the `youtubeKey` line. The page reads
the file each time it opens, so a change needs no rebuild. It is the only place a key can go;
Settings has no key box. The file is public, so restrict the key in Google Cloud to the site's address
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

Location on a phone, the DoorDash search link and the feel of the vibration have not
been tried on a real device. The map lookup and the YouTube search and player have been tried
on the live page in a desktop-class browser.

## Credits

Place data © OpenStreetMap contributors (ODbL). Typefaces: Dela Gothic One, Mochiy Pop One, Zen Maru
Gothic and Shippori Mincho B1, each under the SIL Open Font License (see `licenses/`).
