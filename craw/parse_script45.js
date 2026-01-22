#!/usr/bin/env node
/**
 * Script để parse script tag 45 với format __next_f.push
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function parseScript45() {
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
    
    // Lấy script tag 45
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
    
    // Parse __next_f.push format - pattern có thể là multi-line
    // Tìm pattern: self.__next_f.push([1,"...very long string..."])
    let nextFMatches = scriptContent.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/g);
    
    // Nếu không tìm thấy với pattern đơn giản, thử pattern multiline
    if (!nextFMatches || nextFMatches.length === 0) {
        // Pattern cho multiline string (có thể có escaped quotes)
        const multilinePattern = /self\.__next_f\.push\(\[1,"([\s\S]+?)"\]\)/g;
        nextFMatches = [];
        let match;
        while ((match = multilinePattern.exec(scriptContent)) !== null) {
            nextFMatches.push(match[0]);
        }
    }
    
    if (!nextFMatches || nextFMatches.length === 0) {
        console.log('❌ Không tìm thấy __next_f.push format');
        console.log('💡 Đang tìm pattern khác...');
        
        // Thử tìm trực tiếp trong scriptContent
        if (scriptContent.includes('"sections"') && scriptContent.includes('Bài 10')) {
            console.log('✅ Tìm thấy "sections" và "Bài 10" trong script content');
            // Có thể là format khác, thử parse trực tiếp
            try {
                // Tìm vị trí bắt đầu của sections array
                const sectionsIndex = scriptContent.indexOf('"sections":[');
                if (sectionsIndex > 0) {
                    console.log(`   Vị trí sections: ${sectionsIndex}`);
                    // Extract từ đây
                    const afterSections = scriptContent.substring(sectionsIndex);
                    // Tìm đến hết sections array
                    let bracketCount = 0;
                    let inString = false;
                    let escapeNext = false;
                    let endPos = -1;
                    
                    for (let i = 0; i < afterSections.length && i < 500000; i++) {
                        const char = afterSections[i];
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
                    
                    if (endPos > 0) {
                        let sectionsStr = afterSections.substring(11, endPos); // +11 để bỏ qua '"sections":'
                        sectionsStr = sectionsStr.replace(/\\"/g, '"')
                                                .replace(/\\n/g, '\n')
                                                .replace(/\\r/g, '\r')
                                                .replace(/\\t/g, '\t')
                                                .replace(/\\u([0-9a-fA-F]{4})/g, (m, code) => String.fromCharCode(parseInt(code, 16)));
                        
                        const sections = JSON.parse(sectionsStr);
                        if (Array.isArray(sections) && sections.length >= 16) {
                            foundSections = sections;
                            console.log(`✅ Parse thành công: ${sections.length} sections`);
                        }
                    }
                }
            } catch (e) {
                console.log(`  ⚠️  Lỗi parse: ${e.message}`);
            }
        }
        
        if (!foundSections) {
            return;
        }
    }
    
    console.log(`✅ Tìm thấy ${nextFMatches.length} __next_f.push entries`);
    
    let foundSections = null;
    
    for (let i = 0; i < nextFMatches.length; i++) {
        const match = nextFMatches[i];
        const stringMatch = match.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/);
        if (!stringMatch) continue;
        
        let jsonString = stringMatch[1];
        
        // Unescape JSON string
        jsonString = jsonString.replace(/\\"/g, '"')
                             .replace(/\\\\/g, '\\')
                             .replace(/\\n/g, '\n')
                             .replace(/\\r/g, '\r')
                             .replace(/\\t/g, '\t')
                             .replace(/\\u([0-9a-fA-F]{4})/g, (m, code) => String.fromCharCode(parseInt(code, 16)));
        
        if (jsonString.includes('"sections"') && (jsonString.includes('Bài 10') || jsonString.length > 100000)) {
            console.log(`\n📋 Entry ${i}: size=${jsonString.length}`);
            
            try {
                const data = JSON.parse(jsonString);
                const sections = findSections(data);
                
                if (sections && sections.length >= 16) {
                    foundSections = sections;
                    console.log(`✅ Tìm thấy ${sections.length} sections trong entry ${i}`);
                    
                    // Kiểm tra sections 11-16
                    console.log('\n📊 Kiểm tra sections 11-16:');
                    for (let idx = 10; idx < sections.length && idx < 16; idx++) {
                        const section = sections[idx];
                        const hasItems = section.items && Array.isArray(section.items) && section.items.length > 0;
                        console.log(`\n  Section ${idx + 1}: ${section.title || 'N/A'}`);
                        console.log(`    - items.length: ${section.items?.length || 0}`);
                        console.log(`    - Có items: ${hasItems ? '✅' : '❌'}`);
                        if (hasItems && section.items.length > 0) {
                            console.log(`    - Bài đầu tiên: ${section.items[0].title || 'N/A'}`);
                            if (section.items.length > 1) {
                                console.log(`    - Bài cuối cùng: ${section.items[section.items.length - 1].title || 'N/A'}`);
                            }
                        }
                    }
                    
                    // Lưu toàn bộ data
                    await fs.writeFile(`script45_entry_${i}_parsed.json`, JSON.stringify(data, null, 2), 'utf-8');
                    console.log(`\n✅ Đã lưu parsed data vào script45_entry_${i}_parsed.json`);
                    
                    // Lưu sections 11-16
                    if (sections.length >= 16) {
                        const sections11_16 = sections.slice(10, 16);
                        await fs.writeFile('script45_sections_11_16.json', JSON.stringify(sections11_16, null, 2), 'utf-8');
                        console.log('✅ Đã lưu sections 11-16 vào script45_sections_11_16.json');
                        
                        // Đếm tổng số lectures
                        let totalLectures = 0;
                        sections11_16.forEach(s => {
                            if (s.items && Array.isArray(s.items)) {
                                totalLectures += s.items.length;
                            }
                        });
                        console.log(`\n📊 Tổng số lectures trong sections 11-16: ${totalLectures}`);
                    }
                    
                    break; // Đã tìm thấy, dừng lại
                }
            } catch (e) {
                console.log(`  ⚠️  Lỗi parse entry ${i}: ${e.message}`);
            }
        }
    }
    
    if (!foundSections) {
        console.log('\n❌ Không tìm thấy đầy đủ sections 11-16 trong script45');
    }
}

function findSections(data) {
    if (!data || typeof data !== 'object') return null;
    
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

parseScript45().catch(console.error);
