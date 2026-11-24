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
  ${c.cyan}list, ls${c.reset}           List all 45+ available pre-written audits and suites
  ${c.cyan}report${c.reset}             Open the interactive visual HTML audit report
  ${c.cyan}ui${c.reset}                 Launch the Playwright visual UI dashboard
  ${c.cyan}help, docs${c.reset}         Display this documentation guide

${c.bold}AUDIT SUITES${c.reset}
  ${c.yellow}basics${c.reset}             SEO meta tags, title, broken links & 404 image check
  ${c.yellow}frontend${c.reset}           Responsive layout (375px-1920px), no overflow, WCAG 2.1 AA
  ${c.yellow}api${c.reset}                REST endpoint health, SLA latency (<2s), schema, CRUD
  ${c.yellow}security${c.reset}           CSP/HSTS headers, cookie flags, sensitive file leaks

${c.bold}OPTIONS${c.reset}
  ${c.cyan}--suite, -s <name>${c.reset}   all | basics | frontend | api | security ${c.dim}(default: all)${c.reset}
  ${c.cyan}--api-url <url>${c.reset}      Dedicated API endpoint ${c.dim}(defaults to target URL)${c.reset}
  ${c.cyan}--token <jwt>${c.reset}        Bearer auth token for protected API routes
  ${c.cyan}--strict-security${c.reset}    Fail test strictly if CSP or HSTS headers are missing
  ${c.cyan}--strict-a11y${c.reset}        Fail test strictly on any serious accessibility notices
  ${c.cyan}--headed${c.reset}             Run in visible desktop browser window
  ${c.cyan}--ui${c.reset}                 Run in Playwright interactive UI
  ${c.cyan}--report${c.reset}             Automatically open HTML report upon completion
  ${c.cyan}--verbose${c.reset}            Display detailed step-by-step test execution

${c.bold}QUICK EXAMPLES${c.reset}
  ${c.dim}# Audit any website:${c.reset}
  ${c.green}npx playwright-hub https://example.com${c.reset}

  ${c.dim}# Audit local server on port 3000:${c.reset}
  ${c.green}npx playwright-hub http://localhost:3000${c.reset}

  ${c.dim}# Run only frontend & accessibility audits:${c.reset}
  ${c.green}npx playwright-hub http://localhost:3000 --suite frontend${c.reset}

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
  ${c.cyan}🎨 frontend${c.reset}   Tests multi-viewport responsiveness, overflow bugs & WCAG accessibility
  ${c.cyan}⚡ api${c.reset}        Runs browserless REST tests, latency SLA checks & endpoint health
  ${c.cyan}🛡️ security${c.reset}   Audits security headers (CSP, HSTS), cookies & exposed sensitive files

${c.cyan}───────────────────────────────────────────────────────────────${c.reset}
${c.bold}💡 USAGE:${c.reset}
   • Run all audits:       ${c.green}npx playwright-hub <target-url>${c.reset}
   • Run specific suite:   ${c.green}npx playwright-hub <target-url> --suite <basics|frontend|api|security>${c.reset}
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
  if ((arg === '--suite' || arg === '-s') && args[i + 1]) {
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

// Ensure browser binary exists
function ensureBrowsersInstalled() {
  const result = spawnSync('npx', ['playwright', 'install', '--dry-run', 'chromium'], {
    cwd: packageRoot,
    shell: true,
  });
  if (result.status !== 0) {
    console.log(`${c.yellow}Installing Chromium binary (one-time setup)...${c.reset}`);
    spawnSync('npx', ['playwright', 'install', 'chromium'], {
      cwd: packageRoot,
      stdio: 'inherit',
      shell: true,
    });
  }
}

ensureBrowsersInstalled();

// Output concise run header
console.log(`
${c.cyan}${c.bold}┌─────────────────────────────────────────────────────────────┐
│                     🎭 PLAYWRIGHT-HUB                       │
└─────────────────────────────────────────────────────────────┘${c.reset}
  ${c.bold}Target${c.reset}  : ${c.green}${targetUrl}${c.reset}
  ${c.bold}Suite${c.reset}   : ${c.yellow}${suite.toUpperCase()}${c.reset}${apiUrl ? `\n  ${c.bold}API${c.reset}     : ${c.cyan}${apiUrl}${c.reset}` : ''}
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
  case 'all':
  default:
    break;
}

// Terminal Loading Spinner & Effect
console.log(`${c.yellow}⏳ Running automated audits across all categories...${c.reset}`);
console.log(`${c.dim}   (It may take a minute or two for the tests to complete)${c.reset}\n`);

const spinnerFrames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
let frameIndex = 0;
const startTime = Date.now();

const spinnerInterval = setInterval(() => {
  const elapsed = Math.floor((Date.now() - startTime) / 1000);
  const frame = spinnerFrames[frameIndex];
  frameIndex = (frameIndex + 1) % spinnerFrames.length;

  // Render animated status line
  process.stdout.write(
    `\r  ${c.cyan}${c.bold}${frame}${c.reset}  ${c.bold}Auditing:${c.reset} Basics, Frontend, API & Security... ${c.dim}(${elapsed}s elapsed)${c.reset}   `
  );
}, 90);

// If verbose, stream raw output; otherwise pipe to suppress raw test text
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
  // Clear spinner line
  clearInterval(spinnerInterval);
  process.stdout.write('\r' + ' '.repeat(85) + '\r');

  // Parse report.json to generate executive summary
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
  const reportHtmlPath = path.join(packageRoot, 'playwright-report', 'index.html');
  const fileUrl = encodeURI('file:///' + reportHtmlPath.replace(/\\/g, '/'));

  let stats = { expected: 0, unexpected: 0, duration: 0 };
  const categories = {
    basics: { title: '🔍 Basics & SEO', passed: 0, failed: 0 },
    frontend: { title: '🎨 Frontend & WCAG', passed: 0, failed: 0 },
    api: { title: '⚡ API Endpoints', passed: 0, failed: 0 },
    security: { title: '🛡️ Security Posture', passed: 0, failed: 0 },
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

          countSpecs(suiteItem, categories[catKey]);
        }
      }
    } catch {
      // Fallback if parsing json fails
    }
  }

  function countSpecs(suiteObj, cat) {
    if (suiteObj.specs) {
      for (const spec of suiteObj.specs) {
        if (spec.ok) {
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
    const total = cat.passed + cat.failed;
    if (total === 0 && suite !== 'all' && suite !== key) continue;

    const statusBadge = cat.failed > 0
      ? `${c.red}${c.bold}FAILED${c.reset}  `
      : `${c.green}${c.bold}PASSED${c.reset}  `;
    const passedStr = `${cat.passed} / ${total}`.padEnd(12);
    const findingsStr = cat.failed > 0
      ? `${c.red}${cat.failed} issues${c.reset} `
      : `${c.green}0 issues${c.reset} `;

    console.log(`│ ${cat.title.padEnd(21)} │  ${statusBadge} │ ${passedStr} │ ${findingsStr.padEnd(17)} │`);
  }

  console.log(`${c.cyan}├───────────────────────┴──────────┴──────────────┴───────────┤${c.reset}`);
  const statusText = isSuccess ? '✔ ALL AUDITS PASSED' : '✖ AUDIT FINDINGS DETECTED';
  const statusColor = isSuccess ? c.green : c.red;
  console.log(`│ Status : ${statusColor}${c.bold}${statusText.padEnd(26)}${c.reset}  Time: ${(durationSec + 's').padEnd(10)} │`);
  console.log(`${c.cyan}└─────────────────────────────────────────────────────────────┘${c.reset}

${c.bold}📊 Interactive HTML Report Link:${c.reset}
   ${c.cyan}${fileUrl}${c.reset}

${c.dim}💡 Run '${c.reset}${c.green}npx playwright-hub report${c.reset}${c.dim}' to launch the full visual dashboard.${c.reset}
`);
}
