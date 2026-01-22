# Quick Fix - Login Error

## 🔴 Vấn Đề

**Lỗi**: `GET https://khoahocgiare.info/api/auth/session 500 (Internal Server Error)`

**Nguyên nhân chính:**
1. `NODE_ENV=production` trong `.env.local` 
2. Browser cache đang dùng production URL

## ✅ Đã Sửa

1. ✅ Đổi `NODE_ENV=production` → `NODE_ENV=development`
2. ✅ Thêm `basePath: '/api/auth'` vào NextAuth config
3. ✅ Clear `.next` folder
4. ✅ Set `NEXTAUTH_URL=http://localhost:4000`

## 🚀 Cách Test

### 1. Start Server
```bash
cd clone-app
npm run dev
```

### 2. Clear Browser Cache
- Hard refresh: `Ctrl+Shift+R` hoặc `Cmd+Shift+R`
- Hoặc mở Incognito/Private window

### 3. Test Login
1. Mở: http://localhost:4000/admin
2. Redirect đến: http://localhost:4000/admin/login
3. Nhập:
   - Email: `khoahocgiare.info@gmail.com`
   - Password: `Nguyenhuuthanga3@`
4. Click "Đăng nhập"

### 4. Verify
- Check Network tab trong DevTools
- API calls phải đến `http://localhost:4000/api/auth/*`
- **KHÔNG** phải `https://khoahocgiare.info/api/auth/*`

## 📝 Nếu Vẫn Lỗi

1. **Check `.env.local`**:
   ```bash
   cd clone-app
   cat .env.local | grep NODE_ENV
   # Should be: NODE_ENV=development
   ```

2. **Restart Server**:
   ```bash
   pkill -f "next dev"
   cd clone-app
   npm run dev
   ```

3. **Clear Everything**:
   ```bash
   cd clone-app
   rm -rf .next node_modules/.cache
   npm run dev
   ```

## ✨ Files Changed

- `clone-app/.env.local` - NODE_ENV changed to development
- `clone-app/lib/auth.config.ts` - Added basePath
