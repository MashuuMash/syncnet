import { useState, useEffect } from 'react';
import { Search, MoreVertical, MessageSquare, UserPlus, Check, X, Users as UsersIcon, UserCheck, Inbox } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';

export default function Friends() {
  const [activeTab, setActiveTab] = useState('EXPLORE'); // 'EXPLORE' | 'REQUESTS'
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [search, setSearch] = useState('');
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

  if (!currentUser) return null;

  // Render logic filtering
  const displayUsers = activeTab === 'EXPLORE' 
      ? users.filter(u => !currentUser.friendRequests.includes(u._id))
      : users.filter(u => currentUser.friendRequests.includes(u._id));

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

      <div className="flex gap-4 mb-6 border-b dark:border-white/10 pb-2">
          <button 
              onClick={() => setActiveTab('EXPLORE')}
              className={`pb-2 px-4 font-bold border-b-2 transition-colors ${activeTab === 'EXPLORE' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-white'}`}
          >
              Explore Network
          </button>
          <button 
              onClick={() => setActiveTab('REQUESTS')}
              className={`pb-2 px-4 font-bold border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'REQUESTS' ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-white'}`}
          >
              Friend Requests 
              {currentUser.friendRequests.length > 0 && (
                  <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{currentUser.friendRequests.length}</span>
              )}
          </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-2 overflow-x-hidden">
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
            {displayUsers.map(u => {
                const isFriend = currentUser.friends.includes(u._id);
                // Cannot detect if out-going request unless we expose it on the users model or getMe, but can hack frontend state or ignore for MVP.
                // Assuming "Add Friend" sends a request without visual UI swap until reload for MVP since Backend lacks sent requests array tracking tracking unless we query Target User.
                
                return (
                    <div key={u._id} className="p-4 bg-white dark:bg-white/5 rounded-2xl border dark:border-white/10 flex justify-between items-center hover:shadow-lg transition-all transform hover:-translate-y-0.5">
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
                        
                        <div className="flex gap-2">
                            {activeTab === 'EXPLORE' && (
                                <>
                                    {isFriend ? (
                                        <button onClick={() => handleChat(u)} className="px-4 py-2 bg-primary/10 text-primary font-bold hover:bg-primary hover:text-white rounded-xl transition-colors flex items-center gap-2">
                                            <MessageSquare size={18} /> Message
                                        </button>
                                    ) : (
                                        <button onClick={() => handleAction('friend-request', u._id)} className="p-3 bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 rounded-xl transition-colors tooltip" title="Add Friend">
                                            <UserPlus size={18} />
                                        </button>
                                    )}
                                </>
                            )}
                            
                            {activeTab === 'REQUESTS' && (
                                <div className="flex gap-2">
                                    <button onClick={() => handleAction('friend-accept', u._id)} className="p-2.5 bg-green-500/10 text-green-600 hover:bg-green-500 hover:text-white rounded-xl transition-colors tooltip" title="Accept">
                                        <Check size={20} />
                                    </button>
                                    <button onClick={() => handleAction('friend-reject', u._id)} className="p-2.5 bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white rounded-xl transition-colors tooltip" title="Decline">
                                        <X size={20} />
                                    </button>
                                </div>
                            )}
                            
                            <button className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-xl dark:text-white transition-colors">
                            <MoreVertical size={18} />
                            </button>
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