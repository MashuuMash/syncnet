import { Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react';

export default function CallContainer({ isVideo = false, onEndCall }) {
  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col items-center justify-center">
      <div className="absolute top-8 left-8 flex items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-primary/20" />
        <div>
          <h3 className="text-white font-bold text-lg">Alice</h3>
          <p className="text-primary text-sm">In call...</p>
        </div>
      </div>

      <div className="flex-1 w-full flex items-center justify-center">
        {isVideo ? (
          <div className="relative w-full h-full flex items-center justify-center">
             {/* Remote Video */}
            <div className="w-full h-full bg-gray-900 flex items-center justify-center text-white/20">
              <Video size={120} strokeWidth={1} />
            </div>
            {/* Local Video Preview */}
            <div className="absolute bottom-24 right-8 w-48 h-32 bg-black border-2 border-white/20 rounded-xl overflow-hidden shadow-2xl">
              <div className="w-full h-full bg-gray-800 flex items-center justify-center text-white/10">
                <Video size={24} />
              </div>
            </div>
          </div>
        ) : (
          <div className="w-40 h-40 rounded-full bg-linear-to-tr from-primary to-blue-500 flex items-center justify-center shadow-[0_0_50px_rgba(88,101,242,0.3)]">
            <User size={80} className="text-white" />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-12 flex gap-6">
        <button className="p-4 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"><Mic size={24} /></button>
        {isVideo && <button className="p-4 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"><Video size={24} /></button>}
        <button onClick={onEndCall} className="p-4 bg-red-500 hover:bg-red-600 rounded-full text-white transition-all transform hover:scale-110">
          <PhoneOff size={24} />
        </button>
      </div>
    </div>
  );
}