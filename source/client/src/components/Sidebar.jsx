import { useState, useEffect } from 'react';
import { Users, Settings, LayoutDashboard, MessageCircle, ChevronLeft, ChevronRight, Archive, MessageSquare } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { socketService } from '../lib/socket';

const SidebarItem = ({ to, icon: Icon, label, isCollapsed, hasBadge }) => {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link 
      to={to} 
      className={`relative flex items-center gap-3 p-3 rounded-xl transition-all ${
        isActive 
        ? 'bg-primary text-white shadow-lg shadow-primary/30' 
        : 'hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-gray-400'
      } ${isCollapsed ? 'justify-center' : ''} md:flex flex-col md:flex-row items-center gap-1 md:gap-3`}
      title={label}
    >
      <div className="relative">
        <Icon size={20} className="shrink-0" />
        {hasBadge && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 border border-white dark:border-[#1F1F1F] rounded-full animate-pulse" />
        )}
      </div>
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
  
  const [hasUnreadChats, setHasUnreadChats] = useState(false);
  const [hasUnreadGroups, setHasUnreadGroups] = useState(false);

  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket) return;

    const handleReceive = (msg) => {
        // Cập nhật sessionStorage dictionary cho Chat.jsx
        // Loại trừ các tin nhắn từ chính mình (người gửi = bản thân thì không đếm đỏ)
        const getStrId = (id) => {
            if (!id) return null;
            if (typeof id === 'string') return id;
            if (typeof id === 'object' && id._id) return id._id.toString();
            return id.toString();
        };

        const senderIdStr = getStrId(msg.senderId);
        const receiverIdStr = getStrId(msg.receiverId);
        const msgGroupId = getStrId(msg.groupId);

        if (senderIdStr && senderIdStr !== user._id) {
            try {
                let badgeId = msgGroupId || senderIdStr;
                const saved = sessionStorage.getItem('syncnet_unread_counts');
                let counts = saved ? JSON.parse(saved) : {};
                counts[badgeId] = (counts[badgeId] || 0) + 1;
                sessionStorage.setItem('syncnet_unread_counts', JSON.stringify(counts));
                // Nếu Chat.jsx đang mở, báo nó update qua Event
                window.dispatchEvent(new Event('syncnet_unread_updated'));
            } catch(e) {}
        }

        // Bật đèn Sidebar menu chính
        if (msgGroupId) {
            if (!location.pathname.startsWith('/groups')) {
                setHasUnreadGroups(true);
            }
        } else {
            if (!location.pathname.startsWith('/chat')) {
                setHasUnreadChats(true);
            }
        }
    };

    const handleSync = () => {
        try {
            const saved = sessionStorage.getItem('syncnet_unread_counts');
            const counts = saved ? JSON.parse(saved) : {};
            if (Object.keys(counts).length === 0) {
                 setHasUnreadChats(false);
            }
        } catch(e) {}
    };

    window.addEventListener('syncnet_unread_updated', handleSync);
    socket.on('receive_message', handleReceive);
    
    // Reset badges khi người dùng chuyển sang trang tương ứng
    if (location.pathname.startsWith('/chat')) setHasUnreadChats(false);
    if (location.pathname.startsWith('/groups')) setHasUnreadGroups(false);

    return () => {
        socket.off('receive_message', handleReceive);
        window.removeEventListener('syncnet_unread_updated', handleSync);
    };
  }, [location.pathname]);

  const isChatOpen = (location.pathname.startsWith('/chat/') && location.pathname !== '/chat') || 
                     (location.pathname.startsWith('/archive/') && location.pathname !== '/archive');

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
          <SidebarItem to="/chat" icon={MessageCircle} label="Messages" isCollapsed={isCollapsed} hasBadge={hasUnreadChats} />
          <SidebarItem to="/archive" icon={Archive} label="Archive" isCollapsed={isCollapsed} />
          <SidebarItem to="/friends" icon={Users} label="Friends" isCollapsed={isCollapsed} />
          <SidebarItem to="/groups" icon={MessageSquare} label="Groups" isCollapsed={isCollapsed} hasBadge={hasUnreadGroups} />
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
        <SidebarItem to="/chat" icon={MessageCircle} label="Chat" hasBadge={hasUnreadChats} />
        <SidebarItem to="/friends" icon={Users} label="People" />
        <SidebarItem to="/groups" icon={MessageSquare} label="Groups" hasBadge={hasUnreadGroups} />
        <SidebarItem to="/settings" icon={Settings} label="Settings" />
      </div>
    </>
  );
}