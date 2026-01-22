#!/usr/bin/env node
/**
 * Script sử dụng crawler hiện có để re-crawl và trích xuất curriculum
 */

const UdemyCheerioCrawler = require('./udemy_crawler_cheerio');
const fs = require('fs').promises;

async function main() {
    const inputFile = process.argv[2] || 'udemy_courses_cheerio.json';
    const outputFile = process.argv[3] || 'udemy_courses_with_curriculum.json';
    
    console.log(`📖 Đang đọc file: ${inputFile}\n`);
    
    try {
        const content = await fs.readFile(inputFile, 'utf-8');
        const courses = JSON.parse(content);
        
        console.log(`✅ Đã đọc ${courses.length} khóa học\n`);
        
        const crawler = new UdemyCheerioCrawler({
            maxConcurrent: 1,
            delay: 3000
        });
        
        await crawler.loadCookies();
        
        const results = [];
        
        for (let i = 0; i < courses.length; i++) {
            const course = courses[i];
            console.log(`\n[${i + 1}/${courses.length}] ${course.title || course.course_id}`);
            
            let curriculum = course.curriculum || {
                total_sections: 0,
                total_lectures: 0,
                total_duration_seconds: 0,
                sections: []
            };
            
            // Nếu curriculum rỗng, re-crawl
            if (curriculum.total_sections === 0 || curriculum.sections.length === 0) {
                if (course.url) {
                    console.log(`  📡 Đang crawl lại để lấy curriculum...`);
                    try {
                        const newCourseData = await crawler.crawlCourse(course.url);
                        
                        if (newCourseData) {
                            console.log(`  ✓ Crawl thành công`);
                            if (newCourseData.curriculum) {
                                console.log(`  ✓ Có curriculum object`);
                                console.log(`    - total_sections: ${newCourseData.curriculum.total_sections}`);
                                console.log(`    - sections.length: ${newCourseData.curriculum.sections?.length || 0}`);
                                
                                if (newCourseData.curriculum.sections && newCourseData.curriculum.sections.length > 0) {
                                    curriculum = newCourseData.curriculum;
                                    console.log(`  ✅ Đã trích xuất: ${curriculum.total_sections} chương, ${curriculum.total_lectures} bài học`);
                                } else {
                                    console.log(`  ⚠️  Curriculum object rỗng - không có sections`);
                                    // Debug: Kiểm tra windowData
                                    if (newCourseData.windowData) {
                                        console.log(`  🔍 Debug: Có windowData, đang kiểm tra...`);
                                    }
                                }
                            } else {
                                console.log(`  ⚠️  Không có curriculum trong response`);
                            }
                        } else {
                            console.log(`  ❌ Crawl trả về null - có thể bị chặn hoặc lỗi`);
                        }
                    } catch (error) {
                        console.log(`  ❌ Lỗi khi crawl: ${error.message}`);
                    }
                } else {
                    console.log(`  ⚠️  Không có URL để crawl`);
                }
            } else {
                console.log(`  ✅ Đã có: ${curriculum.total_sections} chương, ${curriculum.total_lectures} bài học`);
            }
            
            // Cập nhật curriculum
            const updatedCourse = {
                ...course,
                curriculum: curriculum
            };
            
            results.push(updatedCourse);
        }
        
        // Lưu kết quả
        await fs.writeFile(
            outputFile,
            JSON.stringify(results, null, 2),
            'utf-8'
        );
        
        console.log(`\n✅ Đã lưu kết quả vào: ${outputFile}`);
        
        // Tổng kết
        console.log('\n📊 Tổng kết:');
        let totalSections = 0;
        let totalLectures = 0;
        
        results.forEach((r, i) => {
            const c = r.curriculum;
            totalSections += c.total_sections || 0;
            totalLectures += c.total_lectures || 0;
            const status = (c.total_sections || 0) > 0 ? '✅' : '❌';
            console.log(`  ${status} ${i + 1}. ${r.title || r.course_id}: ${c.total_sections || 0} chương, ${c.total_lectures || 0} bài học`);
        });
        
        console.log(`\n  Tổng: ${totalSections} chương, ${totalLectures} bài học`);
        
    } catch (error) {
        console.error('❌ Lỗi:', error);
        process.exit(1);
    }
}

// Run
if (require.main === module) {
    main().catch(console.error);
}
