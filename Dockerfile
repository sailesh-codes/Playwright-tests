# Official Playwright container with all system dependencies and browsers pre-installed
FROM mcr.microsoft.com/playwright:v1.50.1-jammy

WORKDIR /app

# Copy dependency manifests
COPY package.json tsconfig.json playwright.config.ts ./
COPY tests ./tests
COPY run-audit.sh ./

# Install npm dependencies
RUN npm install

# Target URL passed dynamically via docker run -e TARGET_URL=...
ENV TARGET_URL=https://playwright.dev
ENV CI=true

# Entrypoint runs the test suite
CMD ["npx", "playwright", "test"]
