#!/usr/bin/env node
/**
 * Script để tìm lectures của các session 10-16 trong tất cả các nguồn dữ liệu
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function findSections10_16() {
    const { gotScraping } = await import('got-scraping');
    
    const url = 'https://www.udemy.com/course/japanese-n5-course-vn/';
    
    // Load cookies
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {}
    
    console.log('📡 Đang fetch...');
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
    
    // Tìm trong tất cả script tags
    console.log('\n🔍 Đang tìm trong tất cả script tags...');
    let foundSections = null;
    
    $('script').each((i, elem) => {
        const scriptContent = $(elem).html();
        if (!scriptContent || scriptContent.length < 50000) return;
        
        // Tìm pattern có chứa "Bài 10" hoặc "Bài 11" hoặc section index 10-16
        if (scriptContent.includes('Bài 10') || scriptContent.includes('Bài 11') || 
            scriptContent.includes('"section_index":1[0-6]') ||
            (scriptContent.includes('curriculum') && scriptContent.includes('sections'))) {
            
            console.log(`\n  📋 Tìm thấy script tag ${i} có thể chứa sections 10-16 (size: ${scriptContent.length})`);
            
            // Thử parse JSON
            try {
                const data = JSON.parse(scriptContent);
                const sections = findSectionsInData(data);
                if (sections && sections.length >= 16) {
                    foundSections = sections;
                    console.log(`  ✅ Tìm thấy ${sections.length} sections trong script tag ${i}`);
                    return false; // break
                }
            } catch (e) {
                // Không phải JSON thuần, thử tìm pattern
                const sectionMatch = scriptContent.match(/"sections"\s*:\s*\[([\s\S]{10000,})/);
                if (sectionMatch) {
                    console.log(`  📝 Tìm thấy pattern sections trong script tag ${i}`);
                }
            }
        }
    });
    
    // Tìm trong __next_f.push format
    if (!foundSections) {
        console.log('\n🔍 Đang tìm trong __next_f.push format...');
        const nextFMatches = html.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/g);
        if (nextFMatches) {
            console.log(`  📋 Tìm thấy ${nextFMatches.length} __next_f.push entries`);
            
            for (const match of nextFMatches) {
                const stringMatch = match.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/);
                if (!stringMatch) continue;
                
                let jsonString = stringMatch[1];
                jsonString = jsonString.replace(/\\"/g, '"')
                                     .replace(/\\\\/g, '\\')
                                     .replace(/\\n/g, '\n')
                                     .replace(/\\r/g, '\r')
                                     .replace(/\\t/g, '\t');
                
                if (jsonString.includes('"sections"') && jsonString.includes('Bài 10')) {
                    try {
                        const data = JSON.parse(jsonString);
                        const sections = findSectionsInData(data);
                        if (sections && sections.length >= 16) {
                            foundSections = sections;
                            console.log(`  ✅ Tìm thấy ${sections.length} sections trong __next_f.push`);
                            break;
                        }
                    } catch (e) {
                        // Ignore
                    }
                }
            }
        }
    }
    
    // Tìm trong HTML string
    if (!foundSections) {
        console.log('\n🔍 Đang tìm trong HTML string...');
        const sectionPatterns = [
            /"sections"\s*:\s*\[([\s\S]{50000,})/,
            /curriculum["\s]*:\s*\{[\s\S]*?"sections"\s*:\s*\[([\s\S]{50000,})/
        ];
        
        for (const pattern of sectionPatterns) {
            const match = html.match(pattern);
            if (match && match[1].includes('Bài 10')) {
                console.log('  📝 Tìm thấy pattern sections trong HTML');
                // Thử extract và parse
                try {
                    // Tìm từ vị trí match đến hết sections array
                    const startPos = html.indexOf(match[0]);
                    // Tìm closing bracket
                    let bracketCount = 0;
                    let inString = false;
                    let escapeNext = false;
                    let endPos = -1;
                    
                    for (let i = startPos; i < html.length && i < startPos + 500000; i++) {
                        const char = html[i];
                        if (escapeNext) {
                            escapeNext = false;
                            continue;
                        }
                        if (char === '\\') {
                            escapeNext = true;
                            continue;
                        }
                        if (char === '"') {
                            inString = !inString;
                            continue;
                        }
                        if (!inString) {
                            if (char === '[') bracketCount++;
                            if (char === ']') {
                                bracketCount--;
                                if (bracketCount === 0) {
                                    endPos = i + 1;
                                    break;
                                }
                            }
                        }
                    }
                    
                    if (endPos > startPos) {
                        let jsonStr = html.substring(startPos, endPos);
                        jsonStr = jsonStr.replace(/\\"/g, '"')
                                        .replace(/\\n/g, '\n')
                                        .replace(/\\r/g, '\r')
                                        .replace(/\\t/g, '\t');
                        
                        const data = JSON.parse(jsonStr);
                        const sections = findSectionsInData(data);
                        if (sections && sections.length >= 16) {
                            foundSections = sections;
                            console.log(`  ✅ Tìm thấy ${sections.length} sections trong HTML string`);
                            break;
                        }
                    }
                } catch (e) {
                    // Ignore
                }
            }
        }
    }
    
    if (foundSections) {
        console.log('\n📊 Kiểm tra sections 10-16:');
        for (let i = 9; i < foundSections.length && i < 16; i++) {
            const section = foundSections[i];
            const hasItems = section.items && Array.isArray(section.items) && section.items.length > 0;
            console.log(`\n  Section ${i + 1}: ${section.title || 'N/A'}`);
            console.log(`    - items.length: ${section.items?.length || 0}`);
            console.log(`    - Có items: ${hasItems ? '✅' : '❌'}`);
        }
        
        // Lưu để kiểm tra
        await fs.writeFile('found_sections_10_16.json', JSON.stringify(foundSections.slice(9, 16), null, 2), 'utf-8');
        console.log('\n✅ Đã lưu sections 10-16 vào found_sections_10_16.json');
    } else {
        console.log('\n❌ Không tìm thấy sections 10-16 trong các nguồn dữ liệu');
        console.log('💡 Có thể các lectures này chỉ hiển thị khi đã đăng nhập/enroll vào khóa học');
    }
}

function findSectionsInData(data) {
    if (!data || typeof data !== 'object') return null;
    
    // Tìm sections trong nested structure
    const paths = [
        ['props', 'pageProps', 'course', 'curriculum', 'sections'],
        ['course', 'curriculum', 'sections'],
        ['curriculum', 'sections'],
        ['sections']
    ];
    
    for (const path of paths) {
        let found = data;
        for (const key of path) {
            if (found && typeof found === 'object' && key in found) {
                found = found[key];
            } else {
                found = null;
                break;
            }
        }
        
        if (found && Array.isArray(found) && found.length > 0) {
            return found;
        }
    }
    
    return null;
}

findSections10_16().catch(console.error);
