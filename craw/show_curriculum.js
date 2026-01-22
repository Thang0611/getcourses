#!/usr/bin/env node
/**
 * Script để hiển thị curriculum từ JSON file dạng dễ đọc
 */

const fs = require('fs').promises;

/**
 * Format thời gian từ giây sang giờ:phút:giây
 */
function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
        return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${secs}s`;
    } else {
        return `${secs}s`;
    }
}

/**
 * Hiển thị curriculum
 */
function displayCurriculum(course, curriculum) {
    console.log('\n' + '='.repeat(80));
    console.log(`📚 ${course.title || course.course_id}`);
    console.log(`🔗 ${course.url || 'N/A'}`);
    console.log('='.repeat(80));
    
    if (!curriculum || curriculum.total_sections === 0) {
        console.log('\n❌ Không có dữ liệu curriculum');
        return;
    }
    
    console.log(`\n📊 Tổng quan:`);
    console.log(`   - Số chương: ${curriculum.total_sections}`);
    console.log(`   - Số bài học: ${curriculum.total_lectures}`);
    console.log(`   - Tổng thời lượng: ${formatDuration(curriculum.total_duration_seconds)}`);
    
    if (curriculum.sections && curriculum.sections.length > 0) {
        console.log(`\n📑 Danh sách chương và bài học:\n`);
        
        curriculum.sections.forEach((section, idx) => {
            console.log(`${idx + 1}. ${section.title || `Chương ${section.section_index}`}`);
            if (section.description) {
                console.log(`   Mô tả: ${section.description}`);
            }
            console.log(`   - Số bài: ${section.lecture_count || section.lectures.length}`);
            console.log(`   - Thời lượng: ${formatDuration(section.content_length_seconds)}`);
            
            if (section.lectures && section.lectures.length > 0) {
                section.lectures.forEach((lecture, lidx) => {
                    const typeIcon = lecture.type === 'VIDEO_LECTURE' ? '🎥' : 
                                   lecture.type === 'ARTICLE_LECTURE' ? '📄' : 
                                   lecture.type === 'QUIZ' ? '❓' : '📝';
                    const previewIcon = lecture.is_previewable ? '👁️' : '';
                    const duration = lecture.duration_seconds > 0 ? 
                                   ` (${formatDuration(lecture.duration_seconds)})` : '';
                    
                    console.log(`   ${lidx + 1}. ${typeIcon} ${lecture.title}${duration} ${previewIcon}`);
                    
                    if (lecture.ai_summary) {
                        console.log(`      💡 ${lecture.ai_summary.substring(0, 100)}...`);
                    }
                });
            }
            console.log('');
        });
    }
}

/**
 * Main function
 */
async function main() {
    const inputFile = process.argv[2] || 'udemy_courses_cheerio.json';
    const courseIndex = process.argv[3] ? parseInt(process.argv[3]) : null;
    
    console.log(`📖 Đang đọc file: ${inputFile}\n`);
    
    try {
        const content = await fs.readFile(inputFile, 'utf-8');
        const courses = JSON.parse(content);
        
        console.log(`✅ Đã đọc ${courses.length} khóa học\n`);
        
        if (courseIndex !== null) {
            // Hiển thị một khóa học cụ thể
            if (courseIndex < 1 || courseIndex > courses.length) {
                console.error(`❌ Không tìm thấy khóa học số ${courseIndex}`);
                process.exit(1);
            }
            
            const course = courses[courseIndex - 1];
            displayCurriculum(course, course.curriculum);
        } else {
            // Hiển thị tất cả
            courses.forEach((course, idx) => {
                displayCurriculum(course, course.curriculum);
            });
            
            // Tổng kết
            console.log('\n' + '='.repeat(80));
            console.log('📊 TỔNG KẾT');
            console.log('='.repeat(80));
            
            let totalSections = 0;
            let totalLectures = 0;
            let totalDuration = 0;
            
            courses.forEach((course) => {
                const c = course.curriculum || {};
                totalSections += c.total_sections || 0;
                totalLectures += c.total_lectures || 0;
                totalDuration += c.total_duration_seconds || 0;
            });
            
            console.log(`\nTổng số khóa học: ${courses.length}`);
            console.log(`Tổng số chương: ${totalSections}`);
            console.log(`Tổng số bài học: ${totalLectures}`);
            console.log(`Tổng thời lượng: ${formatDuration(totalDuration)}`);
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

module.exports = { displayCurriculum, formatDuration };
