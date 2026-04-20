import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react';

export default function CallContainer({ userName, isVideo = false, localStream, remoteStream, onEndCall }) {

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const audioRef = useRef(null);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  useEffect(() => {
    if (localVideoRef.current && localStream instanceof MediaStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
      remoteVideoRef.current.play().catch(err => console.warn("Auto-play wait for interaction:", err));
    }
    if (audioRef.current && remoteStream) {
      audioRef.current.srcObject = remoteStream;
      audioRef.current.play().catch(err => console.warn("Audio auto-play wait for interaction:", err));
    }
  }, [remoteStream]);

  const toggleMic = () => {
    localStream?.getAudioTracks().forEach(t => { t.enabled = !t.enabled; });
    setMicOn(prev => !prev);
  };

  const toggleCam = () => {
    localStream?.getVideoTracks().forEach(t => { t.enabled = !t.enabled; });
    setCamOn(prev => !prev);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        backgroundColor: '#000',
        display: 'grid',
        gridTemplateRows: '1fr 96px',
        overflow: 'hidden',
      }}
    >
      {/* === ROW 1: Video area === */}
      <div style={{ position: 'relative', overflow: 'hidden' }}>

        {/* Header name tag */}
        <div style={{ position: 'absolute', top: 24, left: 24, zIndex: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: '50%',
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 700, fontSize: 14
          }}>
            {userName?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <div>
            <div style={{ color: '#fff', fontWeight: 700, fontSize: 15, lineHeight: '1.2' }}>{userName || 'Unknown'}</div>
            <div style={{ color: '#4ade80', fontSize: 12 }}>In call...</div>
          </div>
        </div>

        {/* Hidden audio for remote */}
        <audio ref={audioRef} autoPlay playsInline style={{ display: 'none' }} />

        {isVideo ? (
          <>
            {/* Remote video — fills entire area */}
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />

            {/* Local video — picture-in-picture */}
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              style={{
                position: 'absolute',
                bottom: 12,
                right: 12,
                width: 160,
                height: 112,
                objectFit: 'cover',
                borderRadius: 12,
                border: '2px solid rgba(255,255,255,0.2)',
                background: '#111',
                boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
              }}
            />
          </>
        ) : (
          /* Audio call avatar */
          <div style={{
            position: 'absolute', inset: 0,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            gap: 16
          }}>
            <div style={{
              width: 112, height: 112, borderRadius: '50%',
              background: 'linear-gradient(135deg, #6366f1, #3b82f6)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 60px rgba(99,102,241,0.4)',
            }}>
              <span style={{ color: '#fff', fontSize: 40, fontWeight: 700 }}>
                {userName?.charAt(0)?.toUpperCase() || '?'}
              </span>
            </div>
            <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>Audio call in progress</p>
          </div>
        )}
      </div>

      {/* === ROW 2: Controls — always exactly 96px tall === */}
      <div style={{
        height: 96,
        background: 'rgba(10,10,10,0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 20,
        flexShrink: 0,
      }}>

        {/* Mic */}
        <button
          onClick={toggleMic}
          style={{
            width: 56, height: 56, borderRadius: '50%', border: 'none', cursor: 'pointer',
            background: micOn ? 'rgba(255,255,255,0.15)' : 'rgba(239,68,68,0.8)',
            color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'transform 0.15s, background 0.2s',
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
        >
          {micOn ? <Mic size={22} /> : <MicOff size={22} />}
        </button>

        {/* Camera (video only) */}
        {isVideo && (
          <button
            onClick={toggleCam}
            style={{
              width: 56, height: 56, borderRadius: '50%', border: 'none', cursor: 'pointer',
              background: camOn ? 'rgba(255,255,255,0.15)' : 'rgba(239,68,68,0.8)',
              color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: 'transform 0.15s, background 0.2s',
            }}
            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
          >
            {camOn ? <Video size={22} /> : <VideoOff size={22} />}
          </button>
        )}

        {/* End call */}
        <button
          onClick={onEndCall}
          style={{
            width: 56, height: 56, borderRadius: '50%', border: 'none', cursor: 'pointer',
            background: '#ef4444',
            color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'transform 0.15s, background 0.2s',
            boxShadow: '0 4px 16px rgba(239,68,68,0.5)',
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
        >
          <PhoneOff size={22} />
        </button>

      </div>
    </div>
  );
}