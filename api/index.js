// Vercel serverless entry — Express app ko function ki tarah chalao.
// Local run ke liye iski zaroorat nahi (npm run dev seedha server.js chalata hai).
const app = require('../server');

module.exports = (req, res) => app(req, res);
