const Group = require('../models/Group.schema');
const Message = require('../models/Message.schema');

// @desc    Create a new group
// @route   POST /api/groups
// @access  Private
const createGroup = async (req, res) => {
    try {
        const { name, members } = req.body;
        // members usually comes as an array of user IDs
        if (!name || !members || members.length === 0) {
            return res.status(400).json({ message: 'Must provide name and members' });
        }
        
        // Ensure creator is in the group
        const groupMembers = members.includes(req.user.id) ? members : [...members, req.user.id];

        const group = await Group.create({
            name,
            admin: req.user._id,
            members: groupMembers
        });

        res.status(201).json(group);
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

// @desc    Get user's groups
// @route   GET /api/groups
// @access  Private
const getMyGroups = async (req, res) => {
    try {
        const groups = await Group.find({ members: { $in: [req.user._id] } });
        res.json(groups);
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

const getGroupMembers = async (req, res) => {
    try {
        const group = await Group.findById(req.params.id).populate('members', 'name avatar isOnline');
        if (!group) return res.status(404).json({ message: 'Không tìm thấy nhóm' });
        res.json(group.members);
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

const addGroupMembers = async (req, res) => {
    try {
        const { members } = req.body;
        if (!members || members.length === 0) {
            return res.status(400).json({ message: 'Cần ít nhất một thành viên' });
        }
        const group = await Group.findByIdAndUpdate(
            req.params.id,
            { $addToSet: { members: { $each: members } } },
            { new: true }
        ).populate('members', 'name avatar isOnline');
        if (!group) return res.status(404).json({ message: 'Không tìm thấy nhóm' });
        res.json(group.members);
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

module.exports = { createGroup, getMyGroups, getGroupMembers, addGroupMembers };
