# ⚡ Quick Start - Development Mode

## 🚀 Chạy Development Nhanh (Không Ảnh Hưởng Production)

### Cách 1: Sử dụng Script (Khuyên Dùng)

```bash
cd /root/project
./dev-start-safe.sh
```

Script này sẽ:
- ✅ Chạy Backend Dev trên port **3001**
- ✅ Chạy Frontend Dev trên port **4001**
- ✅ Production vẫn chạy bình thường (ports 3000, 4000)

**Dừng Development:**
```bash
./dev-stop-safe.sh
```

### Cách 2: Chạy Thủ Công

**Terminal 1 - Backend:**
```bash
cd /root/project/server
PORT=3001 NODE_ENV=development npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd /root/project/clone-app
NEXT_PUBLIC_API_URL=http://localhost:3001 \
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001 \
npm run dev -- -p 4001
```

## 📍 URLs

| Service | Development | Production |
|---------|-------------|------------|
| Backend | http://localhost:3001 | http://localhost:3000 |
| Frontend | http://localhost:4001 | http://localhost:4000 |

## ✅ Workflow

1. **Phát triển tính năng** → Test trên http://localhost:4001
2. **Test xong** → Build production: `cd clone-app && npm run build`
3. **Deploy** → `pm2 restart all --update-env`

## 🔍 Kiểm Tra

```bash
# Xem production status
pm2 status

# Xem development logs
tail -f /root/project/server/logs/server-dev.log
tail -f /root/project/clone-app/logs/client-dev.log
```

---

Xem chi tiết: `HUONG_DAN_PHAT_TRIEN.md`
