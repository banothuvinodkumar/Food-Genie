# Verification results

## Vercel-only frontend and backend preparation - 14 December 2026

The backend now exports a Vercel-detected Express app with request-time MongoDB readiness, a shared pending connection for concurrent cold requests, warm-connection reuse, and a safe retryable 503 on connection failure. Both project packages pin Node 24.x. The frontend proxy setup accepts a Vercel API origin as well as Render.

`npm test` passed 14 results, covering uploads, proxy configuration, production cookies and Vercel database initialization/retry. All 32 real-database API regression results passed after the connection changes. Lint, frontend production build and backend syntax checks passed. No Vercel deployment was created or tested live; follow [VERCEL_DEPLOYMENT.md](VERCEL_DEPLOYMENT.md) for account setup and hosted verification.

## Vercel / Render preparation - 14 December 2026

`npm test` passed 10 results: the existing avatar/upload regressions and deployment configuration checks. The added checks cover API-only Render hosting, health/JSON 404 responses without a frontend bundle, credentialed CORS, production Secure/HttpOnly/host-only login cookies and logout, and validated Vercel proxy URL configuration with correct rewrite ordering. Frontend lint/build and deployment script syntax checks passed.

These are local configuration tests. No Vercel or Render service was created or deployed from this session. Configure actual account values using [DEPLOYMENT.md](DEPLOYMENT.md), then run `npm run verify:deployment -- https://your-frontend.vercel.app` and test authenticated workflows in the deployed browser.

## Restaurant, order and stock administration - 14 December 2026

Admin accounts have a visible dashboard link, a dedicated `/admin/restaurants` directory, and edit/stock/order shortcuts on restaurant cards. Restaurant edits persist name, address, vegetarian status, coordinates and cover photo through an admin-only PATCH endpoint. Invalid input is rejected; ratings, reviews, stock and order records cannot be overwritten through this endpoint.

Order management includes restaurant/status filters, customer/order search, item/payment/delivery details and forward-only status updates. Inventory includes restaurant filtering, low-stock/out-of-stock indicators and stock/price editing. Zero stock disables customer ordering.

The API regression suite passed 32 tests, including restaurant authorization, validation and preservation checks. All 14 Chrome scenarios passed. Two added scenarios verify edits after reload, scoped stock changes and customer availability, order filtering and delivery, COD payment collection, and prevention of duplicate stock deduction. Lint and production build passed. Tests use isolated temporary databases.

Screenshots: [Restaurant directory](artifacts/admin-restaurants.png), [Restaurant editor](artifacts/admin-restaurant-edit.png), [Stock management](artifacts/admin-stock-management.png), [Order management](artifacts/admin-order-management.png).

## Homepage refresh - 14 December 2026

`npm run test:home` checks the running site without changing its data. All 15 restaurant cards have consistent card and image dimensions at desktop, tablet (768 px) and mobile (390/375 px) widths. Stored ratings/counts are preserved; labelled demo ratings remain stable after reload. Rating/count sorting, craving and vegetarian filters, empty-state reset, search, menu navigation, review dialogs, Escape dismissal and returning keyboard focus to the review button are verified. No horizontal page overflow or browser exceptions were found.

`npm run test:images` also passed after the refresh: all 15 restaurant cards and 53 linked dishes use their assigned photographs, all 32 local photos load, and the credits page works. Lint and the production build passed. Independent visual review passed after enlarging card text and compacting the mobile navigation.

The 12 Chrome customer/admin scenarios were rerun for the homepage refresh and all passed, including signup/avatar upload, cart and COD checkout, order history, mobile search, Food Genie, inventory, customer access, offers and activity logging.

Screenshots: [Desktop homepage](artifacts/home-desktop.png), [Mobile homepage](artifacts/home-mobile.png), [Demo review dialog](artifacts/home-reviews.png).

Generated demo reviews are display examples for restaurants with no feedback. They do not change stored customer reviews or database analytics.

## Platform verification

Verified on 13 December 2026 with Node 24 and installed Google Chrome.

| Check | Result |
|---|---|
| `npm test` | 5 upload regression tests passed |
| `npm run test:integration` | 31 real-database API tests passed |
| `npm run test:e2e` | 12 Chrome scenarios passed |
| `npm run verify:ai` | Live Groq response contained two valid catalogue recommendations |
| `npm run verify:ai:live` | Real Groq recommendations verified in Chrome; vegetarian/budget constraints and images passed, with zero browser errors |
| `npm run lint` | Passed |
| `npm run build` | Passed |
| `npm run audit:data` | All 15 active restaurants have linked dishes; 36 categories and 53 distinct linked food items across restaurants |
| `npm run test:live` | Running site displays 15 restaurants; all menu APIs contain items; search/menu navigation work without browser exceptions |
| Production route fallback | `/checkout`, password reset and order deep links return the React app; unknown API routes return JSON 404 |

Chrome scenarios cover search/filtering and menu reloads, protected/missing routes, signup through cash-on-delivery checkout and order history, profile editing, cart removal, unavailable online-payment feedback, admin category/food/status changes, a real 5 MB avatar request, mobile search, and hiding empty legacy categories from customers.

The four Food Genie scenarios also verify saved preferences, honest offline recommendation labels, constrained recommendations added to the cart, no-match feedback, admin route protection, inventory changes, customer role changes, eight dashboard metrics, coupon checkout and the actual activity timeline. Separate live verification exercises signup and recommendations against Groq `openai/gpt-oss-20b`, rather than a mocked provider.

API tests use actual MongoDB transactions to verify stock changes, rollback, simultaneous checkouts, duplicate requests and order ownership. Stripe calls are mocked, with real webhook signature verification; tests cover payment amount/session ownership, webhook completion without a browser return, duplicate events, refunds after stock changes and rejection of refunded-session reuse. Password reset delivery is mocked; token expiry/reuse and password/session changes are exercised through the real APIs.

Integration/browser test databases use unique `foodproject_integration_*` and `foodproject_e2e_*` names and are removed after testing. Real account data is not used for these tests. The live smoke test is read-only.

The additional Food Genie suites use `foodgenie_it_*` and `foodgenie_live_*` temporary databases, also removed afterward. Their API tests cover private preferences, access controls, strict recommendation constraints, rejection of invented IDs, history privacy, rate limiting, once-only automation events, real dashboard calculations, inventory validation, coupon totals for COD and Stripe, expired-offer rollback and protection against falsely marking an unpaid online order as paid.

The approved sample-data seed preserves existing records, prices, stock, users, reviews and orders. Sample dishes are labelled in the interface. Unrelated old food records are retained; they are not advertised as linked menu items.

Screenshots of the populated running website: [Restaurants](artifacts/restaurants.png), [Menu](artifacts/menu.png).

Live Stripe charges, actual SMTP delivery and optional Cloudinary storage were not verified. Groq recommendations were verified live. See [README](README.md) for service configuration and repeatable commands. No measured manual-processing-time reduction is asserted; see [RESUME_EVIDENCE](RESUME_EVIDENCE.md).

Food Genie screenshots: [Live AI recommendations](artifacts/genie-live-ai.png), [Dashboard](artifacts/admin-dashboard.png), [Inventory](artifacts/admin-inventory.png), [Offers](artifacts/admin-offers.png), [Activity](artifacts/admin-activity.png).

## Catalogue photograph verification

`npm run test:images` passed for all 15 restaurant cards and 53 food items, using 32 distinct local photographs. Every menu page was opened in Chrome; every image decoded successfully, used its assigned local photo instead of the generic placeholder, and returned an image HTTP response. No broken images or browser exceptions were found. The public photographer/licence credits page also passed. Previous image references were backed up before applying the 68 image-field updates.
