import { useState } from 'react';
import { Users, Settings, LayoutDashboard, MessageCircle, ChevronLeft, ChevronRight, Archive, MessageSquare } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const SidebarItem = ({ to, icon: Icon, label, isCollapsed }) => {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link 
      to={to} 
      className={`flex items-center gap-3 p-3 rounded-xl transition-all ${
        isActive 
        ? 'bg-primary text-white shadow-lg shadow-primary/30' 
        : 'hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-gray-400'
      } ${isCollapsed ? 'justify-center' : ''} md:flex flex-col md:flex-row items-center gap-1 md:gap-3`}
      title={label}
    >
      <Icon size={20} className="shrink-0" />
      <span className={`text-[10px] md:text-sm font-bold whitespace-nowrap ${isCollapsed ? 'md:hidden' : ''} ${isActive ? 'block' : 'hidden md:block'}`}>
        {label}
      </span>
    </Link>
  );
};

export default function Sidebar() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const user = JSON.parse(localStorage.getItem('user')) || { name: 'You' };
  const location = useLocation();

  // Don't show sidebar in some full-screen states if needed, but usually we want nav
  // On mobile, we hide it if a chat is selected (optional but common)
  const isChatOpen = location.pathname === '/chat' && !!location.state?.selectedUser;

  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <div className={`hidden md:flex ${isCollapsed ? 'w-20' : 'w-64'} transition-all duration-300 h-screen bg-gray-50 dark:bg-cyber-bg border-r border-gray-200 dark:border-white/10 flex-col p-4 relative shrink-0`}>
        {/* Collapse Toggle */}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="absolute -right-3 top-6 w-6 h-6 bg-white dark:bg-gray-800 border dark:border-white/10 rounded-full flex items-center justify-center text-gray-500 hover:text-primary shadow-sm z-50"
        >
          {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        <div className={`flex ${isCollapsed ? 'justify-center' : 'justify-between'} items-center mb-8 px-2`}>
          {!isCollapsed && (
              <h2 className="text-2xl font-black tracking-tighter text-primary">
                SYNCNET
              </h2>
          )}
        </div>

        <nav className="flex-1 space-y-2">
          <SidebarItem to="/" icon={LayoutDashboard} label="Dashboard" isCollapsed={isCollapsed} />
          <SidebarItem to="/chat" icon={MessageCircle} label="Messages" isCollapsed={isCollapsed} />
          <SidebarItem to="/archive" icon={Archive} label="Archive" isCollapsed={isCollapsed} />
          <SidebarItem to="/friends" icon={Users} label="Friends" isCollapsed={isCollapsed} />
          <SidebarItem to="/groups" icon={MessageSquare} label="Groups" isCollapsed={isCollapsed} />
          <SidebarItem to="/settings" icon={Settings} label="Settings" isCollapsed={isCollapsed} />
        </nav>

        <div className={`mt-auto p-4 bg-gray-50 dark:bg-white/5 rounded-xl flex items-center gap-3 ${isCollapsed ? 'justify-center p-2' : ''}`}>
          <div className="relative shrink-0">
            <img
              src={user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'U')}&background=6366f1&color=fff`}
              className="w-10 h-10 rounded-full object-cover"
              alt="avatar"
            />
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white dark:border-black rounded-full" />
          </div>
          {!isCollapsed && (
              <div className="overflow-hidden">
                  <p className="font-bold text-sm dark:text-white truncate">{user.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Online</p>
              </div>
          )}
        </div>
      </div>

      {/* MOBILE BOTTOM NAV */}
      <div className={`md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white dark:bg-cyber-bg border-t border-gray-200 dark:border-white/10 flex items-center justify-around px-2 z-[100] transition-transform duration-300 ${isChatOpen ? 'translate-y-full' : 'translate-y-0'}`}>
        <SidebarItem to="/" icon={LayoutDashboard} label="Home" />
        <SidebarItem to="/chat" icon={MessageCircle} label="Chat" />
        <SidebarItem to="/friends" icon={Users} label="People" />
        <SidebarItem to="/groups" icon={MessageSquare} label="Groups" />
        <SidebarItem to="/settings" icon={Settings} label="Settings" />
      </div>
    </>
  );
}