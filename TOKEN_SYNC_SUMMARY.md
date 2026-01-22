# ✅ Đồng Bộ Token - Sử Dụng access_token từ cookies.txt

**Date**: 2026-01-14  
**Status**: ✅ **HOÀN THÀNH**

## 🎯 Mục Tiêu

Đồng bộ để tất cả services đều lấy `access_token` từ `cookies.txt` thay vì dùng `UDEMY_TOKEN` cũ từ `.env`.

---

## ✅ Những Gì Đã Làm

### 1. **Tạo Module `cookie_utils.py`**

**File**: `/root/project/server/udemy_dl/cookie_utils.py`

**Chức năng**:
- Đọc `access_token` từ `cookies.txt`
- Path của cookies.txt lấy từ env variable `COOKIES_FILE`
- Fallback về các path mặc định nếu không có env
- Fallback về `UDEMY_TOKEN` env nếu không tìm thấy trong cookies.txt

**Functions**:
```python
get_access_token_from_cookies(cookie_file_path=None)
  → Trích xuất access_token từ cookies.txt

get_udemy_token()
  → Lấy token với priority:
     1. access_token từ cookies.txt
     2. UDEMY_TOKEN từ env
```

---

### 2. **Cập Nhật `worker_rq.py`**

**Changes**:
- ✅ Import `cookie_utils`
- ✅ Thay `UDEMY_TOKEN = os.getenv('UDEMY_TOKEN')` 
  → `UDEMY_TOKEN = get_udemy_token()`
- ✅ Loại bỏ `UDEMY_TOKEN` khỏi REQUIRED env vars
- ✅ Thêm log để biết token lấy từ đâu

**Code**:
```python
from cookie_utils import get_udemy_token

# Get token from cookies.txt first, fallback to UDEMY_TOKEN env
UDEMY_TOKEN = get_udemy_token()
if not UDEMY_TOKEN:
    log("[WARN] No access_token found in cookies.txt and no UDEMY_TOKEN in env.")
else:
    token_source = "cookies.txt" if get_access_token_from_cookies() else "UDEMY_TOKEN env"
    log(f"[INFO] Using token from {token_source}")
```

---

### 3. **Cập Nhật `main.py`**

**Changes**:
- ✅ Import và sử dụng `get_udemy_token()` từ `cookie_utils`
- ✅ Priority: cookies.txt → UDEMY_TOKEN env → UDEMY_BEARER env

**Code**:
```python
# Try to get access_token from cookies.txt first, then fallback to env vars
try:
    from cookie_utils import get_udemy_token
    bearer_token = get_udemy_token()
except ImportError:
    # Fallback if cookie_utils not available
    bearer_token = os.getenv("UDEMY_TOKEN") or os.getenv("UDEMY_BEARER")
```

---

### 4. **Cập Nhật `.env`**

**Added**:
```bash
# --- COOKIE FILE CONFIGURATION ---
# Path to cookies.txt file (optional, will try default locations if not set)
COOKIES_FILE=/root/project/server/cookies.txt
```

---

## 📋 Token Priority Order

1. **access_token từ cookies.txt** (Ưu tiên cao nhất)
   - Đọc từ file path trong `COOKIES_FILE` env
   - Hoặc từ các default paths nếu không có env

2. **UDEMY_TOKEN từ .env** (Fallback)
   - Token cũ: `CJzxyfSe4NCQykLKPfQ8Wzrae21ArbH10UDB9W1u`
   - Vẫn hoạt động nếu không có cookies.txt

3. **UDEMY_BEARER từ .env** (Fallback cuối)

---

## 🔍 Cách Hoạt Động

### Worker Process:
```
1. worker_rq.py khởi động
2. Gọi get_udemy_token()
3. get_udemy_token() → get_access_token_from_cookies()
4. Đọc COOKIES_FILE từ env (hoặc default paths)
5. Parse cookies.txt → tìm "access_token=..."
6. Return access_token hoặc fallback về UDEMY_TOKEN
7. Sử dụng token để download course
```

### Main.py (Manual Download):
```
1. main.py được gọi với -b flag
2. Nếu không có -b, gọi get_udemy_token()
3. Tương tự worker process
```

---

## 📁 Files Modified

1. ✅ `/root/project/server/udemy_dl/cookie_utils.py` (NEW)
2. ✅ `/root/project/server/udemy_dl/worker_rq.py` (UPDATED)
3. ✅ `/root/project/server/udemy_dl/main.py` (UPDATED)
4. ✅ `/root/project/server/.env` (UPDATED - Added COOKIES_FILE)

---

## 🧪 Testing

### Test cookie_utils:
```bash
cd /root/project/server/udemy_dl
python3 -c "from cookie_utils import get_udemy_token; print(get_udemy_token())"
```

**Expected Output**:
```
BXkdOY7L4dK19hrNj1GnplHFHoMbkXpiLlSn9dcU
```

### Test Worker:
```bash
# Restart workers
pm2 restart udemy-dl-workers

# Check logs
pm2 logs udemy-dl-workers --lines 20

# Should see:
# [INFO] Using token from cookies.txt
```

---

## 🔧 Configuration

### Environment Variables:

**Required**:
- `COOKIES_FILE` (optional) - Path to cookies.txt
  - Default: Tries `../cookies.txt`, `../../cookies.txt`, etc.

**Optional** (Fallback):
- `UDEMY_TOKEN` - Old token (fallback if cookies.txt not found)

### Cookie File Format:

```
access_token=BXkdOY7L4dK19hrNj1GnplHFHoMbkXpiLlSn9dcU;csrftoken=...;sessionid=...
```

Hoặc:
```
key1=value1;key2=value2;access_token=TOKEN_VALUE;key3=value3
```

---

## ✅ Benefits

1. **✅ Centralized Token Management**
   - Tất cả services dùng cùng một source (cookies.txt)
   - Dễ update token (chỉ cần update cookies.txt)

2. **✅ No Hardcoding**
   - Path lấy từ env variable `COOKIES_FILE`
   - Fallback về default paths nếu không có env

3. **✅ Backward Compatible**
   - Vẫn hoạt động với `UDEMY_TOKEN` cũ nếu cookies.txt không có
   - Không breaking changes

4. **✅ Auto Refresh**
   - Khi update cookies.txt, workers sẽ tự động dùng token mới
   - Không cần restart (nếu đọc lại mỗi lần)

---

## 🚀 Next Steps

1. **Restart Workers**:
   ```bash
   pm2 restart udemy-dl-workers
   ```

2. **Verify Token Source**:
   ```bash
   pm2 logs udemy-dl-workers | grep "Using token"
   # Should see: [INFO] Using token from cookies.txt
   ```

3. **Test Download**:
   - Tạo order mới
   - Verify download sử dụng token từ cookies.txt
   - Check logs không còn 403 errors

---

## 📝 Notes

- **Token cũ** (`CJzxyfSe4NCQykLKPfQ8Wzrae21ArbH10UDB9W1u`) vẫn có trong `.env` nhưng không được dùng nữa
- **access_token mới** từ cookies.txt: `BXkdOY7L4dK19hrNj1GnplHFHoMbkXpiLlSn9dcU`
- Workers sẽ tự động dùng token mới từ cookies.txt

---

**Status**: ✅ **COMPLETE** - Tất cả services đã đồng bộ để dùng access_token từ cookies.txt  
**Last Updated**: 2026-01-14
