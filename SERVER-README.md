# United Church of God, Hong Kong: the site for ucg.org.hk

This branch (`hk-server`) is the church website made ready for a web server in Hong Kong at
**https://ucg.org.hk/**. It is made from the `main` branch by a script (make_hk.py, kept with the project's
files): change `main`, then have the copy made again. Do not edit this branch by hand.

## What is different from the test site

- Every page's own address (for search engines and link previews) is `https://ucg.org.hk/...`.
- The page shown for a missing address (`404.html`) works at any depth.
- Cloudflare's `_headers` and `_redirects` are replaced by server settings:
  - nginx: `server/nginx-ucg.org.hk.conf` (include it in the `server { }` block for ucg.org.hk)
  - Apache: `.htaccess` (already in the top folder)
  Both forward the old ucghk.org addresses to the matching page. The nginx settings were tested with nginx 1.24.

## Putting it on the server

1. Upload every file and folder in this branch to the web folder for ucg.org.hk (keep the folders as they are).
   The `server` folder and this file can stay; they are not linked from the site.
2. Turn on HTTPS for ucg.org.hk (and www.ucg.org.hk forwarding to it).
3. Open https://ucg.org.hk/ and a missing address such as https://ucg.org.hk/xyz to check both.

Nothing on the site is loaded from any other server: fonts, pictures, the Bible text, sound and search are
all in these files, so the pages load in mainland China wherever the server itself can be reached.
No ICP licence is needed for a server in Hong Kong.

## Launch day (not yet: this is still a test site)

- Delete the `X-Robots-Tag` line in the server settings.
- In `robots.txt`, change `Disallow: /` to `Allow: /`.
- Remove `<meta name="robots" content="noindex, nofollow">` from the pages (the script can do this).
- Then point ucghk.org at the new site if wanted.
