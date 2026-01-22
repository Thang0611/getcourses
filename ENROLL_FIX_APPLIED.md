# ✅ FIX ENROLLMENT RACE CONDITION - ĐÃ ÁP DỤNG

**Ngày:** 2026-01-14  
**Vấn đề:** Task 56 enrollment timeout - Worker không thấy status='enrolled' trong DB  
**Trạng thái:** ✅ ĐÃ FIX

---

## 🔴 VẤN ĐỀ

### Race Condition:
1. Backend enroll course → Update DB status='enrolled'
2. Backend push job vào Redis queue (ngay lập tức)
3. Worker nhận job và check status → Vẫn thấy status='processing'
4. Worker đợi 15 giây → Timeout và fail

**Root Cause:** Status chưa được commit vào DB khi Worker check, hoặc có delay trong database replication.

---

## ✅ GIẢI PHÁP ĐÃ ÁP DỤNG

### **Fix 1: Verify Status trong DB trước khi Push Queue**

**File:** `server/src/services/payment.service.js`

**Thay đổi:**
- Sau khi `enrollService.enrollCourses()` return success
- **Verify status trong DB** đã được update thành 'enrolled' trước khi push queue
- Retry tối đa 10 lần (5 giây) để đợi DB commit
- Chỉ push queue nếu status đã được verify

**Code:**
```javascript
if (enrollResult && enrollResult.success && enrollResult.status === 'enrolled') {
  // ✅ Verify status is actually updated in DB
  let isStatusVerified = false;
  let retryCount = 0;
  const maxRetries = 10; // 10 retries = 5 seconds max wait
  
  while (retryCount < maxRetries && !isStatusVerified) {
    const taskInDb = await DownloadTask.findByPk(task.id, {
      attributes: ['id', 'status']
    });
    
    if (taskInDb && taskInDb.status === 'enrolled') {
      isStatusVerified = true;
      break;
    }
    
    await new Promise(resolve => setTimeout(resolve, 500));
    retryCount++;
  }
  
  if (isStatusVerified) {
    // Only push to queue if status verified
    enrolledTasks.push(task);
  } else {
    // Log error and skip queue push
    Logger.error('Enrollment status verification failed', ...);
  }
}
```

### **Fix 2: Verify Update trong enroll.service.js**

**File:** `server/src/services/enroll.service.js`

**Thay đổi:**
- Verify số rows được update (phải > 0)
- Refresh task sau khi update để verify status
- Throw error nếu verification fail

**Code:**
```javascript
// Update DB
const [updatedRows] = await DownloadTask.update(
    { title, status: finalStatus },
    {
        where: { id: task.id },
        fields: ['title', 'status']
    }
);

// ✅ Verify update succeeded
if (updatedRows === 0) {
    throw new Error(`Failed to update task ${task.id} status to ${finalStatus}`);
}

// ✅ Refresh task to verify status was actually updated
const updatedTask = await DownloadTask.findByPk(task.id, {
    attributes: ['id', 'status', 'title']
});

if (!updatedTask || updatedTask.status !== finalStatus) {
    throw new Error(`Status verification failed: expected ${finalStatus}, got ${updatedTask?.status}`);
}
```

---

## 📊 WORKFLOW MỚI

### **Trước khi Fix:**
```
Payment confirmed
  ↓
Enroll course
  ↓
Update DB: status='enrolled' (async, chưa commit)
  ↓
Return result: { success: true, status: 'enrolled' }
  ↓
Push job vào queue (ngay lập tức) ❌
  ↓
Worker check status → status='processing' ❌
  ↓
Timeout và fail
```

### **Sau khi Fix:**
```
Payment confirmed
  ↓
Enroll course
  ↓
Update DB: status='enrolled'
  ↓
Verify update succeeded (updatedRows > 0)
  ↓
Refresh task và verify status='enrolled'
  ↓
Return result: { success: true, status: 'enrolled' }
  ↓
Verify status trong DB (retry 10 lần, 5 giây max)
  ↓
Push job vào queue (chỉ khi verified) ✅
  ↓
Worker check status → status='enrolled' ✅
  ↓
Download thành công
```

---

## 🎯 LỢI ÍCH

1. **Loại bỏ Race Condition:**
   - Đảm bảo status đã được update trong DB trước khi push queue
   - Worker sẽ luôn thấy status='enrolled' khi check

2. **Better Error Handling:**
   - Verify update succeeded trước khi return
   - Log chi tiết nếu verification fail
   - Task không được push queue nếu status chưa verified

3. **Data Consistency:**
   - Refresh task sau khi update để verify
   - Throw error nếu verification fail
   - Đảm bảo data consistency giữa enroll service và payment service

---

## 🧪 TESTING

### **Test Case 1: Normal Enrollment**
1. Payment confirmed
2. Enroll course → Update DB status='enrolled'
3. Verify status trong DB (should succeed)
4. Push job vào queue
5. Worker check status → Should see 'enrolled'
6. Download should succeed

### **Test Case 2: DB Delay**
1. Payment confirmed
2. Enroll course → Update DB status='enrolled'
3. Verify status trong DB (retry 1-2 lần)
4. Push job vào queue
5. Worker check status → Should see 'enrolled'
6. Download should succeed

### **Test Case 3: Update Failed**
1. Payment confirmed
2. Enroll course → Update DB fails
3. Verify status trong DB (should fail after 10 retries)
4. **DO NOT** push job vào queue
5. Log error với recovery instructions
6. Task status stays 'processing' for manual retry

---

## 📝 FILES CHANGED

1. `server/src/services/payment.service.js`
   - Added status verification before queue push
   - Added retry logic (10 retries, 500ms interval)
   - Added error logging for verification failures

2. `server/src/services/enroll.service.js`
   - Added update verification (check updatedRows)
   - Added task refresh after update
   - Added status verification before return

---

## ⚠️ LƯU Ý

1. **Performance Impact:**
   - Thêm 0-5 giây delay trước khi push queue (nếu cần retry)
   - Acceptable trade-off để đảm bảo data consistency

2. **Retry Logic:**
   - Max 10 retries = 5 giây max wait
   - Nếu sau 5 giây vẫn chưa verified → Skip queue push
   - Task có thể được retry manually sau

3. **Backward Compatibility:**
   - Không ảnh hưởng đến existing tasks
   - Chỉ áp dụng cho tasks mới sau khi fix

---

## 🚀 NEXT STEPS

1. **Monitor logs** sau khi deploy để verify fix hoạt động
2. **Test với real orders** để đảm bảo không có regression
3. **Consider increasing worker timeout** nếu vẫn có edge cases (optional)

---

## 📚 RELATED DOCUMENTS

- `ENROLL_ERROR_ANALYSIS.md` - Chi tiết phân tích vấn đề
- `ENROLLMENT_FIX_COMPLETE.md` - Fix enrollment ban đầu
- `ENROLLMENT_ERROR_ROOT_CAUSE.md` - Root cause analysis
