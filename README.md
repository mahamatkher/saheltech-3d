# SahelTech 3D site

A one-page SahelTech site with a WebGL dune field in the hero. It is built to be light for slow
connections: no libraries (plain WebGL, CSS transitions, IntersectionObserver), about 95 KB
compressed for the page, code and fonts. With data saver on or on 2G, the 3D is skipped.
It's an original design in the style of award-winning studio sites.

## Run locally
    node serve.mjs          # http://localhost:5173

## Deploy
Live on GitHub Pages from the `gh-pages` branch, which holds a copy of `site/`. To update it, run `git subtree push --prefix site origin gh-pages`. You can also upload `site/` to any static host:
are in `site/assets/vendor`, and it loads no CDN or external fonts.

## Contact form
The form sends messages straight to kherou02@gmail.com through FormSubmit (formsubmit.co), which works on static hosting. If FormSubmit is unreachable, the form opens the visitor's email app with the message filled in.

## Checks
    npm i                         # playwright-core (uses installed Chrome)
    node tests/check.mjs          # screenshots in shots/, console errors, overflow
    node tests/form.mjs           # form validation and fallback

## Files
- `site/index.html`: page structure and copy (taken from the existing SahelTech site)
- `site/assets/css/style.css`: design system and layout
- `site/assets/js/main.js`: preloader, menu, cursor, scroll animations, form
- `site/assets/js/scene.js`: WebGL hero in plain WebGL (dune lines, drifting sand, hover and hold)
