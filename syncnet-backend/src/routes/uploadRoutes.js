const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// TỰ TẠO FOLDER
const uploadDir = path.join(__dirname, '../../public/uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// STORAGE
const storage = multer.diskStorage({
    destination(req, file, cb) {
        cb(null, uploadDir);
    },
    filename(req, file, cb) {
        cb(null, `${req.user._id}-${Date.now()}${path.extname(file.originalname)}`);
    }
});

// FILE TYPE CHECK
function checkFileType(file, cb) {
    const filetypes = /jpg|jpeg|png|gif|webp|mp4|mp3|wav|webm|pdf|doc|docx/;
    const ext = filetypes.test(path.extname(file.originalname).toLowerCase());
    const allowedMimes = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'video/mp4',
        'audio/mpeg', 'audio/wav', 'audio/webm',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

    const mime = allowedMimes.includes(file.mimetype);

    if (ext && mime) return cb(null, true);
    cb(new Error(`Invalid file type: ${file.mimetype}`));
}

const upload = multer({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 },
    fileFilter: (req, file, cb) => checkFileType(file, cb)
});

// UPLOAD
router.post('/', protect, upload.array('files', 10), (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ message: "No files" });
    }

    //const baseUrl = process.env.BASE_URL || "http://localhost:3000";
    //const baseUrl = process.env.BASE_URL || "http://localhost";
    const files = req.files.map(file => ({
        url: `/uploads/${file.filename}`, 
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