import { useState, useEffect } from 'react';
import { Users, Plus, Hash, Search, Check, X, UserPlus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';

export default function Groups() {
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [isCreateModalOpen, setCreateModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    api.get('/groups').then(res => setGroups(res.data)).catch(console.error);
    api.get('/users/friends').then(res => setUsers(res.data)).catch(console.error);
  }, []);

  const handleCreateGroup = async () => {
    if (!groupName.trim() || selectedMembers.length === 0) return;
    setIsCreating(true);
    try {
      const res = await api.post('/groups', {
        name: groupName.trim(),
        members: selectedMembers
      });
      setGroups(prev => [...prev, res.data]);
      // Reset form
      setCreateModalOpen(false);
      setGroupName('');
      setSelectedMembers([]);
      setMemberSearchTerm('');
    } catch (err) {
      console.error('Tạo nhóm thất bại:', err);
    } finally {
      setIsCreating(false);
    }
  };

  const toggleMember = (userId) => {
    setSelectedMembers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleOpenChat = (group) => {
    navigate('/chat', {
      state: {
        selectedUser: {
          ...group,
          isGroup: true,
          avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(group.name)}&background=6366f1&color=fff`
        }
      }
    });
  };

  const filteredUsers = users.filter(u =>
    u.name?.toLowerCase().includes(memberSearchTerm.toLowerCase())
  );

  return (
    <div className="flex h-full relative">
      {/* Sidebar */}
      <div className="w-80 border-r dark:border-white/10 p-4 flex flex-col h-full bg-gray-50/50 dark:bg-black/20">
        <button
          onClick={() => setCreateModalOpen(true)}
          className="w-full py-3 bg-primary/10 text-primary border border-primary/20 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-primary hover:text-white transition-all mb-4"
        >
          <Plus size={18} /> Tạo nhóm mới
        </button>

        <div className="flex-1 overflow-y-auto space-y-1">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2 mb-3">Nhóm của bạn</p>
          {groups.map(g => (
            <div
              key={g._id}
              onClick={() => handleOpenChat(g)}
              className="p-3 rounded-xl hover:bg-white dark:hover:bg-white/5 cursor-pointer flex items-center gap-3 transition-colors group"
            >
              <div className="w-10 h-10 bg-primary/10 dark:bg-primary/20 rounded-xl flex items-center justify-center text-primary shrink-0">
                <Hash size={18} />
              </div>
              <div className="min-w-0">
                <h4 className="font-bold dark:text-white text-gray-900 truncate">{g.name}</h4>
                <p className="text-xs text-gray-500">{g.members?.length || 0} thành viên</p>
              </div>
            </div>
          ))}
          {groups.length === 0 && (
            <p className="text-sm text-gray-400 italic px-2 pt-4 text-center">Bạn chưa có nhóm nào.</p>
          )}
        </div>
      </div>

      {/* Main empty state */}
      <div className="flex-1 flex flex-col items-center justify-center text-gray-400 dark:text-gray-600">
        <Users size={64} strokeWidth={1} className="text-primary opacity-30 mb-4" />
        <p className="font-bold text-lg dark:text-white text-gray-600">Cộng tác cùng nhau</p>
        <p className="text-sm mt-1">Chọn một nhóm để bắt đầu</p>
      </div>

      {/* ===== CREATE GROUP MODAL ===== */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setCreateModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#1a1a1a] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <UserPlus size={16} className="text-primary" />
                </div>
                <h3 className="font-bold text-gray-900 dark:text-white">Tạo nhóm mới</h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5">
              {/* Group Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Tên nhóm
                </label>
                <div className="relative">
                  <Hash size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={groupName}
                    onChange={e => setGroupName(e.target.value)}
                    type="text"
                    placeholder="Đặt tên cho nhóm..."
                    className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/40 transition-all placeholder:text-gray-400"
                  />
                </div>
              </div>

              {/* Members */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Thêm thành viên
                  </label>
                  {selectedMembers.length > 0 && (
                    <span className="text-[11px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                      {selectedMembers.length} đã chọn
                    </span>
                  )}
                </div>

                {/* Selected badges */}
                {selectedMembers.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedMembers.map(id => {
                      const user = users.find(u => u._id === id);
                      if (!user) return null;
                      return (
                        <div
                          key={id}
                          className="flex items-center gap-1.5 bg-primary/10 border border-primary/20 text-primary rounded-full pl-1 pr-2 py-0.5"
                        >
                          <img
                            src={user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=6366f1&color=fff`}
                            className="w-5 h-5 rounded-full object-cover"
                            alt={user.name}
                          />
                          <span className="text-xs font-bold">{user.name}</span>
                          <button
                            onClick={() => toggleMember(id)}
                            className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-primary/20 transition-colors ml-0.5"
                          >
                            <X size={10} strokeWidth={3} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Search */}
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={memberSearchTerm}
                    onChange={e => setMemberSearchTerm(e.target.value)}
                    placeholder="Tìm bạn bè..."
                    className="w-full pl-9 pr-4 py-2.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl text-gray-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-primary/40 transition-all placeholder:text-gray-400"
                  />
                </div>

                {/* Friend list */}
                <div className="max-h-48 overflow-y-auto space-y-0.5 -mx-1 px-1">
                  {filteredUsers.length === 0 && (
                    <div className="py-6 text-center text-gray-400">
                      <Users size={28} className="mx-auto mb-2 opacity-40" />
                      <p className="text-xs">Không tìm thấy bạn bè</p>
                    </div>
                  )}
                  {filteredUsers.map(u => {
                    const isSelected = selectedMembers.includes(u._id);
                    return (
                      <div
                        key={u._id}
                        onClick={() => toggleMember(u._id)}
                        className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all select-none ${
                          isSelected
                            ? 'bg-primary/10 dark:bg-primary/20'
                            : 'hover:bg-gray-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={u.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}&background=6366f1&color=fff`}
                            className="w-9 h-9 rounded-full object-cover shrink-0"
                            alt={u.name}
                          />
                          <span className="text-sm font-semibold text-gray-800 dark:text-white">{u.name}</span>
                        </div>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-primary border-primary'
                            : 'border-gray-300 dark:border-white/20'
                        }`}>
                          {isSelected && <Check size={11} strokeWidth={3} className="text-white" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submit */}
              <button
                disabled={!groupName.trim() || selectedMembers.length === 0 || isCreating}
                onClick={handleCreateGroup}
                className="w-full py-3 bg-primary text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
              >
                {isCreating ? 'Đang tạo...' : 'Tạo nhóm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}