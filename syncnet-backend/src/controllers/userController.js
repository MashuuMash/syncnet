const User = require('../models/User.schema');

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
        // Lấy tất cả trừ Current User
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
    } catch(e) { res.status(500).json({ message: "Server error" }); }
}

const sendFriendRequest = async (req, res) => {
    try {
        const { id } = req.params;
        if (id === req.user._id.toString()) return res.status(400).json({ message: "Cannot add yourself" });

        const targetUser = await User.findById(id);
        if (!targetUser) return res.status(404).json({ message: "User not found" });

        const reqs = targetUser.friendRequests || [];
        const frds = targetUser.friends || [];

        if (reqs.includes(req.user._id)) {
            return res.status(400).json({ message: "Request already sent" });
        }
        if (frds.includes(req.user._id)) {
            return res.status(400).json({ message: "Already friends" });
        }

        // Dùng update trực tiếp thay vì Save để né lỗi Validation required password
        await User.findByIdAndUpdate(id, { $addToSet: { friendRequests: req.user._id } });

        if (req.io) {
            req.io.to(id).emit('friend_request_received', { from: req.user._id });
        }
        res.json({ message: "Friend request sent" });
    } catch (e) { res.status(500).json({ message: "Server error" }); }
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
            req.io.to(id).emit('friend_request_accepted', { from: req.user._id });
        }
        res.json({ message: "Friend request accepted" });
    } catch (e) { res.status(500).json({ message: "Server error" }); }
};

const rejectFriendRequest = async (req, res) => {
    try {
        const { id } = req.params;
        await User.findByIdAndUpdate(req.user._id, {
            $pull: { friendRequests: id }
        });

        res.json({ message: "Friend request rejected" });
    } catch (e) { res.status(500).json({ message: "Server error" }); }
};

const cancelFriendRequest = async (req, res) => {
    try {
        const { id } = req.params;
        await User.findByIdAndUpdate(id, {
            $pull: { friendRequests: req.user._id }
        });
        res.json({ message: "Friend request cancelled" });
    } catch (e) { res.status(500).json({ message: "Server error" }); }
};

const unfriendUser = async (req, res) => {
    try {
        const { id } = req.params;
        await User.findByIdAndUpdate(req.user._id, { $pull: { friends: id } });
        await User.findByIdAndUpdate(id, { $pull: { friends: req.user._id } });
        
        if (req.io) {
            req.io.to(id).emit('user_unfriended', { by: req.user._id });
        }
        res.json({ message: "Unfriended successfully" });
    } catch (e) { res.status(500).json({ message: "Server error" }); }
};

const getFriends = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).populate('friends', '-password');
        res.json(user.friends);
    } catch(e) { res.status(500).json({ message: "Server error" }); }
};

const toggleArchiveChat = async (req, res) => {
    try {
        const { targetId } = req.params;
        const user = await User.findById(req.user._id);
        
        let isArchived = false;
        if (user.archivedChats.includes(targetId)) {
            await User.findByIdAndUpdate(req.user._id, { $pull: { archivedChats: targetId } });
        } else {
            await User.findByIdAndUpdate(req.user._id, { $addToSet: { archivedChats: targetId } });
            isArchived = true;
        }
        res.json({ message: "Success", isArchived });
    } catch(e) { res.status(500).json({ message: "Server error" }); }
};

const clearChat = async (req, res) => {
    try {
        const { targetId } = req.params;
        const user = await User.findById(req.user._id);

        // Remove existing tracking for this targetId if it exists
        const updatedClearedChats = user.clearedChats.filter(c => c.targetId !== targetId);
        updatedClearedChats.push({ targetId, clearedAt: new Date() });

        await User.findByIdAndUpdate(req.user._id, { clearedChats: updatedClearedChats });
        res.json({ message: "Chat cleared successfully" });
    } catch(e) { res.status(500).json({ message: "Server error" }); }
};

module.exports = { getUsers, getMe, getFriends, sendFriendRequest, acceptFriendRequest, rejectFriendRequest, cancelFriendRequest, unfriendUser, toggleArchiveChat, clearChat };
