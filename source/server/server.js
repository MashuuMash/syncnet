require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');

const { Server } = require('socket.io');
const { createAdapter } = require('@socket.io/redis-adapter');
const { createClient } = require('redis');

const connectDB = require('./src/config/db');

const app = express();
const server = http.createServer(app);

// ===== CORS =====
const allowedOrigins = "*";

app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// ===== SOCKET.IO =====
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true
  },
  transports: ['websocket', 'polling']
});

// ===== REDIS =====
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

// ===== STATIC =====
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

// ===== START =====
async function startServer() {
  await connectDB();
  await initRedis();

  require('./src/sockets/socketManager')(io);

  const PORT = process.env.PORT || 5000;

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();