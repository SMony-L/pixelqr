# Pixelcode

[![CI](https://github.com/SMony-L/pixelqr/actions/workflows/ci.yml/badge.svg)](https://github.com/SMony-L/pixelqr/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Free, open-source pixel-art codes that any phone camera can scan. Paste a link, pick a look, save a PNG or SVG.

**Try it: [smony-l.github.io/pixelqr](https://smony-l.github.io/pixelqr/)**

Everything runs in your browser. There is no server, no account, no tracking, and your link and any picture you add never leave your device.

## Why it is a QR code underneath

A stock iPhone or Android camera only decodes standard symbologies. A custom "pixel image" format would not scan, so Pixelcode draws a **standard QR code** (ISO/IEC 18004) in a pixel-art style: square pixels, rounded tiles or fuse beads, in palettes of your choice, with an optional 9 x 9 pixel sprite or your own picture in the middle.

The risk with styled QR codes is that they look good and fail to scan. So Pixelcode **decodes every code in your browser before you can save it**, and also tries it small, blurred and JPEG-compressed. If a look does not decode, Save stays off and "Make it scan" offers the nearest look that does.

## Features

- Pixel, tile and bead shapes; eight palettes; solid, speckled, banded or picture-derived colour.
- Center sprites (heart, star, play, bolt, smile, crown) or your own picture.
- Scan check with four tests: clean, small print, soft focus, compressed photo.
- PNG at 512, 1024 or 2048 px and a scalable SVG. The exported PNG is decoded again before it downloads.
- Link safety: only `http` and `https`, credentials in the link are rejected, look-alike and local addresses are flagged.
- Works on phones and desktops; respects reduced motion.

## Limits, stated plainly

- **Static codes only.** The link is written into the code. A printed code cannot be edited or tracked, and it never expires. Dynamic short links and scan analytics are out of scope for v1 (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).
- **The scan check is a software decoder, not a phone.** It uses [jsQR](https://github.com/cozmo/jsQR), which is unmaintained and stricter than most phone scanners in our tests, so a pass is conservative. Print a test before a big run.
- **No transparent backgrounds.** Scanning needs a light field.
- Very long links (roughly over 1,200 characters with a center sprite) may not fit and are refused with a clear message.

## Develop

Needs Node 22 or newer.

```bash
git clone https://github.com/SMony-L/pixelqr.git
cd pixelqr
npm ci
npm run dev          # http://127.0.0.1:5180
npm run typecheck
npm test             # unit and round-trip tests (jsQR and ZXing)
npm run build        # type-checks, then writes dist/
npm run test:e2e     # Playwright, desktop and Pixel 7 (builds and serves dist/)
npm run audit:prod   # fails on high-severity runtime vulnerabilities
```

The first `npm run test:e2e` needs a browser: `npx playwright install chromium`.

## Deploy

The output is static files in `dist/`, so any static host works and cost does not grow with users. Asset URLs are relative, so the same build runs at a domain root, under a sub-path or on a custom domain.

- **GitHub Pages (how the live site is published):** `.github/workflows/pages.yml` tests, builds and deploys `dist/` on every push to `main`. In a fork, set Settings, Pages, Source to "GitHub Actions". Pages cannot send headers, so the build also injects the Content Security Policy as a `<meta>` tag. `frame-ancestors` and HSTS cannot be set that way, so prefer a host that sends headers if you need them.
- **Vercel:** `vercel.json` already sets the security headers and caching.
- **Cloudflare Pages or Netlify:** build command `npm run build`, output `dist`. The build also writes a `_headers` file with the same policy.

## Security

The page ships a strict Content Security Policy (no inline code, no network access, Trusted Types required) and the UI avoids every HTML-injection sink. The policy is tested in a real browser, including negative controls that prove `innerHTML`, inline scripts, `eval` and `fetch` are refused. See [SECURITY.md](SECURITY.md) to report a vulnerability and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the threat model.

## Project layout

```
src/core      link rules, QR matrix, scene (per-module colour and shape), verify, autofix, upload checks
src/render    canvas and SVG renderers (both draw the same scene)
src/ui        vanilla TypeScript UI; no framework, no innerHTML
src/security  the CSP, written once and emitted as a meta tag, _headers and vercel.json
tests         unit and round-trip tests, Playwright end-to-end tests
```

Design notes live in [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md).

## References

- ISO/IEC 18004: QR code symbology, including the four error-correction levels (L about 7%, M 15%, Q 25%, H 30% of codewords can be restored). [Explainer](https://www.qrcode-handbook.com/en/general/qr-code-error-correction-explained/).
- [jsQR](https://github.com/cozmo/jsQR) (in-browser check), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (the encoder), [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (a second, independent decoder used only in tests).

## License

[MIT](LICENSE). The licenses of the code and font the site ships (qrcode-generator, jsQR, Unbounded) are reproduced in [`public/THIRD-PARTY-NOTICES.txt`](public/THIRD-PARTY-NOTICES.txt). The site serves that file next to its index page and links it from the footer.

QR Code is a registered trademark of DENSO WAVE INCORPORATED.
