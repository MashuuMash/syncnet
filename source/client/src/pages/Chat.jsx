import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';
import EmojiPicker from 'emoji-picker-react';
import ProfilePopup from '../components/ProfilePopup';
import GroupChatContainer from '../components/chat/GroupChatContainer';
import { useCall } from '../context/CallContext';
import { ChevronLeft, Phone, Video, Info, Search, Smile, Trash2, Paperclip, MoreVertical, MessageCircle, Check, Users2, Hash, X, Send, Mic, Image as ImageIcon, UserMinus, UserPlus } from 'lucide-react';

export default function Chat({ isArchiveMode = false }) {
    const { chatId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [contacts, setContacts] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const [showInfoSidebar, setShowInfoSidebar] = useState(false);
    const [viewingProfileId, setViewingProfileId] = useState(null);

    const normalizeId = (id) => {
        if (!id) return null;
        if (typeof id === 'object') return id._id?.toString() || id.toString();
        return id.toString();
    };

    const [popoverOpen, setPopoverOpen] = useState(null);
    const [showUnfriendModal, setShowUnfriendModal] = useState(false);
    const [unfriendConfirm, setUnfriendConfirm] = useState(null);
    const [friends, setFriends] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [groupMembers, setGroupMembers] = useState([]);
    const [showAddMemberModal, setShowAddMemberModal] = useState(false);
    const [addMemberSearch, setAddMemberSearch] = useState('');
    const [selectedNewMembers, setSelectedNewMembers] = useState([]);
    const [isAddingMembers, setIsAddingMembers] = useState(false);
    const [sentRequests, setSentRequests] = useState(new Set());
    // Call logic moved to CallContext.jsx
    const { startCall, callState } = useCall();
    const archiveChat = async (e, userId) => {
        e.stopPropagation();
        try {
            await api.post(`/users/archive/${userId}`);
            setContacts(prev => prev.filter(c => c._id !== userId));
            if (selectedUser?._id === userId) setSelectedUser(null);
        } catch (e) { }
        setPopoverOpen(null);
    };

    const clearChatLogs = async (e, userId) => {
        e.stopPropagation();
        try {
            await api.post(`/users/clear-chat/${userId}`);
            if (selectedUser?._id === userId) setMessages([]);
        } catch (e) { }
        setPopoverOpen(null);
    };

    const formatTime = (date) => {
        const d = new Date(date);
        const now = new Date();
        if (d.toDateString() === now.toDateString()) {
            return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    };

    const moveToTop = (id, lastMsg) => {
        setContacts(prev => {
            const newList = [...prev];
            const idx = newList.findIndex(c => c._id === id);
            if (idx !== -1) {
                const [item] = newList.splice(idx, 1);
                item.lastMessage = lastMsg;
                item.lastTime = formatTime(new Date());
                newList.unshift(item);
            }
            return newList;
        });
    };

    const handleUnfriend = async () => {
        if (!unfriendConfirm) return;
        try {
            await api.post(`/users/unfriend/${unfriendConfirm._id}`);
            setFriends(prev => prev.filter(f => f._id !== unfriendConfirm._id));
            setUnfriendConfirm(null);
        } catch (e) { }
    };

    const isFriend = !selectedUser?.isGroup ? friends.some(f => f._id === selectedUser?._id) : true;

    // Multimedia State
    const [previewImages, setPreviewImages] = useState([]);
    const [uploadFiles, setUploadFiles] = useState([]);

    // Micro-UX State
    // Khôi phục unreadCounts từ session/local storage
    const [unreadCounts, setUnreadCounts] = useState(() => {
        try {
            const saved = sessionStorage.getItem('syncnet_unread_counts');
            return saved ? JSON.parse(saved) : {};
        } catch {
            return {};
        }
    });

    useEffect(() => {
        const syncUnreads = () => {
            try {
                const saved = sessionStorage.getItem('syncnet_unread_counts');
                if (saved) setUnreadCounts(JSON.parse(saved));
            } catch(e) {}
        };
        window.addEventListener('syncnet_unread_updated', syncUnreads);
        return () => window.removeEventListener('syncnet_unread_updated', syncUnreads);
    }, []);

    useEffect(() => {
        sessionStorage.setItem('syncnet_unread_counts', JSON.stringify(unreadCounts));
    }, [unreadCounts]);

    const [partnerTyping, setPartnerTyping] = useState(false);
    const typingTimeoutRef = useRef(null);
    const typingRef = useRef(false);

    const [pendingDeletes, setPendingDeletes] = useState({});
    const [showReactionPicker, setShowReactionPicker] = useState(null); 
    const [showReactionDetail, setShowReactionDetail] = useState(null);
    const [showRemoveMenu, setShowRemoveMenu] = useState(null); 
    const callSavedRef = useRef(false);

    // ===== SOUND EFFECTS =====
    const isTabActiveRef = useRef(true);
    const lastSfxAtRef = useRef(0);
    const sfxSentRef = useRef(new Audio(window.location.origin + '/sounds/message_sent.mp3'));
    const sfxReceiveInChatRef = useRef(new Audio(window.location.origin + '/sounds/message_receive_inchat.mp3'));
    const sfxReceiveOtherTabRef = useRef(new Audio(window.location.origin + '/sounds/message_receive_othertab.mp3'));
    const currentPathRef = useRef(location.pathname);

    useEffect(() => {
        currentPathRef.current = location.pathname;
    }, [location.pathname]);

    useEffect(() => {
        const update = () => {
            isTabActiveRef.current = document.visibilityState === 'visible' && document.hasFocus();
        };
        update();
        document.addEventListener('visibilitychange', update);
        window.addEventListener('focus', update);
        window.addEventListener('blur', update);
        return () => {
            document.removeEventListener('visibilitychange', update);
            window.removeEventListener('focus', update);
            window.removeEventListener('blur', update);
        };
    }, []);

    const playSfx = (audioRef, { volume = 0.6, throttleMs = 120 } = {}) => {
        const now = Date.now();
        if (now - lastSfxAtRef.current < throttleMs) return;
        lastSfxAtRef.current = now;
        try {
            const a = audioRef.current;
            if (!a) return;
            a.volume = volume;
            a.currentTime = 0;
            a.play().catch(() => { });
        } catch { }
    };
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
    const selectedUserRef = useRef(null);
    const processedMessagesRef = useRef(new Set());

    useEffect(() => {
        selectedUserRef.current = selectedUser;
    }, [selectedUser]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, selectedUser]);

    useEffect(() => {
        // Updated handler for call history to refresh messages
        const handleHistoryUpdate = (e) => {
            const newMsg = e.detail;
            if (selectedUserRef.current && normalizeId(newMsg.receiverId) === normalizeId(selectedUserRef.current._id)) {
                setMessages(prev => {
                    if (prev.some(m => m._id === newMsg._id)) return prev;
                    return [...prev, newMsg];
                });
            }
        };

        window.addEventListener('call_history_updated', handleHistoryUpdate);
        return () => window.removeEventListener('call_history_updated', handleHistoryUpdate);
    }, []);
    // Init Contacts Sideba  // 1. Initial Listeners (Incoming Calls)
    // Removed old incoming_call listeners as they are now handled by CallContext.jsx

    // 2. Sidebar Fetching & State Reset
    useEffect(() => {
        setSelectedUser(null);
        setMessages([]);
        setContacts([]);

        const fetchSidebar = async () => {
            let friendsData = [];
            try {
                const friendsRes = await api.get('/users/friends');
                friendsData = friendsRes.data;
                setFriends(friendsData);
            } catch (e) { console.error("Friends fetch failed", e); }

            try {
                const [userRes, partnersRes, convRes] = await Promise.all([
                    api.get('/users/me'),
                    api.get('/users/chat-all-partners').catch(() => ({ data: [] })),
                    api.get(isArchiveMode ? '/messages/archived-conversations' : '/messages/conversations').catch(() => ({ data: {} }))
                ]);

                const archivedChats = userRes.data.archivedChats || [];
                const convMap = convRes.data || {};
                const partnersData = partnersRes.data || [];

                const combinedUsers = [...partnersData];
                friendsData.forEach(f => {
                    if (!combinedUsers.find(u => u._id === f._id)) {
                        combinedUsers.push(f);
                    }
                });

                const allContacts = [...combinedUsers];
                const filteredContacts = allContacts.filter(c => {
                    const isArchived = archivedChats.includes(c._id.toString());
                    return isArchiveMode ? isArchived : !isArchived;
                });

                const friendIndexMap = {};
                friendsData.forEach((f, idx) => { friendIndexMap[f._id] = idx; });
                const now = Date.now();

                const sortedContacts = filteredContacts.sort((a, b) => {
                    const timeA = convMap[a._id]?.time ? new Date(convMap[a._id].time).getTime() : 0;
                    const timeB = convMap[b._id]?.time ? new Date(convMap[b._id].time).getTime() : 0;

                    if (timeA > 0 || timeB > 0) {
                        if (timeA !== timeB) return timeB - timeA; 
                    }

                    const idxA = friendIndexMap[a._id] ?? -1;
                    const idxB = friendIndexMap[b._id] ?? -1;
                    if (idxA !== idxB) return idxB - idxA;

                    return -1;
                }).map(c => ({
                    ...c,
                    lastMessage: convMap[c._id]?.lastMessage || (c.isGroup ? 'Group Chat' : ''),
                    lastTime: convMap[c._id]?.time ? formatTime(convMap[c._id].time) : ''
                }));

                setContacts(sortedContacts);
            } catch (e) { console.error("Sidebar logic error", e); }
        };

        fetchSidebar();

        const socket = socketService.getSocket();
        if (socket) {
            const handleRefreshSidebar = () => fetchSidebar();
            socket.on('group_added', handleRefreshSidebar);
            socket.on('group_removed', handleRefreshSidebar);
            socket.on('group_updated', handleRefreshSidebar);
            socket.on('group_deleted', handleRefreshSidebar);
            socket.on('friend_request_accepted', handleRefreshSidebar);

            return () => {
                socket.off('group_added', handleRefreshSidebar);
                socket.off('group_removed', handleRefreshSidebar);
                socket.off('group_updated', handleRefreshSidebar);
                socket.off('group_deleted', handleRefreshSidebar);
                socket.off('friend_request_accepted', handleRefreshSidebar);
            };
        }
    }, [isArchiveMode, location.pathname]);

    // 3. Global Socket Message Listener (Once per mount)
    useEffect(() => {
        const socket = socketService.getSocket();
        if (!socket) return;

        const handleReceive = (msg) => {
            // ===== HARD DEDUP (socket level) =====
            /*if (processedMessagesRef.current.has(msg._id)) return;
            processedMessagesRef.current.add(msg._id);*/
            if (!processedMessagesRef.current.has(msg._id)) {
                processedMessagesRef.current.add(msg._id);
            }

            const senderIdStr = normalizeId(msg.senderId);
            const receiverIdStr = normalizeId(msg.receiverId);
            const msgGroupId = normalizeId(msg.groupId);

            const badgeId = msgGroupId || (senderIdStr === currentUser._id ? receiverIdStr : senderIdStr);

            const currentSelected = selectedUserRef.current;

            const isCurrentConversation =
                currentSelected &&
                (
                    currentSelected.isGroup
                        ? msgGroupId === currentSelected._id
                        : (
                            (senderIdStr === currentSelected._id && receiverIdStr === currentUser._id) ||
                            (senderIdStr === currentUser._id && receiverIdStr === currentSelected._id)
                        )
                );

            // ===== UPDATE SIDEBAR =====
            let previewText = msg.isDeleted
                ? "Tin nhắn đã bị xóa"
                : (msg.fileUrl ? "[Tệp đính kèm]" : msg.content || "");

            if (previewText.length > 30)
                previewText = previewText.substring(0, 30) + "...";

            moveToTop(badgeId, previewText);

            // ===== MAIN LOGIC =====
            if (isCurrentConversation) {
                // Receive SFX: only for messages from other people
                if (senderIdStr && senderIdStr !== currentUser._id) {
                    const path = currentPathRef.current;
                    const isChatRoute = path === '/chat' || path === '/archive';

                    // Rule:
                    // - In-chat sound only when user is on /chat or /archive AND tab is active
                    // - Other-tab sound only when user is on other routes (Dashboard/Friends/Settings/Groups...)
                    if (isChatRoute) {
                        if (isTabActiveRef.current) {
                            playSfx(sfxReceiveInChatRef, { volume: 0.45 });
                        }
                    } else {
                        playSfx(sfxReceiveOtherTabRef, { volume: 0.65 });
                    }
                }

                setMessages(prev => {
                    if (prev.some(m => m._id === msg._id)) return prev;
                    return [...prev, msg];
                });


                if (
                    !currentSelected.isGroup &&
                    senderIdStr === currentSelected._id
                ) {
                    socket.emit('mark_seen', { senderId: senderIdStr });
                }

            } else {
                // Unread counts are now handled globally by Sidebar.jsx 
                // which updates sessionStorage and dispatches syncnet_unread_updated.
            }
        };

        const handleSeen = ({ byUserId }) => {
            const currentSelected = selectedUserRef.current;
            if (currentSelected && !currentSelected.isGroup && byUserId === currentSelected._id) {
                setMessages(prev => prev.map(m => m.status !== 'seen' ? { ...m, status: 'seen' } : m));
            }
        };

        const handlePresence = ({ userId, isOnline }) => {
            const idStr = normalizeId(userId);
            setContacts(prev => prev.map(c => (!c.isGroup && normalizeId(c._id) === idStr) ? { ...c, isOnline } : c));
            if (selectedUserRef.current && !selectedUserRef.current.isGroup && normalizeId(selectedUserRef.current._id) === idStr) {
                setSelectedUser(prev => prev ? { ...prev, isOnline } : null);
            }
        };

        const handleOnlineUsers = (userIds) => {
            setContacts(prev =>
                prev.map(c => ({
                    ...c,
                    isOnline: userIds.includes(c._id)
                }))
            );
            setSelectedUser(prev => {
                if (!prev || prev.isGroup) return prev;
                return {
                    ...prev,
                    isOnline: userIds.includes(prev._id)
                };
            });
        };
        const handleTyping = ({ userId, groupId }) => {
            const currentSelected = selectedUserRef.current;
            if (!currentSelected) return;
            if (currentSelected.isGroup ? groupId === currentSelected._id : userId === currentSelected._id) setPartnerTyping(true);
        };

        const handleStopTyping = ({ userId, groupId }) => {
            const currentSelected = selectedUserRef.current;
            if (!currentSelected) return;
            if (currentSelected.isGroup ? groupId === currentSelected._id : userId === currentSelected._id) setPartnerTyping(false);
        };

        const handleDeleted = ({ messageId, type, userId }) => {
            if (type === 'me' && userId === currentUser._id) {
                setMessages(prev => prev.filter(m => m._id !== messageId));
            } else if (type === 'all') {
                setMessages(prev => prev.map(m => m._id === messageId ? { ...m, isDeleted: true, content: null, fileUrl: null, fileType: 'text', fileName: null } : m));
            }
        };

        const handleReactionUpdate = (payload) => {
            setMessages(prev => prev.map(msg => msg._id === payload.messageId ? { ...msg, reactions: payload.reactions || [] } : msg));
        };

        socket.on('receive_message', handleReceive);
        socket.on('messages_seen', handleSeen);
        socket.on('user_status_change', handlePresence);
        socket.on('online_users', handleOnlineUsers);
        socket.on('user_typing', handleTyping);
        socket.on('user_stop_typing', handleStopTyping);
        socket.on('message_deleted', handleDeleted);
        socket.on('message_reaction', handleReactionUpdate);

        return () => {
            socket.off('receive_message', handleReceive);
            socket.off('messages_seen', handleSeen);
            socket.off('user_status_change', handlePresence);
            socket.off('online_users', handleOnlineUsers);
            socket.off('user_typing', handleTyping);
            socket.off('user_stop_typing', handleStopTyping);
            socket.off('message_deleted', handleDeleted);
            socket.off('message_reaction', handleReactionUpdate);
        };
    }, []);

    // 4. Room Management & History Fetching
    useEffect(() => {
        const socket = socketService.getSocket();
        if (!socket || !selectedUser) return;

        if (selectedUser.isGroup) {
            socket.emit('join_room', selectedUser._id);
        } else {
            socket.emit('join_room', currentUser._id);
            socket.emit('join_room', selectedUser._id);
        }

        setUnreadCounts(prev => ({ ...prev, [selectedUser._id]: 0 }));
        setPartnerTyping(false);
        const endpoint = selectedUser.isGroup
            ? `/messages/group/${selectedUser._id}`
            : `/messages/${selectedUser._id}`;

        let isMounted = true;

        api.get(endpoint)
            .then(res => {
                if (!isMounted) return;

                setMessages(res.data);
            })
            .catch(console.error);

        return () => {
            isMounted = false;
        };

        // Fetch group members for Info Sidebar
        if (selectedUser.isGroup) {
            api.get(`/groups/${selectedUser._id}/members`)
                .then(res => setGroupMembers(res.data))
                .catch(() => setGroupMembers(selectedUser.members || []));
        } else {
            setGroupMembers([]);
        }

        if (!selectedUser.isGroup) {
            socket.emit('mark_seen', { senderId: selectedUser._id });
        }

        // Clear unread counts for this chat
        setUnreadCounts(prev => {
            const next = { ...prev };
            delete next[selectedUser._id];
            return next;
        });

        // Tell Sidebar to check if there are no more unread chats to hide the global dot
        setTimeout(() => window.dispatchEvent(new Event('syncnet_unread_updated')), 100);
    }, [selectedUser]);

    useEffect(() => {
        if (!chatId) {
            setSelectedUser(null);
            return;
        }
        
        const contact = contacts.find(c => c._id === chatId);
        if (contact) {
            setSelectedUser(contact);
        } else if (chatId) {
             // If not in sidebar, maybe it's a new friend
             api.get(`/users/${chatId}`).then(res => {
                 setSelectedUser({ ...res.data, isOnline: false }); // Will sync with socket
             }).catch(() => {});
        }
    }, [chatId, contacts]);

    const handleSelectContact = (contact) => {
        const path = isArchiveMode ? `/archive/${contact._id}` : `/chat/${contact._id}`;
        navigate(path);
    };
    useEffect(() => {
        return () => {
            previewImages.forEach(p => URL.revokeObjectURL(p.url));
        };
    }, [previewImages]);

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

            setMessages(prev => prev.map(msg =>
                msg._id === messageId
                    ? { ...msg, reactions: res.data.reactions || [] }
                    : msg
            ));
        } catch (err) {
            console.error("Toggle reaction failed:", err);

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
            // 1. SEND TEXT
            if (inputText.trim()) {
                const payload = selectedUser.isGroup
                    ? { content: inputText, groupId: selectedUser._id }
                    : { content: inputText, receiverId: selectedUser._id };

                const res = await api.post('/messages', payload);
                playSfx(sfxSentRef, { volume: 0.35 });
                setMessages(prev => {
                    if (prev.some(m => m._id === res.data._id)) return prev;
                    return [...prev, res.data];
                });
                //setMessages(prev => [...prev, res.data]);
                socket?.emit('send_message', res.data);

                let previewText = "Bạn: " + res.data.content;
                if (previewText.length > 30) previewText = previewText.substring(0, 30) + "...";
                moveToTop(selectedUser._id, previewText);
            }

            // 2. SEND MULTIPLE FILES
            // 2. SEND MULTIPLE FILES (PARALLEL)
            if (uploadFiles.length > 0) {

                const formData = new FormData();

                uploadFiles.forEach(file => {
                    formData.append('files', file);
                });

                const uploadRes = await api.post('/upload', formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });

                const uploadedFiles = uploadRes.data.files;

                const messagePromises = uploadedFiles.map(file => {
                    const payload = {
                        content: '',
                        fileUrl: file.url,
                        fileType: getFileType({ type: file.fileType || file.mimetype }),
                        fileName: file.fileName,
                        ...(selectedUser.isGroup
                            ? { groupId: selectedUser._id }
                            : { receiverId: selectedUser._id })
                    };

                    return api.post('/messages', payload);
                });

                const results = await Promise.all(messagePromises);
                const messagesData = results.map(r => r.data);
                playSfx(sfxSentRef, { volume: 0.35 });

                // 1. UPDATE UI NGAY (optimistic render)
                setMessages(prev => {
                    const existingIds = new Set(prev.map(m => m._id));
                    const newMsgs = messagesData.filter(m => !existingIds.has(m._id));
                    return [...prev, ...newMsgs];
                });

                // 2. EMIT SOCKET (CRITICAL FIX)
                messagesData.forEach(msg => {
                    socket?.emit('send_message', msg);
                });
                moveToTop(selectedUser._id, "Bạn: [Tệp đính kèm]");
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

        const apiPath = type === 'me' ? `/messages/${id}/me` : `/messages/${id}/all`;

        api.delete(apiPath)
            .then(() => {
                // Do nothing
            })
            .catch(err => {
                console.error("Delete API failed", err);
                const endpoint = selectedUser.isGroup
                    ? `/messages/group/${selectedUser._id}`
                    : `/messages/${selectedUser._id}`;
                api.get(endpoint).then(res => setMessages(res.data));
            });
    };

    const handleStartCall = (isVideo = false) => {
        if (!selectedUser) return;
        if (selectedUser.isGroup) {
            alert('Tính năng gọi nhóm đang được phát triển vì đây là hệ thống gọi P2P 1-1.');
            return;
        }
        startCall(selectedUser._id, isVideo, selectedUser.name, selectedUser.avatar);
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
            setMessages(prev => {
                if (prev.some(m => m._id === res.data._id)) return prev;
                return [...prev, res.data];
            });
            const socket = socketService.getSocket();
            socket?.emit('send_message', res.data);
            moveToTop(selectedUser._id, "Bạn: [Tệp đính kèm]");
        } catch (err) {
            console.error("voice send failed", err);
        }
    };

    return (
        <div className="flex h-full bg-white dark:bg-cyber-bg overflow-hidden relative w-full">
            {/* Sidebar (Contacts) */}
            <div className={`${selectedUser ? 'hidden md:flex' : 'flex'} w-full md:w-80 border-r dark:border-white/10 flex flex-col bg-gray-50/50 dark:bg-black/20`}>
                <div className="p-4 border-b dark:border-white/10">
                    <h2 className="text-xl font-bold dark:text-white mb-4">Messages</h2>
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
                        <input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search inbox..."
                            className="w-full pl-9 pr-4 py-2 text-sm bg-white dark:bg-white/5 border dark:border-white/10 rounded-xl dark:text-white outline-none focus:border-primary"
                        />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {contacts.filter(c => c.name?.toLowerCase().includes(searchTerm.toLowerCase())).map(contact => (
                        <div
                            key={contact._id}
                            onClick={() => handleSelectContact(contact)}
                            className={`flex items-center justify-between p-3.5 rounded-2xl cursor-pointer transition-all duration-300 relative group mb-1 ${selectedUser?._id === contact._id ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'hover:bg-white dark:hover:bg-white/5 border border-transparent'}`}
                        >
                            <div className="flex items-center gap-3.5 overflow-hidden w-full">
                                <div className="relative shrink-0">
                                    <img
                                        src={contact.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(contact.name || 'U')}&background=6366f1&color=fff`}
                                        className="w-12 h-12 rounded-full object-cover border-2 border-white/20"
                                        alt={contact.name}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setViewingProfileId(contact._id);
                                        }}
                                    />
                                    {!contact.isGroup && contact.isOnline && (
                                        <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white dark:border-cyber-bg shadow-sm"></span>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0 flex flex-col justify-center">
                                    <div className="flex items-center justify-between gap-2">
                                        <h4 className={`font-black text-sm truncate ${selectedUser?._id === contact._id ? 'text-white' : 'dark:text-white'}`}>
                                            {contact.name}
                                        </h4>
                                        <span className={`text-[10px] whitespace-nowrap font-bold opacity-60`}>
                                            {contact.lastTime}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 mt-0.5">
                                        <p className={`text-xs truncate font-medium ${selectedUser?._id === contact._id ? 'text-blue-50' : 'text-gray-500 dark:text-gray-400'}`}>
                                            {contact.lastMessage || (contact.isGroup ? 'Group Chat' : 'Start a conversation')}
                                        </p>
                                        {unreadCounts[contact._id] > 0 && (
                                            <div className="bg-red-500 text-white text-[9px] min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center font-black animate-pulse shadow-md shrink-0">
                                                {unreadCounts[contact._id]}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={(e) => { e.stopPropagation(); setPopoverOpen(popoverOpen === contact._id ? null : contact._id); }}
                                className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-gray-200 dark:hover:bg-white/10 rounded-lg text-gray-500 transition-all shrink-0"
                            >
                                <MoreVertical size={16} />
                            </button>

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

                    {contacts.filter(c => c.name?.toLowerCase().includes(searchTerm.toLowerCase())).length === 0 && (
                        <div className="text-center py-8 text-gray-400">
                            <p className="text-sm">No conversations yet</p>
                            <p className="text-xs mt-1">Start chatting with your friends!</p>
                        </div>
                    )}
                </div>

            </div>

            {/* Chat Area Container */}
            <div className={`${selectedUser ? 'flex' : 'hidden md:flex'} flex-1 flex overflow-hidden bg-white dark:bg-transparent h-full relative`}>
                {/* Main Column (Header + Messages + Input) */}
                <div className="flex-1 flex flex-col min-w-0 border-r dark:border-white/5 relative">
                    {selectedUser?.isGroup ? (
                        <GroupChatContainer
                            group={selectedUser}
                            onGroupUpdate={(updated) => setSelectedUser(prev => prev ? { ...prev, ...updated } : null)}
                        />
                    ) : selectedUser ? (
                        <>
                            {/* Header */}
                            <div className="p-4 border-b dark:border-white/10 flex justify-between items-center bg-white/50 dark:bg-black/20 backdrop-blur-md z-40 shrink-0">
                                <div className="flex items-center gap-3">
                                    {/* Back Button for Mobile */}
                                    <button 
                                        onClick={() => navigate(isArchiveMode ? '/archive' : '/chat')}
                                        className="md:hidden p-2 -ml-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-500"
                                    >
                                        <ChevronLeft size={24} />
                                    </button>
                                    <div className="relative">
                                        <img
                                            src={selectedUser.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedUser.name || 'U')}&background=6366f1&color=fff`}
                                            className="w-10 h-10 rounded-full object-cover cursor-pointer hover:opacity-80 transition"
                                            onClick={() => setViewingProfileId(selectedUser._id)}
                                            onError={(e) => {
                                                e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedUser.name || 'U')}&background=6366f1&color=fff`;
                                            }}
                                        />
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
                                    <button onClick={() => handleStartCall(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Phone size={20} /></button>
                                    <button onClick={() => handleStartCall(true)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Video size={20} /></button>
                                    <button onClick={() => setShowInfoSidebar(!showInfoSidebar)} className={`p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors ${showInfoSidebar ? 'bg-primary/20 text-primary' : 'text-primary'}`}><Info size={20} /></button>
                                </div>
                            </div>

                            {/* Messages Scroller */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-2">
                                {messages.map((msg) => {
                                    if (!msg || !msg._id) return null;

                                    const sender = msg.senderId;
                                    const senderIdStr = normalizeId(sender);
                                    if (!senderIdStr) return null; 

                                    const isMyMsg = senderIdStr === currentUser._id;
                                    const isRevoked = msg.isDeleted === true;

                                    const senderAvatar = (typeof sender === 'object' && sender?.avatar)
                                        ? sender.avatar
                                        : `https://ui-avatars.com/api/?name=${encodeURIComponent(typeof sender === 'object' ? (sender?.name || 'U') : 'U')}`;

                                    const senderName = (typeof sender === 'object' && sender?.name)
                                        ? sender.name
                                        : 'Unknown';

                                    const myReaction = msg.reactions?.find(r => r.userId && normalizeId(r.userId) === currentUser._id);
                                    const sortedReactions = [...(msg.reactions || [])].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
                                    const displayedEmojis = [];
                                    const seen = new Set();
                                    sortedReactions.forEach(r => {
                                        if (r.emoji && !seen.has(r.emoji) && displayedEmojis.length < 3) {
                                            seen.add(r.emoji);
                                            displayedEmojis.push(r);
                                        }
                                    });

                                    return (
                                        <div key={msg._id} className={`flex flex-col ${isMyMsg ? 'items-end' : 'items-start'} group relative`}>
                                            {!isMyMsg && selectedUser.isGroup && <span className="text-[10px] text-gray-400 ml-10 mb-1">{senderName}</span>}
                                            <div className="flex items-end gap-2 max-w-[75%]">
                                                {!isMyMsg && selectedUser.isGroup && (
                                                    <img
                                                        src={senderAvatar}
                                                        alt="avatar"
                                                        className="w-8 h-8 rounded-full object-cover mb-1 cursor-pointer hover:opacity-80 transition"
                                                    />
                                                )}
                                                <div className="flex items-end gap-1">
                                                    {/* Hover tools: left of my bubble, right of other bubble */}
                                                    {!isRevoked && isMyMsg && (
                                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pb-1 mr-2">
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (myReaction) setShowRemoveMenu({ messageId: msg._id });
                                                                    else setShowReactionPicker(showReactionPicker?.messageId === msg._id ? null : { messageId: msg._id });
                                                                }}
                                                                className={`flex items-center justify-center w-7 h-7 rounded-xl shadow-sm border transition-all ${myReaction ? 'bg-gray-800 text-lg border-white/20' : 'bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-sm border dark:border-white/10'}`}
                                                            >
                                                                {myReaction ? myReaction.emoji : <Smile size={16} className="text-gray-400" />}
                                                            </button>

                                                            {!msg.isDeleted && !pendingDeletes[msg._id] && (
                                                                <div className="flex items-center gap-1">
                                                                    <button
                                                                        onClick={() => handleDelete(msg._id, 'all')}
                                                                        className="px-2 h-7 rounded-xl text-[9px] text-red-500 font-black uppercase tracking-tighter hover:bg-red-500/10 transition-colors"
                                                                    >
                                                                        Unsend
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDelete(msg._id, 'me')}
                                                                        className="px-2 h-7 rounded-xl text-[9px] text-gray-500 dark:text-gray-300 font-black uppercase tracking-tighter hover:bg-gray-200/60 dark:hover:bg-white/10 transition-colors"
                                                                    >
                                                                        Delete
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* Message bubble */}
                                                    <div className={`p-3 rounded-2xl shadow-sm relative ${isMyMsg ? 'bg-primary text-white rounded-tr-none' : 'bg-gray-100 dark:bg-white/10 dark:text-white rounded-tl-none border dark:border-white/5'}`}>
                                                        {isRevoked ? (
                                                            <p className="italic text-gray-400 text-sm">Message removed</p>
                                                        ) : (
                                                            <>
                                                                {msg.fileType?.startsWith('image') && <img src={msg.fileUrl} className="rounded-xl mb-2 max-h-64 object-contain" />}
                                                                {msg.fileType?.startsWith('video') && <video controls src={msg.fileUrl} className="rounded-xl mb-2 max-h-64" />}
                                                                {msg.fileType === 'audio' && <audio controls src={msg.fileUrl} className="mb-2" />}
                                                                {msg.fileType === 'file' && <a href={msg.fileUrl} target="_blank" className="text-blue-500 underline flex items-center gap-1 font-bold text-xs"><Paperclip size={14} /> {msg.fileName}</a>}
                                                                {msg.messageType === 'call' && msg.callData && (() => {
                                                                    const isCaller = senderIdStr === currentUser._id;

                                                                    return (
                                                                        <div className="bg-blue-500/10 dark:bg-blue-500/20 p-3 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-2">
                                                                            <Phone size={14} />
                                                                            <div>
                                                                                <p>
                                                                                    {isCaller ? 'Cuộc gọi đi' : 'Cuộc gọi đến'}
                                                                                </p>

                                                                                <p className="opacity-50">
                                                                                    {msg.callData.status === 'missed'
                                                                                        ? (isCaller ? 'Không bắt máy' : 'Nhỡ')
                                                                                        : msg.callData.status === 'rejected'
                                                                                            ? 'Từ chối'
                                                                                            : `${Math.floor((msg.callData.duration || 0) / 60)}p ${(msg.callData.duration || 0) % 60}s`
                                                                                    }
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })()}
                                                                {msg.content && <p className="text-sm whitespace-pre-wrap">{msg.content}</p>}
                                                            </>
                                                        )}
                                                        <div className={`text-[9px] mt-0.5 flex items-center justify-end gap-1 font-bold ${isMyMsg ? 'text-blue-100' : 'text-gray-400'}`}>
                                                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                            {isMyMsg && !selectedUser.isGroup && <span className="opacity-50 uppercase">• {msg.status}</span>}
                                                        </div>
                                                    </div>

                                                    {!isRevoked && !isMyMsg && (
                                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pb-1 ml-2">
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (myReaction) setShowRemoveMenu({ messageId: msg._id });
                                                                    else setShowReactionPicker(showReactionPicker?.messageId === msg._id ? null : { messageId: msg._id });
                                                                }}
                                                                className={`flex items-center justify-center w-7 h-7 rounded-xl shadow-sm border transition-all ${myReaction ? 'bg-gray-800 text-lg border-white/20' : 'bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-sm border dark:border-white/10'}`}
                                                            >
                                                                {myReaction ? myReaction.emoji : <Smile size={16} className="text-gray-400" />}
                                                            </button>

                                                            {!msg.isDeleted && !pendingDeletes[msg._id] && (
                                                                <button
                                                                    onClick={() => handleDelete(msg._id, 'me')}
                                                                    className="px-2 h-7 rounded-xl text-[9px] text-gray-500 dark:text-gray-300 font-black uppercase tracking-tighter hover:bg-gray-200/60 dark:hover:bg-white/10 transition-colors"
                                                                >
                                                                    Delete
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className={`flex items-center gap-2 mt-0.5 ${isMyMsg ? 'mr-2 justify-end' : 'ml-2 justify-start'} min-h-[20px]`}>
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
                                            </div>

                                            {showReactionPicker?.messageId === msg._id && (
                                                <div className="absolute bottom-full left-0 z-[60] mb-2"><EmojiPicker onEmojiClick={(emojiData) => handleToggleReaction(msg._id, emojiData.emoji)} width={280} height={350} previewConfig={{ showPreview: false }} skinTonesDisabled /></div>
                                            )}
                                            {showRemoveMenu?.messageId === msg._id && (
                                                <div className={`absolute z-[80] bottom-full mb-2 bg-[#1F1F1F] rounded-xl shadow-2xl py-1 w-44 border border-white/10 overflow-hidden ${isMyMsg ? 'right-0' : 'left-0'}`}>
                                                    <button onClick={(e) => { e.stopPropagation(); handleToggleReaction(msg._id, myReaction.emoji); setShowRemoveMenu(null); }} className="w-full text-left px-4 py-2.5 text-red-400 hover:bg-white/10 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest"><Trash size={14} /> Remove reaction</button>
                                                    <button onClick={(e) => { e.stopPropagation(); setShowRemoveMenu(null); }} className="w-full text-left px-4 py-2.5 hover:bg-white/10 text-gray-400 text-[10px] font-black uppercase tracking-widest"><X size={14} /> Cancel</button>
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
                            <div className="w-24 h-24 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-8 shadow-2xl shadow-primary/20">
                                <MessageCircle size={44} strokeWidth={2.2} />
                            </div>
                            <h3 className="text-3xl font-black tracking-tight mb-3 uppercase">Your Messages</h3>
                            <p className="text-sm font-medium opacity-60 max-w-[280px] leading-relaxed">Chọn một người bạn từ danh sách bên trái để bắt đầu cuộc trò chuyện.</p>
                        </div>
                    )}
                </div>

                {/* Right Sidebar */}
                {selectedUser && showInfoSidebar && (
                    <div className="fixed inset-0 z-[100] md:relative md:inset-auto md:z-30 w-full md:w-80 bg-white dark:bg-[#1a1a1a] md:bg-white/60 md:dark:bg-black/20 md:backdrop-blur-2xl flex flex-col border-l dark:border-white/5 overflow-y-auto animate-in slide-in-from-right duration-300">
                        {/* Mobile Header for Sidebar */}
                        <div className="md:hidden flex items-center justify-between p-4 border-b dark:border-white/10">
                            <h3 className="font-bold dark:text-white">Thông tin</h3>
                            <button onClick={() => setShowInfoSidebar(false)} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500"><X size={20} /></button>
                        </div>

                        {/* ── Profile Header ── */}
                        <div className="flex flex-col items-center pt-8 pb-6 px-6">
                            <div className="relative mb-4">
                                <img src={selectedUser.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedUser.name)}&background=6366f1&color=fff`} className="w-20 h-20 rounded-full object-cover border-4 border-primary/30 shadow-xl" />
                                {!selectedUser.isGroup && selectedUser.isOnline && <span className="absolute bottom-1 right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white dark:border-gray-900"></span>}
                            </div>
                            <h2 className="text-base font-black dark:text-white text-gray-900 text-center leading-tight">{selectedUser.name}</h2>
                            <p className={`text-[10px] font-bold uppercase tracking-widest mt-1 ${selectedUser.isGroup ? 'text-gray-400' : selectedUser.isOnline ? 'text-green-500' : 'text-gray-400'
                                }`}>
                                {selectedUser.isGroup ? `${groupMembers.length} thành viên` : selectedUser.isOnline ? 'Đang hoạt động' : 'Không hoạt động'}
                            </p>

                            {/* Add member button — only for groups */}
                            {selectedUser.isGroup && (
                                <button
                                    onClick={() => { setShowAddMemberModal(true); setSelectedNewMembers([]); setAddMemberSearch(''); }}
                                    className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition-colors"
                                >
                                    <UserPlus size={13} /> Thêm thành viên
                                </button>
                            )}
                        </div>

                        <div className="flex-1 px-4 pb-6 space-y-5">

                            {/* ── Group Members ── */}
                            {selectedUser.isGroup && groupMembers.length > 0 && (
                                <div>
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 px-1">Thành viên</p>
                                    <div className="space-y-0.5">
                                        {groupMembers.map((m, idx) => {
                                            if (!m) return null;
                                            const memberId = m._id?.toString();
                                            const isSelf = memberId === currentUser._id;
                                            const isFriendAlready = friends.some(f => f._id === memberId || f._id?.toString() === memberId);
                                            const hasSentRequest = sentRequests.has(memberId);

                                            const handleSendRequest = async (e) => {
                                                e.stopPropagation();
                                                try {
                                                    await api.post(`/users/friend-request/${memberId}`);
                                                    setSentRequests(prev => new Set([...prev, memberId]));
                                                } catch (err) {
                                                    console.error('Gửi lời mời thất bại:', err);
                                                }
                                            };

                                            return (
                                                <div key={memberId || idx} className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/50 dark:hover:bg-white/5 transition-colors group">
                                                    <img
                                                        src={m.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(m.name || 'U')}&background=6366f1&color=fff`}
                                                        className="w-8 h-8 rounded-full object-cover shrink-0"
                                                        alt={m.name}
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-sm font-semibold dark:text-white text-gray-800 truncate">{m.name}</p>
                                                    </div>
                                                    {/* Online dot */}
                                                    {m.isOnline && !isSelf && isFriendAlready && (
                                                        <span className="w-2 h-2 bg-green-500 rounded-full shrink-0"></span>
                                                    )}
                                                    {/* Add friend button */}
                                                    {!isSelf && !isFriendAlready && (
                                                        <button
                                                            onClick={handleSendRequest}
                                                            disabled={hasSentRequest}
                                                            title={hasSentRequest ? 'Đã gửi lời mời' : 'Kết bạn'}
                                                            className={`shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${hasSentRequest
                                                                ? 'bg-gray-100 dark:bg-white/5 text-gray-400 cursor-default'
                                                                : 'bg-primary/10 hover:bg-primary text-primary hover:text-white'
                                                                }`}
                                                        >
                                                            <UserPlus size={11} />
                                                            {hasSentRequest ? 'Đã gửi' : 'Kết bạn'}
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* ── Media Gallery ── */}
                            {(() => {
                                const mediaMessages = messages.filter(m => m.fileType === 'image' && m.fileUrl);
                                return (
                                    <div>
                                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 px-1">File phương tiện</p>
                                        {mediaMessages.length === 0 ? (
                                            <div className="rounded-xl border border-dashed border-gray-200 dark:border-white/10 p-5 flex flex-col items-center gap-2 text-gray-400">
                                                <ImageIcon size={22} strokeWidth={1.5} />
                                                <p className="text-xs">Chưa có ảnh nào</p>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-3 gap-1.5">
                                                {mediaMessages.slice(-12).map((m, i) => (
                                                    <a key={m._id || i} href={m.fileUrl} target="_blank" rel="noreferrer" className="aspect-square rounded-lg overflow-hidden block hover:opacity-80 transition-opacity">
                                                        <img src={m.fileUrl} className="w-full h-full object-cover" />
                                                    </a>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* ── Unfriend button (DM only) ── */}
                            {!selectedUser.isGroup && (
                                <button
                                    onClick={() => { setUnfriendConfirm(selectedUser); setShowUnfriendModal(true); }}
                                    className="w-full py-3 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-xl font-bold text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 border border-red-500/20 active:scale-95"
                                >
                                    <UserMinus size={15} /> Hủy kết bạn
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* ── Add Member Modal ── */}
                {showAddMemberModal && selectedUser?.isGroup && (
                    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddMemberModal(false)}>
                        <div className="bg-white dark:bg-[#1a1a1a] w-full max-w-sm rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-white/10">
                                <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center"><UserPlus size={14} className="text-primary" /></div>
                                    <h3 className="font-bold text-gray-900 dark:text-white text-sm">Thêm thành viên</h3>
                                </div>
                                <button onClick={() => setShowAddMemberModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 text-gray-400 transition-colors"><X size={16} /></button>
                            </div>
                            <div className="p-4 space-y-3">
                                <div className="relative">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        value={addMemberSearch}
                                        onChange={e => setAddMemberSearch(e.target.value)}
                                        placeholder="Tìm bạn bè..."
                                        className="w-full pl-9 pr-4 py-2.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-gray-400"
                                    />
                                </div>
                                <div className="max-h-52 overflow-y-auto space-y-0.5">
                                    {friends
                                        .filter(f => !groupMembers.some(m => m._id === f._id))
                                        .filter(f => f.name?.toLowerCase().includes(addMemberSearch.toLowerCase()))
                                        .map(f => {
                                            const isSelected = selectedNewMembers.includes(f._id);
                                            return (
                                                <div key={f._id} onClick={() => setSelectedNewMembers(prev => isSelected ? prev.filter(id => id !== f._id) : [...prev, f._id])} className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all ${isSelected ? 'bg-primary/10 dark:bg-primary/20' : 'hover:bg-gray-50 dark:hover:bg-white/5'}`}>
                                                    <div className="flex items-center gap-3">
                                                        <img src={f.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(f.name)}&background=6366f1&color=fff`} className="w-8 h-8 rounded-full object-cover" />
                                                        <span className="text-sm font-semibold text-gray-800 dark:text-white">{f.name}</span>
                                                    </div>
                                                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? 'bg-primary border-primary' : 'border-gray-300 dark:border-white/20'}`}>
                                                        {isSelected && <Check size={10} strokeWidth={3} className="text-white" />}
                                                    </div>
                                                </div>
                                            );
                                        })
                                    }
                                </div>
                                <button
                                    disabled={selectedNewMembers.length === 0 || isAddingMembers}
                                    onClick={async () => {
                                        setIsAddingMembers(true);
                                        try {
                                            await api.post(`/groups/${selectedUser._id}/members`, { members: selectedNewMembers });
                                            const res = await api.get(`/groups/${selectedUser._id}/members`);
                                            setGroupMembers(res.data);
                                            setShowAddMemberModal(false);
                                        } catch (e) { console.error(e); }
                                        finally { setIsAddingMembers(false); }
                                    }}
                                    className="w-full py-3 bg-primary text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                                >
                                    {isAddingMembers ? 'Đang thêm...' : `Thêm ${selectedNewMembers.length > 0 ? `(${selectedNewMembers.length})` : ''}`}
                                </button>
                            </div>
                        </div>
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
                        <p className="text-gray-500 dark:text-gray-400 mb-10 text-sm font-medium leading-relaxed">Bạn có chắc chắn muốn hủy kết bạn với <br /><b className="text-lg dark:text-white font-black">{unfriendConfirm.name}</b>?</p>
                        <div className="flex gap-4">
                            <button onClick={() => { setShowUnfriendModal(false); setUnfriendConfirm(null); }} className="flex-1 px-6 py-4 bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-white rounded-2xl font-black uppercase tracking-widest text-[10px] transition">Cancel</button>
                            <button onClick={() => { handleUnfriend(); setShowUnfriendModal(false); }} className="flex-1 px-6 py-4 bg-red-500 hover:bg-red-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-red-500/30 transition active:scale-95">Confirm</button>
                        </div>
                    </div>
                </div>
            )}



            {viewingProfileId && (
                <ProfilePopup
                    userId={viewingProfileId}
                    onClose={() => setViewingProfileId(null)}
                    currentFriends={friends}
                    onChat={(user) => {
                        navigate(`/chat/${user._id}`);
                        setViewingProfileId(null);
                    }}
                />
            )}

        </div>
    );
}