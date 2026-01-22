#!/usr/bin/env node
/**
 * Script test để hiển thị thông tin khóa học từ file JSON
 */

const fs = require('fs').promises;

async function displayCourseInfo(filename) {
    try {
        const content = await fs.readFile(filename, 'utf-8');
        const courseData = JSON.parse(content);
        
        console.log('\n' + '='.repeat(60));
        console.log('📚 THÔNG TIN KHÓA HỌC');
        console.log('='.repeat(60));
        
        console.log(`\n🎯 Tiêu đề: ${courseData.title || 'N/A'}`);
        console.log(`🔗 URL: ${courseData.url}`);
        console.log(`🆔 Course ID: ${courseData.course_id || 'N/A'}`);
        
        console.log(`\n👨‍🏫 Giảng viên: ${courseData.instructor?.name || 'N/A'}`);
        if (courseData.instructor?.url) {
            console.log(`   URL: ${courseData.instructor.url}`);
        }
        
        console.log(`\n⭐ Đánh giá: ${courseData.rating?.score || 'N/A'}/5.0`);
        console.log(`   Số lượng đánh giá: ${courseData.rating?.count || 0}`);
        if (courseData.students) {
            console.log(`👥 Học viên: ${courseData.students.toLocaleString()}`);
        }
        
        console.log(`\n📊 Nội dung:`);
        console.log(`   - Số chương: ${courseData.curriculum?.total_sections || 0}`);
        console.log(`   - Số bài học: ${courseData.curriculum?.total_lectures || 0}`);
        console.log(`   - Thời lượng video: ${courseData.content?.video_hours || 'N/A'} giờ`);
        console.log(`   - Tổng thời lượng: ${courseData.curriculum?.total_duration_seconds ? Math.floor(courseData.curriculum.total_duration_seconds / 3600) + 'h ' + Math.floor((courseData.curriculum.total_duration_seconds % 3600) / 60) + 'm' : 'N/A'}`);
        
        console.log(`\n💰 Giá: ${courseData.pricing?.is_free ? 'Miễn phí' : (courseData.pricing?.current_price ? '$' + courseData.pricing.current_price : 'N/A')}`);
        
        console.log(`\n🌐 Metadata:`);
        console.log(`   - Ngôn ngữ: ${courseData.metadata?.language || 'N/A'}`);
        console.log(`   - Cấp độ: ${courseData.metadata?.level || 'N/A'}`);
        if (courseData.metadata?.last_updated) {
            console.log(`   - Cập nhật lần cuối: ${courseData.metadata.last_updated}`);
        }
        
        if (courseData.description?.short) {
            console.log(`\n📝 Mô tả ngắn:`);
            const shortDesc = courseData.description.short.replace(/<[^>]*>/g, '').substring(0, 200);
            console.log(`   ${shortDesc}${courseData.description.short.length > 200 ? '...' : ''}`);
        }
        
        if (courseData.curriculum?.sections && courseData.curriculum.sections.length > 0) {
            console.log(`\n📚 Danh sách chương (${courseData.curriculum.sections.length} chương):`);
            courseData.curriculum.sections.forEach((section, index) => {
                console.log(`\n   ${index + 1}. ${section.title || 'N/A'}`);
                console.log(`      - Số bài học: ${section.lecture_count || 0}`);
                console.log(`      - Thời lượng: ${section.content_length_seconds ? Math.floor(section.content_length_seconds / 60) + ' phút' : 'N/A'}`);
                if (section.lectures && section.lectures.length > 0) {
                    console.log(`      - Bài học đầu tiên: ${section.lectures[0].title || 'N/A'}`);
                }
            });
        }
        
        console.log(`\n⏰ Thời gian lấy dữ liệu: ${courseData.fetched_at || 'N/A'}`);
        console.log('\n' + '='.repeat(60));
        
    } catch (error) {
        console.error('❌ Lỗi:', error.message);
        process.exit(1);
    }
}

async function main() {
    const filename = process.argv[2] || 'test_course_info.json';
    
    if (!filename) {
        console.error('❌ Vui lòng cung cấp tên file JSON');
        console.error('   Ví dụ: node test_course_info.js test_course_info.json');
        process.exit(1);
    }
    
    await displayCourseInfo(filename);
}

if (require.main === module) {
    main().catch(console.error);
}

module.exports = { displayCourseInfo };
