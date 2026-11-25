# 🎭 playwright-hub

> **Turnkey automated Web & API quality, accessibility (WCAG 2.1 AA), performance, and DevSecOps audit CLI powered by Playwright.**

Store all your tests centrally in one place, publish once, and run audits against **any application or API** across any computer, environment, or CI/CD pipeline.

---

## 🚀 Instant Run via NPX (Zero Setup!)

Anyone on any machine can test any website or API immediately:

```bash
# List all 45+ available pre-written audits:
npx playwright-hub list

# Audit any public website or staging environment:
npx playwright-hub https://example.com

# Audit a local development server:
npx playwright-hub http://localhost:3000

# Run specific audit suites:
npx playwright-hub http://localhost:3000 --suite frontend
npx playwright-hub http://localhost:3000 --suite forms
npx playwright-hub https://api.example.com --suite api
npx playwright-hub https://example.com --suite security

# Launch interactive visual Playwright UI:
npx playwright-hub http://localhost:3000 --ui

# Automatically open the HTML report after tests complete:
npx playwright-hub http://localhost:3000 --report
```

---

## 📦 Install into Existing Projects

In any project repository (Next.js, Vite, React, Vue, Express, etc.):

```bash
npm install --save-dev playwright-hub
```

Add audit scripts to your `package.json`:

```json
{
  "scripts": {
    "audit": "playwright-hub http://localhost:3000",
    "audit:prod": "playwright-hub https://my-app.com",
    "audit:security": "playwright-hub https://my-app.com --suite security",
    "audit:report": "playwright-hub report"
  }
}
```

Then anyone on your team can simply run:
```bash
npm run audit
```

---

## 📁 Repository Structure

```
.
├── playwright.config.ts        # Unified Playwright engine configuration
├── package.json                # Test runner scripts & dependencies
├── tsconfig.json               # TypeScript configuration
├── .env.example                # Environment variables template
├── .github/
│   └── workflows/
│       └── playwright.yml      # Ready-to-use CI/CD GitHub Action
└── tests/
    ├── basics/                 # 🔍 Core sanity & rendering checks
    │   ├── title-meta.spec.ts          # Page title, SEO descriptions, viewport, encoding
    │   ├── broken-links-images.spec.ts # Detects 404/500 broken links & unrendered <img> tags
    │   └── console-errors.spec.ts      # Captures uncaught JS exceptions & console.error logs
    │
    ├── frontend/               # 🎨 Visual, responsive & UX engineering
    │   ├── responsive.spec.ts          # Viewport tests (375px to 1920px), horizontal overflow detection
    │   ├── accessibility.spec.ts       # Automated WCAG 2.1 A & AA scans via @axe-core/playwright
    │   └── navigation.spec.ts          # Link transitions, browser history & DOM load metrics
    │
    ├── api/                    # ⚡ Fast browserless HTTP API tests (request fixture)
    │   ├── health-status.spec.ts       # Health endpoint, latency SLA (<2s), JSON validation
    │   └── crud-flow.spec.ts           # REST lifecycle (GET, POST, PUT, DELETE, 404 handling)
    │
    ├── security/               # 🛡️ DevSecOps & security posture audit
    │   ├── security-headers.spec.ts    # CSP, HSTS, X-Content-Type-Options, X-Frame-Options, leaks
    │   ├── cookies.spec.ts             # Secure, HttpOnly, and SameSite attribute verification
    │   ├── exposed-files.spec.ts       # Probes for exposed .env, .git, package.json, secrets
    │   └── https.spec.ts               # HTTPS enforcement and mixed content detection
    │
    └── utils/
        └── config.ts                   # Centralized configuration & environment loader
```

---

## 🚀 Quick Start

### 1. Installation

```bash
git clone <your-repo-url> playwright-tests
cd playwright-tests
npm install
npx playwright install chromium
```

### 2. Configure Your Target Project

Copy `.env.example` to `.env` and specify the target URL you want to test:

```env
BASE_URL=http://localhost:3000
API_BASE_URL=http://localhost:3000/api
AUTH_TOKEN=your_jwt_or_bearer_token_here
STRICT_SECURITY=false
```

---

## 💻 Running Tests Against Any Project

You do not need to install Playwright into every individual repository! You can keep this repository as your **Central QA Hub** and run audits against any project:

### 1. Run all tests against your configured URL
```bash
npm test
```

### 2. Run tests against a specific target on the fly (CLI override)
```bash
TARGET_URL=https://my-app.vercel.app npm test
```

### 3. Run specific test suites
```bash
# Run only basic audits (title, meta, broken links/images, console errors)
npm run test:basics

# Run only frontend & accessibility audits (responsive, axe WCAG, navigation)
npm run test:frontend

# Run only API tests (browserless, executes in milliseconds)
npm run test:api

# Run only security audits (headers, cookies, exposed files, HTTPS)
npm run test:security
```

### 4. Interactive UI & Debugging
```bash
# Open Playwright's interactive visual UI runner
npm run test:ui

# Run tests in headed browser mode
npm run test:headed

# Open HTML test report
npm run test:report
```

---

## 🌐 How to Use This Hub Across All Projects

### Approach A: Standalone QA Hub (Zero Code in Child Repos)
Keep this directory as an independent QA hub. To test any project:
1. Start your child project (e.g. `npm run dev` at `http://localhost:3000`).
2. Run this hub pointing to that URL:
   ```bash
   TARGET_URL=http://localhost:3000 npm test
   ```

### Approach B: Git Submodule or Template in Child Repos
Add this repo as a submodule or copy the `tests/` folder and `playwright.config.ts` directly into any new project repository to run tests locally inside that project's pipeline.

### Approach C: Centralized CI/CD Workflow
Use the pre-configured GitHub Actions workflow located in `.github/workflows/playwright.yml`. You can trigger it automatically via GitHub Webhook or manual dispatch passing `target_url`.

---

## 🌐 Sharing & Running on Any Computer (For Team, Clients, or Other Projects)

You can share this repository so **anyone on any computer** can audit any website or API without modifying their existing codebase.

### Option 0: Run via NPM / NPX (Zero Setup!)

Because this repository contains a registered binary (`playwright-audit` in [bin/cli.js](file:///c:/THE%20ONE/Playwright-tests/bin/cli.js)), you or anyone else can use it directly via NPM or NPX in other projects.

#### A. Run Directly with NPX (From Git or NPM)
```bash
# Run against any URL directly:
npx github:<your-username>/playwright-tests https://example.com

# Run against localhost with a specific suite:
npx github:<your-username>/playwright-tests http://localhost:3000 --suite frontend
```

#### B. Install into Any Other Project via NPM
In another project (e.g. your Next.js, React, Vue, or backend repository):
```bash
# Install as a devDependency from your Git repository:
npm install --save-dev github:<your-username>/playwright-tests

# Or if published to npm registry:
# npm install --save-dev playwright-universal-test-hub
```

Add an audit script to that project's `package.json`:
```json
{
  "scripts": {
    "audit": "playwright-audit http://localhost:3000",
    "audit:prod": "playwright-audit https://myapp.com",
    "audit:security": "playwright-audit https://myapp.com --suite security"
  }
}
```

Then anyone working in that project can simply type:
```bash
npm run audit
```

---

### Option 1: Git Clone & 1-Command Run (Local Machine)
Anyone with Git and Node.js can clone and test immediately:

```bash
git clone https://github.com/<your-username>/playwright-tests.git
cd playwright-tests
npm install
npx playwright install chromium
```

Then run against **their** application:
- **On Windows (PowerShell):**
  ```powershell
  .\run-audit.ps1 "https://their-website.com"
  # Or test a specific suite:
  .\run-audit.ps1 "http://localhost:3000" -Suite frontend
  ```
- **On Mac / Linux / Git Bash:**
  ```bash
  chmod +x run-audit.sh
  ./run-audit.sh https://their-website.com
  # Or test a specific suite:
  ./run-audit.sh http://localhost:3000 frontend
  ```

---

### Option 2: Run via GitHub Actions (Zero Local Setup!)
The other person does **not** even need Node.js or Playwright installed!

1. Push this repository to GitHub.
2. The user navigates to the **Actions** tab on GitHub.
3. Select the **"Universal Playwright Quality & Security Audit"** workflow.
4. Click **"Run workflow"**, input their site URL (e.g., `https://their-app.com`), and click the green button.
5. GitHub will spin up a cloud runner, execute all audits, and produce a downloadable HTML report with screenshots and video.

---

### Option 3: Docker (Zero Dependency Conflicts)
For teams that prefer containers, build or run directly with Docker:

```bash
# Build the image once
docker build -t universal-qa .

# Run audits against any project
docker run --rm -e TARGET_URL="https://their-website.com" universal-qa
```

---

## ⚙️ Environment Variables Reference

| Variable | Description | Default |
| :--- | :--- | :--- |
| `BASE_URL` | Primary website URL to test | `https://playwright.dev` |
| `API_BASE_URL` | Dedicated API endpoint (optional) | `https://dummyjson.com` |
| `TARGET_URL` | High-priority CLI override for target URL | Same as `BASE_URL` |
| `AUTH_TOKEN` | Bearer token injected into API & request headers | None |
| `STRICT_SECURITY` | Fails strictly on missing CSP/HSTS if set to `true` | `false` |
| `IGNORE_HTTPS_ERRORS` | Allows self-signed SSL certificates for local dev | `false` |
