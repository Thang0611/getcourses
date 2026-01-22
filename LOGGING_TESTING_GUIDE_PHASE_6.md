# 🧪 Logging System Testing Guide - Phase 6

**Date:** 2026-01-15  
**Status:** Testing Guide - Ready for Execution

---

## 📋 **Pre-Testing Checklist**

### **1. Database Migration** ✅

**Run the migration:**
```bash
mysql -u your_user -p your_database < server/scripts/migrations/create_task_logs.sql
```

**Verify table exists:**
```sql
SHOW TABLES LIKE 'task_logs';
DESCRIBE task_logs;
```

**Expected result:**
- Table `task_logs` exists
- Columns: id, task_id, order_id, level, category, message, details, progress_percent, current_file, source, created_at
- Foreign keys to `download_tasks` and `orders` tables

### **2. Environment Variables** ✅

**Check Python worker environment:**
```bash
# In server/udemy_dl/.env or server/.env
NODE_API_URL=http://localhost:3000  # Or your production URL
DEBUG_LOGGING=false  # Set to true for verbose logging
```

**Check Node.js environment:**
```bash
# In server/.env
NODE_ENV=production  # or development
LOG_LEVEL=info
```

### **3. Services Running** ✅

**Verify services are running:**
- ✅ Node.js backend server
- ✅ Python worker (worker_rq.py)
- ✅ Redis (for progress tracking)
- ✅ MySQL database
- ✅ Next.js frontend (for Admin Dashboard)

---

## 🧪 **Test Scenarios**

### **Test 1: Database Migration & Schema**

**Steps:**
1. Run migration script
2. Verify table structure
3. Check foreign key constraints

**SQL Commands:**
```sql
-- Check table exists
SHOW TABLES LIKE 'task_logs';

-- Check structure
DESCRIBE task_logs;

-- Check indexes
SHOW INDEXES FROM task_logs;

-- Check foreign keys
SELECT 
  CONSTRAINT_NAME,
  TABLE_NAME,
  COLUMN_NAME,
  REFERENCED_TABLE_NAME,
  REFERENCED_COLUMN_NAME
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
WHERE TABLE_NAME = 'task_logs' 
  AND TABLE_SCHEMA = DATABASE();
```

**Expected Results:**
- ✅ Table exists with correct structure
- ✅ Foreign keys to `download_tasks` and `orders`
- ✅ Indexes on task_id, order_id, created_at, level, category

---

### **Test 2: Unified Logger Service**

**Test File:** `server/src/services/unifiedLogger.service.js`

**Steps:**
1. Create a test script to call UnifiedLogger methods
2. Verify logs are stored in database
3. Verify logs are written to files
4. Check console output (development mode)

**Test Script:**
```javascript
// test-unified-logger.js
const UnifiedLogger = require('./server/src/services/unifiedLogger.service');

async function testUnifiedLogger() {
  console.log('Testing UnifiedLogger...\n');

  // Test 1: Log order event
  console.log('1. Testing logOrderEvent...');
  const orderLog = await UnifiedLogger.logOrderEvent(
    123,
    'payment',
    'Test payment received',
    { amount: 50000 },
    'info',
    'test_script'
  );
  console.log('✅ Order log created:', orderLog?.id);

  // Test 2: Log task event
  console.log('\n2. Testing logTaskEvent...');
  const taskLog = await UnifiedLogger.logTaskEvent(
    456,
    123,
    'download',
    'Test download started',
    { courseUrl: 'https://test.com' },
    'info',
    'test_script'
  );
  console.log('✅ Task log created:', taskLog?.id);

  // Test 3: Log progress
  console.log('\n3. Testing logProgress...');
  const progressLog = await UnifiedLogger.logProgress(
    456,
    123,
    45.5,
    'lecture-9.mp4',
    { speed: 2500000, eta: '5m 30s' }
  );
  console.log('✅ Progress log created:', progressLog?.id);

  // Test 4: Log error
  console.log('\n4. Testing logError...');
  const error = new Error('Test error message');
  error.stack = 'Error: Test error message\n    at test (test.js:1:1)';
  const errorLog = await UnifiedLogger.logError(
    123,
    456,
    error,
    'Test error occurred',
    { context: 'test' },
    'test_script'
  );
  console.log('✅ Error log created:', errorLog?.id);

  // Verify in database
  console.log('\n5. Verifying logs in database...');
  const TaskLog = require('./server/src/models/taskLog.model');
  const OrderAuditLog = require('./server/src/models/orderAuditLog.model');
  
  const taskLogs = await TaskLog.findAll({ where: { task_id: 456 } });
  const auditLogs = await OrderAuditLog.findAll({ where: { order_id: 123 } });
  
  console.log(`✅ Found ${taskLogs.length} task logs`);
  console.log(`✅ Found ${auditLogs.length} audit logs`);

  console.log('\n✅ All tests passed!');
  process.exit(0);
}

testUnifiedLogger().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
```

**Run Test:**
```bash
cd /root/project
node test-unified-logger.js
```

**Expected Results:**
- ✅ All log methods execute without errors
- ✅ Logs stored in database (task_logs and order_audit_logs)
- ✅ Logs written to files (logs/tasks/task-456.log and logs/app-YYYY-MM-DD.log)
- ✅ Console output in development mode

---

### **Test 3: Python Worker Logging**

**Test File:** `server/udemy_dl/task_logger.py`

**Steps:**
1. Test Python logger module directly
2. Verify HTTP API calls work
3. Check logs are stored in database

**Test Script:**
```python
# test-python-logger.py
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'server/udemy_dl'))

from task_logger import log_info, log_error, log_progress, log_to_node_api

def test_python_logger():
    print("Testing Python Task Logger...\n")
    
    # Test 1: Log info
    print("1. Testing log_info...")
    result = log_info(999, 888, "Test info message", {"test": True}, category='download')
    print(f"✅ Result: {result}")
    
    # Test 2: Log progress
    print("\n2. Testing log_progress...")
    result = log_progress(999, 888, 50.5, "test-file.mp4", {"speed": 1000000})
    print(f"✅ Result: {result}")
    
    # Test 3: Log error
    print("\n3. Testing log_error...")
    result = log_error(999, 888, "Test error message", {"error": "test"}, category='download')
    print(f"✅ Result: {result}")
    
    # Test 4: Direct API call
    print("\n4. Testing direct API call...")
    result = log_to_node_api(
        task_id=999,
        order_id=888,
        level='info',
        message='Direct API test',
        details={'test': True},
        progress=75.0,
        current_file='test.mp4',
        category='download'
    )
    print(f"✅ Result: {result}")
    
    print("\n✅ All Python logger tests passed!")
    print("\n⚠️  Note: Check database for logs with task_id=999 and order_id=888")

if __name__ == '__main__':
    test_python_logger()
```

**Run Test:**
```bash
cd /root/project
python3 test-python-logger.py
```

**Expected Results:**
- ✅ All logger functions execute without errors
- ✅ HTTP requests succeed (or fail gracefully if API unavailable)
- ✅ Logs stored in database (check task_logs table)

**Verify in Database:**
```sql
SELECT * FROM task_logs 
WHERE task_id = 999 AND order_id = 888 
ORDER BY created_at DESC;
```

---

### **Test 4: Internal API Endpoint**

**Test Endpoint:** `POST /api/v1/internal/tasks/:taskId/logs`

**Steps:**
1. Test endpoint with valid data
2. Test endpoint with invalid data
3. Verify logs are stored

**Test Script:**
```bash
# test-internal-api.sh
API_URL="http://localhost:3000"
TASK_ID=999
ORDER_ID=888

echo "Testing Internal API Endpoint..."
echo ""

# Test 1: Valid log
echo "1. Testing valid log..."
curl -X POST "${API_URL}/api/v1/internal/tasks/${TASK_ID}/logs" \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": '${ORDER_ID}',
    "level": "info",
    "category": "download",
    "message": "Test log from API",
    "details": {"test": true},
    "progress": 50.0,
    "currentFile": "test.mp4",
    "source": "test_script"
  }'

echo -e "\n\n"

# Test 2: Missing required fields
echo "2. Testing missing required fields..."
curl -X POST "${API_URL}/api/v1/internal/tasks/${TASK_ID}/logs" \
  -H "Content-Type: application/json" \
  -d '{
    "level": "info",
    "message": "Missing orderId"
  }'

echo -e "\n\n"

# Test 3: Invalid level
echo "3. Testing invalid level..."
curl -X POST "${API_URL}/api/v1/internal/tasks/${TASK_ID}/logs" \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": '${ORDER_ID}',
    "level": "invalid",
    "category": "download",
    "message": "Invalid level test"
  }'

echo -e "\n\n✅ API tests complete"
```

**Run Test:**
```bash
chmod +x test-internal-api.sh
./test-internal-api.sh
```

**Expected Results:**
- ✅ Valid log returns `{success: true, data: {logId: ...}}`
- ✅ Missing fields returns `400 Bad Request`
- ✅ Invalid level returns `400 Bad Request`
- ✅ Logs stored in database

---

### **Test 5: Admin API Endpoints**

**Test Endpoints:**
- `GET /api/admin/orders/:id/logs` - Unified logs
- `GET /api/admin/tasks/:id/logs` - Task logs

**Steps:**
1. Create a test order with tasks
2. Generate some logs
3. Test unified logs endpoint
4. Test task logs endpoint
5. Test filters

**Test Script:**
```bash
# test-admin-api.sh
API_URL="http://localhost:3000"
ORDER_ID=123  # Use a real order ID from your database

echo "Testing Admin API Endpoints..."
echo ""

# Test 1: Get unified logs
echo "1. Testing GET /api/admin/orders/${ORDER_ID}/logs..."
curl -X GET "${API_URL}/api/admin/orders/${ORDER_ID}/logs" \
  -H "Content-Type: application/json" | jq '.'

echo -e "\n\n"

# Test 2: Filter by severity
echo "2. Testing filter by severity=error..."
curl -X GET "${API_URL}/api/admin/orders/${ORDER_ID}/logs?severity=error" \
  -H "Content-Type: application/json" | jq '.data.summary'

echo -e "\n\n"

# Test 3: Filter by category
echo "3. Testing filter by category=download..."
curl -X GET "${API_URL}/api/admin/orders/${ORDER_ID}/logs?category=download" \
  -H "Content-Type: application/json" | jq '.data.logs | length'

echo -e "\n\n"

# Test 4: Filter by source
echo "4. Testing filter by source=python_worker..."
curl -X GET "${API_URL}/api/admin/orders/${ORDER_ID}/logs?source=python_worker" \
  -H "Content-Type: application/json" | jq '.data.logs | length'

echo -e "\n\n"

# Test 5: Get task logs
TASK_ID=456  # Use a real task ID
echo "5. Testing GET /api/admin/tasks/${TASK_ID}/logs..."
curl -X GET "${API_URL}/api/admin/tasks/${TASK_ID}/logs" \
  -H "Content-Type: application/json" | jq '.'

echo -e "\n\n✅ Admin API tests complete"
```

**Expected Results:**
- ✅ Unified logs endpoint returns audit + task logs
- ✅ Summary statistics are correct
- ✅ Filters work correctly
- ✅ Task logs endpoint returns task-specific logs
- ✅ All logs sorted by timestamp (newest first)

---

### **Test 6: Real Order Flow**

**Steps:**
1. Create a new order (or use existing paid order)
2. Trigger download process
3. Monitor logs in real-time
4. Verify logs in database
5. Check Admin Dashboard

**Manual Test:**
1. **Create Order:**
   - Use your order creation flow
   - Complete payment
   - Order should have `payment_status = 'paid'`

2. **Trigger Download:**
   - Order should automatically trigger download
   - Or manually trigger via admin panel

3. **Monitor Logs:**
   ```sql
   -- Watch logs in real-time
   SELECT * FROM task_logs 
   WHERE order_id = YOUR_ORDER_ID 
   ORDER BY created_at DESC 
   LIMIT 20;
   
   SELECT * FROM order_audit_logs 
   WHERE order_id = YOUR_ORDER_ID 
   ORDER BY created_at DESC 
   LIMIT 20;
   ```

4. **Check Admin Dashboard:**
   - Navigate to Admin Dashboard
   - Open order details
   - View logs tab
   - Verify unified logs display
   - Test filters
   - Check progress bars

**Expected Results:**
- ✅ Order creation logged
- ✅ Payment received logged
- ✅ Enrollment events logged
- ✅ Download progress logged (with percentages)
- ✅ Upload events logged
- ✅ All logs visible in Admin Dashboard
- ✅ Progress bars show correct percentages
- ✅ Filters work correctly

---

### **Test 7: Error Handling**

**Steps:**
1. Test with invalid order ID
2. Test with non-existent task ID
3. Test with API unavailable (Python worker)
4. Test with database connection issues

**Test Cases:**
```bash
# Test 1: Invalid order ID
curl -X GET "http://localhost:3000/api/admin/orders/99999/logs"

# Expected: 404 Not Found

# Test 2: Invalid task ID
curl -X GET "http://localhost:3000/api/admin/tasks/99999/logs"

# Expected: 404 Not Found

# Test 3: Python worker with API down
# Stop Node.js server, run Python worker
# Expected: Logs fail gracefully, don't break download
```

**Expected Results:**
- ✅ Invalid IDs return 404
- ✅ Python worker handles API failures gracefully
- ✅ Logging failures don't break main flow
- ✅ Error messages are clear

---

## 📊 **Verification Queries**

### **Check Log Counts**
```sql
-- Total logs by type
SELECT 
  'task_logs' as log_type,
  COUNT(*) as total,
  COUNT(DISTINCT task_id) as unique_tasks,
  COUNT(DISTINCT order_id) as unique_orders
FROM task_logs
UNION ALL
SELECT 
  'order_audit_logs' as log_type,
  COUNT(*) as total,
  COUNT(DISTINCT task_id) as unique_tasks,
  COUNT(DISTINCT order_id) as unique_orders
FROM order_audit_logs;
```

### **Check Recent Logs**
```sql
-- Recent task logs
SELECT 
  id,
  task_id,
  order_id,
  level,
  category,
  message,
  progress_percent,
  current_file,
  source,
  created_at
FROM task_logs
ORDER BY created_at DESC
LIMIT 20;
```

### **Check Log Distribution**
```sql
-- Logs by level
SELECT level, COUNT(*) as count
FROM task_logs
GROUP BY level
ORDER BY count DESC;

-- Logs by category
SELECT category, COUNT(*) as count
FROM task_logs
GROUP BY category
ORDER BY count DESC;

-- Logs by source
SELECT source, COUNT(*) as count
FROM task_logs
GROUP BY source
ORDER BY count DESC;
```

### **Check Progress Tracking**
```sql
-- Latest progress for each task
SELECT 
  task_id,
  order_id,
  MAX(progress_percent) as latest_progress,
  MAX(created_at) as last_update
FROM task_logs
WHERE progress_percent IS NOT NULL
GROUP BY task_id, order_id
ORDER BY last_update DESC;
```

---

## ✅ **Success Criteria**

### **Database:**
- ✅ `task_logs` table exists and is populated
- ✅ Foreign keys work correctly
- ✅ Indexes improve query performance
- ✅ Logs are stored with correct structure

### **Backend:**
- ✅ UnifiedLogger service works correctly
- ✅ Internal API endpoint accepts Python logs
- ✅ Admin API endpoints return unified logs
- ✅ Filters work correctly
- ✅ Error handling is robust

### **Python Worker:**
- ✅ Task logger module sends logs to API
- ✅ Logs are sent at key points (enrollment, download, upload, errors)
- ✅ API failures don't break downloads
- ✅ Logs are structured correctly

### **Frontend:**
- ✅ Admin Dashboard displays unified logs
- ✅ Summary statistics are accurate
- ✅ Filters work (severity, category, source)
- ✅ Progress bars display correctly
- ✅ Timeline view works
- ✅ No console errors

### **Integration:**
- ✅ End-to-end flow works (order → payment → download → logs)
- ✅ Logs are correlated correctly (order_id, task_id)
- ✅ Real-time progress updates work
- ✅ Historical logs are accessible

---

## 🐛 **Common Issues & Solutions**

### **Issue 1: Python logs not appearing in database**

**Symptoms:**
- Python worker runs but no logs in `task_logs` table

**Solutions:**
- Check `NODE_API_URL` environment variable
- Verify Node.js API is running
- Check Python worker error logs
- Test API endpoint manually
- Enable `DEBUG_LOGGING=true` in Python

### **Issue 2: Type mismatches in frontend**

**Symptoms:**
- TypeScript errors in LogViewer component
- Build fails

**Solutions:**
- Verify `UnifiedLog` type matches backend response
- Check level values ('warn' vs 'warning')
- Update type definitions if needed

### **Issue 3: Missing logs in unified view**

**Symptoms:**
- Some logs missing in Admin Dashboard
- Filters not working

**Solutions:**
- Check database queries in admin controller
- Verify log format matches expected structure
- Check filter parameters

### **Issue 4: Performance issues**

**Symptoms:**
- Slow log queries
- Timeout errors

**Solutions:**
- Verify indexes exist on task_logs table
- Add limit to queries
- Consider pagination for large result sets

---

## 📝 **Test Report Template**

```markdown
# Logging System Test Report

**Date:** YYYY-MM-DD
**Tester:** [Name]
**Environment:** [Development/Production]

## Test Results

### Database Migration
- [ ] Migration successful
- [ ] Table structure correct
- [ ] Foreign keys working

### Unified Logger Service
- [ ] Order events logged
- [ ] Task events logged
- [ ] Progress logged
- [ ] Errors logged

### Python Worker
- [ ] Logs sent to API
- [ ] Logs stored in database
- [ ] Graceful failure handling

### Admin API
- [ ] Unified logs endpoint works
- [ ] Task logs endpoint works
- [ ] Filters work correctly

### Frontend
- [ ] Logs display correctly
- [ ] Filters work
- [ ] Progress bars show
- [ ] No errors

### Integration
- [ ] End-to-end flow works
- [ ] Real-time updates work

## Issues Found

1. [Issue description]
   - Severity: [High/Medium/Low]
   - Status: [Open/Fixed]

## Recommendations

- [Recommendation 1]
- [Recommendation 2]
```

---

**Ready for Testing!** 🚀
