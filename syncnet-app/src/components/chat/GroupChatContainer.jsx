import { useState, useEffect, useRef } from 'react';
import { Info } from 'lucide-react';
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
  
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const processedMessagesRef = useRef(new Set());
  const messagesEndRef = useRef(null);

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
        setMessages(messagesRes.data || []);
        setGroupMembers(membersRes.data || []);
        processedMessagesRef.current.clear();
      } catch (err) {
        console.error('Failed to load group data:', err);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, [group?._id]);

  // Auto scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Socket listeners
  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket || !group?._id) return;

    // Join group room
    socket.emit('join_room', group._id);

    // Handle incoming messages
    const handleReceiveMessage = (msg) => {
      // Only process messages for this group
      if (msg.groupId !== group._id) return;
      
      // Deduplicate messages
      if (processedMessagesRef.current.has(msg._id)) return;
      processedMessagesRef.current.add(msg._id);
      
      setMessages(prev => {
        if (prev.some(m => m._id === msg._id)) return prev;
        return [...prev, msg];
      });
      
      // Mark as seen if not sent by current user
      if (msg.senderId !== currentUser._id) {
        socket.emit('mark_group_seen', { groupId: group._id });
      }
    };

    // Handle typing indicators
    const handleTyping = ({ groupId, userId, userName }) => {
      if (groupId === group._id && userId !== currentUser._id) {
        setTypingUsers(prev => {
          if (prev.some(u => u.userId === userId)) return prev;
          return [...prev, { userId, userName }];
        });
        
        // Auto-remove after 1.5 seconds of no typing
        setTimeout(() => {
          setTypingUsers(prev => prev.filter(u => u.userId !== userId));
        }, 1500);
      }
    };

    const handleStopTyping = ({ groupId, userId }) => {
      if (groupId === group._id) {
        setTypingUsers(prev => prev.filter(u => u.userId !== userId));
      }
    };

    // Handle message deletions
    const handleMessageDeleted = ({ messageId, groupId, type }) => {
      if (groupId === group._id) {
        if (type === 'all') {
          setMessages(prev => prev.map(m => 
            m._id === messageId 
              ? { ...m, isDeleted: true, content: null, fileUrl: null, fileType: 'text', fileName: null }
              : m
          ));
        } else {
          setMessages(prev => prev.filter(m => m._id !== messageId));
        }
      }
    };

    // Handle reactions
    const handleReactionUpdate = (payload) => {
      if (payload.groupId === group._id) {
        setMessages(prev => prev.map(msg => 
          msg._id === payload.messageId 
            ? { ...msg, reactions: payload.reactions || [] } 
            : msg
        ));
      }
    };

    // Handle group updates (rename, member changes)
    const handleGroupUpdated = (updatedGroup) => {
      if (updatedGroup._id === group._id) {
        setGroupMembers(updatedGroup.members || []);
        onGroupUpdate?.(updatedGroup);
      }
    };

    // Register socket events
    socket.on('receive_message', handleReceiveMessage);
    socket.on('group_typing', handleTyping);
    socket.on('group_stop_typing', handleStopTyping);
    socket.on('group_message_deleted', handleMessageDeleted);
    socket.on('message_reaction', handleReactionUpdate);
    socket.on('group_updated', handleGroupUpdated);

    // Cleanup
    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('group_typing', handleTyping);
      socket.off('group_stop_typing', handleStopTyping);
      socket.off('group_message_deleted', handleMessageDeleted);
      socket.off('message_reaction', handleReactionUpdate);
      socket.off('group_updated', handleGroupUpdated);
      socket.emit('leave_room', group._id);
    };
  }, [group?._id, currentUser._id, onGroupUpdate]);

  // Send message with text and/or files
  const handleSendMessage = async (content, files = []) => {
    const socket = socketService.getSocket();
    
    try {
      // Send text message
      if (content.trim()) {
        const res = await api.post('/messages', {
          content: content.trim(),
          groupId: group._id
        });
        
        setMessages(prev => [...prev, res.data]);
        socket?.emit('send_message', res.data);
      }
      
      // Send files
      if (files.length > 0) {
        const formData = new FormData();
        files.forEach(file => formData.append('files', file));
        
        const uploadRes = await api.post('/upload', formData);
        
        for (const fileData of uploadRes.data.files) {
          const res = await api.post('/messages', {
            content: '',
            fileUrl: fileData.url,
            fileType: fileData.fileType || fileData.mimetype,
            fileName: fileData.fileName,
            groupId: group._id
          });
          
          setMessages(prev => [...prev, res.data]);
          socket?.emit('send_message', res.data);
        }
      }
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  // Handle typing indicator
  const typingTimeoutRef = useRef(null);
  const typingRef = useRef(false);
  
  const handleTypingStart = () => {
    const socket = socketService.getSocket();
    if (!socket || !group?._id) return;
    
    // Only emit once when typing starts
    if (!typingRef.current) {
      typingRef.current = true;
      socket.emit('group_typing', { 
        groupId: group._id,
        userName: currentUser.name 
      });
    }
    
    // Reset timeout
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      typingRef.current = false;
      socket.emit('group_stop_typing', { groupId: group._id });
    }, 1000);
  };

  // Delete message
  const handleDeleteMessage = async (messageId, deleteForEveryone = false) => {
    try {
      if (deleteForEveryone) {
        await api.delete(`/messages/${messageId}/all`);
        // Optimistic update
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
      // Reload messages on error
      const res = await api.get(`/messages/group/${group._id}`);
      setMessages(res.data);
    }
  };

  // Handle reactions
  const handleReaction = async (messageId, emoji) => {
    try {
      const res = await api.put(`/messages/${messageId}/reaction`, { emoji });
      
      // Update messages with new reactions
      setMessages(prev => prev.map(msg => 
        msg._id === messageId 
          ? { ...msg, reactions: res.data.reactions || [] } 
          : msg
      ));
      
      // Emit socket event for real-time update
      const socket = socketService.getSocket();
      socket?.emit('message_reaction', {
        messageId,
        groupId: group._id,
        emoji,
        userId: currentUser._id,
        reactions: res.data.reactions
      });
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
      onBack?.(); // Go back to groups list
    } catch (err) {
      console.error('Failed to leave group:', err);
    }
  };

  const handleDeleteGroup = async () => {
    try {
      await api.delete(`/groups/${group._id}`);
      onBack?.(); // Go back to groups list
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
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header with info button */}
        <div className="p-4 border-b dark:border-white/10 flex justify-between items-center bg-white/50 dark:bg-black/20 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img 
                src={group.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(group.name)}&background=6366f1&color=fff`}
                className="w-10 h-10 rounded-full object-cover"
                alt={group.name}
              />
            </div>
            <div>
              <h3 className="font-bold dark:text-white">{group.name}</h3>
              <p className="text-[10px] text-gray-500">
                {groupMembers.length} {groupMembers.length === 1 ? 'member' : 'members'}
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
          <GroupMessageList
            messages={messages}
            currentUserId={currentUser._id}
            groupMembers={groupMembers}
            onDeleteMessage={handleDeleteMessage}
            onReactMessage={handleReaction}
            typingUsers={typingUsers}
          />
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