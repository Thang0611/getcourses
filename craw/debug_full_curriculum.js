#!/usr/bin/env node
/**
 * Script để debug và tìm đầy đủ curriculum kể cả sections bị ẩn
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function debugFullCurriculum(url) {
    const { gotScraping } = await import('got-scraping');
    
    // Load cookies nếu có
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {
        // Không có cookies file, tiếp tục
    }
    
    console.log(`\n📡 Đang fetch: ${url}\n`);
    
    try {
        const response = await gotScraping({
            url: url,
            method: 'GET',
            http2: true,
            headers: { 
                'Cookie': cookies, 
                'Referer': url,
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            },
            timeout: { request: 30000 }
        });
        
        const $ = cheerio.load(response.body);
        const html = response.body;
        
        console.log('=== 1. Kiểm tra __NEXT_DATA__ ===\n');
        
        // Tìm __NEXT_DATA__
        let nextData = null;
        const nextDataScript = $('script#__NEXT_DATA__').html();
        if (nextDataScript) {
            try {
                nextData = JSON.parse(nextDataScript);
                console.log('✅ Tìm thấy __NEXT_DATA__ từ script#__NEXT_DATA__');
                
                // Tìm curriculum trong nextData
                const findCurriculum = (obj, path = []) => {
                    if (!obj || typeof obj !== 'object') return null;
                    
                    if (obj.curriculum && obj.curriculum.sections && Array.isArray(obj.curriculum.sections)) {
                        console.log(`\n📚 Tìm thấy curriculum tại: ${path.join('.')}`);
                        console.log(`   Sections: ${obj.curriculum.sections.length}`);
                        if (obj.curriculum.sections.length > 0) {
                            const firstSection = obj.curriculum.sections[0];
                            console.log(`   First section: ${firstSection.title || 'N/A'}`);
                            console.log(`   First section items: ${firstSection.items?.length || 0}`);
                        }
                        return obj.curriculum;
                    }
                    
                    if (obj.sections && Array.isArray(obj.sections)) {
                        console.log(`\n📚 Tìm thấy sections tại: ${path.join('.')}`);
                        console.log(`   Sections: ${obj.sections.length}`);
                        if (obj.sections.length > 0) {
                            const firstSection = obj.sections[0];
                            console.log(`   First section: ${firstSection.title || 'N/A'}`);
                            console.log(`   First section items: ${firstSection.items?.length || 0}`);
                        }
                        return { sections: obj.sections };
                    }
                    
                    // Đệ quy vào các keys quan trọng
                    const importantKeys = ['props', 'pageProps', 'course', 'curriculum', 'sections'];
                    for (const key of importantKeys) {
                        if (obj[key]) {
                            const found = findCurriculum(obj[key], [...path, key]);
                            if (found) return found;
                        }
                    }
                    
                    return null;
                };
                
                const curriculum = findCurriculum(nextData);
                if (curriculum && curriculum.sections) {
                    console.log(`\n✅ Tìm thấy ${curriculum.sections.length} sections trong __NEXT_DATA__`);
                    
                    // Đếm tổng lectures
                    let totalLectures = 0;
                    curriculum.sections.forEach(s => {
                        if (s.items && Array.isArray(s.items)) {
                            totalLectures += s.items.length;
                        }
                    });
                    console.log(`   Tổng lectures: ${totalLectures}`);
                }
                
            } catch (e) {
                console.log(`❌ Lỗi parse __NEXT_DATA__: ${e.message}`);
            }
        } else {
            console.log('❌ Không tìm thấy script#__NEXT_DATA__');
        }
        
        console.log('\n=== 2. Kiểm tra script tags lớn ===\n');
        
        // Tìm script tags lớn có chứa curriculum
        const scripts = $('script');
        let largeScripts = [];
        
        scripts.each((i, elem) => {
            const content = $(elem).html();
            if (!content) return;
            
            const hasCurriculum = content.includes('curriculum') || content.includes('sections');
            const hasItems = content.includes('"items"') || content.includes('items:');
            const size = content.length;
            
            if (size > 50000 && (hasCurriculum || hasItems)) {
                largeScripts.push({
                    index: i,
                    id: $(elem).attr('id') || 'no-id',
                    size: size,
                    hasCurriculum: hasCurriculum,
                    hasItems: hasItems
                });
            }
        });
        
        console.log(`Tìm thấy ${largeScripts.length} script tags lớn có thể chứa curriculum:\n`);
        
        largeScripts.forEach((s, idx) => {
            console.log(`${idx + 1}. Script #${s.index} (ID: ${s.id})`);
            console.log(`   Size: ${(s.size / 1024).toFixed(2)} KB`);
            console.log(`   Has curriculum: ${s.hasCurriculum}, Has items: ${s.hasItems}`);
            
            // Thử parse script lớn nhất
            if (idx === 0 && s.size > 100000) {
                try {
                    const scriptContent = $('script').eq(s.index).html();
                    // Tìm pattern __next_f.push
                    if (scriptContent.includes('__next_f.push')) {
                        console.log('   ✅ Có __next_f.push format');
                        
                        // Tìm và parse __next_f
                        const nextFMatches = scriptContent.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/g);
                        if (nextFMatches) {
                            console.log(`   Tìm thấy ${nextFMatches.length} __next_f.push entries`);
                            
                            // Thử parse entry đầu tiên
                            const firstMatch = nextFMatches[0].match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/);
                            if (firstMatch) {
                                let jsonString = firstMatch[1];
                                jsonString = jsonString.replace(/\\"/g, '"')
                                                       .replace(/\\\\/g, '\\')
                                                       .replace(/\\n/g, '\n');
                                
                                try {
                                    const data = JSON.parse(jsonString);
                                    // Tìm curriculum
                                    const findCurriculum = (obj) => {
                                        if (!obj || typeof obj !== 'object') return null;
                                        if (obj.curriculum && obj.curriculum.sections) return obj.curriculum;
                                        if (obj.sections) return { sections: obj.sections };
                                        for (const key in obj) {
                                            const found = findCurriculum(obj[key]);
                                            if (found) return found;
                                        }
                                        return null;
                                    };
                                    
                                    const curriculum = findCurriculum(data);
                                    if (curriculum && curriculum.sections) {
                                        console.log(`   ✅ Tìm thấy ${curriculum.sections.length} sections trong __next_f`);
                                        let totalLectures = 0;
                                        curriculum.sections.forEach(s => {
                                            if (s.items) totalLectures += s.items.length;
                                        });
                                        console.log(`   Tổng lectures: ${totalLectures}`);
                                    }
                                } catch (e) {
                                    console.log(`   ⚠️  Không parse được JSON: ${e.message}`);
                                }
                            }
                        }
                    }
                } catch (e) {
                    // Ignore
                }
            }
            console.log('');
        });
        
        console.log('\n=== 3. Tìm trong HTML string ===\n');
        
        // Tìm pattern curriculum trong HTML
        const curriculumPatterns = [
            /"curriculum":\s*\{[\s\S]*?"sections":\s*\[([\s\S]*?)\]/,
            /"sections":\s*\[([\s\S]*?)\]/,
        ];
        
        curriculumPatterns.forEach((pattern, idx) => {
            const match = html.match(pattern);
            if (match) {
                console.log(`Pattern ${idx + 1}: Tìm thấy sections array`);
                // Đếm sections
                const sectionsMatch = match[1].match(/\{[^}]*"title"[^}]*\}/g);
                if (sectionsMatch) {
                    console.log(`   Có thể có ${sectionsMatch.length} sections`);
                }
            }
        });
        
    } catch (error) {
        console.error(`❌ Lỗi: ${error.message}`);
    }
}

// Main
async function main() {
    const url = process.argv[2] || 'https://www.udemy.com/course/japanese-n5-course-vn';
    await debugFullCurriculum(url);
}

if (require.main === module) {
    main().catch(console.error);
}

module.exports = { debugFullCurriculum };
