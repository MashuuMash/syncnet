import { useState, useEffect } from 'react';
import { X, Search, Check, UserPlus } from 'lucide-react';
import api from '../../lib/axios';

export default function AddMembersModal({ isOpen, onClose, groupId, currentMembers, onAddMembers }) {
  const [friends, setFriends] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchFriends();
    }
  }, [isOpen]);

  const fetchFriends = async () => {
    try {
      const res = await api.get('/users/friends');
      // Filter out members already in group - Đảm bảo so sánh string
      const currentMemberIds = (currentMembers || []).map(m => (m?._id || m)?.toString());
      const availableFriends = (res.data || []).filter(f => f && f._id && !currentMemberIds.includes(f._id.toString()));
      setFriends(availableFriends);
    } catch (err) {
      console.error('Failed to fetch friends:', err);
    }
  };

  const toggleMember = (userId) => {
    setSelectedMembers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleAdd = async () => {
    if (selectedMembers.length === 0) return;
    setIsLoading(true);
    await onAddMembers(selectedMembers);
    setSelectedMembers([]);
    setIsLoading(false);
    onClose();
  };

  const filteredFriends = friends.filter(f =>
    f.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-[#1a1a1a] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <UserPlus size={16} className="text-primary" />
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white">Add Members</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        <div className="p-6">
          <div className="relative mb-4">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search friends..."
              className="w-full pl-9 pr-4 py-2.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div className="max-h-64 overflow-y-auto space-y-1 mb-4">
            {filteredFriends.map(friend => {
              const isSelected = selectedMembers.includes(friend._id);
              return (
                <div
                  key={friend._id}
                  onClick={() => toggleMember(friend._id)}
                  className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition ${
                    isSelected
                      ? 'bg-primary/10 dark:bg-primary/20'
                      : 'hover:bg-gray-50 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={friend.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(friend.name)}&background=6366f1&color=fff`}
                      className="w-9 h-9 rounded-full object-cover"
                      alt={friend.name}
                    />
                    <span className="font-semibold dark:text-white">{friend.name}</span>
                  </div>
                  {isSelected && <Check size={18} className="text-primary" />}
                </div>
              );
            })}
            
            {filteredFriends.length === 0 && (
              <div className="text-center py-8 text-gray-400">
                <p className="text-sm">No friends available to add</p>
              </div>
            )}
          </div>

          <button
            onClick={handleAdd}
            disabled={selectedMembers.length === 0 || isLoading}
            className="w-full py-3 bg-primary text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Adding...' : `Add ${selectedMembers.length > 0 ? `(${selectedMembers.length})` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}