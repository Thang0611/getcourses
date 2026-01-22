# Phân tích trang Udemy để crawl curriculum

## URL phân tích
https://www.udemy.com/course/the-complete-web-development-bootcamp/

## Cấu trúc trang web

### 1. Format dữ liệu
Udemy sử dụng **Next.js** với format `__next_f.push()` để load dữ liệu động. Curriculum data được embed trong script tags với format:

```javascript
self.__next_f.push([1,"{...JSON string...}"])
```

### 2. Vị trí curriculum data
- **Không có** `script#__NEXT_DATA__` tag
- Curriculum data nằm trong script tag lớn (>50KB) chứa `__next_f.push()`
- Data được escape và stringify trong JSON string

### 3. Cấu trúc curriculum
```json
{
  "curriculum": {
    "sections": [
      {
        "id": "...",
        "title": "Section Title",
        "type": "COURSE_SECTION",
        "items": [
          {
            "id": "...",
            "title": "Lecture Title",
            "type": "VIDEO_LECTURE",
            "durationInSeconds": 123,
            "isPreviewable": false,
            "aiSummary": "..."
          }
        ],
        "lectureCount": 10,
        "contentLength": 1234
      }
    ],
    "contentCounts": {
      "lecturesCount": 374,
      "quizzesCount": 5
    }
  }
}
```

## Giải pháp đã implement

### 1. Cập nhật `extractJsonData()` method
Thêm logic để parse `__next_f.push()` format:
- Tìm pattern: `self.__next_f.push([1,"..."])`
- Unescape JSON string
- Parse và tìm curriculum trong nested structure
- Wrap trong course object để tương thích với `extractCurriculum()`

### 2. Các file hỗ trợ
- `analyze_course_structure.js` - Phân tích cấu trúc trang
- `extract_from_next_f.js` - Trích xuất từ __next_f format
- `inspect_script_content.js` - Kiểm tra nội dung script tags

## Kết quả

Sau khi cập nhật, crawler có thể:
- ✅ Tìm thấy script chứa `__next_f.push()`
- ✅ Parse và extract curriculum data
- ✅ Format thành structure chuẩn với sections và lectures

## Cách sử dụng

```bash
# Crawl một khóa học
node udemy_crawler_cheerio.js "https://www.udemy.com/course/the-complete-web-development-bootcamp/"

# Output sẽ chứa:
# - curriculum.total_sections
# - curriculum.total_lectures  
# - curriculum.sections[] với lectures[]
```

## Lưu ý
- Cần cookies hợp lệ trong `cookies.txt` để truy cập đầy đủ dữ liệu
- Một số khóa học có thể yêu cầu đăng nhập để xem curriculum đầy đủ
