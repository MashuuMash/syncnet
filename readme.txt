SYNCNET - REAL-TIME CHAT & VIDEO CALL PLATFORM
=================================================

1. PROJECT OVERVIEW
-------------------------------------------------
SyncNet is a real-time communication platform similar to Zalo Web, Discord, or Slack.
The system supports messaging, group chat, file sharing, and peer-to-peer audio/video calls using WebRTC.

Key features:
- Real-time messaging using Socket.io
- Audio/Video calling using WebRTC (Peer-to-Peer)
- Scalable backend using Redis Pub/Sub
- Docker-based deployment with Nginx load balancing


2. PROJECT STRUCTURE
-------------------------------------------------
syncnet/
│
├── source/                         # Main application source
│   │
│   ├── client/                    # Frontend (ReactJS + Vite)
│   │   ├── public/                # Static assets (icons, sounds)
│   │   │   ├── sounds/
│   │   │   │   ├── call_success.mp3
│   │   │   │   ├── hand_.mp3
│   │   │   │   ├── message_receive_inchat.mp3
│   │   │   │   ├── message_receive_othertab.mp3
│   │   │   │   ├── message_sent.mp3
│   │   │   │   ├── mic_cam_button.mp3
│   │   │   │   └──ringtone.mp3
│   │   │   ├── favicon.svg
│   │   │   └── icons.svg
│   │   │ 
│   │   ├── src/
│   │   │   ├── assets/
│   │   │   │   ├── hero.png
│   │   │   │   ├── react.svg
│   │   │   │   └── vite.svg
│   │   │   │ 
│   │   │   ├── components/        # UI components (chat, call, groups, shared)
│   │   │   │   ├── call/
│   │   │   │   │   ├── GlobalCallManager.jsx
│   │   │   │   │   └── GlobalCallOverlay.jsx
│   │   │   │   ├── chat/
│   │   │   │   │   ├── AddMembersModal.jsx
│   │   │   │   │   ├── GroupChatContainer.jsx
│   │   │   │   │   ├── GroupInfoSidebar.jsx
│   │   │   │   │   ├── GroupMessageBubble.jsx
│   │   │   │   │   ├── GroupMessageInput.jsx
│   │   │   │   │   └── GroupMessageList.jsx
│   │   │   │   ├── common/
│   │   │   │   │   └── ErrorBoundary.jsx
│   │   │   │   ├── groups/
│   │   │   │   │   ├── GroupMembersModal.jsx
│   │   │   │   │   └── GroupSettingsModal.jsx
│   │   │   │   ├── shared/
│   │   │   │   │   ├── Modal.jsx
│   │   │   │   │   └── ToastContainer.jsx
│   │   │   │   ├── ProfilePopup.jsx
│   │   │   │   └── Sidebar.jsx
│   │   │   ├── context/           # React Context (Call handling)
│   │   │   │   └── CallContext.jsx
│   │   │   ├── hooks/             # Custom hooks
│   │   │   │   └── useToast.js
│   │   │   ├── layouts/           # Layout components
│   │   │   │   └── MainLayout.jsx
│   │   │   ├── lib/               # Axios, Socket config
│   │   │   │   ├── axios.js
│   │   │   │   ├── globalCallHandler.js
│   │   │   │   └── socket.js
│   │   │   ├── pages/             # Main pages (Chat, Dashboard, Auth, ...)
│   │   │   │   ├── auth/
│   │   │   │   │   ├── Login.jsx
│   │   │   │   │   └── Register.jsx
│   │   │   │   ├── call/
│   │   │   │   │   └── CallContainer.jsx
│   │   │   │   ├── Chat.jsx
│   │   │   │   ├── Dashboard.jsx
│   │   │   │   ├── Friends.jsx
│   │   │   │   ├── Groups.jsx
│   │   │   │   ├── NotFound.jsx
│   │   │   │   └── Settings.jsx
│   │   │   ├── App.css
│   │   │   ├── App.jsx
│   │   │   ├── index.css
│   │   │   └── main.jsx
│   │   │   
│   │   ├── .gitignore
│   │   ├── Dockerfile
│   │   ├── eslint.config.js
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── package-lock.json
│   │   └── vite.config.js
│   │
│   ├── deploy/ # Deployment & infrastructure configs from EC2 
│   │   ├── coturn.conf # TURN server main config (NAT traversal for WebRTC)
│   │   ├── nginx_global.conf # Global Nginx settings (worker, performance tuning)
│   │   ├── nginx_site.conf # Reverse proxy config (routing API, Socket, frontend)
│   │   ├── syncnet_deploy_log.txt # Deployment logs / notes (debug & setup history)
│   │   └── turnserver.conf # Detailed TURN server config (auth, ports, relay rules)
│   │
│   ├── nginx/                     # Nginx reverse proxy config
│   │   └── nginx.conf
│   ├── server/                    # Backend (NodeJS + Express + Socket.io)
│   │   ├── src/
│   │   │   ├── config/            # Database config
│   │   │   │   └── db.js
│   │   │   ├── controllers/       # Business logic
│   │   │   │   ├── authController.js
│   │   │   │   ├── groupController.js
│   │   │   │   ├── messageController.js
│   │   │   │   └── userController.js
│   │   │   ├── middleware/        # Auth middleware (JWT)
│   │   │   │   └── authMiddleware.js
│   │   │   ├── models/            # MongoDB schemas
│   │   │   │   ├── DashboardActivity.schema.js
│   │   │   │   ├── Group.schema.js
│   │   │   │   ├── Message.schema.js
│   │   │   │   └── User.schema.js
│   │   │   ├── routes/            # API routes
│   │   │   │   ├── authRoutes.js
│   │   │   │   ├── groupRoutes.js
│   │   │   │   ├── messageRoutes.js
│   │   │   │   ├── uploadRoutes.js
│   │   │   │   └── userRoutes.js
│   │   │   ├── sockets/           # Socket.io handlers
│   │   │   │   └── socketManager.js
│   │   ├── Dockerfile
│   │   ├── package-lock.json
│   │   ├── package.json
│   │   ├── server.js              # Entry point
│   │   └── seed.js                # Seed data 
│   │
│   ├── package-lock.json           # Main orchestration file (IMPORTANT)
│   └── docker-compose.yml
├── 523H0061_523H0097_523H0039.docx # Report (Words)
├── 523H0061_523H0097_523H0039.pdf # Report (PDF)
├── Nhom_DAF02.xlsx
└── readme.txt

Notes:
- Redis is used for Pub/Sub to synchronize messages between backend instances
- TURN server (Coturn) is used for WebRTC when users are behind NAT


3. REQUIREMENTS
-------------------------------------------------
Required:
- Docker
- Docker Compose

Optional (for manual run):
- Node.js >= 18
- MongoDB
- Redis


4. HOW TO RUN (LOCAL - DOCKER)
-------------------------------------------------
Step 1: Navigate to the source code root folder (source)
cd source

Step 2: Run the system (you must inside the source folder)

docker-compose up --build --scale backend=3

OR (run in background):

docker-compose up --build --scale backend=3 -d

Step 3: Open browser:

http://localhost


5. CLEAN & RESET (IF ERROR)
-------------------------------------------------
If there are issues (cache, old images, etc.), run:

docker-compose down -v --rmi all --remove-orphans
docker system prune -a --volumes -f

Then run the system again.


6. DEPLOYED SYSTEM
-------------------------------------------------
Production URL:

https://syncnetcalll.online/


7. TEST ACCOUNTS
-------------------------------------------------
Email: duykhang@gmail.com
Password: 123456

Email: congthinh@gmail.com
Password: 123456

Email: trinhnghi@gmail.com
Password: 123456


8. CORE FEATURES
-------------------------------------------------
Level 1:
- Authentication using JWT
- Friend system (add, accept, reject)
- Real-time 1-to-1 chat
- Message storage using MongoDB

Level 2:
- Group chat (create, manage members)
- File and image sharing
- Typing indicator
- Online/Offline presence system

Level 3:
- Audio/Video calls using WebRTC (Peer-to-Peer)
- Call signaling via Socket.io
- Call controls (microphone, camera, end call)

Level 4:
- Redis Pub/Sub for scaling WebSocket communication
- Multiple backend instances (--scale backend=3)
- Nginx load balancing


9. SYSTEM ARCHITECTURE (SUMMARY)
-------------------------------------------------
Client (ReactJS)
   ↓
Nginx (Reverse Proxy + Load Balancer)
   ↓
Backend Cluster (NodeJS + Socket.io)
   ↓
MongoDB (Database)
Redis (Pub/Sub)


10. VIDEO DEMO
-------------------------------------------------
Link via Youtube: https://youtu.be/o7b7Qn9Gwrk
Linke via GoogleDrive: https://drive.google.com/file/d/14mshVWHb147IbhARhxTR4s2gbE1OyRe9/view?usp=drive_link

11. NOTES
-------------------------------------------------
- The system can be started with a single Docker command
- Backend supports horizontal scaling
- Redis ensures real-time synchronization between server instances
- TURN server is used for WebRTC when users are on different networks


=================================================
END OF FILE
=================================================
