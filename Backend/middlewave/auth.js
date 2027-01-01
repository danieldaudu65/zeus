const jwt = require('jsonwebtoken');
const User = require('../models/user');

// The signed-in person, or null
async function whoIs(req) {
    let decoded;
    try {
        decoded = jwt.verify(req.cookies?.token || '', process.env.JWT_SECRET);
    } catch {
        return null;
    }
    const user = await User.findById(decoded.id);
    return user && user.active && user.tokenVersion === decoded.v ? user : null;
}

async function auth(req, res, next) {
    const user = await whoIs(req);
    if (!user) return res.status(401).json({ success: false, message: 'Please sign in.' });
    req.user = user;
    next();
}

const isAdmin = (user) => user.role === 'admin' || user.role === 'super_admin';

function adminOnly(req, res, next) {
    if (!isAdmin(req.user)) return res.status(403).json({ success: false, message: 'Admins only.' });
    next();
}

module.exports = { whoIs, auth, adminOnly, isAdmin };
