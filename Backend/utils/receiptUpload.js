const crypto = require('crypto');
const multer = require('multer');
const Receipt = require('../models/receipt');
const { Problem } = require('./helpers');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } }).single('receipt');

// Trust the file's own first bytes, not the name or type the browser sent
function realType(b) {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
    if (b.toString('latin1', 0, 5) === '%PDF-') return 'application/pdf';
    return null;
}

const hashOf = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

async function saveReceipt(file, userId) {
    const mime = file && realType(file.buffer);
    if (!mime) throw new Problem('Upload the receipt as a photo or PDF.');
    return Receipt.create({ user: userId, mime, data: file.buffer, hash: hashOf(file.buffer) });
}

module.exports = { upload, saveReceipt };
