# 🧪 Testing Guide - WebSocket/Redis Implementation

This guide walks you through testing the entire WebSocket/Redis implementation to verify that progress updates are working correctly.

---

## 📋 Prerequisites

Before starting, ensure you have:

- ✅ Node.js installed (v18+)
- ✅ npm installed
- ✅ Redis server running
- ✅ All dependencies installed (run `./dev-start.sh` first)

---

## 🚀 Quick Start

### Step 1: Start the Development Stack

Run the one-click setup script:

```bash
cd /root/project
chmod +x dev-start.sh
./dev-start.sh
```

This will:
- Install dependencies for both server and client
- Check Redis connection
- Start the server on port 3000
- Start the client on port 4000

**Expected Output:**
```
==========================================
  Dev & Test Kit - One-Click Setup
==========================================
[INFO] Checking prerequisites...
[✓] Node.js v20.x.x
[✓] npm 10.x.x
[INFO] Checking Redis connection...
[✓] Redis is running and accessible
[INFO] Installing dependencies...
[✓] Server dependencies installed
[✓] Client dependencies installed
[INFO] Starting services...
[✓] Server started (PID: xxxxx)
[✓] Client started (PID: xxxxx)
==========================================
[✓] Setup Complete!
==========================================
```

### Step 2: Verify Services Are Running

Open your browser and navigate to:

- **Frontend (Admin Dashboard)**: http://localhost:4000
- **Backend API**: http://localhost:3000

You should see:
- Frontend loads without errors
- Backend returns `{"status":"ok","message":"Server is running"}`

### Step 3: Open Browser DevTools

1. Open the Admin Dashboard in your browser
2. Press `F12` to open DevTools
3. Go to the **Console** tab
4. Look for WebSocket connection messages:

```
[Socket] ✅ Connected to server: abc123
[Socket] ✅ Server confirmed connection: {...}
```

---

## 🎯 Testing WebSocket Progress Updates

### Method 1: Using the Simulator Script (Recommended)

The simulator script mimics a Python worker downloading a course and publishing progress updates.

#### Step 1: Run the Simulator

In a **new terminal window**, run:

```bash
cd /root/project
node server/scripts/simulate-download.js
```

#### Step 2: Enter Task/Order IDs

The script will prompt you:

```
Interactive Mode
Enter Task ID (default: 123): 123
Enter Order ID (default: 456): 456
```

Or provide them directly:

```bash
node server/scripts/simulate-download.js 123 456
```

#### Step 3: Watch the Progress

The simulator will:
- Publish progress updates every 100ms
- Show a progress bar in the terminal
- Increment from 0% to 100%
- Publish status changes (pending → downloading → completed)

**Terminal Output:**
```
📊 Progress: [████████████████████████████████████████████████] 100.0% | Conclusion.mp4 | 3.45 MB/s | ETA: 0s
✅ Status: downloading → completed
🎉 Download simulation complete!
```

#### Step 4: Verify in Browser

While the simulator is running:

1. **Open the Admin Dashboard** in your browser
2. **Open an order** that has task ID 123 (or the ID you used)
3. **Watch the progress bar** update in real-time
4. **Check the browser console** for progress events:

```
[Socket] ✅ Subscribed to task:123
[Socket] ✅ Subscription confirmed: { type: 'task', taskId: 123 }
[OrderDetails] 📊 Task progress received: { scope: 'task', id: 123, data: {...} }
```

---

## 🔍 Verification Checklist

### ✅ Frontend Verification

- [ ] Browser console shows: `[Socket] ✅ Connected to server`
- [ ] Browser console shows: `[Socket] ✅ Subscribed to task:XXX`
- [ ] Browser console shows: `[Socket] ✅ Subscription confirmed`
- [ ] Browser console shows: `[OrderDetails] 📊 Task progress received`
- [ ] Progress bar updates in real-time
- [ ] Current file name updates
- [ ] Download speed displays
- [ ] Status changes from "downloading" to "completed"

### ✅ Backend Verification

Check server logs (`tail -f server/logs/server-dev.log`):

- [ ] `[WebSocket] Client connected`
- [ ] `[WebSocket] Client subscribed to task`
- [ ] `[Progress] Redis message received`
- [ ] `[WebSocket] ✅ Broadcasted to room` (with clientCount > 0)

### ✅ Redis Verification

In a new terminal, monitor Redis:

```bash
redis-cli MONITOR | grep "task:"
```

You should see:
```
PUBLISH "task:123:progress" "{...}"
PUBLISH "order:456:progress" "{...}"
PUBLISH "task:123:status" "{...}"
```

---

## 🐛 Troubleshooting

### Issue: "Redis is not running"

**Solution:**
```bash
# Check if Redis is running
redis-cli ping
# Should return: PONG

# If not running, start it:
sudo systemctl start redis-server
# Or:
redis-server --daemonize yes
```

### Issue: "Port 3000/4000 already in use"

**Solution:**
```bash
# Find process using port
lsof -i :3000
lsof -i :4000

# Kill the process
kill -9 <PID>

# Or use the stop script
./dev-stop.sh
```

### Issue: "No progress received in browser"

**Checklist:**
1. ✅ Is Redis running? (`redis-cli ping`)
2. ✅ Is the simulator running? (Check terminal)
3. ✅ Is the frontend subscribed? (Check browser console for "Subscribed to task")
4. ✅ Are there clients in the room? (Check backend logs for "Broadcasted to room")
5. ✅ Is the task ID matching? (Simulator task ID must match the task ID in the dashboard)

### Issue: "TypeScript errors in build"

**Solution:**
```bash
# Run build check
./build-check.sh

# Fix any TypeScript errors shown
# Then rebuild
cd clone-app
npm run build
```

---

## 📊 Expected Flow

```
1. Simulator Script
   ↓ Publishes to Redis
   task:123:progress → {"taskId": 123, "percent": 50, ...}

2. Redis Pub/Sub
   ↓ Triggers pmessage event
   Node.js subscriber receives message

3. Node.js Bridge
   ↓ Parses channel → room: "task:123"
   Checks for clients in room

4. Socket.io Broadcast
   ↓ Emits to room
   io.to("task:123").emit("progress", {...})

5. Frontend Client
   ↓ Receives "progress" event
   Updates UI with progress data
```

---

## 🎬 Complete Test Scenario

### Full End-to-End Test

1. **Start the stack:**
   ```bash
   ./dev-start.sh
   ```

2. **Open Admin Dashboard:**
   - Navigate to http://localhost:4000
   - Open browser DevTools (F12)
   - Go to Console tab

3. **Run simulator:**
   ```bash
   node server/scripts/simulate-download.js 123 456
   ```

4. **In the Dashboard:**
   - Navigate to an order with task ID 123
   - Watch the progress bar update in real-time
   - Verify console shows progress events

5. **Check logs:**
   ```bash
   # Server logs
   tail -f server/logs/server-dev.log | grep -E "WebSocket|Progress|Broadcasted"
   
   # Client logs
   tail -f clone-app/logs/client-dev.log
   ```

6. **Verify completion:**
   - Progress reaches 100%
   - Status changes to "completed"
   - All events logged in console

---

## 📝 Additional Testing

### Test Auto-Resubscribe on Reconnection

1. Start the stack and simulator
2. Verify progress is updating
3. **Disconnect the WebSocket** (close browser tab or stop server)
4. **Reconnect** (reopen browser or restart server)
5. **Verify** that subscriptions are automatically restored
6. **Verify** that progress continues to update

### Test Multiple Tasks

Run multiple simulators simultaneously:

```bash
# Terminal 1
node server/scripts/simulate-download.js 123 456

# Terminal 2
node server/scripts/simulate-download.js 124 456

# Terminal 3
node server/scripts/simulate-download.js 125 456
```

Verify that all tasks update independently in the dashboard.

---

## ✅ Success Criteria

The WebSocket implementation is working correctly if:

- ✅ Frontend connects to WebSocket server
- ✅ Frontend subscribes to tasks/orders
- ✅ Progress updates appear in real-time (no delay > 1 second)
- ✅ Status changes are reflected immediately
- ✅ Auto-resubscribe works after reconnection
- ✅ Multiple tasks can be tracked simultaneously
- ✅ No errors in browser console
- ✅ No errors in server logs

---

## 📚 Related Documentation

- `WEBSOCKET_FIX_ANALYSIS.md` - Detailed analysis of fixes
- `WEBSOCKET_FIX_QUICK_REFERENCE.md` - Quick troubleshooting guide
- `server/scripts/debug-websocket.js` - Advanced debugging script

---

**Happy Testing! 🎉**
