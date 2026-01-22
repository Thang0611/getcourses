# Test API Routes

## Quick Test Commands

```bash
# Test Backend API directly
curl -X POST https://api.khoahocgiare.info/api/admin/orders/35/resend-email

# Test Frontend API (after restart)
curl -X POST http://localhost:4000/api/admin/orders/35/resend-email

# Restart Next.js
cd /root/project/clone-app
npm run build
npm start
```

## Fix Applied

1. Simplified params handling - always await as Promise
2. Improved error handling with try-catch
3. Added logging for debugging
