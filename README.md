# SahelTech 3D site

A one-page SahelTech site with a WebGL dune field in the hero. It is built to be light for slow
connections: no libraries (plain WebGL, CSS transitions, IntersectionObserver), about 95 KB
compressed for the page, code and fonts. With data saver on or on 2G, the 3D is skipped.
It's an original design in the style of award-winning studio sites.

The site is in two languages: French at the root (`/`) and Arabic at `/ar/`, read right to left.
Each language is a complete page of its own, so visitors download only their language.

## Edit and run locally
`src/index.html` is the master page, written in English. `src/i18n/fr.json` and `src/i18n/ar.json`
hold the French and Arabic text, keyed by the English text. The build writes `site/index.html`
(French) and `site/ar/index.html` (Arabic), with the stylesheet inlined (one less download on
slow connections):

    node build.mjs
    node serve.mjs          # http://localhost:5173 (French) and http://localhost:5173/ar/ (Arabic)

To change text, change the English in `src/index.html` and the matching entries in both
dictionaries. The build stops and lists any text that has no translation, so no English is
left on the live site. Messages shown by the scripts (form errors, menu button) are in the
`js` part of each dictionary.

Scripts live in `site/assets/js/` and are edited in place.

## Languages
- The round button in the header and the link in the menu switch language.
- The home address opens the language the visitor chose last. On a first visit, it opens
  Arabic if the phone or browser is set to Arabic, and French otherwise.
- Phone numbers and the email address always read left to right, also inside Arabic text.
- Messages sent through the form say which language the visitor used, so you can reply in it.

## Deploy
Live on GitHub Pages from the `gh-pages` branch, which holds a copy of `site/`. To update it, run `git subtree push --prefix site origin gh-pages`. You can also upload `site/` to any static host: it loads no CDN or external fonts.

## Contact form
The form sends messages straight to kherou02@gmail.com through FormSubmit (formsubmit.co), which works on static hosting. If FormSubmit is unreachable, the form opens the visitor's email app with the message filled in.

## Checks
    npm i                         # playwright-core (uses installed Chrome)
    node tests/check.mjs          # screenshots in shots/, console errors, overflow
    node tests/form.mjs           # form validation and fallback (no real email is sent)
    node tests/responsive.mjs     # page width and tap sizes from 320 px phones to 2560 px screens
    node tests/divisions.mjs      # sideways cards: pinning and which card is on screen
    node tests/swipe.mjs          # sideways cards on phones (swipe row)
    node tests/lang.mjs           # language switch: which page opens, choice remembered
    node tests/slow3g.mjs         # load time and size on a slow phone connection
    node tests/visual.mjs <dir>   # full-page screenshots; compare two runs to prove a change is invisible

Each test checks the French page; add the address to check the Arabic page, for example
`node tests/form.mjs http://localhost:5173/ar/`.

## Copyright
© 2026 SahelTech. All rights reserved: see [LICENSE](LICENSE). The photos, fonts and social
media logos belong to their owners and are used under their licenses: see [CREDITS.md](CREDITS.md).
The page source, stylesheet and scripts carry the same notice, and the logo images carry it in
their metadata.

## Files
- `LICENSE`: copyright notice (all rights reserved)
- `CREDITS.md`: photos, fonts and logos that belong to others, with their licenses
- `src/index.html`: page structure and copy in English, the master for both languages
- `src/i18n/fr.json`, `src/i18n/ar.json`: French and Arabic text
- `build.mjs`: builds `site/index.html` (French) and `site/ar/index.html` (Arabic)
- `src/style.css`: design system and layout (inlined by `build.mjs`)
- `site/assets/js/main.js`: menu, cursor, scroll animations, divisions, form
- `site/assets/js/scene.js`: WebGL hero in plain WebGL (dune lines, drifting sand, hover and hold)
