# Hướng dẫn trích xuất Curriculum từ Udemy

## Phân tích trang web

### URL mẫu
https://www.udemy.com/course/the-complete-web-development-bootcamp/

### Cấu trúc dữ liệu

1. **Format**: Next.js với `__next_f.push()` 
2. **Vị trí**: Script tag lớn (>50KB) chứa `self.__next_f.push([1,"..."])`
3. **Cấu trúc JSON**: 
   - Format: `"22:[\"$\",\"$L24\",null,{...actual JSON...}]"`
   - JSON thực tế nằm sau `null,`
   - Curriculum nằm trong `course.curriculum.sections`

### Cấu trúc Curriculum

```json
{
  "course": {
    "curriculum": {
      "sections": [
        {
          "id": "section_id",
          "title": "Section Title",
          "type": "COURSE_SECTION",
          "items": [
            {
              "id": "lecture_id",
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
        "lecturesCount": 374
      }
    }
  }
}
```

## Các file hỗ trợ

1. **udemy_crawler_cheerio.js** - Crawler chính (đã cập nhật để hỗ trợ __next_f format)
2. **analyze_course_structure.js** - Phân tích cấu trúc trang
3. **extract_from_next_f.js** - Trích xuất từ __next_f format
4. **inspect_script_content.js** - Kiểm tra nội dung script tags

## Cách sử dụng

### Crawl một khóa học
```bash
node udemy_crawler_cheerio.js "https://www.udemy.com/course/the-complete-web-development-bootcamp/"
```

### Output format
```json
{
  "curriculum": {
    "total_sections": 50,
    "total_lectures": 374,
    "total_duration_seconds": 222832,
    "sections": [
      {
        "section_id": "...",
        "section_index": 1,
        "title": "Section Title",
        "lecture_count": 10,
        "lectures": [
          {
            "lecture_id": "...",
            "lecture_index": 1,
            "title": "Lecture Title",
            "type": "VIDEO_LECTURE",
            "duration_seconds": 123,
            "is_previewable": false
          }
        ]
      }
    ]
  }
}
```

## Lưu ý

1. **Cookies**: Cần cookies hợp lệ trong `cookies.txt` để truy cập đầy đủ dữ liệu
2. **Format thay đổi**: Udemy có thể thay đổi format, cần cập nhật logic nếu không hoạt động
3. **Rate limiting**: Tránh crawl quá nhanh để không bị chặn

## Troubleshooting

### Không tìm thấy curriculum
- Kiểm tra cookies có hợp lệ không
- Kiểm tra xem trang có yêu cầu đăng nhập không
- Chạy `analyze_course_structure.js` để xem cấu trúc trang

### Parse error
- Kiểm tra format của __next_f.push có thay đổi không
- Xem `script_content_full.txt` để debug

## Next steps

Để hoàn thiện việc trích xuất:
1. Cải thiện logic unescape JSON string
2. Xử lý các edge cases trong format
3. Thêm error handling tốt hơn
4. Test với nhiều khóa học khác nhau
