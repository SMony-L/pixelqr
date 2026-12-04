# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Content creators (YouTubers, streamers, TikTok/Instagram creators, podcasters, newsletter writers, indie makers). They need a scannable link that looks like part of their brand. They put it on stream overlays, video end cards, thumbnails, slides, stickers, merch, business cards and posters, and it must scan the first time from a phone camera, often off a compressed video or a screen.

## Product Purpose
Free, open-source website that turns a URL into a pixel-art styled code that any stock phone camera scans, so creators never have to pick between "scans" and "looks designed". Success: a creator pastes a link, picks a look, sees a green "scan verified" result, and downloads a high-resolution file in under a minute, with no account.

## Positioning
Standard QR (ISO/IEC 18004) underneath, pixel art on top, and every code is decoded in the browser before it can be downloaded. The code is generated locally, so the URL and any uploaded image never leave the device. Generic QR sites show a black-and-white square; art-QR tools ship pretty codes that fail to scan. This one proves each code scans.

## Operating Context
Used on phones and laptops, usually in short sessions. Output goes to video editors, print shops and slide decks, so exports are vector (SVG) and large PNG. Scanning needs a light field, so transparent backgrounds are not offered in v1. Codes are static: the URL is encoded directly, so a printed code never expires and works with no server, but it cannot be edited after printing.

## Capabilities and Constraints
- v1 is static and client-side only: no backend, database, accounts, short links, analytics or ads.
- Input: one http(s) URL. Other schemes (javascript:, data:, file:) are rejected.
- Output: PNG and SVG. A live scan check runs a real decoder on the rendered image.
- Styles: pixel-art module shapes, palettes, a pixel-art sprite or an uploaded raster image (PNG/JPEG/WebP/GIF only; SVG upload is not accepted) in the center.
- Scannability rules are non-negotiable: finder patterns intact, 4-module quiet zone, sufficient contrast, error correction level chosen to cover the center image.
- Working name: Pixelcode (undecided).
- Open decision: dynamic short links with scan analytics is explicitly out of scope for v1.

## Brand Commitments
Free for everyone and open source. No watermark, no signup, no expiry.

## Evidence on Hand
No testimonials, customers, usage numbers or benchmarks exist. Do not invent any.

## Product Principles
1. Scans first, style second: a code that does not decode is never offered for download.
2. Private by construction: nothing is uploaded, logged or tracked.
3. Free and open: no accounts, no watermark, and the code can be audited.
4. The creator's brand becomes the pixels: palette and sprite are the personalization, not decoration.
5. Honest limits: say when a design is too risky to scan and show how to fix it.

## Accessibility & Inclusion
WCAG 2.2 AA for the interface. Keyboard operable, visible focus, screen-reader labels, reduced-motion respected. Generated codes carry alt text containing the encoded URL. Color is never the only signal for scan status.
