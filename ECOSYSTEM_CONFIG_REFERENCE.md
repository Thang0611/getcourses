# 🔧 Ecosystem Config Reference - Client, Server & Workers

## 📋 Overview

Master `ecosystem.config.js` tại `/root/project/ecosystem.config.js` quản lý **3 services**:

1. **Client** - Frontend Next.js (Port 4000)
2. **Server** - Backend Express API (Port 3000)  
3. **Workers** - Python Redis Workers (Background)

---

## 🎯 Service Configuration

### 1. Client (Frontend)

```javascript
{
  name: 'client',
  script: './node_modules/next/dist/bin/next',
  cwd: '/root/project/clone-app',
  args: 'start -p 4000',
  instances: 1,
  exec_mode: 'fork',
  PORT: 4000
}
```

**Environment Variables:**
- Load từ: `/root/project/clone-app/.env.production`
- Variables: `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`

**Logs:**
- Error: `/root/project/clone-app/logs/error.log`
- Output: `/root/project/clone-app/logs/out.log`

---

### 2. Server (Backend API)

```javascript
{
  name: 'server',
  script: './server.js',
  cwd: '/root/project/server',
  instances: 2,  // Cluster mode - 2 instances for load balancing
  exec_mode: 'cluster',
  PORT: 3000
}
```

**Environment Variables:**
- Load từ: `/root/project/server/.env`
- Tất cả variables từ `.env` được spread vào `env`

**Logs:**
- Error: `/root/project/server/logs/backend-error.log`
- Output: `/root/project/server/logs/backend-out.log`

**Features:**
- Cluster mode với 2 instances
- Auto restart on crash
- Memory limit: 500M
- Graceful shutdown: 5s

---

### 3. Workers (Python Redis)

```javascript
{
  name: 'workers',
  script: 'worker_rq.py',
  interpreter: 'python3',
  cwd: '/root/project/server/udemy_dl',
  instances: 2,  // 2 parallel workers
  exec_mode: 'fork',
  instance_var: 'INSTANCE_ID'
}
```

**Environment Variables:**
- Load từ: `/root/project/server/.env`
- Mỗi instance có `INSTANCE_ID` (0, 1)

**Logs:**
- Error: `/root/project/server/logs/worker-error.log`
- Output: `/root/project/server/logs/worker-out.log`

**Features:**
- 2 parallel workers cho concurrent downloads
- Memory limit: 2G (workers use more memory)
- Graceful shutdown: 30s (time to finish current job)
- Restart delay: 5s
- Min uptime: 30s

---

## 🔄 Auto-load Environment Variables

Config tự động load env vars từ files:

```javascript
// Load client env from .env.production
const clientEnvPath = path.join(__dirname, 'clone-app', '.env.production');
// Parse và load vào clientEnvVars

// Load server env from .env
const serverEnvPath = path.join(__dirname, 'server', '.env');
// Parse và load vào serverEnvVars
```

**Priority:**
1. Env vars từ ecosystem.config.js (inline)
2. Env vars từ .env files (auto-loaded)
3. PM2 env vars (nếu có)

---

## 📊 Service Summary

| Service | Name | Port | Instances | Mode | Memory Limit |
|---------|------|------|-----------|------|--------------|
| Client | `client` | 4000 | 1 | fork | 1G |
| Server | `server` | 3000 | 2 | cluster | 500M |
| Workers | `workers` | - | 2 | fork | 2G |

---

## 🚀 Usage

### Start All:

```bash
cd /root/project
pm2 start ecosystem.config.js --env production
# hoặc
./pm2.sh start
```

### Restart All:

```bash
pm2 restart ecosystem.config.js --update-env
# hoặc
./pm2.sh restart
```

### Restart Service Specific:

```bash
pm2 restart client   # Chỉ client
pm2 restart server   # Chỉ server (cả 2 instances)
pm2 restart workers  # Chỉ workers (cả 2 instances)
# hoặc
./pm2.sh restart client
```

### Stop:

```bash
pm2 stop ecosystem.config.js
# hoặc
./pm2.sh stop
```

---

## 📁 File Structure

```
/root/project/
├── ecosystem.config.js        # Master config (Client + Server + Workers)
├── pm2.sh                     # Management script
│
├── clone-app/                 # Client (Frontend)
│   ├── .env.production        # Client env vars
│   ├── ecosystem.config.js    # Client only (optional)
│   └── logs/
│       ├── error.log
│       └── out.log
│
└── server/                    # Server (Backend + Workers)
    ├── .env                   # Server env vars
    ├── server.js              # Backend API
    ├── ecosystem.config.js    # Server only (optional)
    ├── logs/
    │   ├── backend-error.log
    │   ├── backend-out.log
    │   ├── worker-error.log
    │   └── worker-out.log
    └── udemy_dl/              # Workers
        └── worker_rq.py
```

---

## 🔍 Environment Variables Mapping

### Client (.env.production):
```
NEXTAUTH_URL=https://khoahocgiare.info
NEXTAUTH_SECRET=...
ADMIN_EMAIL=...
ADMIN_PASSWORD_HASH=...
NEXT_PUBLIC_API_URL=https://api.khoahocgiare.info
NEXT_PUBLIC_SOCKET_URL=https://api.khoahocgiare.info
```

### Server (.env):
```
PORT=3000
NODE_ENV=production
CORS_ORIGIN=https://khoahocgiare.info,...
FRONTEND_URL=https://khoahocgiare.info
WEBSOCKET_PATH=/socket.io
# ... other server env vars
```

---

## ⚙️ Configuration Details

### Client Config:
- **Instances:** 1 (Next.js doesn't need cluster mode for single instance)
- **Memory:** 1G max
- **Autorestart:** true
- **Max restarts:** 10
- **Min uptime:** 10s

### Server Config:
- **Instances:** 2 (Cluster mode for load balancing)
- **Memory:** 500M max per instance
- **Autorestart:** true
- **Kill timeout:** 5s (graceful shutdown)
- **Listen timeout:** 3s

### Workers Config:
- **Instances:** 2 (Parallel processing)
- **Memory:** 2G max (workers need more memory)
- **Autorestart:** true
- **Kill timeout:** 30s (time to finish current download)
- **Restart delay:** 5s
- **Min uptime:** 30s (workers should stay up)

---

## 🔧 Troubleshooting

### Check individual service:

```bash
pm2 describe client
pm2 describe server
pm2 describe workers
```

### Check environment variables:

```bash
pm2 env 0    # Client
pm2 env 1    # Server instance 0
pm2 env 2    # Server instance 1
pm2 env 3    # Worker instance 0
pm2 env 4    # Worker instance 1
```

### Check logs:

```bash
# All services
pm2 logs

# Specific service
pm2 logs client
pm2 logs server
pm2 logs workers

# Last 50 lines
pm2 logs --lines 50 --nostream
```

### Monitor:

```bash
pm2 monit  # Interactive monitor dashboard
```

---

## ✅ Verification Checklist

- [ ] `ecosystem.config.js` exists at `/root/project/ecosystem.config.js`
- [ ] Client `.env.production` exists at `/root/project/clone-app/.env.production`
- [ ] Server `.env` exists at `/root/project/server/.env`
- [ ] Client script exists: `/root/project/clone-app/node_modules/next/dist/bin/next`
- [ ] Server script exists: `/root/project/server/server.js`
- [ ] Worker script exists: `/root/project/server/udemy_dl/worker_rq.py`
- [ ] Log directories exist: `clone-app/logs/`, `server/logs/`
- [ ] PM2 can start all: `./pm2.sh start`

---

## 📚 Related Files

- `/root/project/ecosystem.config.js` - Master config
- `/root/project/pm2.sh` - Management script
- `/root/project/PM2_ALL_SERVICES_SETUP.md` - Setup guide
- `/root/project/clone-app/.env.production` - Client env
- `/root/project/server/.env` - Server env

---

## 🎯 Quick Reference

```bash
# Start all
cd /root/project && ./pm2.sh start

# Status
./pm2.sh status

# Logs
./pm2.sh logs-tail

# Restart all
./pm2.sh restart

# Restart specific
./pm2.sh restart client

# Save
./pm2.sh save
```

**Done!** Config đã được setup cho cả 3 services! 🚀
