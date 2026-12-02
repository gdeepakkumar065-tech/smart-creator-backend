// Razorpay client + subscription helpers.
// Plan: ₹50/month. Free trial plan me nahi, subscription banate waqt
// `start_at` se milta hai — pehla charge trial khatam hone ke 30 din baad.
const Razorpay = require('razorpay');
const config = require('./config');

const TRIAL_DAYS = 30;
const AMOUNT_PAISE = 5000; // ₹50

let client = null;

if (config.RAZORPAY_KEY_ID && config.RAZORPAY_KEY_SECRET) {
  client = new Razorpay({
    key_id: config.RAZORPAY_KEY_ID,
    key_secret: config.RAZORPAY_KEY_SECRET,
  });
} else {
  console.warn(
    '[razorpay] Keys configure nahi hain — checkout 503 dega. ' +
    'RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET .env me daalo (DEPLOY.md dekho).'
  );
}

function getRazorpay() {
  return client;
}

// Ek baar ka kaam: ₹50/month wala plan banao (scripts/create-plan.js se).
async function createPlan(rzp) {
  const plan = await rzp.plans.create({
    period: 'monthly',
    interval: 1,
    item: {
      name: 'Smart Creator',
      amount: AMOUNT_PAISE,
      currency: 'INR',
      description:
        'Smart Creator — creator storefront, AutoDM, courses. ' +
        'Pehla mahina FREE (30-day trial subscription banate waqt lagta hai).',
    },
  });
  return plan;
}

// Subscription banao. Customer ko auth karne ke liye `short_url` milta hai —
// frontend uspe redirect karega. Pehla charge 30 din baad (free trial).
async function createSubscription(rzp, { planId, name, email, phone }) {
  const startAt = Math.floor(Date.now() / 1000) + TRIAL_DAYS * 24 * 60 * 60;
  const sub = await rzp.subscriptions.create({
    plan_id: planId,
    total_count: 120, // 10 saal monthly; customer kabhi bhi cancel kar sakta hai
    start_at: startAt,
    customer_notify: 1,
    notes: {
      product: 'Smart Creator',
      customer_name: name || '',
      customer_email: email || '',
      customer_phone: phone || '',
    },
  });
  return sub; // { id, short_url, status, ... }
}

module.exports = { getRazorpay, createPlan, createSubscription, TRIAL_DAYS };
