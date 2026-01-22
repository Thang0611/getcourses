# 🛠️ Hướng Dẫn Phát Triển và Test Trước Khi Deploy Production

## 📋 Tổng Quan

Hiện tại bạn đang chạy **production** với PM2:
- ✅ **Backend API** (2 instances) - Port 3000
- ✅ **Frontend Next.js** (1 instance) - Port 4000  
- ✅ **Workers** (2 instances) - Redis Queue

Để **thêm tính năng mới và test** trước khi đẩy lên production, bạn cần:

1. **Tạo môi trường Development riêng** (chạy song song với production)
2. **Test tính năng mới** trên development
3. **Build và deploy** lên production sau khi test xong

---

## 🎯 Phương Pháp 1: Development Mode (Khuyên Dùng)

### Bước 1: Tạo Development Environment

Development sẽ chạy trên **ports khác** để không ảnh hưởng production:

- **Backend Dev**: Port `3001` (production dùng 3000)
- **Frontend Dev**: Port `4001` (production dùng 4000)

### Bước 2: Tạo File Environment Development

#### Backend Development Config

Tạo file `/root/project/server/.env.development`:

```bash
# Development Environment
NODE_ENV=development
PORT=3001

# CORS - Cho phép localhost
CORS_ORIGIN=http://localhost:4001,http://localhost:4000

# Frontend URL
FRONTEND_URL=http://localhost:4001

# Database (nếu cần database riêng cho dev)
# DB_HOST=localhost
# DB_NAME=dev_database

# Redis (có thể dùng chung với production hoặc riêng)
REDIS_HOST=localhost
REDIS_PORT=6379

# Logging
LOG_LEVEL=debug
```

#### Frontend Development Config

Tạo file `/root/project/clone-app/.env.development`:

```bash
# Development Environment
NODE_ENV=development

# API URLs - Trỏ về development backend
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:4001

# NextAuth (nếu cần)
NEXTAUTH_URL=http://localhost:4001
NEXTAUTH_SECRET=dev-secret-key-change-in-production
```

### Bước 3: Chạy Development Mode

#### Option A: Sử dụng Script Có Sẵn (Đơn Giản)

```bash
cd /root/project
chmod +x dev-start.sh
./dev-start.sh
```

Script này sẽ:
- ✅ Cài dependencies (nếu chưa có)
- ✅ Kiểm tra Redis
- ✅ Chạy Backend trên port 3000 (có thể conflict với production)
- ✅ Chạy Frontend trên port 4000 (có thể conflict với production)

⚠️ **Lưu ý**: Script này sẽ conflict với production nếu production đang chạy!

#### Option B: Chạy Thủ Công (Khuyên Dùng - Không Conflict)

**Terminal 1 - Backend Dev:**
```bash
cd /root/project/server
# Load environment development
export NODE_ENV=development
export PORT=3001
npm run dev
```

**Terminal 2 - Frontend Dev:**
```bash
cd /root/project/clone-app
# Load environment development
export NODE_ENV=development
export NEXT_PUBLIC_API_URL=http://localhost:3001
export NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
npm run dev -- -p 4001
```

### Bước 4: Kiểm Tra Development

- **Backend Dev**: http://localhost:3001
- **Frontend Dev**: http://localhost:4001
- **Production Backend**: http://localhost:3000 (vẫn chạy)
- **Production Frontend**: http://localhost:4000 (vẫn chạy)

---

## 🎯 Phương Pháp 2: Tạo PM2 Development Ecosystem

Tạo file `/root/project/server/ecosystem.dev.config.js`:

```javascript
module.exports = {
  apps: [
    {
      name: 'api-dev',
      script: './server.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'development',
        PORT: 3001
      },
      env_file: './.env.development',
      error_file: './logs/backend-dev-error.log',
      out_file: './logs/backend-dev-out.log',
      watch: true,  // Auto reload khi code thay đổi
      ignore_watch: ['node_modules', 'logs']
    },
    {
      name: 'client-dev',
      script: 'npm',
      args: 'run dev -- -p 4001',
      cwd: '/root/project/clone-app',
      env: {
        NODE_ENV: 'development',
        PORT: 4001,
        NEXT_PUBLIC_API_URL: 'http://localhost:3001',
        NEXT_PUBLIC_SOCKET_URL: 'http://localhost:3001'
      },
      error_file: '/root/project/clone-app/logs/client-dev-error.log',
      out_file: '/root/project/clone-app/logs/client-dev-out.log',
      watch: true
    }
  ]
};
```

**Chạy Development với PM2:**
```bash
cd /root/project/server
pm2 start ecosystem.dev.config.js
```

**Xem logs:**
```bash
pm2 logs api-dev
pm2 logs client-dev
```

**Dừng Development:**
```bash
pm2 stop api-dev client-dev
# Hoặc
pm2 delete api-dev client-dev
```

---

## 🔄 Workflow Phát Triển

### 1. **Tạo Branch/Tag (Nếu dùng Git)**

```bash
cd /root/project
git checkout -b feature/tinh-nang-moi
# Hoặc tạo backup
cp -r /root/project /root/project-backup-$(date +%Y%m%d)
```

### 2. **Phát Triển Tính Năng**

- Code trong development mode
- Test trên http://localhost:4001
- Xem logs real-time để debug

### 3. **Test Tính Năng**

#### Test Manual:
- ✅ Test UI/UX trên browser
- ✅ Test API với Postman/curl
- ✅ Test WebSocket connection
- ✅ Test các edge cases

#### Test Scripts (Nếu có):
```bash
# Test backend
cd /root/project/server
npm test

# Test frontend
cd /root/project/clone-app
npm test
```

### 4. **Build và Test Production Build**

Trước khi deploy, test production build:

```bash
# Build frontend
cd /root/project/clone-app
npm run build

# Test production build locally
npm start  # Chạy trên port 4000 (sẽ conflict với production)
# Hoặc
PORT=4002 npm start  # Chạy trên port khác
```

### 5. **Deploy Lên Production**

Sau khi test xong:

```bash
# 1. Build frontend production
cd /root/project/clone-app
npm run build

# 2. Restart production services
cd /root/project/server
pm2 restart api --update-env
pm2 restart client --update-env

# 3. Kiểm tra
pm2 status
pm2 logs
```

---

## 📝 Checklist Trước Khi Deploy

- [ ] ✅ Code đã được test trên development
- [ ] ✅ Không có lỗi console/terminal
- [ ] ✅ API endpoints hoạt động đúng
- [ ] ✅ Frontend build thành công (`npm run build`)
- [ ] ✅ Test production build locally
- [ ] ✅ Backup production hiện tại
- [ ] ✅ Kiểm tra environment variables
- [ ] ✅ Kiểm tra database migrations (nếu có)
- [ ] ✅ Kiểm tra Redis/Queue (nếu có)
- [ ] ✅ Test trên staging (nếu có)

---

## 🛡️ Best Practices

### 1. **Luôn Giữ Production Chạy**

- ✅ Development chạy trên ports khác (3001, 4001)
- ✅ Production vẫn chạy bình thường (3000, 4000)
- ✅ Không dừng production khi đang develop

### 2. **Environment Variables**

- ✅ Tách biệt `.env.development` và `.env` (production)
- ✅ Không commit `.env` files vào Git
- ✅ Sử dụng `.env.example` làm template

### 3. **Logging**

- ✅ Development: Log chi tiết (debug level)
- ✅ Production: Log tối ưu (info/error level)
- ✅ Xem logs: `pm2 logs` hoặc `tail -f logs/*.log`

### 4. **Testing**

- ✅ Test trên development trước
- ✅ Test production build trước khi deploy
- ✅ Test với data thật (nếu có staging)
- ✅ Test rollback plan

### 5. **Version Control**

- ✅ Commit code thường xuyên
- ✅ Tạo branch cho mỗi feature
- ✅ Viết commit message rõ ràng

---

## 🚨 Troubleshooting

### Port Đã Được Sử Dụng

```bash
# Kiểm tra port
lsof -i :3001
lsof -i :4001

# Kill process
kill -9 <PID>
```

### Development Không Kết Nối Được Backend

```bash
# Kiểm tra backend đang chạy
curl http://localhost:3001

# Kiểm tra CORS
# Backend phải cho phép origin: http://localhost:4001
```

### Production Bị Ảnh Hưởng

```bash
# Kiểm tra production vẫn chạy
pm2 status

# Nếu bị dừng, restart
pm2 restart all
```

### Build Lỗi

```bash
# Xóa cache và rebuild
cd /root/project/clone-app
rm -rf .next
npm run build
```

---

## 📚 Tài Liệu Tham Khảo

- **README.md**: Hướng dẫn chạy dự án
- **PRODUCTION_QUICK_REFERENCE.md**: Lệnh production
- **TESTING_GUIDE.md**: Hướng dẫn test
- **DEV_TEST_KIT_README.md**: Dev & Test Kit

---

## 🎯 Tóm Tắt Nhanh

### Development:
```bash
# Terminal 1
cd /root/project/server
PORT=3001 NODE_ENV=development npm run dev

# Terminal 2  
cd /root/project/clone-app
NEXT_PUBLIC_API_URL=http://localhost:3001 npm run dev -- -p 4001
```

### Production (Đang chạy):
```bash
pm2 status  # Kiểm tra
pm2 logs    # Xem logs
```

### Deploy Sau Khi Test:
```bash
cd /root/project/clone-app
npm run build
cd /root/project/server
pm2 restart all --update-env
```

---

**Tạo bởi**: Cursor AI Assistant  
**Ngày**: 2026-01-14
