import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Phone, X } from 'lucide-react';
import api from '../../lib/axios';
import { socketService } from '../../lib/socket';
import CallContainer from '../../pages/call/CallContainer';

export default function GlobalCallManager() {
  const location = useLocation();
  const callStateRef = useRef(null);
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  const [callState, setCallState] = useState(null); // null | 'incoming' | 'in-call'
  const [callType, setCallType] = useState(null); // 'audio' | 'video'
  const [incomingCall, setIncomingCall] = useState(null); // { from, fromName, fromAvatar, offer, isVideo }
  const [remoteStream, setRemoteStream] = useState(null);

  const ringtoneRef = useRef(new Audio(window.location.origin + '/sounds/ringtone.mp3'));
  const lastSfxAtRef = useRef(0);
  const sfxCallConnectRef = useRef(new Audio(window.location.origin + '/sounds/call_connect.mp3'));
  const sfxCallEndRef = useRef(new Audio(window.location.origin + '/sounds/call_end.mp3'));
  const sfxCallRejectedRef = useRef(new Audio(window.location.origin + '/sounds/call_rejected.mp3'));
  const sfxErrorRef = useRef(new Audio(window.location.origin + '/sounds/error.mp3'));

  const playSfx = (audioRef, { volume = 0.6, throttleMs = 200 } = {}) => {
    const now = Date.now();
    if (now - lastSfxAtRef.current < throttleMs) return;
    lastSfxAtRef.current = now;
    try {
      const a = audioRef.current;
      if (!a) return;
      a.volume = volume;
      a.currentTime = 0;
      a.play().catch(() => {});
    } catch {}
  };

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  const isChatRoute = location.pathname === '/chat' || location.pathname === '/archive';
  // If we're inside chat/archive and not already handling a call globally, let Chat.jsx own the call UI.
  const enabled = !isChatRoute || !!callStateRef.current;

  // Socket listener for ICE (needed even outside /chat)
  useEffect(() => {
    if (!enabled) return;
    const socket = socketService.getSocket();
    if (!socket) return;

    const handleIce = async ({ candidate }) => {
      const peer = peerRef.current;
      if (!peer) return;

      if (peer.remoteDescription) {
        await peer.addIceCandidate(new RTCIceCandidate(candidate));
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
    };

    socket.on('call:ice', handleIce);
    return () => socket.off('call:ice', handleIce);
  }, [enabled]);

  // Global window events dispatched by App.jsx
  useEffect(() => {
    if (!enabled) return;
    const handleIncoming = (e) => {
      const { from, offer, isVideo, fromName, fromAvatar } = e.detail || {};
      if (!from || !offer) return;

      // Busy check
      if (callStateRef.current) {
        const socket = socketService.getSocket();
        socket?.emit('call:end', { to: from, rejected: true, busy: true });
        return;
      }

      ringtoneRef.current.loop = true;
      ringtoneRef.current.play().catch(() => {});

      const fallbackName = fromName || 'Unknown';
      const fallbackAvatar =
        fromAvatar ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(fallbackName)}&background=22c55e&color=fff`;

      setIncomingCall({
        from,
        offer,
        isVideo: !!isVideo,
        fromName: fallbackName,
        fromAvatar: fallbackAvatar
      });
      setCallType(isVideo ? 'video' : 'audio');
      setCallState('incoming');

      // Resolve caller profile if missing/placeholder
      if (!fromName || !fromAvatar) {
        api
          .get(`/users/${from}`)
          .then((res) => {
            const u = res.data;
            setIncomingCall((prev) =>
              prev
                ? {
                    ...prev,
                    fromName: u?.name || prev.fromName,
                    fromAvatar: u?.avatar || prev.fromAvatar
                  }
                : prev
            );
          })
          .catch(() => {});
      }
    };

    const handleCallEnd = () => {
      endCall({ remoteEnd: true });
    };

    window.addEventListener('incoming_call', handleIncoming);
    window.addEventListener('call_end', handleCallEnd);
    return () => {
      window.removeEventListener('incoming_call', handleIncoming);
      window.removeEventListener('call_end', handleCallEnd);
    };
  }, [enabled]);

  const cleanupCall = () => {
    peerRef.current?.close();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    peerRef.current = null;
    localStreamRef.current = null;
    pendingCandidatesRef.current = [];

    ringtoneRef.current.pause();
    ringtoneRef.current.currentTime = 0;

    setRemoteStream(null);
    setCallState(null);
    setIncomingCall(null);
    setCallType(null);
  };

  const endCall = ({ remoteEnd } = { remoteEnd: false }) => {
    const socket = socketService.getSocket();
    const targetId = incomingCall?.from;

    if (!remoteEnd && targetId) {
      socket?.emit('call:end', { to: targetId });
    }
    playSfx(sfxCallEndRef, { volume: 0.5, throttleMs: 400 });
    cleanupCall();
  };

  const acceptCall = async () => {
    if (!incomingCall) return;
    const socket = socketService.getSocket();
    if (!socket) return;

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: incomingCall.isVideo
      });
    } catch (err) {
      playSfx(sfxErrorRef, { volume: 0.6, throttleMs: 400 });
      throw err;
    }

    localStreamRef.current = stream;

    const peer = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    peerRef.current = peer;

    stream.getTracks().forEach((track) => peer.addTrack(track, stream));

    peer.ontrack = (event) => {
      const s = event.streams?.[0];
      if (s) setRemoteStream(s);
    };

    peer.onicecandidate = (e) => {
      if (e.candidate) {
        socket.emit('call:ice', {
          to: incomingCall.from,
          candidate: e.candidate
        });
      }
    };

    await peer.setRemoteDescription(new RTCSessionDescription(incomingCall.offer));

    pendingCandidatesRef.current.forEach(async (c) => {
      await peer.addIceCandidate(new RTCIceCandidate(c));
    });
    pendingCandidatesRef.current = [];

    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);

    socket.emit('call:answer', {
      to: incomingCall.from,
      answer
    });

    ringtoneRef.current.pause();
    ringtoneRef.current.currentTime = 0;

    playSfx(sfxCallConnectRef, { volume: 0.5, throttleMs: 400 });
    setCallState('in-call');
  };

  if (!enabled) return null;
  if (callState !== 'incoming' && callState !== 'in-call') return null;

  if (callState === 'in-call') {
    return (
      <CallContainer
        userName={incomingCall?.fromName || 'Unknown'}
        isVideo={callType === 'video'}
        localStream={localStreamRef.current}
        remoteStream={remoteStream}
        onEndCall={() => endCall({ remoteEnd: false })}
      />
    );
  }

  // Incoming modal
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-2xl flex items-center justify-center z-[300]">
      <div className="bg-white dark:bg-[#1f1f1f] p-10 rounded-[40px] flex flex-col items-center shadow-2xl scale-110 animate-in zoom-in-95">
        <img
          src={incomingCall?.fromAvatar}
          className="w-32 h-32 rounded-full object-cover mb-6 border-4 border-green-500 p-1"
          alt="caller avatar"
          onError={(e) => {
            e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(incomingCall?.fromName || 'U')}&background=22c55e&color=fff`;
          }}
        />
        <h3 className="text-2xl font-black dark:text-white mb-2 tracking-tighter uppercase">
          Incoming {callType} Call
        </h3>
        <p className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-8">
          {incomingCall?.fromName || 'Unknown'}
        </p>
        <div className="flex gap-10">
          <button
            onClick={acceptCall}
            className="w-16 h-16 bg-green-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all outline-none"
          >
            <Phone size={32} />
          </button>
          <button
            onClick={() => {
              const socket = socketService.getSocket();
              socket?.emit('call:end', { to: incomingCall?.from, rejected: true });
              playSfx(sfxCallRejectedRef, { volume: 0.6, throttleMs: 400 });
              endCall({ remoteEnd: false });
            }}
            className="w-16 h-16 bg-red-500 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all outline-none"
          >
            <X size={32} />
          </button>
        </div>
      </div>
    </div>
  );
}

