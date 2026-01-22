# 🧪 Logging System Testing Guide

**Date:** 2026-01-15  
**Status:** Ready for Testing

---

## 📋 **Pre-Testing Checklist**

### **1. Database Setup**
- [ ] Run migration: `mysql -u your_user -p your_database < server/scripts/migrations/create_task_logs.sql`
- [ ] Verify `task_logs` table exists
- [ ] Verify `order_audit_logs` table exists
- [ ] Check table structure matches expected schema

### **2. Backend Setup**
- [ ] Node.js server is running
- [ ] Internal API endpoint is accessible: `POST /api/v1/internal/tasks/:taskId/logs`
- [ ] Admin API endpoints are accessible:
  - `GET /api/admin/orders/:id/logs`
  - `GET /api/admin/tasks/:id/logs`
- [ ] UnifiedLogger service is working
- [ ] Python worker can access Node.js API (check `NODE_API_URL` env var)

### **3. Frontend Setup**
- [ ] Next.js build succeeded (`npm run build`)
- [ ] No TypeScript errors
- [ ] Admin Dashboard is accessible
- [ ] LogViewer component is imported correctly

---

## 🧪 **Test Scenarios**

### **Test 1: Order Creation & Payment Logging**

**Steps:**
1. Create a new order via frontend
2. Complete payment (or simulate webhook)
3. Check logs in Admin Dashboard

**Expected Results:**
- ✅ Order creation logged in `order_audit_logs`
- ✅ Payment received logged in `order_audit_logs`
- ✅ Logs visible in Admin Dashboard
- ✅ Summary statistics show correct counts

**Verification:**
```sql
-- Check audit logs
SELECT * FROM order_audit_logs 
WHERE order_id = <ORDER_ID> 
ORDER BY created_at DESC;

-- Should see:
-- - order_created event
-- - payment_received event
```

**Admin Dashboard:**
- Navigate to `/admin`
- Click on the order
- View logs tab
- Should see order creation and payment logs

---

### **Test 2: Task Enrollment Logging**

**Steps:**
1. Ensure order is paid
2. Trigger enrollment process (or wait for automatic)
3. Check logs

**Expected Results:**
- ✅ Enrollment started logged
- ✅ Enrollment success/failure logged
- ✅ Logs stored in `order_audit_logs` with category='enrollment'
- ✅ Python worker sends logs via HTTP API

**Verification:**
```sql
-- Check enrollment logs
SELECT * FROM order_audit_logs 
WHERE order_id = <ORDER_ID> 
  AND event_category = 'enrollment'
ORDER BY created_at DESC;
```

**Python Worker Logs:**
- Check Python worker output for log API calls
- Check `logs/tasks/task-<TASK_ID>.log` file exists
- Verify logs are sent to Node.js API

---

### **Test 3: Download Progress Logging**

**Steps:**
1. Ensure task is enrolled
2. Start download process
3. Monitor logs during download

**Expected Results:**
- ✅ Download started logged
- ✅ Progress updates logged (30%, 70%, etc.)
- ✅ Logs stored in `task_logs` table
- ✅ Progress visible in Admin Dashboard
- ✅ Current file displayed

**Verification:**
```sql
-- Check task logs with progress
SELECT * FROM task_logs 
WHERE task_id = <TASK_ID>
ORDER BY created_at DESC;

-- Should see:
-- - Download started (progress=0)
-- - Progress updates (progress=30, 70, etc.)
-- - Current file names
```

**Admin Dashboard:**
- View order logs
- Filter by category='download'
- Should see progress bars
- Should see current file names

**Python Worker:**
- Check `worker_rq.py` output for log API calls
- Verify `task_logger.log_progress()` is called
- Check HTTP requests to Node.js API

---

### **Test 4: Upload Logging**

**Steps:**
1. Wait for download to complete
2. Monitor upload process
3. Check logs

**Expected Results:**
- ✅ Upload started logged
- ✅ Upload success/failure logged
- ✅ Logs stored in `task_logs` with category='upload'
- ✅ Progress updates (80%, 95%)

**Verification:**
```sql
-- Check upload logs
SELECT * FROM task_logs 
WHERE task_id = <TASK_ID>
  AND category = 'upload'
ORDER BY created_at DESC;
```

---

### **Test 5: Error Logging**

**Steps:**
1. Simulate an error (e.g., invalid course URL, network error)
2. Check error logs

**Expected Results:**
- ✅ Error logged with full stack trace
- ✅ Error stored in `task_logs` with level='error'
- ✅ Error visible in Admin Dashboard
- ✅ Error summary shows correct count

**Verification:**
```sql
-- Check error logs
SELECT * FROM task_logs 
WHERE task_id = <TASK_ID>
  AND level = 'error'
ORDER BY created_at DESC;

-- Should see:
-- - Error message
-- - Full error details in JSON
-- - Stack trace (if available)
```

**Admin Dashboard:**
- Filter by severity='error'
- Should see error logs highlighted in red
- Expandable details should show error stack

---

### **Test 6: Unified Log View**

**Steps:**
1. Navigate to Admin Dashboard
2. Open an order with multiple tasks
3. View unified logs

**Expected Results:**
- ✅ All logs displayed in chronological order
- ✅ Audit logs and task logs mixed together
- ✅ Summary statistics correct
- ✅ Filters work (severity, category, source)

**Verification:**
```sql
-- Get unified view (manual check)
SELECT 
  'audit' as type,
  id,
  created_at as timestamp,
  severity as level,
  event_category as category,
  message
FROM order_audit_logs
WHERE order_id = <ORDER_ID>

UNION ALL

SELECT 
  'task' as type,
  id,
  created_at as timestamp,
  level,
  category,
  message
FROM task_logs
WHERE order_id = <ORDER_ID>

ORDER BY timestamp DESC;
```

**Admin Dashboard:**
- Should see timeline with all logs
- Logs sorted by timestamp (newest first)
- Type badges show 'audit' or 'task'
- Progress bars for task logs

---

### **Test 7: Filter Functionality**

**Steps:**
1. Open order logs in Admin Dashboard
2. Test each filter

**Expected Results:**
- ✅ Severity filter: All, Info, Warning, Error, Critical
- ✅ Category filter: Payment, Download, Upload, Enrollment, etc.
- ✅ Source filter: node_worker, python_worker, webhook_handler
- ✅ Filters combine correctly (AND logic)
- ✅ Summary updates based on filtered results

**Test Cases:**
- Filter by severity='error' → Only errors shown
- Filter by category='download' → Only download logs shown
- Filter by source='python_worker' → Only Python logs shown
- Combine filters → Results match all criteria

---

### **Test 8: Task-Specific Logs**

**Steps:**
1. Navigate to Admin Dashboard
2. Open a specific task
3. View task logs endpoint

**Expected Results:**
- ✅ `GET /api/admin/tasks/:id/logs` returns task logs
- ✅ Latest progress shown in summary
- ✅ All task logs displayed
- ✅ Filters work for task logs

**Verification:**
```bash
# Test API endpoint
curl "http://localhost:3000/api/admin/tasks/<TASK_ID>/logs" \
  -H "Content-Type: application/json"
```

---

### **Test 9: Python Worker API Integration**

**Steps:**
1. Monitor Python worker during download
2. Check HTTP requests to Node.js API
3. Verify logs are stored

**Expected Results:**
- ✅ Python worker sends logs via HTTP POST
- ✅ Logs stored in database
- ✅ No errors if API is unavailable (graceful degradation)
- ✅ Logs still written to files as backup

**Verification:**
```bash
# Check Node.js logs for API requests
tail -f server/logs/app-*.log | grep "Internal API"

# Check Python worker logs
tail -f server/logs/tasks/task-*.log

# Test API endpoint manually
curl -X POST "http://localhost:3000/api/v1/internal/tasks/123/logs" \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": 456,
    "level": "info",
    "category": "download",
    "message": "Test log",
    "progress": 50,
    "currentFile": "test.mp4",
    "source": "python_worker"
  }'
```

---

### **Test 10: Performance & Scalability**

**Steps:**
1. Create multiple orders simultaneously
2. Monitor log writing performance
3. Check database query performance

**Expected Results:**
- ✅ No race conditions (multiple processes writing)
- ✅ Database queries are fast (< 100ms)
- ✅ No memory leaks
- ✅ Log files don't grow too large

**Verification:**
```sql
-- Check log counts
SELECT COUNT(*) FROM order_audit_logs;
SELECT COUNT(*) FROM task_logs;

-- Check query performance
EXPLAIN SELECT * FROM task_logs WHERE task_id = <TASK_ID> ORDER BY created_at DESC;
```

---

## 🐛 **Troubleshooting**

### **Issue: Logs not appearing in Admin Dashboard**

**Check:**
1. Database connection working?
2. API endpoint accessible?
3. Frontend API route proxying correctly?
4. Check browser console for errors

**Debug:**
```bash
# Check backend logs
tail -f server/logs/app-*.log

# Test API directly
curl "http://localhost:3000/api/admin/orders/123/logs"

# Check database
mysql -u user -p -e "SELECT * FROM order_audit_logs WHERE order_id = 123 LIMIT 5;"
```

---

### **Issue: Python worker not sending logs**

**Check:**
1. `NODE_API_URL` environment variable set?
2. Python worker can reach Node.js API?
3. Check Python worker logs for errors

**Debug:**
```bash
# Check Python environment
cd server/udemy_dl
python -c "import os; from dotenv import load_dotenv; load_dotenv(); print(os.getenv('NODE_API_URL'))"

# Test API from Python
python -c "
import requests
import os
from dotenv import load_dotenv
load_dotenv()
url = os.getenv('NODE_API_URL', 'http://localhost:3000')
try:
    r = requests.get(f'{url}/api/admin/orders/1/logs', timeout=2)
    print(f'Status: {r.status_code}')
except Exception as e:
    print(f'Error: {e}')
"
```

---

### **Issue: Progress not showing**

**Check:**
1. Python worker calling `log_progress()`?
2. Progress values between 0-100?
3. Task logs table has progress_percent values?

**Debug:**
```sql
-- Check progress values
SELECT task_id, progress_percent, current_file, created_at
FROM task_logs
WHERE task_id = <TASK_ID>
  AND progress_percent IS NOT NULL
ORDER BY created_at DESC;
```

---

### **Issue: Type errors in frontend**

**Check:**
1. TypeScript types match backend response?
2. UnifiedLog interface correct?
3. Run `npm run build` to check for errors

**Debug:**
```bash
cd clone-app
npm run build
# Check for TypeScript errors
```

---

## ✅ **Success Criteria**

All tests pass if:
- ✅ Order creation logs appear
- ✅ Payment logs appear
- ✅ Enrollment logs appear
- ✅ Download progress logs appear with progress bars
- ✅ Upload logs appear
- ✅ Error logs appear with full details
- ✅ Unified log view shows all logs chronologically
- ✅ Filters work correctly
- ✅ Summary statistics are accurate
- ✅ Python worker sends logs successfully
- ✅ No race conditions or data corruption
- ✅ Performance is acceptable (< 100ms queries)

---

## 📊 **Test Results Template**

```
Test Date: ___________
Tester: ___________

Test 1: Order Creation & Payment ✅/❌
Test 2: Task Enrollment ✅/❌
Test 3: Download Progress ✅/❌
Test 4: Upload Logging ✅/❌
Test 5: Error Logging ✅/❌
Test 6: Unified Log View ✅/❌
Test 7: Filter Functionality ✅/❌
Test 8: Task-Specific Logs ✅/❌
Test 9: Python Worker API ✅/❌
Test 10: Performance ✅/❌

Issues Found:
1. ___________
2. ___________

Notes:
___________
```

---

**Ready for Testing!** 🚀
