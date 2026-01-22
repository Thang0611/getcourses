# 🔍 Logging System Audit & Refactoring Plan

**Date:** 2026-01-15  
**Status:** Analysis Complete - Ready for Implementation

---

## 📊 **1. CURRENT STATE ANALYSIS**

### **1.1 Logging Systems Identified**

Your codebase currently uses **FOUR separate logging systems** that operate independently:

#### **A. Console Logger (`server/src/utils/logger.util.js`)**
- **Purpose:** Colored console output for development/debugging
- **Storage:** stdout/stderr only (no persistence)
- **Format:** ANSI-colored text with timestamps
- **Usage:** 305+ instances across 43 files
- **Issues:**
  - ❌ No file persistence (lost on process restart)
  - ❌ No structured format (hard to parse)
  - ❌ Production logs go to PM2 log files (backend-out.log, worker-out.log) but not structured

#### **B. Audit Service (`server/src/services/audit.service.js`)**
- **Purpose:** Persistent business event tracking (Orders, Payments, Downloads)
- **Storage:** MySQL `order_audit_logs` table
- **Format:** Structured database records with JSON `details` field
- **Categories:** payment, enrollment, download, notification, system
- **Issues:**
  - ✅ Good structure, but...
  - ❌ Only logs "critical events" (not all debug info)
  - ❌ Missing download progress details (only milestones)
  - ❌ No file-level granularity for downloads

#### **C. Lifecycle Logger (`server/src/services/lifecycleLogger.service.js`)**
- **Purpose:** Business lifecycle events (Order Created, Enrollment, Download, Upload, Email)
- **Storage:** Winston daily-rotated files (`logs/lifecycle-YYYY-MM-DD.log`)
- **Format:** Winston JSON with timestamps
- **Issues:**
  - ✅ Good rotation and structure
  - ❌ Separate from audit logs (duplication risk)
  - ❌ Not easily queryable (file-based, not database)
  - ❌ Missing task-level granularity

#### **D. Task Logger (`server/src/services/taskLogger.service.js`)**
- **Purpose:** Per-task temporary logs for download progress
- **Storage:** `logs/tasks/task-{taskId}.log` files
- **Format:** Plain text with timestamps
- **Issues:**
  - ⚠️ **RACE CONDITION:** Uses `fs.appendFileSync()` - multiple Python processes could write simultaneously
  - ❌ No structured format (hard to parse progress percentages)
  - ❌ Temporary files (deleted after 7 days)
  - ❌ Python worker writes to separate timestamped files, not task-specific files
  - ❌ No centralized aggregation

### **1.2 Python Worker Logging**

**Location:** `server/udemy_dl/main.py` (lines 352-374)

```python
# Creates timestamped log files: logs/YYYY-MM-DD-HH-MM-SS.log
LOG_FILE_PATH = os.path.join(os.getcwd(), "logs", f"{time.strftime('%Y-%m-%d-%I-%M-%S')}.log")
file_handler = logging.FileHandler(LOG_FILE_PATH)
```

**Issues:**
- ❌ **No task correlation:** Logs go to timestamped files, not task-specific files
- ❌ **Race conditions:** Multiple workers could create conflicting log files
- ❌ **No structured format:** Plain text, hard to parse
- ❌ **Not integrated:** Python logs are completely separate from Node.js logs

### **1.3 Data Flow Analysis**

```
┌─────────────────────────────────────────────────────────────┐
│                    LOGGING DATA FLOW                        │
└─────────────────────────────────────────────────────────────┘

Order Creation:
  └─> Logger.info() ──────────────> Console (PM2 logs)
  └─> lifecycleLogger.logOrderCreated() ──> logs/lifecycle-*.log
  └─> auditService.logEvent() ────> order_audit_logs (DB)

Payment Received:
  └─> Logger.info() ──────────────> Console
  └─> auditService.logPayment() ──> order_audit_logs (DB)
  └─> lifecycleLogger.logPaymentReceived() ──> logs/lifecycle-*.log

Download Progress (Python Worker):
  └─> Python logging ────────────> logs/YYYY-MM-DD-HH-MM-SS.log (❌ No task ID!)
  └─> progress_emitter.py ────────> Redis Pub/Sub (✅ Real-time)
  └─> taskLogger.writeTaskLog() ──> logs/tasks/task-{id}.log (⚠️ Race condition)

Download Complete:
  └─> auditService.logDownload() ─> order_audit_logs (DB)
  └─> lifecycleLogger.logDownloadSuccess() ──> logs/lifecycle-*.log
```

### **1.4 Identified Bugs & Bottlenecks**

#### **🔴 Critical Issues:**

1. **Race Condition in Task Logs**
   - **Location:** `server/src/services/taskLogger.service.js:38`
   - **Problem:** `fs.appendFileSync()` is synchronous but not atomic across processes
   - **Impact:** Multiple Python workers writing to same `task-{id}.log` can cause corruption
   - **Evidence:** No file locking mechanism

2. **Python Logs Not Task-Specific**
   - **Location:** `server/udemy_dl/constants.py:128`
   - **Problem:** Python creates timestamped files, not task-specific files
   - **Impact:** Cannot correlate Python logs with specific tasks
   - **Evidence:** `LOG_FILE_PATH = logs/YYYY-MM-DD-HH-MM-SS.log` (no task ID)

3. **Inconsistent Log Formats**
   - **Problem:** 4 different formats (console text, Winston JSON, DB records, plain text)
   - **Impact:** Hard to aggregate, parse, or display in Admin Dashboard
   - **Evidence:** Each system uses different structure

4. **Missing Error Stack Traces**
   - **Problem:** Some error logs don't include full stack traces
   - **Impact:** Hard to debug production issues
   - **Evidence:** `Logger.error()` only shows stack in development mode

5. **No Centralized Log Aggregation**
   - **Problem:** Logs scattered across console, files, database
   - **Impact:** Admin Dashboard can't show unified view
   - **Evidence:** API endpoint only returns audit logs, not task logs or lifecycle logs

#### **🟡 Medium Issues:**

6. **Task Logs Deleted After 7 Days**
   - **Problem:** `taskLogger.cleanupOldLogs()` deletes logs after 7 days
   - **Impact:** Historical debugging becomes impossible
   - **Evidence:** Line 156 in `taskLogger.service.js`

7. **No Log Level Filtering in Production**
   - **Problem:** All logs go to PM2 files regardless of level
   - **Impact:** Log files grow large, hard to find errors
   - **Evidence:** No environment-based filtering

8. **Duplicate Logging**
   - **Problem:** Same events logged to both `lifecycleLogger` and `auditService`
   - **Impact:** Redundancy, potential inconsistency
   - **Evidence:** Both services log order creation, enrollment, downloads

---

## 📋 **2. CURRENT SYSTEM EXPLANATION**

### **How It Works Now:**

1. **App Lifecycle Logs (Orders, Payments):**
   - Events like "Order Created", "Payment Received" are logged to:
     - **Database:** `order_audit_logs` table (via `auditService`)
     - **Files:** `logs/lifecycle-YYYY-MM-DD.log` (via `lifecycleLogger`)
     - **Console:** Colored output (via `Logger`)
   - **Format:** Structured JSON in DB, Winston format in files

2. **Debug/Worker Logs (Download Progress):**
   - Download progress is tracked via:
     - **Real-time:** Redis Pub/Sub (via `progress_emitter.py`) → WebSocket → Frontend
     - **Files:** `logs/tasks/task-{taskId}.log` (via `taskLogger.writeTaskLog()`)
     - **Python:** `logs/YYYY-MM-DD-HH-MM-SS.log` (separate, not task-specific)
   - **Format:** Plain text with timestamps

3. **Admin Dashboard Display:**
   - Currently only shows **audit logs** from database
   - API: `GET /api/admin/orders/:id/logs` → Returns `order_audit_logs` records
   - **Missing:** Task-level progress logs, Python worker logs, lifecycle file logs

### **Why Logs Are Hard to Track:**

1. **Scattered Storage:** Logs in 4 different places (console, files, DB, Redis)
2. **No Correlation:** Python logs have no task ID, hard to match with orders
3. **Race Conditions:** Multiple processes writing to same files
4. **Inconsistent Formats:** Can't easily parse or aggregate
5. **Missing Aggregation:** No unified API to get all logs for an order

---

## 🎯 **3. PROPOSED OPTIMIZATION PLAN**

### **3.1 Architecture Overview**

```
┌─────────────────────────────────────────────────────────────┐
│              UNIFIED LOGGING ARCHITECTURE                    │
└─────────────────────────────────────────────────────────────┘

┌──────────────┐
│  Node.js     │
│  Services    │───┐
└──────────────┘   │
                   ├──> ┌─────────────────────┐
┌──────────────┐   │    │  Unified Logger     │
│  Python      │───┘    │  (Structured JSON)  │
│  Workers     │        └─────────────────────┘
└──────────────┘                │
                                 ├──> Database (order_audit_logs)
                                 ├──> File (logs/app-YYYY-MM-DD.log)
                                 └──> Redis (real-time progress)
```

### **3.2 Separation Strategy**

#### **A. App Lifecycle Logs (Orders, Payments, Enrollment)**
- **Storage:** Database (`order_audit_logs`) + File backup (`logs/lifecycle-*.log`)
- **Format:** Structured JSON with consistent schema
- **Retention:** Database (permanent), Files (30 days)
- **API:** `GET /api/admin/orders/:id/logs` (already exists, enhance it)

#### **B. Debug/Worker Logs (Download Progress, Task Details)**
- **Storage:** Database (`task_logs` NEW TABLE) + File backup (`logs/tasks/task-{id}.log`)
- **Format:** Structured JSON with task_id, order_id, progress, status
- **Retention:** Database (90 days), Files (30 days)
- **API:** `GET /api/admin/tasks/:id/logs` (NEW)

### **3.3 Implementation Plan**

#### **Phase 1: Create Unified Logger Service** ✅

**File:** `server/src/services/unifiedLogger.service.js`

**Features:**
- Single entry point for all logging
- Structured JSON format (consistent across all systems)
- Automatic correlation (order_id, task_id, source)
- Thread-safe file writing (use async with locks)
- Error stack trace capture

**Structure:**
```javascript
{
  timestamp: "2026-01-15T10:30:45.123Z",
  level: "info|error|warn|debug",
  category: "order|payment|enrollment|download|system",
  source: "node_worker|python_worker|webhook_handler",
  orderId: 123,
  taskId: 456,
  message: "Download started",
  details: { ... },
  stack: "...", // if error
  metadata: { ipAddress, userAgent, ... }
}
```

#### **Phase 2: Create Task Logs Database Table** ✅

**File:** `server/scripts/migrations/create_task_logs.sql`

**Schema:**
```sql
CREATE TABLE task_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  task_id INT UNSIGNED NOT NULL,
  order_id INT UNSIGNED NOT NULL,
  level ENUM('debug', 'info', 'warn', 'error', 'critical'),
  message TEXT NOT NULL,
  details JSON NULL,
  progress_percent DECIMAL(5,2) NULL,
  current_file VARCHAR(500) NULL,
  source VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_task_id (task_id),
  INDEX idx_order_id (order_id),
  INDEX idx_created_at (created_at),
  INDEX idx_level (level)
);
```

**Benefits:**
- Queryable by task_id, order_id, level
- Structured format (JSON details)
- No race conditions (database handles concurrency)
- Can aggregate for Admin Dashboard

#### **Phase 3: Fix Python Worker Logging** ✅

**Files:**
- `server/udemy_dl/worker_rq.py`
- `server/udemy_dl/main.py`
- `server/udemy_dl/constants.py`

**Changes:**
1. Pass `task_id` to Python worker
2. Create task-specific log file: `logs/tasks/task-{taskId}.log`
3. Use structured JSON format (not plain text)
4. Send logs to Node.js API endpoint for database storage
5. Remove timestamped log files

**Python Log Format:**
```json
{
  "timestamp": "2026-01-15T10:30:45.123Z",
  "level": "info",
  "taskId": 456,
  "orderId": 123,
  "message": "Downloading lecture 5/20",
  "progress": 25.5,
  "currentFile": "lecture-5.mp4",
  "details": { ... }
}
```

#### **Phase 4: Enhance Admin Dashboard API** ✅

**File:** `server/src/controllers/admin.controller.js`

**New Endpoints:**
1. `GET /api/admin/orders/:id/logs` (enhance existing)
   - Returns: audit logs + task logs + lifecycle logs (unified)
   - Query params: `severity`, `category`, `source`, `limit`

2. `GET /api/admin/tasks/:id/logs` (NEW)
   - Returns: All logs for a specific task
   - Includes: progress updates, errors, status changes

3. `GET /api/admin/orders/:id/logs/stream` (NEW - WebSocket)
   - Real-time log streaming for active orders

**Response Format:**
```json
{
  "success": true,
  "data": {
    "orderId": 123,
    "logs": [
      {
        "id": 1,
        "type": "audit|task|lifecycle",
        "timestamp": "2026-01-15T10:30:45.123Z",
        "level": "info",
        "category": "download",
        "source": "python_worker",
        "taskId": 456,
        "message": "Download started",
        "details": { ... },
        "progress": 0
      }
    ],
    "total": 150,
    "summary": {
      "errors": 2,
      "warnings": 5,
      "info": 143
    }
  }
}
```

#### **Phase 5: Refactor Existing Services** ✅

**Files to Update:**
1. `server/src/services/audit.service.js`
   - Use `unifiedLogger` internally
   - Keep existing API (backward compatible)

2. `server/src/services/taskLogger.service.js`
   - Use `unifiedLogger` for file writing
   - Add database storage via API
   - Fix race conditions (use async with locks)

3. `server/src/services/lifecycleLogger.service.js`
   - Use `unifiedLogger` internally
   - Keep Winston for file rotation (or migrate to unified)

4. `server/src/utils/logger.util.js`
   - Keep for console output
   - Optionally forward to `unifiedLogger` in production

#### **Phase 6: Admin Dashboard UI Enhancements** ✅

**File:** `clone-app/components/admin/LogViewer.tsx`

**Enhancements:**
1. **Unified Log View:**
   - Show audit logs + task logs + lifecycle logs together
   - Filter by: severity, category, source, date range
   - Search functionality

2. **Real-time Updates:**
   - WebSocket connection for active orders
   - Auto-refresh log list
   - Highlight new logs

3. **Progress Visualization:**
   - Timeline view of order lifecycle
   - Progress bars for downloads
   - Error highlighting

4. **Export Functionality:**
   - Export logs as JSON/CSV
   - Download task log files

---

## 📐 **4. DETAILED IMPLEMENTATION SPECIFICATIONS**

### **4.1 Unified Logger Service Structure**

```javascript
// server/src/services/unifiedLogger.service.js

class UnifiedLogger {
  // Log to database (audit_logs or task_logs)
  async logToDatabase(logData) { ... }
  
  // Log to file (with rotation)
  async logToFile(logData) { ... }
  
  // Log to console (development only)
  logToConsole(logData) { ... }
  
  // Public API methods
  static async logOrderEvent(orderId, eventType, message, details) { ... }
  static async logTaskEvent(taskId, orderId, eventType, message, details) { ... }
  static async logProgress(taskId, orderId, progress, currentFile) { ... }
  static async logError(orderId, taskId, error, context) { ... }
}
```

### **4.2 Task Logs Table Schema**

```sql
-- server/scripts/migrations/create_task_logs.sql

CREATE TABLE IF NOT EXISTS task_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  task_id INT UNSIGNED NOT NULL,
  order_id INT UNSIGNED NOT NULL,
  level ENUM('debug', 'info', 'warn', 'error', 'critical') NOT NULL DEFAULT 'info',
  category ENUM('download', 'upload', 'enrollment', 'system') NOT NULL DEFAULT 'download',
  message TEXT NOT NULL,
  details JSON NULL COMMENT 'Additional context: progress, file names, errors, etc.',
  progress_percent DECIMAL(5,2) NULL COMMENT 'Progress percentage (0-100)',
  current_file VARCHAR(500) NULL COMMENT 'Current file being processed',
  source VARCHAR(50) NOT NULL COMMENT 'Source: python_worker, node_worker, etc.',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Foreign keys
  FOREIGN KEY (task_id) REFERENCES download_tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  
  -- Indexes for performance
  INDEX idx_task_id (task_id),
  INDEX idx_order_id (order_id),
  INDEX idx_created_at (created_at),
  INDEX idx_level (level),
  INDEX idx_category (category),
  INDEX idx_task_level (task_id, level),
  INDEX idx_order_category (order_id, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### **4.3 Python Worker Integration**

**Option A: HTTP API (Recommended)**
```python
# In worker_rq.py
import requests

def log_to_node_api(task_id, order_id, level, message, details=None, progress=None):
    """Send log to Node.js API for database storage"""
    api_url = os.getenv('NODE_API_URL', 'http://localhost:3000')
    payload = {
        'taskId': task_id,
        'orderId': order_id,
        'level': level,
        'message': message,
        'details': details or {},
        'progress': progress
    }
    try:
        requests.post(f'{api_url}/api/internal/tasks/{task_id}/logs', json=payload, timeout=2)
    except:
        pass  # Don't break download if logging fails
```

**Option B: Direct Database (Alternative)**
- Python connects directly to MySQL
- More efficient but requires DB credentials in Python

### **4.4 File Logging with Race Condition Fix**

```javascript
// Use async file writing with locks
const fs = require('fs').promises;
const { Mutex } = require('async-mutex');

const fileLocks = new Map();

async function writeTaskLogSafe(taskId, logEntry) {
  const lock = fileLocks.get(taskId) || new Mutex();
  fileLocks.set(taskId, lock);
  
  await lock.acquire();
  try {
    const logPath = getTaskLogPath(taskId);
    await fs.appendFile(logPath, logEntry, 'utf8');
  } finally {
    lock.release();
  }
}
```

---

## 🎨 **5. ADMIN DASHBOARD VISUALIZATION**

### **5.1 Log Viewer Enhancements**

**Unified Log Timeline:**
```
┌─────────────────────────────────────────────────────────┐
│ Order #123 - Log Timeline                                │
├─────────────────────────────────────────────────────────┤
│ 10:00:00 [PAYMENT] Payment received ($50)               │
│ 10:01:00 [ENROLLMENT] Task #456: Enrollment started     │
│ 10:02:00 [ENROLLMENT] Task #456: Enrollment success    │
│ 10:03:00 [DOWNLOAD] Task #456: Download started         │
│ 10:05:00 [DOWNLOAD] Task #456: Progress 25% (lecture-5) │
│ 10:10:00 [DOWNLOAD] Task #456: Progress 50% (lecture-10)│
│ 10:15:00 [DOWNLOAD] Task #456: Progress 75% (lecture-15)│
│ 10:20:00 [DOWNLOAD] Task #456: Download completed       │
│ 10:21:00 [UPLOAD] Task #456: Upload started             │
│ 10:25:00 [UPLOAD] Task #456: Upload completed           │
│ 10:26:00 [EMAIL] Completion email sent                  │
└─────────────────────────────────────────────────────────┘
```

**Features:**
- Color-coded by category (payment=green, download=blue, error=red)
- Expandable details for each log entry
- Filter by severity, category, source
- Real-time updates for active orders
- Export to JSON/CSV

### **5.2 Progress Visualization**

**Task Progress View:**
```
Task #456: Machine Learning Course
┌─────────────────────────────────────────────────────┐
│ ████████████████░░░░░░░░░░░░░░░░░░ 45%              │
│ Current: lecture-9.mp4                              │
│ Speed: 2.5 MB/s | ETA: 5m 30s                       │
│                                                      │
│ Recent Logs:                                         │
│ • [10:15:00] Downloading lecture-9.mp4 (45%)        │
│ • [10:14:00] Downloading lecture-8.mp4 (40%)        │
│ • [10:13:00] Downloading lecture-7.mp4 (35%)        │
└─────────────────────────────────────────────────────┘
```

---

## ✅ **6. MIGRATION STRATEGY**

### **Phase 1: Backward Compatibility**
- Keep existing logging systems working
- Add unified logger alongside (not replace)
- Gradually migrate services one by one

### **Phase 2: Database Migration**
- Create `task_logs` table
- Migrate existing task log files to database (optional)
- Keep file logs as backup

### **Phase 3: Python Integration**
- Update Python workers to use structured logging
- Add HTTP API endpoint for Python logs
- Test with one worker, then roll out

### **Phase 4: Admin Dashboard**
- Enhance existing log viewer
- Add new endpoints
- Test with real data

### **Phase 5: Cleanup**
- Remove duplicate logging (keep unified only)
- Archive old log files
- Update documentation

---

## 📊 **7. EXPECTED BENEFITS**

### **Immediate:**
- ✅ **No more race conditions** (database handles concurrency)
- ✅ **Task correlation** (Python logs linked to tasks)
- ✅ **Structured format** (easy to parse and display)
- ✅ **Unified API** (one endpoint for all logs)

### **Long-term:**
- ✅ **Better debugging** (full error stacks, context)
- ✅ **Admin Dashboard** (visual log timeline, progress tracking)
- ✅ **Scalability** (database queries vs file parsing)
- ✅ **Analytics** (query logs by date, category, severity)

---

## 🚀 **8. NEXT STEPS**

1. **Review this plan** and approve approach
2. **Create unified logger service** (Phase 1)
3. **Create task_logs table** (Phase 2)
4. **Update Python workers** (Phase 3)
5. **Enhance Admin API** (Phase 4)
6. **Update Admin Dashboard UI** (Phase 5)
7. **Test with real orders** (Phase 6)
8. **Migrate existing services** (Phase 7)

---

## 📝 **9. FILES TO CREATE/MODIFY**

### **New Files:**
- `server/src/services/unifiedLogger.service.js`
- `server/scripts/migrations/create_task_logs.sql`
- `server/src/routes/internal.routes.js` (add task log endpoint)
- `server/src/controllers/internal.controller.js` (for Python API)

### **Modified Files:**
- `server/src/services/audit.service.js` (use unified logger)
- `server/src/services/taskLogger.service.js` (fix race conditions, add DB storage)
- `server/src/services/lifecycleLogger.service.js` (use unified logger)
- `server/src/controllers/admin.controller.js` (enhance log endpoints)
- `server/udemy_dl/worker_rq.py` (structured logging)
- `server/udemy_dl/main.py` (task-specific log files)
- `server/udemy_dl/constants.py` (update log path)
- `clone-app/components/admin/LogViewer.tsx` (unified view)

---

**End of Audit & Refactoring Plan**
