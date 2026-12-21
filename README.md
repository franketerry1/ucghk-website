# United Church of God, Hong Kong: website (test launch)

This repository holds the finished pages of the new website for the United Church of God, Hong Kong, exactly as
they are served. Cloudflare Pages publishes whatever is on the `main` branch; there is no build step.

**This is a test site.** It is not connected to ucghk.org or ucghongkong.org, and it tells search engines to stay out
in three ways: a `noindex` tag on every page, `robots.txt`, and the `X-Robots-Tag` header in `_headers`. All three are
removed when the site is launched for real.

## What is here

| Path | What it is |
|---|---|
| `index.html` and the folders | The site: English, 繁體中文 and 简体中文 (the switch is on every page) |
| `teachings/decks/` | The 40 whiteboards: English in `web/`, `indepth/` and `doctrinal/`; the same 40 in 繁體 under `tc/` and in 简体 under `sc/`. A whiteboard page shows the one that matches the language switch |
| `assets/` | Styles, scripts, fonts, pictures, the Bible text used by the tap-to-read verses |
| `_redirects` | Forwards the addresses of the earlier ucghk.org to the matching pages here. It only matters once that name points at this site |
| `_headers`, `robots.txt` | The test-site settings described above |
| `404.html` | Shown for an address that does not exist |

## Cloudflare Pages settings

- Production branch: `main`
- Framework preset: none
- Build command: none (leave empty)
- Build output directory: `/`

## Changing the site

The pages are generated; they are not meant to be edited by hand here. Changes are made in the site's source and
the generated pages are then placed in this repository, which publishes them.
