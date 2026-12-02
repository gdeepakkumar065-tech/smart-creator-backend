// Smart Creator backend — Express API
// -------------------------------
// Routes:
//   GET  /                 — info
//   GET  /api/health       — kaunsi service configure hai
//   POST /api/checkout     — ₹50/month subscription (30-day free trial)
//   POST /api/webhook      — Razorpay webhook (signature verify karke)
//   POST /api/lead         — lead magnet form (name + email save karo)
//   POST /api/email        — email bhejo (admin only)
//   GET  /api/stats        — admin sales analytics (admin only)
//
// Koi bhi service configure na ho to server phir bhi chalta hai —
// us service wala route saaf 503 deta hai. Isliye local test bina
// keys ke bhi ho jata hai: `npm install && npm run dev`.
//
// Admin routes ke liye header bhejo:  x-admin-key: <ADMIN_KEY>
// ADMIN_KEY .env me set karo — page wale demo PIN se alag rakho.

const express = require('express');
const crypto = require('crypto');
const config = require('./lib/config');
const { getDb } = require('./lib/db');
const { getRazorpay, createSubscription, TRIAL_DAYS } = require('./lib/razorpay');
const { sendEmail, isEmailConfigured } = require('./lib/email');

const app = express();

// Webhook signature ke liye raw body chahiye, isliye verify me save karo.
app.use(express.json({
  verify: (req, _res, buf) => { req.rawBody = buf; },
}));

// CORS — frontend (Smart Creator page) alag domain se call karega.
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', config.FRONTEND_URL);
  res.header('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- admin auth ----------
function requireAdmin(req, res, next) {
  if (!config.ADMIN_KEY) {
    return res.status(503).json({ ok: false, error: 'ADMIN_KEY .env me set nahi hai' });
  }
  if (req.headers['x-admin-key'] !== config.ADMIN_KEY) {
    return res.status(401).json({ ok: false, error: 'Galat admin key' });
  }
  next();
}

// ---------- info / health ----------
app.get('/', (_req, res) => {
  res.json({
    name: 'Smart Creator API',
    version: '1.0.0',
    health: '/api/health',
    docs: 'DEPLOY.md dekho',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    razorpay: !!getRazorpay(),
    razorpay_plan: !!config.RAZORPAY_PLAN_ID,
    db: !!getDb(),
    email: isEmailConfigured(),
  });
});

// ---------- checkout ----------
// Body: { name, email, phone }
// Returns: { ok, subscription_id, short_url, trial_ends_at }
// Customer ko short_url pe bhejo — wahan Razorpay auth + mandate hota hai.
// Pehla charge 30 din baad (free trial). Owner email hamesha FREE.
app.post('/api/checkout', async (req, res) => {
  const { name, email, phone } = req.body || {};
  if (!email || !EMAIL_RE.test(email)) {
    return res.status(400).json({ ok: false, error: 'Valid email chahiye' });
  }
  const db = getDb();

  // Owner free forever — Deepak ka account kabhi charge nahi hoga.
  if (config.OWNER_EMAIL && email.toLowerCase() === config.OWNER_EMAIL.toLowerCase()) {
    try {
      if (db) {
        const { data: user } = await db.from('users')
          .upsert({ email: email.toLowerCase(), name: name || 'Deepak' }, { onConflict: 'email' })
          .select('id').single();
        if (user) {
          await db.from('subscriptions').upsert({
            user_id: user.id,
            razorpay_subscription_id: 'owner-free',
            status: 'active',
            trial_ends_at: null,
          }, { onConflict: 'razorpay_subscription_id' });
        }
      }
    } catch (e) { console.error('[checkout owner]', e.message); }
    return res.json({ ok: true, owner: true, message: 'Owner account FREE forever' });
  }

  const rzp = getRazorpay();
  if (!rzp) {
    return res.status(503).json({ ok: false, error: 'Razorpay keys configure nahi hain (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)' });
  }
  if (!config.RAZORPAY_PLAN_ID) {
    return res.status(503).json({ ok: false, error: 'RAZORPAY_PLAN_ID set nahi hai — `npm run create-plan` se plan banao' });
  }

  try {
    const sub = await createSubscription(rzp, {
      planId: config.RAZORPAY_PLAN_ID, name, email, phone,
    });
    const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString();
    try {
      if (db) {
        const { data: user } = await db.from('users')
          .upsert({ email: email.toLowerCase(), name: name || '' }, { onConflict: 'email' })
          .select('id').single();
        if (user) {
          await db.from('subscriptions').insert({
            user_id: user.id,
            razorpay_subscription_id: sub.id,
            razorpay_plan_id: config.RAZORPAY_PLAN_ID,
            status: sub.status || 'created',
            trial_ends_at: trialEndsAt,
          });
        }
      }
    } catch (e) { console.error('[checkout db]', e.message); }
    return res.json({
      ok: true,
      subscription_id: sub.id,
      short_url: sub.short_url,
      trial_ends_at: trialEndsAt,
    });
  } catch (e) {
    console.error('[checkout]', e);
    return res.status(502).json({
      ok: false,
      error: 'Razorpay error: ' + (e.error && e.error.description ? e.error.description : e.message),
    });
  }
});

// ---------- Razorpay webhook ----------
// Razorpay dashboard me webhook URL: https://<tumhara-domain>/api/webhook
// Events: subscription.authenticated, subscription.activated,
//         subscription.charged, subscription.cancelled, payment.captured
app.post('/api/webhook', async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  if (!config.RAZORPAY_WEBHOOK_SECRET) {
    return res.status(503).json({ ok: false, error: 'RAZORPAY_WEBHOOK_SECRET configure nahi hai' });
  }
  const expected = crypto
    .createHmac('sha256', config.RAZORPAY_WEBHOOK_SECRET)
    .update(req.rawBody)
    .digest('hex');
  if (signature !== expected) {
    return res.status(400).json({ ok: false, error: 'Invalid signature' });
  }

  const event = req.body.event;
  const payload = (req.body.payload || {});
  const db = getDb();

  try {
    if (db && event && event.startsWith('subscription.')) {
      const sub = payload.subscription && payload.subscription.entity;
      if (sub) {
        const status = sub.status; // authenticated | activated | charged | cancelled | completed
        await db.from('subscriptions')
          .update({ status, updated_at: new Date().toISOString() })
          .eq('razorpay_subscription_id', sub.id);
        if (event === 'subscription.charged') {
          const payment = payload.payment && payload.payment.entity;
          const { data: row } = await db.from('subscriptions')
            .select('user_id').eq('razorpay_subscription_id', sub.id).single();
          if (row) {
            await db.from('orders').insert({
              user_id: row.user_id,
              razorpay_payment_id: payment ? payment.id : null,
              amount: payment ? payment.amount : 5000,
              currency: 'INR',
              status: 'captured',
              product: 'Smart Creator',
            });
          }
        }
      }
    }
    if (db && event === 'payment.captured') {
      const payment = payload.payment && payload.payment.entity;
      if (payment && payment.subscription_id) {
        const { data: row } = await db.from('subscriptions')
          .select('user_id').eq('razorpay_subscription_id', payment.subscription_id).single();
        if (row) {
          await db.from('orders').insert({
            user_id: row.user_id,
            razorpay_payment_id: payment.id,
            amount: payment.amount,
            currency: payment.currency || 'INR',
            status: 'captured',
            product: 'Smart Creator',
          });
        }
      }
    }
  } catch (e) {
    console.error('[webhook db]', e.message);
  }
  return res.json({ ok: true, event });
});

// ---------- lead magnet ----------
// Body: { name, email, source? } — source jaise 'free-guide'
// Page ke Free Guide form se call hoga.
app.post('/api/lead', async (req, res) => {
  const { name, email, source } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ ok: false, error: 'Name chahiye' });
  }
  if (!email || !EMAIL_RE.test(email)) {
    return res.status(400).json({ ok: false, error: 'Valid email chahiye' });
  }
  const db = getDb();
  if (!db) {
    return res.status(503).json({ ok: false, error: 'Database configure nahi hai (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)' });
  }
  const { error } = await db.from('leads').insert({
    name: String(name).trim(),
    email: email.toLowerCase(),
    source: source || 'free-guide',
  });
  if (error) {
    console.error('[lead]', error.message);
    return res.status(500).json({ ok: false, error: 'Lead save nahi hua' });
  }
  return res.json({ ok: true, message: 'Lead saved' });
});

// ---------- email (admin only) ----------
// Body: { to, subject, html, text? }
// Headers: x-admin-key: <ADMIN_KEY>
app.post('/api/email', requireAdmin, async (req, res) => {
  const { to, subject, html, text } = req.body || {};
  if (!to || !EMAIL_RE.test(to)) {
    return res.status(400).json({ ok: false, error: 'Valid `to` email chahiye' });
  }
  if (!subject || !html) {
    return res.status(400).json({ ok: false, error: 'subject aur html chahiye' });
  }
  try {
    const result = await sendEmail({ to, subject, html, text });
    const db = getDb();
    try {
      if (db) {
        await db.from('email_log').insert({
          to_email: to, subject, template: 'custom', status: 'sent', resend_id: result.id || null,
        });
      }
    } catch (e) { console.error('[email log]', e.message); }
    return res.json({ ok: true, id: result.id });
  } catch (e) {
    console.error('[email]', e.message);
    const db = getDb();
    try {
      if (db) {
        await db.from('email_log').insert({
          to_email: to, subject, template: 'custom', status: 'failed', error: e.message,
        });
      }
    } catch (_) { /* ignore */ }
    return res.status(503).json({ ok: false, error: e.message });
  }
});

// ---------- admin stats (admin only) ----------
// Headers: x-admin-key: <ADMIN_KEY>
// Returns: active subscribers, MRR (₹50 x active), total revenue, leads, orders.
app.get('/api/stats', requireAdmin, async (req, res) => {
  const db = getDb();
  if (!db) {
    return res.status(503).json({ ok: false, error: 'Database configure nahi hai (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)' });
  }
  try {
    const [{ data: subs, error: e1 }, { data: orders, error: e2 }, { data: leads, error: e3 }] =
      await Promise.all([
        db.from('subscriptions').select('status'),
        db.from('orders').select('amount, status'),
        db.from('leads').select('id'),
      ]);
    if (e1 || e2 || e3) throw new Error((e1 || e2 || e3).message);
    const activeSubs = subs.filter((s) => s.status === 'active' || s.status === 'authenticated').length;
    const totalRevenuePaise = orders
      .filter((o) => o.status === 'captured')
      .reduce((sum, o) => sum + (o.amount || 0), 0);
    return res.json({
      ok: true,
      active_subscribers: activeSubs,
      mrr_inr: activeSubs * 50,
      total_revenue_inr: Math.round(totalRevenuePaise / 100),
      total_orders: orders.length,
      total_leads: leads.length,
    });
  } catch (e) {
    console.error('[stats]', e.message);
    return res.status(500).json({ ok: false, error: 'Stats nahi nikle' });
  }
});

// ---------- start ----------
if (require.main === module) {
  app.listen(config.PORT, () => {
    console.log(`Smart Creator API chal rahi hai: http://localhost:${config.PORT}`);
    console.log(`Health: http://localhost:${config.PORT}/api/health`);
  });
}

module.exports = app;
