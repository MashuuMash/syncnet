import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'

// Layouts & Pages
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
import { CallProvider } from './context/CallContext'
import GlobalCallManager from './components/call/GlobalCallManager'

// Services
import { socketService } from './lib/socket'
import api from './lib/axios'

// ================== PROTECTED ROUTE ==================
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token')

  if (!token) {
    return <Navigate to="/login" replace />
  }

  return children
}

// ================== PUBLIC ROUTE (QUAN TRỌNG) ==================
const PublicRoute = ({ children }) => {
  const token = localStorage.getItem('token')

  useEffect(() => {
    // Reset theme back to default (Classic Day) on Public pages like Login/Register
    document.documentElement.setAttribute('data-theme', 'Classic Day');
    document.documentElement.classList.remove('dark');
  }, []);

  if (token) {
    return <Navigate to="/" replace />
  }

  return children
}

// ================== APP ==================
function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)

  const navigate = useNavigate()
  const location = useLocation()

  // ================== AUTH VERIFY ==================
  useEffect(() => {
    const token = localStorage.getItem("token")

    if (location.pathname === "/login" || location.pathname === "/register") {
      setIsCheckingAuth(false)
      return
    }

    if (!token) {
      navigate('/login', { replace: true })
      return
    }

    // Verify token với backend
    api.get('/users/me')
      .then((res) => {
        localStorage.setItem('user', JSON.stringify(res.data))
        window.dispatchEvent(new CustomEvent('theme_changed'))
        setIsCheckingAuth(false)
      })
      .catch((err) => {
        console.error("Lỗi JWT token:", err)
        localStorage.clear()
        navigate('/login', { replace: true })
      })

  }, [location.pathname])

  // ================== SOCKET ==================
  useEffect(() => {
    if (isCheckingAuth) return; // Wait until auth check is done
    
    const token = localStorage.getItem("token")
    if (!token) return

    socketService.getSocket()
    // Socket listeners for calls moved to CallContext.jsx
  }, [isCheckingAuth]) // Only init once after auth is verified

  // ================== LOADING ==================
  if (isCheckingAuth) {
    return <div>Loading...</div>
  }

  // ================== ROUTES ==================
  return (
    <CallProvider>
      <Routes>

        {/* PUBLIC ROUTES */}
        <Route 
          path="/login" 
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          } 
        />

        <Route 
          path="/register" 
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          } 
        />

        {/* PROTECTED ROUTES */}
        <Route 
          path="/" 
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="chat/:chatId?" element={<Chat />} />
          <Route path="archive/:chatId?" element={<Chat isArchiveMode={true} />} />
          <Route path="friends" element={<Friends />} />
          <Route path="groups" element={<Groups />} />
          <Route path="settings" element={<Settings />} />
        </Route>

        {/* CALL ROUTES*/}
        <Route path="/call" element={<CallContainer isVideo={false} />} />
        <Route path="/video-call" element={<CallContainer isVideo={true} />} />

        {/* 404 */}
        <Route path="*" element={<NotFound />} />

      </Routes>
    </CallProvider>
  )
}

export default App