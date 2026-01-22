# Hướng Dẫn Chạy Dự Án

Dự án này bao gồm 2 thành phần chính:
- **server**: Backend API (Node.js + Express)
- **clone-app**: Frontend (Next.js)

## Cấu Trúc Thư Mục

```
/root/project/
├── server/          # Backend API
│   ├── server.js
│   ├── ecosystem.config.js
│   ├── .env
│   └── logs/
├── clone-app/       # Frontend Next.js
│   ├── ecosystem.config.js
│   ├── .env.local
│   ├── .env.production
│   └── logs/
└── README.md        # File này
```

## Cách 1: Chạy Tất Cả Dịch Vụ (Khuyên Dùng)

Chạy cả Backend, Frontend và Workers cùng lúc:

```bash
cd /root/project/server
pm2 start ecosystem.config.js
```

Xem trạng thái:
```bash
pm2 status
```

Xem logs:
```bash
pm2 logs
```

Dừng tất cả:
```bash
pm2 stop all
```

Khởi động lại:
```bash
pm2 restart all
```

## Cách 2: Chạy Riêng Từng Service

### Chỉ chạy Backend:
```bash
cd /root/project/server
pm2 start ecosystem.config.js --only backend
```

### Chỉ chạy Frontend:
```bash
cd /root/project/clone-app
pm2 start ecosystem.config.js
# Hoặc từ server:
cd /root/project/server
pm2 start ecosystem.config.js --only client-nextjs
```

### Chỉ chạy Workers:
```bash
cd /root/project/server
pm2 start ecosystem.config.js --only udemy-dl-workers
```

## Cách 3: Chạy Development Mode

### Backend Dev:
```bash
cd /root/project/server
npm run dev
```

### Frontend Dev:
```bash
cd /root/project/clone-app
npm run dev
```

## Ports

- Backend API: `http://localhost:3000`
- Frontend: `http://localhost:4000` (production) hoặc `3001` (từ ecosystem.config.js của server)
- Workers: Chạy background (Redis Queue)

## Lệnh Hữu Ích

### Kiểm tra trạng thái:
```bash
pm2 status
```

### Xem logs real-time:
```bash
pm2 logs               # Tất cả
pm2 logs backend       # Chỉ backend
pm2 logs client-nextjs # Chỉ frontend
```

### Khởi động lại khi có thay đổi:
```bash
pm2 restart backend
pm2 restart client-nextjs
```

### Xóa process khỏi PM2:
```bash
pm2 delete all         # Xóa tất cả
pm2 delete backend     # Xóa backend
```

### Lưu cấu hình PM2 (tự động khởi động khi reboot):
```bash
pm2 save
pm2 startup
```

## Troubleshooting

### Nếu gặp lỗi port đã được sử dụng:
```bash
# Tìm process đang dùng port
lsof -i :3000  # Backend
lsof -i :4000  # Frontend

# Hoặc dừng tất cả PM2
pm2 stop all
pm2 delete all
```

### Nếu cần rebuild Next.js:
```bash
cd /root/project/clone-app
npm run build
```

### Nếu cần cài lại dependencies:
```bash
cd /root/project/server && npm install
cd /root/project/clone-app && npm install
```

## Lưu Ý Quan Trọng

1. **File .env**: Đã được copy từ thư mục gốc, chứa các biến môi trường quan trọng
2. **Logs**: Được lưu trong thư mục `logs/` của mỗi project
3. **Production**: Đảm bảo đã build Next.js trước khi chạy production mode
4. **PM2 Ecosystem**: File `ecosystem.config.js` đã được cập nhật với đường dẫn mới

## Khác Biệt Với Thư Mục Cũ

- Thư mục cũ: `/root/server` và `/root/clone-app`
- Thư mục mới: `/root/project/server` và `/root/project/clone-app`
- Tất cả đường dẫn trong ecosystem.config.js đã được cập nhật

## Chạy Nhanh

```bash
# Chạy tất cả trong 1 lệnh:
cd /root/project/server && pm2 start ecosystem.config.js && pm2 status
```

---

**Tạo bởi**: Cursor AI Assistant
**Ngày**: 2026-01-14
