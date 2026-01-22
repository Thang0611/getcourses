# 🛠️ Hướng Dẫn: Git Branch + Development Database

## 📋 Tổng Quan

Hướng dẫn này giúp bạn:
1. ✅ Tạo **Git branch riêng** cho development
2. ✅ Tạo **Database riêng** cho development (không ảnh hưởng production)
3. ✅ Chạy **Development mode** song song với production

---

## 🎯 Bước 1: Git Branch Setup

### 1.1. Kiểm tra Git Status

```bash
cd /root/project
git status
```

### 1.2. Tạo Branch Development

```bash
# Đảm bảo đang ở branch main
git checkout main

# Tạo và chuyển sang branch development
git checkout -b development

# Hoặc nếu đã có branch development
git checkout development
```

### 1.3. Workflow với Git

```bash
# Khi bắt đầu phát triển tính năng mới
git checkout development
git pull origin development  # Nếu có remote

# Tạo branch cho feature cụ thể (optional)
git checkout -b feature/tinh-nang-moi

# Code và commit
git add .
git commit -m "feat: thêm tính năng mới"

# Merge về development
git checkout development
git merge feature/tinh-nang-moi

# Khi sẵn sàng deploy production
git checkout main
git merge development
```

---

## 🗄️ Bước 2: Setup Development Database

### 2.1. Tạo File .env.development

```bash
cd /root/project/server

# Copy từ example (nếu có)
cp .env.development.example .env.development

# Hoặc tạo mới
nano .env.development
```

**Nội dung .env.development:**

```bash
# Development Environment
NODE_ENV=development
PORT=3001

# Development Database (TẠO MỚI - KHÔNG DÙNG CHUNG VỚI PRODUCTION)
DB_HOST=localhost
DB_NAME=udemy_bot_dev          # ⚠️ Database riêng cho dev
DB_USER=root
DB_PASSWORD=your_password_here

# CORS
CORS_ORIGIN=http://localhost:4001,http://localhost:4000

# Frontend
FRONTEND_URL=http://localhost:4001

# Redis (có thể dùng chung hoặc riêng)
REDIS_HOST=localhost
REDIS_PORT=6379

# Logging
LOG_LEVEL=debug
ENABLE_DB_SYNC=false
TRUST_PROXY=false
```

### 2.2. Tạo Database Development

**Cách 1: Sử dụng Script (Khuyên Dùng)**

```bash
cd /root/project/server
./scripts/setup-dev-database.sh
```

Script này sẽ:
- ✅ Tạo database mới (tên từ `DB_NAME` trong `.env.development`)
- ✅ Chạy migrations để tạo tables
- ✅ Tạo views và stored procedures

**Cách 2: Thủ Công**

```bash
# 1. Tạo database
mysql -u root -p
CREATE DATABASE udemy_bot_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;

# 2. Chạy migrations
cd /root/project/server
mysql -u root -p udemy_bot_dev < scripts/migrations/create_all_tables.sql
```

### 2.3. Kiểm Tra Database

```bash
# Kiểm tra database đã tạo
mysql -u root -p -e "SHOW DATABASES LIKE 'udemy_bot%';"

# Kiểm tra tables
mysql -u root -p udemy_bot_dev -e "SHOW TABLES;"
```

**Kết quả mong đợi:**
```
+------------------+
| Tables_in_udemy_bot_dev |
+------------------+
| orders            |
| download_tasks    |
| order_audit_logs |
+------------------+
```

---

## 🚀 Bước 3: Chạy Development Mode

### 3.1. Setup Frontend .env.development

```bash
cd /root/project/clone-app

# Copy từ example (nếu có)
cp .env.development.example .env.development

# Hoặc tạo mới
nano .env.development
```

**Nội dung:**

```bash
NODE_ENV=development
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:4001
NEXTAUTH_URL=http://localhost:4001
NEXTAUTH_SECRET=dev-secret-key
```

### 3.2. Chạy Development

```bash
cd /root/project
./dev-start-safe.sh
```

Script này sẽ:
- ✅ Kiểm tra `.env.development` (tạo từ example nếu chưa có)
- ✅ Chạy Backend Dev trên port **3001** (dùng database dev)
- ✅ Chạy Frontend Dev trên port **4001**
- ✅ Production vẫn chạy bình thường (ports 3000, 4000)

### 3.3. Kiểm Tra

**URLs:**
- Development Backend: http://localhost:3001
- Development Frontend: http://localhost:4001
- Production Backend: http://localhost:3000 (vẫn chạy)
- Production Frontend: http://localhost:4000 (vẫn chạy)

**Kiểm tra Database:**
```bash
# Development database
mysql -u root -p udemy_bot_dev -e "SELECT COUNT(*) FROM orders;"

# Production database (KHÔNG ĐỤNG VÀO!)
mysql -u root -p udemy_bot -e "SELECT COUNT(*) FROM orders;"
```

---

## 📊 So Sánh Development vs Production

| Aspect | Development | Production |
|--------|-------------|------------|
| **Git Branch** | `development` | `main` |
| **Backend Port** | 3001 | 3000 |
| **Frontend Port** | 4001 | 4000 |
| **Database** | `udemy_bot_dev` | `udemy_bot` |
| **Environment File** | `.env.development` | `.env` |
| **Log Level** | debug | info/error |
| **Auto Reload** | ✅ Yes (watch mode) | ❌ No |

---

## 🔄 Workflow Hoàn Chỉnh

### 1. Bắt Đầu Phát Triển

```bash
# Switch to development branch
git checkout development

# Setup database (chỉ lần đầu)
cd /root/project/server
./scripts/setup-dev-database.sh

# Start development
cd /root/project
./dev-start-safe.sh
```

### 2. Phát Triển Tính Năng

- Code trong development mode
- Test trên http://localhost:4001
- Database dev riêng biệt, không ảnh hưởng production

### 3. Commit Code

```bash
git add .
git commit -m "feat: mô tả tính năng"
git push origin development  # Nếu có remote
```

### 4. Test Production Build

```bash
# Build frontend
cd /root/project/clone-app
npm run build

# Test production build locally (optional)
PORT=4002 npm start
```

### 5. Deploy Production

```bash
# Merge to main
git checkout main
git merge development

# Build và restart production
cd /root/project/clone-app
npm run build

cd /root/project/server
pm2 restart all --update-env

# Kiểm tra
pm2 status
pm2 logs
```

---

## ⚠️ Lưu Ý Quan Trọng

### Database

1. **KHÔNG BAO GIỜ** chạy migrations trên production database khi đang develop
2. **LUÔN** dùng database riêng cho development
3. **KIỂM TRA** `.env.development` trước khi chạy dev mode
4. **BACKUP** production database trước khi deploy

### Git

1. **KHÔNG** commit `.env` files (đã có trong `.gitignore`)
2. **LUÔN** commit `.env.example` files
3. **REVIEW** code trước khi merge vào `main`
4. **TEST** trên development trước khi deploy

### Ports

1. Development dùng ports **3001, 4001** (không conflict)
2. Production dùng ports **3000, 4000** (vẫn chạy)
3. **KHÔNG** dừng production khi đang develop

---

## 🛠️ Troubleshooting

### Database Connection Error

```bash
# Kiểm tra database tồn tại
mysql -u root -p -e "SHOW DATABASES LIKE 'udemy_bot_dev';"

# Kiểm tra credentials trong .env.development
cat /root/project/server/.env.development | grep DB_

# Test connection
mysql -h localhost -u root -p udemy_bot_dev -e "SELECT 1;"
```

### Port Already in Use

```bash
# Kiểm tra port
lsof -i :3001
lsof -i :4001

# Kill process
kill -9 <PID>
```

### Environment Variables Not Loading

```bash
# Kiểm tra file tồn tại
ls -la /root/project/server/.env.development
ls -la /root/project/clone-app/.env.development

# Kiểm tra syntax
cat /root/project/server/.env.development | grep -v '^#' | grep -v '^$'
```

---

## 📚 Tài Liệu Tham Khảo

- **HUONG_DAN_PHAT_TRIEN.md** - Hướng dẫn phát triển tổng quát
- **QUICK_START_DEV.md** - Quick start guide
- **README.md** - Hướng dẫn chạy dự án

---

**Tạo bởi**: Cursor AI Assistant  
**Ngày**: 2026-01-14
