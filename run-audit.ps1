<#
.SYNOPSIS
    Universal Playwright Audit Runner for Windows (PowerShell)
.DESCRIPTION
    Runs the pre-written test suites against any target application URL on any computer.
.EXAMPLE
    .\run-audit.ps1 -Url "https://example.com"
    .\run-audit.ps1 -Url "http://localhost:3000" -Suite "frontend"
    .\run-audit.ps1 -Url "https://api.example.com" -Suite "api"
#>

param (
    [Parameter(Position=0)]
    [string]$Url = "https://playwright.dev",

    [Parameter(Position=1)]
    [ValidateSet("all", "basics", "frontend", "api", "security")]
    [string]$Suite = "all",

    [string]$ApiUrl = "",
    [switch]$StrictSecurity,
    [switch]$StrictA11y,
    [switch]$Ui,
    [switch]$Headed
)

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "       UNIVERSAL PLAYWRIGHT AUDIT RUNNER          " -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "Target URL : $Url" -ForegroundColor Green
Write-Host "Test Suite : $Suite" -ForegroundColor Green

$env:TARGET_URL = $Url
if ($ApiUrl -ne "") {
    $env:API_BASE_URL = $ApiUrl
}
if ($StrictSecurity) {
    $env:STRICT_SECURITY = "true"
}
if ($StrictA11y) {
    $env:STRICT_A11Y = "true"
}

$playwrightArgs = @()

if ($Ui) {
    $playwrightArgs += "--ui"
} elseif ($Headed) {
    $playwrightArgs += "--headed"
}

switch ($Suite) {
    "basics"   { $playwrightArgs += "tests/basics" }
    "frontend" { $playwrightArgs += "tests/frontend" }
    "api"      { $playwrightArgs += @("tests/api", "--project=api") }
    "security" { $playwrightArgs += "tests/security" }
    default    { } # runs all
}

Write-Host "`nRunning Playwright tests...`n" -ForegroundColor Yellow
npx playwright test @playwrightArgs

$exitCode = $LASTEXITCODE

if ($exitCode -eq 0) {
    Write-Host "`n[SUCCESS] All audits passed successfully!" -ForegroundColor Green
} else {
    Write-Host "`n[FAILURE] Audits identified issues. Run 'npm run test:report' to inspect the detailed HTML report." -ForegroundColor Red
}

exit $exitCode
