#!/usr/bin/env node
/**
 * Debug script để kiểm tra cấu trúc dữ liệu từ crawler
 */

const UdemyCheerioCrawler = require('./udemy_crawler_cheerio');
const fs = require('fs').promises;

async function main() {
    const url = 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
    
    console.log('🔍 Debug crawler...\n');
    
    const crawler = new UdemyCheerioCrawler({
        maxConcurrent: 1,
        delay: 2000
    });
    
    await crawler.loadCookies();
    
    console.log('📡 Đang crawl...');
    const courseData = await crawler.crawlCourse(url);
    
    if (!courseData) {
        console.log('❌ Crawl trả về null');
        return;
    }
    
    console.log('\n✅ Crawl thành công\n');
    console.log('📊 Cấu trúc dữ liệu:');
    console.log(`- course_id: ${courseData.course_id}`);
    console.log(`- title: ${courseData.title}`);
    console.log(`- curriculum.total_sections: ${courseData.curriculum?.total_sections || 0}`);
    console.log(`- curriculum.sections.length: ${courseData.curriculum?.sections?.length || 0}`);
    
    // Debug: Kiểm tra nếu có windowData trong response
    // Lưu toàn bộ response để kiểm tra
    await fs.writeFile(
        'debug_crawl_response.json',
        JSON.stringify(courseData, null, 2),
        'utf-8'
    );
    console.log('\n💾 Đã lưu response vào: debug_crawl_response.json');
    
    // Thử extract trực tiếp từ HTML
    console.log('\n🔍 Đang kiểm tra extractCurriculum function...');
    
    // Tạo một test với mock data để xem function hoạt động thế nào
    const testData = {
        windowData: [{
            props: {
                pageProps: {
                    course: {
                        curriculum: {
                            sections: [
                                {
                                    id: 'test1',
                                    title: 'Test Section',
                                    items: [
                                        { id: 'l1', title: 'Test Lecture', type: 'VIDEO_LECTURE', durationInSeconds: 100 }
                                    ]
                                }
                            ]
                        }
                    }
                }
            }
        }]
    };
    
    const testCurriculum = crawler.extractCurriculum(testData);
    console.log(`Test extractCurriculum: ${testCurriculum.total_sections} sections`);
    
    if (testCurriculum.total_sections === 0) {
        console.log('⚠️  extractCurriculum function có vấn đề!');
    } else {
        console.log('✅ extractCurriculum function hoạt động tốt');
    }
}

main().catch(console.error);
