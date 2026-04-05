import { useState, useRef, useEffect } from 'react';
import { Phone, Video, Paperclip, Mic, Send, Search, Image as ImageIcon, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';
import EmojiPicker from 'emoji-picker-react';
import CallContainer from './call/CallContainer';

export default function Chat() {
  const location = useLocation();
  const [contacts, setContacts] = useState([]);
  const [selectedUser, setSelectedUser] = useState(location.state?.selectedUser || null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  
  // Multimedia State
  const [previewImages, setPreviewImages] = useState([]);
  const [uploadFiles, setUploadFiles] = useState([]);

  // Micro-UX State
  const [unreadCounts, setUnreadCounts] = useState({});
  const [partnerTyping, setPartnerTyping] = useState(false);
  const typingTimeoutRef = useRef(null);
  const typingRef = useRef(false); 

  const [pendingDeletes, setPendingDeletes] = useState({});
  const [showReactionPicker, setShowReactionPicker] = useState(null); // picker emoji
  const [showReactionDetail, setShowReactionDetail] = useState(null); // { messageId: string }
  const [showRemoveMenu, setShowRemoveMenu] = useState(null); // { messageId: string }
  const [remoteStream, setRemoteStream] = useState(null);
  const callSavedRef = useRef(false);
  // ===== FILE TYPE DETECT =====
  const getFileType = (file) => {
  if (!file) return 'text';
  if (file.type.startsWith('image')) return 'image';
  if (file.type.startsWith('video')) return 'video';
  if (file.type.startsWith('audio')) return 'audio';
  return 'file';
};

// ===== VOICE RECORD =====
  const mediaRecorderRef = useRef(null);
  const [isRecording, setIsRecording] = useState(false);

  const chatEndRef = useRef(null);
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

  const [callState, setCallState] = useState(null);
// null | 'calling' | 'incoming' | 'in-call'

  const [incomingCall, setIncomingCall] = useState(null);

  const callStartTimeRef = useRef(null);
  const [callType, setCallType] = useState(null);
  const [callStatus, setCallStatus] = useState(null);

  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  // Init Contacts Sidebar (Both Users and Groups)
  useEffect(() => {
  const handler = (e) => {
    const { from, offer, isVideo } = e.detail;

    setIncomingCall({ from, offer, isVideo });
    setCallType(isVideo ? 'video' : 'audio');
    setCallState('incoming');
  };

  window.addEventListener('incoming_call', handler);

  return () => window.removeEventListener('incoming_call', handler);
}, []);
  useEffect(() => {
    const fetchSidebar = async () => {
        try {
            const [usersRes, groupsRes, convRes] = await Promise.all([
                api.get('/users/friends'),
                api.get('/groups'),
                api.get('/messages/conversations')
            ]);
            
            const convMap = convRes.data;

            // Map groups to match the uniform sidebar structure
            const mappedGroups = groupsRes.data.map(g => ({
                ...g,
                isGroup: true,
                avatar: 'https://ui-avatars.com/api/?name=Group&background=random'
            }));
            
            const sortedContacts = [...mappedGroups, ...usersRes.data].sort((a,b) => {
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
  }, []);



  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket || !selectedUser) return;

    if (selectedUser.isGroup) {
        socket.emit('join_room', selectedUser._id);
    } else {
        socket.emit('join_room', currentUser._id);
        socket.emit('join_room', selectedUser._id);
    }

    }, [selectedUser]);
  // Load Messages & Socket Setup when a user is selected
  useEffect(() => {
    if (!selectedUser) return;
    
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

  // Move to top sidebar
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
      setMessages(prev => {
          // Tránh duplicate mạnh hơn
          const exists = prev.some(m => 
            m._id === msg._id || 
            (m.createdAt === msg.createdAt && m.senderId === msg.senderId)
            );
            if (exists) return prev;
            return [...prev, msg];
      });

      if (!selectedUser.isGroup && senderIdStr === selectedUser._id) {
          socket.emit('mark_seen', { senderId: senderIdStr });
      }
  } else {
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
        const isMatch = selectedUser.isGroup
            ? groupId === selectedUser._id
            : userId === selectedUser._id;

        if (isMatch) {
            setPartnerTyping(true);
        }
        };

        const handleStopTyping = ({ userId, groupId }) => {
        const isMatch = selectedUser.isGroup
            ? groupId === selectedUser._id
            : userId === selectedUser._id;

        if (isMatch) {
            setPartnerTyping(false);
        }
        };

      socket.on('receive_message', handleReceive);
      socket.on('messages_seen', handleSeen);
      socket.on('user_typing', handleTyping);
      socket.on('user_stop_typing', handleStopTyping); 

      const handleDeleted = ({ messageId, type, userId }) => {
    if (type === 'me') {
        // Chỉ người thực hiện delete for me mới ẩn tin nhắn
        if (userId === currentUser._id) {
            setMessages(prev => prev.filter(m => m._id !== messageId));
        }
        // Người kia không cần ẩn gì cả
    } else if (type === 'all') {
        setMessages(prev =>
            prev.map(m =>
                m._id === messageId
                    ? {
                        ...m,
                        isDeleted: true,
                        content: null,
                        fileUrl: null,
                        fileType: 'text',
                        fileName: null
                      }
                    : m
            )
        );
    }
};



      socket.on('message_deleted', handleDeleted);

      const handleReactionUpdate = (payload) => {
        setMessages(prev => prev.map(msg =>
          msg._id === payload.messageId
            ? { ...msg, reactions: payload.reactions || [] }
            : msg
        ));
      };

      socket.on('message_reaction', handleReactionUpdate);
      // ===== CALL EVENTS =====

    

    socket.on('call:answer', async ({ answer }) => {
    //await peerRef.current.setRemoteDescription(new RTCSessionDescription(answer));
    if (peerRef.current?.signalingState !== "stable") {
        await peerRef.current.setRemoteDescription(new RTCSessionDescription(answer));

        pendingCandidatesRef.current.forEach(async c => {
            await peerRef.current.addIceCandidate(new RTCIceCandidate(c));
        });
        pendingCandidatesRef.current = [];
        }
    setCallState('in-call');
    });

    socket.on('call:ice', async ({ candidate }) => {
        if (!peerRef.current) return;

        if (peerRef.current.remoteDescription) {
            await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } else {
            pendingCandidatesRef.current.push(candidate);
        }
        });

    socket.on('call:end', () => {
    const duration = callStartTimeRef.current
        ? Math.floor((Date.now() - callStartTimeRef.current) / 1000)
        : 0;

    cleanupCall();

    if (!callSavedRef.current) {
        callSavedRef.current = true;
        saveCallMessage({
            status: duration === 0 ? 'missed' : 'ended',
            duration,
            direction: 'incoming',
            targetUserId: incomingCall?.from || selectedUser?._id
        });
    }
    callStartTimeRef.current = null;
});
      return () => {
        socket.off('receive_message', handleReceive);
        socket.off('messages_seen', handleSeen);
        socket.off('user_typing', handleTyping);
        socket.off('user_stop_typing', handleStopTyping);
        socket.off('message_deleted', handleDeleted);
        socket.off('message_reaction', handleReactionUpdate);
        socket.off('call:answer');
        socket.off('call:ice');
        socket.off('call:end');
      }
    }
  }, [selectedUser]);


  useEffect(() => {
  const handleIncoming = (e) => {
    const { from, offer, isVideo } = e.detail;

    setIncomingCall({ from, offer, isVideo });
    setCallType(isVideo ? 'video' : 'audio');
    setCallState('incoming');
  };

  window.addEventListener('incoming_call', handleIncoming);

  return () => {
    window.removeEventListener('incoming_call', handleIncoming);
  };
}, []);
useEffect(() => {
  const handleEnd = (e) => {
    const { rejected } = e.detail || {};
    const duration = callStartTimeRef.current
      ? Math.floor((Date.now() - callStartTimeRef.current) / 1000)
      : 0;

    cleanupCall();

    if (!callSavedRef.current) {
      callSavedRef.current = true;
      saveCallMessage({
        status: rejected ? 'rejected' : (duration === 0 ? 'missed' : 'ended'),
        duration,
        direction: 'incoming',
        targetUserId: incomingCall?.from || selectedUser?._id
      });
    }
    callStartTimeRef.current = null;
  };

  window.addEventListener('call_end', handleEnd);

  return () => {
    window.removeEventListener('call_end', handleEnd);
  };
}, [incomingCall, selectedUser]);   // giữ nguyên dependency này là ổn
  // Auto Scroll
// Scroll khi có message mới
useEffect(() => {
  chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
}, [messages]);

// Scroll khi typing (optional)
useEffect(() => {
  chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
}, [partnerTyping]);
useEffect(() => {
  return () => {
    previewImages.forEach(p => URL.revokeObjectURL(p.url));
  };
}, [previewImages]);
// === ĐÓNG MENU KHI CLICK RA NGOÀI ===
useEffect(() => {
    const handleClickOutside = () => {
        setShowRemoveMenu(null);
        setShowReactionPicker(null);
    };

    document.addEventListener('click', handleClickOutside);
    
    return () => {
        document.removeEventListener('click', handleClickOutside);
    };
}, []);

  const handleFileChange = (e) => {
  const files = Array.from(e.target.files);

  const previews = files.map(file => ({
    file,
    url: URL.createObjectURL(file)
  }));

  // KHÔNG revoke ở đây
  setUploadFiles(prev => [...prev, ...files]);
  setPreviewImages(prev => [...prev, ...previews]);
};

  const clearImage = () => {
    
    previewImages.forEach(p => URL.revokeObjectURL(p.url));

    setPreviewImages([]);
    setUploadFiles([]);
};

  const handleInputChange = (e) => {
  setInputText(e.target.value);

  const socket = socketService.getSocket();
  if (!socket || !selectedUser) return;

  // chỉ emit 1 lần khi bắt đầu typing
  if (!typingRef.current) {
    typingRef.current = true;

    if (selectedUser.isGroup) {
      socket.emit('typing', { groupId: selectedUser._id });
    } else {
      socket.emit('typing', { receiverId: selectedUser._id });
    }
  }

  // reset timeout
  clearTimeout(typingTimeoutRef.current);
  typingTimeoutRef.current = setTimeout(() => {
    typingRef.current = false;

    if (selectedUser.isGroup) {
      socket.emit('stop_typing', { groupId: selectedUser._id });
    } else {
      socket.emit('stop_typing', { receiverId: selectedUser._id });
    }
  }, 1000);
};

    const handleToggleReaction = async (messageId, emoji) => {
    try {
        const res = await api.put(`/messages/${messageId}/reaction`, { emoji });

        // Cập nhật ngay từ server
        setMessages(prev => prev.map(msg => 
            msg._id === messageId 
                ? { ...msg, reactions: res.data.reactions || [] } 
                : msg
        ));
    } catch (err) {
        console.error("Toggle reaction failed:", err);
        // Rollback nếu lỗi
        const endpoint = selectedUser.isGroup 
            ? `/messages/group/${selectedUser._id}` 
            : `/messages/${selectedUser._id}`;
        api.get(endpoint).then(res => setMessages(res.data));
    }

    setShowReactionPicker(null);
};

  const handleMic = async () => {
  try {
    if (!isRecording) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      const chunks = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop()); // FIX

        const blob = new Blob(chunks, { type: 'audio/webm' });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
        //setUploadFile(file);
        await sendFileMessage(file);
        };

      mediaRecorder.start();
      setIsRecording(true);

    } else {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  } catch (err) {
    console.error("Mic error:", err);
  }
};
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!inputText.trim() && uploadFiles.length === 0) || !selectedUser) return;

    const socket = socketService.getSocket();

    try {
        // 1. SEND TEXT (nếu có)
        if (inputText.trim()) {
            const payload = selectedUser.isGroup
                ? { content: inputText, groupId: selectedUser._id }
                : { content: inputText, receiverId: selectedUser._id };

            const res = await api.post('/messages', payload);

            setMessages(prev => [...prev, res.data]);
            socket?.emit('send_message', res.data);
        }

        // 2. SEND MULTIPLE FILES
        // 2. SEND MULTIPLE FILES (PARALLEL)
if (uploadFiles.length > 0) {

    const formData = new FormData();

    uploadFiles.forEach(file => {
        formData.append('files', file); // PHẢI là 'files'
    });

    const uploadRes = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    });

    const uploadedFiles = uploadRes.data.files;

    const messagePromises = uploadedFiles.map(file => {
        const payload = {
            content: '',
            fileUrl: file.url,
            fileType: getFileType({ type: file.fileType }),
            fileName: file.fileName,
            ...(selectedUser.isGroup
                ? { groupId: selectedUser._id }
                : { receiverId: selectedUser._id })
        };

        return api.post('/messages', payload);
    });

    const results = await Promise.all(messagePromises);
    const messagesData = results.map(r => r.data);

    setMessages(prev => [...prev, ...messagesData]);

    messagesData.forEach(msg => socket?.emit('send_message', msg));
}

        // 3. RESET
        setInputText('');
        clearImage();

    } catch (err) {
        console.error("send failed", err);
    }
};

const handleDelete = (id, type) => {
    const isMe = type === 'me';

    // Optimistic update ngay lập tức
    if (isMe) {
        setMessages(prev => prev.filter(m => m._id !== id));
    } else {
        setMessages(prev =>
            prev.map(m =>
                m._id === id
                    ? {
                        ...m,
                        isDeleted: true,
                        content: null,
                        fileUrl: null,
                        fileType: 'text',
                        fileName: null
                      }
                    : m
            )
        );
    }

    // Gọi API (không cần timeout dài nữa, gọi ngay)
    const apiPath = type === 'me' ? `/messages/${id}/me` : `/messages/${id}/all`;

    api.delete(apiPath)
        .then(() => {
            // Thành công thì không cần làm gì thêm (đã optimistic + socket)
        })
        .catch(err => {
            console.error("Delete API failed", err);
            // Nếu lỗi, reload lại messages để rollback
            const endpoint = selectedUser.isGroup
                ? `/messages/group/${selectedUser._id}`
                : `/messages/${selectedUser._id}`;
            api.get(endpoint).then(res => setMessages(res.data));
        });
};

// ==================== SỬA HÀM startCall ====================
const startCall = async (isVideo = false) => {
  try {
    const socket = socketService.getSocket();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      },
      video: isVideo
    });

    localStreamRef.current = stream;

    const peer = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    peerRef.current = peer;

    stream.getTracks().forEach(track => peer.addTrack(track, stream));

    peer.ontrack = (event) => {
      if (event.streams[0]) {
        setRemoteStream(event.streams[0]);
      }
    };

    peer.onicecandidate = (e) => {
      if (e.candidate) {
        socket.emit('call:ice', {
          to: selectedUser._id,
          candidate: e.candidate
        });
      }
    };

    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);

    socket.emit('call:offer', {
      to: selectedUser._id,
      offer,
      isVideo
    });

    setCallState('calling');
    setCallType(isVideo ? 'video' : 'audio');
    callStartTimeRef.current = Date.now();
    callSavedRef.current = false;        // ← SỬA LỖI Ở ĐÂY

  } catch (err) {
    console.error("Start call failed:", err);
  }
};

const acceptCall = async () => {
  const socket = socketService.getSocket();

  const stream = await navigator.mediaDevices.getUserMedia({
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  },
  video: incomingCall.isVideo
});

stream.getAudioTracks().forEach(track => {
  track.enabled = true;
});

  localStreamRef.current = stream;

  const peer = new RTCPeerConnection({
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' }
    ]
    });
  peerRef.current = peer;

  stream.getTracks().forEach(track => peer.addTrack(track, stream));
  peer.ontrack = (event) => {
    const stream = event.streams[0];

    if (stream) {
        setTimeout(() => {
        remoteStreamRef.current = stream;
        setRemoteStream(stream);
        }, 0);
    }
    };

  peer.onicecandidate = (e) => {
    if (e.candidate) {
      socket.emit('call:ice', {
        to: incomingCall.from,
        candidate: e.candidate
      });
    }
  };
  await peer.setRemoteDescription(new RTCSessionDescription(incomingCall.offer));

  pendingCandidatesRef.current.forEach(async c => {
    await peer.addIceCandidate(new RTCIceCandidate(c));
  });
  pendingCandidatesRef.current = [];

  //await peer.setRemoteDescription(new RTCSessionDescription(incomingCall.offer));

  const answer = await peer.createAnswer();
  await peer.setLocalDescription(answer);

  socket.emit('call:answer', {
    to: incomingCall.from,
    answer
  });

  setCallState('in-call');
  setCallStatus('in-call');
  callStartTimeRef.current = Date.now();
};
const cleanupCall = () => {
  peerRef.current?.close();
  localStreamRef.current?.getTracks().forEach(t => t.stop());

  peerRef.current = null;
  localStreamRef.current = null;
  remoteStreamRef.current = null;

  setRemoteStream(null);
  setCallState(null);
  setIncomingCall(null);
  setCallType(null);           // ← thêm dòng này
  callSavedRef.current = false;
};

const endCall = () => {
  const socket = socketService.getSocket();

  socket.emit('call:end', {
    to: selectedUser._id
  });

  cleanupCall();

  const duration = callStartTimeRef.current
    ? Math.floor((Date.now() - callStartTimeRef.current) / 1000)
    : 0;
  if (!callSavedRef.current) {
  callSavedRef.current = true;
  saveCallMessage({
    status: duration === 0 ? 'missed' : 'ended',
    duration,
    direction: 'outgoing',           // ← rõ ràng
    targetUserId: selectedUser?._id
  });
}
  
  callStartTimeRef.current = null; 
};
const saveCallMessage = async ({ 
  status = 'ended', 
  duration = 0, 
  direction = 'outgoing', 
  targetUserId 
}) => {
  try {
    const receiverId = targetUserId || incomingCall?.from || selectedUser?._id;

    if (!receiverId) {
      console.warn("⚠️ saveCallMessage: Không tìm thấy receiverId");
      return;
    }

    const payload = {
      receiverId,
      messageType: 'call',
      content: '',
      fileType: null,
      fileUrl: null,
      fileName: null,
      callData: {
        type: callType || 'audio',
        status: status || 'ended',
        duration: Number(duration) || 0,
        direction: direction
      }
    };

    const res = await api.post('/messages', payload);

    console.log("✅ Call message saved successfully:", res.data._id);

    // Kiểm tra xem có phải đang ở đúng cuộc trò chuyện không
    const isCurrentChat = 
      selectedUser?._id === receiverId || 
      (incomingCall?.from === receiverId);

    if (isCurrentChat) {
      setMessages(prev => {
        // Tránh duplicate
        const alreadyExists = prev.some(m => m._id === res.data._id);
        if (alreadyExists) return prev;

        return [...prev, res.data];
      });
    }

  } catch (err) {
    console.error("CALL MESSAGE ERROR:", err.response?.data || err.message || err);
  }
};





  const sendFileMessage = async (file) => {
  try {
    const formData = new FormData();
    formData.append('files', file);

    const uploadRes = await api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    const uploaded = uploadRes.data.files[0];
    const payload = {
      content: '',
      fileUrl: uploaded.url,
      fileType: getFileType({ type: uploaded.fileType }),
      fileName: uploaded.fileName
    };

    if (selectedUser.isGroup) {
      payload.groupId = selectedUser._id;
    } else {
      payload.receiverId = selectedUser._id;
    }

    const res = await api.post('/messages', payload);
    setMessages(prev => [...prev, res.data]);
    const socket = socketService.getSocket();
    socket?.emit('send_message', res.data);
  } catch (err) {
    console.error("voice send failed", err);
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
                    className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors ${selectedUser?._id === contact._id ? 'bg-primary/10 dark:bg-primary/20' : 'hover:bg-white dark:hover:bg-white/5'}`}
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
                <button onClick={() => startCall(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Phone size={20} /></button>
                <button onClick={() => startCall(true)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Video size={20} /></button>
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                     {messages.map((msg) => {
                    const senderIdStr = typeof msg.senderId === 'object' ? msg.senderId._id : msg.senderId;
                    const isMyMsg = senderIdStr === currentUser._id;
                    const isRevoked = msg.isDeleted === true;
                    const senderAvatar = typeof msg.senderId === 'object' ? msg.senderId.avatar : 'https://via.placeholder.com/150';
                    const senderName = typeof msg.senderId === 'object' ? msg.senderId.name : 'Unknown';

                    // Lấy reaction hiện tại của user này (chỉ cho phép 1 reaction)
                    const myReaction = msg.reactions?.find(r => 
                        r.userId.toString() === currentUser._id
                    );

                    // Sắp xếp reactions theo thời gian mới nhất
                    const sortedReactions = [...(msg.reactions || [])].sort((a, b) => 
                        new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
                    );

                    // Hiển thị tối đa 3 emoji khác nhau
                    const displayedEmojis = [];
                    const seen = new Set();
                    sortedReactions.forEach(r => {
                        if (!seen.has(r.emoji) && displayedEmojis.length < 3) {
                            seen.add(r.emoji);
                            displayedEmojis.push(r);
                        }
                    });
                    





                    return (
                        <div key={msg._id} className={`flex flex-col ${isMyMsg ? 'items-end' : 'items-start'} group relative`}>
                            
                            {!isMyMsg && selectedUser.isGroup && (
                                <span className="text-[10px] text-gray-400 ml-10 mb-1">{senderName}</span>
                            )}

                            <div className="flex items-end gap-2 max-w-[70%]">
                                {!isMyMsg && selectedUser.isGroup && (
                                    <img src={senderAvatar} alt="avatar" className="w-8 h-8 rounded-full object-cover mb-1" />
                                )}

                                {/* Message Bubble */}
                                <div className={`p-3 rounded-2xl shadow-sm relative ${
                                    isMyMsg
                                    ? 'bg-primary text-white rounded-tr-none'
                                    : 'bg-gray-100 dark:bg-white/10 dark:text-white rounded-tl-none border dark:border-white/5'
                                }`}>

                                    {isRevoked ? (
                                        <p className="italic text-gray-400">Message removed</p>
                                    ) : (
                                        <>
                                            {msg.fileType === 'image' && <img src={msg.fileUrl} className="rounded-xl mb-2 max-h-64 object-contain" />}
                                            {msg.fileType === 'video' && <video controls src={msg.fileUrl} className="rounded-xl mb-2 max-h-64" />}
                                            {msg.fileType === 'audio' && <audio controls src={msg.fileUrl} className="mb-2" />}
                                            {msg.fileType === 'file' && <a href={msg.fileUrl} target="_blank" className="text-blue-500 underline">📎 {msg.fileName}</a>}
                                            {msg.fileType === 'call' && msg.callData && (
  <div className="bg-blue-500/10 dark:bg-blue-500/20 p-3 rounded-xl text-sm">
    <p className="font-medium">
      {msg.callData.direction === 'outgoing' ? 'Cuộc gọi đi' : 'Cuộc gọi đến'}
    </p>
    <p className="text-gray-400 mt-1">
      {msg.callData.status === 'missed' && 'Cuộc gọi nhỡ'}
      {msg.callData.status === 'rejected' && 'Đã từ chối'}
      {msg.callData.status === 'ended' && 
        `${Math.floor((msg.callData.duration || 0) / 60)} phút ${ (msg.callData.duration || 0) % 60 } giây`}
    </p>
  </div>
)}

{msg.content && <p>{msg.content}</p>}
                                        </>
                                    )}

                                    <div className={`text-[10px] mt-1 flex items-center justify-end gap-1 ${isMyMsg ? 'text-blue-200' : 'text-gray-400'}`}>
                                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        {isMyMsg && !selectedUser.isGroup && <span className="font-bold uppercase tracking-wider ml-1">• {msg.status}</span>}
                                    </div>
                                </div>
                            </div>

                            {/* REACTION AREA - NÚT CHÍNH (😀 hoặc emoji đã thả) */}
                            <div className="flex items-center gap-2 mt-1 ml-2 min-h-[40px]">
                                
                                                                {/* Hiển thị tối đa 3 reactions - Click để xem chi tiết popup */}
                                {displayedEmojis.length > 0 && (
                                    <div 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setShowReactionDetail(msg);
                                        }}
                                        className="flex gap-1 bg-white dark:bg-gray-800 border dark:border-white/10 rounded-full px-2 py-1 shadow-sm cursor-pointer hover:scale-[1.02] transition"
                                    >
                                        {displayedEmojis.map((react, idx) => {
                                            const count = msg.reactions.filter(r => r.emoji === react.emoji).length;
                                            return (
                                                <div key={`${react.emoji}-${idx}`} className="flex items-center gap-1 px-2.5 py-1">
                                                    <span className="text-xl">{react.emoji}</span>
                                                    {count > 1 && <span className="text-xs text-gray-500 font-medium">{count}</span>}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                                                {/* Nút Reaction Chính - Click để mở Picker (đổi hoặc gỡ) */}
                                                                {/* Nút Reaction Chính */}
                                {!isRevoked && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            
                                            if (myReaction) {
                                                // Nếu đã có reaction của mình → mở menu "Nhấp để gỡ"
                                                setShowRemoveMenu({ messageId: msg._id });
                                            } else {
                                                // Chưa có reaction → mở Emoji Picker
                                                setShowReactionPicker(
                                                    showReactionPicker?.messageId === msg._id ? null : { messageId: msg._id }
                                                );
                                            }
                                        }}
                                        className={`opacity-0 group-hover:opacity-100 flex items-center justify-center w-9 h-9 rounded-2xl shadow-sm border transition-all duration-200 ${
                                            myReaction 
                                                ? 'bg-gray-800 dark:bg-gray-700 text-2xl border-white/20' 
                                                : 'bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-xl border dark:border-white/10'
                                        }`}
                                        title={myReaction ? "Tap to remove reaction" : "Add reaction"}
                                    >
                                        {myReaction ? myReaction.emoji : '😀'}
                                    </button>
                                )}
                            </div>

                            {/* Emoji Picker */}
                                                        {/* Emoji Picker */}
                            {showReactionPicker?.messageId === msg._id && (
                                <div className="absolute bottom-full left-0 z-[60] mt-1">
                                    <EmojiPicker
                                        onEmojiClick={(emojiData) => {
                                            handleToggleReaction(msg._id, emojiData.emoji);
                                        }}
                                        width={320}
                                        height={380}
                                        previewConfig={{ showPreview: false }}
                                        skinTonesDisabled
                                        autoFocusSearch={false}
                                    />
                                </div>
                            )}
                                                        {/* Menu "Nhấp để gỡ" - Vị trí thông minh, không bị che tin nhắn */}
                            {showRemoveMenu?.messageId === msg._id && (
                                <div 
                                    className={`absolute z-[80] mt-2 bg-[#1F1F1F] rounded-xl shadow-2xl py-1 w-52 border border-white/10 overflow-hidden
                                        ${isMyMsg 
                                            ? 'right-4 bottom-full'   // Tin nhắn bên phải
                                            : 'left-4 bottom-full'    // Tin nhắn bên trái
                                        }`}
                                >
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleToggleReaction(msg._id, myReaction.emoji);
                                            setShowRemoveMenu(null);
                                        }}
                                        className="w-full text-left px-5 py-3.5 text-red-400 hover:bg-white/10 flex items-center gap-3 text-sm font-medium"
                                    >
                                        <span className="text-lg">🗑️</span>
                                        Remove reaction
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setShowRemoveMenu(null);
                                        }}
                                        className="w-full text-left px-5 py-3.5 hover:bg-white/10 text-gray-400 text-sm"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )}
                            {/* DELETE BUTTONS */}
                            {!msg.isDeleted && !pendingDeletes[msg._id] && (
                                <div className="flex gap-2 mt-1 ml-2">
                                    {isMyMsg && (
                                        <button onClick={() => handleDelete(msg._id, 'all')} className="text-[11px] text-red-500 opacity-70 hover:opacity-100">
                                            Unsend
                                        </button>
                                    )}
                                    <button onClick={() => handleDelete(msg._id, 'me')} className="text-[11px] text-gray-400 opacity-70 hover:opacity-100">
                                        Delete For Me
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}
                
                {/* Typing Indicator Bubble */}
                {partnerTyping && (
                    <div className="flex justify-start">
                        <div className="bg-gray-100 dark:bg-white/10 p-4 rounded-2xl rounded-tl-none border dark:border-white/5 flex gap-1 items-center">
                            {selectedUser.name} is typing...
                        </div>
                    </div>
                )}

                <div ref={chatEndRef} />
            </div>

                            {/* === POPUP BIỂU CẢM (HÌNH 3) === */}
                {showReactionDetail && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100]" onClick={() => setShowReactionDetail(null)}>
                        <div 
                            onClick={e => e.stopPropagation()}
                            className="bg-[#1F1F1F] w-full max-w-md mx-4 rounded-2xl overflow-hidden"
                        >
                            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
                                <h3 className="text-white font-semibold">Reactions</h3>
                                <button onClick={() => setShowReactionDetail(null)} className="text-white text-2xl leading-none">×</button>
                            </div>

                            <div className="max-h-[420px] overflow-y-auto">
                                {Object.entries(
                                    showReactionDetail.reactions.reduce((acc, r) => {
                                        if (!acc[r.emoji]) acc[r.emoji] = [];
                                        acc[r.emoji].push(r);
                                        return acc;
                                    }, {})
                                ).map(([emoji, users]) => (
                                    <div key={emoji} className="flex items-center justify-between px-4 py-3 hover:bg-white/5 border-b border-white/10 last:border-none">
                                        <div className="flex items-center gap-3">
                                            <span className="text-3xl">{emoji}</span>
                                            <span className="text-white font-medium">{users.length}</span>
                                        </div>
                                        <div className="text-sm text-gray-400">
                                            {users.map(u => u.userId === currentUser._id ? 'You' : 'Others').join(', ')}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            {callState === 'calling' && (
            <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
                <div className="bg-white p-6 rounded-xl flex flex-col gap-3">
                <h3>Calling...</h3>

                <button
                    onClick={endCall}
                    className="bg-red-500 text-white p-2 rounded"
                >
                    Cancel Call
                </button>
                </div>
            </div>
            )}
            {callState === 'in-call' && (
  <CallContainer
    userName={selectedUser.name}
    isVideo={callType === 'video'}
    localStream={localStreamRef.current}
    //remoteStream={remoteStreamRef}
    remoteStream={remoteStream}
    onEndCall={endCall}
    
  />
)}

            {/* Input Area */}
            <form onSubmit={handleSendMessage} className="p-4 border-t dark:border-white/10 bg-white/50 dark:bg-black/20 flex flex-col">
                {callState === 'incoming' && (
  <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
    <div className="bg-white p-6 rounded-xl flex flex-col gap-3">
      <h3>Incoming Call</h3>

      <button onClick={acceptCall} className="bg-green-500 text-white p-2 rounded">
        Accept
      </button>

      <button
        onClick={() => {
        const socket = socketService.getSocket();

        socket.emit('call:end', {
            to: incomingCall.from,
            rejected: true
        });

        if (!callSavedRef.current) {
        callSavedRef.current = true;
        saveCallMessage({
            status: 'rejected',
            duration: 0,
            direction: 'incoming',
            targetUserId: incomingCall.from
        });
        }
        setCallState(null);
        setIncomingCall(null);
        }}
        className="bg-red-500 text-white p-2 rounded"
      >
        Reject
      </button>
    </div>
  </div>
)}
                {/* Image Preview Area */}
                {previewImages.length > 0 && (
                <div className="flex gap-2 flex-wrap mb-3">
                    {previewImages.map((p, idx) => (
                    <div key={idx} className="relative group">
                        {p.file.type.startsWith('video') ? (
                        <video src={p.url} className="h-24 rounded-lg" />
                        ) : (
                        <img src={p.url} className="h-24 rounded-lg object-cover" />
                        )}

                        {/*ADD BUTTON HERE */}
                        <button
                            onClick={(e) => {
                            e.stopPropagation();
                            URL.revokeObjectURL(p.url); // tránh leak

                            setPreviewImages(prev => prev.filter((_, i) => i !== idx));
                            setUploadFiles(prev => prev.filter((_, i) => i !== idx));
                            }}
                            className="absolute top-0 right-0 bg-black/70 text-white text-xs px-1 rounded opacity-0 group-hover:opacity-100"
                        >
                            ✕
                        </button>
                    </div>
                    ))}
                </div>
                )}
                
                <div className="flex items-center gap-2">
                <label className="cursor-pointer p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-500">
                    <Paperclip size={20} />
                    <input type="file" multiple hidden onChange={handleFileChange} />
                </label>
                <button 
                type="button" 
                onClick={handleMic}
                className={`p-2 rounded-full ${isRecording ? 'bg-red-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500'}`}
                >
                <Mic size={20} />
                </button>
                <input 
                    value={inputText}
                    onChange={handleInputChange}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleSendMessage(e);
                        }
                    }}
                    placeholder="Type a message..." 
                    className="flex-1 bg-gray-100 dark:bg-white/5 border-none rounded-full px-4 py-3 dark:text-white focus:ring-1 focus:ring-primary outline-none text-sm transition-all"
                />
                <button type="submit" disabled={!inputText.trim() && uploadFiles.length === 0} className="p-3 bg-primary text-white rounded-full hover:scale-105 transition-transform disabled:opacity-50 disabled:hover:scale-100">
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