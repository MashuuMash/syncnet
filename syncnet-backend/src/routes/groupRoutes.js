const express = require('express');
const { createGroup, getMyGroups, getGroupMembers, addGroupMembers } = require('../controllers/groupController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.route('/').post(protect, createGroup).get(protect, getMyGroups);
router.route('/:id/members').get(protect, getGroupMembers).post(protect, addGroupMembers);

module.exports = router;
