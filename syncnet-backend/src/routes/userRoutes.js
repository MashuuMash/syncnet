const express = require('express');
const { getUsers, getUser, getMe, getFriends, getChatPartners, sendFriendRequest, acceptFriendRequest, rejectFriendRequest, clearChat, archiveChat, unfriend, updateProfile } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, getUsers);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.get('/friends', protect, getFriends);
router.get('/chat-all-partners', protect, getChatPartners);
router.post('/friend-request/:id', protect, sendFriendRequest);
router.post('/friend-accept/:id', protect, acceptFriendRequest);
router.post('/friend-reject/:id', protect, rejectFriendRequest);

router.post('/clear-chat/:id', protect, clearChat);
router.post('/archive/:id', protect, archiveChat);
router.post('/unfriend/:id', protect, unfriend);

// ID endpoint ở dưới cùng
router.get('/:id', protect, getUser);


module.exports = router;
