import { useState } from 'react';
import { Smile, X, Phone, Paperclip } from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';

export default function GroupMessageBubble({
  message,
  isOwn,
  sender = {}, 
  showAvatar,
  onDelete,
  onReact,
  currentUserId
}) {
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showDeleteOptions, setShowDeleteOptions] = useState(false);

  // SAFE SENDER - Cách an toàn nhất
  const safeSender = {
  name: sender?.name ?? 'Unknown User',
  avatar:
    sender?.avatar ??
    `https://ui-avatars.com/api/?name=${encodeURIComponent(sender?.name ?? 'User')}`
};

  const isDeleted = message?.isDeleted || false;

  const myReaction = message.reactions?.find(
    r => r.userId?.toString() === currentUserId?.toString()
  );

  const isImage = () =>
    message.fileType === 'image' || message.fileType?.startsWith('image/');

  const isVideo = () =>
    message.fileType === 'video' || message.fileType?.startsWith('video/');

  const isAudio = () =>
    message.fileType === 'audio' || message.fileType?.startsWith('audio/');

  const getUniqueReactions = () => {
    if (!message.reactions?.length) return [];
    const map = {};
    message.reactions.forEach(r => {
      if (!map[r.emoji]) {
        map[r.emoji] = { emoji: r.emoji, count: 0 };
      }
      map[r.emoji].count++;
    });
    return Object.values(map).slice(0, 3);
  };

  const uniqueReactions = getUniqueReactions();

  if (isDeleted) {
    return (
      <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
        <div className="bg-gray-100 dark:bg-white/5 px-4 py-2 rounded-2xl">
          <p className="text-xs italic text-gray-400">Message removed</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'} group relative mb-4`}>

      {/* Sender name */}
      {!isOwn && showAvatar && (
        <span className="text-[10px] text-gray-400 ml-10 mb-1">
          {safeSender.name}
        </span>
      )}

      {/* Message Row */}
      <div className={`flex items-end gap-2 max-w-[75%] ${isOwn ? 'flex-row-reverse' : ''}`}>

        {/* Avatar - AN TOÀN HOÀN TOÀN */}
        {!isOwn && showAvatar && (
          <img
            src={safeSender.avatar}
            className="w-8 h-8 rounded-full object-cover mb-1"
            alt={safeSender.name}
            onError={(e) => {
              e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(safeSender.name)}`;
            }}
          />
        )}

        {!isOwn && !showAvatar && <div className="w-8" />}

        {/* Bubble content - giữ nguyên phần còn lại của bạn */}
        <div className={`p-3 rounded-2xl shadow-sm ${
          isOwn
            ? 'bg-primary text-white rounded-tr-none'
            : 'bg-gray-100 dark:bg-white/10 dark:text-white rounded-tl-none border dark:border-white/5'
        }`}>

          {isImage() && message?.fileUrl && (
            <img
              src={message.fileUrl}
              className="rounded-xl mb-2 max-h-64 object-contain cursor-pointer"
              onClick={() => window.open(message.fileUrl, '_blank')}
              alt="attachment"
            />
          )}

          {isVideo() && (
            <video controls src={message.fileUrl} className="rounded-xl mb-2 max-h-64" />
          )}

          {isAudio() && (
            <audio controls src={message.fileUrl} className="mb-2 w-full" />
          )}

          {!isImage() && !isVideo() && !isAudio() && message.fileUrl && (
            <a
              href={message.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 underline flex items-center gap-1 text-sm"
            >
              <Paperclip size={14} /> {message.fileName || 'Download file'}
            </a>
          )}

          {message.messageType === 'call' && message.callData && (
            <div className="bg-blue-500/10 p-3 rounded-xl text-[11px] flex items-center gap-2">
              <Phone size={14} />
              <div>
                <p>{isOwn ? 'Cuộc gọi đi' : 'Cuộc gọi đến'}</p>
                <p className="opacity-50">
                  {message.callData.status === 'missed'
                    ? isOwn ? 'Không bắt máy' : 'Nhỡ'
                    : message.callData.status === 'rejected'
                    ? 'Từ chối'
                    : `${Math.floor((message.callData.duration || 0) / 60)}p ${(message.callData.duration || 0) % 60}s`}
                </p>
              </div>
            </div>
          )}

          {message?.content && (
            <p className="text-sm whitespace-pre-wrap break-words">
              {message.content}
            </p>
          )}

          {/* Timestamp */}
          <div className={`text-[9px] mt-1 flex justify-end gap-1 font-bold ${
            isOwn ? 'text-blue-100' : 'text-gray-400'
          }`}>
            {message?.createdAt && new Date(message.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            })}
            {isOwn && (
              <span className="opacity-50 uppercase">
                • {message.status}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Phần dưới này giữ nguyên như code cũ của bạn (actions, reactions, emoji picker, delete modal) */}
      {!isDeleted && (
        <div
          className={`
            flex items-center gap-2 mt-1 min-h-[28px]
            opacity-0 group-hover:opacity-100 transition
            ${isOwn ? 'justify-end mr-2' : 'ml-10'}
          `}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (myReaction) {
                onReact(message._id, myReaction.emoji);
              } else {
                setShowReactionPicker(!showReactionPicker);
              }
            }}
            className={`w-7 h-7 flex items-center justify-center rounded-full shadow border
              ${myReaction
                ? 'bg-gray-800 text-lg border-white/20'
                : 'bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 border dark:border-white/10'}
            `}
          >
            {myReaction ? myReaction.emoji : <Smile size={14} />}
          </button>

          {isOwn && (
            <button
              onClick={() => setShowDeleteOptions(true)}
              className="text-[10px] text-red-500 font-bold hover:underline"
            >
              Unsend
            </button>
          )}

          <button
            onClick={() => onDelete(message._id, false)}
            className="text-[10px] text-gray-400 font-bold hover:underline"
          >
            Delete
          </button>
        </div>
      )}

      {uniqueReactions.length > 0 && (
        <div className={`flex mt-1 ${isOwn ? 'justify-end mr-10' : 'ml-10'}`}>
          {uniqueReactions.map((react, idx) => (
            <div
              key={idx}
              onClick={() => {
                if (myReaction?.emoji === react.emoji) {
                  onReact(message._id, react.emoji);
                }
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 cursor-pointer"
            >
              <span>{react.emoji}</span>
              {react.count > 1 && <span className="text-xs">{react.count}</span>}
            </div>
          ))}
        </div>
      )}

      {showReactionPicker && (
        <div className="absolute z-50 mt-2">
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

      {showDeleteOptions && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50"
          onClick={() => setShowDeleteOptions(false)}
        >
          <div
            className="bg-white dark:bg-[#1f1f1f] rounded-xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => onDelete(message._id, false)}>
              Delete for me
            </button>
            {isOwn && (
              <button onClick={() => onDelete(message._id, true)}>
                Unsend
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}