# Deploying NEXORA

This guide takes you from nothing to a live shop: a database on MongoDB Atlas, the API on Render, the storefront on Vercel. No prior deployment experience assumed. Budget about 40 minutes, most of it waiting for dashboards to load.

You will end up with three things talking to each other:

```
Browser ──▶ Vercel (Angular build)  ──HTTPS──▶  Render (Express API)  ──▶  Atlas (MongoDB)
            https://nexora.vercel.app             https://nexora-api.onrender.com
```

The order matters: database first, then the API, then the frontend, then connect them to each other.

---

## 0. What you need

- A GitHub account with this project pushed to a repository (see the README for the commands).
- A [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) account (free).
- A [Render](https://render.com) account (free, sign in with GitHub).
- A [Vercel](https://vercel.com/signup) account (free, sign in with GitHub).

---

## 1. The database (Atlas, free tier)

1. Create a project, then **Build a database → M0 Free**. Pick the region closest to your users (for Egypt, `eu-south` or `eu-west` are fine).
2. **Database Access → Add New Database User**: username and a password you generate. Write both down; the password goes into the connection string.
3. **Network Access → Add IP Address → Allow access from anywhere (`0.0.0.0/0`)**. Render's free tier has no fixed outbound IPs, so an allowlist of "my current IP" will break the API the moment Render moves. `0.0.0.0/0` with a strong database password is the practical choice for this setup.
4. **Database → Connect → Drivers → Node.js**: copy the string. It looks like

   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

   Add the database name before the `?`:

   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/nexora?retryWrites=true&w=majority
   ```

   If your password contains `@`, `:`, `/` or `?`, URL-encode it first (Atlas's "Edit password" screen shows the encoded form).

---

## 2. The API (Render)

1. **New → Web Service**, connect your GitHub repo.
2. Settings:
   - **Root Directory**: `backend`
   - **Runtime**: Node
   - **Build Command**: `npm ci`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
   - **Instance type**: Free
3. **Environment → Add Environment Variable**, one at a time:

| Key | Value to put in | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | Turns on strict config checks |
| `MONGODB_URI` | your Atlas string, with `/nexora` | From step 1 |
| `JWT_SECRET` | 96 random hex characters | Generate: `openssl rand -hex 48` |
| `CLIENT_ORIGIN` | `https://your-app.vercel.app` | Fill this in after step 4; comma-separate several origins if you need to |
| `CURRENCY` | `EGP` | |
| `SHIPPING_FEE` | `75` | Flat shipping fee |
| `FREE_SHIPPING_THRESHOLD` | `3000` | Free delivery above this total |
| `MAX_UPLOAD_MB` | `5` | Product image limit |
| `MAIL_MODE` | `smtp` | `console` only prints mail to the Render log; `smtp` actually sends it |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | `smtp.gmail.com` / `465` / `true` / your address / app password | Needed for signup codes and reset links to reach real inboxes |
| `MAIL_FROM` | `NEXORA <no-reply@your-domain>` | Sender line; a Gmail address must match `SMTP_USER` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | from the Google Cloud console | Optional; leave empty to disable Google sign-in |
| `GOOGLE_REDIRECT_URI` | `https://<your-service>.onrender.com/api/auth/google/callback` | Must match the URI registered on that OAuth client |
| `JWT_EXPIRES_IN` | `7d` | Optional |

Do **not** set `PORT`: Render provides it and the API reads it.

4. Deploy. When it finishes, open `https://<your-service>.onrender.com/api/health` — you should see `{"status":"ok",...}`. If you see an error, open the Render log: a missing `MONGODB_URI` or `JWT_SECRET` in production fails loudly with the variable's name.

### 2a. Accounts in production

Signup sends a code by email, so `MAIL_MODE=smtp` and the `SMTP_*` values are not optional in production: with `console` the code only lands in the Render log and nobody can finish signing up. Use an app password (Gmail requires 2FA for that), not the account password.

For Google sign-in, register the production callback URL on the same OAuth client you use locally, or sign-in will fail with a redirect URI mismatch. Both URIs can live on one client.

### 2b. Load the catalogue and create your admin

Open **Shell** in the Render service page (free tier includes it) and run:

```bash
npm run catalogue
npm run admin:create -- --email you@example.com --password "a long password" --name "Your Name"
```

The first command writes the 26 products and 5 categories. The second creates your admin account, verified and ready to sign in. Nothing else is created: no demo users, no orders.

If Shell is unavailable, run the same two commands from your machine with `MONGODB_URI` temporarily set to the Atlas string:

```bash
cd backend
MONGODB_URI="mongodb+srv://..." npm run catalogue
MONGODB_URI="mongodb+srv://..." npm run admin:create -- --email you@example.com --password "..."
```

---

## 3. The frontend (Vercel)

1. **Add New → Project**, import the same repo.
2. Settings:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Angular (Vercel detects it; if not, choose Other)
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist/frontend/browser`
   - **Install Command**: `npm ci`
3. **Environment Variables** (Production):

| Key | Value |
| --- | --- |
| `API_URL` | `https://<your-service>.onrender.com/api` |

   `API_URL` is read at build time by `frontend/scripts/set-env.mjs`, which writes the production environment file. If it is missing, the build warns and falls back to `http://localhost:4000/api`.

4. Deploy. Vercel gives you `https://<project>.vercel.app`.

---

## 4. Point them at each other

1. Go back to Render → Environment → set `CLIENT_ORIGIN` to your Vercel URL, exactly as it appears (no trailing slash), for example `https://nexora.vercel.app`. Add preview URLs too if you use them, comma-separated.
2. Render redeploys automatically. Without this, the browser blocks every API call with a CORS error.
3. Open the Vercel URL, sign in at `/login` with the admin account you created, and open `/admin/overview`.

If you later change the Vercel domain, update `API_URL` in Vercel and redeploy the frontend. If you change the Render domain, update `API_URL` in Vercel **and** `CLIENT_ORIGIN` in Render.

---

## 5. Free-tier gotchas that will bite you

- **Render sleeps.** A free web service spins down after about 15 minutes without traffic. The next request waits 30–60 seconds while it boots, and the frontend may show "Cannot reach the server" during that window. Reload once it is awake. A free uptime pinger hitting `/api/health` every 10 minutes keeps it warm, if you want that.
- **Atlas network access.** `0.0.0.0/0` is what makes Render work; anything narrower will fail intermittently as Render changes IPs. Keep the database password long and unique.
- **Uploads do not survive a redeploy on Render.** The filesystem is ephemeral: product images you upload from the admin are lost when the service redeploys or restarts. The catalogue's own images are part of the repository, so they are safe. For real uploads, add a Render disk (paid) or move uploads to S3-compatible storage.
- **Atlas M0 is small.** 512 MB, shared CPU. Fine for a shop of this size, slow on the first query after idling.
- **Vercel env vars are per environment.** A variable set only for Production is missing in Preview deployments, and those builds fall back to `localhost`.
- **HTTPS only.** Both hosts give you HTTPS automatically; the API will not accept mixed content, so never point `API_URL` at `http://`.

---

## 6. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Browser console: "blocked by CORS policy" | `CLIENT_ORIGIN` does not match the site's origin exactly | Set it to the full origin, no trailing slash, comma-separate multiples, redeploy |
| Frontend calls `http://localhost:4000/api` in production | `API_URL` was not set when Vercel built | Add it, then **Redeploy** (env changes need a new build) |
| 401 on every request after signing in | `JWT_SECRET` changed between deploys | Sign in again; tokens signed with the old secret are invalid |
| "Cannot reach the server" on first visit | Render cold start | Wait ~60 s, reload |
| Product images broken but the API works | `fileBaseUrl` points elsewhere | It is derived from `API_URL`; rebuild the frontend |
| `Missing required environment variable: MONGODB_URI` in the Render log | Env var not set in production | Add it in Render → Environment, redeploy |
| Admin area bounces you to the storefront | Signed in as a customer | Sign in with the admin account you created |

---

## 7. Optional: run it locally like production (Docker)

If you have Docker, the repository includes a production-like stack:

```bash
docker compose up --build
# storefront: http://localhost:8080
# API:        http://localhost:4000/api/health
```

Then create the admin and load the catalogue inside the running container:

```bash
docker compose exec api npm run catalogue
docker compose exec api npm run admin:create -- --email you@example.com --password "a long password"
```

The compose file runs MongoDB in a container with a named volume, builds the API image (`backend/Dockerfile`) and the static frontend image (`frontend/Dockerfile`, nginx with SPA fallback). The frontend image takes `API_URL` as a build argument.

These files are provided as a convenience and were written for this repository; they were not executed in the environment where the project was prepared, so treat the first `docker compose up` as something to watch rather than trust blindly.
