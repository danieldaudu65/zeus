const dns = require('dns');
const mongoose = require('mongoose');

/*
 * Atlas addresses (mongodb+srv://) need a special DNS lookup. Some home and phone
 * networks refuse it, with "querySrv ECONNREFUSED". Then we ask Google and
 * Cloudflare DNS instead, for this program only, and try once more.
 */
const DNS_TROUBLE = /query(Srv|Txt) (ECONNREFUSED|ETIMEOUT|ESERVFAIL|EREFUSED)/;

module.exports = async function connect() {
    const uri = process.env.MONGODB_URI;
    try {
        return await mongoose.connect(uri);
    } catch (err) {
        if (!DNS_TROUBLE.test(err.message)) throw err;
        console.log('This network refused the MongoDB lookup. Trying Google DNS...');
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.disconnect();
        return mongoose.connect(uri);
    }
};
