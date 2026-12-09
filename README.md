# SahelTech 3D site

A one-page SahelTech site with a WebGL dune field in the hero. It is built to be light for slow
connections: no libraries (plain WebGL, CSS transitions, IntersectionObserver), about 95 KB
compressed for the page, code and fonts. With data saver on or on 2G, the 3D is skipped.
It's an original design in the style of award-winning studio sites.

## Edit and run locally
Edit `src/index.html` and `src/style.css`, then run the build, which writes `site/index.html`
with the stylesheet inlined (one less download on slow connections):

    node build.mjs
    node serve.mjs          # http://localhost:5173

Scripts live in `site/assets/js/` and are edited in place.

## Deploy
Live on GitHub Pages from the `gh-pages` branch, which holds a copy of `site/`. To update it, run `git subtree push --prefix site origin gh-pages`. You can also upload `site/` to any static host:
are in `site/assets/vendor`, and it loads no CDN or external fonts.

## Contact form
The form sends messages straight to kherou02@gmail.com through FormSubmit (formsubmit.co), which works on static hosting. If FormSubmit is unreachable, the form opens the visitor's email app with the message filled in.

## Checks
    npm i                         # playwright-core (uses installed Chrome)
    node tests/check.mjs          # screenshots in shots/, console errors, overflow
    node tests/form.mjs           # form validation and fallback
    node tests/visual.mjs <dir>   # full-page screenshots; compare two runs to prove a change is invisible

## Copyright
© 2026 SahelTech. All rights reserved: see [LICENSE](LICENSE). The photos, fonts and social
media logos belong to their owners and are used under their licenses: see [CREDITS.md](CREDITS.md).
The page source, stylesheet and scripts carry the same notice, and the logo images carry it in
their metadata.

## Files
- `LICENSE`: copyright notice (all rights reserved)
- `CREDITS.md`: photos, fonts and logos that belong to others, with their licenses
- `src/index.html`: page structure and copy (built into `site/index.html`)
- `src/style.css`: design system and layout (inlined by `build.mjs`)
- `site/assets/js/main.js`: menu, cursor, scroll animations, divisions, form
- `site/assets/js/scene.js`: WebGL hero in plain WebGL (dune lines, drifting sand, hover and hold)
