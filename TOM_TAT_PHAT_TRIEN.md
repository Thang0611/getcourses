# 📋 Tóm Tắt: Phát Triển và Test Trước Khi Deploy Production

## 🎯 Tình Trạng Hiện Tại

Bạn đang chạy **Production** với PM2:
```
✅ api (2 instances)     - Port 3000  - ONLINE
✅ client (1 instance)   - Port 4000  - ONLINE  
✅ workers (2 instances) - Redis      - ONLINE
```

## 🛠️ Cần Làm Gì Để Phát Triển Tính Năng Mới?

### ✅ Giải Pháp: Chạy Development Song Song với Production

**Development sẽ chạy trên ports khác:**
- Backend Dev: Port **3001** (production: 3000)
- Frontend Dev: Port **4001** (production: 4000)

→ **Production vẫn chạy bình thường, không bị ảnh hưởng!**

---

## 🚀 Các Bước Thực Hiện

### Bước 1: Chạy Development Mode

**Cách nhanh nhất:**
```bash
cd /root/project
./dev-start-safe.sh
```

Hoặc chạy thủ công:
```bash
# Terminal 1
cd /root/project/server
PORT=3001 NODE_ENV=development npm run dev

# Terminal 2
cd /root/project/clone-app
NEXT_PUBLIC_API_URL=http://localhost:3001 npm run dev -- -p 4001
```

### Bước 2: Phát Triển Tính Năng

- Code trong development mode
- Test trên: **http://localhost:4001**
- Xem logs để debug
- Production vẫn chạy bình thường

### Bước 3: Test Tính Năng

- ✅ Test UI/UX trên browser
- ✅ Test API endpoints
- ✅ Test WebSocket (nếu có)
- ✅ Test các trường hợp edge cases

### Bước 4: Build và Deploy Production

Sau khi test xong:
```bash
# 1. Build frontend
cd /root/project/clone-app
npm run build

# 2. Restart production
cd /root/project/server
pm2 restart all --update-env

# 3. Kiểm tra
pm2 status
pm2 logs
```

---

## 📚 Tài Liệu Chi Tiết

1. **HUONG_DAN_PHAT_TRIEN.md** - Hướng dẫn đầy đủ
2. **QUICK_START_DEV.md** - Quick start guide
3. **README.md** - Hướng dẫn chạy dự án

---

## ⚠️ Lưu Ý Quan Trọng

1. **KHÔNG dừng production** khi đang develop
2. **Development chạy trên ports khác** (3001, 4001)
3. **Luôn test trên development** trước khi deploy
4. **Build production** trước khi deploy (`npm run build`)

---

## 🎯 Tóm Tắt Nhanh

```bash
# Start Development
./dev-start-safe.sh

# Develop & Test trên http://localhost:4001

# Deploy Production
cd clone-app && npm run build
cd ../server && pm2 restart all --update-env
```

---

**Tạo bởi**: Cursor AI Assistant  
**Ngày**: 2026-01-14
