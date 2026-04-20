import { io } from 'socket.io-client';

const URL = "/";

class SocketService {
  constructor() {
    this.socket = null;
  }

  getSocket() {
    if (this.socket?.connected) {
      return this.socket;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      console.warn("No token found for socket");
      return null;
    }

    if (!this.socket) {
      this.socket = io(URL, {
        auth: { token },
        transports: ["websocket", "polling"],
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

    if (!this.socket.connected && !this.socket.active) {
      this.socket.connect();
    }

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }

  reconnect() {
    this.disconnect();
    return this.getSocket();
  }
}

export const socketService = new SocketService();