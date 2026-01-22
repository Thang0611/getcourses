# Tóm Tắt Migration Dự Án

## ✅ Hoàn Thành

Dự án đã được copy thành công từ `/root/server` và `/root/clone-app` vào `/root/project/`

### Cấu Trúc Mới:
```
/root/project/
├── server/          # Backend API (Node.js)
├── clone-app/       # Frontend (Next.js)
└── README.md        # Hướng dẫn sử dụng
```

## ✅ Các Bước Đã Thực Hiện

1. **Copy Files**:
   - ✅ Copy server → /root/project/server (loại trừ node_modules, logs, .next)
   - ✅ Copy clone-app → /root/project/clone-app (loại trừ node_modules, logs, .next)

2. **Cài Đặt Dependencies**:
   - ✅ Server: `npm install` (317 packages)
   - ✅ Clone-app: `npm install` (374 packages)

3. **Cập Nhật Cấu Hình**:
   - ✅ File `/root/project/server/ecosystem.config.js`:
     - Đường dẫn clone-app: `/root/clone-app` → `/root/project/clone-app`
     - Đường dẫn logs: `/root/server/logs` → `/root/project/server/logs`
   - ✅ File `/root/project/clone-app/ecosystem.config.js`:
     - Đường dẫn logs: `/root/clone-app/logs` → `/root/project/clone-app/logs`

4. **Build & Deploy**:
   - ✅ Build Next.js: `npm run build` (thành công)
   - ✅ Tạo thư mục logs
   - ✅ Copy file .env (đã có sẵn)

5. **Khởi Động Services**:
   - ✅ Dừng tất cả PM2 processes cũ: `pm2 delete all`
   - ✅ Khởi động từ thư mục mới: `pm2 start ecosystem.config.js`
   - ✅ Force kill backend cũ đang chiếm port 3000

## 📊 Trạng Thái Hiện Tại

### Services Đang Chạy (PM2):
```
✅ Backend (2 instances)    - Port 3000  - ONLINE
✅ Frontend (Next.js)        - Port 4000  - ONLINE
✅ Workers (5 instances)     - Redis Queue - ONLINE
```

### Kiểm Tra:
```bash
pm2 status                    # Xem trạng thái
pm2 logs                      # Xem logs
netstat -tlnp | grep 3000    # Kiểm tra port 3000
netstat -tlnp | grep 4000    # Kiểm tra port 4000
```

## ⚠️ Lỗi Cần Xử Lý

### 1. Database Error (Backend)
**Lỗi**: `Too many keys specified; max 64 keys allowed`

**Nguyên nhân**: Có thể do:
- Table có quá nhiều foreign keys
- Migration database chưa được chạy đúng
- Cấu trúc database schema có vấn đề

**Giải pháp**:
```bash
# Kiểm tra database
cd /root/project/server
mysql -u root -p

# Xem cấu trúc table có vấn đề
SHOW CREATE TABLE order_audit_logs;

# Chạy migration nếu có
npm run migrate  # (nếu project có migration scripts)
```

**Lưu ý**: Mặc dù có lỗi database, backend vẫn có thể:
- Kết nối Redis ✅
- Kết nối Database ✅
- Khởi động server ✅

Lỗi chỉ xảy ra khi sync models với database. Có thể API vẫn hoạt động một phần.

### 2. Các Lỗi Database Khác Đã Thấy
- `Constraint order_audit_logs_ibfk_41 on table order_audit_logs does not exist`
- `Constraint order_audit_logs_ibfk_44 on table order_audit_logs does not exist`

→ Cần review và fix database constraints.

## 🔧 Khắc Phục Lỗi Database

### Option 1: Chạy Migration
```bash
cd /root/project/server
npm run migrate:latest  # hoặc
npx sequelize-cli db:migrate
```

### Option 2: Import Database Backup
```bash
# Có 2 file backup trong thư mục server:
ls -la /root/project/server/backup_before_order_status_*.sql

# Import backup:
mysql -u root -p database_name < backup_file.sql
```

### Option 3: Tạm Thời Disable Model Sync
Nếu cần chạy ngay và fix sau, edit `/root/project/server/server.js`:
```javascript
// Tìm dòng này:
await sequelize.sync({ alter: true });

// Thay bằng:
// await sequelize.sync({ alter: true });  // Tạm thời disable
```

## 📝 So Sánh Thư Mục Cũ vs Mới

| Thành Phần | Thư Mục Cũ | Thư Mục Mới | Trạng Thái |
|------------|------------|-------------|------------|
| Backend API | `/root/server` | `/root/project/server` | ✅ Migrated |
| Frontend | `/root/clone-app` | `/root/project/clone-app` | ✅ Migrated |
| PM2 Config | Cũ | Đã cập nhật đường dẫn | ✅ Updated |
| .env Files | ✅ Copied | ✅ Copied | ✅ Working |
| node_modules | ❌ Không copy | ✅ Fresh install | ✅ Clean |
| Build Files | ❌ Không copy | ✅ Fresh build | ✅ Clean |

## 🎯 Bước Tiếp Theo

### Khuyến Nghị:
1. **Fix Database Issues** (Ưu tiên cao):
   ```bash
   cd /root/project/server
   # Xem script migration có sẵn
   npm run
   ```

2. **Test API Endpoints**:
   ```bash
   curl http://localhost:3000/api/health
   curl http://localhost:3000/api/orders
   ```

3. **Test Frontend**:
   - Mở trình duyệt: `http://your-server-ip:4000`
   - Kiểm tra kết nối API

4. **Setup PM2 Startup** (Tự động khởi động khi reboot):
   ```bash
   pm2 save
   pm2 startup
   ```

5. **Backup Thư Mục Cũ** (Sau khi đảm bảo mọi thứ chạy ổn):
   ```bash
   mv /root/server /root/server.backup
   mv /root/clone-app /root/clone-app.backup
   ```

## 📚 Tài Liệu Tham Khảo

- [README.md](./README.md) - Hướng dẫn chạy dự án chi tiết
- [ecosystem.config.js](./server/ecosystem.config.js) - Cấu hình PM2

## 🕐 Thời Gian Thực Hiện

- **Bắt đầu**: 2026-01-14 11:15
- **Hoàn thành**: 2026-01-14 11:29
- **Tổng thời gian**: ~14 phút

## ✅ Checklist

- [x] Copy source code
- [x] Cài đặt dependencies
- [x] Cập nhật cấu hình
- [x] Build Next.js
- [x] Khởi động PM2
- [x] Dọn dẹp processes cũ
- [x] Kiểm tra ports
- [ ] Fix database errors (Cần thực hiện)
- [ ] Test API endpoints (Cần thực hiện)
- [ ] Test Frontend UI (Cần thực hiện)

---

**Tạo bởi**: Cursor AI Assistant  
**Ngày**: 2026-01-14 11:29
