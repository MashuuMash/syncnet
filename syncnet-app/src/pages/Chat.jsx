import { useState, useRef, useEffect } from 'react';
import { Phone, Video, Paperclip, Mic, Send, Search, Image as ImageIcon, X, MoreVertical, UserMinus, Info, Bell, Facebook, Smile, ChevronRight as ChevronRightIcon } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';
import EmojiPicker from 'emoji-picker-react';
import CallContainer from './call/CallContainer';

export default function Chat({ isArchiveMode = false }) {
  const location = useLocation();
  const [contacts, setContacts] = useState([]);
  const [selectedUser, setSelectedUser] = useState(location.state?.selectedUser || null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [showInfoSidebar, setShowInfoSidebar] = useState(false);

  const [popoverOpen, setPopoverOpen] = useState(null);
  const [showUnfriendModal, setShowUnfriendModal] = useState(false);
  const [unfriendConfirm, setUnfriendConfirm] = useState(null);
  const [friends, setFriends] = useState([]);

  const archiveChat = async (e, userId) => {
    e.stopPropagation();
    try {
        await api.post(`/users/archive/${userId}`);
        setContacts(prev => prev.filter(c => c._id !== userId));
        if (selectedUser?._id === userId) setSelectedUser(null);
    } catch(e) {}
    setPopoverOpen(null);
  };

  const clearChatLogs = async (e, userId) => {
    e.stopPropagation();
    try {
        await api.post(`/users/clear-chat/${userId}`);
        if (selectedUser?._id === userId) setMessages([]);
    } catch(e) {}
    setPopoverOpen(null);
  };

  const handleUnfriend = async () => {
    if (!unfriendConfirm) return;
    try {
        await api.post(`/users/unfriend/${unfriendConfirm._id}`);
        // Không xóa khỏi contacts để giữ lịch sử, chỉ xóa khỏi danh sách bạn bè để chặn chat
        setFriends(prev => prev.filter(f => f._id !== unfriendConfirm._id));
        setUnfriendConfirm(null);
    } catch(e) {}
  };

  const isFriend = !selectedUser?.isGroup ? friends.some(f => f._id === selectedUser?._id) : true;
  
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
            let friendsData = [];
            try {
                const friendsRes = await api.get('/users/friends');
                friendsData = friendsRes.data;
                setFriends(friendsData);
            } catch (e) { console.error("Friends fetch failed", e); }

            try {
                const [partnersRes, groupsRes, convRes] = await Promise.all([
                    api.get('/users/chat-all-partners').catch(() => ({ data: [] })),
                    (isArchiveMode ? Promise.resolve({ data: [] }) : api.get('/groups')).catch(() => ({ data: [] })),
                    api.get(isArchiveMode ? '/messages/archived-conversations' : '/messages/conversations').catch(() => ({ data: {} }))
                ]);
                
                const convMap = convRes.data || {};
                const partnersData = partnersRes.data || [];
                const groupsData = groupsRes.data || [];

                // Map groups
                const mappedGroups = groupsData.map(g => ({
                    ...g,
                    isGroup: true,
                    avatar: 'https://ui-avatars.com/api/?name=Group&background=random'
                }));
                
                // Combine
                const combinedUsers = [...partnersData];
                friendsData.forEach(f => {
                    if (!combinedUsers.find(u => u._id === f._id)) {
                        combinedUsers.push(f);
                    }
                });

                const sortedContacts = [...mappedGroups, ...combinedUsers].sort((a,b) => {
                    const timeA = convMap[a._id] ? new Date(convMap[a._id]).getTime() : 0;
                    const timeB = convMap[b._id] ? new Date(convMap[b._id]).getTime() : 0;
                    return timeB - timeA;
                });

                setContacts(sortedContacts);
            } catch (e) {
                console.error("Sidebar logic error", e);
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
                    className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors relative group ${selectedUser?._id === contact._id ? 'bg-primary/10 dark:bg-primary/20' : 'hover:bg-white dark:hover:bg-white/5'}`}
                >
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <img src={contact.avatar || 'https://via.placeholder.com/150'} className="w-12 h-12 rounded-full object-cover" alt="avatar"/>
                            {!contact.isGroup && contact.isOnline && <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-900"></span>}
                        </div>
                        <div>
                            <h4 className="font-bold dark:text-white">{contact.name}</h4>
                            <p className={`text-xs truncate w-24 ${unreadCounts[contact._id] ? 'font-black text-primary' : 'text-gray-500'}`}>
                                {contact.isGroup ? 'Group Chat' : 'Direct Message'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1">
                        {/* Unread Badge Logic */}
                        {unreadCounts[contact._id] > 0 && (
                            <div className="w-6 h-6 rounded-full bg-primary text-white text-[10px] flex items-center justify-center font-bold">
                                {unreadCounts[contact._id]}
                            </div>
                        )}

                        {/* More Button */}
                        <button 
                            onClick={(e) => { e.stopPropagation(); setPopoverOpen(popoverOpen === contact._id ? null : contact._id); }}
                            className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-gray-200 dark:hover:bg-white/10 rounded-lg text-gray-500 transition-all"
                        >
                            <MoreVertical size={16} />
                        </button>
                    </div>

                    {/* Popover Menu */}
                    {popoverOpen === contact._id && (
                        <div className="absolute right-4 top-10 w-48 bg-white dark:bg-[#1f1f1f] shadow-xl border dark:border-white/10 rounded-xl overflow-hidden z-20">
                            {isArchiveMode ? (
                                <button onClick={(e) => archiveChat(e, contact._id)} className="w-full text-left px-4 py-3 text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition font-bold dark:text-white">
                                    Bỏ lưu trữ
                                </button>
                            ) : (
                                <button onClick={(e) => archiveChat(e, contact._id)} className="w-full text-left px-4 py-3 text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition font-bold dark:text-white">
                                    Lưu trữ đoạn chat
                                </button>
                            )}
                            <button onClick={(e) => clearChatLogs(e, contact._id)} className="w-full text-left px-4 py-3 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition font-bold">
                                Xóa đoạn chat
                            </button>
                            {!contact.isGroup && (
                                <button onClick={(e) => { e.stopPropagation(); setUnfriendConfirm(contact); setShowUnfriendModal(true); setPopoverOpen(null); }} className="w-full text-left px-4 py-3 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition font-bold border-t dark:border-white/10">
                                    Hủy kết bạn
                                </button>
                            )}
                        </div>
                    )}
                </div>
            ))}
        </div>
      </div>

      {/* Chat Area Container */}
      <div className="flex-1 flex overflow-hidden bg-white dark:bg-transparent h-full">
        {/* Main Column (Header + Messages + Input) */}
        <div className="flex-1 flex flex-col min-w-0 border-r dark:border-white/5 relative">
            {selectedUser ? (
                <>
                    {/* Header */}
                    <div className="p-4 border-b dark:border-white/10 flex justify-between items-center bg-white/50 dark:bg-black/20 backdrop-blur-md z-10 shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <img src={selectedUser.avatar || 'https://via.placeholder.com/150'} className="w-10 h-10 rounded-full object-cover" />
                                {!selectedUser.isGroup && selectedUser.isOnline && <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border border-white"></span>}
                            </div>
                            <div>
                                <h3 className="font-bold dark:text-white leading-tight font-black">{selectedUser.name}</h3>
                                <p className={`text-[10px] uppercase font-bold tracking-wider mt-0.5 ${selectedUser.isGroup ? 'text-gray-500' : (selectedUser.isOnline ? 'text-green-500' : 'text-gray-400')}`}>
                                    {selectedUser.isGroup ? 'Group members' : (selectedUser.isOnline ? 'Active Now' : 'Offline')}
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => startCall(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Phone size={20} /></button>
                            <button onClick={() => startCall(true)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Video size={20} /></button>
                            <button onClick={() => setShowInfoSidebar(!showInfoSidebar)} className={`p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors ${showInfoSidebar ? 'bg-primary/20 text-primary' : 'text-primary'}`}><Info size={20} /></button>
                        </div>
                    </div>

                    {/* Messages Scroller */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                        {messages.map((msg) => {
                            const senderIdStr = typeof msg.senderId === 'object' ? msg.senderId._id : msg.senderId;
                            const isMyMsg = senderIdStr === currentUser._id;
                            const isRevoked = msg.isDeleted === true;
                            const senderAvatar = typeof msg.senderId === 'object' ? msg.senderId.avatar : 'https://via.placeholder.com/150';
                            const senderName = typeof msg.senderId === 'object' ? msg.senderId.name : 'Unknown';

                            const myReaction = msg.reactions?.find(r => r.userId.toString() === currentUser._id);
                            const sortedReactions = [...(msg.reactions || [])].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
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
                                    {!isMyMsg && selectedUser.isGroup && <span className="text-[10px] text-gray-400 ml-10 mb-1">{senderName}</span>}
                                    <div className="flex items-end gap-2 max-w-[75%]">
                                        {!isMyMsg && selectedUser.isGroup && <img src={senderAvatar} alt="avatar" className="w-8 h-8 rounded-full object-cover mb-1" />}
                                        <div className={`p-3 rounded-2xl shadow-sm relative ${isMyMsg ? 'bg-primary text-white rounded-tr-none' : 'bg-gray-100 dark:bg-white/10 dark:text-white rounded-tl-none border dark:border-white/5'}`}>
                                            {isRevoked ? (
                                                <p className="italic text-gray-400 text-sm">Message removed</p>
                                            ) : (
                                                <>
                                                    {msg.fileType === 'image' && <img src={msg.fileUrl} className="rounded-xl mb-2 max-h-64 object-contain" />}
                                                    {msg.fileType === 'video' && <video controls src={msg.fileUrl} className="rounded-xl mb-2 max-h-64" />}
                                                    {msg.fileType === 'audio' && <audio controls src={msg.fileUrl} className="mb-2" />}
                                                    {msg.fileType === 'file' && <a href={msg.fileUrl} target="_blank" className="text-blue-500 underline flex items-center gap-1 font-bold text-xs"><Paperclip size={14}/> {msg.fileName}</a>}
                                                    {msg.fileType === 'call' && msg.callData && (
                                                        <div className="bg-blue-500/10 dark:bg-blue-500/20 p-3 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-2">
                                                            <Phone size={14} />
                                                            <div>
                                                                <p>{msg.callData.direction === 'outgoing' ? 'Cuộc gọi đi' : 'Cuộc gọi đến'}</p>
                                                                <p className="opacity-50">{msg.callData.status === 'missed' ? 'Nhỡ' : (msg.callData.status === 'rejected' ? 'Từ chối' : `${Math.floor((msg.callData.duration || 0) / 60)}p ${ (msg.callData.duration || 0) % 60 }s`)}</p>
                                                            </div>
                                                        </div>
                                                    )}
                                                    {msg.content && <p className="text-sm whitespace-pre-wrap">{msg.content}</p>}
                                                </>
                                            )}
                                            <div className={`text-[9px] mt-1 flex items-center justify-end gap-1 font-bold ${isMyMsg ? 'text-blue-100' : 'text-gray-400'}`}>
                                                {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                {isMyMsg && !selectedUser.isGroup && <span className="opacity-50 uppercase">• {msg.status}</span>}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 mt-1 ml-2 min-h-[32px]">
                                        {displayedEmojis.length > 0 && (
                                            <div onClick={(e) => { e.stopPropagation(); setShowReactionDetail(msg); }} className="flex gap-1 bg-white dark:bg-gray-800 border dark:border-white/10 rounded-full px-1.5 py-0.5 shadow-sm cursor-pointer hover:scale-105 transition">
                                                {displayedEmojis.map((react, idx) => {
                                                    const count = msg.reactions.filter(r => r.emoji === react.emoji).length;
                                                    return (
                                                        <div key={`${react.emoji}-${idx}`} className="flex items-center gap-1">
                                                            <span className="text-sm">{react.emoji}</span>
                                                            {count > 1 && <span className="text-[9px] font-bold text-gray-400">{count}</span>}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                        {!isRevoked && (
                                            <button onClick={(e) => { e.stopPropagation(); if (myReaction) setShowRemoveMenu({ messageId: msg._id }); else setShowReactionPicker(showReactionPicker?.messageId === msg._id ? null : { messageId: msg._id }); }} className={`opacity-0 group-hover:opacity-100 flex items-center justify-center w-7 h-7 rounded-xl shadow-sm border transition-all ${myReaction ? 'bg-gray-800 text-lg border-white/20' : 'bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-sm border dark:border-white/10'}`}>
                                                {myReaction ? myReaction.emoji : <Smile size={16} className="text-gray-400" />}
                                            </button>
                                        )}
                                        {!msg.isDeleted && !pendingDeletes[msg._id] && (
                                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                {isMyMsg && <button onClick={() => handleDelete(msg._id, 'all')} className="text-[9px] text-red-500 font-black uppercase tracking-tighter hover:underline">Unsend</button>}
                                                <button onClick={() => handleDelete(msg._id, 'me')} className="text-[9px] text-gray-400 font-black uppercase tracking-tighter hover:underline">Delete</button>
                                            </div>
                                        )}
                                    </div>

                                    {showReactionPicker?.messageId === msg._id && (
                                        <div className="absolute bottom-full left-0 z-[60] mb-2"><EmojiPicker onEmojiClick={(emojiData) => handleToggleReaction(msg._id, emojiData.emoji)} width={280} height={350} previewConfig={{ showPreview: false }} skinTonesDisabled /></div>
                                    )}
                                    {showRemoveMenu?.messageId === msg._id && (
                                        <div className={`absolute z-[80] bottom-full mb-2 bg-[#1F1F1F] rounded-xl shadow-2xl py-1 w-44 border border-white/10 overflow-hidden ${isMyMsg ? 'right-0' : 'left-0'}`}>
                                            <button onClick={(e) => { e.stopPropagation(); handleToggleReaction(msg._id, myReaction.emoji); setShowRemoveMenu(null); }} className="w-full text-left px-4 py-2.5 text-red-400 hover:bg-white/10 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest"><Trash size={14}/> Remove reaction</button>
                                            <button onClick={(e) => { e.stopPropagation(); setShowRemoveMenu(null); }} className="w-full text-left px-4 py-2.5 hover:bg-white/10 text-gray-400 text-[10px] font-black uppercase tracking-widest"><X size={14}/> Cancel</button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                        {partnerTyping && (
                            <div className="flex justify-start">
                                <div className="bg-gray-100 dark:bg-white/10 px-4 py-3 rounded-2xl rounded-tl-none border dark:border-white/5 text-[11px] text-gray-400 italic font-medium flex items-center gap-2">
                                    <div className="flex gap-1">
                                        <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce"></span>
                                        <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce delay-75"></span>
                                        <span className="w-1 h-1 bg-gray-400 rounded-full animate-bounce delay-150"></span>
                                    </div>
                                    {selectedUser.name} is typing...
                                </div>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    {/* Input Area */}
                    <form onSubmit={handleSendMessage} className="p-4 border-t dark:border-white/10 bg-white/50 dark:bg-black/20 flex flex-col relative z-20 shrink-0">
                        {previewImages.length > 0 && (
                            <div className="flex gap-2 flex-wrap mb-3">
                                {previewImages.map((p, idx) => (
                                    <div key={idx} className="relative group">
                                        {p.file.type.startsWith('video') ? <video src={p.url} className="h-20 rounded-lg shadow-sm" /> : <img src={p.url} className="h-20 rounded-lg object-cover shadow-sm" />}
                                        <button type="button" onClick={(e) => { e.stopPropagation(); URL.revokeObjectURL(p.url); setPreviewImages(prev => prev.filter((_, i) => i !== idx)); setUploadFiles(prev => prev.filter((_, i) => i !== idx)); }} className="absolute -top-1 -right-1 bg-red-500 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] shadow-lg hover:scale-110 transition">✕</button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="flex items-center gap-2">
                            <label className={`p-2 rounded-full transition-colors ${isFriend ? 'cursor-pointer hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500' : 'opacity-20 cursor-not-allowed'}`}>
                                <Paperclip size={20} />
                                {isFriend && <input type="file" multiple hidden onChange={handleFileChange} />}
                            </label>
                            <button type="button" disabled={!isFriend} onClick={handleMic} className={`p-2 rounded-full transition-colors ${!isFriend ? 'opacity-20' : (isRecording ? 'bg-red-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500')}`}><Mic size={20} /></button>
                            <input 
                                value={inputText} 
                                onChange={handleInputChange} 
                                onKeyDown={(e) => { if (isFriend && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendMessage(e); } }} 
                                disabled={!isFriend}
                                placeholder={isFriend ? "Type a message..." : "Kết bạn để tiếp tục trò chuyện..."} 
                                className={`flex-1 bg-gray-100 dark:bg-white/5 border-none rounded-2xl px-4 py-3 dark:text-white outline-none text-sm transition-all ${isFriend ? 'focus:ring-1 focus:ring-primary' : 'opacity-50 cursor-not-allowed'}`} 
                            />
                            <button type="submit" disabled={!isFriend || (!inputText.trim() && uploadFiles.length === 0)} className="p-3 bg-primary text-white rounded-full hover:scale-105 transition disabled:opacity-50 shadow-lg shadow-primary/20"><Send size={18} /></button>
                        </div>
                    </form>
                </>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center opacity-80 dark:text-white text-center p-10 animate-in fade-in duration-1000">
                    <div className="w-24 h-24 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-8 text-5xl shadow-2xl shadow-primary/20">💭</div>
                    <h3 className="text-3xl font-black tracking-tight mb-3 uppercase">Your Messages</h3>
                    <p className="text-sm font-medium opacity-60 max-w-[280px] leading-relaxed">Chọn một người bạn từ danh sách bên trái để bắt đầu cuộc trò chuyện.</p>
                </div>
            )}
        </div>

        {/* Right Sidebar - High Level (Pushes Header) */}
        {selectedUser && showInfoSidebar && (
            <div className="w-80 bg-white/30 dark:bg-black/10 backdrop-blur-3xl flex flex-col items-center p-8 animate-in slide-in-from-right duration-500 border-l dark:border-white/5 z-30">
                <div className="relative mb-6 mt-12 bg-none">
                    <img src={selectedUser.avatar || 'https://via.placeholder.com/150'} className="w-24 h-24 rounded-full object-cover border-4 border-primary p-0.5 shadow-xl" />
                    {!selectedUser.isGroup && selectedUser.isOnline && <span className="absolute bottom-1.5 right-1.5 w-5 h-5 bg-green-500 rounded-full border-4 border-white dark:border-gray-900"></span>}
                </div>
                
                <h2 className="text-xl font-black dark:text-white mb-1 text-center leading-tight uppercase tracking-tight">{selectedUser.name}</h2>
                <p className={`text-[10px] font-black uppercase tracking-[0.25em] mb-12 ${selectedUser.isOnline ? 'text-green-500' : 'text-gray-500'}`}>
                    {selectedUser.isOnline ? 'Active Now' : 'Disconnected'}
                </p>

                <div className="flex-1 w-full space-y-4">
                    {/* Placeholder for future info if needed, but currently simplified */}
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/5 opacity-50">
                        <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest text-center">No additional info</p>
                    </div>
                </div>

                {!selectedUser.isGroup && (
                    <button 
                        onClick={() => { setUnfriendConfirm(selectedUser); setShowUnfriendModal(true); }}
                        className="w-full py-5 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 border border-red-500/20 shadow-lg shadow-red-500/5 hover:shadow-red-500/30 active:scale-95"
                    >
                        <UserMinus size={18} /> Unfriend
                    </button>
                )}
            </div>
        )}
      </div>

      {/* Popups & Modals Rendering (Z-index high) */}
      {showReactionDetail && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[200] backdrop-blur-sm p-4" onClick={() => setShowReactionDetail(null)}>
              <div onClick={e => e.stopPropagation()} className="bg-[#1F1F1F] w-full max-w-sm rounded-[32px] overflow-hidden shadow-2xl border border-white/10">
                  <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                      <h3 className="text-white font-black text-lg uppercase tracking-tight">Reactions</h3>
                      <button onClick={() => setShowReactionDetail(null)} className="text-gray-400 hover:text-white text-2xl leading-none">✕</button>
                  </div>
                  <div className="max-h-[400px] overflow-y-auto">
                      {Object.entries(showReactionDetail.reactions.reduce((acc, r) => { if (!acc[r.emoji]) acc[r.emoji] = []; acc[r.emoji].push(r); return acc; }, {})).map(([emoji, reqs]) => (
                          <div key={emoji} className="flex items-center justify-between px-6 py-4 hover:bg-white/5 border-b border-white/5 last:border-none">
                              <div className="flex items-center gap-4">
                                  <span className="text-4xl">{emoji}</span>
                                  <span className="text-white text-xl font-black">{reqs.length}</span>
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
          </div>
      )}

      {showUnfriendModal && unfriendConfirm && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#1f1f1f] rounded-[32px] w-full max-w-sm p-10 text-center shadow-2xl border dark:border-white/10 animate-in zoom-in-95 duration-300">
                <div className="w-20 h-20 bg-red-100 dark:bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                    <UserMinus size={40} />
                </div>
                <h3 className="text-3xl font-black dark:text-white mb-3 tracking-tighter uppercase">Unfriend?</h3>
                <p className="text-gray-500 dark:text-gray-400 mb-10 text-sm font-medium leading-relaxed">Bạn có chắc chắn muốn hủy kết bạn với <br/><b className="text-lg dark:text-white font-black">{unfriendConfirm.name}</b>?</p>
                <div className="flex gap-4">
                    <button onClick={() => { setShowUnfriendModal(false); setUnfriendConfirm(null); }} className="flex-1 px-6 py-4 bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-white rounded-2xl font-black uppercase tracking-widest text-[10px] transition">Cancel</button>
                    <button onClick={() => { handleUnfriend(); setShowUnfriendModal(false); }} className="flex-1 px-6 py-4 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-red-500/30 transition active:scale-95">Confirm</button>
                </div>
            </div>
        </div>
      )}

      {callState === 'calling' && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-2xl flex items-center justify-center z-[250]">
              <div className="bg-white dark:bg-[#1f1f1f] p-10 rounded-[40px] flex flex-col items-center shadow-2xl scale-110 animate-in zoom-in-95">
                  <img src={selectedUser?.avatar} className="w-32 h-32 rounded-full object-cover mb-6 border-4 border-primary p-1 animate-pulse" />
                  <h3 className="text-2xl font-black dark:text-white mb-8 tracking-tighter uppercase">Calling {selectedUser?.name}...</h3>
                  <button onClick={endCall} className="w-16 h-16 bg-red-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all outline-none"><X size={32} /></button>
              </div>
          </div>
      )}

      {callState === 'in-call' && (
        <CallContainer userName={selectedUser.name} isVideo={callType === 'video'} localStream={localStreamRef.current} remoteStream={remoteStream} onEndCall={endCall} />
      )}

      {callState === 'incoming' && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-2xl flex items-center justify-center z-[250]">
          <div className="bg-white dark:bg-[#1f1f1f] p-10 rounded-[40px] flex flex-col items-center shadow-2xl scale-110 animate-in zoom-in-95">
            <img src={incomingCall.fromAvatar || 'https://via.placeholder.com/150'} className="w-32 h-32 rounded-full object-cover mb-6 border-4 border-green-500 p-1" />
            <h3 className="text-2xl font-black dark:text-white mb-8 tracking-tighter uppercase">Incoming {callType} Call</h3>
            <div className="flex gap-10">
              <button onClick={acceptCall} className="w-16 h-16 bg-green-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all outline-none"><Phone size={32} /></button>
              <button 
                onClick={() => { 
                    const socket = socketService.getSocket(); 
                    socket.emit('call:end', { to: incomingCall.from, rejected: true }); 
                    if (!callSavedRef.current) { 
                        callSavedRef.current = true; 
                        saveCallMessage({ status: 'rejected', duration: 0, direction: 'incoming', targetUserId: incomingCall.from }); 
                    } 
                    setCallState(null); 
                    setIncomingCall(null); 
                }} 
                className="w-16 h-16 bg-red-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all outline-none"
              >
                <X size={32} />
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
