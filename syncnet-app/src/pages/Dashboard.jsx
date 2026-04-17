import { useEffect, useState } from 'react';
import { Activity, MessageCircle, Users } from 'lucide-react';
import api from '../lib/axios';
import { socketService } from '../lib/socket';

const StatCard = ({ icon: Icon, label, value }) => (
  <div className="p-6 bg-white dark:bg-white/5 rounded-2xl border border-gray-100 dark:border-white/10">
    <div className="flex items-center gap-4">
      <div className="p-3 bg-primary/10 rounded-lg text-primary">
        <Icon size={24} />
      </div>
      <div>
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
        <p className="text-2xl font-bold dark:text-white">{value}</p>
      </div>
    </div>
  </div>
);

export default function Dashboard() {
  const [messagesToday, setMessagesToday] = useState(0);
  const [activeFriends, setActiveFriends] = useState(0);
  const [activities, setActivities] = useState([]);
  const [serverLoad, setServerLoad] = useState(0);

  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket) return;

    const initDashboard = async () => {
      try {
        // ===== ACTIVE FRIENDS =====
        const userRes = await api.get('/users/me');
        const friends = userRes.data?.friends || [];
        const active = friends.filter(f => f.isOnline);
        setActiveFriends(active.length);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        let allMessages = [];

        // ===== GROUP =====
        const groupsRes = await api.get('/groups');
        const groups = groupsRes.data || [];

        const groupResults = await Promise.all(
          groups.map(g => api.get(`/messages/group/${g._id}`))
        );

        groupResults.forEach(res => {
          allMessages = [...allMessages, ...(res.data || [])];
        });

        // ===== 1-1 =====
        const conversationsRes = await api.get('/messages/conversations');
        const conversations = conversationsRes.data || {};

        const oneToOnePromises = Object.keys(conversations).map(userId =>
          api.get(`/messages/${userId}`)
        );

        const oneToOneResults = await Promise.all(oneToOnePromises);

        oneToOneResults.forEach(res => {
          allMessages = [...allMessages, ...(res.data || [])];
        });

        // ===== FILTER =====
        const filtered = allMessages.filter(m => {
          const senderId =
            typeof m.senderId === 'object'
              ? m.senderId._id
              : m.senderId;

          return (
            m.createdAt &&
            new Date(m.createdAt) >= today &&
            senderId?.toString() !== currentUser._id?.toString() &&
            !m.isDeleted
          );
        });

        setMessagesToday(filtered.length);
        setServerLoad(Math.min(100, filtered.length * 5));

        // ===== ACTIVITY =====
        const activityRes = await api.get('/messages/dashboard/activity');
        const activityData = activityRes.data || [];

        setActivities(
          activityData.map(a => ({
            id: a.id,
            msgId: a.messageId,
            user: a.user,
            action:
              a.type === 'call'
                ? 'started a call'
                : 'sent a new message'
          }))
        );

      } catch (err) {
        console.error(err);
      }
    };

    initDashboard();

    socket.off('dashboard_update');
    socket.off('user_status_change');

    const setupListeners = () => {
      socket.on('dashboard_update', (payload) => {
        const { type, user, message } = payload;
        const msgId = message?._id;

        if (user?._id?.toString() === currentUser._id?.toString()) return;

        let action = 'sent a new message';

        if (type === 'call') {
          action =
            message?.callData?.type === 'video'
              ? 'started a video call'
              : 'started an audio call';
        }

        setActivities(prev => {
          if (msgId && prev.some(a => a.msgId === msgId)) return prev;

          setMessagesToday(prev => prev + 1);
          setServerLoad(prev => Math.min(100, prev + 2));

          return [
            {
              id: Date.now(),
              msgId,
              user: user?.name || message?.senderId?.name || 'Someone',
              action,
            },
            ...prev.slice(0, 2)
          ];
        });
      });

      socket.on('user_status_change', async () => {
        try {
          const userRes = await api.get('/users/me');
          const friends = userRes.data?.friends || [];
          const active = friends.filter(f => f.isOnline);
          setActiveFriends(active.length);
        } catch {}
      });
    };

    // ✅ FIX REALTIME FIRST EVENT
    if (socket.connected) {
      setupListeners();
    } else {
      socket.once('connect', setupListeners);
    }

    return () => {
      socket.off('dashboard_update');
      socket.off('user_status_change');
    };
  }, []);

  return (
    <div className="p-4 md:p-8 h-full overflow-y-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold dark:text-white">Welcome back!</h1>
        <p className="text-gray-500">Here's what's happening in SyncNet.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard icon={MessageCircle} label="Messages Today" value={messagesToday} />
        <StatCard icon={Activity} label="Server Load" value={`${serverLoad}%`} />
        <StatCard icon={Users} label="Active Friends" value={activeFriends} />
      </div>

      <div className="bg-white dark:bg-white/5 rounded-2xl p-6 border border-gray-100 dark:border-white/10">
        <h3 className="text-lg font-bold mb-4 dark:text-white flex items-center gap-2">
          <Activity size={20} className="text-primary" /> Recent Activity
        </h3>

        <div className="space-y-4">
          {activities.length === 0 ? (
            <p className="text-gray-400 text-sm">No activity today</p>
          ) : (
            activities.map(item => (
              <div key={item.id} className="flex items-center gap-4 p-3 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-colors">
                <div className="w-2 h-2 rounded-full bg-primary" />
                <p className="text-sm dark:text-gray-300">
                  <span className="font-bold">{item.user}</span> {item.action}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}