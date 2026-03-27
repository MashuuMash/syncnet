import { useState, useEffect } from 'react';
import { Search, MoreVertical, MessageSquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';

export default function Friends() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await api.get(`/users?search=${search}`);
        setUsers(res.data);
      } catch (error) {
        console.error("Failed to fetch friends", error);
      }
    };
    fetchUsers();

    // Listen for real-time status changes
    const socket = socketService.getSocket();
    if (socket) {
      const handlePresence = ({ userId, isOnline }) => {
        setUsers(prev => prev.map(u => u._id === userId ? { ...u, isOnline } : u));
      };
      socket.on('user_status_change', handlePresence);
      return () => socket.off('user_status_change', handlePresence);
    }
  }, [search]);

  const handleChat = (user) => {
    navigate('/chat', { state: { selectedUser: user } });
  };

  return (
    <div className="p-8 max-w-4xl mx-auto w-full h-full flex flex-col">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-2xl font-bold dark:text-white">People</h2>
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users by name or email..." 
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-white/5 border dark:border-white/10 rounded-full dark:text-white outline-none focus:border-primary" 
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-2 grid gap-4 grid-cols-1 md:grid-cols-2">
        {users.map(u => (
          <div key={u._id} className="p-4 bg-white dark:bg-white/5 rounded-2xl border dark:border-white/10 flex justify-between items-center hover:shadow-lg transition-all transform hover:-translate-y-1">
            <div className="flex items-center gap-4">
              <img src={u.avatar} alt={u.name} className="w-12 h-12 rounded-full object-cover" />
              <div>
                <h4 className="font-bold dark:text-white">{u.name}</h4>
                <p className={`text-xs font-bold mt-1 ${u.isOnline ? 'text-green-500' : 'text-gray-500'}`}>
                  {u.isOnline ? 'Online' : 'Offline'}
                </p>
              </div>
            </div>
            
            <div className="flex gap-2">
              <button onClick={() => handleChat(u)} className="p-3 bg-primary/10 text-primary hover:bg-primary hover:text-white rounded-full transition-colors tooltip" title="Chat with user">
                <MessageSquare size={18} />
              </button>
              <button className="p-3 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full dark:text-white transition-colors">
                <MoreVertical size={18} />
              </button>
            </div>
          </div>
        ))}
        {users.length === 0 && (
            <div className="col-span-full text-center text-gray-500 py-10">
                No users found. Try searching a different name.
            </div>
        )}
      </div>
    </div>
  );
}