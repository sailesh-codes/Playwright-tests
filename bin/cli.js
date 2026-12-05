#!/usr/bin/env node

/**
 * playwright-hub CLI
 * Automated, turnkey Web & API Quality, Performance, Accessibility & Security Audit.
 *
 * Usage:
 *   npx playwright-hub <url> [options]
 */

const { spawn, spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const readline = require('readline');

// Suppress Node.js child_process shell deprecation warnings in CLI
process.removeAllListeners('warning');

// Terminal colors & styling
const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
};

const args = process.argv.slice(2);
const command = args[0];
const packageRoot = path.resolve(__dirname, '..');

// Help & Documentation
function printHelp() {
  console.log(`
${c.cyan}${c.bold}┌─────────────────────────────────────────────────────────────┐
│                    🎭 PLAYWRIGHT-HUB                        │
│   Turnkey Web & API Quality, Security & WCAG Audit Hub      │
└─────────────────────────────────────────────────────────────┘${c.reset}

${c.bold}USAGE${c.reset}
  ${c.green}npx playwright-hub${c.reset} <target-url> [options]
  ${c.green}npx playwright-hub${c.reset} [command]

${c.bold}COMMANDS${c.reset}
  ${c.cyan}list, ls${c.reset}           List all available audit suites and individual test names
  ${c.cyan}report${c.reset}             Open the interactive visual HTML audit report
  ${c.cyan}ui${c.reset}                 Launch the Playwright visual UI dashboard
  ${c.cyan}help, docs${c.reset}         Display this documentation guide

${c.bold}AUDIT SUITES${c.reset}
  ${c.yellow}basics${c.reset}             SEO meta tags, title, broken links & 404 image check
  ${c.yellow}frontend${c.reset}           Responsive layout (375px-1920px), no overflow, WCAG 2.1 AA
  ${c.yellow}api${c.reset}                REST endpoint health, SLA latency (<2s), schema, CRUD
  ${c.yellow}security${c.reset}           CSP/HSTS headers, cookie flags, sensitive file leaks
  ${c.yellow}forms${c.reset}              Form validations (empty submission, email formats, accessible labels)
  ${c.yellow}seo${c.reset}                Headings hierarchy (<h1>), canonical, OpenGraph/Twitter, sitemap
  ${c.yellow}assets${c.reset}             Image payloads, modern formats (WebP/AVIF), alt tags & web fonts
  ${c.yellow}preferences${c.reset}        prefers-reduced-motion, dark/light color schemes & print media
  ${c.yellow}auth${c.reset}               Route protection, login form security, credential masking
  ${c.yellow}app, pwa${c.reset}            Installable mobile app features, full-screen display & offline mode
  ${c.yellow}languages, i18n${c.reset}    Language declaration, regional links, RTL & translation checks
  ${c.yellow}ecommerce${c.reset}          Storefront detection, cart accessibility, HTTPS checkout
  ${c.yellow}visual${c.reset}             Multi-viewport visual baseline regression & pixel stability
  ${c.yellow}performance${c.reset}        Long tasks (>50ms), JS heap memory, third-party bloat
  ${c.yellow}loading${c.reset}            Site-wide multi-page load time benchmark & speed overview
  ${c.yellow}animations${c.reset}         FPS, GPU compositing, scroll-reveal & overlay safety
  ${c.yellow}compliance${c.reset}         GDPR pre-consent cookie check, privacy & terms links
  ${c.yellow}analytics${c.reset}          DataLayer event validation & ad-blocker crash prevention
  ${c.yellow}chaos${c.reset}              Slow 3G throttling, 500 error boundary fallbacks
  ${c.yellow}files${c.reset}              File upload input limits, accept types & download links
  ${c.yellow}search${c.reset}             Search input debouncing, empty states & query sync
  ${c.yellow}concurrency${c.reset}        Multi-tab session isolation & cross-tab storage sync
  ${c.yellow}realtime${c.reset}           WebSocket connection stability & Server-Sent Events
  ${c.yellow}booking${c.reset}            Live location detection, real-time slot updation & hold timers
  ${c.yellow}billing${c.reset}            Payment masking, invoice access & financial data safety

${c.bold}FILTERING OPTIONS${c.reset}
  ${c.cyan}--test, -t <name>${c.reset}   Run only tests matching this title/name ${c.dim}(e.g. -t "cookies")${c.reset}
  ${c.cyan}--file, -f <name>${c.reset}   Run only tests in this spec file ${c.dim}(e.g. -f "responsive")${c.reset}
  ${c.cyan}--suite, -s <name>${c.reset}  all | basics | frontend | api | security | forms | seo | assets | preferences | auth | app | languages | ecommerce | visual | performance | compliance | analytics | chaos | files | search | concurrency | realtime | booking | billing ${c.dim}(default: all)${c.reset}

${c.bold}OTHER OPTIONS${c.reset}
  ${c.cyan}--api-url <url>${c.reset}      Dedicated API endpoint ${c.dim}(defaults to target URL)${c.reset}
  ${c.cyan}--token <jwt>${c.reset}        Bearer auth token for protected API routes
  ${c.cyan}--strict-security${c.reset}    Fail test strictly if CSP or HSTS headers are missing
  ${c.cyan}--strict-a11y${c.reset}        Fail test strictly on any serious accessibility notices
  ${c.cyan}--headed${c.reset}             Run in visible desktop browser window
  ${c.cyan}--ui${c.reset}                 Run in Playwright interactive UI
  ${c.cyan}--report${c.reset}             Automatically open HTML report upon completion
  ${c.cyan}--verbose${c.reset}            Display detailed step-by-step test execution

${c.bold}QUICK EXAMPLES${c.reset}
  ${c.dim}# Audit entire website:${c.reset}
  ${c.green}npx playwright-hub https://example.com${c.reset}

  ${c.dim}# Run a single separate test by name:${c.reset}
  ${c.green}npx playwright-hub https://example.com --test "cookies"${c.reset}
  ${c.green}npx playwright-hub https://example.com --test "broken links"${c.reset}
  ${c.green}npx playwright-hub https://example.com --test "accessibility"${c.reset}

  ${c.dim}# Run a single test file:${c.reset}
  ${c.green}npx playwright-hub https://example.com --file "responsive"${c.reset}

${c.cyan}───────────────────────────────────────────────────────────────
🌐 Documentation & Source:
   https://github.com/saile-sh/Playwright-tests
───────────────────────────────────────────────────────────────${c.reset}
`);
}

// Subcommands
if (!command || command === '--help' || command === '-h' || command === 'help' || command === 'docs' || command === 'info') {
  printHelp();
  process.exit(0);
}

if (command === 'list' || command === 'ls' || command === 'list-tests') {
  if (args.includes('--raw')) {
    const listProc = spawn('npx', ['playwright', 'test', '--list'], {
      cwd: packageRoot,
      stdio: 'inherit',
      shell: true,
    });
    listProc.on('close', (code) => process.exit(code || 0));
    return;
  }

  const suites = [
    { id: 'basics', cat: 'Basics & Health', focus: 'Title, meta tags, 404 links & console', keys: 'title, links, img' },
    { id: 'frontend', cat: 'Frontend & WCAG', focus: 'Responsive reflow & WCAG 2.1 AA a11y', keys: '320px-1920px, axe' },
    { id: 'api', cat: 'API Endpoints', focus: 'REST health, <2s latency SLA & CRUD', keys: 'latency, CRUD, 404' },
    { id: 'security', cat: 'Security Posture', focus: 'CSP, HSTS headers, cookies & file leaks', keys: 'headers, https' },
    { id: 'forms', cat: 'Form Validation', focus: 'Required fields, email syntax & labels', keys: 'inputs, a11y, btn' },
    { id: 'seo', cat: 'SEO & Social', focus: '<h1> hierarchy, canonical & OG cards', keys: 'tags, sitemap, bot' },
    { id: 'assets', cat: 'Media & Assets', focus: 'WebP/AVIF adoption, size budget & fonts', keys: 'formats, alt, CLS' },
    { id: 'preferences', cat: 'User Preferences', focus: 'Dark/light mode, reduced motion, print', keys: 'themes, contrast' },
    { id: 'auth', cat: 'Auth & Security', focus: 'Route gating (401/403) & token leaks', keys: 'gating, forms, token' },
    { id: 'app', cat: 'Mobile App & Offline', focus: 'Install prompt, app icons & offline mode', keys: 'app, offline, install' },
    { id: 'languages', cat: 'Languages & Locale', focus: 'Language tags, regional links & RTL', keys: 'language, links, RTL' },
    { id: 'ecommerce', cat: 'E-Commerce Funnel', focus: 'Storefront signals, cart & HTTPS pay', keys: 'prices, cart, pay' },
    { id: 'visual', cat: 'Visual Regression', focus: 'Multi-viewport screenshots & masks', keys: 'desktop, mobile' },
    { id: 'performance', cat: 'Performance & Vitals', focus: 'Long tasks (>50ms), heap & script bloat', keys: 'long tasks, heap' },
    { id: 'loading', cat: 'Page Load & Speed', focus: 'Multi-page load time overview & budget', keys: 'load, ttfb, speed' },
    { id: 'animations', cat: 'Animations & Motion', focus: 'FPS, GPU compositing, reveals & safety', keys: 'fps, scroll, gpu' },
    { id: 'compliance', cat: 'GDPR & Privacy', focus: 'Pre-consent cookies, CMP & legal links', keys: 'cookies, consent' },
    { id: 'analytics', cat: 'Analytics & Events', focus: 'DataLayer validation & ad-block safety', keys: 'dataLayer, ad-block' },
    { id: 'chaos', cat: 'Chaos & Resilience', focus: 'Slow 3G, 500 error boundary & aborts', keys: 'slow 3g, 500 fallback' },
    { id: 'files', cat: 'Files & Uploads', focus: 'Upload inputs, accept filters & download', keys: 'upload, download' },
    { id: 'search', cat: 'Search & Query', focus: 'Input debouncing, empty states & sync', keys: 'typing, query sync' },
    { id: 'concurrency', cat: 'Multi-Tab & Sync', focus: 'Cross-tab storage & BroadcastChannel', keys: 'multi-tab, sync' },
    { id: 'realtime', cat: 'Real-Time & Stream', focus: 'WebSocket connections, SSE & streaming', keys: 'websocket, sse' },
    { id: 'booking', cat: 'Live Slot Booking', focus: 'Live location & real-time slot updates', keys: 'location, slots, sync' },
    { id: 'billing', cat: 'Billing Security', focus: 'Payment masking, invoices & card safety', keys: 'payment, invoice, card' },
  ];

  const w = { id: 15, cat: 20, focus: 40, keys: 21 };
  const totalInner = w.id + 2 + w.cat + 2 + w.focus + 2 + w.keys + 2 + 3;
  const title = '🎭 PLAYWRIGHT-HUB: AUDIT SUITES CATALOG';
  const visualTitleLen = 40;
  const leftPad = Math.floor((totalInner - visualTitleLen) / 2);
  const rightPad = totalInner - visualTitleLen - leftPad;

  console.log(`
${c.cyan}┌${'─'.repeat(totalInner)}┐
│${' '.repeat(leftPad)}${c.bold}${title}${c.reset}${c.cyan}${' '.repeat(rightPad)}│
├${'─'.repeat(w.id + 2)}┬${'─'.repeat(w.cat + 2)}┬${'─'.repeat(w.focus + 2)}┬${'─'.repeat(w.keys + 2)}┤
│ ${c.bold}${'Suite (--suite)'.padEnd(w.id)}${c.reset}${c.cyan} │ ${c.bold}${'Category'.padEnd(w.cat)}${c.reset}${c.cyan} │ ${c.bold}${'Scope & Focus'.padEnd(w.focus)}${c.reset}${c.cyan} │ ${c.bold}${'Verification Keys'.padEnd(w.keys)}${c.reset}${c.cyan} │
├${'─'.repeat(w.id + 2)}┼${'─'.repeat(w.cat + 2)}┼${'─'.repeat(w.focus + 2)}┼${'─'.repeat(w.keys + 2)}┤${c.reset}`);

  suites.forEach((s) => {
    console.log(
      `${c.cyan}│ ${c.yellow}${s.id.padEnd(w.id)}${c.cyan} │ ${c.reset}${s.cat.padEnd(w.cat)}${c.cyan} │ ${c.reset}${s.focus.padEnd(w.focus)}${c.cyan} │ ${c.dim}${s.keys.padEnd(w.keys)}${c.reset}${c.cyan} │${c.reset}`
    );
  });

  console.log(`${c.cyan}└${'─'.repeat(w.id + 2)}┴${'─'.repeat(w.cat + 2)}┴${'─'.repeat(w.focus + 2)}┴${'─'.repeat(w.keys + 2)}┘${c.reset}

${c.bold}💡 QUICK AUDIT EXAMPLES:${c.reset}
   • Run entire audit:      ${c.green}npx playwright-hub <target-url>${c.reset}
   • Run single suite:      ${c.green}npx playwright-hub <target-url> --suite <name>${c.reset}
   • Run test by name:      ${c.green}npx playwright-hub <target-url> --test "<key>"${c.reset}
   • Run test by file:      ${c.green}npx playwright-hub <target-url> --file "<filename>"${c.reset}
   • Technical test list:   ${c.cyan}npx playwright-hub list --raw${c.reset}
`);
  process.exit(0);
}

if (command === 'report') {
  console.log(`\n${c.cyan}Opening latest HTML audit report...${c.reset}`);
  const report = spawn('npx', ['playwright', 'show-report', 'playwright-report'], {
    cwd: packageRoot,
    stdio: 'inherit',
    shell: true,
  });
  report.on('close', (code) => process.exit(code || 0));
  return;
}

if (command === 'install-browsers') {
  console.log(`\n${c.cyan}Installing required Playwright browser binaries...${c.reset}`);
  const install = spawn('npx', ['playwright', 'install', 'chromium'], {
    cwd: packageRoot,
    stdio: 'inherit',
    shell: true,
  });
  install.on('close', (code) => process.exit(code || 0));
  return;
}

// Parse CLI flags
let targetUrl = '';
let suite = 'all';
let testFilter = '';
let fileFilter = '';
let apiUrl = '';
let token = '';
let strictSecurity = false;
let strictA11y = false;
let ui = false;
let headed = false;
let autoReport = false;
let verbose = false;
let loadBudget = '';

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if ((arg === '--test' || arg === '--name' || arg === '-t' || arg === '-g' || arg === '--grep') && args[i + 1]) {
    testFilter = args[++i];
  } else if (arg.startsWith('--test=')) {
    testFilter = arg.split('=')[1];
  } else if (arg.startsWith('--grep=')) {
    testFilter = arg.split('=')[1];
  } else if ((arg === '--load-budget' || arg === '--budget') && args[i + 1]) {
    loadBudget = args[++i];
  } else if (arg.startsWith('--load-budget=')) {
    loadBudget = arg.split('=')[1];
  } else if (arg.startsWith('--budget=')) {
    loadBudget = arg.split('=')[1];
  } else if ((arg === '--file' || arg === '-f') && args[i + 1]) {
    fileFilter = args[++i];
  } else if (arg.startsWith('--file=')) {
    fileFilter = arg.split('=')[1];
  } else if ((arg === '--suite' || arg === '-s') && args[i + 1]) {
    suite = args[++i].toLowerCase();
  } else if (arg.startsWith('--suite=')) {
    suite = arg.split('=')[1].toLowerCase();
  } else if (arg === '--api-url' && args[i + 1]) {
    apiUrl = args[++i];
  } else if (arg === '--token' && args[i + 1]) {
    token = args[++i];
  } else if (arg === '--strict-security') {
    strictSecurity = true;
  } else if (arg === '--strict-a11y') {
    strictA11y = true;
  } else if (arg === '--ui') {
    ui = true;
  } else if (arg === '--headed') {
    headed = true;
  } else if (arg === '--report') {
    autoReport = true;
  } else if (arg === '--verbose') {
    verbose = true;
  } else if (!arg.startsWith('-') && !targetUrl) {
    targetUrl = arg;
  }
}

if (!targetUrl) {
  console.error(`\n${c.red}${c.bold}[ERROR] Missing target URL.${c.reset}`);
  console.log(`Usage: ${c.green}npx playwright-hub <url>${c.reset}`);
  console.log(`Run ${c.cyan}npx playwright-hub help${c.reset} for full guide.\n`);
  process.exit(1);
}

// Ensure protocol exists
if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
  if (targetUrl.startsWith('localhost') || targetUrl.startsWith('127.0.0.1')) {
    targetUrl = 'http://' + targetUrl;
  } else {
    targetUrl = 'https://' + targetUrl;
  }
}

// Ensure browser binary exists automatically on any computer
function ensureBrowsersInstalled() {
  try {
    const { chromium } = require('@playwright/test');
    const browserPath = chromium.executablePath();
    if (fs.existsSync(browserPath)) {
      return; // Chromium is already installed and ready!
    }
  } catch {
    // Proceed to install if check throws
  }

  console.log(`${c.yellow}Playwright browser binaries not detected. Downloading Chromium (one-time setup)...${c.reset}`);
  spawnSync('npx', ['playwright', 'install', 'chromium'], {
    cwd: packageRoot,
    stdio: 'inherit',
    shell: true,
  });
}

ensureBrowsersInstalled();

// Output concise run header
console.log(`
${c.cyan}${c.bold}┌─────────────────────────────────────────────────────────────┐
│                     🎭 PLAYWRIGHT-HUB                       │
└─────────────────────────────────────────────────────────────┘${c.reset}
  ${c.bold}Target${c.reset}  : ${c.green}${targetUrl}${c.reset}
  ${c.bold}Suite${c.reset}   : ${c.yellow}${suite.toUpperCase()}${c.reset}${testFilter ? `\n  ${c.bold}Test Filter${c.reset} : ${c.magenta}"${testFilter}"${c.reset}` : ''}${fileFilter ? `\n  ${c.bold}File Filter${c.reset} : ${c.magenta}"${fileFilter}"${c.reset}` : ''}${apiUrl ? `\n  ${c.bold}API${c.reset}     : ${c.cyan}${apiUrl}${c.reset}` : ''}
${c.cyan}─────────────────────────────────────────────────────────────${c.reset}
`);

// Playwright configuration
const env = {
  ...process.env,
  TARGET_URL: targetUrl,
  BASE_URL: targetUrl,
  ...(apiUrl ? { API_BASE_URL: apiUrl } : {}),
  ...(token ? { AUTH_TOKEN: token } : {}),
  ...(strictSecurity ? { STRICT_SECURITY: 'true' } : {}),
  ...(strictA11y ? { STRICT_A11Y: 'true' } : {}),
  ...(verbose ? { VERBOSE: 'true' } : {}),
  ...(loadBudget ? { LOAD_TIME_BUDGET_MS: loadBudget } : {}),
};

const playwrightArgs = ['playwright', 'test', '--config=playwright.config.ts'];

if (ui) {
  playwrightArgs.push('--ui');
} else if (headed) {
  playwrightArgs.push('--headed');
}

// Suite filtering
switch (suite) {
  case 'basics':
    playwrightArgs.push('tests/basics');
    break;
  case 'frontend':
    playwrightArgs.push('tests/frontend');
    break;
  case 'api':
    playwrightArgs.push('tests/api', '--project=api');
    break;
  case 'security':
    playwrightArgs.push('tests/security');
    break;
  case 'forms':
    playwrightArgs.push('tests/forms');
    break;
  case 'seo':
    playwrightArgs.push('tests/seo');
    break;
  case 'assets':
    playwrightArgs.push('tests/assets');
    break;
  case 'preferences':
    playwrightArgs.push('tests/preferences');
    break;
  case 'auth':
    playwrightArgs.push('tests/auth');
    break;
  case 'app':
  case 'pwa':
    playwrightArgs.push('tests/app');
    break;
  case 'languages':
  case 'i18n':
    playwrightArgs.push('tests/languages');
    break;
  case 'ecommerce':
    playwrightArgs.push('tests/ecommerce');
    break;
  case 'visual':
    playwrightArgs.push('tests/visual');
    break;
  case 'performance':
    playwrightArgs.push('tests/performance');
    break;
  case 'loading':
  case 'speed':
  case 'load-time':
    playwrightArgs.push('tests/loading');
    break;
  case 'animations':
  case 'animation':
  case 'motion':
    playwrightArgs.push('tests/animations');
    break;
  case 'compliance':
    playwrightArgs.push('tests/compliance');
    break;
  case 'analytics':
    playwrightArgs.push('tests/analytics');
    break;
  case 'chaos':
    playwrightArgs.push('tests/chaos');
    break;
  case 'files':
    playwrightArgs.push('tests/files');
    break;
  case 'search':
    playwrightArgs.push('tests/search');
    break;
  case 'concurrency':
    playwrightArgs.push('tests/concurrency');
    break;
  case 'realtime':
    playwrightArgs.push('tests/realtime');
    break;
  case 'booking':
    playwrightArgs.push('tests/booking');
    break;
  case 'billing':
    playwrightArgs.push('tests/billing');
    break;
  case 'all':
  default:
    break;
}

// File filtering
if (fileFilter) {
  playwrightArgs.push(fileFilter);
}

// Specific test name filtering via grep
if (testFilter) {
  playwrightArgs.push('-g', testFilter);
}

// Terminal Loading Spinner & Effect
const suiteLabels = {
  all: 'Basics, Frontend, API & Security',
  basics: 'Basics & SEO',
  frontend: 'Frontend & WCAG',
  api: 'API Endpoints',
  security: 'Security Posture',
  forms: 'Forms & Validation',
  seo: 'SEO & Social Graph',
  assets: 'Media & Asset Health',
  preferences: 'User Preferences & Media',
  auth: 'Auth & Route Protection',
  app: 'Mobile App & Offline Mode',
  pwa: 'Mobile App & Offline Mode',
  languages: 'Languages & Translations',
  i18n: 'Languages & Translations',
  ecommerce: 'E-Commerce Core Funnel',
  visual: 'Visual Regression & Layout',
  performance: 'Performance & Vitals',
  compliance: 'GDPR & Privacy Compliance',
  analytics: 'Analytics & Tracking',
  chaos: 'Chaos & Resilience',
  files: 'File Uploads & Downloads',
  search: 'Search & Navigation',
  concurrency: 'Multi-Tab & State Sync',
  realtime: 'Real-Time & WebSockets',
  booking: 'Live Slot Booking & Location',
  billing: 'Billing Software & Payment Security',
};

const auditTargetLabel = testFilter
  ? `"${testFilter}"`
  : (fileFilter ? `"${fileFilter}"` : (suiteLabels[suite] || suite.toUpperCase()));

console.log(`${c.yellow}⏳ Running automated audits...${c.reset}`);
console.log(`${c.dim}   (It may take a minute or two for the tests to complete)${c.reset}\n`);

const spinnerFrames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
let frameIndex = 0;
const startTime = Date.now();

const spinnerInterval = setInterval(() => {
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  const frame = spinnerFrames[frameIndex];
  frameIndex = (frameIndex + 1) % spinnerFrames.length;

  if (process.stdout.isTTY) {
    readline.cursorTo(process.stdout, 0);
    readline.clearLine(process.stdout, 0);
    process.stdout.write(
      `  ${c.cyan}${c.bold}${frame}${c.reset}  ${c.bold}Auditing:${c.reset} ${auditTargetLabel}... ${c.dim}(${elapsed}s elapsed)${c.reset}`
    );
  }
}, 120);

const stdioConfig = verbose ? 'inherit' : ['inherit', 'pipe', 'pipe'];

const runner = spawn('npx', playwrightArgs, {
  cwd: packageRoot,
  stdio: stdioConfig,
  shell: true,
  env: {
    ...env,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --no-warnings`.trim(),
  },
});

let capturedStderr = '';
if (!verbose && runner.stderr) {
  runner.stderr.on('data', (chunk) => {
    capturedStderr += chunk.toString();
  });
}

runner.on('close', (code) => {
  clearInterval(spinnerInterval);
  if (process.stdout.isTTY) {
    readline.cursorTo(process.stdout, 0);
    readline.clearLine(process.stdout, 0);
  }

  renderExecutiveSummary(code);

  if (autoReport) {
    spawn('npx', ['playwright', 'show-report', 'playwright-report'], {
      cwd: packageRoot,
      stdio: 'inherit',
      shell: true,
    });
  } else {
    process.exit(code || 0);
  }
});

// Parse test results and render clean executive table
function renderExecutiveSummary(exitCode) {
  const reportJsonPath = path.join(packageRoot, 'test-results', 'report.json');

  let stats = { expected: 0, unexpected: 0, duration: 0 };
  const categories = {
    basics: { title: '🔍 Basics & SEO', passed: 0, failed: 0, skipped: 0 },
    frontend: { title: '🎨 Frontend & WCAG', passed: 0, failed: 0, skipped: 0 },
    api: { title: '⚡ API Endpoints', passed: 0, failed: 0, skipped: 0 },
    security: { title: '🛡️ Security Posture', passed: 0, failed: 0, skipped: 0 },
    forms: { title: '📝 Form Validation', passed: 0, failed: 0, skipped: 0 },
    seo: { title: '🌐 SEO & Social Graph', passed: 0, failed: 0, skipped: 0 },
    assets: { title: '🖼️ Media & Asset Health', passed: 0, failed: 0, skipped: 0 },
    preferences: { title: '🌓 User Preferences & Media', passed: 0, failed: 0, skipped: 0 },
    auth: { title: '🔒 Auth & Route Protection', passed: 0, failed: 0, skipped: 0 },
    app: { title: '📱 Mobile App & Offline', passed: 0, failed: 0, skipped: 0 },
    languages: { title: '🌍 Languages & Locale', passed: 0, failed: 0, skipped: 0 },
    ecommerce: { title: '🛒 E-Commerce Funnel', passed: 0, failed: 0, skipped: 0 },
    visual: { title: '📸 Visual Regression', passed: 0, failed: 0, skipped: 0 },
    performance: { title: '⚡ Performance & Vitals', passed: 0, failed: 0, skipped: 0 },
    compliance: { title: '⚖️ GDPR & Compliance', passed: 0, failed: 0, skipped: 0 },
    analytics: { title: '📊 Analytics & Tracking', passed: 0, failed: 0, skipped: 0 },
    chaos: { title: '🌪️ Chaos & Resilience', passed: 0, failed: 0, skipped: 0 },
    files: { title: '📁 File Workflows', passed: 0, failed: 0, skipped: 0 },
    search: { title: '🔎 Search & Filtering', passed: 0, failed: 0, skipped: 0 },
    concurrency: { title: '🔄 Multi-Tab & Sync', passed: 0, failed: 0, skipped: 0 },
    realtime: { title: '📡 Real-Time & Streams', passed: 0, failed: 0, skipped: 0 },
    booking: { title: '📍 Live Slot Booking', passed: 0, failed: 0, skipped: 0 },
    billing: { title: '💳 Billing Security', passed: 0, failed: 0, skipped: 0 },
  };

  if (fs.existsSync(reportJsonPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(reportJsonPath, 'utf8'));
      if (data.stats) {
        stats = data.stats;
      }
      if (Array.isArray(data.suites)) {
        for (const suiteItem of data.suites) {
          const file = suiteItem.file || '';
          let catKey = 'basics';
          if (file.includes('frontend')) catKey = 'frontend';
          else if (file.includes('api')) catKey = 'api';
          else if (file.includes('billing')) catKey = 'billing';
          else if (file.includes('security')) catKey = 'security';
          else if (file.includes('forms')) catKey = 'forms';
          else if (file.includes('seo')) catKey = 'seo';
          else if (file.includes('assets')) catKey = 'assets';
          else if (file.includes('preferences')) catKey = 'preferences';
          else if (file.includes('auth')) catKey = 'auth';
          else if (file.includes('app') || file.includes('pwa')) catKey = 'app';
          else if (file.includes('languages') || file.includes('i18n')) catKey = 'languages';
          else if (file.includes('ecommerce')) catKey = 'ecommerce';
          else if (file.includes('visual')) catKey = 'visual';
          else if (file.includes('performance')) catKey = 'performance';
          else if (file.includes('compliance')) catKey = 'compliance';
          else if (file.includes('analytics')) catKey = 'analytics';
          else if (file.includes('chaos')) catKey = 'chaos';
          else if (file.includes('files')) catKey = 'files';
          else if (file.includes('search')) catKey = 'search';
          else if (file.includes('concurrency')) catKey = 'concurrency';
          else if (file.includes('realtime')) catKey = 'realtime';
          else if (file.includes('booking')) catKey = 'booking';

          if (categories[catKey]) {
            countSpecs(suiteItem, categories[catKey]);
          }
        }
      }
    } catch {
      // Fallback
    }
  }

  function countSpecs(suiteObj, cat) {
    if (suiteObj.specs) {
      for (const spec of suiteObj.specs) {
        const isSkipped = spec.tests && spec.tests.some(t => t.status === 'skipped');
        if (isSkipped) {
          cat.skipped++;
        } else if (spec.ok) {
          cat.passed++;
        } else {
          cat.failed++;
        }
      }
    }
    if (suiteObj.suites) {
      for (const sub of suiteObj.suites) {
        countSpecs(sub, cat);
      }
    }
  }

  const durationSec = (stats.duration / 1000).toFixed(1);
  const isSuccess = exitCode === 0;

  const w = { cat: 26, status: 10, passed: 10, findings: 16 };
  const totalInner = w.cat + 2 + w.status + 2 + w.passed + 2 + w.findings + 2 + 3;
  const summaryTitle = '🎭 AUDIT EXECUTIVE SUMMARY';
  const leftPad = Math.floor((totalInner - 27) / 2);
  const rightPad = totalInner - 27 - leftPad;

  console.log(`
${c.cyan}┌${'─'.repeat(totalInner)}┐
│${' '.repeat(leftPad)}${c.bold}${summaryTitle}${c.reset}${c.cyan}${' '.repeat(rightPad)}│
├${'─'.repeat(w.cat + 2)}┬${'─'.repeat(w.status + 2)}┬${'─'.repeat(w.passed + 2)}┬${'─'.repeat(w.findings + 2)}┤
│ ${c.bold}${'Category'.padEnd(w.cat)}${c.reset}${c.cyan} │ ${c.bold}${'Status'.padEnd(w.status)}${c.reset}${c.cyan} │ ${c.bold}${'Passed'.padEnd(w.passed)}${c.reset}${c.cyan} │ ${c.bold}${'Findings'.padEnd(w.findings)}${c.reset}${c.cyan} │
├${'─'.repeat(w.cat + 2)}┼${'─'.repeat(w.status + 2)}┼${'─'.repeat(w.passed + 2)}┼${'─'.repeat(w.findings + 2)}┤${c.reset}`);

  for (const [key, cat] of Object.entries(categories)) {
    const total = cat.passed + cat.failed + cat.skipped;
    if (total === 0 && suite !== 'all' && suite !== key) continue;

    let statusBadge;
    let findingsStr;

    if (cat.failed > 0) {
      statusBadge = `${c.red}${c.bold}${'FAILED'.padEnd(w.status)}${c.reset}`;
      findingsStr = `${c.red}${`${cat.failed} issues`.padEnd(w.findings)}${c.reset}`;
    } else if (cat.passed === 0 && cat.skipped > 0) {
      statusBadge = `${c.yellow}${c.bold}${'SKIPPED'.padEnd(w.status)}${c.reset}`;
      findingsStr = `${c.dim}${'N/A (Skipped)'.padEnd(w.findings)}${c.reset}`;
    } else {
      statusBadge = `${c.green}${c.bold}${'PASSED'.padEnd(w.status)}${c.reset}`;
      findingsStr = `${c.green}${'0 issues'.padEnd(w.findings)}${c.reset}`;
    }

    const passedRatio = (cat.passed === 0 && cat.skipped > 0) ? '0 / 0' : `${cat.passed} / ${cat.passed + cat.failed}`;
    const passedStr = passedRatio.padEnd(w.passed);
    console.log(`${c.cyan}│ ${c.reset}${cat.title.padEnd(w.cat)}${c.cyan} │ ${statusBadge}${c.cyan} │ ${c.reset}${passedStr}${c.cyan} │ ${findingsStr}${c.cyan} │${c.reset}`);
  }

  console.log(`${c.cyan}├${'─'.repeat(totalInner)}┤${c.reset}`);
  const statusText = isSuccess ? '✔ ALL AUDITS PASSED' : '✖ AUDIT FINDINGS DETECTED';
  const statusColor = isSuccess ? c.green : c.red;
  const summaryBottom = `│ Status : ${statusColor}${c.bold}${statusText}${c.reset}  ${c.dim}|${c.reset}  Duration: ${c.bold}${durationSec}s${c.reset}`;
  console.log(summaryBottom);
  console.log(`${c.cyan}└${'─'.repeat(totalInner)}┘${c.reset}

${c.dim}💡 Run '${c.reset}${c.green}npx playwright-hub report${c.reset}${c.dim}' to launch the interactive visual HTML report.${c.reset}
`);
}
