import { useState, useRef, useEffect } from 'react';
import { LogOut, User as UserIcon, Lock, Palette, Camera, Loader2, CheckCircle2, Sun, Moon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { socketService } from '../lib/socket';
import api from '../lib/axios';

export default function Settings() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('account');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || {});

  // Form states for Account
  const [name, setName] = useState(user.name || '');
  const [bio, setBio] = useState(user.bio || '');
  const [avatarPreview, setAvatarPreview] = useState(user.avatar || '');
  const [isUpdating, setIsUpdating] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const fileInputRef = useRef(null);

  // Form states for Privacy
  const [oldPassword, setOldPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [hideOnlineStatus, setHideOnlineStatus] = useState(user.hideOnlineStatus || false);

  useEffect(() => {
    api.get('/users/me').then(res => {
        setUser(res.data);
        setName(res.data.name);
        setBio(res.data.bio || '');
        setAvatarPreview(res.data.avatar);
        setHideOnlineStatus(res.data.hideOnlineStatus || false);
        localStorage.setItem('user', JSON.stringify(res.data));
    }).catch(console.error);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    const socket = socketService.getSocket();
    if (socket) socket.disconnect();
    navigate('/login');
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
        setIsUpdating(true);
        const formData = new FormData();
        formData.append('files', file); // Use 'files' to match uploadRoutes.js
        const uploadRes = await api.post('/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        const fileUrl = uploadRes.data.files[0].url;
        setAvatarPreview(fileUrl);
    } catch (err) {
        console.error('Lỗi upload avatar', err);
        alert('Upload ảnh thất bại!');
    } finally {
        setIsUpdating(false);
    }
  };

  const handleSaveProfile = async () => {
    if (activeTab === 'privacy') {
        if (password) {
            if (!oldPassword) {
                setPasswordError('Vui lòng nhập mật khẩu hiện tại!');
                return;
            }
            if (password !== confirmPassword) {
                setPasswordError('Mật khẩu mới không khớp!');
                return;
            }
            if (password.length < 6) {
                setPasswordError('Mật khẩu phải chứa ít nhất 6 ký tự!');
                return;
            }
        }
        setPasswordError('');
    } else {
        // Clear password errors if not in privacy tab
        setPasswordError('');
    }

    try {
        setIsUpdating(true);
        const payload = activeTab === 'privacy'
            ? { password, oldPassword, hideOnlineStatus }
            : { name, bio, avatar: avatarPreview };

        const res = await api.put('/users/profile', payload);
        setUser({ ...user, ...res.data });
        localStorage.setItem('user', JSON.stringify({ ...user, ...res.data }));
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);

        if (activeTab === 'privacy') {
            setOldPassword('');
            setPassword('');
            setConfirmPassword('');
        }
    } catch (err) {
        console.error('Lỗi update profile:', err);
        if (err.response?.data?.message) {
            if (activeTab === 'privacy') {
                setPasswordError(err.response.data.message);
            } else {
                alert(err.response.data.message);
            }
        } else {
            alert('Cập nhật thất bại!');
        }
    } finally {
        setIsUpdating(false);
    }
  };

  const handleThemeChange = async (themeName) => {
    // 1. Optimistic UI update
    const updatedUser = { ...user, theme: themeName };
    setUser(updatedUser);
    localStorage.setItem('user', JSON.stringify(updatedUser));
    
    // Dispatch event for MainLayout to adapt immediately
    window.dispatchEvent(new CustomEvent('theme_changed'));

    // 2. Save to Backend
    try {
        await api.put('/users/profile', { theme: themeName });
    } catch (err) {
        console.error('Lỗi khi lưu theme:', err);
    }
  };

  return (
    <div className="w-full h-full flex flex-col p-4 md:p-8 overflow-y-auto">
      
      {/* Container Settings (Giới hạn độ rộng ở giữa màn hình) */}
      <div className="max-w-5xl mx-auto w-full flex flex-col h-full space-y-6">
        
        {/* Tiêu đề & Header */}
        <div className="shrink-0 pt-4 pb-2">
            <h2 className="text-3xl font-black dark:text-white text-gray-900 tracking-tight">Settings</h2>
            <p className="text-gray-500 dark:text-gray-400 mt-1">Manage your account settings and preferences.</p>
        </div>

        {/* Cấu trúc 2 cột bên trong Container */}
        <div className="flex flex-col md:flex-row gap-8 flex-1 pb-10">
          
          {/* ── COLUMN LTR (MENU DANH MỤC) ── */}
          <div className="w-full md:w-64 shrink-0 space-y-1">
              <button 
                  onClick={() => setActiveTab('account')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${
                      activeTab === 'account' 
                      ? 'bg-primary text-white shadow-lg shadow-primary/30' 
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
                  }`}
              >
                  <UserIcon size={18} /> Account & Profile
              </button>

              <button 
                  onClick={() => setActiveTab('privacy')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${
                      activeTab === 'privacy' 
                      ? 'bg-primary text-white shadow-lg shadow-primary/30' 
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
                  }`}
              >
                  <Lock size={18} /> Privacy & Security
              </button>

              <button 
                  onClick={() => setActiveTab('theme')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${
                      activeTab === 'theme' 
                      ? 'bg-primary text-white shadow-lg shadow-primary/30' 
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5'
                  }`}
              >
                  <Palette size={18} /> Appearance (Theme)
              </button>

              <div className="pt-6 mt-6 border-t border-gray-200 dark:border-white/10">
                <button 
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                >
                    <LogOut size={18} /> Sign Out
                </button>
              </div>
          </div>

          {/* ── COLUMN RTL (NỘI DUNG CHÍNH) ── */}
          <div className="flex-1 bg-white dark:bg-[#1a1a1a]/40 backdrop-blur-sm rounded-3xl border border-gray-100 dark:border-white/10 p-4 md:p-8 shadow-sm">
              <div className="animate-in fade-in duration-300">
                  
                  {/* ====== ACCOUNT & PROFILE ====== */}
                  {activeTab === 'account' && (
                      <div className="space-y-8 max-w-xl">
                          <div>
                              <h3 className="text-xl font-black dark:text-white text-gray-900">Profile Information</h3>
                              <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">This information will be displayed publicly so be careful what you share.</p>
                          </div>

                          <div className="space-y-6">
                              {/* Avatar Upload */}
                              <div className="flex items-center gap-6 p-4 rounded-2xl bg-gray-50 dark:bg-black/20 border border-gray-100 dark:border-white/5">
                                  <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                                      <img 
                                          src={avatarPreview || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'U')}&background=6366f1&color=fff`} 
                                          className="w-20 h-20 rounded-full object-cover border-4 border-white dark:border-[#222] shadow-lg group-hover:opacity-60 transition-opacity bg-white" 
                                          alt="User Avatar"
                                          onError={(e) => {
                                            e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'U')}&background=6366f1&color=fff`;
                                          }}
                                      />
                                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                          <Camera className="text-gray-900 dark:text-white drop-shadow-md" size={24} />
                                      </div>
                                      {isUpdating && (
                                          <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center">
                                              <Loader2 className="w-6 h-6 text-white animate-spin" />
                                          </div>
                                      )}
                                  </div>
                                  <input 
                                      type="file" 
                                      ref={fileInputRef} 
                                      className="hidden" 
                                      accept="image/*" 
                                      onChange={handleAvatarChange} 
                                  />
                                  <div>
                                      <h4 className="font-bold text-gray-900 dark:text-white text-sm">Profile Picture</h4>
                                      <p className="text-xs text-gray-500 mt-1">JPG, GIF or PNG. Max size of 5MB.</p>
                                      <button className="mt-2 text-xs font-bold text-primary hover:underline" onClick={() => fileInputRef.current?.click()}>
                                          Upload Custom Image
                                      </button>
                                  </div>
                              </div>

                              {/* Form Fields */}
                              <div className="space-y-5">
                                  <div>
                                      <label className="block text-xs font-black uppercase text-gray-500 dark:text-gray-400 tracking-wider mb-2">Display Name</label>
                                      <input 
                                          type="text" 
                                          value={name}
                                          onChange={(e) => setName(e.target.value)}
                                          className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                                      />
                                  </div>

                                  <div>
                                      <label className="block text-xs font-black uppercase text-gray-500 dark:text-gray-400 tracking-wider mb-2">Email Address (Read-only)</label>
                                      <input 
                                          type="text" 
                                          value={user.email || ''}
                                          disabled
                                          className="w-full bg-gray-100 dark:bg-white/5 border border-transparent rounded-xl px-4 py-3 text-gray-500 dark:text-gray-500 font-medium cursor-not-allowed opacity-70"
                                      />
                                  </div>

                                  <div>
                                      <label className="block text-xs font-black uppercase text-gray-500 dark:text-gray-400 tracking-wider mb-2">About (Bio)</label>
                                      <textarea 
                                          value={bio}
                                          onChange={(e) => setBio(e.target.value)}
                                          maxLength={150}
                                          placeholder="A brief description about yourself..."
                                          className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all resize-none h-28"
                                      />
                                      <div className="flex justify-between items-center mt-1.5">
                                          <span className="text-[10px] text-gray-400 font-medium">This will be shown on your profile card.</span>
                                          <span className="text-xs text-gray-400 font-bold">{bio?.length || 0} / 150</span>
                                      </div>
                                  </div>
                              </div>

                              {/* Save Button */}
                              <div className="pt-4 flex items-center gap-4">
                                  <button 
                                      onClick={handleSaveProfile}
                                      disabled={isUpdating}
                                      className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-lg shadow-primary/25 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-70 disabled:active:scale-100"
                                  >
                                      {isUpdating ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : 'Save Changes'}
                                  </button>
                                  {showSuccess && (
                                      <span className="flex items-center gap-1.5 text-sm font-bold text-green-500 animate-in slide-in-from-left fade-in">
                                          <CheckCircle2 size={16} /> Saved Successfully
                                      </span>
                                  )}
                              </div>

                          </div>
                      </div>
                  )}

                  {/* ====== PRIVACY ====== */}
                  {activeTab === 'privacy' && (
                      <div className="space-y-8 max-w-2xl animate-in slide-in-from-right-4 fade-in duration-300">
                          <div>
                              <h3 className="text-xl font-black dark:text-white text-gray-900">Privacy & Security</h3>
                              <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Manage your account security and password.</p>
                          </div>

                          <div className="bg-white dark:bg-[#0f0f10]/60 dark:backdrop-blur-sm border border-gray-100 dark:border-white/10 rounded-3xl p-8 shadow-sm">
                              <h4 className="font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                                  Ghost Mode
                              </h4>
                              <div className="flex items-center justify-between bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-4">
                                  <div>
                                      <p className="text-sm font-bold dark:text-white text-gray-900">Hide Online Status</p>
                                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">If enabled, you will appear offline to everyone, even when you are active.</p>
                                  </div>
                                  
                                  {/* Toggle Switch */}
                                  <button 
                                      onClick={async () => {
                                          const newVal = !hideOnlineStatus;
                                          setHideOnlineStatus(newVal);
                                          try {
                                              const res = await api.put('/users/profile', { hideOnlineStatus: newVal });
                                              const updatedUser = { ...user, hideOnlineStatus: newVal };
                                              setUser(updatedUser);
                                              localStorage.setItem('user', JSON.stringify(updatedUser));
                                          } catch (err) {
                                              console.error('Failed to save ghost mode:', err);
                                              setHideOnlineStatus(!newVal); // rollback
                                          }
                                      }}
                                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 dark:focus:ring-offset-[#1a1a1a] ${hideOnlineStatus ? 'bg-primary' : 'bg-gray-200 dark:bg-white/10'}`}
                                  >
                                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${hideOnlineStatus ? 'translate-x-6' : 'translate-x-1'}`} />
                                  </button>
                              </div>
                          </div>

                          <div className="bg-white dark:bg-[#0f0f10]/60 dark:backdrop-blur-sm border border-gray-100 dark:border-white/10 rounded-3xl p-8 shadow-sm">
                              <h4 className="font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
                                  <Lock size={18} className="text-primary" /> Change Password
                              </h4>
                              
                              <div className="space-y-5">
                                  <div>
                                      <label className="block text-xs font-black uppercase text-gray-500 dark:text-gray-400 tracking-wider mb-2">Current Password</label>
                                      <input 
                                          type="password" 
                                          value={oldPassword}
                                          onChange={(e) => setOldPassword(e.target.value)}
                                          placeholder="Enter your current password"
                                          className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                                      />
                                  </div>
                                  <div className="border-t border-gray-100 dark:border-white/5 my-4"></div>
                                  <div>
                                      <label className="block text-xs font-black uppercase text-gray-500 dark:text-gray-400 tracking-wider mb-2">New Password (Optional)</label>
                                      <input 
                                          type="password" 
                                          value={password}
                                          onChange={(e) => setPassword(e.target.value)}
                                          placeholder="Enter new password (min. 6 characters)"
                                          className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                                      />
                                  </div>
                                  <div>
                                      <label className="block text-xs font-black uppercase text-gray-500 dark:text-gray-400 tracking-wider mb-2">Confirm New Password</label>
                                      <input 
                                          type="password" 
                                          value={confirmPassword}
                                          onChange={(e) => setConfirmPassword(e.target.value)}
                                          placeholder="Re-type new password"
                                          className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                                      />
                                  </div>

                                  {passwordError && <p className="text-sm font-bold text-red-500">{passwordError}</p>}
                              </div>

                              {/* Save Button */}
                              <div className="pt-8 flex items-center gap-4 border-t border-gray-100 dark:border-white/5 mt-8">
                                  <button 
                                      onClick={handleSaveProfile}
                                      disabled={isUpdating}
                                      className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-lg shadow-primary/25 transition-all active:scale-95 flex items-center gap-2 disabled:opacity-70 disabled:active:scale-100"
                                  >
                                      {isUpdating ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : 'Save Privacy Changes'}
                                  </button>
                                  {showSuccess && (
                                      <span className="flex items-center gap-1.5 text-sm font-bold text-green-500 animate-in slide-in-from-left fade-in">
                                          <CheckCircle2 size={16} /> Privacy Updated
                                      </span>
                                  )}
                              </div>
                          </div>
                      </div>
                  )}

                  {/* ====== THEME ====== */}
                  {activeTab === 'theme' && (
                      <div className="space-y-8 max-w-2xl animate-in slide-in-from-right-4 fade-in duration-300">
                          <div>
                              <h3 className="text-xl font-black dark:text-white text-gray-900">Appearance (Theme)</h3>
                              <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Personalize your experience with custom accent colors and themes.</p>
                          </div>

                          <div className="space-y-6">
                              
                              {/* Light Themes Section */}
                              <div>
                                  <h4 className="flex items-center gap-2 text-xs font-black uppercase text-gray-500 tracking-wider mb-4"><Sun size={16}/> Light Themes</h4>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                      {[
                                          { name: 'Classic Day', color: '#3b82f6', bg: '#f8fafc' },
                                          { name: 'Ocean Breeze', color: '#0ea5e9', bg: '#f0f9ff' },
                                          { name: 'Sakura Blossom', color: '#fb7185', bg: '#fff1f2' }
                                      ].map((t) => (
                                          <button
                                              key={t.name}
                                              onClick={() => handleThemeChange(t.name)}
                                              className={`relative flex flex-col p-4 rounded-2xl border-2 text-left transition-all overflow-hidden ${
                                                  user.theme === t.name 
                                                  ? 'border-primary ring-4 ring-primary/20 scale-[1.02] shadow-xl' 
                                                  : 'border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
                                              }`}
                                              style={{ backgroundColor: t.bg }}
                                          >
                                              <div className="w-8 h-8 rounded-full mb-3 shadow-md" style={{ backgroundColor: t.color }}></div>
                                              <span className="font-bold text-gray-900">{t.name}</span>
                                              {user.theme === t.name && (
                                                  <div className="absolute top-3 right-3 text-primary"><CheckCircle2 size={20} /></div>
                                              )}
                                          </button>
                                      ))}
                                  </div>
                              </div>

                              {/* Dark Themes Section */}
                              <div className="pt-4 border-t border-gray-100 dark:border-white/10">
                                  <h4 className="flex items-center gap-2 text-xs font-black uppercase text-gray-500 tracking-wider mb-4"><Moon size={16}/> Dark Themes</h4>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                      {[
                                          { name: 'Midnight Void', color: '#5865f2', bg: '#1e1f22' },
                                          { name: 'Cyberpunk Neon', color: '#00ff9c', bg: '#050505' },
                                          { name: 'Crimson Night', color: '#e11d48', bg: '#1c0f13' }
                                      ].map((t) => (
                                          <button
                                              key={t.name}
                                              onClick={() => handleThemeChange(t.name)}
                                              className={`relative flex flex-col p-4 rounded-2xl border-2 text-left transition-all overflow-hidden ${
                                                  user.theme === t.name 
                                                  ? 'border-primary ring-4 ring-primary/20 scale-[1.02] shadow-xl' 
                                                  : 'border-gray-800 hover:border-gray-700'
                                              }`}
                                              style={{ backgroundColor: t.bg }}
                                          >
                                              <div className="w-8 h-8 rounded-full mb-3 shadow-md border-2 border-white/10" style={{ backgroundColor: t.color }}></div>
                                              <span className="font-bold text-gray-100">{t.name}</span>
                                              {user.theme === t.name && (
                                                  <div className="absolute top-3 right-3" style={{ color: t.color }}><CheckCircle2 size={20} /></div>
                                              )}
                                          </button>
                                      ))}
                                  </div>
                              </div>

                          </div>
                      </div>
                  )}

              </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}