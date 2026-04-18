import { useState, useEffect, useRef } from 'react';
import { Info, ArrowLeft } from 'lucide-react';
import GroupMessageList from './GroupMessageList';
import GroupMessageInput from './GroupMessageInput';
import GroupInfoSidebar from './GroupInfoSidebar';
import api from '../../lib/axios';
import { socketService } from '../../lib/socket';

export default function GroupChatContainer({ group, onGroupUpdate, onBack }) {
  const [messages, setMessages] = useState([]);
  const [groupMembers, setGroupMembers] = useState([]);
  const [showInfoSidebar, setShowInfoSidebar] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  if (!group || !group._id) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p>Loading group...</p>
      </div>
    );
  }
  const processedMessagesRef = useRef(new Set());
  const messagesEndRef = useRef(null);
  const selectedGroupRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const typingRef = useRef(false);

  useEffect(() => {
    selectedGroupRef.current = group;
  }, [group]);

  // Load messages and members
  useEffect(() => {
    if (!group?._id) return;
    
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [messagesRes, membersRes] = await Promise.all([
          api.get(`/messages/group/${group._id}`),
          api.get(`/groups/${group._id}/members`)
        ]);
        const cleanMessages = (messagesRes.data || []).filter(
          m => m && m._id && m.createdAt
        );

        setMessages(cleanMessages);
        const filteredMembers = (membersRes.data || []).filter(
  m => m && m._id
);

console.log("MEMBERS RAW FROM API:", membersRes.data);
console.log("MEMBERS AFTER FILTER:", filteredMembers);

setGroupMembers(filteredMembers);
        processedMessagesRef.current.clear();
      } catch (err) {
        console.error('Failed to load group data:', err);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, [group?._id]);

  // Auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Socket listeners - MATCHING Chat.jsx EXACTLY
  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket || !group?._id) return;

    // Join group room
    //socket.emit('join_room', group._id);
    socket.emit('join_room', group._id.toString());
    const handleReceiveMessage = (msg) => {
      if (!msg.groupId || msg.groupId.toString() !== group._id.toString()) return;

      if (!processedMessagesRef.current.has(msg._id)) {
        processedMessagesRef.current.add(msg._id);
        
        setMessages(prev => {
          if (prev.some(m => m._id === msg._id)) return prev;
          return [...prev, msg];
        });
      }
    };

    // Handle typing - SAME as Chat.jsx
    const handleTyping = ({ userId, groupId }) => {
      const currentGroup = selectedGroupRef.current;
      if (currentGroup && groupId === currentGroup._id && userId !== currentUser._id) {
        setPartnerTyping(true);
        // We update this for typing
        setTypingUsers(prev =>
          prev.includes(userId) ? prev : [...prev, userId]
        );
      }
    };

    const handleStopTyping = ({ userId, groupId }) => {
      const currentGroup = selectedGroupRef.current;
      if (currentGroup && groupId === currentGroup._id) {
        setPartnerTyping(false);

        setTypingUsers(prev =>
          prev.filter(id => id !== userId)
        );
      }
    };

    // Handle message deletions - SAME as Chat.jsx
    const handleMessageDeleted = ({ messageId, type, userId }) => {
      if (type === 'me' && userId === currentUser._id) {
        setMessages(prev => prev.filter(m => m._id !== messageId));
      } else if (type === 'all') {
        setMessages(prev => prev.map(m => 
          m._id === messageId 
            ? { ...m, isDeleted: true, content: null, fileUrl: null, fileType: 'text', fileName: null }
            : m
        ));
      }
    };

    // Handle reactions - SAME as Chat.jsx
    const handleReactionUpdate = (payload) => {
      setMessages(prev => prev.map(msg => 
        msg._id === payload.messageId 
          ? { ...msg, reactions: payload.reactions || [] } 
          : msg
      ));
    };

    // Register events - SAME event names as Chat.jsx
    socket.on('receive_message', handleReceiveMessage);
    socket.on('user_typing', handleTyping);
    socket.on('user_stop_typing', handleStopTyping);
    socket.on('message_deleted', handleMessageDeleted);
    socket.on('message_reaction', handleReactionUpdate);

    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('user_typing', handleTyping);
      socket.off('user_stop_typing', handleStopTyping);
      socket.off('message_deleted', handleMessageDeleted);
      socket.off('message_reaction', handleReactionUpdate);
      //socket.emit('leave_room', group._id);
      socket.emit('leave_room', group._id.toString());
    };
  }, [group?._id, currentUser._id]);

  // Handle typing - EXACTLY like Chat.jsx
  const handleTypingStart = () => {
    const socket = socketService.getSocket();
    if (!socket || !group?._id) return;
    
    if (!typingRef.current) {
      typingRef.current = true;
      socket.emit('typing', { groupId: group._id });
    }
    
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      typingRef.current = false;
      socket.emit('stop_typing', { groupId: group._id });
    }, 1000);
  };

  // Send message - EXACTLY like Chat.jsx
// Send message - FIXED file type detection
const handleSendMessage = async (content, files = []) => {
  const socket = socketService.getSocket();
  
  try {
    // Send text message
    if (content.trim()) {
      const payload = {
        content: content.trim(),
        groupId: group._id
      };
      
      const res = await api.post('/messages', payload);
      setMessages(prev => {
        if (prev.some(m => m._id === res.data._id)) return prev;
        return [...prev, res.data];
      });
      socket?.emit('send_message', res.data);
    }
    
    // Send files - FIXED: detect file type from original file
    if (files.length > 0) {
      const formData = new FormData();
      files.forEach(file => formData.append('files', file));
      
      const uploadRes = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      const uploadedFiles = uploadRes.data.files;
      
      for (let i = 0; i < uploadedFiles.length; i++) {
        const fileData = uploadedFiles[i];
        const originalFile = files[i]; // Get the original file to detect type
        
        // Detect file type from the ORIGINAL file object
        let fileType = 'file';
        if (originalFile.type.startsWith('image/')) fileType = 'image';
        else if (originalFile.type.startsWith('video/')) fileType = 'video';
        else if (originalFile.type.startsWith('audio/')) fileType = 'audio';
        
        console.log('Original file type:', originalFile.type, '-> Detected:', fileType);
        
        const payload = {
          content: '',
          messageType: fileType,
          fileUrl: fileData.url,
          fileType: fileType,  // Use detected fileType from original file
          fileName: fileData.fileName || originalFile.name,
          groupId: group._id
        };
        
        const res = await api.post('/messages', payload);
        
        setMessages(prev => {
          if (prev.some(m => m._id === res.data._id)) return prev;
          return [...prev, res.data];
        });
        socket?.emit('send_message', res.data);
      }
    }
  } catch (err) {
    console.error('Failed to send message:', err);
  }
};

  // Delete message - EXACTLY like Chat.jsx
  const handleDeleteMessage = async (messageId, deleteForEveryone = false) => {
    try {
      if (deleteForEveryone) {
        await api.delete(`/messages/${messageId}/all`);
        setMessages(prev => prev.map(m => 
          m._id === messageId 
            ? { ...m, isDeleted: true, content: null, fileUrl: null, fileType: 'text', fileName: null }
            : m
        ));
      } else {
        await api.delete(`/messages/${messageId}/me`);
        setMessages(prev => prev.filter(m => m._id !== messageId));
      }
    } catch (err) {
      console.error('Failed to delete message:', err);
      const res = await api.get(`/messages/group/${group._id}`);
      setMessages(res.data);
    }
  };

  // Handle reactions - EXACTLY like Chat.jsx
  const handleReaction = async (messageId, emoji) => {
    try {
      const res = await api.put(`/messages/${messageId}/reaction`, { emoji });
      
      setMessages(prev => prev.map(msg => 
        msg._id === messageId 
          ? { ...msg, reactions: res.data.reactions || [] } 
          : msg
      ));
    } catch (err) {
      console.error("Toggle reaction failed:", err);
    }
  };

  // Group management functions
  const handleAddMembers = async (memberIds) => {
    try {
      await api.post(`/groups/${group._id}/members`, { members: memberIds });
      const membersRes = await api.get(`/groups/${group._id}/members`);
      setGroupMembers(membersRes.data);
      onGroupUpdate?.({ ...group, members: membersRes.data });
    } catch (err) {
      console.error('Failed to add members:', err);
    }
  };

  const handleRemoveMember = async (memberId) => {
    try {
      await api.delete(`/groups/${group._id}/members/${memberId}`);
      const membersRes = await api.get(`/groups/${group._id}/members`);
      setGroupMembers(membersRes.data);
      onGroupUpdate?.({ ...group, members: membersRes.data });
    } catch (err) {
      console.error('Failed to remove member:', err);
    }
  };

  const handleRenameGroup = async (newName) => {
    try {
      await api.put(`/groups/${group._id}`, { name: newName });
      onGroupUpdate?.({ ...group, name: newName });
    } catch (err) {
      console.error('Failed to rename group:', err);
    }
  };

  const handleLeaveGroup = async () => {
    try {
      await api.post(`/groups/${group._id}/leave`);
      onBack?.();
    } catch (err) {
      console.error('Failed to leave group:', err);
    }
  };

  const handleDeleteGroup = async () => {
    try {
      await api.delete(`/groups/${group._id}`);
      onBack?.();
    } catch (err) {
      console.error('Failed to delete group:', err);
    }
  };

  if (isLoading && messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">Loading messages...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden bg-white dark:bg-transparent h-full">
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="p-4 border-b dark:border-white/10 flex justify-between items-center bg-white/50 dark:bg-black/20 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3">
            {onBack && (
              <button 
                onClick={onBack}
                className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors mr-1"
              >
                <ArrowLeft size={20} className="text-gray-600 dark:text-gray-400" />
              </button>
            )}
            <div className="relative">
              <img
                  src={
                      group?.avatar
                          ? group.avatar
                          : `https://ui-avatars.com/api/?name=${encodeURIComponent(group?.name || 'Group')}&background=6366f1&color=fff`
                  }
                  className="w-10 h-10 rounded-full object-cover"
                  alt={group?.name || 'Group'}
              />
            </div>
            <div>
              <h3 className="font-bold dark:text-white">{group?.name || 'Group'}</h3>
              <p className="text-[10px] text-gray-500">
                {(groupMembers || []).length} { (groupMembers || []).length === 1 ? 'member' : 'members'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => setShowInfoSidebar(!showInfoSidebar)}
              className={`p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors ${
                showInfoSidebar ? 'bg-primary/20 text-primary' : 'text-primary'
              }`}
            >
              <Info size={20} />
            </button>
          </div>
        </div>


{/* Messages Area */}
<div className="flex-1 overflow-y-auto">
  
  {groupMembers && groupMembers.length > 0 ? (
    <GroupMessageList
      messages={messages}
      currentUserId={currentUser._id}
      groupMembers={groupMembers}
      onDeleteMessage={handleDeleteMessage}
      onReactMessage={handleReaction}
      partnerTyping={partnerTyping}
      typingUsers={typingUsers}
    />
  ) : (
    <div className="flex items-center justify-center h-full text-gray-500">
      Loading members...
    </div>
  )}

  <div ref={messagesEndRef} />
</div>

        {/* Input Area */}
        <GroupMessageInput
          onSendMessage={handleSendMessage}
          onTyping={handleTypingStart}
          disabled={false}
        />
      </div>

      {/* Info Sidebar */}
      {showInfoSidebar && (
        <GroupInfoSidebar
          group={group}
          members={groupMembers}
          currentUserId={currentUser._id}
          onClose={() => setShowInfoSidebar(false)}
          onAddMembers={handleAddMembers}
          onRemoveMember={handleRemoveMember}
          onRenameGroup={handleRenameGroup}
          onLeaveGroup={handleLeaveGroup}
          onDeleteGroup={handleDeleteGroup}
        />
      )}
    </div>
  );
}