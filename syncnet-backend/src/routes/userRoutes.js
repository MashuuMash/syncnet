const express = require('express');
const { getUsers, getMe, getFriends, sendFriendRequest, acceptFriendRequest, rejectFriendRequest, unfriendUser } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, getUsers);
router.get('/me', protect, getMe);
router.get('/friends', protect, getFriends);
router.post('/friend-request/:id', protect, sendFriendRequest);
router.post('/friend-accept/:id', protect, acceptFriendRequest);
router.post('/friend-reject/:id', protect, rejectFriendRequest);
router.post('/unfriend/:id', protect, unfriendUser);

module.exports = router;
