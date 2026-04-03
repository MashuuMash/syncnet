import { useState, useEffect } from 'react';
import { Search, MoreVertical, MessageSquare, UserPlus, Check, X, Users as UsersIcon, UserCheck, Inbox, Clock, UserMinus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';

export default function Friends() {
  const [activeTab, setActiveTab] = useState('FRIENDS'); // 'FRIENDS' | 'REQUESTS' | 'PENDING'
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [search, setSearch] = useState('');
  const [popoverId, setPopoverId] = useState(null);
  const [unfriendConfirm, setUnfriendConfirm] = useState(null);
  const navigate = useNavigate();

  const fetchUsers = async () => {
    try {
      const [usersRes, meRes] = await Promise.all([
           api.get(`/users?search=${search}`),
           api.get(`/users/me`)
      ]);
      setUsers(usersRes.data);
      setCurrentUser(meRes.data);
    } catch (error) {
      console.error("Failed to fetch friends", error);
    }
  };

  useEffect(() => {
    fetchUsers();

    const socket = socketService.getSocket();
    if (socket) {
      const handlePresence = ({ userId, isOnline }) => {
        setUsers(prev => prev.map(u => u._id === userId ? { ...u, isOnline } : u));
      };
      
      const refreshList = () => { fetchUsers(); };

      socket.on('user_status_change', handlePresence);
      socket.on('friend_request_received', refreshList);
      socket.on('friend_request_accepted', refreshList);

      return () => {
          socket.off('user_status_change', handlePresence);
          socket.off('friend_request_received', refreshList);
          socket.off('friend_request_accepted', refreshList);
      }
    }
  }, [search]);

  const handleChat = (user) => navigate('/chat', { state: { selectedUser: user } });
  
  const handleAction = async (action, id) => {
      try {
          await api.post(`/users/${action}/${id}`);
          fetchUsers();
      } catch(e) { console.error(e); }
  }

  const handleUnfriend = async () => {
      if (!unfriendConfirm) return;
      try {
          await api.post(`/users/unfriend/${unfriendConfirm._id}`);
          fetchUsers();
          setUnfriendConfirm(null);
      } catch(e) { console.error(e); }
  };

  if (!currentUser) return null;

  // Render logic filtering
  const isSearching = search.trim().length > 0;
  let displayUsers = [];
  
  if (isSearching) {
      displayUsers = users;
  } else {
      if (activeTab === 'FRIENDS') {
          displayUsers = users.filter(u => currentUser.friends.includes(u._id));
      } else if (activeTab === 'REQUESTS') {
          displayUsers = users.filter(u => currentUser.friendRequests.includes(u._id));
      } else if (activeTab === 'PENDING') {
          displayUsers = users.filter(u => u.friendRequests?.includes(currentUser._id));
      }
  }

  return (
    <div className="p-8 max-w-5xl mx-auto w-full h-full flex flex-col">
      <div className="flex justify-between items-center mb-8">
        <div>
            <h2 className="text-3xl font-black dark:text-white flex items-center gap-3"><UsersIcon /> People</h2>
            <p className="text-gray-500 mt-2">Connect and add friends securely to your network</p>
        </div>
        <div className="relative w-72">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users by name or email..." 
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-white/5 border dark:border-white/10 rounded-full dark:text-white outline-none focus:border-primary shadow-sm" 
          />
        </div>
      </div>

      {!isSearching && (
      <div className="flex gap-6 mb-6 border-b dark:border-white/10 pb-2">
          <button 
              onClick={() => setActiveTab('FRIENDS')}
              className={`pb-2 px-2 font-bold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'FRIENDS' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-white'}`}
          >
              <UsersIcon size={18} /> My Friends
          </button>
          <button 
              onClick={() => setActiveTab('REQUESTS')}
              className={`pb-2 px-2 font-bold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'REQUESTS' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-white'}`}
          >
              <Inbox size={18} /> Incoming Requests 
              {currentUser.friendRequests.length > 0 && (
                  <span className="bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">{currentUser.friendRequests.length}</span>
              )}
          </button>
          <button 
              onClick={() => setActiveTab('PENDING')}
              className={`pb-2 px-2 font-bold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'PENDING' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-white'}`}
          >
              <Clock size={18} /> Pending Sent
          </button>
      </div>
      )}

      {isSearching && (
          <div className="mb-4 text-gray-500 font-bold dark:text-gray-400">
              Search results for "{search}"
          </div>
      )}

      <div className="flex-1 overflow-y-auto pr-2 overflow-x-hidden relative" onClick={() => setPopoverId(null)}>
        <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-2">
            {displayUsers.map(u => {
                const isFriend = currentUser.friends.includes(u._id);
                const isIncoming = currentUser.friendRequests.includes(u._id);
                const isOutgoing = u.friendRequests?.includes(currentUser._id);
                
                return (
                    <div key={u._id} className="p-4 bg-white dark:bg-white/5 rounded-2xl border dark:border-white/10 flex justify-between items-center hover:shadow-lg transition-all transform hover:-translate-y-0.5 relative group">
                        <div className="flex items-center gap-4">
                            <div className="relative">
                                <img src={u.avatar} alt={u.name} className="w-14 h-14 rounded-full object-cover" />
                                {u.isOnline && <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white dark:border-gray-900 rounded-full"></span>}
                            </div>
                            <div>
                                <h4 className="font-bold text-lg dark:text-white leading-tight">{u.name}</h4>
                                <p className={`text-xs font-bold mt-1 ${u.isOnline ? 'text-green-500' : 'text-gray-500'}`}>
                                    {u.isOnline ? 'Active Now' : 'Offline'}
                                </p>
                            </div>
                        </div>
                        
                        <div className="flex gap-2 relative">
                            {isFriend ? (
                                <>
                                    <button onClick={() => handleChat(u)} className="px-4 py-2 bg-primary/10 text-primary font-bold hover:bg-primary hover:text-white rounded-xl transition-colors flex items-center gap-2">
                                        <MessageSquare size={18} /> Message
                                    </button>
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); setPopoverId(popoverId === u._id ? null : u._id) }} 
                                        className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-xl text-gray-500 dark:text-gray-300 transition-colors"
                                    >
                                        <MoreVertical size={18} />
                                    </button>
                                    
                                    {/* Unfriend Menu Popover */}
                                    {popoverId === u._id && (
                                        <div className="absolute right-0 top-12 w-48 bg-white dark:bg-gray-800 shadow-xl border dark:border-white/10 rounded-xl overflow-hidden z-20">
                                            <button onClick={() => setUnfriendConfirm(u)} className="w-full text-left px-4 py-3 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition font-bold">
                                                Hủy kết bạn
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : isIncoming ? (
                                <div className="flex gap-2">
                                    <button onClick={() => handleAction('friend-accept', u._id)} className="p-2.5 bg-green-500 text-white rounded-xl hover:scale-105 transition-transform tooltip" title="Accept">
                                        <Check size={18} />
                                    </button>
                                    <button onClick={() => handleAction('friend-reject', u._id)} className="p-2.5 bg-gray-100 hover:bg-red-100 text-gray-500 hover:text-red-500 dark:bg-white/5 dark:hover:bg-red-500/20 rounded-xl transition-colors tooltip" title="Decline">
                                        <X size={18} />
                                    </button>
                                </div>
                            ) : isOutgoing ? (
                                <button onClick={() => handleAction('cancel-request', u._id)} className="px-4 py-2 bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500 hover:text-white rounded-xl font-bold transition-colors">
                                    Hủy lời mời
                                </button>
                            ) : (
                                <button onClick={() => handleAction('friend-request', u._id)} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-gray-200 font-bold rounded-xl transition-colors flex items-center gap-2">
                                    <UserPlus size={18} /> Add
                                </button>
                            )}
                        </div>
                    </div>
                )
            })}
            
            {displayUsers.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center text-gray-500 py-20 opacity-50">
                    <Inbox className="w-16 h-16 mb-4" />
                    <p className="text-xl font-bold">No users found</p>
                    <p className="text-sm mt-2">{activeTab === 'REQUESTS' ? "You're all caught up! No pending requests." : "Try searching a different name."}</p>
                </div>
            )}
        </div>
      </div>
    </div>
  );
}