import { io } from 'socket.io-client';

const URL = "http://localhost:3000";

class SocketService {
  constructor() {
    this.socket = null;
  }

  // Hàm chính để lấy socket (nên dùng cái này ở mọi nơi)
  getSocket() {
    if (this.socket?.connected) {
      return this.socket;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      console.warn("No token found for socket");
      return null;
    }

    // Nếu chưa có socket hoặc đã disconnect → tạo mới
    if (!this.socket) {
      this.socket = io(URL, {
        auth: { token },
        transports: ["websocket", "polling"],   // ưu tiên websocket, fallback polling
        path: "/socket.io",
        autoConnect: false,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 20000,
      });

      // Global events
      this.socket.on('connect', () => {
        console.log('Socket connected:', this.socket.id);
      });

      this.socket.on('disconnect', (reason) => {
        console.warn('Socket disconnected:', reason);
      });

      this.socket.on('connect_error', (err) => {
        console.error('Socket connection error:', err.message);
      });

      this.socket.on('error', (err) => {
        console.error('Socket error:', err);
      });
    }

    // Nếu chưa connect thì connect
    if (!this.socket.connected) {
      this.socket.connect();
    }

    return this.socket;
  }

  // Disconnect hoàn toàn khi cần (ví dụ logout)
  disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // Reconnect thủ công nếu cần
  reconnect() {
    this.disconnect();
    return this.getSocket();
  }
}

export const socketService = new SocketService();