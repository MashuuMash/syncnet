const jwt = require('jsonwebtoken');
const User = require('../models/User.schema');

const handleSockets = (io) => {
    // Middleware to verify JWT token for socket connections
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token;
            if (!token) return next(new Error('Authentication error: No token provided'));

            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const user = await User.findById(decoded.id).select('-password');
            
            if (!user) return next(new Error('Authentication error: User not found'));

            socket.user = user;
            next();
        } catch (error) {
            next(new Error('Authentication error: Invalid token'));
        }
    });

    io.on('connection', async (socket) => {
        const userId = socket.user._id;
        console.log(`User connected: ${userId} (Socket: ${socket.id})`);

        // Update user status
        await User.findByIdAndUpdate(userId, { isOnline: true });
        
        // Broadcast presence
        socket.broadcast.emit('user_status_change', { userId, isOnline: true });

        // Join personal room for 1-1 targeted messages
        socket.join(userId.toString());

        // Join group rooms
        const groups = await require('../models/Group.schema').find({ members: { $in: [userId] } });
        groups.forEach(group => {
            socket.join(group._id.toString());
        });

        socket.on('typing', ({ receiverId, groupId }) => {
            if (groupId) {
                socket.to(groupId.toString()).emit('user_typing', { userId, groupId });
            } else if (receiverId) {
                socket.to(receiverId.toString()).emit('user_typing', { userId });
            }
        });

        socket.on('stop_typing', ({ receiverId, groupId }) => {
            if (groupId) {
                socket.to(groupId.toString()).emit('user_stop_typing', { userId, groupId });
            } else if (receiverId) {
                socket.to(receiverId.toString()).emit('user_stop_typing', { userId });
            }
        });

        socket.on('mark_seen', async ({ senderId }) => {
            await require('../models/Message.schema').updateMany(
                { senderId, receiverId: userId, status: { $ne: 'seen' } },
                { status: 'seen' }
            );
            socket.to(senderId.toString()).emit('messages_seen', { byUserId: userId });
        });

        socket.on('disconnect', async () => {
            console.log(`User disconnected: ${userId} (Socket: ${socket.id})`);
            await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: Date.now() });
            socket.broadcast.emit('user_status_change', { userId, isOnline: false });
        });
    });
};

module.exports = handleSockets;
