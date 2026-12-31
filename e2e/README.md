# Zyra HRMS — Browser E2E & Responsive Testing (`e2e/`)

Playwright is **not installed** in the current offline environment, so E2E execution is marked **BLOCKED** for Phase 10.

## How to Run (when Playwright & app server are available)

```bash
# 1. Install Playwright outside or in a dev tooling directory
npm install -D @playwright/test
npx playwright install chromium firefox webkit

# 2. Start frontend (and backend + test DB for API mode)
VITE_BASE_PATH=/Zyra/ npm --prefix client run preview -- --port 5173

# 3. Run E2E + responsive matrix (1920x1080, 1366x768, 768x1024, 390x844)
E2E_BASE_URL=http://localhost:5173/Zyra/ npx playwright test --config=e2e/playwright.config.mjs
```

Use **controlled test accounts only** (`E2E_ADMIN_EMAIL`, `E2E_HR_EMAIL`, `E2E_USER_EMAIL`) — never production credentials.
