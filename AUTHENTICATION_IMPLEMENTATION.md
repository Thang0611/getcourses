# Tóm tắt Triển khai Gateway Authentication

## Đã hoàn thành

### 1. Next.js App (Frontend + BFF)

✅ **Cài đặt NextAuth.js v5 (beta)**
- Package: `next-auth@beta`
- Package: `jsonwebtoken` và `@types/jsonwebtoken`

✅ **Cấu hình NextAuth**
- File: `clone-app/lib/auth.config.ts`
- Credentials provider cho Admin login
- JWT strategy với expiration 24h
- Custom callbacks để lưu user info (id, email, role)

✅ **NextAuth API Route**
- File: `clone-app/app/api/auth/[...nextauth]/route.ts`
- Handles authentication requests

✅ **Login Page**
- File: `clone-app/app/admin/login/page.tsx`
- UI với email/password form
- Error handling và loading states

✅ **Route Protection Middleware**
- File: `clone-app/middleware.ts`
- Bảo vệ `/admin/*` routes
- Redirect chưa đăng nhập đến `/admin/login`
- Kiểm tra admin role

✅ **API Client Utilities**
- File: `clone-app/lib/auth-utils.ts` - Helper để lấy JWT token trong API routes
- File: `clone-app/lib/api-admin.ts` - Authenticated API client (optional)

✅ **Cập nhật Admin API Routes**
Tất cả admin API routes đã được cập nhật để gửi JWT token:
- `app/api/admin/orders/route.ts`
- `app/api/admin/stats/route.ts`
- `app/api/admin/orders/[id]/retry-download/route.ts`
- `app/api/admin/orders/[id]/resend-email/route.ts`
- `app/api/admin/orders/[id]/recover/route.ts`
- `app/api/admin/orders/[id]/logs/route.ts`
- `app/api/admin/tasks/[taskId]/logs/raw/route.ts`

✅ **Session Provider**
- File: `clone-app/app/providers.tsx`
- Đã tích hợp vào `app/layout.tsx`

### 2. Express Server (Backend)

✅ **Cài đặt jsonwebtoken**
- Package: `jsonwebtoken`

✅ **Authentication Middleware**
- File: `server/src/middleware/auth.middleware.js`
- `verifyToken`: Kiểm tra và giải mã JWT token
- `verifyAdmin`: Kiểm tra role là 'admin'
- `verifyUser`: Utility cho future user authentication

✅ **Bảo vệ Admin Routes**
- File: `server/src/routes/admin.routes.js`
- Tất cả routes đã được bảo vệ với `verifyToken` + `verifyAdmin`

### 3. Tài liệu

✅ **Hướng dẫn đầy đủ**
- File: `clone-app/AUTH_SETUP.md`
- Hướng dẫn cài đặt, cấu hình, troubleshooting
- Hướng dẫn mở rộng cho user login trong tương lai

## Cần làm tiếp

### 1. Thiết lập Biến môi trường

**Next.js App** (`clone-app/.env.local`):
```env
NEXTAUTH_URL=http://localhost:4000
NEXTAUTH_SECRET=<generate-with-openssl-rand-base64-32>
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your-secure-password
NEXT_PUBLIC_API_URL=http://localhost:3000
```

**Express Server** (`server/.env`):
```env
NEXTAUTH_SECRET=<same-as-nextjs>
```

**Quan trọng:** `NEXTAUTH_SECRET` phải **GIỐNG HỆT** giữa 2 dự án!

### 2. Generate Secret

Chạy lệnh sau để tạo secret:
```bash
openssl rand -base64 32
```

Copy output và đặt vào cả 2 file `.env` với tên `NEXTAUTH_SECRET`.

### 3. Test Authentication

1. Start Next.js app:
   ```bash
   cd clone-app
   npm run dev
   ```

2. Start Express server:
   ```bash
   cd server
   npm run dev
   ```

3. Truy cập `http://localhost:4000/admin`
4. Sẽ được redirect đến `/admin/login`
5. Nhập email/password từ `.env.local`
6. Sau khi đăng nhập, có thể truy cập admin dashboard

## Kiến trúc

```
┌─────────────────┐
│   User Browser  │
└────────┬────────┘
         │
         │ HTTPS Request
         ▼
┌─────────────────────────────────────────┐
│         Next.js App (Frontend)          │
│  ┌───────────────────────────────────┐  │
│  │  NextAuth.js (Gateway Auth)       │  │
│  │  - Credentials Provider           │  │
│  │  - JWT Token Generation           │  │
│  └───────────────────────────────────┘  │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │  Middleware                       │  │
│  │  - Protect /admin/* routes        │  │
│  │  - Check JWT in session           │  │
│  └───────────────────────────────────┘  │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │  Admin API Routes                 │  │
│  │  - /api/admin/*                   │  │
│  │  - Attach JWT to requests         │  │
│  └───────────┬───────────────────────┘  │
└──────────────┼──────────────────────────┘
               │
               │ API Request
               │ Authorization: Bearer <JWT>
               ▼
┌─────────────────────────────────────────┐
│       Express Server (Backend)          │
│  ┌───────────────────────────────────┐  │
│  │  auth.middleware.js               │  │
│  │  - verifyToken (JWT verification) │  │
│  │  - verifyAdmin (role check)       │  │
│  └───────────────────────────────────┘  │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │  Admin Routes                     │  │
│  │  - /api/admin/*                   │  │
│  │  - Protected with middleware      │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
```

## Luồng xác thực

1. **User truy cập `/admin`**
   - Middleware kiểm tra session
   - Nếu chưa đăng nhập → Redirect `/admin/login`

2. **User đăng nhập tại `/admin/login`**
   - NextAuth xác thực với `ADMIN_EMAIL`/`ADMIN_PASSWORD`
   - Tạo JWT token chứa user info (id, email, role)
   - Lưu token trong session cookie
   - Redirect về `/admin`

3. **Next.js gọi API sang Express**
   - API route gọi `getAuthHeader(request)` để lấy JWT
   - Gửi request với header: `Authorization: Bearer <JWT>`

4. **Express xác thực request**
   - `verifyToken` middleware giải mã JWT
   - Kiểm tra secret match với `NEXTAUTH_SECRET`
   - `verifyAdmin` middleware kiểm tra role = 'admin'
   - Attach user info vào `req.user`
   - Tiếp tục xử lý request

## Mở rộng cho User Login (Future)

Hệ thống đã được thiết kế để dễ dàng mở rộng:

1. **Thêm User Provider** trong `auth.config.ts`
2. **Tạo User Model** trong database
3. **Cập nhật validation** để query database
4. **Sử dụng `verifyUser` middleware** cho user routes

Chi tiết trong `clone-app/AUTH_SETUP.md`.

## Security Best Practices

✅ JWT tokens với expiration (24h)
✅ Secret shared giữa Next.js và Express
✅ Route protection middleware
✅ Admin role verification
✅ HTTPS trong production (recommended)
✅ Secure password storage (recommended: bcrypt + database)

## Files Changed/Created

### Next.js App
- `clone-app/lib/auth.config.ts` (NEW)
- `clone-app/lib/auth.ts` (NEW)
- `clone-app/lib/auth-utils.ts` (NEW)
- `clone-app/lib/api-admin.ts` (NEW)
- `clone-app/app/api/auth/[...nextauth]/route.ts` (NEW)
- `clone-app/app/admin/login/page.tsx` (NEW)
- `clone-app/app/providers.tsx` (NEW)
- `clone-app/middleware.ts` (NEW)
- `clone-app/types/auth.d.ts` (NEW)
- `clone-app/app/layout.tsx` (UPDATED)
- `clone-app/app/api/admin/**/*.ts` (UPDATED - all admin routes)
- `clone-app/package.json` (UPDATED - dependencies)

### Express Server
- `server/src/middleware/auth.middleware.js` (NEW)
- `server/src/routes/admin.routes.js` (UPDATED)
- `server/package.json` (UPDATED - dependencies)

### Documentation
- `clone-app/AUTH_SETUP.md` (NEW)
- `AUTHENTICATION_IMPLEMENTATION.md` (NEW - this file)
