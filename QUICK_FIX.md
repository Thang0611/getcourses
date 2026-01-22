# Quick Fix Guide

## Vấn đề hiện tại

1. ✅ Route protection hoạt động (`/admin` redirect đến `/admin/login`)
2. ⚠️ NextAuth API có lỗi configuration
3. ⚠️ Cần verify Express middleware

## Fix nhanh

### 1. Sửa NextAuth URL

```bash
cd clone-app

# Kiểm tra NEXTAUTH_URL hiện tại
cat .env.local | grep NEXTAUTH_URL

# Nếu đang dev, đặt về localhost
echo "NEXTAUTH_URL=http://localhost:4000" >> .env.local

# Hoặc sửa trực tiếp trong .env.local
# NEXTAUTH_URL=http://localhost:4000
```

### 2. Restart Next.js server

```bash
# Dừng server
pkill -f "next dev"

# Start lại
cd clone-app
npm run dev
```

### 3. Test lại

```bash
# Chạy test script
cd /root/project
bash test-auth-flow.sh

# Hoặc test manual
# 1. Mở browser: http://localhost:4000/admin
# 2. Kiểm tra redirect đến /admin/login
# 3. Thử login
```

### 4. Verify Express Middleware

```bash
cd server

# Test không có token (should fail)
curl -v http://localhost:3000/api/admin/dashboard/stats 2>&1 | grep -E "HTTP|401|Unauthorized"

# Expected: HTTP/1.1 401 Unauthorized
```

## Nếu vẫn còn lỗi

### Check NextAuth Error

```bash
# Xem log Next.js server
# Tìm dòng có "NextAuth" hoặc "error"

# Hoặc check browser console khi vào /admin/login
```

### Check Express Middleware

```bash
# Verify middleware được apply
cd server
cat src/routes/admin.routes.js | head -15

# Phải có:
# router.use(verifyToken);
# router.use(verifyAdmin);
```

## Success Criteria

1. ✅ `/admin` redirect đến `/admin/login`
2. ✅ `/admin/login` page hiển thị form
3. ✅ Login form submit thành công
4. ✅ Sau login redirect đến `/admin`
5. ✅ Admin dashboard load data
6. ✅ Express API yêu cầu token (401 nếu không có)
7. ✅ Express API accept token và trả về data
