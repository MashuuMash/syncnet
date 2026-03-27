require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const connectDB = require('./src/config/db');

// Connect Database
connectDB();

const app = express();
const server = http.createServer(app);

// Init Middleware
app.use(cors({
    origin: '*', // We will restrict this in production
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
}));
app.use(express.json());

// Initialize Socket.io
const io = new Server(server, {
    cors: {
        origin: '*', // Allow all origins for dev
        methods: ["GET", "POST"]
    }
});

// Inject io into Express request for controllers to use
app.use((req, res, next) => {
    req.io = io;
    next();
});

// Serve static files (Uploaded images)
const path = require('path');
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Define Routes
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/users', require('./src/routes/userRoutes'));
app.use('/api/messages', require('./src/routes/messageRoutes'));
app.use('/api/upload', require('./src/routes/uploadRoutes'));
app.use('/api/groups', require('./src/routes/groupRoutes'));

// Basic route to check if server is running
app.get('/', (req, res) => {
    res.send('SyncNet API is running...');
});

// Socket.io connection handling
require('./src/sockets/socketManager')(io);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
