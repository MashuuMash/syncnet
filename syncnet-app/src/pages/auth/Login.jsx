import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../lib/axios';
import { socketService } from '../../lib/socket';

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const response = await api.post('/auth/login', { email, password });
      localStorage.setItem("token", response.data.token); 
      localStorage.setItem("user", JSON.stringify(response.data));
      
      // Khởi tạo connection Real-time
      socketService.getSocket();

      navigate("/", { replace: true });// Chuyển hướng về Dashboard sau khi đăng nhập
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-cyber-bg transition-colors px-4 relative">
      {/* Hiệu ứng Scanline */}
      <div className="scanline" /> 
      
      <div className="w-full max-w-[380px] p-6 md:p-10 bg-white dark:bg-black rounded-2xl shadow-2xl border dark:border-white/10 relative z-10">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-black dark:text-cyber-green tracking-tighter">SYNCNET</h1>
          <div className="p-2 bg-gray-100 dark:bg-white/5 rounded-full">
            <Lock className="text-primary dark:text-cyber-green" size={20} />
          </div>
        </div>

        {error && (
            <div className="mb-4 p-3 bg-red-100/10 border border-red-500/50 text-red-500 rounded-lg text-sm text-center">
              {error}
            </div>
        )}

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 text-gray-400" size={18} />
              <input 
                type="email" 
                required 
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-white/5 border dark:border-white/10 rounded-xl dark:text-white focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 text-gray-400" size={18} />
              <input 
                type={showPassword ? "text" : "password"} 
                required 
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-3 bg-gray-50 dark:bg-white/5 border dark:border-white/10 rounded-xl dark:text-white focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-gray-400 hover:text-primary transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button disabled={loading} className="w-full py-4 bg-primary hover:bg-primary-hover text-white rounded-xl font-bold shadow-lg shadow-primary/20 transition-all transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50">
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-8 pt-6 border-t dark:border-white/10 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Don't have an account?{' '}
            <Link to="/register" className="text-primary font-bold hover:underline">
              Create one now
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;