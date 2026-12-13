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

Neither license requires a credit on the website. See each license for its limits; for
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

## Social media logos

The footer icons are shapes from [Simple Icons](https://simpleicons.org) (CC0 1.0). The
logos are trademarks of their companies (WhatsApp, Facebook, Instagram, LinkedIn, TikTok,
X, YouTube, Telegram) and are used only to link to SahelTech's own accounts.
