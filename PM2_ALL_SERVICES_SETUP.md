# 🚀 PM2 Setup cho Tất Cả Services

## 📋 Services được quản lý

1. **Client** - Frontend (Next.js) - Port 4000
2. **Server** - Backend API (Express) - Port 3000  
3. **Workers** - Python Redis Workers - Background processing

---

## 🎯 Quick Start

### Start tất cả services:

```bash
cd /root/project
./pm2.sh start
```

### Restart tất cả:

```bash
./pm2.sh restart
```

### Restart service cụ thể:

```bash
./pm2.sh restart client   # Chỉ frontend
./pm2.sh restart server   # Chỉ backend
./pm2.sh restart workers  # Chỉ workers
```

### Status:

```bash
./pm2.sh status
```

### Logs:

```bash
./pm2.sh logs             # All services (real-time)
./pm2.sh logs client      # Only client
./pm2.sh logs server      # Only server
./pm2.sh logs workers     # Only workers
./pm2.sh logs-tail        # Last 50 lines (all)
```

---

## 📁 File Structure

```
/root/project/
├── ecosystem.config.js    # Master config (Client + Server + Workers)
├── pm2.sh                 # Management script
├── clone-app/             # Client (Frontend)
│   └── .env.production
└── server/                # Server (Backend + Workers)
    ├── .env
    └── udemy_dl/          # Workers
```

---

## 🔧 Setup Auto-Start

### 1. Save processes:

```bash
cd /root/project
./pm2.sh start
./pm2.sh save
```

### 2. Setup startup:

```bash
./pm2.sh setup
# Copy và chạy lệnh được output (với sudo)
```

### 3. Verify:

```bash
systemctl is-enabled pm2-root.service
# Output: enabled ✅
```

---

## 🎯 Common Commands

### Management:

```bash
# Start
./pm2.sh start              # All
./pm2.sh start client       # Only client
./pm2.sh start server       # Only server
./pm2.sh start workers      # Only workers

# Restart
./pm2.sh restart            # All (--update-env)
./pm2.sh restart client     # Only client

# Stop
./pm2.sh stop               # All
./pm2.sh stop server        # Only server

# Status
./pm2.sh status             # Show all services
```

### Logs:

```bash
# Real-time (Ctrl+C to exit)
./pm2.sh logs               # All
./pm2.sh logs client        # Client only

# Last 50 lines
./pm2.sh logs-tail          # All
./pm2.sh logs-tail server   # Server only
```

### Other:

```bash
./pm2.sh save               # Save process list
./pm2.sh delete             # Delete all
./pm2.sh delete client      # Delete client only
```

---

## 🔄 Workflow sau khi deploy

### Deploy code mới:

```bash
cd /root/project

# 1. Build client (nếu có thay đổi frontend)
cd clone-app
npm run build
cd ..

# 2. Restart services
./pm2.sh restart

# 3. Check logs
./pm2.sh logs-tail
```

### Update environment variables:

```bash
# 1. Edit .env files
nano clone-app/.env.production   # Client env
nano server/.env                 # Server env

# 2. Restart (tự động load env mới)
./pm2.sh restart

# 3. Verify
./pm2.sh logs-tail | grep -E "AUTH CONFIG|Server|Worker"
```

### Restart service cụ thể:

```bash
# Chỉ restart client sau khi build
./pm2.sh restart client

# Chỉ restart server sau khi update API
./pm2.sh restart server

# Chỉ restart workers sau khi update Python code
./pm2.sh restart workers
```

---

## 📊 Service Details

### Client (Frontend):
- **Name:** `client`
- **Script:** Next.js (`next start`)
- **Port:** 4000
- **Instances:** 1
- **Logs:** `/root/project/clone-app/logs/`

### Server (Backend):
- **Name:** `server`
- **Script:** `server.js`
- **Port:** 3000
- **Instances:** 2 (cluster mode)
- **Logs:** `/root/project/server/logs/`

### Workers:
- **Name:** `workers`
- **Script:** `worker_rq.py` (Python)
- **Instances:** 2 (fork mode)
- **Logs:** `/root/project/server/logs/`

---

## 🔍 Troubleshooting

### Check individual service:

```bash
pm2 describe client
pm2 describe server
pm2 describe workers
```

### Check environment variables:

```bash
pm2 env 0  # Client
pm2 env 1  # Server (instance 0)
pm2 env 2  # Server (instance 1)
pm2 env 3  # Worker (instance 0)
```

### Restart specific instance:

```bash
pm2 restart server-0      # Server instance 0
pm2 restart server-1      # Server instance 1
pm2 restart workers-0     # Worker instance 0
```

### Monitor:

```bash
pm2 monit                 # Interactive monitor
```

---

## ✅ Verification

### Check all services running:

```bash
./pm2.sh status
```

**Expected output:**
```
┌────┬──────────┬─────────┬─────────┬──────────┬────────┬──────┬───────────┐
│ id │ name     │ mode    │ pid     │ uptime   │ ↺      │ status│ cpu       │
├────┼──────────┼─────────┼─────────┼──────────┼────────┼──────┼───────────┤
│ 0  │ client   │ fork    │ 12345   │ 2m       │ 0      │ online│ 0%        │
│ 1  │ server-0 │ cluster │ 12346   │ 2m       │ 0      │ online│ 0%        │
│ 2  │ server-1 │ cluster │ 12347   │ 2m       │ 0      │ online│ 0%        │
│ 3  │ workers-0│ fork    │ 12348   │ 2m       │ 0      │ online│ 0%        │
│ 4  │ workers-1│ fork    │ 12349   │ 2m       │ 0      │ online│ 0%        │
└────┴──────────┴─────────┴─────────┴──────────┴────────┴──────┴───────────┘
```

### Test endpoints:

```bash
# Client
curl http://localhost:4000

# Server
curl http://localhost:3000/health

# Check logs
./pm2.sh logs-tail
```

---

## 🎯 Summary

### Master Ecosystem:
- ✅ **File:** `/root/project/ecosystem.config.js`
- ✅ **Manages:** Client + Server + Workers
- ✅ **Auto-start:** Enabled (systemd)

### Quick Script:
- ✅ **File:** `/root/project/pm2.sh`
- ✅ **Commands:** start, restart, stop, status, logs, save
- ✅ **Services:** all, client, server, workers

### One Command to Rule Them All:

```bash
cd /root/project
./pm2.sh restart    # Restart tất cả
```

---

## 📚 Next Steps

1. ✅ Start all: `./pm2.sh start`
2. ✅ Setup auto-start: `./pm2.sh setup`
3. ✅ Verify: `./pm2.sh status`
4. ✅ Test: Check logs và endpoints

**Done!** Tất cả services sẽ tự động start khi server boot! 🚀
