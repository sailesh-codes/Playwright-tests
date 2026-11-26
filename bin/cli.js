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
  ${c.yellow}pwa${c.reset}                Manifest, service worker, mobile framing & offline fallback
  ${c.yellow}i18n${c.reset}               BCP 47 lang, hreflang alternates, RTL layout, raw keys
  ${c.yellow}ecommerce${c.reset}          Storefront detection, cart accessibility, HTTPS checkout
  ${c.yellow}visual${c.reset}             Multi-viewport visual baseline regression & pixel stability

${c.bold}FILTERING OPTIONS${c.reset}
  ${c.cyan}--test, -t <name>${c.reset}   Run only tests matching this title/name ${c.dim}(e.g. -t "cookies")${c.reset}
  ${c.cyan}--file, -f <name>${c.reset}   Run only tests in this spec file ${c.dim}(e.g. -f "responsive")${c.reset}
  ${c.cyan}--suite, -s <name>${c.reset}  all | basics | frontend | api | security | forms | seo | assets | preferences | auth | pwa | i18n | ecommerce | visual ${c.dim}(default: all)${c.reset}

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

  console.log(`
${c.cyan}${c.bold}┌─────────────────────────────────────────────────────────────┐
│             🎭 PLAYWRIGHT-HUB: AUDIT SUITES                 │
└─────────────────────────────────────────────────────────────┘${c.reset}

  ${c.cyan}🔍 basics${c.reset}     Checks page title, SEO meta tags, broken images/links & console errors
     ${c.dim}Individual tests: ${c.reset}"title", "viewport", "broken links", "broken images", "console errors"

  ${c.cyan}🎨 frontend${c.reset}   Tests multi-viewport responsiveness, overflow bugs & WCAG accessibility
     ${c.dim}Individual tests: ${c.reset}"responsive", "overflow", "mobile navigation", "accessibility", "navigation"

  ${c.cyan}⚡ api${c.reset}        Runs browserless REST tests, latency SLA checks & endpoint health
     ${c.dim}Individual tests: ${c.reset}"health", "json structure", "CRUD", "error handling", "404"

  ${c.cyan}🛡️ security${c.reset}   Audits security headers (CSP, HSTS), cookies & exposed sensitive files
     ${c.dim}Individual tests: ${c.reset}"headers", "cookies", "exposed files", "https", "mixed content"

  ${c.cyan}📝 forms${c.reset}      Validates required fields, email formatting, accessible labels & submit states
     ${c.dim}Individual tests: ${c.reset}"required fields", "email format", "accessibility labels", "submit buttons"

  ${c.cyan}🌐 seo${c.reset}        Audits heading hierarchy (one <h1>), canonical URLs, social cards & crawlers
     ${c.dim}Individual tests: ${c.reset}"heading", "language", "canonical", "social graph", "favicon", "structured data", "robots", "sitemap"

  ${c.cyan}🖼️ assets${c.reset}     Audits image payload budgets, modern formats (WebP/AVIF), alt tags & web fonts
     ${c.dim}Individual tests: ${c.reset}"alt attribute", "file size budget", "modern formats", "layout shift", "web fonts", "natural render"

  ${c.cyan}🌓 preferences${c.reset} Audits reduced motion, dark/light color schemes, contrast & print media
     ${c.dim}Individual tests: ${c.reset}"reduced motion", "color scheme", "contrast", "print media", "forced colors"

  ${c.cyan}🔒 auth${c.reset}        Audits route access gating (401/403/redirect), login forms & query leaks
     ${c.dim}Individual tests: ${c.reset}"route protection", "form elements", "session token security"

  ${c.cyan}📱 pwa${c.reset}         Audits manifest JSON, mobile framing tags, service workers & offline mode
     ${c.dim}Individual tests: ${c.reset}"manifest", "mobile web app", "service worker", "offline simulation"

  ${c.cyan}🌍 i18n${c.reset}        Audits BCP 47 lang tags, hreflang alternates, RTL layout & raw leak keys
     ${c.dim}Individual tests: ${c.reset}"language declaration", "hreflang", "RTL layout", "untranslated placeholders"

  ${c.cyan}🛒 ecommerce${c.reset}   Audits storefront signals, cart button accessibility, pricing & HTTPS checkout
     ${c.dim}Individual tests: ${c.reset}"storefront detection", "cart interaction", "pricing display", "checkout security"

  ${c.cyan}📸 visual${c.reset}      Audits multi-viewport screenshots (desktop, tablet, mobile) & layout masks
     ${c.dim}Individual tests: ${c.reset}"desktop layout", "tablet layout", "mobile layout", "component visual stability"

${c.cyan}───────────────────────────────────────────────────────────────${c.reset}
${c.bold}💡 USAGE:${c.reset}
   • Run all audits:       ${c.green}npx playwright-hub <target-url>${c.reset}
   • Run specific suite:   ${c.green}npx playwright-hub <target-url> --suite <basics|frontend|api|security|forms|seo|assets|preferences|auth|pwa|i18n|ecommerce|visual>${c.reset}
   • Run test by name:     ${c.green}npx playwright-hub <target-url> --test "<name>"${c.reset}
   • Run test by file:     ${c.green}npx playwright-hub <target-url> --file "<filename>"${c.reset}
   • Raw technical list:   ${c.cyan}npx playwright-hub list --raw${c.reset}
${c.cyan}───────────────────────────────────────────────────────────────${c.reset}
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

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if ((arg === '--test' || arg === '--name' || arg === '-t' || arg === '-g' || arg === '--grep') && args[i + 1]) {
    testFilter = args[++i];
  } else if (arg.startsWith('--test=')) {
    testFilter = arg.split('=')[1];
  } else if (arg.startsWith('--grep=')) {
    testFilter = arg.split('=')[1];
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
  case 'pwa':
    playwrightArgs.push('tests/pwa');
    break;
  case 'i18n':
    playwrightArgs.push('tests/i18n');
    break;
  case 'ecommerce':
    playwrightArgs.push('tests/ecommerce');
    break;
  case 'visual':
    playwrightArgs.push('tests/visual');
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
  pwa: 'PWA & Offline Resilience',
  i18n: 'i18n & Localization',
  ecommerce: 'E-Commerce Core Funnel',
  visual: 'Visual Regression & Layout',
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
    pwa: { title: '📱 PWA & Offline Resilience', passed: 0, failed: 0, skipped: 0 },
    i18n: { title: '🌍 i18n & Localization', passed: 0, failed: 0, skipped: 0 },
    ecommerce: { title: '🛒 E-Commerce Funnel', passed: 0, failed: 0, skipped: 0 },
    visual: { title: '📸 Visual Regression', passed: 0, failed: 0, skipped: 0 },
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
          else if (file.includes('security')) catKey = 'security';
          else if (file.includes('forms')) catKey = 'forms';
          else if (file.includes('seo')) catKey = 'seo';
          else if (file.includes('assets')) catKey = 'assets';
          else if (file.includes('preferences')) catKey = 'preferences';
          else if (file.includes('auth')) catKey = 'auth';
          else if (file.includes('pwa')) catKey = 'pwa';
          else if (file.includes('i18n')) catKey = 'i18n';
          else if (file.includes('ecommerce')) catKey = 'ecommerce';
          else if (file.includes('visual')) catKey = 'visual';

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

  console.log(`
${c.cyan}┌─────────────────────────────────────────────────────────────┐
│                 🎭 AUDIT EXECUTIVE SUMMARY                  │
├───────────────────────┬──────────┬──────────────┬───────────┤
│ Category              │ Status   │ Passed       │ Findings  │
├───────────────────────┼──────────┼──────────────┼───────────┤${c.reset}`);

  for (const [key, cat] of Object.entries(categories)) {
    const total = cat.passed + cat.failed + cat.skipped;
    if (total === 0 && suite !== 'all' && suite !== key) continue;

    let statusBadge;
    let findingsStr;

    if (cat.failed > 0) {
      statusBadge = `${c.red}${c.bold}FAILED${c.reset}  `;
      findingsStr = `${c.red}${cat.failed} issues${c.reset} `;
    } else if (cat.passed === 0 && cat.skipped > 0) {
      statusBadge = `${c.yellow}${c.bold}SKIPPED${c.reset} `;
      findingsStr = `${c.dim}No forms found${c.reset} `;
    } else {
      statusBadge = `${c.green}${c.bold}PASSED${c.reset}  `;
      findingsStr = `${c.green}0 issues${c.reset} `;
    }

    const passedStr = `${cat.passed} / ${cat.passed + cat.failed}`.padEnd(12);
    console.log(`│ ${cat.title.padEnd(21)} │  ${statusBadge} │ ${passedStr} │ ${findingsStr.padEnd(17)} │`);
  }

  console.log(`${c.cyan}├───────────────────────┴──────────┴──────────────┴───────────┤${c.reset}`);
  const statusText = isSuccess ? '✔ ALL AUDITS PASSED' : '✖ AUDIT FINDINGS DETECTED';
  const statusColor = isSuccess ? c.green : c.red;
  console.log(`│ Status : ${statusColor}${c.bold}${statusText.padEnd(26)}${c.reset}  Time: ${(durationSec + 's').padEnd(10)} │`);
  console.log(`${c.cyan}└─────────────────────────────────────────────────────────────┘${c.reset}

${c.dim}💡 Run '${c.reset}${c.green}npx playwright-hub report${c.reset}${c.dim}' to launch the full visual dashboard.${c.reset}
`);
}
