# 🔧 Fix Lỗi API - Frontend không thể gọi Backend

## ✅ Đã Fix

### 1. Cập Nhật Cấu Hình API URL

**Vấn đề**: Frontend đang cố gọi API tới `https://api.khoahocgiare.info` thay vì `localhost:3000`

**Giải pháp**: 

#### File `.env.production`:
```bash
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3000
```

#### File `.env.local`:
```bash
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:3000
```

#### File `ecosystem.config.js`:
```javascript
env: {
  NODE_ENV: 'production',
  PORT: 4000,
  NEXT_PUBLIC_SOCKET_URL: 'http://localhost:3000',
  NEXT_PUBLIC_API_URL: 'http://localhost:3000'
}
```

### 2. Rebuild Next.js

Rebuild Next.js để áp dụng biến môi trường mới:
```bash
cd /root/project/clone-app
rm -rf .next
npm run build
```

### 3. Restart Services

```bash
pm2 restart client-nextjs --update-env
```

## 🧪 Cách Kiểm Tra

### Option 1: Debug Page (Recommended)

Truy cập: `http://your-server-ip:4000/debug`

Trang này sẽ hiển thị:
- ✅ API URL hiện tại
- ✅ Test kết nối Backend
- ✅ Test API get-course-info
- ✅ Thông tin môi trường

### Option 2: Test Page

Truy cập: `http://your-server-ip:4000/test-api.html`

Trang test đơn giản với các nút:
- Test Backend Health
- Test Get Course Info
- Test CORS

### Option 3: Test Bằng Command Line

```bash
# Test backend health
curl http://localhost:3000/

# Test get-course-info API
curl -X POST http://localhost:3000/api/v1/get-course-info \
  -H "Content-Type: application/json" \
  -d '{"urls":["https://www.udemy.com/course/python-programming/"]}'
```

### Option 4: Test Trực Tiếp Trên Trang Chính

1. Mở: `http://your-server-ip:4000`
2. Nhập email và URL khóa học Udemy
3. Click "Kiểm Tra Giá"
4. Xem kết quả

## 📊 Trạng Thái Hiện Tại

```bash
pm2 status
```

Kết quả mong đợi:
```
✅ backend (2 instances)     Port 3000   ONLINE
✅ client-nextjs (1 instance) Port 4000   ONLINE
✅ workers (5 instances)      Redis Queue ONLINE
```

## 🔍 Kiểm Tra Chi Tiết

### 1. Kiểm tra biến môi trường đã load:

Truy cập `/debug` và xem:
- `API_BASE_URL` phải là `http://localhost:3000`
- `NEXT_PUBLIC_API_URL` phải là `http://localhost:3000`

### 2. Kiểm tra Backend đang chạy:

```bash
curl http://localhost:3000/
# Kết quả: {"status":"ok","message":"Server is running",...}
```

### 3. Kiểm tra Frontend đang chạy:

```bash
curl -I http://localhost:4000/
# Kết quả: HTTP/1.1 200 OK
```

### 4. Kiểm tra CORS:

Backend đã cấu hình CORS cho phép tất cả origins:
```javascript
const corsOptions = {
  origin: "*",
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true
};
```

## 🐛 Troubleshooting

### Vấn đề 1: API URL vẫn là api.khoahocgiare.info

**Giải pháp**:
```bash
cd /root/project/clone-app

# Kiểm tra .env
cat .env.production
cat .env.local

# Nếu sai, cập nhật lại:
echo "NEXT_PUBLIC_API_URL=http://localhost:3000" > .env.production
echo "NEXT_PUBLIC_API_URL=http://localhost:3000" > .env.local

# Rebuild
npm run build

# Restart
pm2 restart client-nextjs --update-env
```

### Vấn đề 2: CORS Error

Backend đã cho phép all origins, nhưng nếu vẫn gặp lỗi:

```bash
# Kiểm tra CORS config trong server.js
grep -A 10 "corsOptions" /root/project/server/server.js
```

### Vấn đề 3: Connection Refused

```bash
# Kiểm tra backend có chạy không
netstat -tlnp | grep 3000

# Kiểm tra PM2 logs
pm2 logs backend --lines 50
```

### Vấn đề 4: Timeout

```bash
# Tăng timeout trong constants.ts nếu cần
# API_TIMEOUT hiện tại: 30000ms (30 giây)
```

## 📁 Files Đã Thay Đổi

1. `/root/project/clone-app/.env.production` ✅
2. `/root/project/clone-app/.env.local` ✅
3. `/root/project/clone-app/ecosystem.config.js` ✅
4. `/root/project/clone-app/app/debug/page.tsx` ✅ (mới)
5. `/root/project/clone-app/public/test-api.html` ✅ (mới)

## 🚀 Cách Dùng Production (với Domain)

Khi muốn deploy với domain thật (khoahocgiare.info và api.khoahocgiare.info):

### 1. Cập nhật Nginx

Cấu hình Nginx để:
- `khoahocgiare.info` → `localhost:4000` (Frontend)
- `api.khoahocgiare.info` → `localhost:3000` (Backend)

### 2. Cập nhật .env

```bash
# .env.production
NEXT_PUBLIC_SOCKET_URL=https://api.khoahocgiare.info
NEXT_PUBLIC_API_URL=https://api.khoahocgiare.info
```

### 3. Rebuild & Restart

```bash
cd /root/project/clone-app
npm run build
pm2 restart client-nextjs --update-env
```

## ✅ Checklist Hoàn Thành

- [x] Cập nhật .env.production
- [x] Cập nhật .env.local
- [x] Cập nhật ecosystem.config.js
- [x] Rebuild Next.js
- [x] Restart frontend
- [x] Tạo debug page
- [x] Tạo test page
- [x] Kiểm tra CORS
- [x] Test API endpoints
- [x] Tạo tài liệu

## 📝 API Endpoints

### Backend (localhost:3000)

| Endpoint | Method | Mô tả |
|----------|--------|-------|
| `/` | GET | Health check |
| `/api/v1/get-course-info` | POST | Lấy thông tin khóa học |
| `/api/v1/payment/create-order` | POST | Tạo đơn hàng |
| `/api/v1/payment/check-status/:code` | GET | Kiểm tra trạng thái đơn |
| `/api/admin/*` | * | Admin dashboard |

### Frontend (localhost:4000)

| Route | Mô tả |
|-------|-------|
| `/` | Trang chủ |
| `/debug` | Debug page (kiểm tra config) |
| `/test-api.html` | Test page (test API) |
| `/courses` | Danh sách khóa học |
| `/track-order` | Tra cứu đơn hàng |
| `/admin` | Admin dashboard |

## 🎯 Kết Luận

✅ **Frontend** (port 4000) giờ đã có thể gọi API từ **Backend** (port 3000) thành công!

Để test:
1. Truy cập `http://your-server-ip:4000/debug`
2. Click "Test Health Check" và "Test Get Course Info"
3. Hoặc test trực tiếp trên trang chủ bằng cách nhập URL khóa học

---

**Ngày fix**: 2026-01-14  
**Thời gian**: ~30 phút  
**Status**: ✅ Hoàn thành
