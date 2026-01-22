#!/usr/bin/env node
/**
 * Script để extract sections 11-16 từ script tag 45 và merge vào kết quả
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function extractFromScript45() {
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
    
    // Tìm script tag 45
    const scripts = $('script').toArray();
    if (scripts.length <= 45) {
        console.log('❌ Không có script tag 45');
        return;
    }
    
    const script45 = $(scripts[45]);
    let scriptContent = script45.html();
    
    if (!scriptContent) {
        console.log('❌ Script tag 45 rỗng');
        return;
    }
    
    console.log(`✅ Tìm thấy script tag 45, size: ${scriptContent.length}`);
    
    // Tìm "sections":[ trong script content (có thể đã escape)
    let sectionsIndex = scriptContent.indexOf('"sections":[');
    if (sectionsIndex === -1) {
        sectionsIndex = scriptContent.indexOf('\\"sections\\":[');
    }
    if (sectionsIndex === -1) {
        sectionsIndex = scriptContent.indexOf('sections":[');
    }
    if (sectionsIndex === -1) {
        // Tìm trong HTML string
        sectionsIndex = html.indexOf('"sections":[');
    }
    
    if (sectionsIndex === -1) {
        console.log('❌ Không tìm thấy "sections":[');
        console.log('💡 Đang tìm pattern khác...');
        // Thử tìm "curriculum"
        const curriculumIndex = scriptContent.indexOf('"curriculum"');
        if (curriculumIndex > 0) {
            console.log(`   Tìm thấy "curriculum" tại ${curriculumIndex}`);
            // Tìm "sections" sau curriculum
            sectionsIndex = scriptContent.indexOf('"sections"', curriculumIndex);
            if (sectionsIndex > curriculumIndex) {
                console.log(`   Tìm thấy "sections" tại ${sectionsIndex}`);
            }
        }
    }
    
    if (sectionsIndex === -1) {
        return;
    }
    
    console.log(`✅ Tìm thấy "sections":[ tại vị trí ${sectionsIndex}`);
    
    // Tìm đến hết sections array
    let bracketCount = 0;
    let inString = false;
    let escapeNext = false;
    let endPos = -1;
    
    // Tìm "[" sau "sections":"
    let arrayStart = sectionsIndex;
    for (let i = sectionsIndex; i < scriptContent.length && i < sectionsIndex + 50; i++) {
        if (scriptContent[i] === '[') {
            arrayStart = i + 1;
            break;
        }
    }
    
    if (arrayStart === sectionsIndex) {
        console.log('❌ Không tìm thấy "[" sau "sections":');
        return;
    }
    
    console.log(`✅ Tìm thấy "[" tại vị trí ${arrayStart - 1}`);
    
    // Bắt đầu với bracketCount = 1 vì đã bỏ qua "["
    bracketCount = 1;
    
    for (let i = arrayStart; i < scriptContent.length && i < arrayStart + 1000000; i++) {
        const char = scriptContent[i];
        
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
    
    if (endPos <= arrayStart) {
        console.log('❌ Không tìm thấy kết thúc của sections array');
        return;
    }
    
    let sectionsStr = scriptContent.substring(arrayStart, endPos);
    
    console.log(`📝 Extracted string length: ${sectionsStr.length}`);
    console.log(`📝 First 200 chars: ${sectionsStr.substring(0, 200)}`);
    
    // Unescape - thử nhiều cách
    // Cách 1: Unescape cơ bản (thứ tự quan trọng!)
    sectionsStr = sectionsStr.replace(/\\\\/g, '\\')  // Phải làm trước
                            .replace(/\\"/g, '"')
                            .replace(/\\n/g, '\n')
                            .replace(/\\r/g, '\r')
                            .replace(/\\t/g, '\t')
                            .replace(/\\u([0-9a-fA-F]{4})/g, (m, code) => String.fromCharCode(parseInt(code, 16)));
    
    // Kiểm tra xem có ký tự lạ không
    const invalidChars = sectionsStr.match(/[^\x20-\x7E\n\r\t]/);
    if (invalidChars) {
        console.log(`⚠️  Có ký tự đặc biệt tại vị trí ${sectionsStr.indexOf(invalidChars[0])}`);
    }
    
    try {
        // Thử parse trực tiếp
        const sections = JSON.parse(sectionsStr);
        
        if (Array.isArray(sections) && sections.length >= 16) {
            console.log(`✅ Parse thành công: ${sections.length} sections`);
            
            // Kiểm tra sections 11-16
            console.log('\n📊 Kiểm tra sections 11-16:');
            for (let i = 10; i < sections.length && i < 16; i++) {
                const section = sections[i];
                const hasItems = section.items && Array.isArray(section.items) && section.items.length > 0;
                console.log(`\n  Section ${i + 1}: ${section.title || 'N/A'}`);
                console.log(`    - items.length: ${section.items?.length || 0}`);
                console.log(`    - Có items: ${hasItems ? '✅' : '❌'}`);
                if (hasItems && section.items.length > 0) {
                    console.log(`    - Bài đầu tiên: ${section.items[0].title || 'N/A'}`);
                }
            }
            
            // Lưu sections 11-16
            const sections11_16 = sections.slice(10, 16);
            await fs.writeFile('script45_sections_11_16_final.json', JSON.stringify(sections11_16, null, 2), 'utf-8');
            console.log('\n✅ Đã lưu sections 11-16 vào script45_sections_11_16_final.json');
            
            // Đếm tổng số lectures
            let totalLectures = 0;
            sections11_16.forEach(s => {
                if (s.items && Array.isArray(s.items)) {
                    totalLectures += s.items.length;
                }
            });
            console.log(`📊 Tổng số lectures trong sections 11-16: ${totalLectures}`);
            
            return sections;
        } else {
            console.log(`❌ Chỉ tìm thấy ${sections.length} sections (cần >= 16)`);
        }
    } catch (e) {
        console.log(`❌ Lỗi parse: ${e.message}`);
    }
}

extractFromScript45().catch(console.error);
