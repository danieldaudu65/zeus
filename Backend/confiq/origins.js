// Websites that may send requests to this server. Add a new address here, without / at the end.
const live = ['https://zeusajor.name.ng', 'https://www.zeusajor.name.ng'];
const base = ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:5174'];
const extra = (process.env.EXTRA_CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

module.exports = { allowedOrigins: [...new Set([...live, ...base, ...extra])] };
