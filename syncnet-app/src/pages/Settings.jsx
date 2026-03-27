import { LogOut, User as UserIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { socketService } from '../lib/socket';

export default function Settings() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user')) || {};

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    const socket = socketService.getSocket();
    if (socket) {
        socket.disconnect();
    }
    navigate('/login');
  };

  return (
    <div className="p-8 max-w-2xl mx-auto w-full h-full flex flex-col overflow-y-auto">
      <h2 className="text-2xl font-bold dark:text-white mb-8">Settings</h2>
      
      <div className="bg-white dark:bg-white/5 rounded-2xl border dark:border-white/10 p-6 shadow-sm">
        <div className="flex items-center gap-4 mb-6 pb-6 border-b dark:border-white/10">
          <img src={user.avatar || 'https://via.placeholder.com/150'} className="w-16 h-16 rounded-full object-cover" alt="avatar" />
          <div>
            <h3 className="font-bold text-lg dark:text-white">{user.name}</h3>
            <p className="text-gray-500">{user.email}</p>
          </div>
        </div>

        <div className="space-y-4">
            <h4 className="font-bold text-sm text-gray-500 uppercase">Account Actions</h4>
            
            <button className="w-full p-4 flex items-center gap-3 text-left bg-gray-50 hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 dark:text-white rounded-xl transition-colors font-bold">
                <UserIcon size={20} className="text-gray-500" />
                Edit Profile Information
            </button>

            <button 
                onClick={handleLogout}
                className="w-full p-4 flex items-center justify-between text-left bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 text-red-600 rounded-xl transition-colors font-bold"
            >
                <div className="flex items-center gap-3">
                    <LogOut size={20} />
                    Sign Out
                </div>
            </button>
        </div>
      </div>
    </div>
  );
}