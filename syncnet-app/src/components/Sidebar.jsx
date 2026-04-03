import { useState } from 'react';
import { Users, MessageSquare, Settings, LayoutDashboard, Moon, Sun, Circle, MessageCircle, ChevronLeft, ChevronRight, Archive } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const SidebarItem = ({ to, icon: Icon, label, isCollapsed }) => {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link 
      to={to} 
      className={`flex items-center gap-3 p-3 rounded-lg transition-all ${
        isActive 
        ? 'bg-primary text-white shadow-lg shadow-primary/30' 
        : 'hover:bg-gray-100 dark:hover:bg-white/5 dark:text-gray-400'
      } ${isCollapsed ? 'justify-center' : ''}`}
      title={isCollapsed ? label : ''}
    >
      <Icon size={isCollapsed ? 24 : 20} className="shrink-0" />
      {!isCollapsed && <span className="font-medium whitespace-nowrap">{label}</span>}
    </Link>
  );
};

export default function Sidebar({ isDark, toggleTheme }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const user = JSON.parse(localStorage.getItem('user')) || { name: 'You' };

  return (
    <div className={`${isCollapsed ? 'w-20' : 'w-64'} transition-all duration-300 h-screen bg-white dark:bg-black border-r border-gray-200 dark:border-white/10 flex flex-col p-4 relative`}>
      
      {/* Collapse Toggle Button */}
      <button 
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-6 w-6 h-6 bg-white dark:bg-gray-800 border dark:border-white/10 rounded-full flex items-center justify-center text-gray-500 hover:text-primary shadow-sm z-50"
      >
        {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

      <div className={`flex ${isCollapsed ? 'justify-center' : 'justify-between'} items-center mb-8 px-2`}>
        {!isCollapsed && (
            <h2 className="text-2xl font-black tracking-tighter text-primary dark:text-cyber-green">
            SYNCNET
            </h2>
        )}
        <button onClick={toggleTheme} className="p-2 shrink-0 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 transition-colors tooltip" title="Toggle Theme">
          {isDark ? <Sun size={20} className="text-yellow-400" /> : <Moon size={20} />}
        </button>
      </div>

      <nav className="flex-1 space-y-1">
        <SidebarItem to="/" icon={LayoutDashboard} label="Dashboard" isCollapsed={isCollapsed} />
        <SidebarItem to="/chat" icon={MessageCircle} label="Messages" isCollapsed={isCollapsed} />
        <SidebarItem to="/friends" icon={Users} label="Friends" isCollapsed={isCollapsed} />
        <SidebarItem to="/groups" icon={MessageSquare} label="Groups" isCollapsed={isCollapsed} />
        <SidebarItem to="/archive" icon={Archive} label="Archive" isCollapsed={isCollapsed} />
        <SidebarItem to="/settings" icon={Settings} label="Settings" isCollapsed={isCollapsed} />
      </nav>

      <div className={`mt-auto p-4 bg-gray-50 dark:bg-white/5 rounded-xl flex items-center gap-3 ${isCollapsed ? 'justify-center p-2' : ''}`}>
        <div className="relative shrink-0">
          <img src={user.avatar || 'https://via.placeholder.com/150'} className="w-10 h-10 rounded-full object-cover" alt="avatar" />
          <Circle size={12} className="absolute bottom-0 right-0 fill-green-500 text-green-500 border-2 border-white dark:border-black rounded-full" />
        </div>
        {!isCollapsed && (
            <div className="overflow-hidden">
                <p className="font-bold text-sm dark:text-white truncate">{user.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Online</p>
            </div>
        )}
      </div>
    </div>
  );
}