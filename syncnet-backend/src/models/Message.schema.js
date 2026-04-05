const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    receiverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    },
    groupId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Group',
    },

    messageType: {
        type: String,
        enum: ['text', 'image', 'video', 'audio', 'file', 'call'],
        default: 'text',
        required: true
    },

    content: { type: String, default: '' },

    fileUrl: { type: String },
    fileType: {
        type: String,
        enum: ['image', 'video', 'audio', 'file'],
        default: null
    },
    fileName: { type: String },

    // CALL DATA - PHIÊN BẢN CHUẨN
    callData: {
        type: {
            type: String,
            enum: ['audio', 'video']
        },
        status: {
            type: String,
            enum: ['missed', 'rejected', 'ended', 'ongoing']
        },
        duration: {
            type: Number,
            default: 0
        }
    },

    status: {
        type: String,
        enum: ['sent', 'delivered', 'seen'],
        default: 'sent',
    },

    isDeleted: { type: Boolean, default: false },
    deletedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    reactions: [{
        userId: { 
            type: mongoose.Schema.Types.ObjectId, 
            ref: 'User', 
            required: true 
        },
        emoji: { type: String, required: true },
        createdAt: { type: Date, default: Date.now }
    }]
}, {
    timestamps: true,
});

module.exports = mongoose.model('Message', messageSchema);