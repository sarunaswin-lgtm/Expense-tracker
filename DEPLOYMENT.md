# 🚀 WealthPulse 100% Free Production Deployment Guide

Follow this guide to deploy WealthPulse across industry-standard free tiers without spending a single dollar or rupee.

---

## 📋 Free Tier Providers Overview

1. **Database:** [Supabase](https://supabase.com) — Free Tier includes 500MB PostgreSQL database, unlimited API requests within tier, and automated backups.
2. **AI Intelligence:** [Google AI Studio](https://aistudio.google.com) — Free Tier includes generous RPM limits for `gemini-2.5-flash`.
3. **Backend API:** [Render](https://render.com) — Free Web Service tier (or Vercel Serverless Functions).
4. **Frontend UI:** [Vercel](https://vercel.com) — Free Hobby tier with unlimited automated CI/CD and global edge CDN.

---

## Step 1: Set Up Permanent Free Database (Neon Recommended, or Supabase)

### Option A: Neon PostgreSQL (Recommended — Never Permanently Pauses!)
1. Go to [neon.tech](https://neon.tech/) and create a free account.
2. Create a new project (e.g., `wealthpulse-db`).
3. Copy your **Connection String** (`postgresql://user:password@ep-xxx.aws.neon.tech/neondb?sslmode=require`).
4. Set that as `DATABASE_URL` in your backend `.env` / Render Environment Variables.
5. **Zero manual SQL needed:** WealthPulse automatically creates all tables on startup!

### Option B: Supabase PostgreSQL (Alternative)
1. Go to [supabase.com](https://supabase.com/) and create a free account (or restore a paused project).
2. Click **New Project**, name it `wealthpulse-db`, and open **SQL Editor** > **New Query**.
3. Paste the contents of `database/schema.sql` and click **Run**.
4. Copy **Project URL** (`SUPABASE_URL`) and **anon/public key** (`SUPABASE_ANON_KEY`) from **Project Settings > API**.
   *(Note: Supabase Free Tier pauses after 7 days of inactivity unless pinged via Step 5 below.)*

---

## Step 2: Get Free Google Gemini API Key

1. Go to [aistudio.google.com](https://aistudio.google.com/).
2. Sign in with your Google account.
3. Click **Get API key** > **Create API key in new project**.
4. Copy the generated key. (Free tier includes rate limits for `gemini-2.5-flash`).

---

## Step 3: Deploy Everything on Vercel (100% Free — Zero Sleep, No Render Needed!)

WealthPulse now supports **Unified Vercel Deployment** (Frontend + Express Backend API on the same domain using `api/index.js` and `vercel.json`):

1. Push your code to GitHub (`git push origin main`).
2. Go to [vercel.com](https://vercel.com/) → **Add New... → Project** → import your GitHub repository.
3. Configure the project:
   - **Root Directory:** `.` *(leave as repo root — do NOT set to `frontend`)*
   - **Framework Preset:** `Other` (or let `vercel.json` handle build & output)
4. Expand **Environment Variables** and add:
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = *(Your MongoDB Atlas `mongodb+srv://...` connection string)*
   - `GEMINI_API_KEY` = *(Your Google AI Studio API key)*
   *(No `VITE_API_URL` needed — frontend & backend share the same domain!)*
5. Click **Deploy**. Your full app + `/api/*` will be live 24/7 with zero 15-minute sleep!

*(Alternative: You can still host `backend/` separately on Render using `render.yaml` if preferred.)*

1. Push your code to a GitHub repository.
2. Go to [render.com](https://render.com/) and create a free account.
3. Click **New +** > **Web Service**.
4. Connect your GitHub repository.
5. Configure the service settings:
   - **Name:** `wealthpulse-backend`
   - **Root Directory:** `backend`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `node src/server.js`
   - **Instance Type:** `Free`
6. Add the following **Environment Variables** in the Render dashboard:
   - `NODE_ENV`: `production`
   - `PORT`: `5000`
   - `GEMINI_API_KEY`: *(Your Google AI Studio API key)*
   - `DATABASE_URL`: *(Your Neon PostgreSQL connection string — recommended)*
   - *(Or use `SUPABASE_URL` + `SUPABASE_ANON_KEY` if using Supabase instead of Neon)*
   - `CLIENT_URL`: *(Will update with frontend URL once Vercel is deployed)*
7. Click **Create Web Service**. Once deployed, copy your service URL (e.g. `https://wealthpulse-backend.onrender.com`).

---

## Step 4: Deploy Frontend on Vercel (100% Free)

1. Go to [vercel.com](https://vercel.com/) and sign in with GitHub.
2. Click **Add New...** > **Project** and import your GitHub repository.
3. Configure the project:
   - **Framework Preset:** `Vite`
   - **Root Directory:** Edit and select `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Expand **Environment Variables** and add:
   - `VITE_API_URL`: `https://wealthpulse-backend.onrender.com` *(Replace with your Render backend URL)*
5. Click **Deploy**. In under 60 seconds, your site will be live with a free `*.vercel.app` URL and SSL certificate!
6. *(Optional)* Return to your Render backend environment variables and set `CLIENT_URL` to your new Vercel URL for CORS protection.

---

## Step 5: Keep It Running 24/7 (Zero Sleep) + Install on Mobile

1. **Prevent Render 15-minute Sleep (100% Free):**
   - Create a free account at [uptimerobot.com](https://uptimerobot.com/) (or [cron-job.org](https://cron-job.org/)).
   - Add an **HTTP(S)** monitor pointing to `https://<your-render-service>.onrender.com/api/health`.
   - Set the check interval to **10 minutes** (or 14 minutes). This keeps your Render backend awake 24/7 and pings your database so it stays warm.
2. **Install as a Mobile App (PWA):**
   - Open your Vercel URL (`https://<your-app>.vercel.app`) on your phone's browser (Chrome on Android, Safari on iPhone).
   - Tap **Add to Home Screen / Install App** — WealthPulse will launch full-screen with its own icon, and you can use **Take Photo** inside **Log Transaction** to scan bills directly from your phone camera!

---

## 🔒 Security Best Practices
- Never commit actual `.env` files with secret keys to public git repositories.
- `backend/.env.example` is provided as a template.
- Supabase Row Level Security (RLS) is enabled in `database/schema.sql` for enterprise-grade data isolation.
