#!/usr/bin/env node
/**
 * Script để phân tích và trích xuất tất cả các chương và bài học từ JSON metadata
 */

const fs = require('fs').promises;
const path = require('path');

/**
 * Tìm kiếm nested object trong cấu trúc dữ liệu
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
 * Tìm tất cả các paths đến một key trong object
 */
function findAllPaths(obj, targetKey, currentPath = []) {
    const paths = [];
    
    if (obj === null || obj === undefined) {
        return paths;
    }
    
    if (typeof obj !== 'object') {
        return paths;
    }
    
    if (Array.isArray(obj)) {
        obj.forEach((item, index) => {
            paths.push(...findAllPaths(item, targetKey, [...currentPath, index]));
        });
        return paths;
    }
    
    // Kiểm tra key hiện tại
    if (targetKey in obj) {
        paths.push([...currentPath, targetKey]);
    }
    
    // Đệ quy vào các keys khác
    for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
            paths.push(...findAllPaths(obj[key], targetKey, [...currentPath, key]));
        }
    }
    
    return paths;
}

/**
 * Trích xuất curriculum từ windowData
 */
function extractCurriculumFromWindowData(windowData) {
    const curriculum = {
        total_sections: 0,
        total_lectures: 0,
        total_duration_seconds: 0,
        sections: []
    };

    if (!windowData) {
        return curriculum;
    }

    // Nếu windowData là string, parse nó
    let data = windowData;
    if (typeof windowData === 'string') {
        try {
            data = JSON.parse(windowData);
        } catch (e) {
            console.error('Lỗi parse windowData string:', e.message);
            return curriculum;
        }
    }

    // Nếu là array, thử từng phần tử
    if (Array.isArray(data)) {
        for (const item of data) {
            const result = extractCurriculumFromWindowData(item);
            if (result.sections.length > 0) {
                return result;
            }
        }
        return curriculum;
    }

    // Các paths có thể chứa curriculum
    const paths = [
        ['props', 'pageProps', 'course', 'curriculum', 'sections'],
        ['props', 'pageProps', 'course', 'curriculum'],
        ['props', 'pageProps', 'course'],
        ['props', 'pageProps'],
        ['course', 'curriculum', 'sections'],
        ['course', 'curriculum'],
        ['curriculum', 'sections'],
        ['curriculum'],
        ['sections']
    ];

    let sections = null;
    let contentCounts = null;

    for (const path of paths) {
        const found = findNested(data, path);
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
 * Tìm và parse windowData từ string trong JSON
 */
function findAndParseWindowData(courseData) {
    // Tìm trong tất cả các fields
    const searchFields = ['windowData', 'rawData', 'html', 'body'];
    
    for (const field of searchFields) {
        if (courseData[field]) {
            let data = courseData[field];
            
            // Nếu là string, thử parse
            if (typeof data === 'string') {
                // Tìm __NEXT_DATA__ trong string
                const nextDataMatch = data.match(/__NEXT_DATA__\s*=\s*({[\s\S]*?})(?:\s*;|\s*$)/);
                if (nextDataMatch) {
                    try {
                        const parsed = JSON.parse(nextDataMatch[1]);
                        return extractCurriculumFromWindowData(parsed);
                    } catch (e) {
                        // Ignore
                    }
                }
                
                // Thử parse toàn bộ string
                try {
                    const parsed = JSON.parse(data);
                    const result = extractCurriculumFromWindowData(parsed);
                    if (result.sections.length > 0) {
                        return result;
                    }
                } catch (e) {
                    // Ignore
                }
            } else {
                const result = extractCurriculumFromWindowData(data);
                if (result.sections.length > 0) {
                    return result;
                }
            }
        }
    }
    
    return null;
}

/**
 * Tìm curriculum data trong stringified JSON
 */
function findCurriculumInStringifiedData(courseData) {
    // Convert toàn bộ courseData thành string để tìm
    const jsonString = JSON.stringify(courseData);
    
    // Tìm pattern sections với items
    const sectionPatterns = [
        /"sections"\s*:\s*\[([\s\S]*?)\]/,
        /"curriculum"\s*:\s*\{[\s\S]*?"sections"\s*:\s*\[([\s\S]*?)\]/,
    ];
    
    for (const pattern of sectionPatterns) {
        const match = jsonString.match(pattern);
        if (match) {
            try {
                // Thử extract và parse
                const sectionsStr = '[' + match[1] + ']';
                const sections = JSON.parse(sectionsStr);
                
                if (Array.isArray(sections) && sections.length > 0) {
                    const curriculum = {
                        total_sections: sections.length,
                        total_lectures: 0,
                        total_duration_seconds: 0,
                        sections: []
                    };
                    
                    sections.forEach((section, idx) => {
                        const sectionData = {
                            section_id: section.id || String(idx),
                            section_index: idx + 1,
                            title: section.title || '',
                            description: section.description || '',
                            type: section.type || 'COURSE_SECTION',
                            lecture_count: section.lectureCount || (section.items?.length || 0),
                            content_length_seconds: section.contentLength || 0,
                            lectures: []
                        };
                        
                        if (section.items && Array.isArray(section.items)) {
                            section.items.forEach((lecture, lidx) => {
                                const lectureData = {
                                    lecture_id: lecture.id || String(lidx),
                                    lecture_index: lidx + 1,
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
                    
                    return curriculum;
                }
            } catch (e) {
                // Ignore parse errors
            }
        }
    }
    
    return null;
}

/**
 * Main function
 */
async function main() {
    const inputFile = process.argv[2] || 'udemy_courses_cheerio.json';
    const outputFile = process.argv[3] || 'curriculum_extracted.json';
    
    console.log(`📖 Đang đọc file: ${inputFile}`);
    
    try {
        const content = await fs.readFile(inputFile, 'utf-8');
        const courses = JSON.parse(content);
        
        console.log(`✅ Đã đọc ${courses.length} khóa học\n`);
        
        const results = [];
        
        for (let i = 0; i < courses.length; i++) {
            const course = courses[i];
            console.log(`\n[${i + 1}/${courses.length}] Xử lý: ${course.title || course.course_id}`);
            
            let curriculum = course.curriculum || {
                total_sections: 0,
                total_lectures: 0,
                total_duration_seconds: 0,
                sections: []
            };
            
            // Nếu curriculum rỗng, thử tìm trong windowData hoặc stringified data
            if (curriculum.total_sections === 0 || curriculum.sections.length === 0) {
                console.log('  ⚠️  Curriculum rỗng, đang tìm trong dữ liệu...');
                
                // Thử 1: Tìm trong windowData
                let foundCurriculum = findAndParseWindowData(course);
                
                // Thử 2: Tìm trong stringified JSON
                if (!foundCurriculum || foundCurriculum.sections.length === 0) {
                    foundCurriculum = findCurriculumInStringifiedData(course);
                }
                
                if (foundCurriculum && foundCurriculum.sections.length > 0) {
                    curriculum = foundCurriculum;
                    console.log(`  ✅ Tìm thấy ${curriculum.total_sections} chương, ${curriculum.total_lectures} bài học`);
                } else {
                    console.log('  ❌ Không tìm thấy curriculum. Có thể cần re-crawl khóa học.');
                    console.log(`     URL: ${course.url}`);
                }
            } else {
                console.log(`  ✅ Đã có ${curriculum.total_sections} chương, ${curriculum.total_lectures} bài học`);
            }
            
            // Tạo output với thông tin đầy đủ
            const courseResult = {
                course_id: course.course_id,
                title: course.title,
                url: course.url,
                curriculum: curriculum
            };
            
            results.push(courseResult);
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
            console.log(`  ${i + 1}. ${r.title || r.course_id}: ${c.total_sections} chương, ${c.total_lectures} bài học`);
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

module.exports = { extractCurriculumFromWindowData, findAndParseWindowData };
