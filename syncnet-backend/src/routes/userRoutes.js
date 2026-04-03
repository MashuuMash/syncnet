const express = require('express');
const { getUsers, getMe, getFriends, sendFriendRequest, acceptFriendRequest, rejectFriendRequest, cancelFriendRequest, unfriendUser, toggleArchiveChat, clearChat } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, getUsers);
router.get('/me', protect, getMe);
router.get('/friends', protect, getFriends);
router.post('/friend-request/:id', protect, sendFriendRequest);
router.post('/friend-accept/:id', protect, acceptFriendRequest);
router.post('/friend-reject/:id', protect, rejectFriendRequest);
router.post('/cancel-request/:id', protect, cancelFriendRequest);
router.post('/unfriend/:id', protect, unfriendUser);
router.post('/archive/:targetId', protect, toggleArchiveChat);
router.post('/clear-chat/:targetId', protect, clearChat);

module.exports = router;
