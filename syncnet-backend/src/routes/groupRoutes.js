const express = require('express');
const { createGroup, getMyGroups } = require('../controllers/groupController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.route('/').post(protect, createGroup).get(protect, getMyGroups);

module.exports = router;
