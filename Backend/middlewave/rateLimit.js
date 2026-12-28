// Small in-memory limiter, same idea as blockhub. Resets when the server restarts.
module.exports = function rateLimit({ max = 10, windowMinutes = 15 } = {}) {
    const hits = new Map();
    const windowMs = windowMinutes * 60 * 1000;
    setInterval(() => {
        const now = Date.now();
        for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
    }, 5 * 60 * 1000).unref();

    return (req, res, next) => {
        const now = Date.now();
        let entry = hits.get(req.ip);
        if (!entry || entry.reset <= now) hits.set(req.ip, (entry = { count: 0, reset: now + windowMs }));
        entry.count += 1;
        if (entry.count > max) {
            const wait = Math.ceil((entry.reset - now) / 60000);
            return res.status(429).json({ success: false, message: `Too many attempts. Try again in ${wait} min.` });
        }
        next();
    };
};
