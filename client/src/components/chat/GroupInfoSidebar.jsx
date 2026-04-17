import { useState } from 'react';
import { X, LogOut, Trash2, Edit2, Check, UserPlus, Crown, UserMinus } from 'lucide-react';
import AddMembersModal from './AddMembersModal';

export default function GroupInfoSidebar({ 
  group, 
  members, 
  currentUserId, 
  onClose, 
  onAddMembers, 
  onRemoveMember, 
  onRenameGroup, 
  onLeaveGroup, 
  onDeleteGroup 
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [newGroupName, setNewGroupName] = useState(group?.name || '');
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [showConfirmLeave, setShowConfirmLeave] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  
  const isAdmin = group?.admin?._id === currentUserId || group?.admin === currentUserId;
  
  console.log('GroupInfoSidebar Debug:', {
    isAdmin,
    currentUserId,
    groupAdmin: group?.admin,
    membersCount: members?.length
  });
  
  const handleRename = () => {
    if (newGroupName.trim() && newGroupName !== group?.name) {
      onRenameGroup(newGroupName);
    }
    setIsEditing(false);
  };

  const handleRemoveClick = (member) => {
    console.log('Remove member clicked:', member);
    setMemberToRemove(member);
  };

  const handleConfirmRemove = () => {
    if (memberToRemove) {
      console.log('Confirming remove for:', memberToRemove._id);
      onRemoveMember(memberToRemove._id);
      setMemberToRemove(null);
    }
  };

  const handleLeaveClick = () => {
    setShowConfirmLeave(true);
  };

  const handleConfirmLeave = () => {
    onLeaveGroup();
    setShowConfirmLeave(false);
  };

  const handleDeleteClick = () => {
    setShowConfirmDelete(true);
  };

  const handleConfirmDelete = () => {
    onDeleteGroup();
    setShowConfirmDelete(false);
  };

  if (!group) return null;

  return (
    <>
      <div className="w-80 bg-white/60 dark:bg-black/20 backdrop-blur-2xl flex flex-col border-l dark:border-white/5 overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b dark:border-white/10">
          <h3 className="font-bold dark:text-white">Group Info</h3>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg">
            <X size={18} />
          </button>
        </div>
        
        {/* Group Avatar & Name */}
        <div className="flex flex-col items-center pt-6 pb-4 px-6">
          <img
            src={group?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(group.name)}&background=6366f1&color=fff`}
            className="w-24 h-24 rounded-full object-cover border-4 border-primary/30 mb-4"
            alt={group.name}
          />
          
          {isEditing ? (
            <div className="flex gap-2 w-full">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                className="flex-1 px-3 py-2 bg-gray-100 dark:bg-white/10 rounded-lg text-center font-bold outline-none"
                autoFocus
              />
              <button onClick={handleRename} className="p-2 bg-primary text-white rounded-lg">
                <Check size={16} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold dark:text-white text-center">{group.name}</h2>
              {isAdmin && (
                <button onClick={() => setIsEditing(true)} className="p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg">
                  <Edit2 size={14} className="text-gray-400" />
                </button>
              )}
            </div>
          )}
          
          <p className="text-xs text-gray-400 mt-1">{members?.length || 0} members</p>
          
          {isAdmin && (
            <button
              onClick={() => setShowAddMembers(true)}
              className="mt-4 px-4 py-2 bg-primary/10 text-primary rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-primary hover:text-white transition-all"
            >
              <UserPlus size={14} /> Add Members
            </button>
          )}
        </div>
        
        {/* Members List */}
        <div className="flex-1 px-4">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-2 px-1">
            All Members ({members?.length || 0})
          </p>
          <div className="space-y-1">
            {console.log("MEMBERS RAW:", members)}
            {console.log("MEMBERS DETAIL:", (members || []).map((m, i) => ({
              index: i,
              isNull: !m,
              id: m?._id,
              name: m?.name,
              avatar: m?.avatar
            })))}
            {(members || [])
    .filter(member => member && member._id)
    .map(member => {
        const memberId = member._id.toString();
        const isMemberAdmin = 
            group?.admin?._id?.toString() === memberId || 
            group?.admin?.toString() === memberId;
        const isCurrentUser = memberId === currentUserId;
        const showRemoveButton = isAdmin && !isCurrentUser && !isMemberAdmin;

        return (
            <div key={memberId} className="flex items-center justify-between p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 transition-colors group">
                <div className="flex items-center gap-3">
                    <img
                        src={
                            member?.avatar 
                                ? member.avatar 
                                : `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name || 'User')}&background=6366f1&color=fff`
                        }
                        className="w-8 h-8 rounded-full object-cover"
                        alt={member.name || 'User'}
                        onError={(e) => {
                            e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(member.name || 'User')}`;
                        }}
                    />
                    <div>
                        <div className="flex items-center gap-1">
                            <span className="text-sm font-medium dark:text-white">
                                {member.name || 'Unknown User'}
                            </span>
                            {isMemberAdmin && <Crown size={14} className="text-yellow-500" />}
                        </div>
                    </div>
                </div>

                {showRemoveButton && (
                    <button
                        onClick={() => handleRemoveClick(member)}
                        className="opacity-0 group-hover:opacity-100 text-red-500 hover:text-red-600"
                    >
                        <UserMinus size={18} />
                    </button>
                )}
            </div>
        );
    })}
          </div>
        </div>
        
        {/* Danger Zone */}
        <div className="p-4 mt-4 border-t dark:border-white/10 space-y-2">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider px-1">Danger Zone</p>
          
          {!showConfirmLeave ? (
            <button
              onClick={handleLeaveClick}
              className="w-full flex items-center justify-between p-3 bg-red-50 dark:bg-red-500/10 rounded-xl hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
            >
              <div className="flex items-center gap-2">
                <LogOut size={16} className="text-red-500" />
                <span className="text-sm font-semibold text-red-500">Leave Group</span>
              </div>
            </button>
          ) : (
            <div className="p-3 bg-red-50 dark:bg-red-500/10 rounded-xl space-y-2">
              <p className="text-xs text-red-600 dark:text-red-400">
                Are you sure you want to leave this group?
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleConfirmLeave}
                  className="flex-1 px-3 py-1.5 bg-red-500 text-white rounded-lg text-xs font-bold"
                >
                  Yes, Leave
                </button>
                <button
                  onClick={() => setShowConfirmLeave(false)}
                  className="flex-1 px-3 py-1.5 bg-gray-200 dark:bg-white/10 rounded-lg text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {isAdmin && !showConfirmDelete ? (
            <button
              onClick={handleDeleteClick}
              className="w-full flex items-center justify-between p-3 bg-red-50 dark:bg-red-500/10 rounded-xl hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Trash2 size={16} className="text-red-500" />
                <span className="text-sm font-semibold text-red-500">Delete Group</span>
              </div>
            </button>
          ) : isAdmin && showConfirmDelete && (
            <div className="p-3 bg-red-50 dark:bg-red-500/10 rounded-xl space-y-2">
              <p className="text-xs text-red-600 dark:text-red-400">
                This action cannot be undone! Delete this group permanently?
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleConfirmDelete}
                  className="flex-1 px-3 py-1.5 bg-red-500 text-white rounded-lg text-xs font-bold"
                >
                  Yes, Delete
                </button>
                <button
                  onClick={() => setShowConfirmDelete(false)}
                  className="flex-1 px-3 py-1.5 bg-gray-200 dark:bg-white/10 rounded-lg text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Remove Member Confirmation Modal */}
      {memberToRemove && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setMemberToRemove(null)}>
          <div className="bg-white dark:bg-[#1a1a1a] w-full max-w-sm rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-500/10 flex items-center justify-center">
                  <UserMinus size={20} className="text-red-500" />
                </div>
                <h3 className="text-lg font-bold dark:text-white">Remove Member</h3>
              </div>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Are you sure you want to remove <span className="font-bold dark:text-white">{memberToRemove.name}</span> from this group?
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setMemberToRemove(null)}
                  className="flex-1 px-4 py-2 bg-gray-100 dark:bg-white/10 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmRemove}
                  className="flex-1 px-4 py-2 bg-red-500 text-white rounded-xl font-semibold hover:bg-red-600 transition"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Add Members Modal */}
      {showAddMembers && (
        <AddMembersModal
          isOpen={showAddMembers}
          onClose={() => setShowAddMembers(false)}
          groupId={group._id}
          currentMembers={members}
          onAddMembers={onAddMembers}
        />
      )}
    </>
  );
}