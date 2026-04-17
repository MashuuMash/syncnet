// controllers/groupController.js
const Group = require('../models/Group.schema');


// CREATE GROUP
const createGroup = async (req, res) => {
    try {
        const { name, members } = req.body;

        if (!name || !members || members.length === 0) {
            return res.status(400).json({ message: 'Must provide name and members' });
        }

        const groupMembers = members.includes(req.user._id.toString())
            ? members
            : [...members, req.user._id];

        const group = await Group.create({
    name,
    avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`,
    admin: req.user._id,
    members: groupMembers
});

        // REALTIME
        if (req.io) {
            groupMembers.forEach(userId => {
                req.io.to(userId.toString()).emit('group_added', group);
            });
        }

        res.status(201).json(group);

    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};


// GET MY GROUPS
const getMyGroups = async (req, res) => {
    try {
        const groups = await Group.find({
            members: { $in: [req.user._id] }
        });

        res.json(groups);

    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};


// GET MEMBERS
const getGroupMembers = async (req, res) => {
    try {
        const group = await Group.findById(req.params.id)
            .populate('members', 'name avatar isOnline');

        if (!group) return res.status(404).json({ message: 'Group not found' });

        //res.json(group.members.filter(Boolean));
        const validMembers = group.members
            .filter(m => m != null)  // bỏ null/undefined
            .map(m => ({
                _id: m._id,
                name: m.name || 'Unknown User',
                avatar:
  m.avatar ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(m.name || 'User')}`,
                isOnline: m.isOnline || false
            }));
        res.json(validMembers);
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};


// ADD MEMBERS (ADMIN ONLY)
const addGroupMembers = async (req, res) => {
    try {
        const { members } = req.body;
        const groupId = req.params.id;

        if (!members || members.length === 0) {
            return res.status(400).json({ message: 'No members provided' });
        }

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        if (group.admin.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only admin can add members' });
        }

        group.members = [...new Set([...group.members, ...members])];
        await group.save();

        const populated = await group.populate('members', 'name avatar isOnline');

        // REALTIME
        if (req.io) {
            members.forEach(userId => {
                req.io.to(userId.toString()).emit('group_added', group);
            });

            req.io.to(groupId).emit('group_updated', populated);
        }

        res.json(populated.members);

    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};


// REMOVE MEMBER (ADMIN ONLY)
const removeGroupMember = async (req, res) => {
    try {
        const { groupId, userId } = req.params;

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        if (group.admin.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only admin can remove members' });
        }

        group.members = group.members.filter(
            m => m.toString() !== userId
        );

        await group.save();

        // REALTIME
        if (req.io) {
            req.io.to(userId.toString()).emit('group_removed', { groupId });
            req.io.to(groupId.toString()).emit('group_updated', group);
        }

        res.json({ success: true });

    } catch (err) {
        res.status(500).json({ message: 'Error removing member' });
    }
};


// LEAVE GROUP
const leaveGroup = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        group.members = group.members.filter(
            m => m.toString() !== req.user._id.toString()
        );

        // if admin leaves → assign new admin
        if (group.admin.toString() === req.user._id.toString()) {
            group.admin = group.members[0] || null;
        }

        await group.save();

        if (req.io) {
            req.io.to(req.user._id.toString()).emit('group_removed', { groupId });
            req.io.to(groupId).emit('group_updated', group);
        }

        res.json({ message: 'Left group' });

    } catch (err) {
        res.status(500).json({ message: 'Error leaving group' });
    }
};


// DELETE GROUP
const deleteGroup = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        if (group.admin.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only admin can delete' });
        }

        await group.deleteOne();

        if (req.io) {
            req.io.to(groupId).emit('group_deleted', { groupId });
        }

        res.json({ message: 'Group deleted' });

    } catch (err) {
        res.status(500).json({ message: 'Error deleting group' });
    }
};


// UPDATE GROUP
const updateGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { name, avatar } = req.body;

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: 'Group not found' });

        if (group.admin.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only admin can update' });
        }

        if (name) group.name = name;
        if (avatar) group.avatar = avatar;

        await group.save();

        if (req.io) {
            req.io.to(groupId).emit('group_updated', group);
        }

        res.json(group);

    } catch (err) {
        res.status(500).json({ message: 'Error updating group' });
    }
};


module.exports = {
    createGroup,
    getMyGroups,
    getGroupMembers,
    addGroupMembers,
    removeGroupMember,
    leaveGroup,
    deleteGroup,
    updateGroup
};