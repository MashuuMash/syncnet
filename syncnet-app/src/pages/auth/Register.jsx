import { useState } from 'react';
import { Eye, EyeOff, Mail, Lock, User, ArrowRight } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../lib/axios';

export default function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await api.post('/auth/register', { name, email, password });
      localStorage.setItem("token", response.data.token);
      localStorage.setItem("user", JSON.stringify(response.data));
      navigate("/"); // Điều hướng về Dashboard
    } catch (err) {
      setError(err.response?.data?.message || 'Registration Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-cyber-bg transition-colors px-4 relative">
      <div className="scanline" />
      <div className="w-full max-w-md p-8 bg-white dark:bg-black rounded-2xl shadow-xl border dark:border-white/10 relative z-10">
        <h1 className="text-3xl font-black mb-2 dark:text-cyber-green">Create Account</h1>
        <p className="text-gray-500 mb-6">Join SyncNet to start connecting.</p>

        {error && (
            <div className="mb-4 p-3 bg-red-100/10 border border-red-500/50 text-red-500 rounded-lg text-sm text-center">
              {error}
            </div>
        )}

        <form className="space-y-4" onSubmit={handleRegister}>
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-500 uppercase">Full Name</label>
            <div className="relative">
              <User className="absolute left-3 top-3 text-gray-400" size={18} />
              <input value={name} onChange={(e) => setName(e.target.value)} type="text" required className="w-full pl-10 pr-4 py-2 bg-transparent border dark:border-gray-800 rounded-xl dark:text-white focus:border-primary outline-none" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-500 uppercase">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 text-gray-400" size={18} />
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required className="w-full pl-10 pr-4 py-2 bg-transparent border dark:border-gray-800 rounded-xl dark:text-white focus:border-primary outline-none" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-500 uppercase">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 text-gray-400" size={18} />
              <input value={password} onChange={(e) => setPassword(e.target.value)} type={showPassword ? "text" : "password"} required className="w-full pl-10 pr-10 py-2 bg-transparent border dark:border-gray-800 rounded-xl dark:text-white focus:border-primary outline-none" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-gray-400">
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button disabled={loading} type="submit" className="w-full py-3 bg-primary text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-primary-hover transition-all mt-4 disabled:opacity-50">
            {loading ? 'Registering...' : 'Register Now'} <ArrowRight size={18} />
          </button>
        </form>

        <p className="mt-6 text-center text-sm dark:text-gray-500">
          Already have an account? <Link to="/login" className="text-primary font-bold hover:underline">Login</Link>
        </p>
      </div>
    </div>
  );
}