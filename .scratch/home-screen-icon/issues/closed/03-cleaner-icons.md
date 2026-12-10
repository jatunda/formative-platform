# 03 — Cleaner vector redraw of the site and School Clock icons

Status: closed

## What

Redraw both icons as clean vector art, chosen from the mockups (artifact "Icon options", round 2, "A1 · Solid gem"):

- **Site:** today's three nested frames (top-right and bottom-left corners cut), drawn as 1-unit lines on a 16-unit grid in `#00bfff`. The diagonal centre bar becomes a solid gem: a long hexagon on the top-left to bottom-right diagonal, in `#00ffea`.
- **Clock:** the outer frame only, with a round clock face and hands in `#00ffea` (unchanged idea from ticket 02, redrawn smooth).

Files, all rebuilt from one source so they can be regenerated:

- `web/favicon.ico` and `web/clock/favicon.ico`: 16×16 and 32×32 PNG images, transparent. The site favicon gains the 32 px image (today it holds only a 16 px bitmap).
- `web/apple-touch-icon.png` (on `#1a202c`) and `web/clock/apple-touch-icon.png` (on `#1e2836`): 180×180, opaque, art scaled 9× with an 18 px margin so iOS's rounded corners don't clip it. The site icon gains this margin (today its art runs to the edges).

The art lives in `web/scripts/icon-art.js` (pure: SVG strings and ICO packing). `npm run make:icons` in `web/` renders it in Playwright's Chromium and writes the four files.

## Acceptance

- Both favicons hold 16 and 32 px PNG images; both PNGs are 180×180 and opaque.
- A unit test guards the files, and the art module's ICO packing and gem shape.
