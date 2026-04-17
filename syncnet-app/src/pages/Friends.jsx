import { useState, useEffect } from 'react';
import { Search, MoreVertical, MessageSquare, UserPlus, Check, X, Users as UsersIcon, Inbox, Clock, UserMinus, Send } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';
import { socketService } from '../lib/socket';
import ProfilePopup from '../components/ProfilePopup';

export default function Friends() {
  const [activeTab, setActiveTab] = useState('FRIENDS');
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [search, setSearch] = useState('');
  const [showUnfriendModal, setShowUnfriendModal] = useState(false);
  const [unfriendConfirm, setUnfriendConfirm] = useState(null);
  const [viewingProfileId, setViewingProfileId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 6;
  const navigate = useNavigate();

  const fetchUsers = async () => {
    try {
      const [usersRes, meRes] = await Promise.all([
        api.get(`/users?search=${search}`),
        api.get(`/users/me`)
      ]);
      setUsers(usersRes.data);
      setCurrentUser(meRes.data);
    } catch (error) {
      console.error("Failed to fetch friends", error);
    }
  };

  useEffect(() => {
    fetchUsers();

    const socket = socketService.getSocket();
    if (socket) {
      const handlePresence = ({ userId, isOnline }) => {
        const idStr = userId?.toString();
        setUsers(prev => prev.map(u => u._id === idStr ? { ...u, isOnline } : u));
      };

      const refreshList = () => { fetchUsers(); };

      socket.on('user_status_change', handlePresence);
      socket.on('friend_request_received', refreshList);
      socket.on('friend_request_accepted', refreshList);

      return () => {
        socket.off('user_status_change', handlePresence);
        socket.off('friend_request_received', refreshList);
        socket.off('friend_request_accepted', refreshList);
      }
    }
  }, [search]);

  // Reset ve trang 1 khi doi tab hoac tim kiem
  useEffect(() => { setCurrentPage(1); }, [activeTab, search]);

  const handleChat = (user) => navigate('/chat', { state: { selectedUser: user } });

  const handleAction = async (action, id) => {
    try {
      await api.post(`/users/${action}/${id}`);
      fetchUsers();
    } catch (e) {
      console.error(e);
    }
  }

  const handleUnfriend = async () => {
    if (!unfriendConfirm) return;
    try {
        await api.post(`/users/unfriend/${unfriendConfirm._id}`);
        fetchUsers();
        setUnfriendConfirm(null);
        setShowUnfriendModal(false);
    } catch(e) {}
  };

  if (!currentUser) return null;

  // LOGIC PHÂN LOẠI
  const isPending = (uId) => users.find(u => u._id === uId && u.friendRequests?.includes(currentUser._id));
  
  // Tab display logic
  let displayUsers = [];
  let viewTitle = "";

  if (search.length > 0) {
      displayUsers = users;
      viewTitle = "Search Results (Explore Network)";
  } else {
      if (activeTab === 'FRIENDS') {
          displayUsers = users.filter(u => currentUser.friends.includes(u._id));
          viewTitle = "Your Friends";
      } else if (activeTab === 'REQUESTS') {
          displayUsers = users.filter(u => currentUser.friendRequests.includes(u._id));
          viewTitle = "Friend Requests";
      } else if (activeTab === 'PENDING') {
          // Những người mà MÌNH đã gửi lời mời (họ có ID của mình trong friendRequests)
          // Do API /users trả về toàn bộ, ta lọc những người có mình trong friendRequests
          displayUsers = users.filter(u => u.friendRequests?.includes(currentUser._id));
          viewTitle = "Pending Requests Sent";
      }
  }

  const totalPages = Math.ceil(displayUsers.length / PAGE_SIZE);
  const paginatedUsers = displayUsers.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto w-full h-full flex flex-col">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-black dark:text-white flex items-center gap-3"><UsersIcon /> People</h2>
          <p className="text-gray-500 mt-2">Connect and add friends securely to your network</p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-2.5 text-gray-400" size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search all users..."
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-white/5 border dark:border-white/10 rounded-full dark:text-white outline-none focus:border-primary shadow-sm"
          />
        </div>
      </div>

      {search.length === 0 && (
        <div className="flex gap-4 mb-6 border-b dark:border-white/10 pb-2">
            {[
                { id: 'FRIENDS', label: 'Friends', icon: UsersIcon },
                { id: 'REQUESTS', label: 'Incoming', icon: Inbox, badge: currentUser.friendRequests.length },
                { id: 'PENDING', label: 'Pending', icon: Clock, badge: users.filter(u => u.friendRequests?.includes(currentUser._id)).length }
            ].map(tab => (
                <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`pb-2 px-4 font-bold border-b-2 flex items-center gap-2 transition-all ${activeTab === tab.id ? 'border-primary text-primary' : 'text-gray-400 border-transparent hover:text-gray-600'}`}
                >
                    <tab.icon size={18} />
                    {tab.label}
                    {tab.badge > 0 && (
                        <span className="ml-1 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                            {tab.badge}
                        </span>
                    )}
                </button>
            ))}
        </div>
      )}

      <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">{viewTitle}</h3>

      <div className="flex-1 overflow-y-auto pr-2">
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
          {displayUsers.length > 0 ? paginatedUsers.map(u => {
            const isFriend = currentUser.friends.includes(u._id);
            const hasSentMeRequest = currentUser.friendRequests.includes(u._id);
            const iSentThemRequest = u.friendRequests?.includes(currentUser._id);

            return (
              <div key={u._id} className="p-5 bg-white dark:bg-white/5 rounded-3xl border dark:border-white/5 flex justify-between items-center group hover:shadow-xl transition-all duration-300">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <img
                      src={u.avatar}
                      className="w-16 h-16 rounded-full object-cover border-2 border-primary/20 cursor-pointer hover:opacity-80 transition"
                      onClick={() => setViewingProfileId(u._id)}
                      title="View profile"
                    />
                    {u.isOnline && <span className="absolute bottom-0 right-0 w-4 h-4 bg-green-500 rounded-full border-2 border-white dark:border-gray-900"></span>}
                  </div>
                  <div>
                    <h4 className="font-bold text-lg dark:text-white">{u.name}</h4>
                    <p className="text-xs text-gray-500">{u.email}</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  {search.length > 0 ? (
                      // CHẾ ĐỘ SEARCH (EXPLORE)
                      <>
                        {isFriend ? (
                            <button onClick={() => handleChat(u)} className="px-4 py-2 bg-primary text-white rounded-2xl font-bold flex items-center gap-2">
                                <MessageSquare size={16} /> Chat
                            </button>
                        ) : hasSentMeRequest ? (
                            <span className="text-xs font-bold text-orange-500 bg-orange-500/10 px-3 py-2 rounded-xl">Chờ bạn đồng ý</span>
                        ) : iSentThemRequest ? (
                            <button onClick={() => handleAction('friend-request', u._id)} className="px-4 py-2 bg-gray-100 dark:bg-white/5 text-gray-500 rounded-2xl font-bold">
                                Đã gửi
                            </button>
                        ) : (
                            <button onClick={() => handleAction('friend-request', u._id)} className="px-4 py-2 bg-primary text-white rounded-2xl font-bold flex items-center gap-2">
                                <UserPlus size={16} /> Kết bạn
                            </button>
                        )}
                      </>
                  ) : (
                      // CHẾ ĐỘ TAB
                      <>
                        {activeTab === 'FRIENDS' && (
                            <div className="flex items-center gap-1">
                                <button onClick={() => handleChat(u)} className="p-3 bg-primary text-white rounded-2xl">
                                    <MessageSquare size={20} />
                                </button>
                                <button 
                                    onClick={() => { setUnfriendConfirm(u); setShowUnfriendModal(true); }}
                                    className="p-3 bg-red-100 dark:bg-red-500/10 text-red-500 rounded-2xl hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                >
                                    <UserMinus size={20} />
                                </button>
                            </div>
                        )}

                        {activeTab === 'REQUESTS' && (
                            <div className="flex gap-2">
                                <button onClick={() => handleAction('friend-accept', u._id)} className="p-3 bg-green-500 text-white rounded-2xl flex items-center gap-2 font-bold px-4">
                                    <Check size={20} /> Đồng ý
                                </button>
                                <button onClick={() => handleAction('friend-reject', u._id)} className="p-3 bg-gray-100 dark:bg-white/5 text-gray-500 rounded-2xl">
                                    <X size={20} />
                                </button>
                            </div>
                        )}

                        {activeTab === 'PENDING' && (
                            <button onClick={() => handleAction('friend-request', u._id)} className="px-4 py-2 bg-gray-100 dark:bg-white/5 text-gray-500 rounded-2xl font-bold flex items-center gap-2">
                                <X size={16} /> Hủy yêu cầu
                            </button>
                        )}
                      </>
                  )}
                </div>
              </div>
            )
          }) : (
              <div className="flex flex-col items-center justify-center p-20 opacity-30 text-center">
                  <Inbox size={64} className="mb-4" />
                  <p className="font-bold">No users found in this section</p>
              </div>
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6 pt-4 border-t dark:border-white/10">
          <p className="text-sm text-gray-400">
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, displayUsers.length)} of {displayUsers.length}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-4 py-2 text-sm font-bold rounded-xl bg-white dark:bg-white/5 border dark:border-white/10 text-gray-600 dark:text-gray-300 disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-white/10 transition-all"
            >
              Previous
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`w-9 h-9 text-sm font-bold rounded-xl transition-all ${
                  page === currentPage
                    ? 'bg-primary text-white shadow-md'
                    : 'bg-white dark:bg-white/5 border dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10'
                }`}
              >
                {page}
              </button>
            ))}

            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-4 py-2 text-sm font-bold rounded-xl bg-white dark:bg-white/5 border dark:border-white/10 text-gray-600 dark:text-gray-300 disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-white/10 transition-all"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Unfriend Modal */}
      {showUnfriendModal && unfriendConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#1f1f1f] rounded-3xl w-full max-w-sm p-8 text-center shadow-2xl">
                <div className="w-16 h-16 bg-red-100 dark:bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <UserMinus size={32} />
                </div>
                <h3 className="text-2xl font-black dark:text-white mb-2">Hủy kết bạn</h3>
                <p className="text-gray-500 dark:text-gray-400 mb-8 text-sm">Bạn có chắc chắn muốn hủy kết bạn với <b>{unfriendConfirm.name}</b>?</p>
                <div className="flex gap-3">
                    <button onClick={() => { setShowUnfriendModal(false); setUnfriendConfirm(null); }} className="flex-1 px-4 py-3 bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 text-gray-700 dark:text-white rounded-xl font-bold transition">Hủy</button>
                    <button onClick={() => { handleUnfriend(); }} className="flex-1 px-4 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-bold transition">Đồng ý</button>
                </div>
            </div>
        </div>
      )}

      {viewingProfileId && (
        <ProfilePopup
          userId={viewingProfileId}
          onClose={() => setViewingProfileId(null)}
          currentFriends={(currentUser?.friends || []).map((id) => ({ _id: id }))}
          onChat={(user) => handleChat(user)}
        />
      )}
    </div>
  );
}