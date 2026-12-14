# Deploy both frontend and backend to Vercel

Use two Vercel projects from `banothuvinodkumar/Food-Genie`: an Express API rooted at `backend` and a Vite website rooted at `frontend`. MongoDB remains in Atlas; uploaded avatars go to Cloudinary. The repository is prepared for this setup, but services have not been created or deployed in your Vercel account.

## 1. Push the prepared files

From the project root in PowerShell:

```powershell
git add .
git commit -m "Prepare frontend and Express backend for Vercel"
git push origin main
```

Keep `backend/config/config.env` out of GitHub. It is already ignored. Vercel uses dashboard environment variables rather than this local file.

## 2. Check MongoDB Atlas and Cloudinary

Use the same Atlas cluster and database that contain your current restaurant/menu data. A newly created empty database will not contain those records. This app reads `DB_LOCAL_URI`, not `MONGODB_URI`; if an integration creates `MONGODB_URI`, copy its value into `DB_LOCAL_URI` in the backend project. Copy `MONGODB_DATABASE` too if your local setup uses that override.

In Atlas **Network Access**, allow connections from Vercel. Standard Vercel deployments use dynamic outbound addresses. The Atlas/Vercel documentation describes `0.0.0.0/0` for this setup; it opens network access from all addresses, so use a strong dedicated database user. If you configure fixed egress, allow only those addresses instead. Atlas transactions are needed for checkout.

Prepare your Cloudinary cloud name, API key and API secret. New uploaded avatars need Cloudinary because the Vercel filesystem is read-only. Existing local avatar files are not migrated automatically. Restaurant/dish photos already live in `frontend/public` and will be deployed with the website.

## 3. Create the backend Vercel project first

1. Sign in at Vercel and choose **Add New > Project**.
2. Import `banothuvinodkumar/Food-Genie`.
3. Use a distinct project name, for example `your-name-food-genie-api`.
4. Change **Root Directory** to `backend`.
5. Select/detect **Express** as the framework.
6. Use Node.js `24.x` (also declared in `backend/package.json`).
7. The install command is `npm ci --omit=dev`, supplied by `backend/vercel.json`.
8. Turn off dashboard overrides for build/output settings so the Express framework creates a Vercel Function. Do not set an empty build command, `dist`, or a custom start/port command; Vercel loads the exported `app.js` application. A backend log that runs `npm --prefix frontend run build` means Root Directory is incorrectly set to the repository root or a frontend build override remains enabled; change Root Directory to `backend` and remove the override before redeploying. In deployment Resources, confirm a Function is listed; if backend source files appear as Static Assets, the Express framework was not built.

Before clicking Deploy, expand **Environment Variables** and enter the following with your actual values. Use the Production environment; add Preview values too if you intentionally test previews. These belong only to the backend project.

```dotenv
NODE_ENV=production
SERVE_FRONTEND=false
AUTO_SEED=false
DB_LOCAL_URI=your-MongoDB-Atlas-URI-for-the-populated-database
JWT_SECRET=your-new-long-random-secret
JWT_EXPIRE=7d
JWT_EXPIRES_TIME=7
FRONTEND_URL=https://your-frontend-project.vercel.app
GROQ_API_KEY=your-active-Groq-key
GROQ_MODEL=openai/gpt-oss-20b
AVATAR_STORAGE=cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret
```

`FRONTEND_URL` can use your intended frontend project domain initially. Replace it with the exact assigned frontend production origin in step 6. Do not add `VERCEL` or `PORT`; Vercel supplies its own runtime settings.

Generate a JWT secret locally if needed:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Click **Deploy**. Copy the stable **production domain** from the project, for example `https://your-name-food-genie-api.vercel.app`. Do not use a protected preview URL or a Git/hash deployment URL.

Open `https://YOUR-ACTUAL-BACKEND.vercel.app/api/v1/health` in a private browser window. It must show JSON:

```json
{"success":true}
```

The root `/` returning a JSON 404 is expected. A 503 means the database connection is not ready: check the backend environment, Atlas access list and Runtime Logs. A Vercel sign-in page means you used a protected URL; use the public production domain. Keep preview protection enabled if desired, but the API's production domain must be reachable by the frontend proxy. Application admin routes remain protected by JWT/roles.

## 4. Connect the frontend proxy to that actual backend domain

In the project root, replace the example URL below and run:

```powershell
npm.cmd run configure:deploy -- https://YOUR-ACTUAL-BACKEND.vercel.app
git add frontend/vercel.json
git commit -m "Point frontend API proxy to Vercel backend"
git push origin main
```

Use the origin only, without `/api`. This replaces the placeholder in `frontend/vercel.json`. The `/api` rewrite must remain above the catch-all SPA rewrite. It keeps browser API requests and cookies on the frontend's origin. Do not configure an API rewrite back to the frontend itself, which would loop.

## 5. Create the frontend Vercel project

Import the same repository again using **Add New > Project**. Use a different project name and these settings:

| Setting | Value |
|---|---|
| Root directory | `frontend` |
| Framework | Vite |
| Node.js | `24.x` |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| `VITE_API_URL` | Leave unset; remove an existing value |

Click **Deploy**. The configured rewrites serve React routes on refresh and proxy API requests to the backend. Do not put database, Groq, Cloudinary secret or Stripe secret values in the frontend project.

## 6. Update the backend's frontend URL

Copy the actual frontend production origin, for example `https://your-name-food-genie.vercel.app`. In the backend project, go to **Settings > Environment Variables** and set `FRONTEND_URL` to that exact HTTPS origin with no trailing slash.

Redeploy the backend after saving the environment change. This sets CORS, password-reset links and Stripe return URLs correctly. If you later add a frontend custom domain, update this variable and redeploy again.

## 7. Verify the hosted website

From the project root:

```powershell
npm.cmd run verify:deployment -- https://YOUR-ACTUAL-FRONTEND.vercel.app
```

Then test in the deployed browser: restaurant photos/menus, signup with an avatar, login after refresh, Food Genie recommendations, cart, a COD order, order history and logout. For an admin account, verify restaurant editing, inventory and order statuses. Open `/genie`, `/checkout` and `/admin` directly to verify routing/access guards.

To grant your own registered account admin access, use `node backend/utils/makeAdmin.js your-email@example.com` locally only when that local configuration targets the same Atlas database as deployment. Sign in again afterward.

## Optional Stripe and email

For online payment, set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in the backend project's environment. Register `https://YOUR-ACTUAL-BACKEND.vercel.app/api/v1/payment/webhook` in Stripe for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Redeploy and verify using Stripe test mode before live charges.

Password reset delivery needs `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`, and `EMAIL_FROM`. COD and login work without payment/email credentials; those optional services do not.

## What was prepared and tested locally

`backend/app.js` is an exported Express app detected by Vercel. On Vercel, requests await database readiness; concurrent cold requests share a connection attempt and warm requests reuse an open connection. Failed connections return a safe 503 and retry on the next request. Local/Render startup still uses `server.js`.

Local tests exercise this startup/retry behavior, production cookies, routing and proxy configuration. Actual Vercel builds, platform request-size limits, Atlas connectivity, Cloudinary uploads, Stripe and email still require the account deployment/browser checks above. The AI rate limiter is per running instance; a shared counter is needed for a global limit across scaled instances.

## References

- [Express on Vercel](https://vercel.com/docs/frameworks/backend/express)
- [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
- [External rewrites](https://vercel.com/docs/routing/rewrites)
- [MongoDB Atlas and Vercel](https://www.mongodb.com/docs/atlas/reference/partner-integrations/vercel/)
- [Vercel filesystem/runtime limitations](https://vercel.com/docs/functions/runtimes)
- [Vercel deployment protection](https://vercel.com/docs/deployment-protection)
