# Smart Creator Backend

Smart Creator page ke demo sections ko asli banane wala API server:
Razorpay subscription (₹50/month, pehla mahina free), lead magnet,
email (Resend), admin stats. Database: Supabase (Postgres, free tier).

## Chalao (local)

```bash
npm install
npm run dev
# http://localhost:3000/api/health
```

Bina keys ke bhi server chalta hai — us service wala route saaf 503 dega.
Keys ke liye `cp .env.example .env` karke values bharko.

## Routes

| Method | Route | Kya karta hai |
|---|---|---|
| GET | `/api/health` | Kaunsi service configure hai |
| POST | `/api/checkout` | Subscription banao, `short_url` do (30-day free trial) |
| POST | `/api/webhook` | Razorpay webhook (signature verify) |
| POST | `/api/lead` | Lead save karo (name + email) |
| POST | `/api/email` | Email bhejo (admin key chahiye) |
| GET | `/api/stats` | Admin analytics (admin key chahiye) |

Admin header: `x-admin-key: <ADMIN_KEY>`

## Deploy

`DEPLOY.md` dekho — Render/Vercel (free) + Supabase + Resend, step by step.
Deepak ko jo keys/accounts khud banane hain, woh list DEPLOY.md ke step 0 me hai.

## Files

- `server.js` — Express app + saare routes
- `lib/` — config, Supabase client, Razorpay helpers, Resend email
- `api/index.js` + `vercel.json` — Vercel serverless deploy
- `scripts/create-plan.js` — Razorpay me ₹50/month plan banao (`npm run create-plan`)
- `supabase/schema.sql` — tables: users, subscriptions, orders, leads, email_log
- `.env.example` — saare variable naam (values nahi)

## Abhi nahi hai

- Instagram AutoDM asli (Meta approval chahiye — alag step)
- Integrations connect (Zapier, Gmail, Mailchimp, Pixel, Analytics, Zoom — keys chahiye)
