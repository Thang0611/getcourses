# Udemy Course Crawler - Node.js với Cheerio

Phiên bản crawler sử dụng **Node.js** và **Cheerio** (tương tự jQuery cho server-side).

## Ưu điểm

- ✅ **Nhanh**: Cheerio parse HTML rất nhanh
- ✅ **Nhẹ**: Không cần browser hay Selenium
- ✅ **Dễ sử dụng**: Syntax giống jQuery
- ✅ **Async**: Hỗ trợ crawl đồng thời nhiều khóa học
- ✅ **Cross-platform**: Chạy trên mọi hệ điều hành

## Cài đặt

### 1. Cài đặt Node.js

**Ubuntu/Debian:**
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**macOS:**
```bash
brew install node
```

**Windows:**
Download từ https://nodejs.org/

### 2. Cài đặt dependencies

```bash
npm install
```

Hoặc:
```bash
npm install axios cheerio
```

## Sử dụng

### 1. Crawl một khóa học

```bash
node udemy_crawler_cheerio.js "https://www.udemy.com/course/japanese-n5-course-vn"
```

### 2. Crawl nhiều khóa học

```bash
node udemy_crawler_cheerio.js \
  "https://www.udemy.com/course/japanese-n5-course-vn" \
  "https://www.udemy.com/course/japanese-n4-course-vn" \
  --max-concurrent 5
```

### 3. Crawl từ file danh sách

```bash
node crawl_list_cheerio.js example_urls.txt
```

### 4. Tùy chỉnh

```bash
node crawl_list_cheerio.js example_urls.txt \
  --max-concurrent 10 \
  --delay 500 \
  --output-json courses.json \
  --output-csv courses.csv
```

### 5. Resume crawl

```bash
node crawl_list_cheerio.js example_urls.txt --resume
```

## So sánh với Python version

| Tính năng | Python (requests) | Python (async) | Node.js (Cheerio) |
|-----------|-------------------|----------------|-------------------|
| Tốc độ | Trung bình | Nhanh | Nhanh |
| Cài đặt | Dễ | Dễ | Dễ |
| Parse HTML | BeautifulSoup | BeautifulSoup | Cheerio |
| Syntax | Python | Python | JavaScript (jQuery-like) |
| Concurrency | Tuần tự | Async/await | Promise.all |

## Cấu trúc dữ liệu output

Giống như Python version:

```json
{
  "course_id": "japanese-n5-course-vn",
  "url": "https://www.udemy.com/course/japanese-n5-course-vn",
  "title": "Khóa học tiếng Nhật Online cấp độ N5 (15 bài)",
  "instructor": {
    "name": "Attain Online Japanese Language School",
    "url": ""
  },
  "rating": {
    "score": 4.5,
    "count": 17
  },
  "students": 68,
  "content": {
    "lectures": 15,
    "video_hours": 2.5,
    "resources": null
  },
  "description": {
    "short": "...",
    "full": "...",
    "requirements": [],
    "target_audience": []
  },
  "metadata": {
    "language": "Tiếng Việt",
    "subtitles": ["Tiếng Việt"],
    "level": "Beginner",
    "last_updated": "November 2023"
  },
  "pricing": {
    "original_price": null,
    "current_price": null,
    "currency": "USD",
    "is_free": false
  },
  "curriculum": [],
  "crawled_at": "2024-01-21T23:50:00.000Z"
}
```

## Ví dụ

### Crawl danh sách khóa học tiếng Nhật

1. Tạo file `japanese_courses.txt`:
```
https://www.udemy.com/course/japanese-n5-course-vn
https://www.udemy.com/course/japanese-n4-course-vn
https://www.udemy.com/course/japanese-n3-course-vn
```

2. Chạy:
```bash
node crawl_list_cheerio.js japanese_courses.txt --max-concurrent 5
```

3. Xem kết quả:
```bash
cat udemy_courses_cheerio.json | jq
```

## Lưu ý

1. **Rate Limiting**: 
   - Mặc định delay 1 giây giữa các request
   - Có thể tăng `--delay` nếu bị block

2. **403 Forbidden**:
   - Udemy có thể chặn requests tự động
   - Cần cookies/session hợp lệ (có thể thêm vào code)

3. **Performance**:
   - Cheerio rất nhanh trong việc parse HTML
   - Có thể crawl hàng trăm khóa học hiệu quả

## Troubleshooting

### Lỗi: "Cannot find module 'axios'"
```bash
npm install
```

### Lỗi: "Cannot find module 'cheerio'"
```bash
npm install cheerio
```

### Lỗi: "403 Forbidden"
- Udemy đang chặn requests
- Cần thêm cookies/session (modify code)

## Kết luận

Cheerio version cung cấp một cách tiếp cận khác để crawl Udemy courses:
- ✅ Syntax quen thuộc (jQuery-like)
- ✅ Performance tốt
- ✅ Dễ maintain
- ✅ Phù hợp cho developers quen với JavaScript/Node.js

**Khuyến nghị:** Chọn version phù hợp với stack công nghệ của bạn:
- **Python developers**: Dùng Python version
- **JavaScript/Node.js developers**: Dùng Cheerio version
