// Supabase (Postgres) client.
// Keys na hon to client null rehta hai — server phir bhi chalta hai,
// bas DB wale routes saaf 503 dete hain ("configure nahi hai").
const { createClient } = require('@supabase/supabase-js');
const config = require('./config');

let client = null;

if (config.SUPABASE_URL && config.SUPABASE_SERVICE_ROLE_KEY) {
  client = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY);
} else {
  console.warn(
    '[db] Supabase configure nahi hai — DB wale routes 503 denge. ' +
    'SUPABASE_URL aur SUPABASE_SERVICE_ROLE_KEY .env me daalo (DEPLOY.md dekho).'
  );
}

function getDb() {
  return client;
}

module.exports = { getDb };
