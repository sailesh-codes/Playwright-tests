#!/usr/bin/env bash
# ==============================================================================
# Universal Playwright Audit Runner for Linux, macOS & Git Bash
# Usage:
#   ./run-audit.sh https://example.com [all|basics|frontend|api|security]
# ==============================================================================

TARGET="${1:-https://playwright.dev}"
SUITE="${2:-all}"

echo -e "\033[36m==================================================\033[0m"
echo -e "\033[36m       UNIVERSAL PLAYWRIGHT AUDIT RUNNER          \033[0m"
echo -e "\033[36m==================================================\033[0m"
echo -e "Target URL : \033[32m$TARGET\033[0m"
echo -e "Test Suite : \033[32m$SUITE\033[0m"

export TARGET_URL="$TARGET"

case "$SUITE" in
  basics)
    npx playwright test tests/basics
    ;;
  frontend)
    npx playwright test tests/frontend
    ;;
  api)
    npx playwright test tests/api --project=api
    ;;
  security)
    npx playwright test tests/security
    ;;
  all)
    npx playwright test
    ;;
  *)
    echo "Unknown suite '$SUITE'. Valid options: all, basics, frontend, api, security"
    exit 1
    ;;
esac
