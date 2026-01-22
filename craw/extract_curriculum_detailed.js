#!/usr/bin/env node
/**
 * Script chi tiết để trích xuất curriculum từ trang Udemy
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function extractCurriculumDetailed(url) {
    console.log(`\n🔍 Trích xuất curriculum từ: ${url}\n`);
    
    // Load cookies
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {
        console.log('⚠️  Không có cookies file');
    }
    
    console.log('📥 Đang tải trang...');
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
    
    // Tìm script tag lớn chứa curriculum
    console.log('🔎 Đang tìm script chứa curriculum...\n');
    let curriculumData = null;
    
    $('script').each((i, elem) => {
        const content = $(elem).html();
        if (!content) return;
        
        // Tìm script lớn có chứa curriculum và sections
        if (content.length > 50000 && 
            content.includes('curriculum') && 
            content.includes('sections')) {
            
            console.log(`✅ Tìm thấy script lớn (${(content.length / 1024).toFixed(2)} KB)`);
            
            // Thử nhiều cách parse
            // 1. Tìm JSON object chứa curriculum
            const patterns = [
                // Pattern 1: {"curriculum": {...}}
                /"curriculum"\s*:\s*({[^}]*"sections"\s*:\s*\[[^\]]*\][^}]*})/s,
                // Pattern 2: "sections": [...]
                /"sections"\s*:\s*(\[[^\]]*\])/s,
                // Pattern 3: Tìm object lớn chứa cả curriculum và sections
                /({[^{}]*"curriculum"[^{}]*"sections"[^{}]*})/s,
            ];
            
            for (const pattern of patterns) {
                const match = content.match(pattern);
                if (match) {
                    try {
                        const jsonStr = match[1];
                        const data = JSON.parse(jsonStr);
                        if (data.sections || data.curriculum) {
                            curriculumData = data.curriculum || data;
                            console.log('✅ Parse thành công với pattern');
                            break;
                        }
                    } catch (e) {
                        // Continue to next pattern
                    }
                }
            }
            
            // 2. Thử tìm trong stringified JSON
            if (!curriculumData) {
                try {
                    // Tìm vị trí của "curriculum"
                    const curriculumIdx = content.indexOf('"curriculum"');
                    if (curriculumIdx > 0) {
                        // Tìm object bắt đầu
                        let start = curriculumIdx;
                        let depth = 0;
                        let foundStart = false;
                        
                        // Tìm { bắt đầu
                        while (start > 0 && start > curriculumIdx - 1000) {
                            if (content[start] === '{') {
                                foundStart = true;
                                break;
                            }
                            start--;
                        }
                        
                        if (foundStart) {
                            // Tìm } kết thúc
                            let end = start + 1;
                            depth = 1;
                            let inString = false;
                            let escapeNext = false;
                            
                            while (end < content.length && depth > 0) {
                                const char = content[end];
                                
                                if (escapeNext) {
                                    escapeNext = false;
                                } else if (char === '\\') {
                                    escapeNext = true;
                                } else if (char === '"' && !escapeNext) {
                                    inString = !inString;
                                } else if (!inString) {
                                    if (char === '{') depth++;
                                    if (char === '}') depth--;
                                }
                                
                                end++;
                                if (end - start > 500000) break; // Limit size
                            }
                            
                            if (depth === 0) {
                                try {
                                    const objStr = content.substring(start, end);
                                    const data = JSON.parse(objStr);
                                    
                                    // Tìm curriculum trong data
                                    const findCurriculum = (obj) => {
                                        if (obj.curriculum && obj.curriculum.sections) {
                                            return obj.curriculum;
                                        }
                                        if (obj.sections && Array.isArray(obj.sections)) {
                                            return obj;
                                        }
                                        for (const key in obj) {
                                            if (typeof obj[key] === 'object' && obj[key] !== null) {
                                                const found = findCurriculum(obj[key]);
                                                if (found) return found;
                                            }
                                        }
                                        return null;
                                    };
                                    
                                    curriculumData = findCurriculum(data);
                                    if (curriculumData) {
                                        console.log('✅ Parse thành công bằng cách tìm object');
                                    }
                                } catch (e) {
                                    console.log(`❌ Lỗi parse: ${e.message}`);
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.log(`❌ Lỗi: ${e.message}`);
                }
            }
            
            // 3. Thử parse toàn bộ content như JSON (nếu có thể)
            if (!curriculumData) {
                try {
                    const data = JSON.parse(content);
                    if (data.curriculum && data.curriculum.sections) {
                        curriculumData = data.curriculum;
                        console.log('✅ Parse toàn bộ content thành công');
                    } else if (data.sections) {
                        curriculumData = data;
                        console.log('✅ Parse toàn bộ content thành công (có sections)');
                    }
                } catch (e) {
                    // Not valid JSON
                }
            }
            
            // Nếu tìm thấy, dừng lại
            if (curriculumData) {
                return false; // Break
            }
        }
    });
    
    if (curriculumData) {
        console.log('\n✅ Tìm thấy curriculum data!\n');
        
        // Extract sections
        const sections = curriculumData.sections || [];
        console.log(`📚 Tổng số sections: ${sections.length}\n`);
        
        if (sections.length > 0) {
            console.log('=== Cấu trúc Sections ===\n');
            sections.slice(0, 3).forEach((section, idx) => {
                console.log(`Section ${idx + 1}:`);
                console.log(`  ID: ${section.id || 'N/A'}`);
                console.log(`  Title: ${section.title || 'N/A'}`);
                console.log(`  Type: ${section.type || 'N/A'}`);
                console.log(`  Items: ${section.items ? section.items.length : 0}`);
                if (section.items && section.items.length > 0) {
                    console.log(`  First lecture: ${section.items[0].title || 'N/A'}`);
                }
                console.log('');
            });
            
            // Lưu vào file để xem chi tiết
            await fs.writeFile(
                'curriculum_extracted_detailed.json',
                JSON.stringify(curriculumData, null, 2),
                'utf-8'
            );
            console.log('💾 Đã lưu vào curriculum_extracted_detailed.json\n');
        } else {
            console.log('⚠️  Không tìm thấy sections trong curriculum data');
            console.log('Keys:', Object.keys(curriculumData).slice(0, 10));
        }
    } else {
        console.log('❌ Không tìm thấy curriculum data');
        console.log('\n💡 Gợi ý: Có thể cần đăng nhập hoặc cookies đã hết hạn');
    }
}

// Main
const url = process.argv[2] || 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
extractCurriculumDetailed(url).catch(console.error);
