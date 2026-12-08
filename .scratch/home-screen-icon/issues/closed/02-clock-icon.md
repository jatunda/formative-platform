# 02 — School Clock gets its own favicon and home-screen icon

Status: closed

## What

`/clock` gets its own icon, a variant of the site mark chosen from the mockups (canvas "School Clock home-screen icon mockups", Round 2, "A1 · One frame, large clock"). It keeps the site icon's outer chamfered frame and puts a 10×10 pixel clock face, centred, inside it, with at least one empty pixel between the two. The frame is `#00bfff` and the clock face and hands are `#00ffea`, the site icon's two colours.

- `web/clock/favicon.ico`: 16×16 and 32×32 images, transparent background, like the site favicon.
- `web/clock/apple-touch-icon.png`: 180×180, opaque, on the clock's background (`#1e2836`). The art is scaled 9× with an 18 px margin, as in the mockup, so iOS's rounded corners don't clip the frame.
- `web/clock/index.html` links both by absolute path (`/clock/...`). The page has no `<link rel="icon">` today, so browsers fall back to the site's `/favicon.ico`.

The rest of the site keeps the icons from ticket 01.

## Acceptance

- Both files exist with the sizes above. The PNG is opaque, and the ICO holds 16 and 32 px images.
- `web/clock/index.html` declares `rel="icon"` and `rel="apple-touch-icon"` pointing at them.
- A unit test guards all of this.
