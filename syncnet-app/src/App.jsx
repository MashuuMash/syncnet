import { Routes, Route } from 'react-router-dom'

// Import Layouts và Pages
import MainLayout from './layouts/MainLayout'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import Dashboard from './pages/Dashboard'
import Chat from './pages/Chat'
import Friends from './pages/Friends'
import Groups from './pages/Groups'
import Settings from './pages/Settings'
import CallContainer from './pages/call/CallContainer'
import NotFound from './pages/NotFound'
import { useEffect } from 'react';
import { socketService } from './lib/socket';
import { initGlobalCallListener } from './lib/globalCallHandler';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children }) => {
  const user = localStorage.getItem('user');
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

function App() {
  useEffect(() => {
    const socket = socketService.getSocket();//  QUAN TRỌNG
    if (!socket) return;

    socket.on('call:incoming', (data) => {
      window.dispatchEvent(new CustomEvent('incoming_call', { detail: data }));
    });

    socket.on('call:end', (data) => {
      window.dispatchEvent(new CustomEvent('call_end', { detail: data }));
    });

  }, []);
  return (
    <Routes>
      {/* Các trang Login/Register không dùng Sidebar */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      
      {/* Route chính sử dụng MainLayout (có Sidebar) */}
      <Route path="/" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="chat" element={<Chat />} />
        <Route path="archive" element={<Chat isArchiveMode={true} />} />
        <Route path="friends" element={<Friends />} />
        <Route path="groups" element={<Groups />} />
        <Route path="settings" element={<Settings />} /> 
      </Route>

      {/* Các trang cuộc gọi toàn màn hình */}
      <Route path="/call" element={<CallContainer isVideo={false} />} />
      <Route path="/video-call" element={<CallContainer isVideo={true} />} />
      
      {/* Trang lỗi 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export default App