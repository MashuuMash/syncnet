require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');

const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const { createClient } = require('redis');

const connectDB = require('./src/config/db');

connectDB();

const app = express();
const server = http.createServer(app);

// ===== CORS CHUNG (SỬA Ở ĐÂY) =====
const allowedOrigins = [
  'http://localhost:5173', 'http://127.0.0.1:5173',
  'http://localhost:5174', 'http://127.0.0.1:5174',
  'http://localhost:5175', 'http://127.0.0.1:5175',
  'http://localhost:3000'
];

app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// ===== SOCKET.IO với CORS đồng bộ =====
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true
  },
  transports: ['websocket', 'polling']   // thêm polling để fallback
});

// ===== REDIS SETUP =====
const pubClient = createClient({
  url: process.env.REDIS_URL || "redis://localhost:6379"
});

const subClient = pubClient.duplicate();

async function initRedis() {
  try {
    await pubClient.connect();
    await subClient.connect();

    io.adapter(createAdapter(pubClient, subClient));
    console.log("Redis Adapter Connected");
  } catch (err) {
    console.error("Redis connection failed:", err);
    process.exit(1);
  }
}

// ===== INJECT IO =====
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ===== STATIC FILES =====
app.use('/uploads', express.static(path.resolve(__dirname, 'public/uploads')));

// ===== ROUTES =====
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/users', require('./src/routes/userRoutes'));
app.use('/api/messages', require('./src/routes/messageRoutes'));
app.use('/api/upload', require('./src/routes/uploadRoutes'));
app.use('/api/groups', require('./src/routes/groupRoutes'));

app.get('/', (req, res) => {
  res.send('SyncNet API is running...');
});

// ===== START SERVER =====
async function startServer() {
  await initRedis();

  require('./src/sockets/socketManager')(io);

  const PORT = process.env.PORT || 5000;

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();