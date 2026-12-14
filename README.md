# AI Food Genie

## Deployed application

- Frontend website: https://vinod-food-genie.vercel.app/
- Backend API: https://yourname-food-genie-api.vercel.app
- Backend health check: https://yourname-food-genie-api.vercel.app/api/v1/health

React/Vite frontend and Express/Mongoose backend. Requires Node 22.12+ (Node 24 recommended) and MongoDB running as a replica set, or MongoDB Atlas, for transactional checkout.

To host both frontend and backend on Vercel, follow [VERCEL_DEPLOYMENT.md](VERCEL_DEPLOYMENT.md). For Vercel frontend with Render backend, follow [DEPLOYMENT.md](DEPLOYMENT.md). The repository includes Express/Vite Vercel configuration, proxy/SPA routing, a Render Blueprint and a backend URL configuration command.

AI Food Genie includes nine business modules: accounts/taste profiles, restaurants/menus, AI food discovery, cart/checkout, orders/tracking, payment selection, inventory/pricing, offers, and business administration/analytics. See [RESUME_EVIDENCE.md](RESUME_EVIDENCE.md) for the claim-to-feature mapping and guidance on measuring processing-time improvements.

## Food Genie and business dashboard

The homepage uses a responsive restaurant directory with consistent photo-led cards, numerical ratings, cuisine filters and a review dialog. Existing stored reviews are preserved. Restaurants without reviews show deterministic generated examples explicitly labelled as demo reviews and demo ratings; these examples are not saved as customer feedback or included in database metrics. Run `npm run test:home` against the running local site to check card dimensions, sorting, reviews, search, menu navigation and mobile layouts, and save desktop/mobile screenshots.

Customers can open `/genie` to save taste preferences and request recommendations. Groq ranks only server-filtered, available menu items. Invalid or invented IDs are rejected. Price, diet, spice, cuisine and stock filters are enforced before a model is called. The AI prompt includes a compact catalogue and favourite cuisine names, without customer email, address or raw order history. A provider outage produces visibly labelled catalogue matches.

Configure a valid `GROQ_API_KEY`, optionally `GROQ_MODEL` (default `openai/gpt-oss-20b`), and run `npm run verify:ai`. After building, `npm run verify:ai:live` verifies signup and actual AI recommendations in Chrome using an isolated temporary database and saves a screenshot. Set `AI_RECOMMENDATIONS_ENABLED=false` for offline/fallback-only operation. Recommendation requests require login and are rate limited. Operational recommendation records expire after 90 days.

Admins use `/admin` for real collected revenue, pending COD, order counts, popular dishes, low stock and workflow counters. The header shows an Admin dashboard link for admin accounts. `/admin/restaurants` lists restaurants with shortcuts to edit details, manage menus, manage stock and manage orders. `/admin/restaurants/:id/edit` edits name, address, vegetarian status, coordinates and cover photo through an admin-only, validated API; feedback, order history and stock are preserved.

`/admin/inventory` filters stock by restaurant and dish, supports low-stock filtering, and edits stock, prices and food metadata. Set stock to zero to make a dish unavailable to customers. `/admin/orders` searches by order/customer/restaurant, filters by restaurant and status, and shows items, delivery and payment details. Statuses progress from Processing to Preparing, Out for delivery and Delivered; completed orders cannot move backwards. Delivering COD records payment collection. Online payment verification remains the responsibility of the payment workflow. `/admin/users`, `/admin/offers` and `/admin/activity` provide the remaining business workflows. Coupons are revalidated at checkout and applied to both COD and Stripe totals on the server. Automated order actions and admin status changes have a transactional activity trail.

The dashboard does not claim an unmeasured processing-time reduction. Use the benchmark template and `npm run benchmark:orders -- path/to/measurements.json` with actual paired timings before quoting a percentage in your resume.

## Setup and run

From the project root, use `npm.cmd` instead of `npm` if PowerShell blocks npm scripts:

```sh
npm ci
npm --prefix backend ci
npm --prefix frontend ci
```

Configure `backend/config/config.env` using `backend/config/config.env.example`. The existing local configuration is preserved. Set a MongoDB URI, JWT secret, and frontend URL. Leave `VITE_API_URL` empty in `frontend/.env` for the local proxy.

```sh
npm run seed
npm run dev
```

Open http://localhost:5173. The backend runs on port 4000. `npm run seed` adds six complete sample restaurants and repairs missing menu links for existing restaurants. It does not delete records or reset existing prices, stock, users, reviews, or orders. Restaurants given sample dishes are marked “Sample menu”. Sample data is in `backend/data/catalogue.js`.

Cash on delivery works without a payment account. Online checkout needs a valid Stripe key. Avatars are stored locally under `backend/uploads/avatars` by default; set `AVATAR_STORAGE=cloudinary` to use configured Cloudinary credentials. Password reset emails require SMTP settings. AI descriptions and review summaries require a Groq key.

Register an account, then grant it admin access when needed:

```sh
node backend/utils/makeAdmin.js your-email@example.com
```

Admins can manage restaurants and menus from the main pages and orders from `/admin/orders`. No shared admin password is seeded into the application database.

## Verification

```sh
npm test
npm run test:integration
npm run test:e2e
npm run audit:data
npm run test:live
npm run lint
npm run build
```

The integration suites create and remove their own `foodproject_integration_*` and `foodgenie_it_*` databases on the configured MongoDB server. Browser tests require installed Google Chrome, start separate servers on ports 4100/5175, and create/remove a `foodproject_e2e_*` database. Live AI browser verification uses `foodgenie_live_*`. Your MongoDB user needs permission to create these test databases. Browser traces and failure screenshots are saved to `test-results/`.

Tests cover catalogue completeness and repeatable seeding, signup/login, local avatars, protected and missing routes, search and vegetarian filtering, persistent cart changes, COD ordering and history, stock transactions and concurrency, ownership, password reset, taste profiles, recommendation constraints and fallback, rate limiting, coupons, inventory, customer roles, business metrics, activity auditing, and Stripe validation, signed webhooks and refunds using a mocked provider. No real payments or emails are sent by the tests. See [TESTING.md](TESTING.md) for results and screenshots.

For Stripe, configure `STRIPE_WEBHOOK_SECRET` and point the Stripe webhook at `/api/v1/payment/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. This records paid orders even when the customer closes the payment tab. Sold-out paid checkouts are refunded and cannot be replayed. Live Stripe charges and actual SMTP delivery still need verification with your service accounts.

## Production build

```sh
npm run build
npm --prefix backend start
```

Express serves `frontend/dist` and supports direct links to frontend routes. Use HTTPS when `NODE_ENV=PRODUCTION` so secure login cookies work. Set `FRONTEND_URL` to the public site URL. Persistent storage is needed for locally uploaded avatars.

## Restaurant and dish photos

The catalogue uses locally stored, dish-specific Wikimedia Commons photographs in `frontend/public/images/catalogue/`. Restaurant covers represent the cuisine; they do not claim to show actual premises. The footer links to a photo credits page listing each photographer, source and licence.

`npm run images:update` applies the curated photo mappings to the configured catalogue and backs up previous image references under `artifacts/`. It changes only image fields. `npm run test:images` checks every restaurant and menu page in Chrome, verifies photo decoding and local HTTP responses, and refreshes the screenshots.
