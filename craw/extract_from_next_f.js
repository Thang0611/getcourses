#!/usr/bin/env node
/**
 * Trích xuất curriculum từ Next.js __next_f format
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function extractFromNextF(url) {
    console.log(`\n🔍 Trích xuất curriculum từ: ${url}\n`);
    
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {}
    
    const { gotScraping } = await import('got-scraping');
    const response = await gotScraping({
        url: url,
        method: 'GET',
        http2: true,
        headers: {
            'Cookie': cookies,
            'Referer': url,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        timeout: { request: 30000 }
    });
    
    const $ = cheerio.load(response.body);
    
    // Tìm script chứa __next_f
    let foundScript = null;
    $('script').each((i, elem) => {
        const content = $(elem).html();
        if (content && content.includes('__next_f') && content.includes('curriculum')) {
            foundScript = content;
            return false;
        }
    });
    
    if (!foundScript) {
        console.log('❌ Không tìm thấy script chứa __next_f');
        return;
    }
    
    console.log('✅ Tìm thấy script chứa __next_f\n');
    
    // Parse __next_f format
    // Format: self.__next_f.push([1,"..."])
    const nextFMatches = foundScript.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/g);
    
    if (!nextFMatches || nextFMatches.length === 0) {
        console.log('❌ Không tìm thấy __next_f.push patterns');
        return;
    }
    
    console.log(`✅ Tìm thấy ${nextFMatches.length} __next_f.push entries\n`);
    
    // Tìm entry chứa curriculum
    let curriculumData = null;
    
    for (const match of nextFMatches) {
        // Extract string content
        const stringMatch = match.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/);
        if (!stringMatch) continue;
        
        let jsonString = stringMatch[1];
        
        // Unescape JSON string (Next.js escapes quotes)
        jsonString = jsonString.replace(/\\"/g, '"')
                               .replace(/\\\\/g, '\\')
                               .replace(/\\n/g, '\n')
                               .replace(/\\r/g, '\r')
                               .replace(/\\t/g, '\t');
        
        // Tìm phần chứa curriculum
        if (jsonString.includes('"curriculum"') || jsonString.includes('"sections"')) {
            try {
                // Thử parse toàn bộ
                const data = JSON.parse(jsonString);
                
                // Tìm curriculum trong nested structure
                const findCurriculum = (obj) => {
                    if (typeof obj !== 'object' || obj === null) return null;
                    
                    // Check if this object has curriculum
                    if (obj.curriculum && obj.curriculum.sections) {
                        return obj.curriculum;
                    }
                    
                    // Check if this is the sections array
                    if (Array.isArray(obj) && obj.length > 0 && obj[0].items) {
                        return { sections: obj };
                    }
                    
                    // Check if this object has sections
                    if (obj.sections && Array.isArray(obj.sections)) {
                        return obj;
                    }
                    
                    // Recursively search
                    for (const key in obj) {
                        if (typeof obj[key] === 'object') {
                            const found = findCurriculum(obj[key]);
                            if (found) return found;
                        }
                    }
                    
                    return null;
                };
                
                curriculumData = findCurriculum(data);
                
                if (curriculumData) {
                    console.log('✅ Tìm thấy curriculum data!\n');
                    break;
                }
            } catch (e) {
                // Try to find curriculum in string format
                const curriculumMatch = jsonString.match(/"curriculum"\s*:\s*({[^}]*"sections"\s*:\s*\[[^\]]*\][^}]*})/);
                if (curriculumMatch) {
                    try {
                        curriculumData = JSON.parse(curriculumMatch[1]);
                        console.log('✅ Tìm thấy curriculum data (string match)!\n');
                        break;
                    } catch (e2) {
                        // Continue
                    }
                }
            }
        }
    }
    
    if (curriculumData && curriculumData.sections) {
        const sections = curriculumData.sections;
        console.log(`📚 Tổng số sections: ${sections.length}\n`);
        
        let totalLectures = 0;
        sections.forEach((section, idx) => {
            const lectureCount = section.items ? section.items.length : 0;
            totalLectures += lectureCount;
            if (idx < 5) {
                console.log(`Section ${idx + 1}: ${section.title || 'N/A'}`);
                console.log(`  Lectures: ${lectureCount}`);
                if (section.items && section.items.length > 0) {
                    console.log(`  First: ${section.items[0].title || 'N/A'}`);
                }
                console.log('');
            }
        });
        
        console.log(`📊 Tổng số lectures: ${totalLectures}\n`);
        
        // Format curriculum giống như crawler
        const formattedCurriculum = {
            total_sections: sections.length,
            total_lectures: totalLectures,
            total_duration_seconds: 0,
            sections: sections.map((section, sectionIndex) => {
                const sectionData = {
                    section_id: section.id || String(sectionIndex),
                    section_index: sectionIndex + 1,
                    title: section.title || '',
                    description: section.description || '',
                    type: section.type || 'COURSE_SECTION',
                    lecture_count: section.lectureCount || (section.items ? section.items.length : 0),
                    content_length_seconds: section.contentLength || 0,
                    lectures: []
                };
                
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
                        formattedCurriculum.total_duration_seconds += lectureData.duration_seconds;
                    });
                }
                
                return sectionData;
            })
        };
        
        // Lưu vào file
        await fs.writeFile(
            'curriculum_extracted_next_f.json',
            JSON.stringify(formattedCurriculum, null, 2),
            'utf-8'
        );
        console.log('💾 Đã lưu vào curriculum_extracted_next_f.json\n');
        
        return formattedCurriculum;
    } else {
        console.log('❌ Không tìm thấy sections trong curriculum data');
        if (curriculumData) {
            console.log('Keys:', Object.keys(curriculumData).slice(0, 10));
        }
    }
}

const url = process.argv[2] || 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
extractFromNextF(url).catch(console.error);
