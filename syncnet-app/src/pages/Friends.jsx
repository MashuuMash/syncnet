import { useState } from 'react';
import { UserPlus, Search, MoreVertical } from 'lucide-react';

export default function Friends() {
  const [friends] = useState([
    { id: 1, name: "Alice", online: true },
    { id: 2, name: "Bob", online: false },
    { id: 3, name: "Charlie", online: true }
  ]);

  return (
    <div className="p-8 max-w-4xl mx-auto w-full">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-2xl font-bold dark:text-white">Friends</h2>
        <div className="relative w-64">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input placeholder="Search users..." className="w-full pl-10 pr-4 py-2 bg-white dark:bg-white/5 border dark:border-white/10 rounded-full dark:text-white outline-none focus:border-primary" />
        </div>
      </div>

      <div className="grid gap-4">
        {friends.map(f => (
          <div key={f.id} className="p-4 bg-white dark:bg-white/5 rounded-2xl border dark:border-white/10 flex justify-between items-center hover:shadow-lg transition-all">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-linear-to-tr from-gray-200 to-gray-300 dark:from-white/10 dark:to-white/20" />
              <div>
                <h4 className="font-bold dark:text-white">{f.name}</h4>
                <p className={`text-xs ${f.online ? 'text-green-500' : 'text-gray-500'}`}>
                  {f.online ? 'Online' : 'Offline'}
                </p>
              </div>
            </div>
            <button className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full dark:text-white">
              <MoreVertical size={20} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}