import { useState, useEffect } from 'react';
import { Users, Plus, Hash } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Modal from '../components/shared/Modal';
import api from '../lib/axios';

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [isCreateModalOpen, setCreateModalOpen] = useState(false);
  
  // Create Group Form State
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);

  const navigate = useNavigate();

  useEffect(() => {
    // Fetch user's groups
    api.get('/groups').then(res => setGroups(res.data)).catch(console.error);
    // Fetch all users for selection
    api.get('/users').then(res => setUsers(res.data)).catch(console.error);
  }, []);

  const handleCreateGroup = async () => {
      if (!groupName.trim()) return;
      
      try {
          const res = await api.post('/groups', {
              name: groupName,
              members: selectedMembers
          });
          setGroups(prev => [...prev, res.data]);
          setCreateModalOpen(false);
          setGroupName('');
          setSelectedMembers([]);
      } catch (err) {
          console.error(err);
      }
  };

  const toggleMember = (userId) => {
      setSelectedMembers(prev => 
         prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
      );
  };

  const handleOpenChat = (group) => {
      const chatGroup = {
          ...group,
          isGroup: true,
          avatar: 'https://ui-avatars.com/api/?name=Group&background=random'
      };
      navigate('/chat', { state: { selectedUser: chatGroup } });
  };

  return (
    <div className="flex h-full relative">
      <div className="w-80 border-r dark:border-white/10 p-4 flex flex-col h-full bg-gray-50/50 dark:bg-black/20">
        <button 
          onClick={() => setCreateModalOpen(true)}
          className="w-full py-3 bg-primary/10 text-primary border border-primary/20 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-primary hover:text-white transition-all mb-4"
        >
          <Plus size={20} /> Create New Group
        </button>
        
        <div className="flex-1 overflow-y-auto space-y-2">
          <p className="text-xs font-bold text-gray-500 uppercase px-2 mb-2">Your Groups</p>
          {groups.map(g => (
            <div 
                key={g._id} 
                onClick={() => handleOpenChat(g)}
                className="p-3 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer flex items-center gap-3 transition-colors"
            >
              <div className="w-10 h-10 bg-gradient-to-tr from-gray-200 to-gray-300 dark:from-white/10 dark:to-white/20 rounded-lg flex items-center justify-center text-primary">
                <Hash size={20} />
              </div>
              <div>
                <h4 className="font-bold dark:text-white">{g.name}</h4>
                <p className="text-xs text-gray-500">{g.members.length} members</p>
              </div>
            </div>
          ))}
          {groups.length === 0 && (
              <p className="text-sm text-gray-500 italic px-2">You are not in any groups.</p>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
        <Users size={64} strokeWidth={1} className="text-primary opacity-50 mb-4" />
        <p className="mt-4 font-bold text-lg dark:text-white">Collaborate Together</p>
        <p className="text-sm">Select a group to enter the channel</p>
      </div>

      <Modal 
        isOpen={isCreateModalOpen} 
        onClose={() => setCreateModalOpen(false)} 
        title="Create New Group"
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-500 uppercase">Group Name</label>
            <input 
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              type="text"
              placeholder="Ex: Project X, Study Group..." 
              className="w-full p-3 bg-gray-50 dark:bg-white/5 border dark:border-white/10 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-500 uppercase">Add Members</label>
            <div className="max-h-40 overflow-y-auto border dark:border-white/10 rounded-xl p-2 space-y-1">
                {users.map(u => (
                    <label key={u._id} className="flex items-center gap-3 p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg cursor-pointer">
                        <input 
                            type="checkbox" 
                            checked={selectedMembers.includes(u._id)}
                            onChange={() => toggleMember(u._id)}
                            className="w-4 h-4 text-primary rounded border-gray-300 focus:ring-primary"
                        />
                        <img src={u.avatar} className="w-8 h-8 rounded-full" />
                        <span className="text-sm font-bold dark:text-white">{u.name}</span>
                    </label>
                ))}
            </div>
          </div>

          <button 
            disabled={!groupName.trim() || selectedMembers.length === 0}
            className="w-full py-3 mt-4 bg-primary text-white rounded-xl font-bold hover:opacity-90 transition-opacity disabled:opacity-50"
            onClick={handleCreateGroup}
          >
            Confirm Create
          </button>
        </div>
      </Modal>
    </div>
  );
}