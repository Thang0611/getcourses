# 🚀 Production Quick Reference

## 🌐 URLs

| Service | URL | Port |
|---------|-----|------|
| Frontend | https://khoahocgiare.info | 4000 |
| Backend API | https://api.khoahocgiare.info | 3000 |
| WebSocket | wss://api.khoahocgiare.info/socket.io | 3000 |

## 📋 Lệnh Thường Dùng

### PM2 Management
```bash
# Xem trạng thái
pm2 status

# Xem logs
pm2 logs
pm2 logs backend
pm2 logs client-nextjs

# Restart services
pm2 restart all --update-env
pm2 restart backend
pm2 restart client-nextjs

# Stop services
pm2 stop all
pm2 stop backend

# Delete services
pm2 delete all
```

### Deploy & Update

```bash
# Full redeploy
cd /root/project/clone-app
npm run build
pm2 restart all --update-env
pm2 save

# Update backend only
cd /root/project/server
pm2 restart backend

# Update frontend only
cd /root/project/clone-app
npm run build
pm2 restart client-nextjs
```

### Check Services

```bash
# Check ports
netstat -tlnp | grep -E ":(3000|4000)"

# Check WebSocket
pm2 logs backend | grep WebSocket

# Check CORS
pm2 logs backend | grep CORS

# Check memory
pm2 monit
```

## 🔧 Configuration Files

### Frontend
- `/root/project/clone-app/.env.production`
- `/root/project/clone-app/.env.local`
- `/root/project/clone-app/ecosystem.config.js`

### Backend
- `/root/project/server/.env`
- `/root/project/server/server.js`
- `/root/project/server/src/websocket/progress.server.js`

## ⚡ Quick Tests

### Test Backend
```bash
curl https://api.khoahocgiare.info/
```

### Test API
```bash
curl -X POST https://api.khoahocgiare.info/api/v1/get-course-info \
  -H "Content-Type: application/json" \
  -d '{"urls":["https://www.udemy.com/course/python-programming/"]}'
```

### Test Frontend
```bash
curl -I https://khoahocgiare.info/
```

## 🔥 Emergency Commands

### Restart Everything
```bash
pm2 restart all --update-env && pm2 logs
```

### Kill & Restart
```bash
pm2 delete all
cd /root/project/server
pm2 start ecosystem.config.js
```

### Check if Running
```bash
pm2 status | grep -E "online|stopped"
```

### View Full Logs
```bash
pm2 logs --lines 100
```

## 📊 Current Configuration

```bash
# Backend runs on port 3000
# Frontend runs on port 4000
# WebSocket enabled on backend
# CORS allows: khoahocgiare.info and variants
# NODE_ENV: production
```

## 🎯 Debug Page

Access debug page: `https://khoahocgiare.info/debug`

Test API connection directly from browser.

---

**Cập nhật**: 2026-01-14
