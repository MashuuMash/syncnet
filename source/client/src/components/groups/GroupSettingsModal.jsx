import { useState } from 'react';
import { X, Edit2, LogOut, Trash2, Image as ImageIcon, AlertCircle } from 'lucide-react';

export default function GroupSettingsModal({ isOpen, onClose, group, onRenameGroup, onLeaveGroup, onDeleteGroup }) {
  const [isEditing, setIsEditing] = useState(false);
  const [newGroupName, setNewGroupName] = useState(group?.name || '');
  const [showConfirmLeave, setShowConfirmLeave] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const handleRename = () => {
    if (newGroupName.trim() && newGroupName !== group.name) {
      onRenameGroup(newGroupName);
    }
    setIsEditing(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-[#1a1a1a] w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 overflow-hidden" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-white/10">
          <h3 className="font-bold text-gray-900 dark:text-white">Cài đặt nhóm</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {/* Group Info */}
          <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-white/5 rounded-xl">
            <img
              src={group?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(group?.name || 'Group')}&background=6366f1&color=fff`}
              className="w-16 h-16 rounded-full object-cover"
              alt={group?.name}
            />
            <div className="flex-1">
              {isEditing ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    className="flex-1 px-3 py-2 bg-white dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary/40"
                    autoFocus
                  />
                  <button onClick={handleRename} className="px-3 py-2 bg-primary text-white rounded-lg text-sm font-bold">
                    Lưu
                  </button>
                  <button onClick={() => setIsEditing(false)} className="px-3 py-2 bg-gray-200 dark:bg-white/10 rounded-lg text-sm">
                    Hủy
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold dark:text-white text-lg">{group?.name}</p>
                    <p className="text-xs text-gray-400">ID: {group?._id}</p>
                  </div>
                  <button onClick={() => setIsEditing(true)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg">
                    <Edit2 size={16} className="text-gray-500" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Danger Zone */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1">Nguy hiểm</p>
            
            {/* Leave Group */}
            {!showConfirmLeave ? (
              <button
                onClick={() => setShowConfirmLeave(true)}
                className="w-full flex items-center justify-between p-3 bg-red-50 dark:bg-red-500/10 rounded-xl hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <LogOut size={18} className="text-red-500" />
                  <span className="font-semibold text-red-500">Rời khỏi nhóm</span>
                </div>
                <span className="text-xs text-red-400">→</span>
              </button>
            ) : (
              <div className="p-4 bg-red-50 dark:bg-red-500/10 rounded-xl space-y-3">
                <div className="flex items-start gap-2">
                  <AlertCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
                  <p className="text-sm text-red-600 dark:text-red-400">
                    Bạn có chắc chắn muốn rời khỏi nhóm "{group?.name}"? Bạn sẽ không thể xem tin nhắn nữa trừ khi được mời lại.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={onLeaveGroup} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm font-bold">
                    Rời nhóm
                  </button>
                  <button onClick={() => setShowConfirmLeave(false)} className="flex-1 py-2 bg-gray-200 dark:bg-white/10 rounded-lg text-sm">
                    Hủy
                  </button>
                </div>
              </div>
            )}

            {/* Delete Group - Only for admin */}
            {group?.admin === JSON.parse(localStorage.getItem('user') || '{}')._id && (
              !showConfirmDelete ? (
                <button
                  onClick={() => setShowConfirmDelete(true)}
                  className="w-full flex items-center justify-between p-3 bg-red-50 dark:bg-red-500/10 rounded-xl hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <Trash2 size={18} className="text-red-500" />
                    <span className="font-semibold text-red-500">Xóa nhóm</span>
                  </div>
                  <span className="text-xs text-red-400">→</span>
                </button>
              ) : (
                <div className="p-4 bg-red-50 dark:bg-red-500/10 rounded-xl space-y-3">
                  <div className="flex items-start gap-2">
                    <AlertCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
                    <p className="text-sm text-red-600 dark:text-red-400">
                      <strong>Hành động không thể hoàn tác!</strong> Bạn có chắc chắn muốn xóa nhóm "{group?.name}"? Tất cả tin nhắn và dữ liệu sẽ bị mất vĩnh viễn.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={onDeleteGroup} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-sm font-bold">
                      Xóa nhóm
                    </button>
                    <button onClick={() => setShowConfirmDelete(false)} className="flex-1 py-2 bg-gray-200 dark:bg-white/10 rounded-lg text-sm">
                      Hủy
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}