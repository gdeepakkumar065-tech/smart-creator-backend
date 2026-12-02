// Saari settings ek jagah — .env se aati hain.
// Koi bhi key yahan hardcode mat karo.
require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 3000,
  FRONTEND_URL: process.env.FRONTEND_URL || '*',

  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_PLAN_ID: process.env.RAZORPAY_PLAN_ID || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  SUPABASE_URL: process.env.SUPABASE_URL || '',
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',

  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  EMAIL_FROM: process.env.EMAIL_FROM || 'Smart Creator <onboarding@resend.dev>',

  ADMIN_KEY: process.env.ADMIN_KEY || '',
  OWNER_EMAIL: process.env.OWNER_EMAIL || '',
};
