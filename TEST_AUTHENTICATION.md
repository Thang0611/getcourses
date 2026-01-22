# Hướng dẫn Test Authentication

## 🔍 Kiểm tra lỗi hiện tại

### 1. Kiểm tra Environment Variables

```bash
cd clone-app
cat .env.local | grep -E "NEXTAUTH|ADMIN"
```

**Kết quả mong đợi:**
```
NEXTAUTH_URL=https://khoahocgiare.info
NEXTAUTH_SECRET=NsZHJGXFgrOd2ImUvJTcA7aq5ZA26PgLK17hWzd+41o=
ADMIN_EMAIL=khoahocgiare.info@gmail.com
ADMIN_PASSWORD=Nguyenhuuthanga3@
```

### 2. Kiểm tra Login Page

```bash
# Build để đảm bảo không có lỗi
cd clone-app
npm run build

# Kiểm tra login page có trong build output
npm run build | grep "admin/login"
```

**Kết quả mong đợi:** 
```
├ ○ /admin/login
```

### 3. Restart Dev Server

```bash
# Dừng server hiện tại
pkill -f "next dev" || true

# Start lại với environment variables
cd clone-app
NODE_ENV=development npm run dev
```

### 4. Test Authentication Flow

#### Test 1: Truy cập `/admin` (chưa đăng nhập)

```bash
curl -L http://localhost:4000/admin 2>&1 | grep -i "login\|redirect" | head -3
```

**Kết quả mong đợi:** Redirect đến `/admin/login`

#### Test 2: Truy cập `/admin/login`

```bash
curl -s http://localhost:4000/admin/login | grep -i "đăng nhập\|login" | head -2
```

**Kết quả mong đợi:** HTML có chứa "Đăng nhập Admin"

#### Test 3: Test Login API

```bash
curl -X POST http://localhost:4000/api/auth/callback/credentials \
  -H "Content-Type: application/json" \
  -d '{
    "email": "khoahocgiare.info@gmail.com",
    "password": "Nguyenhuuthanga3@",
    "redirect": false,
    "json": true
  }' \
  -c cookies.txt -v 2>&1 | grep -E "HTTP|Set-Cookie|Location" | head -5
```

**Kết quả mong đợi:** 
- HTTP 200 hoặc redirect
- Set-Cookie với session token

### 5. Kiểm tra Middleware

```bash
# Test middleware có chạy không
curl -I http://localhost:4000/admin 2>&1 | head -5
```

**Kết quả mong đợi:**
- Nếu chưa login: `Location: /admin/login`
- Nếu đã login: `HTTP 200`

## 🐛 Troubleshooting

### Lỗi 1: `/admin/login` trả về 404

**Nguyên nhân có thể:**
- Dev server chưa restart
- File `app/admin/login/page.tsx` không tồn tại hoặc có lỗi

**Giải pháp:**
```bash
# Kiểm tra file tồn tại
ls -la clone-app/app/admin/login/page.tsx

# Rebuild
cd clone-app
rm -rf .next
npm run build

# Restart server
pkill -f "next dev"
npm run dev
```

### Lỗi 2: Middleware không redirect

**Nguyên nhân có thể:**
- Thiếu `NEXTAUTH_SECRET` trong `.env.local`
- Middleware không được load

**Giải pháp:**
```bash
# Kiểm tra NEXTAUTH_SECRET
cat clone-app/.env.local | grep NEXTAUTH_SECRET

# Nếu thiếu, thêm vào:
echo "NEXTAUTH_SECRET=your-secret-here" >> clone-app/.env.local

# Restart server
pkill -f "next dev"
cd clone-app && npm run dev
```

### Lỗi 3: Login không thành công

**Nguyên nhân có thể:**
- `ADMIN_EMAIL` hoặc `ADMIN_PASSWORD` sai
- NextAuth API route không hoạt động

**Giải pháp:**
```bash
# Kiểm tra credentials
cat clone-app/.env.local | grep -E "ADMIN_EMAIL|ADMIN_PASSWORD"

# Test NextAuth API
curl -v http://localhost:4000/api/auth/providers 2>&1 | head -10

# Kiểm tra logs server
# Xem console output khi login
```

### Lỗi 4: Express API trả về 401

**Nguyên nhân có thể:**
- `NEXTAUTH_SECRET` không khớp giữa Next.js và Express
- JWT token không được gửi đúng

**Giải pháp:**
```bash
# Kiểm tra Express .env
cat server/.env | grep NEXTAUTH_SECRET

# Phải giống với Next.js
cat clone-app/.env.local | grep NEXTAUTH_SECRET

# Test Express middleware
cd server
node -e "const auth = require('./src/middleware/auth.middleware.js'); console.log(Object.keys(auth));"
```

## ✅ Checklist Test Hoàn chỉnh

- [ ] Environment variables đã cấu hình đúng
- [ ] Dev server đã restart
- [ ] `/admin` redirect đến `/admin/login` khi chưa login
- [ ] `/admin/login` page hiển thị đúng
- [ ] Login form submit thành công
- [ ] Sau khi login, redirect đến `/admin`
- [ ] Admin dashboard load được
- [ ] API calls từ Next.js đến Express có JWT token
- [ ] Express middleware xác thực token thành công
- [ ] Express API trả về data đúng

## 🧪 Test Manual

1. **Mở browser**: http://localhost:4000/admin
2. **Kỳ vọng**: Redirect đến http://localhost:4000/admin/login
3. **Nhập credentials**:
   - Email: `khoahocgiare.info@gmail.com`
   - Password: `Nguyenhuuthanga3@`
4. **Submit form**
5. **Kỳ vọng**: Redirect đến http://localhost:4000/admin
6. **Kiểm tra**: Admin dashboard hiển thị dữ liệu

## 📝 Logs cần kiểm tra

### Next.js Dev Server
```bash
# Khi truy cập /admin (chưa login)
# Kỳ vọng: Middleware log redirect

# Khi login
# Kỳ vọng: NextAuth log success
```

### Express Server
```bash
# Khi Next.js gọi API
# Kỳ vọng: Middleware log authentication success
```

## 🔧 Quick Fix

Nếu vẫn còn lỗi, thử các bước sau:

```bash
# 1. Clean build
cd clone-app
rm -rf .next node_modules/.cache

# 2. Rebuild
npm run build

# 3. Restart server
pkill -f "next dev"
npm run dev

# 4. Test lại
curl -L http://localhost:4000/admin
```
