import { useState, useRef, useEffect } from 'react';
import { Paperclip, Mic, Send, Smile, X } from 'lucide-react';
import EmojiPicker from 'emoji-picker-react';
import api from '../../lib/axios';

export default function GroupMessageInput({ onSendMessage, onTyping, disabled }) {
    const [inputText, setInputText] = useState('');
    const [uploadFiles, setUploadFiles] = useState([]);
    const [previewImages, setPreviewImages] = useState([]);
    const [isRecording, setIsRecording] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const mediaRecorderRef = useRef(null);

    useEffect(() => {
        return () => {
            previewImages.forEach(p => URL.revokeObjectURL(p.url));
        };
    }, [previewImages]);

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files);
        const previews = files.map(file => ({
            file,
            url: URL.createObjectURL(file)
        }));
        setUploadFiles(prev => [...prev, ...files]);
        setPreviewImages(prev => [...prev, ...previews]);
    };

    const handleInputChange = (e) => {
        setInputText(e.target.value);
        if (onTyping) onTyping();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if ((!inputText.trim() && uploadFiles.length === 0) || disabled) return;

        await onSendMessage(inputText, uploadFiles);
        
        // Reset state
        setInputText('');
        setUploadFiles([]);
        previewImages.forEach(p => URL.revokeObjectURL(p.url));
        setPreviewImages([]);
        setShowEmojiPicker(false);
    };

    const handleMic = async () => {
        try {
            if (!isRecording) {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                const mediaRecorder = new MediaRecorder(stream);
                mediaRecorderRef.current = mediaRecorder;
                const chunks = [];

                mediaRecorder.ondataavailable = (e) => {
                    if (e.data.size > 0) chunks.push(e.data);
                };

                mediaRecorder.onstop = async () => {
                    stream.getTracks().forEach(track => track.stop());
                    const blob = new Blob(chunks, { type: 'audio/webm' });
                    const file = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
                    await onSendMessage('', [file]);
                };

                mediaRecorder.start();
                setIsRecording(true);
            } else {
                mediaRecorderRef.current.stop();
                setIsRecording(false);
            }
        } catch (err) {
            console.error("Mic error:", err);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="p-4 border-t dark:border-white/10 bg-white/50 dark:bg-black/20 flex flex-col relative z-20 shrink-0">
            {previewImages.length > 0 && (
                <div className="flex gap-2 flex-wrap mb-3">
                    {previewImages.map((p, idx) => (
                        <div key={idx} className="relative group">
                            {p.file.type.startsWith('video') ? (
                                <video src={p.url} className="h-20 rounded-lg shadow-sm" />
                            ) : (
                                <img src={p.url} className="h-20 rounded-lg object-cover shadow-sm" />
                            )}
                            <button 
                                type="button" 
                                onClick={(e) => { 
                                    e.stopPropagation(); 
                                    URL.revokeObjectURL(p.url); 
                                    setPreviewImages(prev => prev.filter((_, i) => i !== idx)); 
                                    setUploadFiles(prev => prev.filter((_, i) => i !== idx)); 
                                }} 
                                className="absolute -top-1 -right-1 bg-red-500 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] shadow-lg hover:scale-110 transition"
                            >
                                <X size={10} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
            
            <div className="flex items-center gap-2">
                <div className="relative">
                    <button 
                        type="button" 
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-500 transition-colors"
                    >
                        <Smile size={20} />
                    </button>
                    {showEmojiPicker && (
                        <div className="absolute bottom-full left-0 z-50 mb-2">
                            <EmojiPicker 
                                onEmojiClick={(emojiData) => setInputText(prev => prev + emojiData.emoji)}
                                width={300}
                                height={400}
                            />
                        </div>
                    )}
                </div>

                <label className={`p-2 rounded-full transition-colors cursor-pointer hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500`}>
                    <Paperclip size={20} />
                    <input type="file" multiple hidden onChange={handleFileChange} disabled={disabled} />
                </label>

                <button 
                    type="button" 
                    onClick={handleMic} 
                    disabled={disabled}
                    className={`p-2 rounded-full transition-colors ${isRecording ? 'bg-red-500 text-white' : 'hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500'}`}
                >
                    <Mic size={20} />
                </button>

                <input
                    value={inputText}
                    onChange={handleInputChange}
                    onKeyDown={(e) => { 
                        if (e.key === "Enter" && !e.shiftKey) { 
                            e.preventDefault(); 
                            handleSubmit(e); 
                        } 
                    }}
                    disabled={disabled}
                    placeholder="Type a message..."
                    className="flex-1 bg-gray-100 dark:bg-white/5 border-none rounded-2xl px-4 py-3 dark:text-white outline-none text-sm transition-all focus:ring-1 focus:ring-primary"
                />

                <button 
                    type="submit" 
                    disabled={disabled || (!inputText.trim() && uploadFiles.length === 0)} 
                    className="p-3 bg-primary text-white rounded-full hover:scale-105 transition disabled:opacity-50 shadow-lg shadow-primary/20"
                >
                    <Send size={18} />
                </button>
            </div>
        </form>
    );
}