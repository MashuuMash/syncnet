import { CheckCircle, AlertCircle, X } from 'lucide-react';

export default function ToastContainer({ toasts }) {
  return (
    <div className="fixed bottom-5 right-5 z-100 flex flex-col gap-2">
      {toasts.map((t) => (
        <div 
          key={t.id} 
          className={`flex items-center gap-3 p-4 rounded-xl shadow-2xl border animate-slide-in ${
            t.type === 'success' 
            ? 'bg-green-500/10 border-green-500/20 text-green-500' 
            : 'bg-red-500/10 border-red-500/20 text-red-500'
          } backdrop-blur-md`}
        >
          {t.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span className="text-sm font-bold">{t.message}</span>
        </div>
      ))}
    </div>
  );
}