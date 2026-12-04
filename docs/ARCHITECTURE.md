# Architecture and threat model

Status: v1 (static, client-side only). Read this before changing anything in `src/core` or the security headers.

## Problem

Content creators want a link that scans from a phone camera but looks like pixel art. A stock iOS or Android camera only decodes standard symbologies, so the output must be a standard QR code (ISO/IEC 18004). A QR code already is a grid of pixels. We style that grid and then prove, in the browser, that the styled result still decodes to the exact link.

## Decisions

| Decision | Why | Cost we accept |
| --- | --- | --- |
| Static codes: the URL is encoded directly in the symbol | No server, database, accounts or redirects. Nothing to scale, breach, abuse or pay for. Printed codes never expire. | A printed code cannot be edited or tracked. Dynamic short links are explicitly out of scope for v1 (see "Not in v1"). |
| 100% client side, CSP `connect-src 'none'` | The link and any uploaded image cannot leave the device, and the browser enforces it. | No cross-device history or sharing. |
| Standard QR encoder (`qrcode-generator`) | Encoders are easy to get subtly wrong. We only style the matrix it returns. | One small MIT dependency. |
| Decode every code before download (`jsqr`) | Art-QR tools commonly ship codes that fail to scan. The download buttons stay disabled unless the rendered image decodes to the exact link. | jsQR is a weaker decoder than phone scanners, so it can reject a code a phone would read. That is the safe direction. |
| Stress tests (small, blurred, JPEG-compressed) | Creators show codes in compressed video and tiny overlays. | A few extra decodes per change, off the critical path. |
| Vanilla TypeScript, no UI framework | Smallest bundle, smallest supply chain, no HTML-injection sinks to police. | A little more DOM code. |

## Data flow

```
input URL ──► core/url.ts     parse, allow-list scheme, strip credentials, reject control and bidi chars
              │ normalized ASCII URL
              ▼
          core/qr.ts          QR matrix, error-correction level, minimum version for the centerpiece
              │ matrix
              ▼
          core/scene.ts       per-module color + shape, centerpiece cut-out, contrast clamping
              │ scene
              ├──► render/canvas.ts ──► screen, PNG
              ├──► render/svg.ts    ──► SVG
              └──► core/verify.ts   ──► decode(rendered pixels) must equal the URL
```

`scene` is the single source of truth. The canvas and SVG renderers never decide what is dark or light, so what we verify is what we export.

## Scan-safety rules (enforced in `core/scene.ts`)

1. Finder patterns are always drawn solid in the darkest palette color.
2. Four-module quiet zone, always light.
3. Every dark module is clamped to a maximum lightness and every light module to a minimum lightness (OKLab), so the luminance contrast ratio stays at least 4.5:1 whatever the palette or image.
4. The centerpiece is a square of modules replaced by a sprite, limited to 10% of the symbol area and only with error-correction level Q or H. A minimum symbol version keeps the cut-out small relative to the symbol.
5. The decode check is the final authority; the rules above only make it pass reliably.
6. Shape geometry is part of the safety contract (`render/geometry.ts`). Decoders sample the centre of each module, so a bead is a full-size disc (radius 0.5 of a module) with a darker hole, and the finder's inner block is a rounded square, not a circle. Smaller beads and a circular finder core made jsQR fail to locate the code at 10 to 16 px per module, while ZXing still read it. Change these constants only with `scripts/sweep.ts` and the round-trip tests green.

## Verification and the "Make it scan" fix

`core/verify.ts` renders the scene four ways and decodes each: crisp at 10 px per module (the download gate), small at 4 px, blurred (8 px plus a 3 x 3 box blur) and JPEG-compressed at quality 0.3. Crisp must pass to enable Save. The other three are shown as chips ("Small print", "Soft focus", "Compressed photo"), so a code that is valid but fragile says so.

When a look fails, or passes but is not robust, `core/autofix.ts` offers one button, "Make it scan". It walks a fixed ladder, keeping each earlier step: bead to tile, tile to pixel, speckle or image colours to one colour, centre picture removed, error correction raised to H. It returns the first scene that is robust, otherwise the step that scored best, and nothing when no step beats the start or when the start is already robust. It skips a step whose scene cannot be built, and stops when its abort signal fires.

Export is gated twice. The PNG and SVG are produced from the same scene, and the exported PNG is decoded again before the download starts; if that decode does not return the exact link, the export throws instead of saving.

A link that cannot fit at the chosen error-correction level throws `QrCapacityError` and is shown as "This link doesn't fit". At version 40, level H holds about 1273 bytes and Q about 1663, which is below the 2048-character input cap, so very long links can be refused.

## Threat model

| Threat | Mitigation |
| --- | --- |
| Malicious link scheme (`javascript:`, `data:`, `file:`) encoded into a code someone else scans | Allow-list `http:` and `https:` only. Credentials in the URL (`user:pass@host`) are rejected because they are a phishing pattern. |
| Look-alike (IDN homograph) domains | URLs are normalized by the WHATWG parser, so the host is shown in punycode and flagged when it contains `xn--`. Bidi and control characters are rejected. |
| Script injection through the DOM | UI is built with `createElement` and `textContent`. No `innerHTML`, `eval` or `new Function` (enforced by a test). Trusted Types are required by the CSP. |
| Script injection through SVG export | SVG is assembled from numbers and validated `#rrggbb` colors. The only string, the title, is XML-escaped. SVG is never accepted as an upload. |
| Hostile uploads (polyglots, decompression bombs, huge dimensions) | Type is decided from magic bytes, not the file name or MIME type. Size is capped at 5 MB and dimensions at 8192 px per side, read from the header before decoding. Only PNG, JPEG, WebP and GIF are accepted. Pixels are reduced to a few dozen colors; the original never leaves the page. |
| Data exfiltration by a compromised dependency | `connect-src 'none'`, `default-src 'none'`, no third-party origins, fonts self-hosted. |
| Clickjacking | `frame-ancestors 'none'` and `X-Frame-Options: DENY`. |
| Supply chain | Three runtime dependencies, exact versions, lockfile committed, `npm audit` and CodeQL (code and workflows) in CI, Dependabot for updates, Actions pinned to commit SHAs, `main` protected by a ruleset. |
| Abuse of a free service (spam or phishing campaigns through our links) | There are no short links or redirects, so we cannot be used as an open redirector and have nothing to take down. A code points straight at its destination. |

## Scalability

The deployed artifact is static files behind a CDN. Hashed assets are `immutable` and cached for a year; the HTML is revalidated. All compute runs on the user's device, so cost per user is zero and capacity is the CDN's. There is no state to shard, no cold start and no per-request cost. Any static host works: `vercel.json` and the generated `_headers` carry the same headers, and the build also injects a CSP `<meta>` for hosts that cannot set headers (for example GitHub Pages, where `frame-ancestors` cannot be expressed in a meta tag).

## Testing strategy

* Unit: URL normalization and rejection, matrix invariants, contrast clamping, upload sniffing.
* Round trip (the important one): render real codes across styles, palettes, error-correction levels and URL lengths with `@napi-rs/canvas`, then decode with **jsQR and ZXing (a different decoder)**. Both must return the exact URL.
* Header drift: `vercel.json`, the generated `_headers` and the CSP meta must all equal the CSP built from `src/security/csp.ts`.
* E2E (Playwright, desktop and a Pixel 7 profile): type a link, wait for the scan check, download the PNG and SVG, and decode the downloaded files with ZXing in Node, outside the app. Every test fails on any console error or warning, page error, failed request or `securitypolicyviolation`. Other cases cover the example state, scheme auto-add, dangerous links, the stale board, links that do not fit, look changes that re-verify, picture upload and a fake image, horizontal scroll and touch-target size.
* CSP negative controls (`tests/e2e/csp.spec.ts`): the shipped policy must refuse `innerHTML` (Trusted Types), inline script text, `fetch` and `eval`. A control run with `bypassCSP: true` proves the probe can detect each of them. Note that `page.evaluate` skips the CSP eval check because it runs through the debugger protocol, so the eval probe is appended to the page's own bundle through `page.route` and reports through a `data-` attribute.
* Not covered: a physical phone. jsQR is unmaintained (last release 2019) and stricter than modern phone decoders in our sweeps, so a pass is conservative, but print one before a large run.

## Not in v1

* Dynamic short links and scan analytics. They need storage, abuse handling (phishing reports, malware scanning, takedowns), rate limiting and a paid database. If added, keep them in a separate service so the static generator stays zero-trust and free.
* Transparent backgrounds. Scanning needs a light field, so a transparent code only works over light artwork. Better handled as an explicit "light plate" option later.
* Offline support (service worker) and localization.
