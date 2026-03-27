import { Activity, MessageCircle, UserPlus, Video, Users } from 'lucide-react';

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
  const activityFeed = [
    { id: 1, user: "Bob", action: "joined Developers group", icon: UserPlus },
    { id: 2, user: "Alice", action: "sent a new message", icon: MessageCircle },
    { id: 3, user: "Charlie", action: "started a video call", icon: Video },
  ];

  return (
    <div className="p-8 h-full overflow-y-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold dark:text-white">Welcome back!</h1>
        <p className="text-gray-500">Here's what's happening in SyncNet.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard icon={MessageCircle} label="Messages Today" value="128" />
        <StatCard icon={Activity} label="Server Load" value="12%" />
        <StatCard icon={Users} label="Active Friends" value="5" />
      </div>

      <div className="bg-white dark:bg-white/5 rounded-2xl p-6 border border-gray-100 dark:border-white/10">
        <h3 className="text-lg font-bold mb-4 dark:text-white flex items-center gap-2">
          <Activity size={20} className="text-primary" /> Recent Activity
        </h3>
        <div className="space-y-4">
          {activityFeed.map((item) => (
            <div key={item.id} className="flex items-center gap-4 p-3 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-colors">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <p className="text-sm dark:text-gray-300">
                <span className="font-bold">{item.user}</span> {item.action}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}