const User = require('../models/User.schema');
const bcrypt = require('bcryptjs');

const getUsers = async (req, res) => {
    try {
        const keyword = req.query.search
            ? {
                $or: [
                    { name: { $regex: req.query.search, $options: 'i' } },
                    { email: { $regex: req.query.search, $options: 'i' } },
                ],
            }
            : {};

        const users = await User.find({ ...keyword, _id: { $ne: req.user._id } }).select('-password');

        res.json(users);
    } catch (error) {
        res.status(500).json({ message: 'Server error fetching users' });
    }
};

const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('-password');
        res.json(user);
    } catch (e) { res.status(500).json({ message: "Server error" }); }
};

const sendFriendRequest = async (req, res) => {
    try {
        const { id } = req.params;

        if (id === req.user._id.toString()) {
            return res.status(400).json({ message: "Cannot add yourself" });
        }

        const targetUser = await User.findById(id);
        if (!targetUser) return res.status(404).json({ message: "User not found" });

        const reqs = targetUser.friendRequests || [];
        const frds = targetUser.friends || [];

        if (reqs.includes(req.user._id) || frds.includes(req.user._id)) {
            return res.status(200).json({ message: "Already requested or already friends" });
        }

        await User.findByIdAndUpdate(id, {
            $addToSet: { friendRequests: req.user._id }
        });

        if (req.io) {
            req.io.to(id).emit('friend_request_received', { from: req.user._id.toString() });
        }

        res.json({ message: "Friend request sent" });

    } catch (e) {
        res.status(500).json({ message: "Server error" });
    }
};

const acceptFriendRequest = async (req, res) => {
    try {
        const { id } = req.params;

        await User.findByIdAndUpdate(req.user._id, {
            $pull: { friendRequests: id },
            $addToSet: { friends: id }
        });

        await User.findByIdAndUpdate(id, {
            $addToSet: { friends: req.user._id }
        });

        if (req.io) {
            // Thông báo cho sender là đã được accept
            req.io.to(id).emit('friend_request_accepted', { from: req.user._id.toString() });

            // Đồng bộ trạng thái Online của hai người cho nhau ngay lập tức
            const me = await User.findById(req.user._id).select('isOnline hideOnlineStatus');
            const friend = await User.findById(id).select('isOnline hideOnlineStatus');

            // Gửi trạng thái của tôi cho friend (nếu tôi ko ẩn)
            if (!me.hideOnlineStatus) {
                req.io.to(id).emit('user_status_change', { userId: req.user._id.toString(), isOnline: me.isOnline });
            }
            // Gửi trạng thái của friend cho tôi (nếu friend ko ẩn)
            if (!friend.hideOnlineStatus) {
                req.io.to(req.user._id.toString()).emit('user_status_change', { userId: id.toString(), isOnline: friend.isOnline });
            }
        }

        res.json({ message: "Friend request accepted" });

    } catch (e) {
        res.status(500).json({ message: "Server error" });
    }
};

const rejectFriendRequest = async (req, res) => {
    try {
        const { id } = req.params;

        await User.findByIdAndUpdate(req.user._id, {
            $pull: { friendRequests: id }
        });

        res.json({ message: "Friend request rejected" });

    } catch (e) {
        res.status(500).json({ message: "Server error" });
    }
};

const getFriends = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).populate('friends', '-password');
        res.json(user.friends);
    } catch (e) {
        res.status(500).json({ message: "Server error" });
    }
};

const clearChat = async (req, res) => {
    try {
        const { id } = req.params;
        await User.findByIdAndUpdate(req.user._id, {
            $pull: { clearedChats: { targetId: id } }
        });
        await User.findByIdAndUpdate(req.user._id, {
            $push: { clearedChats: { targetId: id, clearedAt: Date.now() } }
        });
        res.json({ message: "Chat cleared successfully" });
    } catch (e) {
        res.status(500).json({ message: "Server error" });
    }
};

const archiveChat = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findById(req.user._id);

        const isArchived = user.archivedChats.includes(id);

        if (isArchived) {
            await User.findByIdAndUpdate(req.user._id, { $pull: { archivedChats: id } });
        } else {
            await User.findByIdAndUpdate(req.user._id, { $addToSet: { archivedChats: id } });
        }

        res.json({ message: isArchived ? "Unarchived" : "Archived" });
    } catch (e) {
        res.status(500).json({ message: "Server error" });
    }
};

const unfriend = async (req, res) => {
    try {
        const { id } = req.params;
        const myId = req.user._id;

        await User.findByIdAndUpdate(myId, { $pull: { friends: id } });
        await User.findByIdAndUpdate(id, { $pull: { friends: myId } });

        res.json({ message: "Unfriended successfully" });
    } catch (e) {
        res.status(500).json({ message: "Server error" });
    }
};

const getChatPartners = async (req, res) => {
    try {
        const myId = req.user._id;
        const Message = require('../models/Message.schema');

        const partnersSent = await Message.distinct('receiverId', { senderId: myId, receiverId: { $ne: null } });
        const partnersReceived = await Message.distinct('senderId', { receiverId: myId });

        const allPartnerIds = [...new Set([...partnersSent.map(id => id.toString()), ...partnersReceived.map(id => id.toString())])].filter(id => id !== myId.toString());

        const partners = await User.find({ _id: { $in: allPartnerIds } }).select('-password');
        res.json(partners);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: "Server error fetching partners" });
    }
};

const getUser = async (req, res) => {
    try {
        const targetUser = await User.findById(req.params.id).select('-password');
        if (!targetUser) return res.status(404).json({ message: 'User not found' });
        res.json(targetUser);
    } catch (e) {
        res.status(500).json({ message: 'Server error fetching user' });
    }
};

const updateProfile = async (req, res) => {
    try {
        const { name, avatar, bio, theme, password, oldPassword, hideOnlineStatus } = req.body;
        const updates = {};
        
        if (name && name.trim()) updates.name = name.trim();

        if (avatar !== undefined) {
            if (!avatar.startsWith('/uploads/')) {
                return res.status(400).json({ message: "Invalid avatar path" });
            }
            updates.avatar = avatar;
        }



        if (bio !== undefined) updates.bio = bio.trim();
        if (theme) updates.theme = theme;
        if (hideOnlineStatus !== undefined) {
            updates.hideOnlineStatus = hideOnlineStatus;
            if (hideOnlineStatus) {
                updates.isOnline = false;
                if (req.io) {
                    req.io.emit('user_status_change', { userId: req.user._id, isOnline: false });
                }
            } else {
                updates.isOnline = true; 
                if (req.io) {
                    req.io.emit('user_status_change', { userId: req.user._id, isOnline: true });
                }
            }
        }

        if (password && password.trim()) {
            if (!oldPassword) {
                return res.status(400).json({ message: "Vui lòng nhập mật khẩu cũ để xác thực." });
            }

            const currentUser = await User.findById(req.user._id).select('+password');
            const isMatch = await bcrypt.compare(oldPassword, currentUser.password);
            
            if (!isMatch) {
                return res.status(401).json({ message: "Mật khẩu cũ không chính xác." });
            }

            const salt = await bcrypt.genSalt(10);
            updates.password = await bcrypt.hash(password.trim(), salt);
        }
        
        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            { new: true, select: '-password' }
        );
        res.json(updatedUser);
    } catch (e) {
        console.error("Lỗi updateProfile:", e);
        res.status(500).json({ message: "Server error updating profile" });
    }
};

module.exports = {
    getUsers,
    getUser,
    getMe,
    getFriends,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    clearChat,
    archiveChat,
    unfriend,
    getChatPartners,
    updateProfile
};
