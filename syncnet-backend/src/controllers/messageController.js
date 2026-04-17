const Message = require('../models/Message.schema');
const mongoose = require('mongoose');
// GET 1-1

// GET 1-1
const getMessages = async (req, res) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.user._id);
        const otherUserId = new mongoose.Types.ObjectId(req.params.userId);

        const clearedEntry = req.user?.clearedChats?.find(c => c.targetId === req.params.userId);
        const clearedAt = clearedEntry ? clearedEntry.clearedAt : new Date(0);

        const messages = await Message.find({
            $or: [
                { senderId: userId, receiverId: otherUserId },
                { senderId: otherUserId, receiverId: userId }
            ],
            createdAt: { $gte: clearedAt },
            // Fix chắc chắn: loại bỏ tin nhắn mà user này đã delete for me
            deletedFor: { 
                $not: { $elemMatch: { $eq: userId } } 
            }
        }).sort({ createdAt: 1 });

        res.json(messages);
    } catch (err) {
        console.error("getMessages error:", err);
        res.status(500).json({ message: 'Server error fetching messages' });
    }
};

// GET GROUP
const getGroupMessages = async (req, res) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.user._id);
        const groupId = new mongoose.Types.ObjectId(req.params.groupId); // convert để an toàn

        const clearedEntry = req.user?.clearedChats?.find(c => c.targetId === req.params.groupId);
        const clearedAt = clearedEntry ? clearedEntry.clearedAt : new Date(0);

        const messages = await Message.find({
            groupId,
            createdAt: { $gte: clearedAt },
            deletedFor: { 
                $not: { $elemMatch: { $eq: userId } } 
            }
        })
        .populate('senderId', 'name avatar')
        .sort({ createdAt: 1 });

        res.json(messages);
    } catch (err) {
        console.error("getGroupMessages error:", err);
        res.status(500).json({ message: 'Server error fetching group messages' });
    }
};

// GET CONVERSATIONS (cũng sửa tương tự)
const getConversations = async (req, res) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.user._id);
        const Group = require('../models/Group.schema');

        // Lấy danh sách nhóm mà user là thành viên
        const userGroups = await Group.find({ members: userId }).select('_id');
        const groupIds = userGroups.map(g => g._id);

        const messages = await Message.find({
            $or: [
                { senderId: userId },
                { receiverId: userId },
                { groupId: { $in: groupIds } }
            ],
            deletedFor: { 
                $not: { $elemMatch: { $eq: userId } } 
            }
        }).sort({ createdAt: -1 });

        const clearedMap = {};
        if (req.user?.clearedChats) {
            req.user.clearedChats.forEach(c => clearedMap[c.targetId] = c.clearedAt);
        }

        const archivedIds = req.user.archivedChats || [];
        const map = {};
        messages.forEach(m => {
            const otherId = m.groupId
                ? m.groupId.toString()
                : (m.senderId.toString() === userId.toString()
                    ? m.receiverId?.toString()
                    : m.senderId?.toString());

            if (!otherId || archivedIds.includes(otherId.toString())) return;

            const clearedAt = clearedMap[otherId] || new Date(0);
            if (new Date(m.createdAt) < new Date(clearedAt)) return;

            if (!map[otherId]) {
                const isMe = m.senderId.toString() === userId.toString();
                let contentText = m.isDeleted ? "Tin nhắn đã bị xóa" : (m.fileUrl ? "[Tệp đính kèm]" : m.content || "");
                if (contentText.length > 30) contentText = contentText.substring(0, 30) + "...";
                
                map[otherId] = {
                    time: m.createdAt,
                    lastMessage: (isMe ? "Bạn: " : "") + contentText,
                    senderId: m.senderId.toString()
                };
            }
        });

        res.json(map);
    } catch (e) {
        console.error("getConversations ERROR:", e);
        res.status(500).json({ message: 'Error conversations' });
    }
};

const getArchivedConversations = async (req, res) => {
    try {
        const userId = new mongoose.Types.ObjectId(req.user._id);
        const archivedIds = req.user.archivedChats || [];

        if (archivedIds.length === 0) return res.json({});

        const messages = await Message.find({
            $or: [
                { senderId: userId, receiverId: { $in: archivedIds } },
                { receiverId: userId, senderId: { $in: archivedIds } },
                { groupId: { $in: archivedIds } }
            ]
        }).sort({ createdAt: -1 });

        const map = {};
        messages.forEach(m => {
            const otherId = m.groupId
                ? m.groupId.toString()
                : (m.senderId.toString() === userId.toString()
                    ? m.receiverId?.toString()
                    : m.senderId?.toString());

            if (!otherId || !archivedIds.includes(otherId)) return;

            if (!map[otherId]) {
                const isMe = m.senderId.toString() === userId.toString();
                let contentText = m.isDeleted ? "Tin nhắn đã bị xóa" : (m.fileUrl ? "[Tệp đính kèm]" : (m.content || ""));
                if (contentText.length > 30) contentText = contentText.substring(0, 30) + "...";

                map[otherId] = {
                    time: m.createdAt,
                    lastMessage: (isMe ? "Bạn: " : "") + contentText,
                    senderId: m.senderId.toString()
                };
            }
        });

        res.json(map);
    } catch (e) {
        res.status(500).json({ message: 'Error archived conversations' });
    }
};

// SEND MESSAGE
const sendMessage = async (req, res) => {
    try {
        const { receiverId, groupId, content, fileUrl, fileType, messageType, fileName } = req.body;

        if (!receiverId && !groupId) {
            return res.status(400).json({ message: 'Missing target' });
        }

        // BIỆN PHÁP BẢO VỆ: Chỉ cho phép chat 1-1 nếu là bạn bè
        if (receiverId) {
            const User = require('../models/User.schema');
            const currentUser = await User.findById(req.user._id);
            if (!currentUser.friends.includes(receiverId)) {
                return res.status(403).json({ message: "You are no longer friends. Message blocked." });
            }
        }

        if (!content && !fileUrl && !req.body.callData) {
            return res.status(400).json({ message: 'Empty message' });
        }

        if (req.body.callData) {
            const { type, status, duration, direction } = req.body.callData;
            if (!type || !status || duration === undefined || !direction) {
                return res.status(400).json({ message: 'Invalid callData' });
            }
        }

        let message = await Message.create({
            senderId: req.user._id,
            receiverId,
            groupId,
            content,
            fileUrl,
            fileType,
            fileName,
            messageType,
            callData: req.body.callData || null
        });

        message = await message.populate('senderId', 'name avatar');

        if (req.io) {
        if (groupId) {
            req.io.to(groupId.toString()).emit('receive_message', message);
        } 
        
        else {
            // Chỉ emit cho người nhận, KHÔNG emit lại cho người gửi (vì người gửi đã có từ API response)
            //req.io.to(receiverId.toString()).emit('receive_message', message);
            //req.io.to(req.user._id.toString()).emit('receive_message', message);
            // Không emit cho sender nữa
        }
        try {
        const payload = {
    type: message.messageType === 'call' ? 'call' : 'message',
    user: {
        _id: message.senderId._id.toString(), //  FIX DUY NHẤT CẦN
        name: message.senderId.name
    },
    message
};

        req.io.emit('dashboard_update', payload);
    } catch (err) {
        console.error('dashboard emit error:', err);
    }
        }
        // ===== ADD DASHBOARD ACTIVITY (NEW - SAFE) =====
try {
    const DashboardActivity = require('../models/DashboardActivity.schema');

    if (receiverId) {
        await DashboardActivity.create({
            userId: receiverId,
            actorId: req.user._id,
            type: message.messageType === 'call' ? 'call' : 'message',
            messageId: message._id
        });

        // giữ tối đa 3 activity
        const activities = await DashboardActivity.find({ userId: receiverId })
            .sort({ createdAt: -1 });

        if (activities.length > 3) {
            const remove = activities.slice(3);
            await DashboardActivity.deleteMany({
                _id: { $in: remove.map(a => a._id) }
            });
        }
    }
} catch (err) {
    console.error("DashboardActivity error:", err);
}
        res.status(201).json(message);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Send message failed' });
    }
};

const deleteForMe = async (req, res) => {
    try {
        const { messageId } = req.params;
        const userObjectId = new mongoose.Types.ObjectId(req.user._id);

        const message = await Message.findByIdAndUpdate(
            messageId,
            { $addToSet: { deletedFor: userObjectId } },
            { new: true, runValidators: true }
        );

        if (!message) {
            return res.status(404).json({ message: "Message not found" });
        }

        const payload = {
            messageId: message._id.toString(),
            type: 'me',
            userId: req.user._id.toString()
        };

        // Emit
        if (req.io) {
            if (message.groupId) {
                req.io.to(message.groupId.toString()).emit('message_deleted', payload);
            } else {
                // 1-1: emit cho cả hai người
                const room1 = message.senderId.toString();
                const room2 = message.receiverId.toString();
                req.io.to(room1).emit('message_deleted', payload);
                req.io.to(room2).emit('message_deleted', payload);
            }
        }

        res.json({ success: true, message: "Deleted for me" });
    } catch (err) {
        console.error("DeleteForMe error:", err);
        res.status(500).json({ message: "Error delete for me" });
    }
};

const deleteForEveryone = async (req, res) => {
    try {
        const { messageId } = req.params;

        const message = await Message.findById(messageId);
        if (!message) return res.status(404).json({ message: "Not found" });

        if (message.senderId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "Not allowed" });
        }

        // ===== UPDATE MESSAGE =====
        message.isDeleted = true;
        message.content = null;
        message.fileUrl = null;
        message.fileType = null;
        message.fileName = null;

        if (!message.senderId) {
            return res.status(500).json({ message: "Corrupted message: missing senderId" });
        }

        await message.save();

        // ===== BUILD ROOMS (SAFE) =====
        let rooms = [];

        if (message.groupId) {
            rooms.push(message.groupId.toString());
        } else {
            const safeToString = (id) => {
            try {
                if (!id) return null;
                if (typeof id === 'string') return id;
                if (id.toString) return id.toString();
                return null;
            } catch {
                return null;
            }
        };

        const senderRoom = safeToString(message.senderId);
        const receiverRoom = safeToString(message.receiverId);

        if (senderRoom) rooms.push(senderRoom);
        if (receiverRoom) rooms.push(receiverRoom);
        }

        // sanitize
        rooms = rooms.filter(r => typeof r === 'string' && r.length > 0);

        // ===== BUILD PAYLOAD (FIXED) =====
        const payload = {
            messageId: message._id.toString(), // FIX: canonical id
            type: 'all',
            userId: req.user._id.toString()
            // userId removed (not needed)
        };

        // ===== EMIT SOCKET =====
        if (req.io && rooms.length > 0) {
            rooms.forEach(r => {
                req.io.to(r).emit('message_deleted', payload);
            });
        }

        res.json({ message: "Deleted for everyone" });

    } catch (err) {
        console.error("deleteForEveryone ERROR:", err);
        res.status(500).json({ message: err.message || "Error delete for everyone" });
    }
};
// Thả / Bỏ reaction
const toggleReaction = async (req, res) => {
    try {
        const { messageId } = req.params;
        const { emoji } = req.body;           // ví dụ: "👍"
        const userId = new mongoose.Types.ObjectId(req.user._id);

        const message = await Message.findById(messageId);
        if (!message) return res.status(404).json({ message: "Message not found" });

        // Kiểm tra đã thả emoji này chưa
        const existing = message.reactions.findIndex(
            r => r.userId.toString() === userId.toString() && r.emoji === emoji
        );

        if (existing !== -1) {
            // Bỏ reaction
            message.reactions.splice(existing, 1);
        } else {
            // Thêm reaction (mỗi user chỉ 1 emoji cùng loại)
            // Nếu muốn cho phép nhiều emoji khác nhau → không xóa cái cũ
            // Xóa reaction cũ của user này (nếu muốn chỉ giữ 1 emoji/user)
            message.reactions = message.reactions.filter(
                r => r.userId.toString() !== userId.toString()
            );
            message.reactions.push({ userId, emoji });
        }

        await message.save();

        const payload = {
            messageId: message._id.toString(),
            reactions: message.reactions,
            userId: req.user._id.toString(),
            emoji
        };

        // Emit real-time
        if (req.io) {
            if (message.groupId) {
                req.io.to(message.groupId.toString()).emit('message_reaction', payload);
            } else {
                req.io.to(message.senderId.toString()).emit('message_reaction', payload);
                req.io.to(message.receiverId.toString()).emit('message_reaction', payload);
            }
        }

        res.json({ success: true, reactions: message.reactions });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Error toggling reaction" });
    }
};
const DashboardActivity = require('../models/DashboardActivity.schema');

const getDashboardActivity = async (req, res) => {
    try {
        const activities = await DashboardActivity.find({
            userId: req.user._id
        })
        .populate('actorId', 'name')
        .sort({ createdAt: -1 })
        .limit(3);

        const result = activities.map(a => ({
            id: a._id,
            user: a.actorId?.name || 'Someone',
            type: a.type,
            messageId: a.messageId
        }));

        res.json(result);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching activity' });
    }
};
module.exports = {
    getMessages,
    getGroupMessages,
    sendMessage,
    getConversations,
    getArchivedConversations,
    deleteForMe,
    deleteForEveryone,
    toggleReaction,
    getDashboardActivity
};