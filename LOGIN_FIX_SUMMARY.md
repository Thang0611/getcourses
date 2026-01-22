# Tóm Tắt Fix Login Error

## 🐛 Lỗi Gốc

Browser console:
```
GET https://khoahocgiare.info/api/auth/session 500 (Internal Server Error)
There was a problem with the server configuration...
```

## ✅ Đã Sửa

### 1. NODE_ENV
- ❌ **Trước**: `NODE_ENV=production` → Chạy production mode
- ✅ **Sau**: `NODE_ENV=development` → Chạy dev mode
- **File**: `clone-app/.env.local`

### 2. NextAuth Config
- ✅ Thêm `basePath: '/api/auth'` vào `authConfig`
- **File**: `clone-app/lib/auth.config.ts`

### 3. NEXTAUTH_URL
- ✅ Đã set: `NEXTAUTH_URL=http://localhost:4000`
- **File**: `clone-app/.env.local`

### 4. Clear Build Cache
- ✅ Đã xóa `.next` folder

## 🚀 Cách Test

### Bước 1: Restart Server (QUAN TRỌNG!)
```bash
# Dừng server cũ (nếu đang chạy)
pkill -f "next dev"

# Start lại server
cd clone-app
npm run dev
```

**Đợi server start xong** (sẽ hiện: `Ready on http://localhost:4000`)

### Bước 2: Clear Browser Cache
**QUAN TRỌNG**: Phải clear cache hoặc dùng Incognito!

- **Cách 1**: Hard refresh
  - Windows/Linux: `Ctrl + Shift + R`
  - Mac: `Cmd + Shift + R`

- **Cách 2**: Incognito/Private window
  - Chrome: `Ctrl + Shift + N` (Windows) / `Cmd + Shift + N` (Mac)
  - Firefox: `Ctrl + Shift + P` (Windows) / `Cmd + Shift + P` (Mac)

### Bước 3: Test Login
1. Mở: **http://localhost:4000/admin**
2. Sẽ redirect đến: **http://localhost:4000/admin/login**
3. Nhập credentials:
   - **Email**: `khoahocgiare.info@gmail.com`
   - **Password**: `Nguyenhuuthanga3@`
4. Click "Đăng nhập"

### Bước 4: Verify
Mở **DevTools → Network tab** và kiểm tra:
- ✅ API calls đến: `http://localhost:4000/api/auth/*`
- ❌ **KHÔNG** đến: `https://khoahocgiare.info/api/auth/*`

## 🔧 Nếu Vẫn Lỗi

### 1. Verify Environment
```bash
cd clone-app
cat .env.local | grep -E "NODE_ENV|NEXTAUTH_URL"

# Must have:
# NODE_ENV=development
# NEXTAUTH_URL=http://localhost:4000
```

### 2. Restart Server Properly
```bash
# Kill all Next.js processes
pkill -9 -f "next dev"

# Clear port
lsof -ti:4000 | xargs kill -9 2>/dev/null

# Start fresh
cd clone-app
rm -rf .next
npm run dev
```

### 3. Check Server Logs
```bash
# Xem log trong terminal nơi chạy `npm run dev`
# Hoặc check errors khi start server
```

### 4. Verify NextAuth Config
```bash
# Check file exists and has basePath
cd clone-app
grep -A 2 "basePath" lib/auth.config.ts
# Should see: basePath: '/api/auth',
```

## ✅ Expected Result

Sau khi fix và restart:
1. ✅ Server chạy ở dev mode (port 4000)
2. ✅ Browser gọi API đến `http://localhost:4000/api/auth/*`
3. ✅ Không còn lỗi 500 Internal Server Error
4. ✅ Login form submit thành công
5. ✅ Redirect đến `/admin` sau khi login

## 📝 Files Changed

1. ✅ `clone-app/.env.local`
   - `NODE_ENV=development`
   - `NEXTAUTH_URL=http://localhost:4000`

2. ✅ `clone-app/lib/auth.config.ts`
   - Thêm `basePath: '/api/auth'`

## ⚠️ Lưu Ý Quan Trọng

**Browser cache là vấn đề chính!**
- Nếu không clear cache, browser vẫn sẽ gọi production URL
- **Luôn dùng Incognito** để test sau khi fix
- Hoặc clear cache hoàn toàn trước khi test
