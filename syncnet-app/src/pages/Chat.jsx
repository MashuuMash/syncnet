import { useState, useRef, useEffect } from 'react';
import { Phone, Video, Paperclip, Mic, Send, Search, Image as ImageIcon, X, Info, UserMinus, MoreVertical } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';

export default function Chat({ isArchiveMode = false }) {
  const location = useLocation();
  const [contacts, setContacts] = useState([]);
  const [selectedUser, setSelectedUser] = useState(location.state?.selectedUser || null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  
  // Multimedia State
  const [previewImage, setPreviewImage] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);

  // Micro-UX State
  const [unreadCounts, setUnreadCounts] = useState({});
  const [partnerTyping, setPartnerTyping] = useState(false);
  const typingTimeoutRef = useRef(null);
  
  // Right Sidebar & Unfriend State
  const [showRightSidebar, setShowRightSidebar] = useState(false);
  const [unfriendConfirm, setUnfriendConfirm] = useState(false);
  const [currentUserFriends, setCurrentUserFriends] = useState([]);

  // Popover State 
  const [popoverId, setPopoverId] = useState(null);
  const [archivedChatsSync, setArchivedChatsSync] = useState([]);

  const chatEndRef = useRef(null);
  const currentUser = JSON.parse(localStorage.getItem('user'));

  // Init Contacts Sidebar (Both Users and Groups)
  useEffect(() => {
    const fetchSidebar = async () => {
        try {
            const [usersRes, groupsRes, convRes, meRes] = await Promise.all([
                api.get('/users'),
                api.get('/groups'),
                api.get('/messages/conversations'),
                api.get('/users/me')
            ]);
            
            const convMap = convRes.data;
            const currentDb = meRes.data;
            setCurrentUserFriends(currentDb.friends);
            setArchivedChatsSync(currentDb.archivedChats || []);

            // Map groups to match the uniform sidebar structure
            const mappedGroups = groupsRes.data.map(g => ({
                ...g,
                isGroup: true,
                avatar: 'https://ui-avatars.com/api/?name=Group&background=random'
            }));
            
            const activeContacts = usersRes.data.filter(u => convMap[u._id] || currentDb.friends.includes(u._id));
            let filteredSources = [...mappedGroups, ...activeContacts];
            
            if (isArchiveMode) {
                filteredSources = filteredSources.filter(c => currentDb.archivedChats?.includes(c._id));
            } else {
                filteredSources = filteredSources.filter(c => !currentDb.archivedChats?.includes(c._id));
            }

            const sortedContacts = filteredSources.sort((a,b) => {
                const timeA = convMap[a._id] ? new Date(convMap[a._id]).getTime() : 0;
                const timeB = convMap[b._id] ? new Date(convMap[b._id]).getTime() : 0;
                return timeB - timeA;
            });

            setContacts(sortedContacts);
        } catch (e) {
            console.error(e);
        }
    }
    fetchSidebar();
    
    // Listen for online/offline presence globally for the sidebar
    const socket = socketService.getSocket();
    if (socket) {
      const handlePresence = ({ userId, isOnline }) => {
        setContacts(prev => prev.map(c => (!c.isGroup && c._id === userId) ? { ...c, isOnline } : c));
        setSelectedUser(prev => {
            if (prev && !prev.isGroup && prev._id === userId) {
                return { ...prev, isOnline };
            }
            return prev;
        });
      };
      
      socket.on('user_status_change', handlePresence);
      return () => socket.off('user_status_change', handlePresence);
    }
  }, [isArchiveMode]);

  // Load Messages & Socket Setup when a user is selected
  useEffect(() => {
    if (!selectedUser) return;
    setMessages([]);
    
    // Reset unread logic for this user
    setUnreadCounts(prev => ({ ...prev, [selectedUser._id]: 0 }));
    setPartnerTyping(false);

    const endpoint = selectedUser.isGroup ? `/messages/group/${selectedUser._id}` : `/messages/${selectedUser._id}`;
    
    // Fetch History
    api.get(endpoint).then(res => {
        setMessages(res.data);
    }).catch(console.error);

    const socket = socketService.getSocket();
    if (socket) {
      if (!selectedUser.isGroup) {
          socket.emit('mark_seen', { senderId: selectedUser._id });
      }

      const handleReceive = (msg) => {
        const senderIdStr = typeof msg.senderId === 'object' ? msg.senderId._id : msg.senderId;
        const msgGroupId = msg.groupId ? (typeof msg.groupId === 'object' ? msg.groupId._id : msg.groupId) : null;
        
        const isCurrentConversation = selectedUser.isGroup 
            ? msgGroupId === selectedUser._id 
            : (senderIdStr === selectedUser._id || msg.receiverId === selectedUser._id);
            
        // Move to Top Logic
        const badgeId = msgGroupId ? msgGroupId : senderIdStr;
        setContacts(prev => {
            const newList = [...prev];
            const idx = newList.findIndex(c => c._id === badgeId);
            if (idx !== -1) {
                const [item] = newList.splice(idx, 1);
                newList.unshift(item);
            }
            return newList;
        });

        if (isCurrentConversation) {
            setMessages(prev => [...prev, msg]);
            if (!selectedUser.isGroup && senderIdStr === selectedUser._id) {
                socket.emit('mark_seen', { senderId: senderIdStr });
            }
        } else {
            // Nhảy số Badge logic
            setUnreadCounts(prev => ({
                ...prev,
                [badgeId]: (prev[badgeId] || 0) + 1
            }));
        }
      };

      const handleSeen = ({ byUserId }) => {
        if (!selectedUser.isGroup && byUserId === selectedUser._id) {
           setMessages(prev => prev.map(m => m.status !== 'seen' ? { ...m, status: 'seen' } : m));
        }
      };

      const handleTyping = ({ userId, groupId }) => {
          const isGroupMatch = selectedUser.isGroup && groupId === selectedUser._id;
          const isUserMatch = !selectedUser.isGroup && userId === selectedUser._id;
          
          if (isGroupMatch || isUserMatch) {
              setPartnerTyping(true);
              clearTimeout(typingTimeoutRef.current);
              typingTimeoutRef.current = setTimeout(() => {
                  setPartnerTyping(false);
              }, 2000);
          }
      };

      socket.on('receive_message', handleReceive);
      socket.on('messages_seen', handleSeen);
      socket.on('user_typing', handleTyping);

      return () => {
        socket.off('receive_message', handleReceive);
        socket.off('messages_seen', handleSeen);
        socket.off('user_typing', handleTyping);
      }
    }
  }, [selectedUser]);

  // Auto Scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, partnerTyping]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => setPreviewImage(event.target.result);
      reader.readAsDataURL(file);
      setUploadFile(file);
    }
  };

  const clearImage = () => {
      setPreviewImage(null);
      setUploadFile(null);
  };

  const handleInputChange = (e) => {
      setInputText(e.target.value);
      const socket = socketService.getSocket();
      if (socket && selectedUser) {
          if (selectedUser.isGroup) {
              socket.emit('typing', { groupId: selectedUser._id });
          } else {
              socket.emit('typing', { receiverId: selectedUser._id });
          }
      }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!inputText.trim() && !uploadFile) || !selectedUser) return;

    const tempMsg = inputText;
    setInputText('');

    try {
       let imageUrl = null;
       
       if (uploadFile) {
           const formData = new FormData();
           formData.append('image', uploadFile);
           const uploadRes = await api.post('/upload', formData, {
               headers: { 'Content-Type': 'multipart/form-data' }
           });
           imageUrl = uploadRes.data.url;
       }
       
       clearImage();

       const payload = { content: tempMsg, image: imageUrl };
       if (selectedUser.isGroup) {
           payload.groupId = selectedUser._id;
       } else {
           payload.receiverId = selectedUser._id;
       }

       const res = await api.post('/messages', payload);
       setMessages(prev => [...prev, res.data]);
       setContacts(prev => {
            const newList = [...prev];
            const idx = newList.findIndex(c => c._id === selectedUser._id);
            if (idx !== -1) {
                const [item] = newList.splice(idx, 1);
                newList.unshift(item);
            }
            return newList;
        });
    } catch(err) {
       console.error("send failed", err);
    }
  };

  const handleUnfriend = async () => {
      try {
          await api.post(`/users/unfriend/${selectedUser._id}`);
          setCurrentUserFriends(prev => prev.filter(id => id !== selectedUser._id));
          setUnfriendConfirm(false);
      } catch(e) { console.error(e); }
  };

  const handleArchiveToggle = async (e, id) => {
      e.stopPropagation();
      try {
          const res = await api.post(`/users/archive/${id}`);
          // Lập tức loại bỏ khỏi danh bạ hiện tại
          setContacts(prev => prev.filter(c => c._id !== id));
          if (selectedUser?._id === id) setSelectedUser(null);
          setPopoverId(null);
      } catch(err) { console.error(err); }
  };

  const handleClearChat = async (e, id) => {
      e.stopPropagation();
      try {
          await api.post(`/users/clear-chat/${id}`);
          setContacts(prev => prev.filter(c => c._id !== id));
          if (selectedUser?._id === id) setSelectedUser(null);
          setPopoverId(null);
      } catch(err) { console.error(err); }
  };

  const isFriend = selectedUser && !selectedUser.isGroup && currentUserFriends.includes(selectedUser._id);

  return (
    <div className="flex h-full bg-white dark:bg-transparent overflow-hidden">
      {/* Invisible backdrop to close popovers */}
      {popoverId && (
          <div className="fixed inset-0 z-10" onClick={() => setPopoverId(null)}></div>
      )}

      {/* Sidebar List */}
      <div className="w-80 border-r dark:border-white/10 flex flex-col bg-gray-50/50 dark:bg-black/20 z-20">
        <div className="p-4 border-b dark:border-white/10">
            <h2 className="text-xl font-bold dark:text-white mb-4">{isArchiveMode ? "Archived Chats" : "Messages"}</h2>
            <div className="relative">
                <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
                <input placeholder="Search inbox..." className="w-full pl-9 pr-4 py-2 text-sm bg-white dark:bg-white/5 border dark:border-white/10 rounded-xl dark:text-white outline-none focus:border-primary" />
            </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {contacts.map(contact => (
                <div 
                    key={contact._id} 
                    onClick={() => setSelectedUser(contact)}
                    className={`group relative flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors ${selectedUser?._id === contact._id ? 'bg-primary/10 dark:bg-primary/20' : 'hover:bg-white dark:hover:bg-white/5'}`}
                >
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <img src={contact.avatar || 'https://via.placeholder.com/150'} className="w-12 h-12 rounded-full object-cover" alt="avatar"/>
                            {!contact.isGroup && contact.isOnline && <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-900"></span>}
                        </div>
                        <div>
                            <h4 className="font-bold dark:text-white">{contact.name}</h4>
                            <p className={`text-xs truncate w-32 ${unreadCounts[contact._id] ? 'font-black text-primary' : 'text-gray-500'}`}>
                                {contact.isGroup ? 'Group Chat' : 'Direct Message'}
                            </p>
                        </div>
                    </div>

                    {/* Unread Badge Logic */}
                    {unreadCounts[contact._id] > 0 && (
                        <div className="w-6 h-6 rounded-full bg-primary text-white text-[10px] flex items-center justify-center font-bold">
                            {unreadCounts[contact._id]}
                        </div>
                    )}

                    {/* Hover Menu Button */}
                    <button 
                        onClick={(e) => { e.stopPropagation(); setPopoverId(popoverId === contact._id ? null : contact._id); }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-2 hover:bg-gray-200 dark:hover:bg-white/10 rounded-full text-gray-500 z-10"
                    >
                        <MoreVertical size={16} />
                    </button>

                    {/* Popover Bubble */}
                    {popoverId === contact._id && (
                        <div className="absolute right-12 top-8 w-48 bg-white dark:bg-gray-800 shadow-2xl rounded-xl border dark:border-white/10 overflow-hidden z-30" onClick={e=>e.stopPropagation()}>
                            <button onClick={(e) => handleArchiveToggle(e, contact._id)} className="w-full text-left px-4 py-3 text-sm hover:bg-gray-100 dark:hover:bg-white/10 dark:text-white transition">
                                {isArchiveMode ? 'Bỏ khỏi kho lưu trữ' : 'Lưu trữ đoạn chat'}
                            </button>
                            <button onClick={(e) => handleClearChat(e, contact._id)} className="w-full text-left px-4 py-3 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition font-bold border-t dark:border-white/10">
                                Xóa đoạn chat
                            </button>
                        </div>
                    )}
                </div>
            ))}
            
            {contacts.length === 0 && (
                <div className="p-8 text-center text-gray-400 text-sm italic">
                    Không có cuộc trò chuyện nào để hiển thị.
                </div>
            )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col h-full bg-white dark:bg-transparent">
        {selectedUser ? (
            <>
            {/* Header */}
            <div className="p-4 border-b dark:border-white/10 flex justify-between items-center bg-white/50 dark:bg-black/20 backdrop-blur-md">
                <div className="flex items-center gap-3">
                <div className="relative">
                    <img src={selectedUser.avatar || 'https://via.placeholder.com/150'} className="w-10 h-10 rounded-full object-cover" />
                    {!selectedUser.isGroup && selectedUser.isOnline && <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border border-white"></span>}
                </div>
                <div>
                    <h3 className="font-bold dark:text-white leading-tight">{selectedUser.name}</h3>
                    <p className={`text-xs mt-0.5 ${selectedUser.isGroup ? 'text-gray-500' : (selectedUser.isOnline ? 'text-green-500' : 'text-gray-400')}`}>
                        {selectedUser.isGroup ? 'Group members' : (selectedUser.isOnline ? 'Online' : 'Offline')}
                    </p>
                </div>
                </div>
                <div className="flex gap-2">
                <button className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Phone size={20} /></button>
                <button className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Video size={20} /></button>
                {!selectedUser.isGroup && (
                    <button onClick={() => setShowRightSidebar(!showRightSidebar)} className={`p-2 rounded-full transition ${showRightSidebar ? 'bg-primary text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10 text-primary'}`}>
                        <Info size={20} />
                    </button>
                )}
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg) => {
                    const senderIdStr = typeof msg.senderId === 'object' ? msg.senderId._id : msg.senderId;
                    const isMyMsg = senderIdStr === currentUser._id;
                    const senderAvatar = typeof msg.senderId === 'object' ? msg.senderId.avatar : 'https://via.placeholder.com/150';
                    const senderName = typeof msg.senderId === 'object' ? msg.senderId.name : 'Unknown';

                    return (
                        <div key={msg._id} className={`flex flex-col ${isMyMsg ? 'items-end' : 'items-start'}`}>
                            
                            {/* Bổ sung Tên hiển thị nếu là Nhóm */}
                            {!isMyMsg && selectedUser.isGroup && (
                                <span className="text-[10px] text-gray-400 ml-10 mb-1">{senderName}</span>
                            )}

                            <div className="flex items-end gap-2 max-w-[70%]">
                                
                                {/* Bổ sung Cột Avatar nếu là nhóm nhắn */}
                                {!isMyMsg && selectedUser.isGroup && (
                                    <img src={senderAvatar} alt="avatar" className="w-8 h-8 rounded-full object-cover mb-1" />
                                )}

                                <div className={`p-3 rounded-2xl shadow-sm ${
                                isMyMsg 
                                ? 'bg-primary text-white rounded-tr-none' 
                                : 'bg-gray-100 dark:bg-white/10 dark:text-white rounded-tl-none border dark:border-white/5'
                                }`}>
                                
                                {/* Render Image if exists */}
                                {msg.image && (
                                    <img src={msg.image} alt="attachment" className="rounded-xl mb-2 max-h-64 object-contain" />
                                )}
                                
                                {msg.content && <p className="text-[15px]">{msg.content}</p>}
                                
                                {/* Message Status Badge */}
                                <div className={`text-[10px] mt-1 flex items-center justify-end gap-1 ${isMyMsg ? 'text-blue-200' : 'text-gray-400'}`}>
                                    {new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                    {isMyMsg && !selectedUser.isGroup && (
                                        <span className="font-bold uppercase tracking-wider ml-1">
                                            • {msg.status}
                                        </span>
                                    )}
                                </div>
                                </div>
                            </div>
                        </div>
                    )
                })}
                
                {/* Typing Indicator Bubble */}
                {partnerTyping && (
                    <div className="flex justify-start">
                        <div className="bg-gray-100 dark:bg-white/10 p-4 rounded-2xl rounded-tl-none border dark:border-white/5 flex gap-1 items-center">
                            <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                            <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                            <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '300ms' }}></span>
                        </div>
                    </div>
                )}

                <div ref={chatEndRef} />
            </div>

            {/* Input Area */}
            {(!selectedUser.isGroup && !isFriend) ? (
                <div className="p-6 border-t dark:border-white/10 bg-gray-50 dark:bg-black/40 text-center">
                    <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Bạn và tài khoản này không còn kết nối với nhau.</p>
                </div>
            ) : (
            <form onSubmit={handleSendMessage} className="p-4 border-t dark:border-white/10 bg-white/50 dark:bg-black/20 flex flex-col">
                
                {/* Image Preview Area */}
                {previewImage && (
                    <div className="relative self-start mb-3">
                        <img src={previewImage} alt="preview" className="h-24 rounded-lg border-2 border-primary object-cover" />
                        <button type="button" onClick={clearImage} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"><X size={12} /></button>
                    </div>
                )}
                
                <div className="flex items-center gap-2">
                <label className="cursor-pointer p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-500">
                    <Paperclip size={20} />
                    <input type="file" accept="image/*" hidden onChange={handleFileChange} />
                </label>
                <button type="button" className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-500"><Mic size={20} /></button>
                <input 
                    value={inputText}
                    onChange={handleInputChange}
                    placeholder="Type a message..." 
                    className="flex-1 bg-gray-100 dark:bg-white/5 border-none rounded-full px-4 py-3 dark:text-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                />
                <button type="submit" disabled={!inputText.trim() && !uploadFile} className="p-3 bg-primary text-white rounded-full hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100">
                    <Send size={18} />
                </button>
                </div>
            </form>
            )}
            </>
        ) : (
            <div className="flex-1 flex flex-col items-center justify-center opacity-50 dark:text-white">
                <div className="mb-4 opacity-50 text-primary scale-150">💭</div>
                <h3 className="text-xl font-bold">Your Messages</h3>
                <p className="text-sm mt-2">Select a contact or group from the left menu to start chatting.</p>
            </div>
        )}
      </div>

      {/* Right Sidebar Info Panel */}
      {showRightSidebar && selectedUser && !selectedUser.isGroup && (
          <div className="w-80 border-l dark:border-white/10 bg-white dark:bg-transparent flex flex-col items-center py-8 z-10 shadow-xl overflow-y-auto hidden md:flex">
                <div className="relative mb-4">
                    <img src={selectedUser.avatar} className="w-24 h-24 rounded-full object-cover shadow-sm ring-4 ring-gray-50 dark:ring-white/5" />
                    {selectedUser.isOnline && <span className="absolute bottom-1 right-1 w-5 h-5 bg-green-500 border-4 border-white dark:border-[#121212] rounded-full"></span>}
                </div>
                <h3 className="text-2xl font-black dark:text-white text-center leading-tight">{selectedUser.name}</h3>
                <p className={`text-sm mt-1 mb-8 ${selectedUser.isOnline ? 'text-green-500 font-bold' : 'text-gray-500'}`}>{selectedUser.isOnline ? 'Đang hoạt động' : 'Ngoại tuyến'}</p>
                
                <div className="w-full px-4 space-y-2">
                    <button className="flex justify-between items-center w-full px-4 py-3 bg-gray-50 dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 rounded-2xl transition">
                        <span className="font-bold dark:text-white text-sm">File phương tiện & File</span>
                        <span className="text-xl">›</span>
                    </button>
                    <button className="flex justify-between items-center w-full px-4 py-3 bg-gray-50 dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 rounded-2xl transition">
                        <span className="font-bold dark:text-white text-sm">Quyền riêng tư & Hỗ trợ</span>
                        <span className="text-xl">›</span>
                    </button>
                </div>

                <div className="mt-8 px-4 w-full">
                {isFriend ? (
                    <button onClick={() => setUnfriendConfirm(true)} className="flex items-center justify-center w-full gap-2 px-4 py-3 bg-red-50 text-red-600 hover:bg-red-500 hover:text-white dark:bg-red-500/10 dark:hover:bg-red-500 rounded-2xl font-bold transition">
                        <UserMinus size={18} /> Hủy kết bạn
                    </button>
                ) : (
                    <div className="px-4 py-3 bg-gray-100 dark:bg-white/5 rounded-2xl text-gray-500 text-sm italic text-center font-bold">
                        Đã hủy kết bạn
                    </div>
                )}
                </div>
          </div>
      )}

      {/* Unfriend Modal */}
      {unfriendConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 shadow-2xl transition-all">
            <div className="bg-white dark:bg-[#1f1f1f] rounded-3xl w-full max-w-sm p-8 text-center animate-in zoom-in-95 duration-200">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <UserMinus size={32} />
                </div>
                <h3 className="text-2xl font-black dark:text-white mb-2">Hủy kết bạn</h3>
                <p className="text-gray-500 dark:text-gray-400 mb-8 text-sm">Bạn có chắc chắn muốn hủy kết bạn với <b>{selectedUser?.name}</b>? Hai người sẽ không thể tiếp tục nhắn tin cho nhau nữa (đoạn chat cũ vẫn được giữ).</p>
                <div className="flex gap-3">
                    <button onClick={() => setUnfriendConfirm(false)} className="flex-1 px-4 py-3 bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-white rounded-xl font-bold transition">Hủy</button>
                    <button onClick={handleUnfriend} className="flex-1 px-4 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-bold transition">Đồng ý</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
}