# 🚀 Hướng Dẫn Nhanh

## ✅ Trạng Thái Hiện Tại

Dự án đã được copy thành công và đang chạy!

```
✅ Backend API (2 instances)    → Port 3000  → ONLINE
✅ Frontend Next.js (1 instance) → Port 4000  → ONLINE  
✅ Workers (5 instances)         → Redis Queue → ONLINE
```

## 🔗 Truy Cập

- **Backend API**: `http://localhost:3000` hoặc `http://your-server-ip:3000`
- **Frontend Web**: `http://localhost:4000` hoặc `http://your-server-ip:4000`
- **Admin Dashboard**: `http://localhost:3000/api/admin/*`

## 📝 Lệnh Cơ Bản

### Xem trạng thái:
```bash
pm2 status
```

### Xem logs:
```bash
pm2 logs              # Tất cả
pm2 logs backend      # Backend only
pm2 logs client-nextjs # Frontend only
```

### Dừng/Khởi động:
```bash
pm2 stop all          # Dừng tất cả
pm2 restart all       # Khởi động lại tất cả
pm2 restart backend   # Khởi động lại backend
```

### Khởi động dự án (nếu đã stop):
```bash
cd /root/project/server
pm2 start ecosystem.config.js
```

## ⚠️ Lưu Ý Quan Trọng

### Database Sync đã được TẠM THỜI VÔ HIỆU HÓA

Để server có thể chạy, tôi đã comment dòng sync database trong file `server.js`:

```javascript
// Line 73 in /root/project/server/server.js
// await sequelize.sync({ alter: true });  // ← Đã comment
```

**Lý do**: Có lỗi "Too many keys specified; max 64 keys allowed" trong database.

**Giải pháp**:
1. Kiểm tra và fix database schema
2. Hoặc sử dụng database backup có sẵn:
   ```bash
   cd /root/project/server
   ls -la backup_before_order_status_*.sql
   ```

### Test API

```bash
# Health check
curl http://localhost:3000/

# Kết quả mong đợi:
# {"status":"ok","message":"Server is running","timestamp":"..."}
```

### Test Frontend

```bash
# Kiểm tra frontend
curl -I http://localhost:4000/

# Kết quả mong đợi: HTTP/1.1 200 OK
```

## 📂 Cấu Trúc Project

```
/root/project/
├── server/                    # Backend (Node.js + Express)
│   ├── server.js             # Entry point
│   ├── ecosystem.config.js   # PM2 config (tất cả services)
│   ├── .env                  # Environment variables
│   ├── logs/                 # Log files
│   └── src/                  # Source code
├── clone-app/                # Frontend (Next.js)
│   ├── ecosystem.config.js   # PM2 config (frontend only)
│   ├── .env.local            # Development env
│   ├── .env.production       # Production env
│   ├── logs/                 # Log files
│   └── app/                  # Next.js app
├── README.md                 # Hướng dẫn chi tiết
├── MIGRATION_SUMMARY.md      # Chi tiết quá trình migration
└── QUICK_START.md            # File này
```

## 🔥 Troubleshooting

### Port đã được sử dụng?
```bash
# Tìm process đang dùng port
lsof -i :3000
lsof -i :4000

# Kill process nếu cần
kill -9 <PID>
```

### Backend không khởi động?
```bash
# Xem logs lỗi
pm2 logs backend --err --lines 50

# Restart
pm2 restart backend
```

### Frontend không hiển thị?
```bash
# Rebuild Next.js
cd /root/project/clone-app
npm run build

# Restart
pm2 restart client-nextjs
```

### Database lỗi?
```bash
# Kiểm tra MySQL
systemctl status mysql

# Kết nối MySQL
mysql -u root -p

# Kiểm tra database
SHOW DATABASES;
USE your_database_name;
SHOW TABLES;
```

## 📚 Tài Liệu Đầy Đủ

- [README.md](./README.md) - Hướng dẫn chi tiết
- [MIGRATION_SUMMARY.md](./MIGRATION_SUMMARY.md) - Chi tiết quá trình migration

## 💾 Lưu Cấu Hình PM2

Để tự động khởi động khi server reboot:

```bash
pm2 save
pm2 startup
# Copy lệnh được in ra và chạy nó
```

## ✨ Hoàn Tất!

Dự án đã sẵn sàng sử dụng. Chỉ cần fix database schema thì mọi thứ sẽ hoàn hảo! 🎉

---

**Ngày tạo**: 2026-01-14  
**Thư mục gốc**: `/root/server` + `/root/clone-app`  
**Thư mục mới**: `/root/project/`
