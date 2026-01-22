# ✅ Fix: Gộp Tất Cả Logs Download Vào 1 File

**Date:** 2026-01-15  
**Status:** ✅ **ĐÃ SỬA**

---

## 🎯 **Mục Tiêu**

Giữ lại logs đầy đủ khi download của worker Python và lưu tất cả logs đó vào 1 file duy nhất để hiển thị trên giao diện admin.

---

## 🔍 **Phân Tích Code Cũ**

### **Vấn Đề:**

1. **Logs bị tách ra 2 file:**
   - `logs/tasks/task-{task_id}.log` - stdout/stderr từ subprocess
   - `logs/YYYY-MM-DD-HH-MM-SS.log` - logging module từ main.py

2. **main.py tạo file log riêng:**
   - FileHandler ghi vào `LOG_FILE_PATH` (timestamped)
   - Không liên kết với task_id
   - Khó theo dõi logs của một task cụ thể

3. **Thiếu logs:**
   - Một số logs từ logging module không vào task log file
   - Chỉ có stdout/stderr được redirect

---

## ✅ **Giải Pháp Đã Áp Dụng**

### **1. Worker Set Environment Variable**

**File:** `server/udemy_dl/worker_rq.py`

**Thay đổi:**
- Set `TASK_LOG_FILE` environment variable trước khi chạy subprocess
- Đảm bảo main.py biết file log nào cần ghi

```python
# Set environment variable so main.py can write to task log file
os.environ['TASK_LOG_FILE'] = task_log_path
os.environ['TASK_ID'] = str(task_id)
```

### **2. Main.py Check Environment Variable**

**File:** `server/udemy_dl/main.py`

**Thay đổi:**
- Check `TASK_LOG_FILE` environment variable
- Nếu có, ghi vào task log file thay vì file timestamped
- Thêm separator để phân biệt logging module output

```python
# Check if TASK_LOG_FILE environment variable is set
task_log_file = os.getenv('TASK_LOG_FILE')
if task_log_file:
    # Write to task-specific log file
    file_handler = logging.FileHandler(task_log_file, mode='a', encoding='utf-8')
    file_handler.setFormatter(file_formatter)
    # Add separator
    with open(task_log_file, 'a', encoding='utf-8') as f:
        f.write(f"\n{'='*60}\n")
        f.write(f"[LOGGING MODULE] Starting download process\n")
        f.write(f"{'='*60}\n")
else:
    # Default: timestamped file (standalone mode)
    file_handler = logging.FileHandler(LOG_FILE_PATH)
    file_handler.setFormatter(file_formatter)
```

### **3. API Endpoint Đọc Raw Logs**

**File:** `server/src/controllers/admin.controller.js`

**Endpoint mới:**
- `GET /api/admin/tasks/:id/logs/raw?lines=200`
- Đọc file log và trả về 200 dòng gần nhất
- Trả về dạng array của lines

### **4. Component Hiển Thị Logs**

**File:** `clone-app/components/admin/TaskLogViewer.tsx`

**Features:**
- ✅ Hiển thị raw logs từ file
- ✅ 200 dòng gần nhất
- ✅ Auto-refresh khi đang download
- ✅ Color coding (error=red, warning=yellow, info=green)
- ✅ Terminal-style display (dark background)
- ✅ Expandable/collapsible

### **5. Tích Hợp Vào TaskProgress**

**File:** `clone-app/components/admin/TaskProgress.tsx`

**Thay đổi:**
- Thêm `TaskLogViewer` component
- Hiển thị cho tất cả tasks (downloading, completed, failed)
- Auto-refresh khi task đang downloading

---

## 📊 **Data Flow**

```
Python Worker (worker_rq.py)
  └─> Set TASK_LOG_FILE env var
      └─> Write header to task log file
          └─> Run main.py as subprocess
              └─> main.py reads TASK_LOG_FILE
                  └─> Adds FileHandler to task log file
                      └─> All logs → logs/tasks/task-{id}.log
                          ├─ stdout/stderr (from subprocess redirect)
                          └─ logging module (from FileHandler)
                              └─> Admin Dashboard reads file
                                  └─> TaskLogViewer displays 200 lines
```

---

## 📁 **File Structure**

```
logs/tasks/
  └── task-{task_id}.log  ✅ (TẤT CẢ LOGS Ở ĐÂY)
      ├─ Header (from worker_rq.py)
      ├─ stdout/stderr (from subprocess)
      └─ logging module (from main.py FileHandler)
```

**Không còn:**
- ❌ `logs/YYYY-MM-DD-HH-MM-SS.log` (khi chạy từ worker)

**Vẫn có (khi chạy standalone):**
- ✅ `logs/YYYY-MM-DD-HH-MM-SS.log` (khi chạy main.py trực tiếp)

---

## 🎨 **Giao Diện**

### **TaskLogViewer Component:**

```
┌─────────────────────────────────────────┐
│ 📄 Download Logs (Worker Python)        │
│     [Auto-refresh] [Refresh]            │
├─────────────────────────────────────────┤
│ [2026-01-15 14:30:00] [INFO] Starting...│
│ [2026-01-15 14:30:01] Downloading...    │
│ [2026-01-15 14:30:02] [ERROR] Failed...  │
│ ... (200 lines)                         │
└─────────────────────────────────────────┘
```

**Features:**
- Dark terminal-style background
- Color-coded lines (error=red, warning=yellow, info=green)
- Auto-scroll to bottom
- Auto-refresh toggle
- Manual refresh button

---

## ✅ **Kết Quả**

**Trước:**
- ❌ Logs tách ra 2 file
- ❌ Khó theo dõi
- ❌ Thiếu một số logs

**Sau:**
- ✅ Tất cả logs trong 1 file: `logs/tasks/task-{id}.log`
- ✅ Dễ theo dõi theo task_id
- ✅ Đầy đủ logs (stdout, stderr, logging module)
- ✅ Hiển thị trên giao diện admin (200 dòng gần nhất)
- ✅ Auto-refresh khi đang download

---

## 📋 **Files Đã Sửa**

1. ✅ `server/udemy_dl/worker_rq.py` - Set TASK_LOG_FILE env var
2. ✅ `server/udemy_dl/main.py` - Check env var và ghi vào task log file
3. ✅ `server/src/controllers/admin.controller.js` - Thêm getTaskLogsRaw endpoint
4. ✅ `server/src/routes/admin.routes.js` - Thêm route
5. ✅ `clone-app/components/admin/TaskLogViewer.tsx` - Component mới
6. ✅ `clone-app/components/admin/TaskProgress.tsx` - Tích hợp TaskLogViewer
7. ✅ `clone-app/app/api/admin/tasks/[taskId]/logs/raw/route.ts` - API route

---

## 🧪 **Testing**

### **Test 1: Verify Logs Gộp Vào 1 File**

```bash
# Check task log file
cat server/logs/tasks/task-{task_id}.log

# Should see:
# - Header from worker
# - stdout/stderr from subprocess
# - logging module output from main.py
```

### **Test 2: API Endpoint**

```bash
curl "http://localhost:3000/api/admin/tasks/{task_id}/logs/raw?lines=200"
```

### **Test 3: Giao Diện**

1. Mở Admin Dashboard
2. Click vào order
3. Xem task logs
4. Click "Download Logs (Worker Python)"
5. Verify:
   - ✅ Logs hiển thị đầy đủ
   - ✅ 200 dòng gần nhất
   - ✅ Auto-refresh hoạt động
   - ✅ Color coding đúng

---

**Status:** ✅ **HOÀN THÀNH**
