# Credits

Everything in this repository was made for SahelTech and belongs to SahelTech (see
[LICENSE](LICENSE)), except the material below. It is used under licenses that allow
commercial use on this website, and its copyright stays with its owners. Resizing and
compressing the photos does not change who owns them.

## Photos

| File | Source | License |
|---|---|---|
| `site/assets/img/div-code-*.webp` | Unsplash: https://images.unsplash.com/photo-1555066931-4365d14bab8c | [Unsplash License](https://unsplash.com/license) |
| `site/assets/img/div-payment-*.webp` | Unsplash: https://images.unsplash.com/photo-1556742049-0cfed4f6a45d | Unsplash License |
| `site/assets/img/div-travel-*.webp` | Unsplash: https://images.unsplash.com/photo-1436491865332-7a61a109cc05 | Unsplash License |
| `site/assets/img/svc-web-*.webp` | Pexels: https://www.pexels.com/photo/9553905/ | [Pexels License](https://www.pexels.com/license/) |
| `site/assets/img/svc-software-*.webp` | Pexels: https://www.pexels.com/photo/7109243/ | Pexels License |
| `site/assets/img/svc-support-*.webp` | Pexels: https://www.pexels.com/photo/442150/ | Pexels License |
| `site/assets/img/svc-cctv-*.webp` | Pexels: https://www.pexels.com/photo/37591149/ | Pexels License |
| `site/assets/img/svc-payments-*.webp` | Pexels: https://www.pexels.com/photo/5332468/ | Pexels License |
| `site/assets/img/svc-travel-*.webp` | Pexels: https://www.pexels.com/photo/37751474/ | Pexels License |
| `site/assets/img/home-about-600.webp` | StockSnap: https://stocksnap.io/photo/team-meeting-2R1OMUFVO5 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `site/assets/img/home-mission-600.webp` | StockSnap: https://stocksnap.io/photo/work-business-J5LXKNDREC | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `site/assets/img/home-vision-600.webp` | StockSnap: https://stocksnap.io/photo/tree-nature-KCD42VQU63 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `site/assets/img/home-contact-600.webp` | StockSnap: https://stocksnap.io/photo/browsing-smartphone-DWWVTA8R8H | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `site/assets/img/step-early-600.webp` | StockSnap: https://stocksnap.io/photo/working-together-DKO3B7QNG7 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `site/assets/img/step-parts-600.webp` | StockSnap: https://stocksnap.io/photo/design-wireframe-20VFXOOUWG | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `site/assets/img/step-phone-600.webp` | StockSnap: https://stocksnap.io/photo/technology-gadgets-53ZHDXTL23 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

None of these licenses requires a credit on the website. See each license for its limits; for
example, the photos may not be resold as they are.

## Fonts

- Instrument Serif: Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif)
- Plus Jakarta Sans: Copyright 2020 The Plus Jakarta Sans Project Authors (https://github.com/tokotype/PlusJakartaSans)
- Katibeh (Arabic titles): Copyright 2015, 2016 KB-Studio (www.k-b-studio.com). Copyright 2015, 2016
  Lasse Fister. Copyright 2015, 2016 Eduardo Tunni.
- Readex Pro (Arabic text): Copyright 2019 The Readex Pro Project Authors (https://github.com/ThomasJockin/readexpro)

All four use the SIL Open Font License 1.1, which allows use on commercial websites. The
license text is served with the fonts in `site/assets/fonts/OFL.txt`, as the license requires.

The two Arabic fonts are reduced copies: only the letters Modern Standard Arabic needs, to keep
the download small. They were made from the Fontsource packages (version 5.3.1) with fonttools
(`pip install fonttools brotli`):

    pyftsubset katibeh-arabic-400-normal.woff2 --unicodes="U+060C,U+061B,U+061F,U+0621-063A,U+0640-0652,U+0660-066D,U+0670,U+200C-200F" --flavor=woff2 --output-file=site/assets/fonts/katibeh-arabic.woff2
    pyftsubset readex-pro-arabic-wght-normal.woff2 --unicodes="(same list)" --flavor=woff2 --output-file=site/assets/fonts/readex-arabic.woff2

If new Arabic text needs a letter outside that list, add it to both commands and to the
`unicode-range` of the Arabic fonts in `src/style.css`.

The Latin fonts (Instrument Serif, Plus Jakarta Sans) are reduced the same way, to the letters
French and English need, which almost halves the serif files. They were made from the earlier
full Latin files of the same names (Fontsource, still in the git history at commit 88c794b).
The serif loses its hinting (it is only used at large sizes, where hinting does not show);
Jakarta keeps it, for small text:

    pyftsubset instrument-serif-latin-400-normal.woff2 --unicodes="U+0020-007E,U+00A0,U+00A9,U+00AB,U+00B0,U+00B7,U+00BB,U+00C0,U+00C2,U+00C4,U+00C6-00CB,U+00CE,U+00CF,U+00D4,U+00D6,U+00D9,U+00DB,U+00DC,U+00E0,U+00E2,U+00E4,U+00E6-00EB,U+00EE,U+00EF,U+00F4,U+00F6,U+00F9,U+00FB,U+00FC,U+00FF,U+0152,U+0153,U+0178,U+2009,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+202F,U+20AC" --no-hinting --name-IDs='*' --flavor=woff2 --output-file=site/assets/fonts/instrument-serif-latin-400-normal.woff2
    pyftsubset instrument-serif-latin-400-italic.woff2 --unicodes="(same list)" --no-hinting --name-IDs='*' --flavor=woff2 --output-file=site/assets/fonts/instrument-serif-latin-400-italic.woff2
    pyftsubset jakarta.woff2 --unicodes="U+0020-007E,U+00A0-00FF,U+0152,U+0153,U+0178,U+2009,U+2013,U+2014,U+2018-201E,U+2022,U+2026,U+2039,U+203A,U+202F,U+20AC,U+2122" --name-IDs='*' --flavor=woff2 --output-file=site/assets/fonts/jakarta.woff2

The serif list is also in `build.mjs` (LATIN_FONT_CHARS): the build warns if the page text ever
needs a character outside it. Add the character there and to these commands, then run them again.

## Social media logos

The footer icons are shapes from [Simple Icons](https://simpleicons.org) (CC0 1.0). The
logos are trademarks of their companies (WhatsApp, Facebook, Instagram, LinkedIn, TikTok,
X, YouTube, Telegram) and are used only to link to SahelTech's own accounts.
