import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { socketService } from '../lib/socket';
import api from '../lib/axios';

const CallContext = createContext();

export const useCall = () => useContext(CallContext);

export const CallProvider = ({ children }) => {
    const [callState, setCallState] = useState(null);
    const [incomingCall, setIncomingCall] = useState(null);
    const [callType, setCallType] = useState('audio');
    const [callStatus, setCallStatus] = useState(null);
    const [remoteStream, setRemoteStream] = useState(null);
    const [localStream, setLocalStream] = useState(null);

    const peerRef = useRef(null);
    const localStreamRef = useRef(null);
    const callStartTimeRef = useRef(null);
    const callSavedRef = useRef(false);
    const pendingCandidatesRef = useRef([]);
    const callStateRef = useRef(null); // mirror of callState for use inside closures

    const ringtoneRef = useRef(new Audio('/sounds/ringtone.mp3'));
    const ringbackRef = useRef(new Audio('/sounds/ringtone.mp3'));
    const sfxCallConnectRef = useRef(new Audio('/sounds/call_success.mp3'));
    const sfxCallEndRef = useRef(new Audio('/sounds/hang_up.mp3'));
    const sfxCallRejectedRef = useRef(new Audio('/sounds/hang_up.mp3'));

    const callMetaRef = useRef({
        clicker: false,
        targetUserId: null,
        targetName: '',
        targetAvatar: '',
        accepted: false,
        remoteEnd: false,
        rejected: false
    });

    const playSfx = (audioRef, { volume = 0.6 } = {}) => {
        try {
            const a = audioRef.current;
            if (!a) return;
            a.volume = volume;
            a.currentTime = 0;
            a.play().catch(() => {});
        } catch {}
    };

    // Keep callStateRef in sync so handlers inside useEffect can read current value
    useEffect(() => {
        callStateRef.current = callState;
    }, [callState]);

    // ===== SOCKET LISTENERS (all handlers defined inside so they are in scope) =====
    useEffect(() => {
        const socket = socketService.getSocket();
        if (!socket) return;

        const handleIncoming = (data) => {
            console.log('[CallContext] call:incoming received', data);
            if (callStateRef.current) {
                socket.emit('call:end', { to: data.from, rejected: true, busy: true });
                return;
            }

            // Xóa sạch các ứng viên IP cũ từ cuộc gọi trước
            pendingCandidatesRef.current = [];

            ringtoneRef.current.loop = true;
            ringtoneRef.current.play().catch(() => {});

            callMetaRef.current = {
                clicker: false,
                targetUserId: data.from,
                targetName: data.fromName || 'Unknown',
                targetAvatar: data.fromAvatar || '',
                accepted: false,
                remoteEnd: false,
                rejected: false
            };

            setIncomingCall(data);
            setCallType(data.isVideo ? 'video' : 'audio');
            setCallState('incoming');
        };

        const handleAnswer = async ({ answer }) => {
            console.log('[CallContext] call:answer received');
            if (!peerRef.current) return;
            await peerRef.current.setRemoteDescription(new RTCSessionDescription(answer));

            for (const c of pendingCandidatesRef.current) {
                await peerRef.current.addIceCandidate(new RTCIceCandidate(c));
            }
            pendingCandidatesRef.current = [];

            callMetaRef.current.accepted = true;
            setCallState('in-call');
            setCallStatus('in-call');
            playSfx(sfxCallConnectRef, { volume: 0.5 });
            ringbackRef.current.pause();
            ringbackRef.current.currentTime = 0;
            callStartTimeRef.current = Date.now();
        };

        const handleIce = async ({ candidate }) => {
            if (peerRef.current && peerRef.current.remoteDescription) {
                try {
                    await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
                } catch (e) {
                    console.error("[CallContext] Add ICE Error:", e);
                }
            } else {
                console.log("[CallContext] Buffering early ICE candidate");
                pendingCandidatesRef.current.push(candidate);
            }
        };

        const handleCallEnd = ({ rejected }) => {
            console.log('[CallContext] call:end received, rejected=', rejected);
            callMetaRef.current.remoteEnd = true;
            
            // Xử lý lưu tin nhắn lịch sử nếu mình là người gọi nhưng đối phương cúp máy
            if (callMetaRef.current.clicker && !callSavedRef.current) {
                const duration = callStartTimeRef.current
                    ? Math.floor((Date.now() - callStartTimeRef.current) / 1000)
                    : 0;
                
                const { targetUserId, accepted } = callMetaRef.current;
                let status = 'ended';
                if (!accepted) status = rejected ? 'rejected' : 'missed';

                callSavedRef.current = true;
                saveCallMessage(status, duration, targetUserId);
            }

            if (rejected) {
                callMetaRef.current.rejected = true;
                setCallStatus('rejected');
                playSfx(sfxCallRejectedRef, { volume: 0.6 });
            } else {
                playSfx(sfxCallEndRef, { volume: 0.4 });
            }
            cleanupCallInternal();
        };

        const cleanupCallInternal = () => {
            peerRef.current?.close();
            localStreamRef.current?.getTracks().forEach(t => t.stop());
            peerRef.current = null;
            localStreamRef.current = null;
            setRemoteStream(null);
            setCallState(null);
            setIncomingCall(null);
            setCallStatus(null);
            ringtoneRef.current.pause();
            ringtoneRef.current.currentTime = 0;
            ringbackRef.current.pause();
            ringbackRef.current.currentTime = 0;
            callStartTimeRef.current = null;
        };

        socket.on('call:incoming', handleIncoming);
        socket.on('call:answer', handleAnswer);
        socket.on('call:ice', handleIce);
        socket.on('call:end', handleCallEnd);

        console.log('[CallContext] Socket listeners registered on', socket.id);

        return () => {
            socket.off('call:incoming', handleIncoming);
            socket.off('call:answer', handleAnswer);
            socket.off('call:ice', handleIce);
            socket.off('call:end', handleCallEnd);
        };
        // Run once on mount — callStateRef handles stale closure for callState
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // ===== START CALL =====
    const startCall = async (targetUserId, isVideo, targetName, targetAvatar) => {
        const socket = socketService.getSocket();
        if (!socket) {
            console.error('[CallContext] No socket for startCall');
            return;
        }

        const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        const toId = targetUserId?.toString();
        console.log('[CallContext] startCall → to:', toId, targetName);

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: isVideo
            });
            localStreamRef.current = stream;
            setLocalStream(stream);

            // Lấy ICE Servers xịn từ Metered.ca
            let dynamicIceServers = [];
            try {
                const iceResponse = await fetch("https://syncnet-call.metered.live/api/v1/turn/credentials?apiKey=7ab14b5f62f064d50f931bc9c6faa1578d55");
                dynamicIceServers = await iceResponse.json();
            } catch (err) {
                console.error("[CallContext] Failed to fetch Metered TURN servers:", err);
            }

            const iceServersConfig = [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                ...dynamicIceServers
            ];

            const peer = new RTCPeerConnection({
                iceServers: iceServersConfig
            });
            peerRef.current = peer;

            // QUAN TRỌNG: Đẩy hình ảnh/âm thanh vào đường truyền
            stream.getTracks().forEach(track => peer.addTrack(track, stream));

            // QUAN TRỌNG: Gửi địa chỉ kết nối cho đối phương
            peer.onicecandidate = (e) => {
                if (e.candidate) {
                    // Log để biết STUN/TURN có lấy được địa chỉ IP Public hay không
                    console.log(`[CallContext] ICE Candidate generated: ${e.candidate.type} (${e.candidate.address}:${e.candidate.port})`);
                    socket.emit('call:ice', { to: toId, candidate: e.candidate });
                } else {
                    console.log('[CallContext] ICE Candidate gathering finished.');
                }
            };

            peer.oniceconnectionstatechange = () => {
                console.log('[CallContext] ICE Connection State:', peer.iceConnectionState);
            };

            peer.ontrack = (event) => {
                const stream = event.streams[0];
                if (stream) {
                    console.log('[CallContext] ontrack received', stream.getTracks().map(t => t.kind));
                    // Khi gọi qua mạng, audio thường đến trước video. 
                    // Ta cần tạo MediaStream mới để ép React render lại khi có track mới.
                    setRemoteStream(new MediaStream(stream.getTracks()));
                    
                    // Lắng nghe thêm đề phòng browser add track sau
                    stream.onaddtrack = () => {
                        console.log('[CallContext] addtrack fired later');
                        setRemoteStream(new MediaStream(stream.getTracks()));
                    };
                }
            };


            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);

            socket.emit('call:offer', {
                to: toId,
                offer,
                isVideo,
                fromName: currentUser?.name || '',
                fromAvatar: currentUser?.avatar || ''
            });
            console.log('[CallContext] call:offer emitted to', toId);

            callMetaRef.current = {
                clicker: true,
                targetUserId: toId,
                targetName: targetName || '',
                targetAvatar: targetAvatar || '',
                accepted: false,
                remoteEnd: false,
                rejected: false
            };

            callSavedRef.current = false;
            setCallType(isVideo ? 'video' : 'audio');
            setCallState('calling');
            setCallStatus('calling');

            ringbackRef.current.loop = true;
            ringbackRef.current.play().catch(() => {});

        } catch (err) {
            console.error('[CallContext] startCall error:', err);
            cleanupCall();
        }
    };

    // ===== ACCEPT CALL =====
    const acceptCall = async () => {
        const socket = socketService.getSocket();
        if (!socket || !incomingCall) return;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: callType === 'video'
            });
            localStreamRef.current = stream;
            setLocalStream(stream);

            // Lấy ICE Servers xịn từ Metered.ca
            let dynamicIceServers = [];
            try {
                const iceResponse = await fetch("https://syncnet-call.metered.live/api/v1/turn/credentials?apiKey=7ab14b5f62f064d50f931bc9c6faa1578d55");
                dynamicIceServers = await iceResponse.json();
            } catch (err) {
                console.error("[CallContext] Failed to fetch Metered TURN servers:", err);
            }

            const iceServersConfig = [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
                ...dynamicIceServers
            ];

            const peer = new RTCPeerConnection({
                iceServers: iceServersConfig
            });
            peerRef.current = peer;

            stream.getTracks().forEach(track => peer.addTrack(track, stream));

            peer.onicecandidate = (e) => {
                if (e.candidate) {
                    console.log(`[CallContext] ICE Candidate generated: ${e.candidate.type} (${e.candidate.address}:${e.candidate.port})`);
                    socket.emit('call:ice', { to: incomingCall.from, candidate: e.candidate });
                } else {
                    console.log('[CallContext] ICE Candidate gathering finished.');
                }
            };

            peer.oniceconnectionstatechange = () => {
                console.log('[CallContext] ICE Connection State:', peer.iceConnectionState);
            };

            peer.ontrack = (event) => {
                const stream = event.streams[0];
                if (stream) {
                    setRemoteStream(new MediaStream(stream.getTracks()));
                    stream.onaddtrack = () => {
                        setRemoteStream(new MediaStream(stream.getTracks()));
                    };
                }
            };

            await peer.setRemoteDescription(new RTCSessionDescription(incomingCall.offer));

            for (const c of pendingCandidatesRef.current) {
                await peer.addIceCandidate(new RTCIceCandidate(c));
            }
            pendingCandidatesRef.current = [];

            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);

            socket.emit('call:answer', { to: incomingCall.from, answer });

            callMetaRef.current.accepted = true;
            ringtoneRef.current.pause();
            ringtoneRef.current.currentTime = 0;

            setCallState('in-call');
            setCallStatus('in-call');
            callStartTimeRef.current = Date.now();

        } catch (err) {
            console.error('[CallContext] acceptCall error:', err);
            cleanupCall();
        }
    };

    // ===== CLEANUP =====
    const cleanupCall = () => {
        peerRef.current?.close();
        localStreamRef.current?.getTracks().forEach(t => t.stop());
        peerRef.current = null;
        localStreamRef.current = null;

        setRemoteStream(null);
        setLocalStream(null);
        setCallState(null);
        setIncomingCall(null);
        setCallStatus(null);

        ringtoneRef.current.pause();
        ringtoneRef.current.currentTime = 0;
        ringbackRef.current.pause();
        ringbackRef.current.currentTime = 0;
        callStartTimeRef.current = null;
    };

    // ===== END CALL =====
    const endCall = () => {
        const socket = socketService.getSocket();
        const currentCallState = callStateRef.current;

        if (!callSavedRef.current || currentCallState !== null) {
            if (!callMetaRef.current.remoteEnd && socket) {
                socket.emit('call:end', {
                    to: callMetaRef.current.targetUserId,
                    rejected: currentCallState === 'incoming'
                });
            }

            const duration = callStartTimeRef.current
                ? Math.floor((Date.now() - callStartTimeRef.current) / 1000)
                : 0;

            const { accepted, rejected, clicker, targetUserId } = callMetaRef.current;
            let status = 'ended';
            if (!accepted) status = rejected ? 'rejected' : 'missed';

            if (clicker && !callSavedRef.current) {
                callSavedRef.current = true;
                saveCallMessage(status, duration, targetUserId);
            }
        }

        cleanupCall();
    };

    // ===== SAVE CALL MESSAGE =====
    const saveCallMessage = async (status, duration, targetUserId) => {
        try {
            const currentCallType = callType;
            const payload = {
                receiverId: targetUserId,
                messageType: 'call',
                callData: {
                    type: currentCallType,
                    status,
                    duration,
                    direction: 'outgoing'
                }
            };
            const res = await api.post('/messages', payload);
            socketService.getSocket()?.emit('send_message', res.data);
            window.dispatchEvent(new CustomEvent('call_history_updated', { detail: res.data }));
        } catch (err) {
            console.error('[CallContext] saveCallMessage error:', err);
        }
    };

    return (
        <CallContext.Provider value={{
            callState,
            incomingCall,
            callType,
            callStatus,
            remoteStream,
            localStream,
            startCall,
            acceptCall,
            endCall,
            targetName: callMetaRef.current.targetName,
            targetAvatar: callMetaRef.current.targetAvatar,
            targetUserId: callMetaRef.current.targetUserId
        }}>
            {children}
        </CallContext.Provider>
    );
};
