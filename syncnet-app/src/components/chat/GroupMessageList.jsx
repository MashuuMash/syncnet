import { useEffect, useRef } from 'react';
import GroupMessageBubble from './GroupMessageBubble';

export default function GroupMessageList({ messages, currentUserId, groupMembers, onDeleteMessage, onReactMessage, typingUsers }) {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Group messages by date
  const groupMessagesByDate = () => {
    const groups = {};
    messages.forEach(msg => {
      const date = new Date(msg.createdAt).toLocaleDateString();
      if (!groups[date]) groups[date] = [];
      groups[date].push(msg);
    });
    return groups;
  };

  const groupedMessages = groupMessagesByDate();
  const today = new Date().toLocaleDateString();

  // Helper to find sender by ID
  const getSender = (senderId) => {
    // Handle both object and string senderId
    const id = typeof senderId === 'object' ? senderId._id : senderId;
    return groupMembers.find(m => m._id === id);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {Object.entries(groupedMessages).map(([date, msgs]) => (
        <div key={date} className="space-y-4">
          {/* Date separator */}
          <div className="flex justify-center">
            <span className="text-[10px] bg-gray-100 dark:bg-white/10 px-3 py-1 rounded-full text-gray-500 font-medium">
              {date === today ? 'Hôm nay' : date}
            </span>
          </div>
          
          {/* Messages for this date */}
          {msgs.map((msg, idx) => {
            const sender = getSender(msg.senderId);
            // Show avatar if:
            // 1. Not own message
            // 2. Either first message or previous message has different sender
            const showAvatar = !(msg.senderId === currentUserId || 
              (typeof msg.senderId === 'object' && msg.senderId._id === currentUserId)) && 
              (idx === 0 || msgs[idx - 1]?.senderId !== msg.senderId);
            
            return (
              <GroupMessageBubble
                key={msg._id}
                message={msg}
                isOwn={msg.senderId === currentUserId || (typeof msg.senderId === 'object' && msg.senderId._id === currentUserId)}
                sender={sender}
                showAvatar={showAvatar}
                onDelete={onDeleteMessage}
                onReact={onReactMessage}
              />
            );
          })}
        </div>
      ))}
      
      {/* Typing Indicator */}
      {typingUsers.length > 0 && (
        <div className="flex justify-start">
          <div className="bg-gray-100 dark:bg-white/10 px-4 py-3 rounded-2xl rounded-tl-none border dark:border-white/5 text-[11px] text-gray-400 italic font-medium flex items-center gap-2">
            <div className="flex gap-1">
              <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce"></span>
              <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce delay-75"></span>
              <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce delay-150"></span>
            </div>
            {typingUsers.map(u => u.userName).join(', ')} {typingUsers.length === 1 ? 'đang nhập...' : 'đang nhập...'}
          </div>
        </div>
      )}
      
      <div ref={messagesEndRef} />
    </div>
  );
}