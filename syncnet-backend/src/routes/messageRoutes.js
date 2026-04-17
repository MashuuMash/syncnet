const express = require('express');
const { 
  getMessages, 
  getGroupMessages, 
  sendMessage, 
  getConversations,
  getArchivedConversations,
  deleteForMe,
  deleteForEveryone,
  toggleReaction,
  getDashboardActivity
} = require('../controllers/messageController');

const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.route('/').post(protect, sendMessage);
router.get('/archived-conversations', protect, getArchivedConversations);
router.route('/conversations').get(protect, getConversations);
router.route('/group/:groupId').get(protect, getGroupMessages);
router.get('/dashboard/activity',  protect, getDashboardActivity);
router.route('/:userId').get(protect, getMessages);

router.delete('/:messageId/me', protect, deleteForMe);
router.delete('/:messageId/all', protect, deleteForEveryone);

router.put('/:messageId/reaction', protect, toggleReaction);

module.exports = router;
