import React, { useState } from 'react';
import { Eye, EyeOff, Moon, Sun, Lock, Mail } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleLogin = (e) => {
    e.preventDefault();
    // Giả lập logic đăng nhập từ auth.js cũ
    localStorage.setItem("token", "mock-jwt"); 
    navigate("/"); // Chuyển hướng về Dashboard sau khi đăng nhập
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-cyber-bg transition-colors relative">
      {/* Hiệu ứng Scanline */}
      <div className="scanline" /> 
      
      <div className="w-[380px] p-10 bg-white dark:bg-black rounded-2xl shadow-2xl border dark:border-white/10 relative z-10">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-black dark:text-cyber-green tracking-tighter">SYNCNET</h1>
          <div className="p-2 bg-gray-100 dark:bg-white/5 rounded-full">
            <Lock className="text-primary dark:text-cyber-green" size={20} />
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 text-gray-400" size={18} />
              <input 
                type="email" 
                required 
                placeholder="name@company.com"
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

          <button className="w-full py-4 bg-primary hover:bg-primary-hover text-white rounded-xl font-bold shadow-lg shadow-primary/20 transition-all transform hover:scale-[1.02] active:scale-[0.98]">
            Sign In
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