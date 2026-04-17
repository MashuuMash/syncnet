import { useState, useEffect, useMemo } from 'react';
import { X, MessageCircle, UserPlus, Loader2 } from 'lucide-react';
import api from '../lib/axios';
import { socketService } from '../lib/socket';

export default function ProfilePopup({ userId, onClose, currentFriends = [], onAddFriend, onChat }) {
    const [userData, setUserData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [requestSent, setRequestSent] = useState(false);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);
        api.get(`/users/${userId}`)
            .then(res => {
                if (isMounted) {
                    setUserData(res.data);
                    setLoading(false);
                }
            })
            .catch(err => {
                console.error('Error fetching user profile', err);
                if (isMounted) setLoading(false);
            });
        
        return () => { isMounted = false; };
    }, [userId]);

    const isFriend = useMemo(() => {
        const targetId = userId?.toString();
        return currentFriends.some(f => {
            const id = (typeof f === 'string' || typeof f === 'number') ? f : f?._id;
            return id?.toString() === targetId;
        });
    }, [currentFriends, userId]);
    
    // Check if the viewed user is ME
    const myId = JSON.parse(localStorage.getItem('user'))?._id;
    const isMe = myId === userId;

    // Realtime presence for popup (respects ghost mode via backend events)
    useEffect(() => {
        const socket = socketService.getSocket();
        if (!socket || !userId) return;

        const handlePresence = ({ userId: changedId, isOnline }) => {
            if (changedId?.toString() !== userId?.toString()) return;
            setUserData(prev => prev ? { ...prev, isOnline } : prev);
        };

        socket.on('user_status_change', handlePresence);
        return () => socket.off('user_status_change', handlePresence);
    }, [userId]);

    const isActuallyOnline = !!(userData?.isOnline && !userData?.hideOnlineStatus);

    const handleAddFriend = async () => {
        if (requestSent) return;
        try {
            await api.post(`/users/friend-request/${userId}`);
            setRequestSent(true);
            if (onAddFriend) onAddFriend(userId);
        } catch (e) {
            console.error('Failed to send request', e);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in" onClick={onClose}>
            <div 
                className="w-full max-w-sm bg-white dark:bg-surface-dark border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden relative animate-in slide-in-from-bottom-4 zoom-in-95 cursor-default"
                onClick={e => e.stopPropagation()} 
            >
                {/* Header Banner - Lấy màu giả lập (hoặc dùng cover image nếu có tương lai) */}
                <div className="h-24 bg-primary/20 backdrop-blur-md relative">
                    <button 
                        onClick={onClose}
                        className="absolute top-3 right-3 p-1.5 bg-black/20 hover:bg-black/40 text-white rounded-full transition-colors"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Avatar Overlay */}
                <div className="relative px-6 pb-2 -mt-12">
                    <div className="relative inline-block">
                        <div className="w-24 h-24 rounded-full border-4 border-white dark:border-surface-dark overflow-hidden bg-gray-100">
                            {loading ? (
                                <div className="w-full h-full flex items-center justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
                            ) : (
                                <img
                                    src={userData?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(userData?.name || 'U')}&background=6366f1&color=fff`}
                                    alt="avatar"
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                        e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(userData?.name || 'U')}&background=6366f1&color=fff`;
                                    }}
                                />
                            )}
                        </div>
                        {/* Status badge */}
                        <div
                            className={`absolute bottom-1 right-1 w-6 h-6 border-4 border-white dark:border-surface-dark rounded-full ${isActuallyOnline ? 'bg-green-500' : 'bg-gray-400'}`}
                            title={isActuallyOnline ? 'Online' : 'Offline'}
                        />
                    </div>
                </div>

                {/* User Info Section */}
                <div className="px-6 pb-6">
                    {loading ? (
                        <div className="space-y-2 mt-2">
                            <div className="h-6 bg-gray-200 dark:bg-white/10 rounded w-1/2 animate-pulse"></div>
                            <div className="h-4 bg-gray-200 dark:bg-white/10 rounded w-1/3 animate-pulse"></div>
                        </div>
                    ) : (
                        <>
                            <div className="flex justify-between items-start mt-2">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900 dark:text-white leading-tight">
                                        {userData?.name || 'Unknown User'}
                                    </h3>
                                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                        {userData?.email || 'N/A'}
                                    </p>
                                    <p className="text-xs font-bold mt-1">
                                        <span className={isActuallyOnline ? 'text-green-500' : 'text-gray-400'}>
                                            {isActuallyOnline ? 'ONLINE' : 'OFFLINE'}
                                        </span>
                                        {userData?.hideOnlineStatus && (
                                            <span className="text-gray-400"> • GHOST MODE</span>
                                        )}
                                    </p>
                                </div>
                            </div>

                            {/* Bio / About Me */}
                            <div className="mt-4 bg-gray-50 dark:bg-black/20 rounded-xl p-3 border border-gray-100 dark:border-white/5">
                                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">About Me</h4>
                                <p className="text-sm text-gray-800 dark:text-gray-200 leading-relaxed font-medium">
                                    {userData?.bio || <span className="text-gray-400 italic">No bio written yet.</span>}
                                </p>
                            </div>

                            {/* Divider */}
                            <div className="h-px w-full bg-gray-100 dark:bg-white/10 my-5"></div>

                            {/* Action Buttons */}
                            {!isMe && (
                                <div className="flex gap-3">
                                    <button 
                                        onClick={() => {
                                            if (onChat) onChat(userData);
                                            onClose();
                                        }}
                                        className="flex-1 bg-primary hover:bg-primary-hover text-white py-2.5 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
                                    >
                                        <MessageCircle size={18} /> Nhắn tin
                                    </button>

                                    {!isFriend && (
                                        <button 
                                            onClick={handleAddFriend}
                                            disabled={requestSent}
                                            className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 border shadow-sm ${
                                                requestSent 
                                                ? 'bg-gray-100 text-gray-400 border-transparent cursor-not-allowed dark:bg-white/5' 
                                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 dark:bg-surface-dark dark:text-white dark:border-white/10 dark:hover:bg-white/5'
                                            }`}
                                        >
                                            <UserPlus size={18} /> {requestSent ? 'Đã gửi lời mời' : 'Kết bạn'}
                                        </button>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
