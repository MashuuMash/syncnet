const Message = require('../models/Message.schema');

// @desc    Get messages between logged in user and target user
// @route   GET /api/messages/:userId
// @access  Private
const getMessages = async (req, res) => {
    try {
        const user = await require('../models/User.schema').findById(req.user._id);
        const clearedChat = user.clearedChats.find(c => c.targetId === req.params.userId.toString());
        const clearedAt = clearedChat ? clearedChat.clearedAt : new Date(0);

        const messages = await Message.find({
            createdAt: { $gte: clearedAt },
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
        const user = await require('../models/User.schema').findById(req.user._id);
        const clearedChat = user.clearedChats.find(c => c.targetId === req.params.groupId.toString());
        const clearedAt = clearedChat ? clearedChat.clearedAt : new Date(0);

        const messages = await Message.find({ 
            groupId: req.params.groupId,
            createdAt: { $gte: clearedAt }
        })
            .populate('senderId', 'name avatar')
            .sort({ createdAt: 1 });
        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: 'Server error fetching group messages' });
    }
};

// @desc    Get latest interaction mapping for sorting
// @route   GET /api/messages/conversations
// @access  Private
const getConversations = async (req, res) => {
    try {
        const user = await require('../models/User.schema').findById(req.user._id);
        const clearedMap = {};
        user.clearedChats.forEach(c => {
            clearedMap[c.targetId] = c.clearedAt.getTime();
        });

        const messages = await Message.find({
            $or: [{senderId: req.user._id}, {receiverId: req.user._id}]
        }).sort({createdAt: -1});

        const convMap = {};
        messages.forEach(m => {
            const otherId = m.groupId ? m.groupId.toString() : 
                (m.senderId.toString() === req.user._id.toString() ? (m.receiverId ? m.receiverId.toString() : null) : m.senderId.toString());
            
            if (otherId && !convMap[otherId]) {
                const msgTime = new Date(m.createdAt).getTime();
                const clearTime = clearedMap[otherId] || 0;
                
                // Only consider this conversation active if the latest msg is after the unhide/clear date
                if (msgTime >= clearTime) {
                    convMap[otherId] = m.createdAt;
                }
            }
        });

        res.json(convMap);
    } catch (error) {
        res.status(500).json({ message: 'Server error mapping conversations' });
    }
}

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

        if (receiverId) {
            // Xác minh người nhận có nằm trong list bạn bè không (chặn spam)
            const senderInfo = await require('../models/User.schema').findById(req.user._id);
            if (!senderInfo.friends.includes(receiverId)) {
                return res.status(403).json({ message: "Chỉ bạn bè mới có thể gửi tin nhắn cho nhau" });
            }
        }

        let message = await Message.create({
            senderId: req.user._id,
            receiverId,
            groupId,
            content,
            image
        });

        // Ensure we load sender details before broadcasting it
        message = await message.populate('senderId', 'name avatar');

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

module.exports = { getMessages, getGroupMessages, sendMessage, getConversations };
