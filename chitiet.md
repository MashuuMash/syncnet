# Tài Liệu Chi Tiết Dự Án SyncNet (Đến Phase 3.6)

Dưới đây là một bản tóm tắt toàn diện về các Thư Viện, Công Nghệ, Workflow và Toàn bộ các API mà chúng ta đã xây dựng cho ứng dụng nhắn tin Real-time Chat SyncNet tính đến thời điểm hiện tại.

---

## 1. Công Nghệ & Thư Viện Đã Áp Dụng

Dự án được viết hoàn toàn trên ngăn xếp (stack) thần thánh Javascript: **MERN Stack** kết hợp Vite + WebSockets. 

### a) Frontend (Phân nhánh client `syncnet-app`)
- **React.js (Vite):** Công cụ dùng xây dựng giao diện UI (Single Page Application - SPA). Vite giúp thiết lập dự án và nạp module cực kỳ siêu việt (HMR nhanh).
- **TailwindCSS:** Thư viện Utility-First CSS dùng để thiết kế Layout Dark Mode, giao diện bo góc, khung hiển thị UI mà không cần cày cuốc qua đống CSS lùm xùm.
- **react-router-dom:** Giúp điều hướng các trang Frontend liền mạch như một Desktop App (chẳng hạn url `/login`, `/chat`).
- **Axios:** Công cụ HTTP Client mạnh mẽ được bọc một lớp **Interceptor**, nhiệm vụ cấy Token Bearer tự động vào mỗi Header khi gọi API backend, tự động quản lý lỗi (nếu hết hạn Token sẽ văng ra màn Login).
- **socket.io-client:** Kết nối mạch xương sống thời gian thực với Node.js. Chuyên môn: Lắng nghe tin nhắn mới, sự kiện Online/Offline, sự kiện ai đó "... đang gõ".
- **lucide-react:** Bộ siêu thư viện iCon sắc nét trên React.

### b) Backend (Phân nhánh server `syncnet-backend`)
- **Node.js (Express.js framework):** Xây dựng Cục Server Rest API lõi để chạy các HTTP Method (GET, POST).
- **MongoDB (Mongoose):** Cơ sở dữ liệu NoSQL với cấu trúc linh hoạt. Dưới sự phù phép của thư viện `mongoose`, ta cấu trúc hóa Database thông qua các Schema (User, Message, Group).
- **Socket.io:** Bộ não Real-time của dự án. Không như các thao tác tải trang 1 chiều của API, Socket.io cho phép Backends đẩy Dữ liệu ngược lại lên thiết bị người dùng (Broadcasting).
- **Bcrypt.js & JSONWebToken (JWT):** Combo bảo mật vĩnh cửu. Bcrypt dùng Mã hóa băm mật khẩu ra rác để người quản trị database cũng không thể mò được pass. JWT tự động ký cấp một tấm Thẻ bài bằng chữ ký mật (`JWT_SECRET`) lưu 30 ngày cho người dùng đã đăng nhập đúng.
- **Multer:** Thư viện xé tệp tin. Giúp bắt lấy Data nhị phân (ảnh) của người dùng đẩy lên từ Form Multi-part, và chuyển nó lưu tại ổ đĩa `/public/uploads`.
- **Cors & Dotenv:** Cấu hình bảo mật vĩ mô, và giấu các biến môi trường nhạy cảm như Mật khẩu DB và Port hệ thống.

---

## 2. Workflow Chi Tiết (Luồng Giao Tiếp)

### Kiến Trúc "Đa Tầng" (Hybrid Context)
Ứng dụng thực tế ứng dụng 2 Luồng Giao tiếp hoàn toàn song song nhau để tối đa hóa tài nguyên:

- **Tầng REST API (Tầng Cơ sở):**
  - Chịu trách nhiệm thực thi các thao tác có dính đến "Lưu Trữ lâu dài" vào Database.
  - Ví dụ: Gửi tin nhắn, Lấy danh sách bạn bè, Tạo nhóm mới, Xác thực tài khoản.
  - Quá trình: Frontend gọi API -> Axios gắn Token -> `authMiddleware` chặn lại giải mã kiểm tra tính hợp pháp -> Controller thực thi tìm kiếm qua MongoDB -> Trả Json về Frontend -> Frontend báo Thành Công.
  
- **Tầng Socket.io (Tầng Real-time Bổ Sợ):** 
  - Khởi tạo ngay khi User Login (Gắn `token` vào handshake data).
  - Không lưu xuống Database, chỉ dùng để "La Hét" (Emit / Broadcast) trong các Phòng Kín (Room).
  - Gắn vào file Server `req.io = io`. Một khi Request REST API ở trên hoàn thành lưu vào Database, Backend sẽ lợi dụng cánh tay Socket này để ĐẨY tin nhắn Json lên màn hình của Người Nhận (ngay cả khi họ đang không Load trang). Nó gây hiện tượng thay đổi State cục bộ (UI cập nhật).

### Luồng Bảo Mật Dữ Liệu Socket
- Khi Frontend Connect, nó kẹp JWT vào `auth.token`. 
- Trong Backend, `socket_middleware` (tự tùy biến) sẽ ngồi đón đầu, dùng `jwt.verify()` mở khóa Token đó xem là User nào. Nếu mạo danh thì đá đít ngắt kết nối luôn (`disconnect`), chặn không cho vô nghe trộm Room chat, đảm bảo dữ liệu Chat luôn đi đúng người đúng tội.

---

## 3. Danh Sách Các APIs Hiện Tại

### Authentication (`/api/auth`)
- `POST /register`: Tạo tài khoản mới (Mã hóa Hash pass).
- `POST /login`: Đăng nhập (Phát hành Token JWT).

### Upload Media (`/api/upload`)
- `POST /`: Nhận Data FormData, lưu Ảnh, trả về Link cục bộ dạng `http://localhost/uploads/...`

### Users & Danh Bạ (`/api/users`)
- `GET /me`: Lấy siêu thông tin cá nhân của người đạng duyệt.
- `GET /friends`: Chỉ chắt ra danh sách Người Bạn Đã Kết Nối của User (Phục vụ Load danh bạ Sidebar an toàn).
- `GET /?search=...`: Duyệt danh sách toàn bộ User trong vũ trụ (để khám phá / Tìm bạn).
- `POST /friend-request/:id`: Bắn Lời mời bạn bè.
- `POST /friend-accept/:id`: Thêm lẫn nhau vào Friend list (Accept).
- `POST /friend-reject/:id`: Hủy lời mời.

### Hội Nhóm (`/api/groups`)
- `GET /`: Kéo toàn bộ danh sách Nhóm.
- `POST /`: Tạo nhóm chat riêng (Đẩy bản thân vào vai Trưởng Nhóm).

### Tin Nhắn Cốt Lõi (`/api/messages`)
- `POST /`: Submit gửi tin nhắn 1-1 (truyền `receiverId`) HOẶC tin nhắn hội đồng (truyền `groupId`). Chấp nhận nhét kèm `[image]`.
- `GET /conversations`: Khảo sát toàn bộ Database thời gian thực để trả về Bảng Chấn Động (`ObjectId : Thời Giờ Cuối Tương Tác`). Cực kỳ đắc lực cho việc Sort (Đẩy đoạn chat mới nhất lên Top bên Frontend).
- `GET /:userId`: Trả ra băng cuộn Lịch Sử giữa Bạn và đối phương (Sort cũ đến mới).
- `GET /group/:groupId`: Trả băng cuộn Lịch Sử riêng tư dành cho một Room Nhóm, được nạp thêm Model (`.populate`) Tên Gợi Nhớ và Avatar của Người Cụ Thể chát trong Group đó.

