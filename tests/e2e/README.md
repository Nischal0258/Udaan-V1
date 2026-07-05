# Playwright E2E tests

End-to-end tests using Playwright. Filled in by WP-3 (Auth) and beyond.

## Running locally

```bash
npx playwright install
npm run test:e2e
```

## Structure

- `auth.spec.ts` — phone OTP signup + login flow (WP-3)
- `opportunities.spec.ts` — discovery + search (WP-8)
- `mentor.spec.ts` — AI mentor chat (WP-11)
