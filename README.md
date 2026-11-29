# 🎭 playwright-hub

> **Turnkey Web, API, WCAG Accessibility, Performance, DevSecOps & Visual Quality Audit CLI powered by Playwright.**

Store all your tests centrally in one place, publish once, and run turnkey audits against **any web application or API** across any computer, environment, or CI/CD pipeline—without writing test scripts in individual child projects.

---

## ⚡ Instant Run via NPX (Zero Setup!)

Anyone on any machine with Node.js can audit any website or API immediately:

```bash
# 1. Run full comprehensive audit across all 13 suites:
npx playwright-hub https://example.com

# 2. Run against a local development server:
npx playwright-hub http://localhost:3000

# 3. Always run the latest published version from NPM:
npx playwright-hub@latest https://example.com
```

---

## 📖 CLI Help & Documentation Commands

You can access help and discover all available audits directly from your terminal:

```bash
# Display the interactive help and documentation guide:
npx playwright-hub help
npx playwright-hub --help

# View the formatted, high-contrast Audit Suites Catalog table:
npx playwright-hub list

# View the raw Playwright technical spec list:
npx playwright-hub list --raw

# Install Playwright browser binaries (one-time setup if needed):
npx playwright-hub install-browsers

# Launch the visual HTML audit report from the latest run:
npx playwright-hub report

# Launch the interactive visual Playwright UI runner:
npx playwright-hub http://localhost:3000 --ui
```

---

## 📦 Installation Options

### Option 1: Global CLI (Recommended for Developers & QA Engineers)
Install `playwright-hub` globally to run audits anywhere from any terminal:
```bash
npm install -g playwright-hub

# Once installed, run anywhere directly:
playwright-hub https://example.com
playwright-hub list
playwright-hub help
```

### Option 2: Project Dependency (For Next.js, Vite, React, Vue, Express Repos)
Install into any existing project as a development dependency:
```bash
npm install --save-dev playwright-hub
```

Add audit scripts to your project's `package.json`:
```json
{
  "scripts": {
    "audit": "playwright-hub http://localhost:3000",
    "audit:prod": "playwright-hub https://my-app.com",
    "audit:security": "playwright-hub https://my-app.com --suite security",
    "audit:forms": "playwright-hub https://my-app.com --suite forms",
    "audit:seo": "playwright-hub https://my-app.com --suite seo",
    "audit:report": "playwright-hub report"
  }
}
```

Now anyone on your team can run:
```bash
npm run audit
```

---

## 🎭 Audit Suites Catalog

`playwright-hub` includes **23 specialized audit suites** that evaluate modern web applications across every layer:

| Suite (`--suite`) | Category | Scope & Focus | Verification Keys (`--test`) |
| :--- | :--- | :--- | :--- |
| **`basics`** | 🔍 Basics & Health | Title, meta tags, 404 links & console errors | `title`, `viewport`, `broken links`, `console` |
| **`frontend`** | 🎨 Frontend & WCAG | Responsive reflow (320px–1920px) & WCAG 2.1 AA | `responsive`, `overflow`, `accessibility`, `navigation` |
| **`api`** | ⚡ API Endpoints | REST health, <2s latency SLA, schema & CRUD | `health`, `json structure`, `CRUD`, `latency` |
| **`security`** | 🛡️ Security Posture | CSP, HSTS headers, cookies & sensitive file leaks | `headers`, `cookies`, `exposed files`, `https` |
| **`forms`** | 📝 Form Validation | Required fields, email syntax & accessible labels | `required fields`, `email format`, `submit buttons` |
| **`seo`** | 🌐 SEO & Social | `<h1>` hierarchy, canonical tags & OpenGraph cards | `heading`, `canonical`, `social graph`, `sitemap` |
| **`assets`** | 🖼️ Media & Assets | WebP/AVIF adoption, size budget & web fonts | `alt attribute`, `file size budget`, `web fonts` |
| **`preferences`** | 🌓 User Preferences | Dark/light mode, reduced motion & print media | `reduced motion`, `color scheme`, `contrast`, `print` |
| **`auth`** | 🔒 Auth & Security | Route gating (401/403/login redirect) & token leaks | `route protection`, `form elements`, `session tokens` |
| **`app`** | 📱 Mobile App & Offline | Install prompt, app icons & offline mode | `app`, `offline`, `install` |
| **`languages`** | 🌍 Languages & Locale | Language tags, regional links & RTL layouts | `language`, `links`, `RTL` |
| **`ecommerce`** | 🛒 E-Commerce Funnel | Storefront signals, cart state & HTTPS checkout | `storefront detection`, `cart interaction`, `pricing` |
| **`visual`** | 📸 Visual Regression | Multi-viewport screenshot diffs (desktop, tablet, mobile) | `desktop layout`, `tablet layout`, `mobile layout` |
| **`performance`** | ⚡ Performance & Vitals | Long tasks (>50ms), JS heap memory & script bloat | `long tasks`, `heap`, `scripts` |
| **`compliance`** | ⚖️ GDPR & Compliance | Pre-consent cookie tracking, CMP & legal links | `cookies`, `consent`, `legal` |
| **`analytics`** | 📊 Analytics & Events | DataLayer validation, event payload & ad-block safety | `dataLayer`, `ad-block` |
| **`chaos`** | 🌪️ Chaos & Resilience | Slow 3G throttling, 500 error boundary & asset aborts | `slow 3g`, `500 fallback` |
| **`files`** | 📁 Files & Uploads | Upload input limits, accept filters & download links | `upload`, `download` |
| **`search`** | 🔎 Search & Filtering | Input debouncing, empty states & query param sync | `typing`, `query sync` |
| **`concurrency`** | 🔄 Multi-Tab & Sync | Cross-tab localStorage events & BroadcastChannel | `multi-tab`, `sync` |
| **`realtime`** | 📡 Real-Time & Streams | WebSocket connection monitoring & SSE streams | `websocket`, `sse` |
| **`booking`** | 📍 Live Slot Booking | Live geolocation & real-time slot updates | `location`, `slots`, `timers` |
| **`billing`** | 💳 Billing Security | Payment masking, invoice access & card safety | `payment`, `invoice`, `card` |

---

## 🎯 Targeted Audits & Filtering

You can pinpoint specific suites, files, or individual test cases:

```bash
# Run a single suite:
npx playwright-hub https://example.com --suite security
npx playwright-hub https://example.com --suite frontend
npx playwright-hub https://example.com --suite forms
npx playwright-hub https://example.com --suite seo
npx playwright-hub https://example.com --suite assets
npx playwright-hub https://example.com --suite preferences
npx playwright-hub https://example.com --suite booking
npx playwright-hub https://example.com --suite billing

# Run a specific test by name (regex grep):
npx playwright-hub https://example.com --test "cookies"
npx playwright-hub https://example.com --test "accessibility"
npx playwright-hub https://example.com --test "broken links"
npx playwright-hub https://example.com --test "dark mode"

# Run a specific test spec file:
npx playwright-hub https://example.com --file "responsive"
npx playwright-hub https://example.com --file "validation"
```

---

## 🛠️ CLI Options & Flags Reference

| Flag / Option | Description | Example |
| :--- | :--- | :--- |
| `<target-url>` | Primary URL to audit (defaults to `https://playwright.dev`) | `npx playwright-hub https://example.com` |
| `--suite, -s <name>` | Run only the specified audit suite | `--suite forms` |
| `--test, -t <name>` | Run tests matching title/name | `--test "cookies"` |
| `--file, -f <name>` | Run tests in matching spec file | `--file "responsive"` |
| `--api-url <url>` | Override API endpoint (for dedicated REST testing) | `--api-url https://api.example.com` |
| `--token <jwt>` | Bearer authentication token for protected routes | `--token eyJhbGci...` |
| `--strict-security` | Fail test strictly if CSP or HSTS headers are missing | `--strict-security` |
| `--strict-a11y` | Fail test strictly on any serious accessibility notices | `--strict-a11y` |
| `--headed` | Run browser in visible window | `--headed` |
| `--ui` | Open Playwright's interactive visual UI dashboard | `--ui` |
| `--report` | Automatically open the visual HTML report after completion | `--report` |
| `--verbose` | Output detailed step-by-step test logs in real time | `--verbose` |

---

## 📁 Repository & Test Architecture

```
.
├── bin/
│   └── cli.js                  # CLI runner, argument parser, spinner & table dashboards
├── playwright.config.ts        # Unified Playwright engine configuration
├── package.json                # Dependencies, scripts & NPM metadata
├── tsconfig.json               # TypeScript configuration
├── tests/
│   ├── basics/                 # 🔍 Core sanity, meta tags & 404 links
│   ├── frontend/               # 🎨 Responsive reflow, axe-core WCAG & navigation
│   ├── api/                    # ⚡ Browserless HTTP REST tests & latency SLAs
│   ├── security/               # 🛡️ CSP/HSTS headers, cookies & sensitive file leaks
│   ├── forms/                  # 📝 Input validation, email syntax & accessible labels
│   ├── seo/                    # 🌐 <h1> hierarchy, canonical, OpenGraph & sitemaps
│   ├── assets/                 # 🖼️ WebP/AVIF adoption, size budgets & web fonts
│   ├── preferences/            # 🌓 Reduced motion, dark/light mode & print CSS
│   ├── auth/                   # 🔒 Route gating, credential masking & token leaks
│   ├── app/                    # 📱 Installable mobile app features, full-screen & offline mode (alias: pwa)
│   ├── languages/              # 🌍 Language tags, regional links & RTL layout (alias: i18n)
│   ├── ecommerce/              # 🛒 Storefront detection, cart state & HTTPS checkout
│   ├── visual/                 # 📸 Multi-viewport pixel baselines & dynamic masking
│   ├── performance/            # ⚡ Long tasks (>50ms), heap memory & script payloads
│   ├── compliance/             # ⚖️ Pre-consent cookies, CMP dialogs & legal policies
│   ├── analytics/              # 📊 DataLayer events, telemetry & ad-block safety
│   ├── chaos/                  # 🌪️ Slow 3G throttling, 500 error boundary & asset aborts
│   ├── files/                  # 📁 File upload input limits, accept types & downloads
│   ├── search/                 # 🔎 Input debouncing, empty states & query sync
│   ├── concurrency/            # 🔄 Multi-tab localStorage events & BroadcastChannel
│   ├── realtime/               # 📡 WebSocket connection monitoring & SSE streams
│   ├── booking/                # 📍 Live geolocation, slot updation & reservation hold timers
│   └── billing/                # 💳 Payment data masking, invoice safety & checkout protection
└── utils/
    └── config.ts               # Environment configuration loader
```

---

## ⚙️ Environment Variables Reference

You can configure options in a `.env` file or export them in your shell:

| Variable | Description | Default |
| :--- | :--- | :--- |
| `BASE_URL` / `TARGET_URL` | Target website to audit | `https://playwright.dev` |
| `API_BASE_URL` | Target REST API endpoint | `https://dummyjson.com` |
| `AUTH_TOKEN` | Bearer token injected into API request headers | None |
| `MAX_IMAGE_SIZE_KB` | Image payload budget threshold | `750` |
| `AUTH_PROTECTED_ROUTES` | Comma-separated routes expected to be gated | `/dashboard,/account,/settings,/admin` |
| `STRICT_SECURITY` | Fails strictly on missing CSP/HSTS if set to `true` | `false` |
| `STRICT_A11Y` | Fails strictly on serious accessibility violations | `false` |
| `IGNORE_HTTPS_ERRORS` | Allows self-signed SSL certificates in local dev | `false` |

---

## 🚀 CI/CD Integration (GitHub Actions)

Add this workflow to your child project at `.github/workflows/audit.yml` to run automated quality gates on every Pull Request:

```yaml
name: Automated Web Quality & Security Audit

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
      - name: Run Playwright Hub Audit
        run: npx playwright-hub@latest https://your-staging-site.com --report
      - name: Upload HTML Audit Report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 14
```

---

## 💡 Troubleshooting & FAQ

#### 1. How do I make sure I am running the latest version from NPM?
Run with the `@latest` tag:
```bash
npx playwright-hub@latest <url>
```

#### 2. What if browser binaries are missing on a fresh machine?
`playwright-hub` detects missing binaries and downloads Chromium automatically. You can also trigger installation manually:
```bash
npx playwright-hub install-browsers
```

#### 3. How do I test local development servers (`http://localhost:3000`)?
Start your local dev server first (`npm run dev`), then run:
```bash
npx playwright-hub http://localhost:3000
```

---

## 📄 License

MIT © [Sailesh T](https://github.com/saile-sh)
