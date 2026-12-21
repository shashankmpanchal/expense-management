# Git and free deployment guide

Plan: **GitHub** (code) → **MongoDB Atlas** (database) → **Render** (backend API) → **Vercel** (frontend).
All four have a free plan that is enough for personal use. Do the steps in this order.

```
Browser ──► Vercel (React)  ──►  Render (Express API)  ──►  MongoDB Atlas
```

---

## 1. Push the code to GitHub

Install Git if needed, then from the project root (the folder that contains `backend` and `frontend`):

```bash
git init -b main
git add .
git status          # check: no ".env" file and no "node_modules" in the list
git commit -m "Initial commit: expense management app"
```

Create an **empty** repository on GitHub (New repository, do not add a README or .gitignore). Then:

```bash
git remote add origin https://github.com/<your-username>/expense-management.git
git push -u origin master
```

- A **private** repository works fine: Render and Vercel can both read private repos after you authorise them.
- `.env` is ignored by `.gitignore`, so your secrets stay on your computer. The `.env.example` files are committed.
- If a secret is ever committed by mistake, change that secret (for example the Atlas password) immediately.

---

## 2. Create the database (MongoDB Atlas, free)

1. Sign up at https://www.mongodb.com/cloud/atlas and create a **free (M0)** cluster.
2. **Database Access** → add a database user with a password. Prefer letters and digits only. If the password has
   special characters, URL-encode them in the connection string.
3. **Network Access** → add IP address `0.0.0.0/0` (allow from anywhere). Render's free plan has no fixed IP address,
   so this is needed. The database is still protected by the user name and password.
4. **Database** → **Connect** → **Drivers** → copy the connection string. It looks like:
   ```
   mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
   Put the database name before the `?`, and replace `<user>` and `<password>`:
   ```
   mongodb+srv://myuser:mypassword@cluster0.xxxxx.mongodb.net/expense_management?retryWrites=true&w=majority
   ```
   Keep this string, you need it in step 3.

---

## 3. Deploy the backend on Render (free)

The repo contains `render.yaml`, so Render can set everything up for you.

1. Sign up at https://render.com with your GitHub account.
2. **New** → **Blueprint** → select your repository → **Apply**.
3. When asked, enter:
   - `MONGODB_URI` → the Atlas connection string from step 2
   - `CLIENT_URL` → `http://localhost:5173` for now (you will change it in step 5)
4. Wait for the deploy to finish. Open `https://<your-service>.onrender.com/api/health`.
   You should see `{"status":"ok"}`. Copy the service URL, you need it in step 4.

`JWT_SECRET` is generated automatically by Render.

**Doing it by hand instead of the Blueprint?** New → Web Service → pick the repo, then set: Root Directory `backend`,
Build Command `npm install`, Start Command `npm start`, Instance type **Free**, and add the environment variables
`MONGODB_URI`, `CLIENT_URL`, `JWT_SECRET` (any long random string), `JWT_EXPIRES_IN=7d`, `APP_TIMEZONE=Asia/Kolkata`.

---

## 4. Deploy the frontend on Vercel (free)

1. Sign up at https://vercel.com with your GitHub account.
2. **Add New** → **Project** → import your repository.
3. Set **Root Directory** to `frontend`. The framework is detected as **Vite**.
4. Under **Environment Variables** add:
   - `VITE_API_URL` = your Render URL, for example `https://expense-management-api.onrender.com`
     (no trailing slash and no `/api`)
5. **Deploy**, then copy your site URL, for example `https://expense-management.vercel.app`.

`frontend/vercel.json` makes page refreshes and direct links such as `/expenses` work.

**Netlify instead?** Base directory `frontend`, build command `npm run build`, publish directory `frontend/dist`,
same `VITE_API_URL` variable. `frontend/public/_redirects` already handles the routing.

> `VITE_` values are baked into the site when it is built. If you change `VITE_API_URL` later, redeploy the frontend.

---

## 5. Connect the two (CORS)

Back on Render → your service → **Environment** → set `CLIENT_URL` to your Vercel URL (no trailing slash):

```
https://expense-management.vercel.app
```

You can allow several origins separated by commas, for example
`https://expense-management.vercel.app,http://localhost:5173`. Save. Render redeploys automatically.

---

## 6. Check that it works

1. Open your Vercel URL and register an account.
2. Add a bank account, then an expense.
3. Add a recurring expense and open the Reports page.

**The first request after a quiet period is slow** (see the free-plan notes below). If login seems stuck, wait about a minute.

---

## Free-plan limits to know about

| Service | Limit | What it means for you |
|---|---|---|
| Render free web service | Spins down after 15 minutes without traffic; waking takes about a minute. 750 free instance hours per month | The first visit after a break is slow. Fine for personal use |
| MongoDB Atlas M0 | 0.5 GB storage, 100 operations per second, 500 connections. Paused after 30 days with no connections | Plenty for personal expenses. Open the app at least once a month, or resume the cluster in Atlas |
| Vercel / Netlify | Free static hosting | No sleeping |

### Recurring expenses on a sleeping server

The monthly job runs at 00:05 on the 1st **only while the server is awake**. On the free Render plan the server is usually
asleep at that time, so nothing runs then. This is handled: the same job also runs **every time the server starts**.
The first time you open the app after the 1st, the server wakes up and creates the missing expenses, dated the 1st, so
your monthly reports stay correct. You can also press **Create due expenses now** on the Recurring page.

If you want them created exactly at midnight, keep the server awake with a free uptime monitor that calls
`/api/health` every 10 minutes. A 31-day month has 744 hours, which fits inside the 750 free hours.

---

## Updating the app later

```bash
git add .
git commit -m "Describe your change"
git push
```

Render and Vercel redeploy automatically on every push to `main`.

---

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Browser console shows a CORS error, or login says "Network Error" | `CLIENT_URL` on Render does not exactly match your frontend URL (check https, spelling, no trailing slash), or `VITE_API_URL` is wrong or missing. Fix it, then redeploy |
| Render logs say "Failed to start server" | `MONGODB_URI` is wrong, the password has unencoded special characters, or Atlas Network Access does not allow `0.0.0.0/0` |
| Refreshing `/expenses` shows 404 on Vercel | Root Directory must be `frontend` so `vercel.json` is picked up |
| Frontend still calls the old API address | `VITE_API_URL` changed but the frontend was not redeployed |
| Everything is slow after a break | Normal on the free plan. The server is waking up |
