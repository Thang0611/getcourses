# 🔍 Phân Tích Lỗi 403 Forbidden từ Udemy API

**Date**: 2026-01-14  
**Error**: `403 Forbidden` khi gọi Udemy API  
**Status**: ⚠️ **CẦN XỬ LÝ**

---

## 📋 Mô Tả Lỗi

### Error Log:
```
[udemy-downloader] [_get:1201] ERROR: Failed request 
https://samsungu.udemy.com/api-2.0/users/me/subscribed-courses?fields[course]=...
[udemy-downloader] [_get:1202] ERROR: 403 Forbidden, retrying (attempt 0-9)...
[udemy-downloader] [_get:1209] ERROR: All retries failed
```

### API Endpoints Bị Lỗi:
1. **`/api-2.0/users/me/subscribed-courses`** - Lấy danh sách courses đã subscribe
2. **`/api-2.0/courses/{courseId}/subscriber-curriculum-items/`** - Lấy curriculum của course

---

## 🔍 Nguyên Nhân Có Thể

### 1. ⚠️ **Token Hết Hạn hoặc Không Hợp Lệ** (Khả năng cao nhất)

**Triệu chứng**:
- 403 Forbidden ngay từ request đầu tiên
- Retry nhiều lần vẫn fail
- Không có response body (chỉ có status code)

**Nguyên nhân**:
- Access token Udemy có thời hạn
- Token bị revoke bởi Udemy
- Token không đúng format hoặc bị corrupt

**Cách kiểm tra**:
```bash
# Xem token hiện tại
grep UDEMY_TOKEN /root/project/server/.env

# Test token bằng curl
curl -H "Authorization: Bearer YOUR_TOKEN" \
     https://www.udemy.com/api-2.0/users/me/
```

---

### 2. ⚠️ **Rate Limiting từ Udemy** (Khả năng cao)

**Triệu chứng**:
- 403 xuất hiện sau nhiều requests thành công
- Retry sau một thời gian có thể thành công
- Lỗi xuất hiện khi có nhiều workers chạy đồng thời

**Nguyên nhân**:
- Udemy giới hạn số requests per minute/hour
- Quá nhiều requests từ cùng IP/token
- 5 workers chạy đồng thời → quá nhiều requests

**Giải pháp**:
- Giảm số workers đồng thời
- Thêm delay giữa các requests
- Implement exponential backoff

---

### 3. ⚠️ **IP Address Bị Block** (Khả năng trung bình)

**Triệu chứng**:
- Tất cả requests đều 403
- Không phân biệt endpoint nào
- Có thể kèm theo Cloudflare challenge

**Nguyên nhân**:
- Server IP bị Udemy blacklist
- Phát hiện bot behavior
- Quá nhiều failed requests từ IP này

**Giải pháp**:
- Đổi IP server (nếu có thể)
- Sử dụng proxy/VPN
- Giảm tần suất requests

---

### 4. ⚠️ **Cookie/Session Hết Hạn** (Cho SamsungU)

**Triệu chứng**:
- Chỉ lỗi với `samsungu.udemy.com` (Udemy Business)
- `www.udemy.com` vẫn hoạt động bình thường
- Lỗi khi gọi API của SamsungU

**Nguyên nhân**:
- Cookie trong `cookies.txt` hết hạn
- Session SamsungU bị logout
- Account không còn quyền truy cập

**Cách kiểm tra**:
```bash
# Xem cookie file
cat /root/project/server/cookies.txt

# Kiểm tra cookie có còn valid không
curl -b "$(cat /root/project/server/cookies.txt)" \
     https://samsungu.udemy.com/
```

---

### 5. ⚠️ **Course Không Accessible** (Cho course cụ thể)

**Triệu chứng**:
- Chỉ lỗi với course ID 950390
- Các courses khác vẫn download được
- Lỗi khi fetch curriculum của course này

**Nguyên nhân**:
- Course bị remove hoặc private
- Account không có quyền truy cập course này
- Course yêu cầu enrollment trước

---

## 🔧 Giải Pháp

### ✅ **Giải Pháp 1: Refresh Token**

**Bước 1**: Lấy token mới từ Udemy
```bash
# 1. Đăng nhập vào Udemy
# 2. Mở Developer Tools (F12)
# 3. Vào Network tab
# 4. Tìm request có Authorization header
# 5. Copy token mới
```

**Bước 2**: Cập nhật token
```bash
# Edit .env file
nano /root/project/server/.env

# Thay đổi UDEMY_TOKEN
UDEMY_TOKEN=YOUR_NEW_TOKEN_HERE

# Restart workers
pm2 restart udemy-dl-workers
```

---

### ✅ **Giải Pháp 2: Giảm Rate Limiting**

**Option A: Giảm số workers**
```javascript
// ecosystem.config.js
{
  name: 'udemy-dl-workers',
  instances: 2,  // Giảm từ 5 xuống 2
  ...
}
```

**Option B: Thêm delay giữa requests**
```python
# Trong main.py, thêm delay
import time
time.sleep(2)  # Delay 2 giây giữa các requests
```

**Option C: Implement rate limiting**
```python
# Sử dụng rate limiter
from ratelimit import limits, sleep_and_retry

@sleep_and_retry
@limits(calls=10, period=60)  # 10 requests per minute
def make_udemy_request():
    ...
```

---

### ✅ **Giải Pháp 3: Refresh Cookie (Cho SamsungU)**

**Bước 1**: Lấy cookie mới
```bash
# 1. Đăng nhập vào samsungu.udemy.com
# 2. Mở Developer Tools (F12)
# 3. Vào Application > Cookies
# 4. Copy tất cả cookies
```

**Bước 2**: Cập nhật cookies.txt
```bash
# Format: cookie1=value1; cookie2=value2; ...
echo "access_token=...; csrftoken=...; sessionid=..." > /root/project/server/cookies.txt

# Restart workers
pm2 restart udemy-dl-workers
```

---

### ✅ **Giải Pháp 4: Cải Thiện Error Handling**

**Thêm vào worker_rq.py**:
```python
def handle_403_error(task_id, error_message):
    """Handle 403 errors gracefully"""
    log(f"[ERROR 403] Task {task_id}: {error_message}")
    
    # Update task status
    update_task_status(task_id, "failed")
    
    # Emit error to Redis
    emit_status_change(task_id, "failed", {
        "error": "403 Forbidden",
        "message": "Udemy API access denied. Token may be expired or rate limited."
    })
    
    # Notify admin
    notify_admin_error(task_id, "403 Forbidden")
```

---

## 📊 Diagnostic Commands

### 1. Kiểm tra Token:
```bash
# Xem token
grep UDEMY_TOKEN /root/project/server/.env

# Test token
curl -H "Authorization: Bearer $(grep UDEMY_TOKEN /root/project/server/.env | cut -d'=' -f2)" \
     https://www.udemy.com/api-2.0/users/me/ \
     -v
```

### 2. Kiểm tra Cookie:
```bash
# Xem cookie
cat /root/project/server/cookies.txt

# Test cookie với SamsungU
curl -b "$(cat /root/project/server/cookies.txt)" \
     https://samsungu.udemy.com/api-2.0/users/me/ \
     -v
```

### 3. Kiểm tra Rate Limiting:
```bash
# Xem số requests gần đây
pm2 logs udemy-dl-workers --lines 100 | grep "subscribed-courses" | wc -l

# Xem pattern của errors
pm2 logs udemy-dl-workers --lines 200 | grep "403" | tail -20
```

### 4. Test Manual Download:
```bash
cd /root/project/server/udemy_dl
python3 main.py -c https://samsungu.udemy.com/course/test-course/ \
                -b YOUR_TOKEN \
                -o test_output
```

---

## 🎯 Khuyến Nghị Ưu Tiên

### **Ngay Lập Tức** (Priority 1):
1. ✅ **Refresh Udemy Token** - Lấy token mới và cập nhật
2. ✅ **Refresh Cookie** (nếu dùng SamsungU) - Lấy cookie mới
3. ✅ **Giảm số workers** từ 5 xuống 2-3 để tránh rate limiting

### **Ngắn Hạn** (Priority 2):
1. ✅ **Implement rate limiting** - Giới hạn requests per minute
2. ✅ **Add exponential backoff** - Tự động retry với delay tăng dần
3. ✅ **Better error handling** - Log và notify khi gặp 403

### **Dài Hạn** (Priority 3):
1. ✅ **Token refresh mechanism** - Tự động refresh token khi hết hạn
2. ✅ **Multiple token support** - Rotate giữa nhiều tokens
3. ✅ **Proxy/VPN support** - Tránh IP blocking

---

## 📝 Checklist Fix

- [ ] Kiểm tra token hiện tại
- [ ] Test token có còn valid không
- [ ] Refresh token nếu cần
- [ ] Kiểm tra cookie (nếu dùng SamsungU)
- [ ] Refresh cookie nếu cần
- [ ] Giảm số workers
- [ ] Thêm delay giữa requests
- [ ] Test lại download
- [ ] Monitor logs sau khi fix

---

## 🔗 Tài Liệu Tham Khảo

- [Udemy API Documentation](https://www.udemy.com/developers/)
- [Rate Limiting Best Practices](https://www.udemy.com/developers/instructor/)
- [Token Authentication](https://www.udemy.com/developers/instructor/authentication/)

---

**Status**: ⚠️ **CẦN ACTION** - Refresh token và cookie ngay  
**Last Updated**: 2026-01-14
