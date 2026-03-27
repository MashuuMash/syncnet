const express = require('express');
const { getMessages, getGroupMessages, sendMessage, getConversations } = require('../controllers/messageController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.route('/').post(protect, sendMessage);
router.route('/conversations').get(protect, getConversations);
router.route('/group/:groupId').get(protect, getGroupMessages);
router.route('/:userId').get(protect, getMessages);

module.exports = router;
