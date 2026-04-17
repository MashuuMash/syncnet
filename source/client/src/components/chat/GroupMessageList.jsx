import { useEffect, useRef } from 'react';
import GroupMessageBubble from './GroupMessageBubble';

export default function GroupMessageList({ 
  messages, 
  currentUserId, 
  groupMembers, 
  onDeleteMessage, 
  onReactMessage, 
  partnerTyping,
  typingUsers
}) 
{
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const groupMessagesByDate = () => {
    const groups = {};
    (messages || []).forEach(msg => {
      if (!msg || !msg.createdAt) return; 
      const date = new Date(msg.createdAt).toLocaleDateString();
      if (!groups[date]) groups[date] = [];
      groups[date].push(msg);
    });
    return groups;
  };

  const groupedMessages = groupMessagesByDate();
  const today = new Date().toLocaleDateString();

  const getSender = (senderId) => {
    const defaultSender = { 
        _id: senderId?.toString() || 'unknown', 
        name: 'Unknown User', 
        avatar: `https://ui-avatars.com/api/?name=Unknown` 
    };

    if (!senderId) return defaultSender;

    const idStr = typeof senderId === 'object' ? senderId?._id?.toString() : senderId?.toString();
    
    const member = (groupMembers || []).find(m => m && m._id && m._id.toString() === idStr);

    if (member) {
      return {
        _id: member._id,
        name: member.name || 'Unknown User',
        avatar: member.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name || 'User')}&background=random`
      };
    }

    return defaultSender;
  };

  const getTypingNames = () => {
  return (typingUsers || [])
    .filter(id => id !== currentUserId)
    .map(id => {
      const member = (groupMembers || []).find(
        m => m._id.toString() === id.toString()
      );
      return member?.name || 'Someone';
    });
};

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {Object.entries(groupedMessages).map(([date, msgs]) => (
        <div key={date} className="space-y-4">
          <div className="flex justify-center">
            <span className="text-[10px] bg-gray-100 dark:bg-white/10 px-3 py-1 rounded-full text-gray-500 font-medium">
              {date === today ? 'Hôm nay' : date}
            </span>
          </div>
          
          {(msgs || []).filter(msg => msg && msg._id && msg.createdAt).map((msg, idx) => {
            const getId = (id) =>
              typeof id === 'object' ? id?._id?.toString() : id?.toString();

            const senderId = getId(msg?.senderId);
            const sender = getSender(senderId) || {
              _id: 'unknown',
              name: 'Unknown User',
              avatar: 'https://ui-avatars.com/api/?name=Unknown'
            };
            console.log("MESSAGE DEBUG:", {
              message: msg,
              senderId_raw: msg?.senderId,
              senderId_type: typeof msg?.senderId
            });
                        const prevSenderId = getId(msgs[idx - 1]?.senderId);
                        const isOwn = senderId === currentUserId?.toString();

                        const showAvatar =
                          !isOwn && (idx === 0 || prevSenderId !== senderId);
                        return (
                          <GroupMessageBubble
                            key={msg._id}
                            message={msg}
                            isOwn={msg.senderId === currentUserId?.toString() || (typeof msg.senderId === 'object' && msg.senderId._id === currentUserId)}
                            sender={
                sender || {
                  name: 'Unknown User',
                  avatar: 'https://ui-avatars.com/api/?name=Unknown'
                }
              }
                showAvatar={showAvatar}
                onDelete={onDeleteMessage}
                onReact={onReactMessage}
                currentUserId={currentUserId}
              />
            );
          })}
        </div>
      ))}
      
      {/* Typing Indicator - using partnerTyping */}
      {partnerTyping && (
        <div className="flex justify-start">
          <div className="bg-gray-100 dark:bg-white/10 px-4 py-3 rounded-2xl rounded-tl-none border dark:border-white/5 text-[11px] text-gray-400 italic font-medium flex items-center gap-2">
            <div className="flex gap-1">
              <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce"></span>
              <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce delay-75"></span>
              <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce delay-150"></span>
            </div>
            {(() => {
              const names = getTypingNames();
              if (names.length === 0) return "Someone is typing...";
              if (names.length === 1) return `${names[0]} is typing...`;
              return `${names.join(', ')} are typing...`;
            })()}
          </div>
        </div>
      )}
      
      <div ref={messagesEndRef} />
    </div>
  );
}