import { useState, useRef } from 'react';
import { Paperclip, Mic, Send, X } from 'lucide-react';

export default function GroupMessageInput({ onSendMessage, onTyping, disabled }) {
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);

  const handleFileSelect = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(prev => [...prev, ...selectedFiles]);
    
    const newPreviews = selectedFiles.map(file => ({
      file,
      url: URL.createObjectURL(file)
    }));
    setPreviews(prev => [...prev, ...newPreviews]);
  };

  const removeFile = (index) => {
    URL.revokeObjectURL(previews[index].url);
    setFiles(prev => prev.filter((_, i) => i !== index));
    setPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const clearFiles = () => {
    previews.forEach(p => URL.revokeObjectURL(p.url));
    setFiles([]);
    setPreviews([]);
  };

  const handleSend = () => {
    if ((!message.trim() && files.length === 0)) return;
    onSendMessage(message, files);
    setMessage('');
    clearFiles();
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Handle input change - triggers typing indicator
  const handleInputChange = (e) => {
    setMessage(e.target.value);
    if (onTyping) {
      onTyping();
    }
  };

  const handleMicClick = async () => {
    if (!isRecording) {
      try {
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
          const audioFile = new File([blob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
          setFiles(prev => [...prev, audioFile]);
        };
        
        mediaRecorder.start();
        setIsRecording(true);
        
        setTimeout(() => {
          if (mediaRecorder.state === 'recording') {
            mediaRecorder.stop();
            setIsRecording(false);
          }
        }, 60000);
      } catch (err) {
        console.error('Microphone error:', err);
      }
    } else {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    }
  };

  return (
    <div className="p-4 border-t dark:border-white/10 bg-white/50 dark:bg-black/20">
      {/* File Previews */}
      {previews.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-3">
          {previews.map((preview, idx) => (
            <div key={idx} className="relative group">
              {preview.file.type.startsWith('image') ? (
                <img src={preview.url} className="h-16 w-16 rounded-lg object-cover" alt="preview" />
              ) : preview.file.type.startsWith('video') ? (
                <video src={preview.url} className="h-16 w-16 rounded-lg object-cover" />
              ) : (
                <div className="h-16 w-16 bg-gray-100 dark:bg-white/10 rounded-lg flex items-center justify-center">
                  <Paperclip size={24} className="text-gray-400" />
                </div>
              )}
              <button
                onClick={() => removeFile(idx)}
                className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:scale-110 transition"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      
      {/* Input Area */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500 transition-colors"
        >
          <Paperclip size={20} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/*,audio/*"
          hidden
          onChange={handleFileSelect}
        />
        
        <button
          type="button"
          onClick={handleMicClick}
          className={`p-2 rounded-full transition-colors ${
            isRecording 
              ? 'bg-red-500 text-white animate-pulse' 
              : 'hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500'
          }`}
        >
          <Mic size={20} />
        </button>
        
        <textarea
          value={message}
          onChange={handleInputChange}
          onKeyDown={handleKeyPress}
          placeholder="Type a message..."
          disabled={disabled}
          rows={1}
          className="flex-1 bg-gray-100 dark:bg-white/5 border-none rounded-2xl px-4 py-2.5 dark:text-white outline-none text-sm resize-none max-h-32 min-h-[42px] focus:ring-1 focus:ring-primary"
        />
        
        <button
          onClick={handleSend}
          disabled={!message.trim() && files.length === 0}
          className="p-2.5 bg-primary text-white rounded-full hover:scale-105 transition disabled:opacity-50 shadow-lg shadow-primary/20"
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}