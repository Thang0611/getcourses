#!/usr/bin/env node
/**
 * Script để phân tích và hiển thị metadata từ JSON file
 */

const fs = require('fs').promises;

async function main() {
    const inputFile = process.argv[2] || 'udemy_courses_cheerio.json';
    
    console.log(`📖 Đang phân tích file: ${inputFile}\n`);
    
    try {
        const content = await fs.readFile(inputFile, 'utf-8');
        const courses = JSON.parse(content);
        
        console.log(`✅ Đã đọc ${courses.length} khóa học\n`);
        console.log('='.repeat(80));
        
        courses.forEach((course, idx) => {
            console.log(`\n[${idx + 1}] ${course.title || course.course_id}`);
            console.log('-'.repeat(80));
            console.log(`🔗 URL: ${course.url || 'N/A'}`);
            console.log(`🆔 Course ID: ${course.course_id || 'N/A'}`);
            
            if (course.instructor) {
                console.log(`👤 Giảng viên: ${course.instructor.name || 'N/A'}`);
                if (course.instructor.url) {
                    console.log(`   URL: ${course.instructor.url}`);
                }
            }
            
            if (course.rating) {
                console.log(`⭐ Đánh giá: ${course.rating.score || 'N/A'}/5.0 (${course.rating.count || 0} đánh giá)`);
            }
            
            if (course.students) {
                console.log(`👥 Học viên: ${course.students.toLocaleString()}`);
            }
            
            if (course.content) {
                console.log(`📚 Nội dung:`);
                console.log(`   - Bài học: ${course.content.lectures || 'N/A'}`);
                console.log(`   - Giờ video: ${course.content.video_hours || 'N/A'}`);
            }
            
            if (course.metadata) {
                console.log(`📋 Metadata:`);
                if (course.metadata.language) {
                    console.log(`   - Ngôn ngữ: ${course.metadata.language}`);
                }
                if (course.metadata.level) {
                    console.log(`   - Cấp độ: ${course.metadata.level}`);
                }
                if (course.metadata.subtitles && course.metadata.subtitles.length > 0) {
                    console.log(`   - Phụ đề: ${course.metadata.subtitles.join(', ')}`);
                }
            }
            
            if (course.pricing) {
                console.log(`💰 Giá:`);
                if (course.pricing.is_free) {
                    console.log(`   - Miễn phí: Có`);
                } else {
                    console.log(`   - Giá gốc: ${course.pricing.original_price || 'N/A'}`);
                    console.log(`   - Giá hiện tại: ${course.pricing.current_price || 'N/A'} ${course.pricing.currency || ''}`);
                }
            }
            
            // Curriculum
            const curriculum = course.curriculum || {};
            console.log(`\n📑 Curriculum:`);
            if (curriculum.total_sections > 0) {
                console.log(`   ✅ ${curriculum.total_sections} chương, ${curriculum.total_lectures} bài học`);
                console.log(`   - Tổng thời lượng: ${Math.floor((curriculum.total_duration_seconds || 0) / 3600)}h ${Math.floor(((curriculum.total_duration_seconds || 0) % 3600) / 60)}m`);
                
                if (curriculum.sections && curriculum.sections.length > 0) {
                    console.log(`\n   Danh sách chương:`);
                    curriculum.sections.forEach((section, sidx) => {
                        console.log(`   ${sidx + 1}. ${section.title || `Chương ${section.section_index}`} (${section.lecture_count || section.lectures.length} bài)`);
                    });
                }
            } else {
                console.log(`   ❌ Không có dữ liệu curriculum`);
                console.log(`   💡 Gợi ý: Chạy script re-crawl để lấy curriculum:`);
                console.log(`      node extract_curriculum_from_crawler.js`);
            }
            
            if (course.crawled_at) {
                console.log(`\n🕐 Crawled at: ${course.crawled_at}`);
            }
        });
        
        // Tổng kết
        console.log('\n' + '='.repeat(80));
        console.log('📊 TỔNG KẾT');
        console.log('='.repeat(80));
        
        let totalSections = 0;
        let totalLectures = 0;
        let totalDuration = 0;
        let coursesWithCurriculum = 0;
        
        courses.forEach((course) => {
            const c = course.curriculum || {};
            if (c.total_sections > 0) {
                coursesWithCurriculum++;
            }
            totalSections += c.total_sections || 0;
            totalLectures += c.total_lectures || 0;
            totalDuration += c.total_duration_seconds || 0;
        });
        
        console.log(`\nTổng số khóa học: ${courses.length}`);
        console.log(`Khóa học có curriculum: ${coursesWithCurriculum}/${courses.length}`);
        console.log(`Tổng số chương: ${totalSections}`);
        console.log(`Tổng số bài học: ${totalLectures}`);
        console.log(`Tổng thời lượng: ${Math.floor(totalDuration / 3600)}h ${Math.floor((totalDuration % 3600) / 60)}m`);
        
        if (coursesWithCurriculum === 0) {
            console.log(`\n⚠️  CẢNH BÁO: Không có khóa học nào có dữ liệu curriculum!`);
            console.log(`\n💡 Để lấy curriculum, bạn có thể:`);
            console.log(`   1. Kiểm tra file cookies.txt có hợp lệ không`);
            console.log(`   2. Chạy: node extract_curriculum_from_crawler.js`);
            console.log(`   3. Hoặc re-crawl toàn bộ: node udemy_crawler_cheerio.js <URL>`);
        }
        
    } catch (error) {
        console.error('❌ Lỗi:', error);
        process.exit(1);
    }
}

// Run
if (require.main === module) {
    main().catch(console.error);
}

module.exports = { main };
