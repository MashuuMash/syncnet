import { Users, MessageSquare, Settings, LayoutDashboard, Moon, Sun, Circle } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const SidebarItem = ({ to, icon: Icon, label }) => {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link 
      to={to} 
      className={`flex items-center gap-3 p-3 rounded-lg transition-all ${
        isActive 
        ? 'bg-primary text-white shadow-lg shadow-primary/30' 
        : 'hover:bg-gray-100 dark:hover:bg-white/5 dark:text-gray-400'
      }`}
    >
      <Icon size={20} />
      <span className="font-medium">{label}</span>
    </Link>
  );
};

export default function Sidebar({ isDark, toggleTheme }) {
  return (
    <div className="w-64 h-screen bg-white dark:bg-black border-r border-gray-200 dark:border-white/10 flex flex-col p-4">
      <div className="flex justify-between items-center mb-8 px-2">
        <h2 className="text-2xl font-black tracking-tighter text-primary dark:text-cyber-green">
          SYNCNET
        </h2>
        <button onClick={toggleTheme} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 transition-colors">
          {isDark ? <Sun size={20} className="text-yellow-400" /> : <Moon size={20} />}
        </button>
      </div>

      <nav className="flex-1 space-y-1">
        <SidebarItem to="/" icon={LayoutDashboard} label="Dashboard" />
        <SidebarItem to="/friends" icon={Users} label="Friends" />
        <SidebarItem to="/groups" icon={MessageSquare} label="Groups" />
        <SidebarItem to="/settings" icon={Settings} label="Settings" />
      </nav>

      <div className="mt-auto p-4 bg-gray-50 dark:bg-white/5 rounded-xl flex items-center gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary to-blue-400" />
          <Circle size={12} className="absolute bottom-0 right-0 fill-green-500 text-green-500 border-2 border-white dark:border-black rounded-full" />
        </div>
        <div className="overflow-hidden">
          <p className="font-bold text-sm dark:text-white truncate">You</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Online</p>
        </div>
      </div>
    </div>
  );
}