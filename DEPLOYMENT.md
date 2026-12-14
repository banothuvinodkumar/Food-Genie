# Deploy AI Food Genie: Vercel + Render

The frontend is a static Vite app on Vercel. Express runs as a Render web service and connects to MongoDB Atlas. The included files prepare this layout; creating the services and entering credentials still happens in your accounts. For both services on Vercel instead, use [VERCEL_DEPLOYMENT.md](VERCEL_DEPLOYMENT.md).

## 1. Deploy the backend on Render

Connect `banothuvinodkumar/Food-Genie`, branch `main`, under **New > Web Service**. Use:

| Setting | Value |
|---|---|
| Runtime | Node |
| Root directory | `backend` |
| Build command | `npm ci --omit=dev` |
| Start command | `npm start` |
| Health check | `/api/v1/health` |
| Node version | `24` via `NODE_VERSION` |

Alternatively, **New > Blueprint** can read the root `render.yaml`. Review the plan and supply the prompted values. The template uses a free service; Cloudinary stores new avatar uploads outside its temporary filesystem. Render supplies `PORT`; do not copy local `PORT=4000` into its environment.

Add these values in Render's **Environment** settings. Replace every placeholder; secrets belong here, not in GitHub or Vercel.

```dotenv
NODE_VERSION=24
NODE_ENV=production
SERVE_FRONTEND=false
AUTO_SEED=false
DB_LOCAL_URI=your-complete-MongoDB-Atlas-connection-string
FRONTEND_URL=https://your-production-project.vercel.app
JWT_SECRET=your-new-long-random-secret
JWT_EXPIRE=7d
JWT_EXPIRES_TIME=7
GROQ_API_KEY=your-active-Groq-key
GROQ_MODEL=openai/gpt-oss-20b
AVATAR_STORAGE=cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-key
CLOUDINARY_API_SECRET=your-cloudinary-secret
```

Generate a JWT secret locally with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

In Atlas **Network Access**, add the outbound IP ranges shown in Render's service **Connect > Outbound** panel. Use an Atlas database user with access to the intended application database. Checkout requires Atlas or another MongoDB replica set for transactions.

Use the same Atlas URI and database as your local app to display its existing restaurants and menus. If the local setup uses `MONGODB_DATABASE`, copy that value too. Do not accidentally switch to an empty database. For a deliberately new database, seed it once from your local machine using that database's configuration; do not seed on every build. Existing local avatar files are not copied to Render: re-upload them to Cloudinary or migrate them separately.

Deploy and open `https://your-actual-service.onrender.com/api/v1/health`. Expect:

```json
{"success":true}
```

The Render root `/` may return a JSON 404 because it is an API-only service. Use the health path to check it. Free services can spin down; a first request after inactivity may need time to wake up.

## 2. Point Vercel's proxy at the real backend URL

After Render assigns the service URL, run this from the project root, replacing the example with the real URL:

```powershell
npm.cmd run configure:deploy -- https://your-actual-service.onrender.com
```

This updates `frontend/vercel.json` so `/api/*` and `/uploads/*` go to Render, followed by the React SPA fallback. Do not append `/api` to the command's URL. Replace the checked-in backend hostname placeholder before Vercel deployment; the same helper accepts either a Render or Vercel backend origin.

Push the deployment files:

```powershell
git add .
git commit -m "Configure Vercel frontend and Render backend deployment"
git push origin main
```

## 3. Deploy the frontend on Vercel

Choose **Add New > Project**, import the same GitHub repository and use:

| Setting | Value |
|---|---|
| Root directory | `frontend` |
| Framework preset | Vite |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js version | `24.x` |
| `VITE_API_URL` | Leave unset |

The `vercel.json` in that project root is used automatically. Keep `VITE_API_URL` unset in all deployment environments that use these rewrites. Browser requests go to the Vercel domain, which proxies them to Render. This keeps the existing secure, HttpOnly, SameSite=Lax login cookie on the frontend origin and also supports relative upload URLs. No Express server or database runs in Vercel Functions.

After deploying, copy the exact production Vercel origin (HTTPS, no trailing slash) into Render's `FRONTEND_URL`, then save/redeploy Render. This value is also used in password reset links and Stripe return URLs. If you later attach a custom domain, update it again.

## 4. Optional payment and email services

COD needs no payment credentials. To enable online checkout, set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` on Render. Register the webhook at `https://your-actual-service.onrender.com/api/v1/payment/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. Use Stripe test mode first.

Password reset delivery needs Render variables `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`, and `EMAIL_FROM` for your SMTP provider. Without email credentials, ordering and login still work but email delivery is unavailable.

Register your admin account on the deployed site. If the local configuration targets the same Atlas database, promote that account with:

```powershell
node backend/utils/makeAdmin.js your-admin-email@example.com
```

Then sign in again to see the admin dashboard. No shared admin password is created by deployment.

## 5. Verify the deployed site

Run the read-only endpoint check from the project root:

```powershell
npm.cmd run verify:deployment -- https://your-production-project.vercel.app
```

Then verify in the browser: restaurants and dish photos; signup/avatar upload; login after refresh; Food Genie; cart and COD order; admin restaurant editing, inventory and order status; logout after refresh. Open `/genie`, `/checkout` and `/admin` directly to check SPA routing and access guards. Perform Stripe and email checks only after configuring those accounts. A local test pass does not establish that these hosted services are configured correctly.

If login works once but fails after refresh, ensure `VITE_API_URL` is unset and the `/api` rewrite points at the real Render service. If `/api/v1/health` returns HTML, the API rewrite is missing or ordered after the SPA fallback. Database connection errors usually require checking the Atlas URI, intended database and Render outbound IP access. Uploaded avatar persistence requires the configured Cloudinary account.

## Provider documentation

- [Render deployment settings](https://render.com/docs/your-first-deploy)
- [Render Blueprint format](https://render.com/docs/blueprint-spec)
- [Render and MongoDB Atlas](https://render.com/docs/connect-to-mongodb-atlas)
- [Render free service limitations](https://render.com/docs/free)
- [Vercel external rewrites](https://vercel.com/docs/routing/rewrites)
- [Vite SPA routing on Vercel](https://vercel.com/docs/frameworks/frontend/vite)
