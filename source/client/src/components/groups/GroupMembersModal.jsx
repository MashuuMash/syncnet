import { useState } from 'react';
import { X, Search, UserMinus, Crown, Check, UserPlus } from 'lucide-react';

export default function GroupMembersModal({ 
  isOpen, 
  onClose, 
  group, 
  members, 
  currentUserId, 
  onAddMembers, 
  onRemoveMember,
  friends = []
 }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddMember, setShowAddMember] = useState(false);
  const [selectedNewMembers, setSelectedNewMembers] = useState([]);
  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  //const [friends, setFriends] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const isAdmin = group?.admin?._id === currentUserId || group?.admin === currentUserId;

  const filteredMembers = members.filter(m =>
    m.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleRemoveMember = (memberId) => {
    if (window.confirm('Remove this member from the group?')) {
      onRemoveMember(memberId);
    }
  };

  const handleAddMembers = async () => {
    if (selectedNewMembers.length === 0) return;
    setIsLoading(true);
    await onAddMembers(selectedNewMembers);
    setSelectedNewMembers([]);
    setShowAddMember(false);
    setIsLoading(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-[#1a1a1a] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Crown size={16} className="text-primary" />
            </div>
            <h3 className="font-bold text-gray-900 dark:text-white">Thành viên nhóm</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Add Member Button */}
          {isAdmin && !showAddMember && (
            <button
              onClick={() => setShowAddMember(true)}
              className="w-full mb-4 py-2.5 bg-primary/10 text-primary border border-primary/20 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-primary hover:text-white transition-all"
            >
              <UserPlus size={16} /> Thêm thành viên
            </button>
          )}

          {/* Add Member Section */}
          {showAddMember && (
            <div className="mb-4 p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-bold dark:text-white">Thêm thành viên</span>
                <button onClick={() => setShowAddMember(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={16} />
                </button>
              </div>
              
              <div className="relative mb-3">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={memberSearchTerm}
                  onChange={e => setMemberSearchTerm(e.target.value)}
                  placeholder="Tìm bạn bè..."
                  className="w-full pl-9 pr-4 py-2 bg-white dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              <div className="max-h-40 overflow-y-auto space-y-1 mb-3">
                {/* You'll need to pass friends list from parent */}

                {friends
  .filter(f => !members.some(m => m._id === f._id))
  .filter(f => f.name?.toLowerCase().includes(memberSearchTerm.toLowerCase()))
  .map(f => {
    const isSelected = selectedNewMembers.includes(f._id);

    return (
      <div
        key={f._id}
        onClick={() =>
          setSelectedNewMembers(prev =>
            isSelected
              ? prev.filter(id => id !== f._id)
              : [...prev, f._id]
          )
        }
        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer ${
          isSelected ? 'bg-primary/10' : 'hover:bg-gray-100'
        }`}
      >
        <div className="flex items-center gap-2">
          <img
            src={f.avatar}
            className="w-8 h-8 rounded-full"
          />
          <span className="text-sm">{f.name}</span>
        </div>

        {isSelected && <Check size={14} />}
      </div>
    );
  })}

              
              </div>

              <button
                onClick={handleAddMembers}
                disabled={selectedNewMembers.length === 0 || isLoading}
                className="w-full py-2 bg-primary text-white rounded-lg text-sm font-bold disabled:opacity-50"
              >
                {isLoading ? 'Đang thêm...' : `Thêm (${selectedNewMembers.length})`}
              </button>
            </div>
          )}

          {/* Search Members */}
          <div className="relative mb-4">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Tìm thành viên..."
              className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Members List */}
          <div className="max-h-96 overflow-y-auto space-y-1">
            {filteredMembers.map(member => {
              if (!member) return null;
              const memberId = member._id?.toString();
              const isCurrentUser = memberId === currentUserId;
              const isGroupAdmin = group?.admin?._id?.toString() === memberId || group?.admin?.toString() === memberId;

              return (
                <div key={memberId} className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-3">
                    <img
                      src={member?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name)}&background=6366f1&color=fff`}
                      className="w-10 h-10 rounded-full object-cover"
                      alt={member.name}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold dark:text-white">{member.name}</span>
                        {isGroupAdmin && (
                          <span className="text-[9px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">Admin</span>
                        )}
                      </div>
                      {isCurrentUser && (
                        <span className="text-[10px] text-gray-400">You</span>
                      )}
                    </div>
                  </div>
                  
                  {/* Remove Button - Only for admin and not removing self */}
                  {isAdmin && !isCurrentUser && (
                    <button
                      onClick={() => handleRemoveMember(memberId)}
                      className="p-1.5 hover:bg-red-100 dark:hover:bg-red-500/10 rounded-lg text-red-500 transition-colors"
                      title="Remove member"
                    >
                      <UserMinus size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}