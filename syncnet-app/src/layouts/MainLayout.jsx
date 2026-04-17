import { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import GlobalCallOverlay from '../components/call/GlobalCallOverlay';

export default function MainLayout() {
  const [currentTheme, setCurrentTheme] = useState('Midnight Void');

  useEffect(() => {
    // Hàm đồng bộ Theme
    const syncTheme = () => {
      const user = JSON.parse(localStorage.getItem('user')) || {};
      const theme = user.theme || 'Classic Day';
      setCurrentTheme(theme);

      // Đặt CSS Variable
      document.documentElement.setAttribute('data-theme', theme);

      // Quy định nhóm Dark/Light
      const lightThemes = ['Classic Day', 'Ocean Breeze', 'Sakura Blossom'];
      if (lightThemes.includes(theme)) {
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.add('dark');
      }
    };

    syncTheme();
    // Lắng nghe event custom (sẽ dispatch khi User chọn theme trong Settings)
    window.addEventListener('theme_changed', syncTheme);
    return () => window.removeEventListener('theme_changed', syncTheme);
  }, []);

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-cyber-bg transition-colors duration-300">
      <div className="scanline" /> 
      <Sidebar />
      <main className="flex-1 h-screen overflow-hidden flex flex-col pb-16 md:pb-0">
        <Outlet />
      </main>
      <GlobalCallOverlay />
    </div>
  );
}