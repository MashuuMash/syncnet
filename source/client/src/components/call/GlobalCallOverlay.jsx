import { Phone, X } from 'lucide-react';
import { useCall } from '../../context/CallContext';
import CallContainer from '../../pages/call/CallContainer';

export default function GlobalCallOverlay() {
    const { 
        callState, 
        incomingCall, 
        callType, 
        remoteStream, 
        localStream, 
        acceptCall, 
        endCall, 
        targetName 
    } = useCall();

    if (!callState) return null;

    return (
        <div className="fixed inset-0 z-[999] pointer-events-none">
            {/* Incoming Call Modal */}
            {callState === 'incoming' && incomingCall && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-2xl flex items-center justify-center pointer-events-auto">
                    <div className="bg-white dark:bg-[#1f1f1f] p-10 rounded-[40px] flex flex-col items-center shadow-2xl scale-110 animate-in zoom-in-95">
                        <img 
                            src={incomingCall.fromAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(incomingCall.fromName || 'U')}&background=22c55e&color=fff`} 
                            className="w-32 h-32 rounded-full object-cover mb-6 border-4 border-green-500 p-1"
                            alt="caller"
                        />
                        <h3 className="text-2xl font-black dark:text-white mb-8 tracking-tighter uppercase text-center">
                            Incoming {callType} Call<br/>
                            <span className="text-sm font-bold text-gray-500">{incomingCall.fromName}</span>
                        </h3>
                        <div className="flex gap-10">
                            <button 
                                onClick={acceptCall} 
                                className="w-16 h-16 bg-green-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all outline-none"
                            >
                                <Phone size={32} />
                            </button>
                            <button 
                                onClick={endCall} 
                                className="w-16 h-16 bg-red-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all outline-none"
                            >
                                <X size={32} />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Outgoing Call UI */}
            {callState === 'calling' && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-2xl flex items-center justify-center pointer-events-auto">
                    <div className="bg-white dark:bg-[#1f1f1f] p-10 rounded-[40px] flex flex-col items-center shadow-2xl scale-110 animate-in zoom-in-95">
                        <div className="w-32 h-32 rounded-full bg-primary/20 flex items-center justify-center mb-6 animate-pulse">
                            <Phone size={48} className="text-primary" />
                        </div>
                        <h3 className="text-2xl font-black dark:text-white mb-8 tracking-tighter uppercase">Calling {targetName}...</h3>
                        <button 
                            onClick={endCall} 
                            className="w-16 h-16 bg-red-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all outline-none"
                        >
                            <X size={32} />
                        </button>
                    </div>
                </div>
            )}

            {/* Active Call UI */}
            {callState === 'in-call' && (
                <div className="pointer-events-auto">
                    <CallContainer 
                        userName={targetName}
                        isVideo={callType === 'video'}
                        localStream={localStream}
                        remoteStream={remoteStream}
                        onEndCall={endCall}
                    />
                </div>
            )}
        </div>
    );
}
