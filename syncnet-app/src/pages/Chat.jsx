import { useState, useRef, useEffect } from 'react';
import { Phone, Video, Paperclip, Mic, Send, Image as ImageIcon, X } from 'lucide-react';

export default function Chat() {
  const [messages, setMessages] = useState([
    { id: 1, type: 'received', text: 'Chào bạn! Bạn đã xem báo cáo chưa?' },
  ]);
  const [inputText, setInputText] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const chatEndRef = useRef(null);

  // Cuộn xuống cuối khi có tin mới
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText && !previewImage) return;

    const newMessage = {
      id: Date.now(),
      type: 'sent',
      text: inputText,
      image: previewImage
    };

    setMessages([...messages, newMessage]);
    setInputText('');
    setPreviewImage(null);

    // Giả lập trả lời tự động từ Alice
    setTimeout(() => {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        type: 'received',
        text: 'Alice đã nhận được tin nhắn!'
      }]);
    }, 1500);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => setPreviewImage(event.target.result);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-transparent">
      {/* Header */}
      <div className="p-4 border-b dark:border-white/10 flex justify-between items-center bg-white/50 dark:bg-black/20 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary">A</div>
          <div>
            <h3 className="font-bold dark:text-white">Alice</h3>
            <p className="text-xs text-green-500">Online</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Phone size={20} /></button>
          <button className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-primary"><Video size={20} /></button>
        </div>
      </div>

      {/* Tin nhắn */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.type === 'sent' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[70%] p-3 rounded-2xl ${
              msg.type === 'sent' 
              ? 'bg-primary text-white rounded-tr-none' 
              : 'bg-gray-100 dark:bg-white/10 dark:text-white rounded-tl-none'
            }`}>
              {msg.image && <img src={msg.image} className="rounded-lg mb-2 max-h-60" alt="sent" />}
              <p>{msg.text}</p>
              <span className="text-[10px] opacity-50 block mt-1">{msg.type === 'sent' ? 'Seen' : ''}</span>
            </div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>

      {/* Khu vực nhập liệu */}
      <form onSubmit={handleSendMessage} className="p-4 border-t dark:border-white/10 bg-white/50 dark:bg-black/20">
        {previewImage && (
          <div className="relative inline-block mb-2">
            <img src={previewImage} className="w-20 h-20 object-cover rounded-lg border-2 border-primary" alt="preview" />
            <button onClick={() => setPreviewImage(null)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"><X size={12} /></button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <label className="cursor-pointer p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-500">
            <Paperclip size={20} />
            <input type="file" hidden onChange={handleFileChange} accept="image/*" />
          </label>
          <button type="button" className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-500"><Mic size={20} /></button>
          <input 
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type a message..." 
            className="flex-1 bg-gray-100 dark:bg-white/5 border-none rounded-full px-4 py-2 dark:text-white focus:ring-2 focus:ring-primary outline-none"
          />
          <button type="submit" className="p-2 bg-primary text-white rounded-full hover:scale-105 transition-transform">
            <Send size={20} />
          </button>
        </div>
      </form>
    </div>
  );
}