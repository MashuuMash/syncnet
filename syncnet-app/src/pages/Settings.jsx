import { useState, useEffect } from 'react';
import { User, Shield, Activity, HardDrive, Smartphone } from 'lucide-react';

export default function Settings() {
  const [stats, setStats] = useState({ online: 12, sockets: 18, rate: 5 });

  // Giả lập cập nhật thông số từ system.js cũ
  useEffect(() => {
    const interval = setInterval(() => {
      setStats({
        online: Math.floor(Math.random() * (50 - 5) + 5),
        sockets: Math.floor(Math.random() * (80 - 10) + 10),
        rate: Math.floor(Math.random() * (20 - 1) + 1)
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="p-8 h-full overflow-y-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold dark:text-white">Settings</h2>
        <p className="text-gray-500">Manage your account and monitor system status.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cấu hình Profile - Chuyển từ profile-card cũ */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-white/5 p-6 rounded-2xl border dark:border-white/10">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2 dark:text-white">
              <User size={20} className="text-primary" /> Personal Information
            </h3>
            <div className="space-y-4">
              <div className="flex items-center gap-6 mb-6">
                <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center text-primary text-2xl font-bold">U</div>
                <button className="text-sm font-medium text-primary hover:underline">Change Avatar</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Display Name</label>
                  <input type="text" defaultValue="User" className="w-full p-2 bg-gray-50 dark:bg-white/5 border dark:border-white/10 rounded-lg dark:text-white focus:ring-2 focus:ring-primary outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase">Email Address</label>
                  <input type="email" value="user@email.com" disabled className="w-full p-2 bg-gray-100 dark:bg-white/10 border dark:border-white/10 rounded-lg text-gray-400 cursor-not-allowed" />
                </div>
              </div>
              <button className="px-6 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary-hover transition-colors">
                Save Changes
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-white/5 p-6 rounded-2xl border dark:border-white/10">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2 dark:text-white">
              <Shield size={20} className="text-red-500" /> Security
            </h3>
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase">New Password</label>
                <input type="password" placeholder="••••••••" className="w-full p-2 bg-gray-50 dark:bg-white/5 border dark:border-white/10 rounded-lg dark:text-white focus:ring-2 focus:ring-primary outline-none" />
              </div>
              <button className="text-sm font-bold text-red-500 hover:underline">Reset Password</button>
            </div>
          </div>
        </div>

        {/* Thống kê kỹ thuật - Chuyển từ statistics section cũ */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-white/5 p-6 rounded-2xl border dark:border-white/10">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2 dark:text-white">
              <Activity size={20} className="text-green-500" /> App Status
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                <div className="flex items-center gap-3 text-sm dark:text-gray-300">
                  <Smartphone size={16} /> Online Users
                </div>
                <span className="font-bold dark:text-white">{stats.online}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                <div className="flex items-center gap-3 text-sm dark:text-gray-300">
                  <HardDrive size={16} /> Socket Count
                </div>
                <span className="font-bold dark:text-white">{stats.sockets}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}