import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react';

export default function CallContainer({ userName, isVideo = false, localStream, remoteStream, onEndCall }) {

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  // attach LOCAL stream
  useEffect(() => {
    if (
      localVideoRef.current &&
      localStream &&
      localStream instanceof MediaStream
    ) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // attach REMOTE stream
  useEffect(() => {
  if (remoteVideoRef.current && remoteStream) {
    remoteVideoRef.current.srcObject = remoteStream;

    remoteVideoRef.current.onloadedmetadata = () => {
      remoteVideoRef.current.play().catch(err => {
        console.log("Autoplay blocked:", err);
      });
    };
  }
}, [remoteStream]);

  // MIC toggle
  const toggleMic = () => {
    localStream?.getAudioTracks().forEach(track => {
      track.enabled = !track.enabled;
    });
    setMicOn(prev => !prev);
  };

  // CAM toggle
  const toggleCam = () => {
    localStream?.getVideoTracks().forEach(track => {
      track.enabled = !track.enabled;
    });
    setCamOn(prev => !prev);
  };

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col items-center justify-center">

      {/* HEADER GIỮ NGUYÊN */}
      <div className="absolute top-8 left-8 flex items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-primary/20" />
        <div>
          <h3 className="text-white font-bold text-lg">{userName || 'Unknown'}</h3>
          <p className="text-primary text-sm">In call...</p>
        </div>
      </div>

      {/* MAIN */}
      <div className="flex-1 w-full flex items-center justify-center">
        <audio
              autoPlay
              playsInline
              ref={(el) => {
                if (el && remoteStream) {
                  el.srcObject = remoteStream;

                  el.onloadedmetadata = () => {
                    el.play().catch(err => {
                      console.log("Audio autoplay blocked:", err);
                    });
                  };
                }
              }}
            />
        {isVideo ? (
          <div className="relative w-full h-full flex items-center justify-center">

            {/*REMOTE VIDEO (replace div) */}
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              //muted={false}
              controls={false}
              className="w-full h-full object-cover"
            />
            

            {/*LOCAL VIDEO (replace div) */}
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="absolute bottom-24 right-8 w-48 h-32 bg-black border-2 border-white/20 rounded-xl overflow-hidden shadow-2xl"
            />

          </div>
        ) : (
          <div className="w-40 h-40 rounded-full bg-linear-to-tr from-primary to-blue-500 flex items-center justify-center shadow-[0_0_50px_rgba(88,101,242,0.3)]">
            {/* giữ nguyên */}
          </div>
        )}
      </div>

      {/* CONTROLS */}
      <div className="p-12 flex gap-6">

        {/*MIC */}
        <button onClick={toggleMic} className="p-4 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
          {micOn ? <Mic size={24} /> : <MicOff size={24} />}
        </button>

        {/* CAM */}
        {isVideo && (
          <button onClick={toggleCam} className="p-4 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
            {camOn ? <Video size={24} /> : <VideoOff size={24} />}
          </button>
        )}

        {/* END */}
        <button onClick={onEndCall} className="p-4 bg-red-500 hover:bg-red-600 rounded-full text-white transition-all transform hover:scale-110">
          <PhoneOff size={24} />
        </button>

      </div>
    </div>
  );
}