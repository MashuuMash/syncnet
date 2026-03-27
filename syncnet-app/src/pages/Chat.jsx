import { useState, useRef, useEffect } from 'react';
import { Phone, Video, Paperclip, Mic, Send, Search, Image as ImageIcon, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';

export default function Chat() {
  const location = useLocation();
  const [contacts, setContacts] = useState([]);
  const [selectedUser, setSelectedUser] = useState(location.state?.selectedUser || null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  
  // Multimedia State
  const [previewImage, setPreviewImage] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);

  const chatEndRef = useRef(null);
  const currentUser = JSON.parse(localStorage.getItem('user'));

  // Init Contacts Sidebar (Both Users and Groups)
  useEffect(() => {
    const fetchSidebar = async () => {
        try {
            const [usersRes, groupsRes] = await Promise.all([
                api.get('/users'),
                api.get('/groups')
            ]);
            
            // Map groups to match the uniform sidebar structure
            const mappedGroups = groupsRes.data.map(g => ({
                ...g,
                isGroup: true,
                avatar: 'https://ui-avatars.com/api/?name=Group&background=random'
            }));
            
            setContacts([...mappedGroups, ...usersRes.data]);
        } catch (e) {
            console.error(e);
        }
    }
    fetchSidebar();
    
    // Listen for online/offline presence
    const socket = socketService.getSocket();
    if (socket) {
      const handlePresence = ({ userId, isOnline }) => {
        setContacts(prev => prev.map(c => (!c.isGroup && c._id === userId) ? { ...c, isOnline } : c));
        if (selectedUser && !selectedUser.isGroup && selectedUser._id === userId) {
            setSelectedUser(prev => ({ ...prev, isOnline }));
        }
      };
      socket.on('user_status_change', handlePresence);
      return () => socket.off('user_status_change', handlePresence);
    }
  }, [selectedUser]);

  // Load Messages & Socket Setup
  useEffect(() => {
    if (!selectedUser) return;
    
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
        const isCurrentConversation = selectedUser.isGroup 
            ? msg.groupId === selectedUser._id 
            : (msg.senderId === selectedUser._id || msg.receiverId === selectedUser._id);
            
        if (isCurrentConversation) {
            setMessages(prev => [...prev, msg]);
            if (!selectedUser.isGroup && msg.senderId === selectedUser._id) {
                socket.emit('mark_seen', { senderId: msg.senderId });
            }
        }
      };

      const handleSeen = ({ byUserId }) => {
        if (!selectedUser.isGroup && byUserId === selectedUser._id) {
           setMessages(prev => prev.map(m => m.status !== 'seen' ? { ...m, status: 'seen' } : m));
        }
      };

      socket.on('receive_message', handleReceive);
      socket.on('messages_seen', handleSeen);

      return () => {
        socket.off('receive_message', handleReceive);
        socket.off('messages_seen', handleSeen);
      }
    }
  }, [selectedUser]);

  // Auto Scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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
    } catch(err) {
       console.error("send failed", err);
    }
  };

  return (
    <div className="flex h-full bg-white dark:bg-transparent overflow-hidden">
      {/* Sidebar List */}
      <div className="w-80 border-r dark:border-white/10 flex flex-col bg-gray-50/50 dark:bg-black/20">
        <div className="p-4 border-b dark:border-white/10">
            <h2 className="text-xl font-bold dark:text-white mb-4">Messages</h2>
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
                    className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-colors ${selectedUser?._id === contact._id ? 'bg-primary/10 dark:bg-primary/20' : 'hover:bg-white dark:hover:bg-white/5'}`}
                >
                    <div className="relative">
                        <img src={contact.avatar || 'https://via.placeholder.com/150'} className="w-12 h-12 rounded-full object-cover" alt="avatar"/>
                        {!contact.isGroup && contact.isOnline && <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-900"></span>}
                    </div>
                    <div>
                        <h4 className="font-bold dark:text-white">{contact.name}</h4>
                        <p className="text-xs text-gray-500 truncate w-40">{contact.isGroup ? 'Group Chat' : 'Direct Message'}</p>
                    </div>
                </div>
            ))}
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
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg) => {
                    const isMyMsg = msg.senderId === currentUser._id;
                    return (
                        <div key={msg._id} className={`flex ${isMyMsg ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[70%] p-3 rounded-2xl shadow-sm ${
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
                    )
                })}
                <div ref={chatEndRef} />
            </div>

            {/* Input Area */}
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
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Type a message..." 
                    className="flex-1 bg-gray-100 dark:bg-white/5 border-none rounded-full px-4 py-3 dark:text-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                />
                <button type="submit" disabled={!inputText.trim() && !uploadFile} className="p-3 bg-primary text-white rounded-full hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100">
                    <Send size={18} />
                </button>
                </div>
            </form>
            </>
        ) : (
            <div className="flex-1 flex flex-col items-center justify-center opacity-50 dark:text-white">
                <div className="mb-4 opacity-50 text-primary scale-150">💭</div>
                <h3 className="text-xl font-bold">Your Messages</h3>
                <p className="text-sm mt-2">Select a contact or group from the left menu to start chatting.</p>
            </div>
        )}
      </div>
    </div>
  );
}