# Smart Creator Backend — Deploy Guide (FREE tier)

Ye backend page ke demo sections ko asli banata hai: real Razorpay
subscription (₹50/month, pehla mahina free), lead save, email, admin stats.

**Deploy karne se pehle kuch bhi paise nahi lagte.** Neeche jo accounts
chahiye, woh sab free tier pe bante hain. Koi bhi account/code Muse
nahi banayega — ye sab Deepak ko khud karna hai (uske PAN/bank/phone
aur uske Google account se judte hain).

---

## 0. Deepak ko khud kya-kya banana hai (checklist)

| # | Cheez | Kahan se | Kya milega (copy karke .env me daalna) |
|---|-------|----------|----------------------------------------|
| 1 | Razorpay API keys | dashboard.razorpay.com → Settings → API Keys → Generate Key | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` |
| 2 | Razorpay plan | `npm run create-plan` (neeche step 3) ya dashboard → Subscriptions → Plan | `RAZORPAY_PLAN_ID` |
| 3 | Razorpay webhook secret | dashboard.razorpay.com → Settings → Webhooks → Add Webhook | `RAZORPAY_WEBHOOK_SECRET` |
| 4 | Supabase project | supabase.com → New Project (free) → Settings → API | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |
| 5 | Resend API key | resend.com → API Keys → Create API Key (free) | `RESEND_API_KEY` |
| 6 | Admin key | khud koi mazboot random string banao (jaise `SC-admin-9x7k2...`) | `ADMIN_KEY` |
| 7 | Hosting account | render.com ya vercel.com (free, GitHub se signup) | deploy ke waqt env vars daalne hain |

**Secret keys kisi ko mat bhejo, chat me mat likho.** Sirf `.env` file
ya hosting ke Environment Variables me daalo.

---

## 1. Local test (bina keys ke bhi chalta hai)

```bash
cd smart-creator-backend
npm install
npm run dev
# http://localhost:3000/api/health kholo
```

Bina keys ke `/api/health` ye batayega: `razorpay: false, db: false,
email: false` — aur checkout/lead/email routes saaf 503 denge.
Ye normal hai; matlab server chal raha hai, bas keys baaki hain.

Keys test karne ke liye:

```bash
cp .env.example .env
# .env kholo, apni keys bharko, save karo, phir:
npm run dev
```

## 2. Supabase database banao (free)

1. supabase.com → Sign up (GitHub/Google se) → **New Project**
2. Project naam: `smart-creator`, database password khud set karo (likh ke rakh lo)
3. Project khulne ke baad: **SQL Editor → New query**
4. Is folder ki `supabase/schema.sql` file ka poora content paste karo → **Run**
5. **Settings → API** me jao: `Project URL` copy karo → `SUPABASE_URL`
6. Wahi page pe `service_role` key dikhegi (secret wali) → copy karo →
   `SUPABASE_SERVICE_ROLE_KEY` (ye `anon` key nahi hai — service wali chahiye)

## 3. Razorpay plan banao (₹50/month)

Do tareeke — jo aasan lage:

**Tareeka A — command se (keys hone ke baad):**

```bash
npm run create-plan
# Plan ID milega, use .env me daalo: RAZORPAY_PLAN_ID=plan_xxxx
```

**Tareeka B — Razorpay app/dashboard se:**

Dashboard → Subscriptions → Plans → Create Plan:
- Plan name: `Smart Creator`
- Amount: `₹50`, Billing: `Monthly`
- Save karo → Plan ID copy karke `.env` me daalo

Trial (pehla mahina free) plan me nahi lagta — subscription banate
waqt server khud 30 din baad ka `start_at` lagata hai (lib/razorpay.js).

## 4. Razorpay webhook lagao (payment ke baad status update ke liye)

1. Razorpay dashboard → **Settings → Webhooks → Add New Webhook**
2. Webhook URL: `https://<tumhara-hosting-domain>/api/webhook`
   (domain deploy ke baad milega — step 5 ke baad ye step dobara karna)
3. Events chuno: `subscription.authenticated`, `subscription.activated`,
   `subscription.charged`, `subscription.cancelled`, `payment.captured`
4. Save karne pe **Webhook Secret** milega → copy karke `.env` me daalo:
   `RAZORPAY_WEBHOOK_SECRET=...`

## 5. Deploy karo (free) — do options, ek chuno

### Option 1 — Render (sabse aasan, Express ke liye)

1. render.com → Sign up → **New → Web Service**
2. Is folder ko GitHub repo me daalo, Render se woh repo connect karo
3. Settings: Build Command `npm install`, Start Command `npm start`
4. **Environment** me `.env` ki saari values daalo (step 0 wali table)
5. Deploy → URL milega, jaise `https://smart-creator-api.onrender.com`
6. Free tier note: 15 min bina use ke server so jata hai, pehli call
   pe ~30 second lag sakta hai. Paise wala plan lene ki zaroorat nahi.

### Option 2 — Vercel (serverless)

1. vercel.com → Sign up → **Add New → Project** → repo import karo
2. Project me `api/index.js` aur `vercel.json` pehle se hain — kuch aur
   karne ki zaroorat nahi
3. **Settings → Environment Variables** me `.env` ki saari values daalo
4. Deploy → URL milega, jaise `https://smart-creator-api.vercel.app`
5. Note: Vercel serverless me har request alag chalti hai — ye chhote
   API ke liye theek hai.

Dono me se kisi ek ka domain aane ke baad **step 4 (webhook URL)** poora karo.

## 6. Page ko backend se jodo

Smart Creator page ke Plan & Checkout button me abhi Razorpay.me link hai.
Asli subscription checkout ke liye page ke button ko ye call karni hai:

```js
const res = await fetch('https://<tumhara-api-domain>/api/checkout', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Customer Name', email: 'customer@mail.com', phone: '9876543210' })
});
const data = await res.json();
if (data.ok && data.short_url) {
  window.location.href = data.short_url; // Razorpay auth page
}
```

Lead form (Free Guide) ke liye:

```js
await fetch('https://<tumhara-api-domain>/api/lead', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: '...', email: '...', source: 'free-guide' })
});
```

Admin stats dekhne ke liye (browser ya curl):

```bash
curl https://<tumhara-api-domain>/api/stats -H "x-admin-key: <ADMIN_KEY>"
```

## 7. Test checklist (deploy ke baad)

- [ ] `GET /api/health` — `razorpay: true, db: true, email: true`
- [ ] `POST /api/lead` test lead se — Supabase → Table Editor → leads me dikhe
- [ ] `POST /api/checkout` test email se — `short_url` mile, Razorpay page khule
- [ ] Test payment (₹50) — subscription `authenticated` ho, Supabase me status badle
- [ ] 30 din baad pehla charge (trial) — test mode me Razorpay test keys se check karo
- [ ] `GET /api/stats` admin key se — active subscribers aur MRR dikhe

## 8. Abhi kya NAHI hoga (agli steps)

- **Instagram AutoDM asli** — iske liye Meta developer app + Instagram
  Business account + Meta se `instagram_manage_messages` approval chahiye.
  Approval me din lagte hain; woh alag step hai, is backend me nahi hai.
- **Integrations (Zapier, Gmail, Mailchimp, Meta Pixel, Google Analytics,
  Zoom)** — page pe list hai, par connect karne ke liye har service ka
  apna account + API key chahiye. Ek-ek karke jodenge.
- **Courses / bookings ka asli data** — jab tak checkout se users nahi
  aate, courses aur bookings demo hi rahenge. Backend tables taiyaar hain.

## 9. Kharcha (saaf hisaab)

| Cheez | Kharcha |
|---|---|
| Code + hosting (Render/Vercel free) + Supabase free + Resend free | ₹0 |
| Har ₹50 sale pe Razorpay fee (~2%) | ~₹1 |
| Domain (optional) | ~₹600–800/saal |
| Meta approval / Play Store | free / $25 (alag se) |
