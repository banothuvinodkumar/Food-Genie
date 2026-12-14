# AI Food Genie: implementation and resume evidence

This project implements the feature claims below. Live Groq recommendations were verified in Chrome on 13 December 2026 using `openai/gpt-oss-20b`: two available vegetarian dishes respected a INR 200 budget, their photographs loaded, and no browser errors occurred. Runtime availability still requires a valid Groq account. Provider outages use a visibly labelled catalogue-matching fallback.

## Business modules

| Module | Customer / operator workflow | Evidence |
|---|---|---|
| Accounts and taste profiles | Signup, JWT login, profile updates, password reset, saved diet/spice/cuisine/budget preferences | `/users/*`, `/api/v1/users/preferences`; API and Chrome tests |
| Restaurant and menu catalogue | Search, vegetarian restaurant filter, categories, locally stored food photography, and validated admin editing of restaurant details | `/`, `/eats/stores/:id/menus`, `/admin/restaurants`; catalogue audit, API and Chrome checks |
| AI food discovery | Groq ranks eligible menu items using cravings, preferences and cuisine history; server rejects unknown IDs and enforces budget, diet, stock and availability | `/genie`, `/api/v1/ai/recommendations`; live Groq/Chrome verification and mocked-provider regression tests |
| Shopping cart and checkout | Persistent single-restaurant cart, quantities, stock checks, delivery information and discount preview | `/cart`, `/checkout`; end-to-end ordering tests |
| Orders and tracking | Transactional order acceptance, stock deduction, ownership, history and admin status transitions | `/eats/orders/*`, `/admin/orders`; concurrency and idempotency tests |
| Payment selection | Cash on delivery or Stripe; paid-session validation, signed webhooks, replay protection and sold-out refunds | `/api/v1/payment/*`; mocked Stripe with real signature-verification tests |
| Inventory and pricing | Editable stock, price, cuisine, diet and spice metadata; low-stock filtering | `/admin/inventory`; protected API and Chrome tests |
| Offers and promotions | Admin-created, expiring percentage coupons with minimum subtotal and discount cap; discounts applied to COD and Stripe totals on the server | `/admin/offers`, `/api/v1/coupon`; discount/tampering tests |
| Business administration and analytics | Collected revenue versus pending COD, order pipeline, daily order counts, popular dishes, customer access, AI usage and actual order activity | `/admin`, `/admin/users`, `/admin/activity`; dashboard/access tests |

This is nine distinct business modules and supports the resume's “6+ modules” statement.

## What is automated

Customer checkout creates an order, checks/deducts inventory, records COD selection or verifies online payment, and clears the matching cart. These operations are recorded as system activity in the same transaction as the order. Repeated checkout requests do not record duplicate acceptance events. Admin status changes are recorded separately with actor, previous status and time.

The dashboard's automatic-order and manual-update counters are real database counts. Historical orders from before tracking was enabled are not retroactively labelled as automated activity. Pending COD is not counted as collected revenue.

## The 75% claim

**No before/after timing study has been supplied, so a 75% reduction in manual processing is not established.** Workflow automation and a measured time reduction are different forms of evidence. Do not use that percentage as an achieved result until it has been measured.

To measure it, use the same basket sizes, delivery/payment cases and operator tasks for a manual baseline and this platform. Collect paired operator-processing times for at least ten representative orders. Record the tasks included, the operator and date, and whether payment waiting time is included. Then calculate:

`reduction (%) = (mean manual seconds - mean platform seconds) / mean manual seconds * 100`

Use `benchmarks/order-processing.example.json` as a template and run `npm run benchmark:orders -- benchmarks/order-processing.json` with real measurements. Empty or invalid measurements produce an error, not an invented improvement.

## Suggested resume wording

**AI Food Genie**

- Built a MERN food-ordering platform with Groq-integrated food recommendations based on taste preferences, budget and order history, covering nine business modules.
- Implemented JWT authentication, persistent carts, COD/Stripe payment selection, transactional inventory updates, offers, role-based administrative dashboards and audited order workflows, with automated API and Chrome end-to-end tests.

Repeat provider verification with `npm run verify:ai`, or the full browser flow with `npm run verify:ai:live`. The latter uses an isolated temporary database, removes it afterward, and saves `artifacts/genie-live-ai.png`. Add a quantified processing-time reduction only after completing the benchmark with actual timings.
