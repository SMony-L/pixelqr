# Contributing

Thanks for helping. Pixelcode is small on purpose: a static page, three runtime dependencies, no framework.

## Set up

```bash
git clone https://github.com/SMony-L/pixelqr.git
cd pixelqr
npm ci
npm run dev
```

Node 22 or newer. Before opening a pull request, run:

```bash
npm run typecheck && npm test && npm run build && npm run test:e2e
```

## Rules that keep the project safe

1. **A code that does not decode must never be downloadable.** Every look must pass the round-trip tests with both jsQR and ZXing. If you add a shape, palette or sprite, add it to `scripts/sweep.ts` coverage and run `npx tsx scripts/sweep.ts`.
2. **Do not change `src/render/geometry.ts` constants casually.** Bead radius and finder shape decide whether decoders can find the code. See the scan-safety notes in `docs/ARCHITECTURE.md`.
3. **No HTML-injection sinks.** Build the UI with `h()` from `src/ui/dom.ts` (`createElement`, `textContent`, CSSOM). `innerHTML`, `eval`, `new Function`, inline `style=` and inline handlers are rejected by `tests/unit/security.test.ts`.
4. **No new network access or third-party origins.** The CSP is `connect-src 'none'`. Change it only in `src/security/csp.ts`; the meta tag, `_headers` and `vercel.json` are checked against it.
5. **Runtime dependencies need a reason.** Pin exact versions and say what the dependency does that we cannot do in a few lines. Add its license text to `public/THIRD-PARTY-NOTICES.txt`; `npm test` fails until you do, because the minifier strips license comments from the bundle.
6. **Keep copy plain.** Say what the check did and what it did not do.

## Style

TypeScript with strict settings. Keep functions small and typed, put pure logic in `src/core`, and test behavior that could silently produce a code that does not scan. See [DESIGN.md](DESIGN.md) before changing the look.

## Pull requests

Keep them focused, describe what changed and why, and mention any look or limit that you tested on a physical phone. By contributing you agree that your work is released under the [MIT license](LICENSE).
