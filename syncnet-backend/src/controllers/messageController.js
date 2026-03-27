const Message = require('../models/Message.schema');

// @desc    Get messages between logged in user and target user
// @route   GET /api/messages/:userId
// @access  Private
const getMessages = async (req, res) => {
    try {
        const messages = await Message.find({
            $or: [
                { senderId: req.user._id, receiverId: req.params.userId },
                { senderId: req.params.userId, receiverId: req.user._id }
            ]
        }).sort({ createdAt: 1 });
        
        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: 'Server error fetching messages' });
    }
};

// @desc    Get messages for a specific group
// @route   GET /api/messages/group/:groupId
// @access  Private
const getGroupMessages = async (req, res) => {
    try {
        const messages = await Message.find({ groupId: req.params.groupId }).sort({ createdAt: 1 });
        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: 'Server error fetching group messages' });
    }
};

// @desc    Send a new message (1-1 or Group)
// @route   POST /api/messages
// @access  Private
const sendMessage = async (req, res) => {
    try {
        const { receiverId, groupId, content, image } = req.body;
        
        if (!receiverId && !groupId) {
            return res.status(400).json({ message: 'Please provide receiver or group' });
        }
        if (!content && !image) {
            return res.status(400).json({ message: 'Message cannot be empty' });
        }

        const message = await Message.create({
            senderId: req.user._id,
            receiverId,
            groupId,
            content,
            image
        });

        // Broadcast using socket tied to Express
        if (req.io) {
            if (groupId) {
                req.io.to(groupId.toString()).emit('receive_message', message);
            } else {
                req.io.to(receiverId.toString()).emit('receive_message', message);
            }
        }

        res.status(201).json(message);
    } catch (error) {
        console.error("Error saving message", error);
        res.status(500).json({ message: 'Server error sending message' });
    }
};

module.exports = { getMessages, getGroupMessages, sendMessage };
