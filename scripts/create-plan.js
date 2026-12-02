// One-time kaam: Razorpay me ₹50/month wala plan banao.
// Chalao:  cp .env.example .env   (keys bharke)  phir  npm run create-plan
// Plan ID milega — use .env me RAZORPAY_PLAN_ID=... karke daalo.
// Trial plan me nahi hota — subscription banate waqt start_at se 30 din
// free trial lagta hai (lib/razorpay.js dekho).
require('dotenv').config();
const { getRazorpay, createPlan } = require('../lib/razorpay');

(async () => {
  const rzp = getRazorpay();
  if (!rzp) {
    console.error(
      'Pehle .env me RAZORPAY_KEY_ID aur RAZORPAY_KEY_SECRET daalo ' +
      '(Razorpay dashboard → Settings → API Keys), phir dobara chalao.'
    );
    process.exit(1);
  }
  try {
    const plan = await createPlan(rzp);
    console.log('Plan ban gaya!');
    console.log('Plan ID:', plan.id);
    console.log('Ise .env me daalo: RAZORPAY_PLAN_ID=' + plan.id);
  } catch (e) {
    console.error('Plan nahi bana:', e.error && e.error.description ? e.error.description : e.message);
    process.exit(1);
  }
})();
