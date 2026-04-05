import { useState, useEffect } from 'react';
import { Search, MoreVertical, MessageSquare, UserPlus, Check, X, Users as UsersIcon, Inbox } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';

export default function Friends() {
  const [activeTab, setActiveTab] = useState('EXPLORE');
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [search, setSearch] = useState('');
  const [sentRequests, setSentRequests] = useState([]); // ✅ NEW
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

  // ✅ FIX CHÍNH
  const handleAction = async (action, id) => {
    try {
      await api.post(`/users/${action}/${id}`);

      if (action === 'friend-request') {
        setSentRequests(prev => [...prev, id]);
      }

      fetchUsers();
    } catch (e) {
      console.error(e);
    }
  }

  if (!currentUser) return null;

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
          className={`pb-2 px-4 font-bold border-b-2 ${activeTab === 'EXPLORE' ? 'border-primary text-primary' : 'text-gray-400'}`}
        >
          Explore Network
        </button>
        <button
          onClick={() => setActiveTab('REQUESTS')}
          className={`pb-2 px-4 font-bold border-b-2 ${activeTab === 'REQUESTS' ? 'border-primary text-primary' : 'text-gray-400'}`}
        >
          Friend Requests
          {currentUser.friendRequests.length > 0 && (
            <span className="ml-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
              {currentUser.friendRequests.length}
            </span>
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto pr-2">
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
          {displayUsers.map(u => {
            const isFriend = currentUser.friends.includes(u._id);

            return (
              <div key={u._id} className="p-4 bg-white dark:bg-white/5 rounded-2xl border flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <img src={u.avatar} className="w-14 h-14 rounded-full" />
                  <div>
                    <h4 className="font-bold dark:text-white">{u.name}</h4>
                    <p className={`text-xs ${u.isOnline ? 'text-green-500' : 'text-gray-500'}`}>
                      {u.isOnline ? 'Active Now' : 'Offline'}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  {activeTab === 'EXPLORE' && (
                    <>
                      {isFriend ? (
                        <button onClick={() => handleChat(u)} className="px-4 py-2 bg-primary text-white rounded-xl">
                          Message
                        </button>
                      ) : sentRequests.includes(u._id) ? (
                        <span className="px-4 py-2 text-xs text-gray-400 font-bold">
                          Request Sent
                        </span>
                      ) : (
                        <button onClick={() => handleAction('friend-request', u._id)} className="p-3 bg-gray-100 rounded-xl">
                          <UserPlus size={18} />
                        </button>
                      )}
                    </>
                  )}

                  {activeTab === 'REQUESTS' && (
                    <>
                      <button onClick={() => handleAction('friend-accept', u._id)} className="p-2 bg-green-500 text-white rounded-xl">
                        <Check size={18} />
                      </button>
                      <button onClick={() => handleAction('friend-reject', u._id)} className="p-2 bg-red-500 text-white rounded-xl">
                        <X size={18} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  );
}