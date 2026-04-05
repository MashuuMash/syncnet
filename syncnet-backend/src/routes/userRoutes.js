const express = require('express');
const { getUsers, getMe, getFriends, getChatPartners, sendFriendRequest, acceptFriendRequest, rejectFriendRequest, clearChat, archiveChat, unfriend } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, getUsers);
router.get('/me', protect, getMe);
router.get('/friends', protect, getFriends);
router.get('/chat-all-partners', protect, getChatPartners);
router.post('/friend-request/:id', protect, sendFriendRequest);
router.post('/friend-accept/:id', protect, acceptFriendRequest);
router.post('/friend-reject/:id', protect, rejectFriendRequest);

router.post('/clear-chat/:id', protect, clearChat);
router.post('/archive/:id', protect, archiveChat);
router.post('/unfriend/:id', protect, unfriend);

module.exports = router;
