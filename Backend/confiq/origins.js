const base = ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:5174'];
const extra = (process.env.EXTRA_CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

module.exports = { allowedOrigins: [...new Set([...base, ...extra])] };
