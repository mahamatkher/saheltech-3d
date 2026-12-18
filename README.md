# SahelTech 3D site

A five-page SahelTech site (home, services, divisions, how we work, contact) with a WebGL dune
field in the home page's hero. It is built to be light for slow connections: no libraries (plain
WebGL, CSS transitions, IntersectionObserver). With data saver on or on 2G, the 3D is skipped. It's
an original design in the style of award-winning studio sites.

The site is in two languages: French at the root (`/`) and Arabic under `/ar/`, read right to left.
Each page in each language is complete on its own, so visitors download only their language.

## Pages and addresses
Each part of the site has its own page, in French and in Arabic (ten pages in all). The menu, the
footer, the buttons and a big "Next" link at the bottom of each page lead from one to the next, and
the home page ends with a link to each of the others. This is also the site's keyword map: each page
has its own title and description, written for what people search for.

| Page | French | Arabic | Title (French) | What it is about |
|---|---|---|---|---|
| Home | `/` | `/ar/` | SahelTech · Une technologie moderne au service du Tchad | who SahelTech is, its mission and vision |
| Services | `/services/` | `/ar/services/` | Services informatiques, paiements et voyages à N’Djamena | websites and apps, business software, IT support and training, CCTV, digital payments, travel and visas |
| Divisions | `/departements/` | `/ar/departements/` | Nos départements : Technologie, Numérique et Voyages | the three divisions and their one contact |
| How we work | `/methode/` | `/ar/methode/` | Notre méthode : des systèmes simples à utiliser | working versions early, modules, phone first |
| Contact | `/contact/` | `/ar/contact/` | Contactez-nous à N’Djamena | phone, email, WhatsApp and the form |

Links to the parts of the old one-page site still work: `/#services`, `/#divisions`, `/#approach`
and `/#contact` (and the same under `/ar/`) open the matching page; `/#about` is still on the home page.

## Edit and run locally
The pages are put together from `src/components/`, one small HTML file per part, written in English:

- `layout.html`: the frame every page shares (head, header, main part, footer, scripts)
- `header.html`, `footer.html`: the header with its menu, and the footer (with the "Next" link)
- `hero.html`, `about.html`, `mission.html`, `explore.html`: the parts of the home page
- `services.html`, `divisions.html`, `approach.html`, `contact.html`: one page each

The list of pages (their parts, title and description) is at the top of `build.mjs`.
`src/i18n/fr.json` and `src/i18n/ar.json` hold the French and Arabic text, keyed by the English
text. The build writes the ten pages to `site/` (`site/index.html`, `site/services/index.html`...
and the same under `site/ar/`):

    npm i                   # once: esbuild (compression) and the test tools
    node build.mjs
    node serve.mjs          # http://localhost:5173 (French) and http://localhost:5173/ar/ (Arabic)

To change text, change the English in the component and the matching entries in both
dictionaries. The build stops and lists any text that has no translation, so no English is
left on the live site. Messages shown by the scripts (form errors, menu button) are in the
`js` part of each dictionary.

In the components, links to other pages are written from the site root (`/contact/`, `/#about`).
The build makes them relative, so the site works in any folder (GitHub Pages serves it under
`/saheltech-3d/`), and it stops on a link to a page that does not exist.

Scripts are edited in `src/js/`. The build writes compressed copies to `site/assets/js/`: do not
edit those, they are replaced on every build.

## Social media
The icons in the footer come from `src/social.mjs`. Paste a profile's full address there and run
`node build.mjs`: the icon becomes a link. Icons without an address show as "coming soon" and
go nowhere. WhatsApp is already a link.

## Languages
- The globe button in the header opens the other language in one tap. It is named after that
  language in its own words (العربية on the French page, Français on the Arabic page): screen
  readers say it, and on a computer its tooltip shows it. The menu also has a link to it.
- A visitor who switches stays in the language they chose, even if they tap before the page has
  finished loading, and the Back button returns to the page they came from.
- The home address opens the language the visitor chose last. On a first visit, it opens
  Arabic if the phone or browser is set to Arabic, and French otherwise.
- Phone numbers and the email address always read left to right, also inside Arabic text.
- Arabic has its own fonts, chosen to match the French ones: Katibeh for titles (tall and
  condensed, like Instrument Serif) and Readex Pro for text (geometric and easy to read, like
  Plus Jakarta Sans). Both are reduced to the Arabic letters the site needs (18 and 20 KB), and
  the French page never downloads them. To reduce them again after adding new letters, see
  `CREDITS.md`.
- Messages sent through the form say which language the visitor used, so you can reply in it.

## Speed and best practices
- Text first: the stylesheet is inside the page (one less download), the fonts the first screen
  needs are requested at once, and the first paragraph is visible from the first frame.
- The 3D starts after the page has loaded, its first frame is on screen and the opening
  animation has played. Where the browser allows it, the dunes are drawn in a background thread
  (a worker with an OffscreenCanvas), so scrolling stays smooth while they move.
- Scroll effects measure sizes only when the browser reports them (no forced layouts).
- Photos are AVIF (about a third smaller), with WebP for browsers that cannot show AVIF. The
  division photos come in three sizes (560, 720 and 960 px); the browser picks the one the screen
  needs, and photos load only when they come near.
- The Latin fonts are cut down to the letters the pages use (commands in CREDITS.md); the build
  warns if new text needs a letter they lack.
- The hero's faint grain is drawn once by the script into a small tile that repeats (it was a live
  SVG noise filter, which the graphics chip had to compute again each time).
- The services are cards that pile up as you scroll (each one sticks a little lower than the one
  before). Each card is as tall as its own text, so there is no empty space in the shorter ones; the
  card under a shorter one is trimmed behind it, so nothing shows below the card on top, and the pile
  leaves the screen in one piece. On computers, the photos are beside the pile: each one comes up into
  the frame with its card, over the one before (which darkens), the counter shows the card on top, and
  the frame ends where that card ends. Six photos (AVIF, WebP fallback) in two sizes (520 and 960 px),
  loaded when the section comes near; with reduce motion the photo simply changes. Phones and tablets
  show the cards without photos and download none. Where the window is too low for a card, the pile
  sticks a little higher; a card still too tall for its place (a long text on a small phone) sticks
  higher on its own, after its top has been read, so its bottom stays above the phone's action bar.
  On phones that is measured with the address bar showing, so the pile stays put when the bar hides
  as you scroll (`tests/svc.mjs` checks 13 screen sizes, both languages).
- Memory: the site uses the computer's own mouse pointer (the drawn ring that followed it, which
  needed work on every frame, was removed on 2026-12-17). The 3D has no depth buffer (it never needed
  one), headline lines no longer keep a graphics layer each, and the sliding words and scroll hint
  pause off screen. `tests/memory.mjs` measures it (graphics memory about 20-35% lower than before).
- The three divisions are held on screen while their cards slide sideways, on laptops, tablets and
  phones alike, and every screen takes about one screen of scrolling per card. On phones the heading
  scrolls away before the cards stop, so the cards get the whole screen and the photos keep their
  height (`tests/divisions.mjs` and `tests/cards-fit.mjs` check it). The page's first script decides
  whether the cards will be pinned before anything shows (`<html class="pin">`, or `no-pin` for the
  swipe row, also without JavaScript), so nothing jumps when the scripts start. Cards that come in
  from off screen fade in as they slide in; cards on screen from the start are never faded, so their
  text keeps full contrast.
- Scripts and styles are compressed by the build; the page loses its comments and indentation.
- Offline copy and fast repeat visits: `site/sw.js` (a service worker, written by the build) keeps
  the files a visitor has downloaded. The next visit loads from the phone, and the site still
  opens with no network. Pages always come from the network first, so changes show at once.
  It is off on the local preview, so it never affects other projects there; add `?sw` to the
  address to try it locally.
- Moving between pages, the new page fades in over the old one (in browsers that support it; not
  with reduce motion). The title block at the top of each page plays its opening at once, like the
  home page's hero.
- The header hides while you scroll down and comes back when you scroll up, on a white bar so it
  never sits on top of the text (clear at the very top of the page and over the open menu). What
  the keyboard focuses (Tab, Shift+Tab) stops below it, not under it (`tests/manners.mjs` part 9).
- Accessibility: text contrast meets WCAG AA (the blue is #2a67ff, 4.7:1 on white), and every
  control has a name in the page's language.

Measured on 2026-12-18 with Lighthouse on a simulated mid-range phone, in a fresh browser (as
PageSpeed Insights does): accessibility, best practices, SEO and agentic browsing 100 on all ten
pages, and no layout shift above 0.006. Performance swings between runs on this computer: 95-100 on
nine pages in one run, 75-91 in later ones. The blocking time is the part that changes, also for an
unchanged page, so compare two builds with `tests/compare.mjs`, which alternates their runs.

## Search engines
- Each page has its own title and description (see the table above). It names its own address
  (canonical) and the address of the same page in the other language (hreflang; French is the default).
- `site/sitemap.xml` lists the ten pages, each with its other-language address and the date it last
  changed (the build keeps the old date for a page that has not changed).
- Structured data (schema.org JSON-LD): on the home page, the business (name, phone, email,
  N'Djamena) and the site; on the other pages, the page and its breadcrumb (Home > page); on the
  services page, the six services, each provided by SahelTech in Chad. The contact page is marked
  as a contact page.
- Link previews (Open Graph and X cards): title, description and picture on every page.
- One main title (h1) per page; the cards and steps under it are h2.
- `site/404.html`: a page-not-found page in both languages, shown by GitHub Pages for any wrong
  address and kept out of search results.
- To get the pages found sooner, add the site to Google Search Console and submit
  `https://mahamatkher.github.io/saheltech-3d/sitemap.xml`. A robots.txt would not help here: search
  engines read it only at the root of the domain (mahamatkher.github.io), not in a project's folder.

## Security
GitHub Pages does not let a site set its own security headers (on 2026-12-18 it sent only
Strict-Transport-Security, which keeps visitors on HTTPS). So the pages protect themselves:

- Content Security Policy, in a `<meta>` tag the build writes into each page. A page may run only
  the site's own scripts and the small script written into the page (named by its fingerprint),
  use only its own styles, load images and fonts only from the site, and send data only to the site
  and to the form service (formsubmit.co). No plugins, no `<base>`. Anything else is blocked, so
  injected code could not run or send data elsewhere. The build stops if a page would need an
  exception (for example a `style=""` attribute). The 404 page allows only its own style.
- Framing: if another site shows a page inside a frame (to trick visitors into clicking), the page
  hides itself and tries to open on its own instead.
- Referrer policy: other sites see only the site's address, not which page the visitor came from.

What a `<meta>` tag cannot do: the frame-ancestors rule, X-Frame-Options, X-Content-Type-Options and
Permissions-Policy work only as real headers. Scanners such as securityheaders.com read only
headers, so they will still grade the site low. That changes only with a host or proxy that can add
headers (for example Cloudflare in front of a custom domain, or Netlify or Cloudflare Pages with a
`_headers` file).

## Deploy
Live on GitHub Pages from the `gh-pages` branch, which holds a copy of `site/`. To update it, run `git subtree push --prefix site origin gh-pages`. You can also upload `site/` to any static host: it loads no CDN or external fonts.

## Contact form
The form sends messages straight to saheltechtchad@gmail.com through FormSubmit (formsubmit.co), which works on static hosting.

The visitor sees the confirmation at once; delivery finishes in the background. If FormSubmit
refuses the message, or has not answered after 12 seconds, the visitor gets two buttons with the
message already written: WhatsApp (+235 65 22 70 59, the form's `data-whatsapp`) and their own
email app. If a slow answer then comes back fine, the form says "sent" again.

Without JavaScript the form still works: it posts straight to FormSubmit (the browser checks the
required fields first), and FormSubmit then shows its own pages.

On 2026-12-17 FormSubmit was down (our test message got "Server Error", and its own site answered
with Cloudflare error 522), so the plan is to move to Web3Forms once its access key is requested
with saheltechtchad@gmail.com at web3forms.com. Note that Web3Forms may refuse free addresses such
as `*.github.io` on its free plan; Formspree is the alternative if it does.

The address
changed to saheltechtchad@gmail.com on 2026-12-13. FormSubmit delivers to a new address only after
it has been confirmed once: a test message sent that day made FormSubmit email an "Activate Form"
link to that inbox. Until someone clicks it, visitors who send a message get the WhatsApp and email
buttons instead. To check again, `node tests/send-live.mjs` sends ONE
real message from the live French page (add `https://mahamatkher.github.io/saheltech-3d/ar/` for
the Arabic page).

## Checks
    npm i                         # playwright-core, lighthouse and esbuild (uses installed Chrome)
    node tests/pages.mjs          # the ten pages, laptop and phone: errors, anything the security policy blocks,
                                  # one h1 and heading order, width; screenshots in shots/pages
    node tests/check.mjs          # the home page with its 3D, then the other four: screenshots in shots/ (made when
                                  # needed, not kept), console errors, anything blocked, title lines, width
    node tests/form.mjs           # form validation, then WhatsApp + email buttons when sending fails or is slow, and
                                  # the form without JavaScript (no real email is sent)
    node tests/responsive.mjs     # the five pages: width and tap sizes from 320 px phones to 2560 px screens
    node tests/divisions.mjs      # sideways cards: pinning, which card is on screen, photo heights
    node tests/cards-fit.mjs      # division cards on 29 screen sizes, both languages: text fits, nothing cut
    node tests/cutoff.mjs         # text cut off anywhere on the five pages (measures the letters), both languages
    node tests/swipe.mjs          # the swipe row of cards (with reduce motion, or a window under 340 px tall)
    node tests/manners.mjs        # 8 ways in: finger swipes on a slow phone, slow 3G, data saver, reduce motion,
                                  # no JavaScript, keyboard only, 200% zoom, Edge; then the header (part 9).
                                  # Each part opens the pages that have what it tests
    tests/wsl-browsers.sh         # Firefox and Safari's engine (WebKit), laptop and phone sizes, iPhone 13 and SE:
                                  # wsl -d Ubuntu-24.04 -- bash tests/wsl-browsers.sh (sets them up without admin
                                  # rights, then runs tests/engines.mjs; on Windows, Smart App Control can block them)
    node tests/lang.mjs           # language switch: which page opens, one tap on the globe (same page, other language),
                                  # choice remembered, Back button, old one-page links (#services...) open their pages
    node tests/social.mjs         # social icons: links and "coming soon"
    node tests/svc.mjs            # services: the cards pile up as you scroll, photos come up with them (13 sizes, both languages)
    node tests/memory.mjs [a] [b] # memory in a fresh Chrome (page, graphics, all processes), laptop and phone; two addresses compare two builds
    node tests/slow3g.mjs         # load time and size on a slow phone connection
    node tests/offline.mjs        # offline copy: visit once, reload with no network; a page visited once opens offline
    node tests/lighthouse.mjs [addresses]   # Lighthouse scores, the ten pages unless addresses are given (--desktop, --warm, --trace)
    node tests/compare.mjs <a> <b> [runs] [page, e.g. ar/services/]   # Lighthouse on two builds, several runs each
    node tests/visual.mjs <dir>   # full-page screenshots of the five pages; compare two runs to prove a change is invisible

Each test opens the pages it needs from the address it is given: the French site by default; add
`ar/` for the Arabic one, for example `node tests/form.mjs http://localhost:5173/ar/`. `pages`,
`cards-fit`, `cutoff`, `photo-even`, `svc` and `manners` check both languages themselves: give them
the site's address.

## Copyright
© 2026 SahelTech. All rights reserved: see [LICENSE](LICENSE). The photos, fonts and social
media logos belong to their owners and are used under their licenses: see [CREDITS.md](CREDITS.md).
The page source, stylesheet and scripts carry the same notice, and the logo images carry it in
their metadata. The globe icon is drawn for this site.

## Files
- `LICENSE`: copyright notice (all rights reserved)
- `CREDITS.md`: photos, fonts and logos that belong to others, with their licenses
- `src/components/`: the parts of the pages, in English (one small HTML file each, see above)
- `src/i18n/fr.json`, `src/i18n/ar.json`: French and Arabic text
- `src/style.css`: design system and layout (compressed and inlined by `build.mjs`)
- `src/js/main.js`: menu, language switch, scroll animations, divisions, services, form
- `src/js/scene.js`: WebGL hero in plain WebGL (dune lines, drifting sand, hover and hold); runs
  in a background worker or on the page
- `src/social.mjs`: social media addresses
- `build.mjs`: the list of pages; builds the ten pages (with their search-engine and security tags),
  the compressed scripts, `site/sw.js`, `site/sitemap.xml` and `site/404.html`
- `serve.mjs`: local preview server (`node serve.mjs [port] [folder]`); like GitHub Pages, it shows
  `site/404.html` for an address that does not exist
