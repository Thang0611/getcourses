# 🔧 Hướng Dẫn Fix Lỗi 403 Forbidden

**Date**: 2026-01-14  
**Status**: ✅ **ĐÃ XÁC ĐỊNH NGUYÊN NHÂN**

## 🎯 Kết Quả Test

```
❌ Token: INVALID (403 Forbidden)
❌ Cookie: INVALID (403 Forbidden)
⚠️  Có 20+ requests 403 gần đây
```

**Nguyên nhân chính**: Token và Cookie đều **HẾT HẠN**

---

## 🔄 Cách Refresh Token & Cookie

### **Bước 1: Lấy Token Mới từ Udemy**

#### Option A: Từ Browser (Dễ nhất)

1. **Mở trình duyệt** và đăng nhập vào [www.udemy.com](https://www.udemy.com)

2. **Mở Developer Tools**:
   - Chrome/Edge: `F12` hoặc `Ctrl+Shift+I`
   - Firefox: `F12` hoặc `Ctrl+Shift+K`

3. **Vào tab Network**:
   - Click tab "Network"
   - Filter: `XHR` hoặc `Fetch`

4. **Reload trang** hoặc navigate đến một course

5. **Tìm request có Authorization header**:
   - Tìm request đến `api-2.0` (ví dụ: `courses/...`)
   - Click vào request đó
   - Vào tab "Headers"
   - Tìm `Authorization: Bearer ...`
   - Copy token (chuỗi dài sau "Bearer ")

6. **Token format**: 
   ```
   CJzxyfSe4NCQykLKPfQ8Wzrae21ArbH10UDB9W1u
   ```

#### Option B: Từ Console (Nâng cao)

1. Mở Console trong Developer Tools
2. Chạy lệnh:
   ```javascript
   // Lấy token từ localStorage hoặc cookies
   document.cookie.split(';').find(c => c.includes('access_token'))
   ```

---

### **Bước 2: Lấy Cookie Mới cho SamsungU**

1. **Đăng nhập vào** [samsungu.udemy.com](https://samsungu.udemy.com)

2. **Mở Developer Tools** (`F12`)

3. **Vào tab Application** (Chrome) hoặc **Storage** (Firefox):
   - Chrome: Application > Cookies > `https://samsungu.udemy.com`
   - Firefox: Storage > Cookies > `https://samsungu.udemy.com`

4. **Copy các cookies quan trọng**:
   - `access_token` (quan trọng nhất)
   - `csrftoken`
   - `sessionid`
   - `client_id` (nếu có)

5. **Format cookie string**:
   ```
   access_token=xxx; csrftoken=yyy; sessionid=zzz
   ```

---

### **Bước 3: Cập Nhật Token**

```bash
# 1. Backup file cũ
cp /root/project/server/.env /root/project/server/.env.backup

# 2. Edit file .env
nano /root/project/server/.env

# 3. Tìm dòng UDEMY_TOKEN và thay bằng token mới
UDEMY_TOKEN=YOUR_NEW_TOKEN_HERE

# 4. Save (Ctrl+O, Enter, Ctrl+X)

# 5. Verify
grep UDEMY_TOKEN /root/project/server/.env
```

---

### **Bước 4: Cập Nhật Cookie**

```bash
# 1. Backup file cũ
cp /root/project/server/cookies.txt /root/project/server/cookies.txt.backup

# 2. Tạo file cookie mới
echo "access_token=xxx; csrftoken=yyy; sessionid=zzz" > /root/project/server/cookies.txt

# Hoặc edit file
nano /root/project/server/cookies.txt

# 3. Verify
cat /root/project/server/cookies.txt
```

---

### **Bước 5: Test Token & Cookie Mới**

```bash
# Chạy script test
/root/project/test_udemy_token.sh
```

**Kết quả mong đợi**:
```
✅ Token: OK
✅ Cookie: OK
```

---

### **Bước 6: Restart Workers**

```bash
# Restart workers để áp dụng token/cookie mới
pm2 restart udemy-dl-workers

# Kiểm tra logs
pm2 logs udemy-dl-workers --lines 20
```

---

## 🔍 Verify Fix

### 1. Test Manual Download:
```bash
cd /root/project/server/udemy_dl
python3 main.py -c https://samsungu.udemy.com/course/test-course/ \
                -b "$(grep UDEMY_TOKEN /root/project/server/.env | cut -d'=' -f2)" \
                -o test_output
```

### 2. Check Logs:
```bash
# Xem logs workers
pm2 logs udemy-dl-workers --lines 50

# Tìm lỗi 403
pm2 logs udemy-dl-workers | grep "403"
```

### 3. Monitor:
```bash
# Watch logs real-time
pm2 logs udemy-dl-workers
```

---

## ⚠️ Lưu Ý Quan Trọng

### 1. **Token Expiry**:
- Token Udemy thường hết hạn sau vài ngày/tuần
- Cần refresh định kỳ
- Lưu token ở nơi an toàn

### 2. **Cookie Expiry**:
- Cookie SamsungU hết hạn khi logout
- Cần refresh khi không truy cập được
- Format cookie phải đúng (semicolon separated)

### 3. **Rate Limiting**:
- Ngay cả với token valid, vẫn có thể bị rate limit
- Giảm số workers nếu gặp 403 liên tục
- Thêm delay giữa requests

### 4. **Security**:
- **KHÔNG** commit token/cookie vào git
- **KHÔNG** share token/cookie
- Backup file `.env` và `cookies.txt` ở nơi an toàn

---

## 🚨 Troubleshooting

### Vấn đề: Token vẫn 403 sau khi refresh

**Giải pháp**:
1. Đảm bảo copy đầy đủ token (không có space ở đầu/cuối)
2. Token phải là Bearer token, không phải access token
3. Thử logout/login lại và lấy token mới
4. Kiểm tra account có bị ban không

### Vấn đề: Cookie vẫn 403 sau khi refresh

**Giải pháp**:
1. Đảm bảo format đúng: `key=value; key2=value2`
2. Copy đầy đủ các cookies quan trọng
3. Đảm bảo đang đăng nhập vào samsungu.udemy.com
4. Thử clear cookies và login lại

### Vấn đề: Vẫn 403 sau khi fix

**Giải pháp**:
1. Giảm số workers: `instances: 2` thay vì `5`
2. Thêm delay trong code
3. Kiểm tra IP có bị block không
4. Thử với course khác

---

## 📝 Quick Reference

### Files cần update:
- `/root/project/server/.env` → `UDEMY_TOKEN=...`
- `/root/project/server/cookies.txt` → Cookie string

### Commands:
```bash
# Test token/cookie
/root/project/test_udemy_token.sh

# Restart workers
pm2 restart udemy-dl-workers

# Check logs
pm2 logs udemy-dl-workers

# Monitor
pm2 monit
```

---

## ✅ Checklist

- [ ] Lấy token mới từ Udemy
- [ ] Cập nhật `UDEMY_TOKEN` trong `.env`
- [ ] Lấy cookie mới từ SamsungU
- [ ] Cập nhật `cookies.txt`
- [ ] Test token/cookie với script
- [ ] Restart workers
- [ ] Verify logs không còn 403
- [ ] Test download một course nhỏ
- [ ] Monitor trong vài giờ

---

**Status**: ⚠️ **CẦN ACTION** - Refresh token và cookie ngay  
**Priority**: 🔴 **HIGH** - Workers không thể download nếu không fix
