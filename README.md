# SahelTech 3D site

A fifteen-page SahelTech site (home, about, services with a page for each service, divisions with a
page for each division, how we work, contact) with a line drawing of dunes in the home page's hero. It is built to be light,
in download and in memory: no libraries (CSS transitions, IntersectionObserver), and nothing keeps moving
once a page has opened. With data saver on or on 2G, the dunes drawing is not downloaded. It's
an original design in the style of award-winning studio sites.

The site is in two languages: French at the root (`/`) and Arabic under `/ar/`, read right to left.
Each page in each language is complete on its own, so visitors download only their language.

## Pages and addresses
Fifteen pages, in French and in Arabic (thirty in all). This is also the site's keyword map: each page
has its own title and description, written for what people search for.

| Page | French | Arabic | Title (French) |
|---|---|---|---|
| Home | `/` | `/ar/` | SahelTech · Une technologie moderne au service du Tchad |
| About | `/a-propos/` | `/ar/a-propos/` | Qui sommes-nous ? Mission, vision et valeurs |
| Services | `/services/` | `/ar/services/` | Services informatiques, paiements et voyages à N’Djamena |
| - Websites and mobile apps | `/services/sites-web-applications/` | under `/ar/` | Sites web et applications mobiles à N’Djamena |
| - Business software | `/services/logiciels-de-gestion/` | under `/ar/` | Logiciels de gestion d’entreprise à N’Djamena |
| - IT support and training | `/services/support-informatique/` | under `/ar/` | Support informatique et formation à N’Djamena |
| - CCTV and security | `/services/videosurveillance-securite/` | under `/ar/` | Vidéosurveillance et sécurité à N’Djamena |
| - Digital payments | `/services/paiement-numerique/` | under `/ar/` | Solutions de paiement numérique à N’Djamena |
| - Travel and visas | `/services/voyages-visas/` | under `/ar/` | Voyages et visas depuis N’Djamena |
| Divisions | `/departements/` | `/ar/departements/` | Nos départements : Technologie, Numérique et Voyages |
| - Technology | `/departements/technologie/` | under `/ar/` | Département Technologie : logiciels, informatique et sécurité |
| - Digital | `/departements/numerique/` | under `/ar/` | Département Numérique : paiements numériques et mobile money |
| - Travel | `/departements/voyages/` | under `/ar/` | Département Voyages : visas, vols et hôtels |
| How we work | `/methode/` | `/ar/methode/` | Notre méthode : des systèmes simples à utiliser |
| Contact | `/contact/` | `/ar/contact/` | Contactez-nous à N’Djamena |

Getting around:
- Laptops and tablets (744 px wide and more) have a navbar with the main pages. Services and Divisions
  have an arrow that opens the list of their pages (a mouse also opens it by pointing at it). From
  1120 px the navbar also has the "Start a project" button. The page that is open is blue, and so is
  its section on a service or division page.
- Phones (743 px wide or less, also turned sideways) have the Menu button instead, with the same pages;
  Services and Divisions have an arrow there too, which shows their pages under them.
- The services and divisions pages, and each service and division page, start with a bar of the
  section's pages (on phones it scrolls sideways, with the open page in view), then a breadcrumb
  (Home ✦ Services ✦ the service).
- The services and divisions pages are short grids of cards, one per service or division, each
  opening its page. A service's page has its full text, what it includes, its division and its photo;
  a division's page has its text, its photo and its services. A big "Next" link at the bottom of each
  page leads on.
- The home page, after the hero, sums up the whole company, a row each with a link to its page: who
  we are (the company in a few lines, its office, divisions, services and clients, the mission,
  vision and values), the six services and the three divisions (name and a few lines each), how we
  work (the three steps) and the contact details (phone, WhatsApp, email, office).

Links to the parts of the old one-page site still work: `/#about`, `/#services`, `/#divisions`,
`/#approach` and `/#contact` (and the same under `/ar/`) open the matching page.

## Edit and run locally
The pages are put together from `src/components/`, one small HTML file per part, written in English:

- `layout.html`: the frame every page shares (head, header, main part, footer, scripts)
- `header.html`, `footer.html`: the header with its navbar and menu, and the footer (with the "Next" link)
- `hero.html`, `brief.html`: the home page. `brief.html` holds only the layout of the summary: the
  build fills it with the text of the other parts (about, mission, the cards, the method, the page
  titles), so it always says the same as the pages. Texts marked `data-more` show their first lines, with
  a "Read more" button (`main.js`) that opens the rest in place; `about.html`, `mission.html`: the about page
- `services.html`, `divisions.html`: the services and divisions pages. Their cards are also where
  each service and division is written: its name, text, what it includes, its address (the card's
  link), its photo (`data-photo`) and, for a service, its division (`data-division`)
- `service.html`, `division.html`: the page of one service and of one division; the build makes one
  page per card, filling in the card's text and photo (the `{{...}}` marks)
- `approach.html`, `contact.html`: one page each

In the components, `<!--list:services-->` and `<!--list:divisions-->` are filled in by the build with a link
to each service or division page (the navbar's lists, the menu, the bar of a section's pages), so a new
card shows everywhere at once.

The list of pages (their parts, title and description) is at the top of `build.mjs`, with the titles of
the service and division pages (their descriptions are the cards' texts).
`src/i18n/fr.json` and `src/i18n/ar.json` hold the French and Arabic text, keyed by the English
text. The build writes the thirty pages to `site/` (`site/index.html`, `site/services/index.html`,
`site/services/voyages-visas/index.html`... and the same under `site/ar/`):

    npm i                   # once: esbuild (compression) and the test tools
    node build.mjs
    node serve.mjs          # http://localhost:5173 (French) and http://localhost:5173/ar/ (Arabic)

To change text, change the English in the component and the matching entries in both
dictionaries. The build stops and lists any text that has no translation, so no English is
left on the live site. Messages shown by the scripts (form errors, menu button) are in the
`js` part of each dictionary.

In the components, links to other pages are written from the site root (`/contact/`, `/services/voyages-visas/`).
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
- The whole site stays under 1 MB: every page, photo, font and file in `site/` came to 969 KB on
  2026-12-23, with a photo for each text of the home page (2.9 MB before the site was slimmed on
  2026-12-19), and `node build.mjs` prints the total and warns above 1 MB. For that, the stylesheet
  and the footer's social icons are one shared file each (`assets/css/style.css`,
  `assets/img/social.svg`) instead of a copy inside every page, each photo is one file, the form's
  messages are only on the contact page, and the sitemap and the schema.org data do not repeat what
  the pages already say (the other-language addresses, the descriptions). The cost: the first page of a visit needs the
  stylesheet before it shows (on a slow 3G connection about 0.9 s later than when every page
  carried its own copy); every page after that is lighter, because the stylesheet is already there.
- The fonts the first screen needs are requested at once, and the first paragraph is visible from
  the first frame.
- The home page's dunes are a still drawing of the 3D scene the site first had: `src/dunes.mjs` works out
  the same lines, and the build writes them to `site/assets/img/dunes-wide.svg` and `dunes-tall.svg`
  (screens taller than 4:5, such as phones, get the tall one; the stylesheet picks, so only one is
  downloaded). Until 2026-12-19 the dunes were live WebGL (`src/js/scene.js`, in git history), which
  kept the processor and graphics chip working for as long as the page was open.
- Scroll effects measure sizes only when the browser reports them (no forced layouts).
- Photos: one on each service and division page and one for each text of the home page, one WebP each,
  600 px wide (720 px until 2026-12-23). The home page's load only when the visitor gets near them. WebP shows in every browser of recent years; AVIF does not
  on older iPhones or in UC Browser. Until 2026-12-19 each photo came as AVIF and WebP in two or three
  sizes (in git history).
- The Latin fonts are cut down to the letters the pages use (commands in CREDITS.md); the build
  warns if new text needs a letter they lack.
- The hero's faint grain is drawn once by the script into a small tile that repeats (it was a live
  SVG noise filter, which the graphics chip had to compute again each time).
- The services and divisions pages used to be long scroll effects (cards piling up with their photos,
  then the divisions held on screen while their cards slid sideways). On 2026-12-19 they became short
  grids of cards, with a page for each service and division, so every page is about two to four
  screens long and nothing is held or pinned while scrolling.
- Memory: the site uses the computer's own mouse pointer (the drawn ring that followed it, which
  needed work on every frame, was removed on 2026-12-17). Headline lines no longer keep a graphics layer each,
  the sliding words pause off screen, and the Scroll line under the hero runs three times, then rests.
  `tests/memory.mjs` measures it. The still dunes (2026-12-19, median of three fresh Chrome runs, home
  page before and after): graphics memory 105 to 86 MB on a laptop and 65 to 43 MB on a phone; all of
  Chrome 409 to 348 MB and 310 to 283 MB. Processor time with the page left alone: about 5.5 s in 10 s
  before, 0.05 s after (the same as a blank page). The drawing itself costs about 11 MB of graphics
  memory on a laptop and nothing measurable on a phone.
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

Measured on 2026-12-19 with Lighthouse on a simulated mid-range phone, in a fresh browser (as
PageSpeed Insights does): accessibility, best practices, SEO and agentic browsing 100 on all thirty
pages, layout shift 0 on every page, first paint 0.8-1.1 s, main content 0.8-1.7 s. Performance swings
between runs on this computer: 69-98 that day (with little free memory), 95-100 on nine of the ten
earlier pages in one run on 2026-12-18. The blocking time is the part that changes, also for an
unchanged page: nearly all of it is the browser's own work, which Lighthouse cannot tie to the page
(one page measured 870 ms, then 4,240 ms), while the site's script takes about 60 ms. So compare two
builds with `tests/compare.mjs`, which alternates their runs: against the five-page build, four runs
each, the median went from 79 to 85 on Notre méthode and from 71 to 72 on the home page.

## Search engines
- Each page has its own title and description (see the table above). It names its own address
  (canonical) and the address of the same page in the other language (hreflang; French is the default).
- `site/sitemap.xml` lists the thirty pages and the date each last changed (the build keeps the old date
  for a page that has not changed). The other-language address is in each page (hreflang), which search
  engines read as well as a sitemap, so the sitemap does not repeat it.
- Structured data (schema.org JSON-LD): on the home page, the business (name, phone, email,
  N'Djamena) and the site; on the other pages, the page and its breadcrumb (Home > page, or Home >
  Services > the service); on the services page, the six services with their pages, each provided by
  SahelTech in Chad; on each service's page, that service and its description (a page's own
  description is in its description tag, so the data does not repeat it). The about page is marked as an about page,
  the services and divisions pages as collections, the contact page as a contact page.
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
    node tests/pages.mjs          # every page, laptop and phone: errors, anything the security policy blocks,
                                  # one h1 and heading order, width; screenshots in shots/pages
    node tests/check.mjs          # the home page and its dunes drawing, then every other page: screenshots in shots/ (made when
                                  # needed, not kept), console errors, anything blocked, title lines, width
    node tests/nav.mjs            # the navbar (from 744 px) or the Menu button (below), checked every 8 px; the navbar's
                                  # lists with a mouse, the keyboard and a finger; the menu's lists; the open page marked
    node tests/form.mjs           # form validation, then WhatsApp + email buttons when sending fails or is slow, and
                                  # the form without JavaScript (no real email is sent)
    node tests/responsive.mjs     # every page: width and tap sizes from 320 px phones to 2560 px screens
    node tests/cutoff.mjs         # text cut off anywhere on every page (measures the letters), menu and navbar lists open,
                                  # both languages (or one: add the address, then fr or ar; about five minutes each)
    node tests/manners.mjs        # 8 ways in: a finger on a slow phone, slow 3G, data saver, reduce motion, no JavaScript,
                                  # keyboard only, 200% zoom, Edge; then the header (part 9).
                                  # Each part opens the pages that have what it tests
    tests/wsl-browsers.sh         # Firefox and Safari's engine (WebKit), laptop and phone sizes, iPhone 13 and SE:
                                  # wsl -d Ubuntu-24.04 -- bash tests/wsl-browsers.sh (sets them up without admin
                                  # rights, then runs tests/engines.mjs; on Windows, Smart App Control can block them).
                                  # Add firefox or webkit at the end to test one of them
    node tests/lang.mjs           # language switch: which page opens, one tap on the globe (same page, other language),
                                  # choice remembered, Back button, old one-page links (#services...) open their pages
    node tests/social.mjs         # social icons: links and "coming soon"
    node tests/memory.mjs [a] [b] # memory in a fresh Chrome (page, graphics, all processes), laptop and phone; two addresses compare two builds
    node tests/slow3g.mjs         # load time and size on a slow phone connection
    node tests/offline.mjs        # offline copy: visit once, reload with no network; a page visited once opens offline
    node tests/lighthouse.mjs [addresses]   # Lighthouse scores, every page unless addresses are given (--desktop, --warm, --trace)
    node tests/compare.mjs <a> <b> [runs] [page, e.g. ar/services/]   # Lighthouse on two builds, several runs each
    node tests/visual.mjs <dir>   # full-page screenshots of every page; compare two runs to prove a change is invisible

The tests read the list of pages from `site/sitemap.xml` (`tests/site-pages.mjs`), so run `node build.mjs`
first. Each test opens the pages it needs from the address it is given: the French site by default; add
`ar/` for the Arabic one, for example `node tests/form.mjs http://localhost:5173/ar/`. `pages`, `nav`,
`cutoff`, `lang` and `manners` check both languages themselves: give them the site's address.
On a computer short of memory, run the long ones in pieces, one after the other: `manners.mjs <address> 1,2,3`
(its parts), `responsive.mjs <address> phone` (or tablet, laptop, desk), `cutoff.mjs <address> fr` (or ar),
`wsl-browsers.sh firefox` (or webkit).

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
- `src/style.css`: design system and layout (compressed by `build.mjs` into `site/assets/css/style.css`, shared by every page)
- `src/js/main.js`: navbar lists and menu, language switch, scroll animations, form
- `src/dunes.mjs`: the home page's dunes drawing (the lines of the site's former 3D scene, worked out
  the way the graphics chip did); `build.mjs` writes it to `site/assets/img/`
- `src/social.mjs`: social media addresses
- `build.mjs`: the list of pages; builds the thirty pages (with their search-engine and security tags),
  the compressed scripts, `site/sw.js`, `site/sitemap.xml` and `site/404.html`
- `serve.mjs`: local preview server (`node serve.mjs [port] [folder]`); like GitHub Pages, it shows
  `site/404.html` for an address that does not exist
