import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import GlobalCallOverlay from '../components/call/GlobalCallOverlay';

export default function MainLayout() {
  const [currentTheme, setCurrentTheme] = useState('Midnight Void');

  useEffect(() => {

    const syncTheme = () => {
      const user = JSON.parse(localStorage.getItem('user')) || {};
      const theme = user.theme || 'Classic Day';
      setCurrentTheme(theme);

      document.documentElement.setAttribute('data-theme', theme);

      const lightThemes = ['Classic Day', 'Ocean Breeze', 'Sakura Blossom'];
      if (lightThemes.includes(theme)) {
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.add('dark');
      }
    };

    syncTheme();
    window.addEventListener('theme_changed', syncTheme);
    return () => window.removeEventListener('theme_changed', syncTheme);
  }, []);

  const location = useLocation();
  const isChatOpen = (location.pathname.startsWith('/chat/') && location.pathname !== '/chat') || 
                     (location.pathname.startsWith('/archive/') && location.pathname !== '/archive');

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-cyber-bg transition-colors duration-300">
      <div className="scanline" /> 
      <Sidebar />
      <main className={`flex-1 flex flex-col ${isChatOpen ? 'h-[100dvh]' : 'h-[calc(100dvh-64px)]'} md:h-screen overflow-hidden pb-0 md:pb-0 transition-all duration-300`}>
        <Outlet />
      </main>
      <GlobalCallOverlay />
    </div>
  );
}