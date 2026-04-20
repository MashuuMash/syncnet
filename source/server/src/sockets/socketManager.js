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

        // Update user status only if they don't hide it
        if (!socket.user.hideOnlineStatus) {
            await User.findByIdAndUpdate(userId, { isOnline: true });
        }
        
        // Emit current state for connected user
        const onlineUsers = await User.find({ isOnline: true, hideOnlineStatus: false }).select('_id');

        socket.emit('online_users', onlineUsers.map(u => u._id.toString()));

        // Broadcast presence
        if (!socket.user.hideOnlineStatus) {
            io.emit('user_status_change', { userId: userId.toString(), isOnline: true });
        }
        socket.on('toggle_reaction', ({ messageId, emoji }) => {

        });
        // Join personal room for 1-1 targeted messages
        socket.join(userId.toString());
        // This block will help for group chatting
        socket.on('join_room', (roomId) => {
            const room = roomId.toString();
            socket.join(room);
            console.log(`User ${userId} joined room ${room}`);
        });

        socket.on('leave_room', (roomId) => {
            const room = roomId.toString();
            socket.leave(room);
            console.log(`User ${userId} left room ${room}`);
        });
        // If still error we will modify here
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
            
            // Wait 2 seconds (grace period) to handle page refresh or multi-tab usage
            setTimeout(async () => {
                try {
                    // Check if any sockets for this user still exist across the cluster
                    const activeSockets = await io.in(userId.toString()).fetchSockets();
                    
                    if (activeSockets.length === 0) {
                        await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: Date.now() });
                        
                        if (!socket.user.hideOnlineStatus) {
                            io.emit('user_status_change', { userId: userId.toString(), isOnline: false });
                        }
                        console.log(`User ${userId} is now officially Offline (all sockets closed)`);
                    } else {
                        console.log(`User ${userId} still has ${activeSockets.length} active socket(s). Keeping Online.`);
                    }
                } catch (err) {
                    console.error('Error in distributed presence check:', err);
                }
            }, 2000);
        });
        socket.on('send_message', (msg) => {
        const senderId = socket.user._id.toString();


        // For Dashboard
        try {
        const payload = {
            type: msg.messageType === 'call' ? 'call' : 'message',
            user: {
                _id: socket.user._id.toString(),
                name: socket.user.name || 'Unknown' 
            },
            message: {
                ...msg,
                senderId: {
                    _id: socket.user._id.toString(),
                    name: socket.user.name
                }
            } 
        };

        io.emit('dashboard_update', payload);
    } catch (err) {
        console.error('dashboard emit error:', err);
    }
        //


        if (msg.groupId) {
            // group chat
            socket.to(msg.groupId.toString()).emit('receive_message', msg);
        } else {
            // private chat
            const receiverId = msg.receiverId.toString();

            socket.to(receiverId).emit('receive_message', msg);
        }
        console.log("SOCKET SEND:", msg._id);
    });


        // ===== CALL SIGNALING =====

        socket.on('call:offer', ({ to, offer, isVideo }) => {
            socket.to(to).emit('call:incoming', {
                from: socket.user._id,
                fromName: socket.user.name,
                fromAvatar: socket.user.avatar,
                offer,
                isVideo
            });
        });

        // Receiver accept → gửi answer
        socket.on('call:answer', ({ to, answer }) => {
            socket.to(to).emit('call:answer', {
                answer
            });
        });

        // ICE candidate
        socket.on('call:ice', ({ to, candidate }) => {
            socket.to(to).emit('call:ice', {
                candidate
            });
        });

        // End call
        socket.on('call:end', ({ to, rejected }) => {
            socket.to(to).emit('call:end', { rejected });
        });
    });
};

module.exports = handleSockets;
