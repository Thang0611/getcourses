# Fix Login Error - NEXTAUTH_URL Issue

## 🐛 Lỗi Gốc

**Error trong Browser Console:**
```
GET https://khoahocgiare.info/api/auth/session 500 (Internal Server Error)
There was a problem with the server configuration. Check the server logs for more information.
```

**Nguyên nhân:**
1. ❌ `NODE_ENV=production` trong `.env.local` → Next.js chạy production mode
2. ❌ Browser gọi production URL `https://khoahocgiare.info` thay vì `http://localhost:4000`
3. ❌ NextAuth không có basePath được set rõ ràng

## ✅ Đã Sửa

### 1. NODE_ENV
- **Trước**: `NODE_ENV=production`
- **Sau**: `NODE_ENV=development`
- **File**: `clone-app/.env.local`

### 2. NextAuth Config
- **Thêm**: `basePath: '/api/auth'` vào `authConfig`
- **File**: `clone-app/lib/auth.config.ts`

### 3. Clear Build Cache
- Xóa folder `.next` để rebuild lại
- Đảm bảo dev mode được load đúng

### 4. Restart Server
- Dừng server cũ
- Start lại với environment variables đúng:
  ```bash
  NODE_ENV=development NEXTAUTH_URL=http://localhost:4000 npm run dev
  ```

## 📝 Test

### 1. Check Server
```bash
# Server should be running on port 4000
curl -s http://localhost:4000/api/auth/providers

# Expected: Should return providers JSON, not error
```

### 2. Test Login
1. Mở browser: http://localhost:4000/admin
2. Sẽ redirect đến: http://localhost:4000/admin/login
3. Kiểm tra browser console:
   - Không còn lỗi `https://khoahocgiare.info/api/auth/session`
   - Nên gọi `http://localhost:4000/api/auth/session`
4. Nhập credentials và thử login:
   - Email: `khoahocgiare.info@gmail.com`
   - Password: `Nguyenhuuthanga3@`

### 3. Verify Network Tab
- Check Network tab trong browser DevTools
- API calls nên đến `http://localhost:4000/api/auth/*`
- Không phải `https://khoahocgiare.info/api/auth/*`

## 🔧 Nếu Vẫn Còn Lỗi

### 1. Clear Browser Cache
- Hard refresh: `Ctrl+Shift+R` (Windows/Linux) hoặc `Cmd+Shift+R` (Mac)
- Hoặc clear browser cache hoàn toàn

### 2. Check Environment Variables
```bash
cd clone-app
cat .env.local | grep -E "NODE_ENV|NEXTAUTH_URL"
```

**Phải có:**
```
NODE_ENV=development
NEXTAUTH_URL=http://localhost:4000
```

### 3. Verify Server Logs
```bash
# Check server logs
tail -f /tmp/nextjs-auth.log

# Look for errors related to NextAuth
```

### 4. Rebuild
```bash
cd clone-app
rm -rf .next node_modules/.cache
npm run build
npm run dev
```

## ✅ Expected Result

Sau khi fix:
1. ✅ Server chạy ở dev mode (port 4000)
2. ✅ Browser gọi API đến `http://localhost:4000/api/auth/*`
3. ✅ Không còn lỗi 500 Internal Server Error
4. ✅ Login form submit thành công
5. ✅ Redirect đến `/admin` sau khi login
