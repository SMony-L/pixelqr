# Security policy

## Reporting a vulnerability

Please report security issues privately through GitHub's **Report a vulnerability** button on this repository's Security tab (private vulnerability reporting). Do not open a public issue for a vulnerability.

Include what you found, how to reproduce it, and the impact you expect. We aim to acknowledge a report within 3 working days and to ship or schedule a fix within 30 days; we will credit you unless you prefer not to be named.

## Scope

In scope: the web app in this repository, its build output and its security headers.

Of particular interest:

- Any way to run script in the page (XSS), including through the link field, an uploaded image or the SVG export.
- Any way to make the page send the link or an uploaded picture to another origin.
- A link that the app accepts but that should be refused (for example a non-`http(s)` scheme or embedded credentials), or one that is shown differently from what the code encodes.
- A code the app reports as scannable that does not decode to exactly the link shown.
- A weakness in the CSP or the headers in `vercel.json` and the generated `_headers`.

Out of scope: a code that scans on one phone and not another (see "Limits" in the README), denial of service through very large files on the reporter's own device, and issues in third-party hosting.

## How the app is hardened

See the threat model in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). In short: static files only, no backend and no network access from the page (`connect-src 'none'`), Trusted Types required, no `innerHTML` or `eval` (enforced by a test), strict link and upload validation, three runtime dependencies pinned to exact versions, `npm audit`, CodeQL and Dependabot in CI, GitHub Actions pinned to commit SHAs, and a protected `main` branch that only changes through pull requests with passing checks.

## Supported versions

Only the latest release on the default branch receives fixes.
