# 📊 Phân Tích Logging System của Python Worker

**Date:** 2026-01-15

---

## 🔍 **Phân Tích Code Hiện Tại**

### **1. Worker Logging (`worker_rq.py`)**

**Hiện tại:**
- ✅ Redirect stdout/stderr vào `logs/tasks/task-{task_id}.log` (line 428-441)
- ✅ Ghi header vào file trước khi chạy subprocess
- ✅ Merge stderr vào stdout

**Vấn đề:**
- ❌ Chỉ redirect output của subprocess, không redirect logging module của main.py
- ❌ main.py vẫn tạo file log riêng với timestamp

### **2. Main.py Logging (`main.py`)**

**Hiện tại:**
- ✅ Có logging module setup (line 352-374)
- ✅ FileHandler ghi vào `LOG_FILE_PATH` (file timestamped)
- ✅ Console handler cho stdout

**Vấn đề:**
- ❌ `LOG_FILE_PATH` là file timestamped: `logs/YYYY-MM-DD-HH-MM-SS.log`
- ❌ Không liên kết với task_id
- ❌ Logs bị tách ra 2 file khác nhau

### **3. Log Files Hiện Tại**

```
logs/
  ├── tasks/
  │   └── task-{task_id}.log  ✅ (stdout/stderr từ subprocess)
  └── YYYY-MM-DD-HH-MM-SS.log  ❌ (logging module từ main.py)
```

**Vấn đề:**
- Logs bị tách ra 2 file
- Khó theo dõi logs của một task cụ thể
- File timestamped không có task_id

---

## ✅ **Giải Pháp: Gộp Tất Cả Logs Vào 1 File**

### **Cách 1: Pass Task ID vào main.py và Ghi Vào Task Log File**

**Thay đổi:**
1. Thêm argument `--task-log-file` vào main.py
2. Nếu có argument này, thay FileHandler để ghi vào task log file
3. Giữ lại console handler để vẫn có output

### **Cách 2: Redirect Tất Cả Output Vào Task Log File**

**Thay đổi:**
1. Trong worker_rq.py, set environment variable cho task log path
2. main.py đọc environment variable và ghi vào đó
3. Đảm bảo cả logging module và stdout/stderr đều vào task log file

### **Cách 3: Dual Logging (Giữ Cả 2)**

**Thay đổi:**
1. main.py ghi vào cả 2 file:
   - Task log file (cho admin dashboard)
   - Timestamped file (cho backup/debug)
2. Đảm bảo task log file có đầy đủ logs

---

## 🎯 **Khuyến Nghị: Cách 2 (Environment Variable)**

**Lý do:**
- ✅ Không cần sửa nhiều code trong main.py
- ✅ Tự động redirect tất cả logs
- ✅ Dễ maintain

**Implementation:**
1. Worker set `TASK_LOG_FILE` environment variable
2. main.py check environment variable
3. Nếu có, thêm FileHandler cho task log file
4. Giữ lại console handler (để vẫn có output khi chạy standalone)

---

## 📝 **Chi Tiết Implementation**

### **Step 1: Sửa worker_rq.py**

```python
# Set environment variable trước khi chạy subprocess
os.environ['TASK_LOG_FILE'] = task_log_path
os.environ['TASK_ID'] = str(task_id)

# Chạy subprocess
subprocess.run(cmd, ...)
```

### **Step 2: Sửa main.py**

```python
# Check environment variable
task_log_file = os.getenv('TASK_LOG_FILE')
if task_log_file:
    # Thêm FileHandler cho task log file
    task_file_handler = logging.FileHandler(task_log_file, mode='a', encoding='utf-8')
    task_file_handler.setFormatter(file_formatter)
    logger.addHandler(task_file_handler)
```

### **Step 3: Đảm Bảo Tất Cả Logs Được Ghi**

- ✅ stdout/stderr → task log file (qua subprocess redirect)
- ✅ logging module → task log file (qua FileHandler)
- ✅ Console output → vẫn hiển thị (qua StreamHandler)

---

## 🔄 **Data Flow**

```
Python Worker (worker_rq.py)
  └─> Set TASK_LOG_FILE env var
      └─> Run main.py as subprocess
          └─> main.py reads TASK_LOG_FILE
              └─> Adds FileHandler to task log file
                  └─> All logs → logs/tasks/task-{id}.log
                      └─> Admin Dashboard reads file
```

---

## 📋 **Checklist**

- [ ] Worker set environment variable
- [ ] main.py check và sử dụng task log file
- [ ] Tất cả logs (stdout, stderr, logging) vào task log file
- [ ] Giữ lại console output (cho debugging)
- [ ] Test với real download
- [ ] Verify logs đầy đủ trong file

---

**Status:** Ready for Implementation
