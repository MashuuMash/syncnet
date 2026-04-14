// routes/groupRoutes.js
const express = require('express');
const {
    createGroup,
    getMyGroups,
    getGroupMembers,
    addGroupMembers,
    removeGroupMember,
    leaveGroup,
    deleteGroup,
    updateGroup
} = require('../controllers/groupController');

const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.route('/')
    .post(protect, createGroup)
    .get(protect, getMyGroups);

router.route('/:id/members')
    .get(protect, getGroupMembers)
    .post(protect, addGroupMembers);

router.delete('/:groupId/members/:userId', protect, removeGroupMember);

router.post('/:groupId/leave', protect, leaveGroup);

router.delete('/:groupId', protect, deleteGroup);

router.put('/:groupId', protect, updateGroup);

module.exports = router;