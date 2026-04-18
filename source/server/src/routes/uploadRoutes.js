const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// CREATE FOLDER
const baseUploadDir = path.join(__dirname, '../../public/uploads');
const avatarsDir = path.join(baseUploadDir, 'avatars');
const messagesDir = path.join(baseUploadDir, 'messages');

// CREATE IF NOT EXISTS
[baseUploadDir, avatarsDir, messagesDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});


// STORAGE
const storage = multer.diskStorage({
    destination(req, file, cb) {
        if (req.query.type === 'avatar') {
            cb(null, avatarsDir);
        } else {
            cb(null, messagesDir);
        }
    },
    filename(req, file, cb) {
        cb(null, `${req.user._id}-${Date.now()}${path.extname(file.originalname)}`);
    }
});

// FILE TYPE CHECK
function checkFileType(file, cb) {
    const filetypes = /\.(jpg|jpeg|png|gif|webp|mp4|mp3|wav|webm|pdf|doc|docx)$/;
    const ext = filetypes.test(path.extname(file.originalname).toLowerCase());
    const allowedMimes = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'video/mp4',
        'audio/mpeg', 'audio/wav', 'audio/webm',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    const mime = file.mimetype.startsWith('image/') || allowedMimes.includes(file.mimetype);

    if (ext && mime) return cb(null, true);
    cb(new Error(`Invalid file type: ${file.mimetype}`));
}

const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (req, file, cb) => checkFileType(file, cb)
});

// UPLOAD
router.post('/', protect, upload.array('files', 10), (req, res) => {
    console.log("=== UPLOAD DEBUG ===");
    console.log("URL:", req.originalUrl);
    console.log("HEADERS:", req.headers['content-type']);
    console.log("FILES:", req.files);
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ message: "No files" });
    }

    const isAvatar = req.query.type === 'avatar';

    const files = req.files.map(file => ({
        url: isAvatar
            ? `/uploads/avatars/${file.filename}`
            : `/uploads/messages/${file.filename}`,
        fileType: file.mimetype,
        fileName: file.originalname
    }));

    res.json({ files });
});
router.use((err, req, res, next) => {
    console.error("UPLOAD ERROR:", err.message);
    res.status(400).json({ message: err.message });
});
module.exports = router;