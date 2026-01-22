# 🛠️ Dev & Test Kit - Complete Guide

This Dev & Test Kit provides everything you need to **build, run, and test** the entire WebSocket/Redis implementation.

---

## 📦 What's Included

### 1. **One-Click Setup Script** (`dev-start.sh`)
- ✅ Installs dependencies for Server and Client
- ✅ Checks Redis connection
- ✅ Starts both services concurrently
- ✅ Handles port conflicts
- ✅ Provides colored output and status messages

### 2. **Stop Script** (`dev-stop.sh`)
- ✅ Gracefully stops all services
- ✅ Cleans up ports
- ✅ Removes PID files

### 3. **Fake Python Worker Simulator** (`server/scripts/simulate-download.js`)
- ✅ Mimics real Python worker behavior
- ✅ Publishes progress updates to Redis
- ✅ Simulates download from 0% to 100%
- ✅ Interactive mode for custom task/order IDs
- ✅ Real-time progress bar in terminal

### 4. **Build Verification Script** (`build-check.sh`)
- ✅ Runs production build
- ✅ Checks for TypeScript errors
- ✅ Verifies build artifacts
- ✅ Reports build size

### 5. **Testing Guide** (`TESTING_GUIDE.md`)
- ✅ Step-by-step testing instructions
- ✅ Verification checklists
- ✅ Troubleshooting guide
- ✅ Expected flow diagrams

---

## 🚀 Quick Start

### Step 1: Make Scripts Executable

```bash
cd /root/project
chmod +x dev-start.sh dev-stop.sh build-check.sh
```

### Step 2: Start Everything

```bash
./dev-start.sh
```

This will:
- Install dependencies (if needed)
- Check Redis
- Start server on port 3000
- Start client on port 4000

### Step 3: Test WebSocket

In a **new terminal**:

```bash
# Run the simulator
node server/scripts/simulate-download.js 123 456

# Watch progress update in the Admin Dashboard
# Open: http://localhost:4000
```

### Step 4: Stop Everything

Press `Ctrl+C` in the terminal running `dev-start.sh`, or:

```bash
./dev-stop.sh
```

---

## 📋 Scripts Overview

### `dev-start.sh`

**Purpose**: One-command setup and start of the entire development stack.

**Features**:
- Checks prerequisites (Node.js, npm, Redis)
- Installs dependencies automatically
- Handles port conflicts
- Starts services in background
- Provides colored output

**Usage**:
```bash
./dev-start.sh
```

**Output**:
- Server running on http://localhost:3000
- Client running on http://localhost:4000
- Logs in `server/logs/` and `clone-app/logs/`

---

### `dev-stop.sh`

**Purpose**: Gracefully stop all development services.

**Usage**:
```bash
./dev-stop.sh
```

**What it does**:
- Stops server process
- Stops client process
- Kills any processes on ports 3000/4000
- Cleans up PID files

---

### `server/scripts/simulate-download.js`

**Purpose**: Simulates a Python worker downloading a course.

**Features**:
- Publishes to Redis channels (exactly like Python worker)
- Progress updates every 100ms
- Simulates file names, speed, ETA
- Status changes (pending → downloading → completed)
- Interactive mode for custom IDs

**Usage**:
```bash
# Interactive mode
node server/scripts/simulate-download.js

# With IDs
node server/scripts/simulate-download.js 123 456
```

**What it publishes**:
- `task:{taskId}:progress` - Progress updates
- `order:{orderId}:progress` - Order-level progress
- `task:{taskId}:status` - Status changes
- `order:{orderId}:status` - Order status changes

**Output Example**:
```
📊 Progress: [████████████████████████████████████████████████] 100.0% | Conclusion.mp4 | 3.45 MB/s | ETA: 0s
✅ Status: downloading → completed
🎉 Download simulation complete!
```

---

### `build-check.sh`

**Purpose**: Verify production build before deployment.

**What it checks**:
- TypeScript compilation
- Missing dependencies
- Build artifacts creation
- Build size

**Usage**:
```bash
./build-check.sh
```

**Output**:
```
==========================================
  Build Verification Script
==========================================
[INFO] Checking TypeScript compilation...
[✓] TypeScript compilation passed
[✓] Build artifacts created successfully
[INFO] Build size: 45M
==========================================
[✓] Build Verification Complete!
==========================================
```

---

## 🧪 Testing Workflow

### Complete Test Scenario

1. **Start the stack:**
   ```bash
   ./dev-start.sh
   ```

2. **Open Admin Dashboard:**
   - Navigate to http://localhost:4000
   - Open DevTools (F12) → Console tab

3. **Run simulator:**
   ```bash
   node server/scripts/simulate-download.js 123 456
   ```

4. **Verify in Dashboard:**
   - Progress bar updates in real-time
   - Console shows progress events
   - Status changes correctly

5. **Check logs:**
   ```bash
   # Server logs
   tail -f server/logs/server-dev.log

   # Client logs
   tail -f clone-app/logs/client-dev.log
   ```

6. **Stop everything:**
   ```bash
   ./dev-stop.sh
   ```

---

## 📊 Expected Results

### Browser Console (Frontend)
```
[Socket] ✅ Connected to server: abc123
[Socket] ✅ Server confirmed connection: {...}
[Socket] ✅ Subscribed to task:123
[Socket] ✅ Subscription confirmed: { type: 'task', taskId: 123 }
[OrderDetails] 📊 Task progress received: { scope: 'task', id: 123, data: {...} }
```

### Server Logs (Backend)
```
[WebSocket] Client connected { socketId: 'abc123' }
[WebSocket] Client subscribed to task { taskId: 123, room: 'task:123' }
[Progress] Redis message received { channel: 'task:123:progress', ... }
[WebSocket] ✅ Broadcasted to room { room: 'task:123', clientCount: 1, ... }
```

### Simulator Terminal
```
📊 Progress: [████████████████████████████████████████████████] 100.0% | Conclusion.mp4 | 3.45 MB/s | ETA: 0s
✅ Status: downloading → completed
🎉 Download simulation complete!
```

---

## 🐛 Troubleshooting

### Redis Not Running

```bash
# Check Redis
redis-cli ping
# Should return: PONG

# Start Redis
sudo systemctl start redis-server
```

### Port Already in Use

```bash
# Find process
lsof -i :3000
lsof -i :4000

# Kill process
kill -9 <PID>

# Or use stop script
./dev-stop.sh
```

### Dependencies Not Installed

The `dev-start.sh` script installs dependencies automatically, but if you need to install manually:

```bash
# Server
cd server
npm install

# Client
cd clone-app
npm install
```

### Build Errors

Run the build check:

```bash
./build-check.sh
```

Fix any TypeScript errors shown, then rebuild.

---

## 📁 File Structure

```
/root/project/
├── dev-start.sh                    # One-click setup script
├── dev-stop.sh                     # Stop all services
├── build-check.sh                  # Build verification
├── TESTING_GUIDE.md                # Detailed testing guide
├── DEV_TEST_KIT_README.md          # This file
│
├── server/
│   ├── scripts/
│   │   ├── simulate-download.js    # Fake Python worker
│   │   └── debug-websocket.js     # Advanced debugging
│   └── logs/
│       └── server-dev.log         # Server logs
│
└── clone-app/
    └── logs/
        └── client-dev.log          # Client logs
```

---

## 🎯 Success Criteria

The implementation is working correctly if:

- ✅ `./dev-start.sh` starts both services without errors
- ✅ Admin Dashboard loads at http://localhost:4000
- ✅ Simulator publishes messages to Redis
- ✅ Progress updates appear in real-time in the dashboard
- ✅ Browser console shows WebSocket events
- ✅ Server logs show Redis messages and broadcasts
- ✅ No errors in any logs

---

## 📚 Related Documentation

- **`TESTING_GUIDE.md`** - Complete testing instructions
- **`WEBSOCKET_FIX_ANALYSIS.md`** - Technical analysis of fixes
- **`WEBSOCKET_FIX_QUICK_REFERENCE.md`** - Quick troubleshooting

---

## 🎉 Ready to Test!

You now have everything you need to build, run, and test the WebSocket/Redis implementation. Start with:

```bash
./dev-start.sh
```

Then follow the **TESTING_GUIDE.md** for detailed testing steps.

**Happy Testing! 🚀**
