import { useState } from 'react';
import { Users, Plus, Hash } from 'lucide-react';
import Modal from '../components/shared/Modal';

export default function Groups() {
  const [groups] = useState([
    { id: 1, name: "Developers", members: 3 },
    { id: 2, name: "Designers", members: 2 }
  ]);

  const [isCreateModalOpen, setCreateModalOpen] = useState(false);

  return (
    <div className="flex h-full relative">
      {/* Danh sách nhóm */}
      <div className="w-80 border-r dark:border-white/10 p-4 space-y-4">
        {/* 2. Gắn sự kiện onClick để mở Modal */}
        <button 
          onClick={() => setCreateModalOpen(true)}
          className="w-full py-3 bg-primary/10 text-primary border border-primary/20 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-primary hover:text-white transition-all"
        >
          <Plus size={20} /> Create New Group
        </button>
        
        <div className="space-y-2">
          <p className="text-xs font-bold text-gray-500 uppercase px-2">Your Groups</p>
          {groups.map(g => (
            <div key={g.id} className="p-3 rounded-xl hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer flex items-center gap-3 transition-colors">
              <div className="w-10 h-10 bg-gray-200 dark:bg-white/10 rounded-lg flex items-center justify-center text-primary">
                <Hash size={20} />
              </div>
              <div>
                <h4 className="font-bold dark:text-white">{g.name}</h4>
                <p className="text-xs text-gray-500">{g.members} members</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Nội dung nhóm */}
      <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
        <Users size={64} strokeWidth={1} />
        <p className="mt-4">Select a group to start collaborating</p>
      </div>

      {/* 3. GẮN MODAL Ở ĐÂY (Cuối cùng của thẻ container) */}
      <Modal 
        isOpen={isCreateModalOpen} 
        onClose={() => setCreateModalOpen(false)} 
        title="Create New Group"
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-500 uppercase">Group Name</label>
            <input 
              type="text"
              placeholder="Ex: Project X, Study Group..." 
              className="w-full p-3 bg-gray-50 dark:bg-white/5 border dark:border-white/10 rounded-xl dark:text-white outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <button 
            className="w-full py-3 bg-primary text-white rounded-xl font-bold hover:opacity-90 transition-opacity"
            onClick={() => {
              // Logic xử lý tạo nhóm ở đây
              setCreateModalOpen(false);
            }}
          >
            Confirm Create
          </button>
        </div>
      </Modal>
    </div>
  );
}