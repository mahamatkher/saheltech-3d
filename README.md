# SahelTech 3D site

A one-page SahelTech site: dark editorial layout with a WebGL dune field in the hero
(three.js), smooth scroll (Lenis) and scroll animations (GSAP + ScrollTrigger).
It's an original design in the style of award-winning studio sites.

## Run locally
    node serve.mjs          # http://localhost:5173

## Deploy
Live on GitHub Pages from the `gh-pages` branch, which holds a copy of `site/`. To update it, run `git subtree push --prefix site origin gh-pages`. You can also upload `site/` to any static host:
are in `site/assets/vendor`, and it loads no CDN or external fonts.

## Contact form
The form POSTs JSON to `/api/contact`, using the same fields as the SahelTech server in
`../SahelTech/server/server.mjs`. When `site/` is served by that server, messages go to its inbox.
On a plain static host the endpoint doesn't exist, so the form opens the visitor's email app
with the message filled in, addressed to kherou02@gmail.com.

## Checks
    npm i                         # playwright-core (uses installed Chrome)
    node tests/check.mjs          # screenshots in shots/, console errors, overflow
    node tests/form.mjs           # form validation and fallback

## Files
- `site/index.html`: page structure and copy (taken from the existing SahelTech site)
- `site/assets/css/style.css`: design system and layout
- `site/assets/js/main.js`: preloader, menu, cursor, scroll animations, form
- `site/assets/js/scene.js`: WebGL hero (dune lines, drifting sand, hover and hold interaction)
