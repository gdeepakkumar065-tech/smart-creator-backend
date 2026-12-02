// Email bhejna — Resend (free tier: 100 mail/day, 3,000/month).
// Brevo bhi chalega (free 300/day) — bas lib badalni hogi, route wahi rahega.
// Key na ho to client null — server phir bhi chalta hai, email route 503 dega.
const { Resend } = require('resend');
const config = require('./config');

let client = null;

if (config.RESEND_API_KEY) {
  client = new Resend(config.RESEND_API_KEY);
} else {
  console.warn(
    '[email] RESEND_API_KEY nahi hai — email route 503 dega. ' +
    'resend.com se free API key lekar .env me daalo (DEPLOY.md dekho).'
  );
}

function isEmailConfigured() {
  return !!client;
}

async function sendEmail({ to, subject, html, text }) {
  if (!client) {
    throw new Error('RESEND_API_KEY configure nahi hai');
  }
  const { data, error } = await client.emails.send({
    from: config.EMAIL_FROM,
    to,
    subject,
    html,
    text,
  });
  if (error) {
    throw new Error(error.message || 'Resend error');
  }
  return data; // { id }
}

module.exports = { sendEmail, isEmailConfigured };
