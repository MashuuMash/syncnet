import { useState } from 'react';
import { MoreVertical, Trash2, X, Smile } from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';

export default function GroupMessageBubble({ message, isOwn, sender, showAvatar, onDelete, onReact }) {
  const [showMenu, setShowMenu] = useState(false);
  const [showDeleteOptions, setShowDeleteOptions] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);

  const isDeleted = message.isDeleted;
  const myReaction = message.reactions?.find(r => r.userId?.toString() === sender?._id?.toString());

  // Get reactions for display (top 3 unique emojis)
  const getDisplayedReactions = () => {
    if (!message.reactions || message.reactions.length === 0) return [];
    const uniqueEmojis = [];
    const seen = new Set();
    for (const r of message.reactions) {
      if (!seen.has(r.emoji) && uniqueEmojis.length < 3) {
        seen.add(r.emoji);
        uniqueEmojis.push(r);
      }
    }
    return uniqueEmojis;
  };

  const displayedReactions = getDisplayedReactions();

  if (isDeleted) {
    return (
      <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
        <div className="bg-gray-100 dark:bg-white/5 px-4 py-2 rounded-2xl">
          <p className="text-xs italic text-gray-400">Tin nhắn đã bị xóa</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} group relative`}>
      {/* Sender name for group chats (only show when avatar is shown) */}
      {!isOwn && showAvatar && sender && (
        <span className="text-[10px] text-gray-400 ml-10 mb-1">{sender.name}</span>
      )}
      
      <div className="flex items-end gap-2 max-w-[75%]">
        {/* Avatar - only show for others and when specified */}
        {!isOwn && showAvatar && sender && (
          <img 
            src={sender.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(sender.name)}&background=6366f1&color=fff`}
            className="w-8 h-8 rounded-full object-cover mb-1 cursor-pointer hover:opacity-80 transition"
            alt={sender.name}
          />
        )}
        
        {/* Spacer for alignment when no avatar */}
        {!isOwn && !showAvatar && <div className="w-8" />}
        
        <div className="relative">
          {/* Message bubble */}
          <div className={`p-3 rounded-2xl shadow-sm relative ${
            isOwn 
              ? 'bg-primary text-white rounded-tr-none' 
              : 'bg-gray-100 dark:bg-white/10 dark:text-white rounded-tl-none border dark:border-white/5'
          }`}>
            {/* File attachments */}
            {message.fileType?.startsWith('image') && (
              <img 
                src={message.fileUrl} 
                className="rounded-xl mb-2 max-h-64 object-contain cursor-pointer"
                onClick={() => window.open(message.fileUrl, '_blank')}
                alt="attachment"
              />
            )}
            
            {message.fileType?.startsWith('video') && (
              <video controls src={message.fileUrl} className="rounded-xl mb-2 max-h-64" />
            )}
            
            {message.fileType === 'audio' && (
              <audio controls src={message.fileUrl} className="mb-2" />
            )}
            
            {message.fileType === 'file' && (
              <a 
                href={message.fileUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-500 underline flex items-center gap-1 text-xs"
              >
                📎 {message.fileName}
              </a>
            )}
            
            {/* Call message type */}
            {message.messageType === 'call' && message.callData && (
              <div className="bg-blue-500/10 dark:bg-blue-500/20 p-3 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                </svg>
                <div>
                  <p>{isOwn ? 'Cuộc gọi đi' : 'Cuộc gọi đến'}</p>
                  <p className="opacity-50">
                    {message.callData.status === 'missed'
                      ? (isOwn ? 'Không bắt máy' : 'Nhỡ')
                      : message.callData.status === 'rejected'
                        ? 'Từ chối'
                        : `${Math.floor((message.callData.duration || 0) / 60)}p ${(message.callData.duration || 0) % 60}s`
                    }
                  </p>
                </div>
              </div>
            )}
            
            {/* Text content */}
            {message.content && (
              <p className="text-sm whitespace-pre-wrap break-words">
                {message.content}
              </p>
            )}
            
            {/* Timestamp */}
            <div className={`text-[9px] mt-1 flex items-center justify-end gap-1 font-bold ${
              isOwn ? 'text-blue-100' : 'text-gray-400'
            }`}>
              {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      </div>
      
      {/* Reactions row */}
      <div className="flex items-center gap-2 mt-1 ml-2 min-h-[32px]">
        {displayedReactions.length > 0 && (
          <div className="flex gap-1 bg-white dark:bg-gray-800 border dark:border-white/10 rounded-full px-1.5 py-0.5 shadow-sm cursor-pointer hover:scale-105 transition">
            {displayedReactions.map((react, idx) => {
              const count = message.reactions.filter(r => r.emoji === react.emoji).length;
              return (
                <div key={`${react.emoji}-${idx}`} className="flex items-center gap-1">
                  <span className="text-sm">{react.emoji}</span>
                  {count > 1 && <span className="text-[9px] font-bold text-gray-400">{count}</span>}
                </div>
              );
            })}
          </div>
        )}
        
        {/* Reaction button */}
        {!isDeleted && (
          <button 
            onClick={(e) => { 
              e.stopPropagation(); 
              setShowReactionPicker(!showReactionPicker);
              setShowMenu(false);
            }} 
            className={`opacity-0 group-hover:opacity-100 flex items-center justify-center w-7 h-7 rounded-xl shadow-sm border transition-all ${
              myReaction ? 'bg-gray-800 text-lg border-white/20' : 'bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-sm border dark:border-white/10'
            }`}
          >
            {myReaction ? myReaction.emoji : <Smile size={16} className="text-gray-400" />}
          </button>
        )}
        
        {/* Delete options */}
        {!message.isDeleted && (
          <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            {isOwn && (
              <button 
                onClick={() => setShowDeleteOptions(true)} 
                className="text-[9px] text-red-500 font-black uppercase tracking-tighter hover:underline"
              >
                Unsend
              </button>
            )}
            <button 
              onClick={() => onDelete(message._id, false)} 
              className="text-[9px] text-gray-400 font-black uppercase tracking-tighter hover:underline"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Reaction Picker */}
      {showReactionPicker && (
        <div className="absolute bottom-full left-0 z-[60] mb-2">
          <EmojiPicker 
            onEmojiClick={(emojiData) => {
              onReact(message._id, emojiData.emoji);
              setShowReactionPicker(false);
            }} 
            width={280} 
            height={350} 
            previewConfig={{ showPreview: false }} 
            skinTonesDisabled 
          />
        </div>
      )}

      {/* Delete Options Modal */}
      {showDeleteOptions && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50" onClick={() => setShowDeleteOptions(false)}>
          <div className="bg-white dark:bg-[#1f1f1f] rounded-xl p-4 max-w-sm mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold dark:text-white">Xóa tin nhắn</h3>
              <button onClick={() => setShowDeleteOptions(false)} className="text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => {
                  onDelete(message._id, false);
                  setShowDeleteOptions(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg dark:text-white"
              >
                Xóa với tôi
              </button>
              {isOwn && (
                <button
                  onClick={() => {
                    onDelete(message._id, true);
                    setShowDeleteOptions(false);
                  }}
                  className="w-full px-4 py-2 text-left text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg"
                >
                  Thu hồi tin nhắn
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}