#!/usr/bin/env node
/**
 * Script để fix và extract curriculum từ JSON file
 * Tìm curriculum ở mọi nơi có thể, kể cả trong string
 */

const fs = require('fs').promises;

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

function extractCurriculumFromData(data) {
    const curriculum = {
        total_sections: 0,
        total_lectures: 0,
        total_duration_seconds: 0,
        sections: []
    };

    if (!data) return curriculum;

    const paths = [
        ['props', 'pageProps', 'course', 'curriculum', 'sections'],
        ['props', 'pageProps', 'course', 'curriculum'],
        ['props', 'pageProps', 'course'],
        ['course', 'curriculum', 'sections'],
        ['curriculum', 'sections'],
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
            }
        }
    }

    if (sections && Array.isArray(sections) && sections.length > 0) {
        curriculum.total_sections = sections.length;
        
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

        if (contentCounts) {
            curriculum.total_lectures = contentCounts.lecturesCount || curriculum.total_lectures;
        }
    }

    return curriculum;
}

async function main() {
    const inputFile = process.argv[2] || 'udemy_courses_cheerio.json';
    const outputFile = process.argv[3] || 'udemy_courses_fixed.json';
    
    console.log(`📖 Đang đọc: ${inputFile}\n`);
    
    const content = await fs.readFile(inputFile, 'utf-8');
    const courses = JSON.parse(content);
    
    console.log(`✅ Đã đọc ${courses.length} khóa học\n`);
    
    const results = [];
    
    for (const course of courses) {
        console.log(`📚 ${course.title || course.course_id}`);
        
        let curriculum = course.curriculum || {
            total_sections: 0,
            total_lectures: 0,
            total_duration_seconds: 0,
            sections: []
        };
        
        // Nếu curriculum rỗng, thử tìm trong toàn bộ object
        if (curriculum.total_sections === 0) {
            console.log('  🔍 Đang tìm curriculum trong object...');
            
            // Tìm trong tất cả các fields
            const allFields = JSON.stringify(course);
            
            // Thử tìm JSON string chứa curriculum
            const curriculumMatch = allFields.match(/"curriculum"\s*:\s*\{[^}]*"sections"\s*:\s*\[([\s\S]*?)\]/);
            if (curriculumMatch) {
                console.log('  ✓ Tìm thấy curriculum pattern trong string');
                // Thử parse
                try {
                    const start = allFields.indexOf('"curriculum"');
                    let objStart = start;
                    while (objStart > 0 && allFields[objStart] !== '{') objStart--;
                    
                    if (objStart > 0) {
                        let objEnd = objStart + 1;
                        let depth = 1;
                        while (objEnd < allFields.length && depth > 0) {
                            if (allFields[objEnd] === '{') depth++;
                            if (allFields[objEnd] === '}') depth--;
                            objEnd++;
                        }
                        
                        if (depth === 0) {
                            const objStr = allFields.substring(objStart, objEnd);
                            const parsed = JSON.parse(objStr);
                            const found = extractCurriculumFromData(parsed);
                            if (found.total_sections > 0) {
                                curriculum = found;
                                console.log(`  ✅ Trích xuất được: ${curriculum.total_sections} chương, ${curriculum.total_lectures} bài học`);
                            }
                        }
                    }
                } catch (e) {
                    console.log(`  ⚠️  Lỗi parse: ${e.message}`);
                }
            }
            
            // Thử tìm trong các fields khác
            for (const key in course) {
                if (typeof course[key] === 'string' && course[key].length > 1000) {
                    try {
                        const parsed = JSON.parse(course[key]);
                        const found = extractCurriculumFromData(parsed);
                        if (found.total_sections > 0) {
                            curriculum = found;
                            console.log(`  ✅ Tìm thấy trong field "${key}": ${curriculum.total_sections} chương`);
                            break;
                        }
                    } catch (e) {
                        // Không phải JSON
                    }
                } else if (typeof course[key] === 'object' && course[key] !== null) {
                    const found = extractCurriculumFromData(course[key]);
                    if (found.total_sections > 0) {
                        curriculum = found;
                        console.log(`  ✅ Tìm thấy trong field "${key}": ${curriculum.total_sections} chương`);
                        break;
                    }
                }
            }
            
            if (curriculum.total_sections === 0) {
                console.log('  ❌ Không tìm thấy curriculum');
            }
        } else {
            console.log(`  ✅ Đã có: ${curriculum.total_sections} chương, ${curriculum.total_lectures} bài học`);
        }
        
        results.push({
            ...course,
            curriculum: curriculum
        });
    }
    
    await fs.writeFile(outputFile, JSON.stringify(results, null, 2), 'utf-8');
    console.log(`\n✅ Đã lưu vào: ${outputFile}`);
    
    // Tổng kết
    const totalSections = results.reduce((sum, r) => sum + (r.curriculum.total_sections || 0), 0);
    const totalLectures = results.reduce((sum, r) => sum + (r.curriculum.total_lectures || 0), 0);
    console.log(`\n📊 Tổng: ${totalSections} chương, ${totalLectures} bài học`);
}

main().catch(console.error);
