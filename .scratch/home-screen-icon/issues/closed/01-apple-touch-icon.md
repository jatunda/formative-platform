# 01 — Home-screen shortcut icon on iPhone

Status: closed

## Problem

Adding any page of the site to an iPhone home screen gives a shortcut with no icon. iOS ignores `favicon.ico` (16×16) for home-screen shortcuts. Instead it uses a `<link rel="apple-touch-icon">` or, if there is none, fetches `/apple-touch-icon.png` from the site root. The site has neither, and the `**` hosting rewrite answers that request with `index.html`, so iOS gets HTML instead of an image.

## Fix

Ship a 180×180 PNG at `web/apple-touch-icon.png`. `build.js` copies `web/` to the hosting root, and Firebase Hosting serves static files before rewrites, so `/apple-touch-icon.png` resolves on every page with no per-page markup. This covers the SSR `/p/` and `/practice/` pages and `/clock` too.

Artwork: the existing favicon, scaled up 11× with sharp pixels and centred on the site's dark background (`--bg-dark`, `#1a202c`). The background is solid because iOS fills transparent areas with black.

## Acceptance

- `web/apple-touch-icon.png` exists and is a 180×180 PNG with no transparency.
- A unit test guards both.
