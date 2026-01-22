# Fix Internal Server Error - Next.js API Routes

## Vấn đề
Next.js API routes trả về "Internal Server Error" cho `/api/admin/orders/[id]/resend-email` và `/api/admin/orders/[id]/retry-download`

## Nguyên nhân có thể
1. Next.js server đang chạy code cũ (chưa rebuild/restart)
2. Lỗi khi parse params Promise trong Next.js 16
3. Lỗi khi fetch đến backend API (HTTPS/SSL issues)

## Đã fix
1. ✅ Simplified params handling - luôn await như Promise
2. ✅ Improved error handling
3. ✅ Removed AbortSignal.timeout (không tương thích)
4. ✅ Added better error messages

## Cần làm để fix hoàn toàn

### Bước 1: Stop Next.js hiện tại
```bash
ps aux | grep "next-server" | grep -v grep | awk '{print $2}' | xargs kill -9
# Hoặc nếu dùng PM2:
pm2 stop next
pm2 delete next
```

### Bước 2: Rebuild và start lại
```bash
cd /root/project/clone-app
npm run build
npm start
# Hoặc nếu dùng PM2:
pm2 start npm --name "next" -- start
```

### Bước 3: Test
```bash
# Test backend (phải work)
curl -X POST https://api.khoahocgiare.info/api/admin/orders/35/resend-email

# Test frontend (sau khi restart)
curl -X POST http://localhost:4000/api/admin/orders/35/resend-email

# Test route test mới
curl http://localhost:4000/api/admin/test
```

## Files đã thay đổi
- `clone-app/app/api/admin/orders/[id]/resend-email/route.ts`
- `clone-app/app/api/admin/orders/[id]/retry-download/route.ts`

## Notes
- Backend API hoạt động tốt (đã test)
- Vấn đề chỉ ở Next.js frontend proxy
- Cần rebuild và restart Next.js để load code mới
