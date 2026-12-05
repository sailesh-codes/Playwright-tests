# playwright-hub

> Fast, turnkey Web & API audit CLI powered by Playwright. Audit accessibility, security headers, performance, loading speed, and UI quality with zero test authoring.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen.svg)](https://nodejs.org)
[![Playwright](https://img.shields.io/badge/Playwright-v1.50+-45ba4b.svg)](https://playwright.dev)

---

## Quick Start

Run an audit against any public or local URL without configuration:

```bash
# Run full audit
npx playwright-hub https://example.com

# Audit a local development server
npx playwright-hub http://localhost:3000

# Open the visual HTML audit report
npx playwright-hub report
```

---

## Core Usage & Common Commands

```bash
# 1. Run a specific audit suite
npx playwright-hub https://example.com --suite security
npx playwright-hub https://example.com --suite frontend
npx playwright-hub https://example.com --suite loading

# 2. Benchmark multi-page loading speed with a custom budget (in ms)
npx playwright-hub https://example.com --suite loading --load-budget 3000

# 3. Filter by test name or keyword
npx playwright-hub https://example.com --test "accessibility"

# 4. Launch interactive Playwright UI runner
npx playwright-hub https://example.com --ui

# 5. List all available suites (or raw Playwright specs)
npx playwright-hub list
npx playwright-hub list --raw

# 6. Install Chromium browser binaries & show help
npx playwright-hub install-browsers
npx playwright-hub help
```

### Local Repository Scripts

```bash
npm test                  # Run all 25 audit suites
npm run test:animations   # Run a specific suite (e.g. animations, loading, security)
npm run test:ui           # Open Playwright interactive UI
npm run test:headed       # Run in visible browser window
npm run test:debug        # Run in Playwright debug mode
npm run test:report       # Open the HTML test report
```

---

## Audit Suites

`playwright-hub` provides 25 modular audit suites:

| Suite (`--suite`) | Focus Area | Key Checks |
| :--- | :--- | :--- |
| `basics` | Sanity & SEO Meta | Title, meta tags, broken links, console errors |
| `frontend` | Responsive & A11y | 320px–1920px viewports, axe-core WCAG 2.1 AA |
| `loading` | Multi-Page Speed | Discovers internal routes, measures TTFB, DOM Ready & Full Load |
| `animations` | Animations & Motion | FPS during scroll, GPU compositing, scroll-reveals & overlay safety |
| `performance` | Core Web Vitals | Long tasks (>50ms), JS heap memory, script bloat |
| `api` | REST & Latency | Endpoint health, JSON schema, CRUD operations, <2s SLA |
| `security` | Headers & Leaks | CSP, HSTS, Secure/HttpOnly cookies, sensitive file exposures |
| `forms` | Input Validation | Required fields, email regex format, accessible labels |
| `seo` | Search & Social | `<h1>` hierarchy, canonical URL, OpenGraph & sitemaps |
| `assets` | Media & Payload | Image size budgets, WebP/AVIF formats, font loading |
| `preferences` | User Preferences | Dark/light theme, `prefers-reduced-motion`, print CSS |
| `auth` | Route Gating | 401/403 redirects, login form inputs, token leakage |
| `app` | PWA & Offline | Manifest icons, install prompt, service worker offline fallback |
| `languages` | i18n & Locales | `lang` attribute, regional links, RTL stylesheet alignment |
| `ecommerce` | Storefront & Cart | Cart interactions, pricing displays, secure checkout |
| `visual` | Layout Regression | Multi-viewport responsive visual snapshot stability |
| `compliance` | Privacy & Consent | Pre-consent cookie tracking, CMP banners, legal links |
| `analytics` | Event Tracking | DataLayer payload verification, ad-block crash prevention |
| `chaos` | Network Faults | Slow 3G throttling, HTTP 500 error boundary recovery |
| `files` | File Uploads | Input limits, accepted MIME types, download links |
| `search` | Search Query UI | Input debouncing, empty results state, URL query sync |
| `concurrency` | State & Storage | Cross-tab localStorage updates, BroadcastChannel sync |
| `realtime` | Streaming & WS | WebSocket connections, Server-Sent Events (SSE) |
| `booking` | Dynamic Slots | Geolocation access, live slot reservation timers |
| `billing` | Payment Safety | Card input masking, invoice access control |

---

## CLI Options

| Flag | Description | Default |
| :--- | :--- | :--- |
| `<url>` | Target URL to audit | `https://playwright.dev` |
| `--suite, -s <name>` | Run a single suite | `all` |
| `--test, -t <query>` | Filter tests by title or keyword | None |
| `--file, -f <file>` | Filter tests by spec filename | None |
| `--load-budget <ms>` | Custom budget for loading test | `5000` |
| `--api-url <url>` | Override base URL for REST API tests | Same as target URL |
| `--token <jwt>` | Bearer token for authenticated routes | None |
| `--strict-security` | Fail if CSP or HSTS headers are absent | `false` |
| `--strict-a11y` | Fail on serious accessibility notices | `false` |
| `--ui` | Launch Playwright visual UI dashboard | `false` |
| `--headed` | Run browser in visible window | `false` |
| `--report` | Automatically open HTML report after run | `false` |
| `--verbose` | Display detailed step-by-step test logs | `false` |

---

## Environment Variables

Configure options via `.env` or environment variables:

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `BASE_URL` / `TARGET_URL` | Primary target website | `https://playwright.dev` |
| `API_BASE_URL` | Target REST API endpoint | `https://dummyjson.com` |
| `AUTH_TOKEN` | Bearer token for protected requests | None |
| `LOAD_TIME_BUDGET_MS` | Max acceptable page load duration (ms) | `5000` |
| `MAX_AUDIT_PAGES` | Number of internal pages to crawl for speed | `8` |
| `MIN_ANIMATION_FPS` | Minimum average FPS for `animations` suite | `24` |
| `STRICT_ANIMATIONS` | Fail on layout-thrashing animations or stalls | `false` |
| `STRICT_SECURITY` | Strict header enforcement | `false` |
| `ENV_MODE` | Environment profile (`staging`, `production`) | `staging` |

---

## CI/CD Pipeline (GitHub Actions)

Add this workflow to `.github/workflows/audit.yml` to audit your site on every push or PR:

```yaml
name: Quality & Security Audit

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Install Playwright Browsers
        run: npx playwright install --with-deps chromium
      - name: Run Audit
        run: npx playwright-hub@latest https://your-site.com
      - name: Upload Report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 14
```

---

## Contributing & License

Contributions are welcome! Please open an issue or pull request for enhancements or bug fixes.

This project is licensed under the [MIT License](LICENSE).
