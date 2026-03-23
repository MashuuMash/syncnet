import { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';

export default function MainLayout() {
  const [isDark, setIsDark] = useState(localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-cyber-bg transition-colors duration-300">
      {/* Hiệu ứng Scanline từ bản cũ */}
      <div className="scanline" /> 
      
      <Sidebar isDark={isDark} toggleTheme={() => setIsDark(!isDark)} />
      
      <main className="flex-1 h-screen overflow-hidden flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}