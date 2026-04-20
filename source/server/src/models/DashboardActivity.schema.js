const mongoose = require('mongoose');

const dashboardActivitySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, 
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, 
  type: { type: String, enum: ['message', 'call'], default: 'message' },
  messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
}, {
  timestamps: true
});

module.exports = mongoose.model('DashboardActivity', dashboardActivitySchema);