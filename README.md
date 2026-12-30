# Where is winter still safe? You set the rule

**Open the page: https://l-di-pietro.github.io/price-of-snow/**

By Luca Di Pietro, for the course Data Analytics for Finance II, USI Lugano, 2026.

Experts call a ski area snow-safe if at least 30 cm of snow lie on at least 100 days between 1 December and 15 April, in at least 7 of 10 winters. This page applies the rule to 59 places in Switzerland where snow is measured every morning. In 1961–90, 11 of them were snow-safe. In 2017–26, it is 5.

But why 30 cm, and why 100 days? On this page you can change every number of the rule, and the map, the list and the charts answer at once.

- **New here?** Choose “Tutorial” at the top right. There are two ways: walk through the page, one part after the other, and try each one yourself, or watch a video of 78 seconds with a voice and subtitles. Nothing starts by itself, and afterwards your own view is back.
- **Change the rule:** snow depth, days, first and last day, good winters out of ten. Drag the slider, or drag in the charts.
- **Compare other years,** or only the places of some altitudes: drag the ends of the thick lines.
- **Is 30 winters against 10 fair?** The page counts every ten winters in a row since 1961. By the experts’ rule, 5 to 16 places pass, and only 5 in the four newest.
- **Group** the places by snow-safe or altitude, **sort** them by change or name. The bars show good winters or days of snow.
- **Open a place:** its 66 winters, every single day, its trend and how certain it is, and which rule it would still pass.
- **Keep what you found:** go back and forward, copy a link to your view, save the table or the picture.

## Read it with care

- This is natural snow where the stations stand, most of them in villages. It is not the snow on the ski slopes above.
- Ten winters are few. One winter more or less can change the answer for a place.
- A star marks a record that may have a break. Open the place to see why.
- A winter counts if at least 94% of the days between the two dates were measured.

## Sources and licences

| What | From | Licence |
|---|---|---|
| Daily snow depth, November to April, winters 1960/61 to 2025/26 | Source: MeteoSwiss | CC BY. Changed: 59 places chosen, packed into one small file |
| Borders and lakes on the map | © BFS, swisstopo | only with the source, not for commercial use |
| Typefaces Sofia Sans Condensed and Extra Condensed | The Sofia Sans Project Authors | SIL Open Font License, see `fonts/OFL.txt` |
| D3 7.9 | Mike Bostock | ISC, see `lib/d3-LICENSE.txt` |
| Voice of the video: a computer voice, Kokoro-82M, “Heart” | [hexgrad](https://huggingface.co/hexgrad/Kokoro-82M) | Apache 2.0 |

The rule: Abegg 1996, quoted in Elsasser, Bürki and Abegg 2000, “Klimawandel und Schneesicherheit”, *Petermanns Geographische Mitteilungen* 144. With the dates used here: Abegg and Steiger 2016. They use it for ski resorts.

## How it works

Plain files and one library, D3: `index.html`, `style.css` and `app.js` are the page, `tour.css` and `tour.js` the tutorial, `film.css`, `film.js` and `film/` its video. There are four: for a computer and a phone, by day and at night. A script draws them from the page itself, and your browser loads the one it needs, but only if you ask for it. No server, no account, no cookies, nothing is sent anywhere. The daily snow of 66 winters is 331 kB, so your browser calculates every answer itself. It remembers only one thing on your device: light or dark.

To run it on your own computer, start a small server in this folder, for example `python3 -m http.server`, and open the address it prints. That one shows the whole page, but to jump within the video, a server has to send parts of a file, as the one of GitHub does.
