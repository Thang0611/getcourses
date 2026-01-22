#!/usr/bin/env node
/**
 * Script để re-crawl và trích xuất curriculum từ các khóa học trong JSON
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

/**
 * Tìm nested object
 */
function findNested(obj, keys) {
    let current = obj;
    for (const key of keys) {
        if (current && typeof current === 'object' && key in current) {
            current = current[key];
        } else {
            return null;
        }
    }
    return current;
}

/**
 * Trích xuất curriculum từ __NEXT_DATA__
 */
function extractCurriculum(jsonData) {
    const curriculum = {
        total_sections: 0,
        total_lectures: 0,
        total_duration_seconds: 0,
        sections: []
    };

    if (!jsonData) {
        return curriculum;
    }

    // Các paths có thể chứa curriculum
    const paths = [
        ['props', 'pageProps', 'course', 'curriculum', 'sections'],
        ['props', 'pageProps', 'course', 'curriculum'],
        ['props', 'pageProps', 'course'],
    ];

    let sections = null;
    let contentCounts = null;

    for (const path of paths) {
        const found = findNested(jsonData, path);
        if (found) {
            if (Array.isArray(found)) {
                sections = found;
                break;
            } else if (found.sections && Array.isArray(found.sections)) {
                sections = found.sections;
                if (found.contentCounts) {
                    contentCounts = found.contentCounts;
                }
                break;
            } else if (found.curriculum) {
                if (found.curriculum.sections && Array.isArray(found.curriculum.sections)) {
                    sections = found.curriculum.sections;
                    if (found.curriculum.contentCounts) {
                        contentCounts = found.curriculum.contentCounts;
                    }
                    break;
                }
            } else if (found.contentCounts) {
                contentCounts = found.contentCounts;
            }
        }
    }

    if (sections && Array.isArray(sections)) {
        curriculum.total_sections = sections.length;
        
        sections.forEach((section, sectionIndex) => {
            const sectionData = {
                section_id: section.id || String(sectionIndex),
                section_index: sectionIndex + 1,
                title: section.title || '',
                description: section.description || '',
                type: section.type || 'COURSE_SECTION',
                lecture_count: section.lectureCount || (section.items?.length || 0),
                content_length_seconds: section.contentLength || 0,
                lectures: []
            };

            // Extract lectures trong section
            if (section.items && Array.isArray(section.items)) {
                section.items.forEach((lecture, lectureIndex) => {
                    const lectureData = {
                        lecture_id: lecture.id || String(lectureIndex),
                        lecture_index: lectureIndex + 1,
                        title: lecture.title || '',
                        type: lecture.type || 'LECTURE',
                        duration_seconds: lecture.durationInSeconds || 0,
                        is_previewable: lecture.isPreviewable || false,
                        thumbnail: lecture.thumbnail || lecture.images?.thumbnail || null,
                        url_landing: lecture.urlLanding || '',
                        url_enroll: lecture.urlAutoEnroll || '',
                        ai_summary: lecture.aiSummary || null
                    };

                    sectionData.lectures.push(lectureData);
                    curriculum.total_lectures++;
                    curriculum.total_duration_seconds += lectureData.duration_seconds;
                });
            }

            curriculum.sections.push(sectionData);
        });

        // Cập nhật từ contentCounts nếu có
        if (contentCounts) {
            curriculum.total_lectures = contentCounts.lecturesCount || curriculum.total_lectures;
        }
    }

    return curriculum;
}

/**
 * Crawl curriculum từ URL
 */
async function crawlCurriculum(url) {
    try {
        // Load cookies
        let cookies = '';
        try {
            cookies = await fs.readFile('cookies.txt', 'utf-8');
        } catch (e) {
            console.log('  ⚠️  Không tìm thấy cookies.txt');
        }

        console.log(`  📡 Đang fetch: ${url}`);
        
        // Dynamic import got-scraping (ESM module)
        const { gotScraping } = await import('got-scraping');
        
        const response = await gotScraping({
            url: url,
            method: 'GET',
            http2: true,
            headerGeneratorOptions: {
                browsers: [{ name: 'chrome', minVersion: 110 }],
                devices: ['desktop'],
                operatingSystems: ['windows'],
            },
            headers: {
                'Cookie': cookies,
                'Referer': url,
                'Accept-Language': 'en-US,en;q=0.9,vi-VN;q=0.8,vi;q=0.7',
                'Cache-Control': 'no-cache',
                'Upgrade-Insecure-Requests': '1',
            },
            https: { rejectUnauthorized: false },
            retry: { limit: 0 },
            timeout: { request: 30000 }
        });

        if (response.statusCode !== 200) {
            throw new Error(`HTTP ${response.statusCode}`);
        }

        const $ = cheerio.load(response.body);
        
        // Tìm __NEXT_DATA__
        const nextDataScript = $('script#__NEXT_DATA__').html();
        if (!nextDataScript) {
            throw new Error('Không tìm thấy __NEXT_DATA__');
        }

        const nextData = JSON.parse(nextDataScript);
        const curriculum = extractCurriculum(nextData);
        
        return curriculum;
    } catch (error) {
        console.error(`  ❌ Lỗi: ${error.message}`);
        return null;
    }
}

/**
 * Main function
 */
async function main() {
    const inputFile = process.argv[2] || 'udemy_courses_cheerio.json';
    const outputFile = process.argv[3] || 'udemy_courses_with_curriculum.json';
    
    console.log(`📖 Đang đọc file: ${inputFile}\n`);
    
    try {
        const content = await fs.readFile(inputFile, 'utf-8');
        const courses = JSON.parse(content);
        
        console.log(`✅ Đã đọc ${courses.length} khóa học\n`);
        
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
                    const newCurriculum = await crawlCurriculum(course.url);
                    if (newCurriculum && newCurriculum.sections.length > 0) {
                        curriculum = newCurriculum;
                        console.log(`  ✅ Đã trích xuất: ${curriculum.total_sections} chương, ${curriculum.total_lectures} bài học`);
                    } else {
                        console.log(`  ❌ Không thể trích xuất curriculum`);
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
            
            // Delay giữa các requests
            if (i < courses.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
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
            totalSections += c.total_sections;
            totalLectures += c.total_lectures;
            const status = c.total_sections > 0 ? '✅' : '❌';
            console.log(`  ${status} ${i + 1}. ${r.title || r.course_id}: ${c.total_sections} chương, ${c.total_lectures} bài học`);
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

module.exports = { crawlCurriculum, extractCurriculum };
