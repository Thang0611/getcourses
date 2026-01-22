#!/usr/bin/env node
/**
 * Script để tìm các sections bị ẩn (chưa expand) trong HTML/script tags
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function findHiddenSections() {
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
    
    console.log('\n🔍 Đang tìm trong HTML DOM (kể cả các phần bị ẩn)...');
    
    // Tìm tất cả sections trong HTML, kể cả những cái có aria-hidden="true" hoặc style="display:none"
    const curriculumContainer = $('div[data-purpose="course-curriculum"]');
    
    if (curriculumContainer.length > 0) {
        // Tìm tất cả sections, kể cả bị ẩn
        const allSections = curriculumContainer.find('[class*="section"], [class*="panel"], [data-purpose*="section"]');
        console.log(`  📋 Tìm thấy ${allSections.length} section elements trong HTML`);
        
        // Tìm các sections có aria-hidden hoặc display:none
        const hiddenSections = curriculumContainer.find('[aria-hidden="true"], [style*="display: none"], [style*="display:none"]');
        console.log(`  📋 Tìm thấy ${hiddenSections.length} hidden section elements`);
    }
    
    // Tìm trong script tags - đặc biệt là script tag lớn
    console.log('\n🔍 Đang tìm trong script tags...');
    let foundFullData = null;
    
    $('script').each((i, elem) => {
        const scriptContent = $(elem).html();
        if (!scriptContent || scriptContent.length < 50000) return;
        
        // Tìm script có chứa "Bài 10" hoặc "Bài 11" hoặc "Bài 15"
        if (scriptContent.includes('Bài 10') || scriptContent.includes('Bài 11') || 
            scriptContent.includes('Bài 15') || 
            (scriptContent.includes('curriculum') && scriptContent.includes('sections') && scriptContent.length > 70000)) {
            
            console.log(`\n  📋 Script tag ${i}: size=${scriptContent.length}`);
            
            // Thử parse JSON
            try {
                const data = JSON.parse(scriptContent);
                const sections = extractSections(data);
                if (sections && sections.length >= 16) {
                    foundFullData = sections;
                    console.log(`  ✅ Tìm thấy ${sections.length} sections trong script tag ${i}`);
                    
                    // Kiểm tra sections 11-16
                    console.log('\n  📊 Kiểm tra sections 11-16:');
                    for (let idx = 10; idx < sections.length && idx < 16; idx++) {
                        const section = sections[idx];
                        const hasItems = section.items && Array.isArray(section.items) && section.items.length > 0;
                        console.log(`    Section ${idx + 1}: ${section.title || 'N/A'}`);
                        console.log(`      - items: ${section.items?.length || 0} ${hasItems ? '✅' : '❌'}`);
                    }
                }
            } catch (e) {
                // Không phải JSON thuần, thử tìm pattern
                if (scriptContent.includes('"sections"') && scriptContent.includes('Bài 10')) {
                    console.log(`  📝 Có thể chứa sections (không phải JSON thuần)`);
                    
                    // Thử extract từ pattern
                    const sectionsMatch = scriptContent.match(/"sections"\s*:\s*\[([\s\S]{100000,})/);
                    if (sectionsMatch) {
                        console.log(`  📝 Tìm thấy pattern sections (length: ${sectionsMatch[1].length})`);
                    }
                }
            }
        }
    });
    
    // Tìm trong __next_f.push format
    console.log('\n🔍 Đang tìm trong __next_f.push format...');
    const nextFMatches = html.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/g);
    if (nextFMatches) {
        console.log(`  📋 Tìm thấy ${nextFMatches.length} __next_f.push entries`);
        
        for (let i = 0; i < nextFMatches.length; i++) {
            const match = nextFMatches[i];
            const stringMatch = match.match(/self\.__next_f\.push\(\[1,"([^"]+)"\]\)/);
            if (!stringMatch) continue;
            
            let jsonString = stringMatch[1];
            jsonString = jsonString.replace(/\\"/g, '"')
                                 .replace(/\\\\/g, '\\')
                                 .replace(/\\n/g, '\n')
                                 .replace(/\\r/g, '\r')
                                 .replace(/\\t/g, '\t');
            
            if (jsonString.includes('"sections"') && (jsonString.includes('Bài 10') || jsonString.length > 500000)) {
                console.log(`\n  📋 __next_f.push entry ${i}: size=${jsonString.length}`);
                try {
                    const data = JSON.parse(jsonString);
                    const sections = extractSections(data);
                    if (sections && sections.length >= 16) {
                        if (!foundFullData || sections.length > foundFullData.length) {
                            foundFullData = sections;
                            console.log(`  ✅ Tìm thấy ${sections.length} sections trong __next_f.push entry ${i}`);
                            
                            // Kiểm tra sections 11-16
                            console.log('\n  📊 Kiểm tra sections 11-16:');
                            for (let idx = 10; idx < sections.length && idx < 16; idx++) {
                                const section = sections[idx];
                                const hasItems = section.items && Array.isArray(section.items) && section.items.length > 0;
                                console.log(`    Section ${idx + 1}: ${section.title || 'N/A'}`);
                                console.log(`      - items: ${section.items?.length || 0} ${hasItems ? '✅' : '❌'}`);
                                if (hasItems && section.items.length > 0) {
                                    console.log(`      - Bài đầu tiên: ${section.items[0].title || 'N/A'}`);
                                }
                            }
                        }
                    }
                } catch (e) {
                    // Ignore parse errors
                }
            }
        }
    }
    
    // Tìm trong HTML string với pattern matching
    console.log('\n🔍 Đang tìm trong HTML string với pattern matching...');
    const htmlPatterns = [
        /"curriculum"\s*:\s*\{[\s\S]*?"sections"\s*:\s*\[([\s\S]{200000,})/,
        /"course"\s*:\s*\{[\s\S]*?"curriculum"\s*:\s*\{[\s\S]*?"sections"\s*:\s*\[([\s\S]{200000,})/
    ];
    
    for (const pattern of htmlPatterns) {
        const match = html.match(pattern);
        if (match && match[1]) {
            console.log(`  📝 Tìm thấy pattern (length: ${match[1].length})`);
            
            // Kiểm tra xem có chứa "Bài 10" không
            if (match[1].includes('Bài 10') || match[1].includes('Bài 11')) {
                console.log(`  ✅ Pattern chứa sections 10-16!`);
                
                // Thử extract và parse
                try {
                    // Tìm từ vị trí bắt đầu sections array
                    const sectionsStart = html.indexOf('"sections":[');
                    if (sectionsStart > 0) {
                        // Tìm đến hết sections array bằng cách đếm brackets
                        let bracketCount = 0;
                        let inString = false;
                        let escapeNext = false;
                        let endPos = -1;
                        
                        for (let i = sectionsStart; i < html.length && i < sectionsStart + 1000000; i++) {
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
                        
                        if (endPos > sectionsStart) {
                            let sectionsStr = html.substring(sectionsStart + 11, endPos); // +11 để bỏ qua '"sections":'
                            sectionsStr = sectionsStr.replace(/\\"/g, '"')
                                                    .replace(/\\n/g, '\n')
                                                    .replace(/\\r/g, '\r')
                                                    .replace(/\\t/g, '\t')
                                                    .replace(/\\u([0-9a-fA-F]{4})/g, (m, code) => String.fromCharCode(parseInt(code, 16)));
                            
                            const sections = JSON.parse(sectionsStr);
                            if (Array.isArray(sections) && sections.length >= 16) {
                                foundFullData = sections;
                                console.log(`  ✅ Parse thành công: ${sections.length} sections`);
                                
                                // Kiểm tra sections 11-16
                                console.log('\n  📊 Kiểm tra sections 11-16:');
                                for (let idx = 10; idx < sections.length && idx < 16; idx++) {
                                    const section = sections[idx];
                                    const hasItems = section.items && Array.isArray(section.items) && section.items.length > 0;
                                    console.log(`    Section ${idx + 1}: ${section.title || 'N/A'}`);
                                    console.log(`      - items: ${section.items?.length || 0} ${hasItems ? '✅' : '❌'}`);
                                    if (hasItems && section.items.length > 0) {
                                        console.log(`      - Bài đầu tiên: ${section.items[0].title || 'N/A'}`);
                                    }
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.log(`  ⚠️  Lỗi parse: ${e.message}`);
                }
            }
        }
    }
    
    if (foundFullData && foundFullData.length >= 16) {
        // Lưu sections 11-16
        const sections11_16 = foundFullData.slice(10, 16);
        await fs.writeFile('hidden_sections_11_16.json', JSON.stringify(sections11_16, null, 2), 'utf-8');
        console.log('\n✅ Đã lưu sections 11-16 vào hidden_sections_11_16.json');
        
        // Đếm tổng số lectures
        let totalLectures = 0;
        sections11_16.forEach(s => {
            if (s.items && Array.isArray(s.items)) {
                totalLectures += s.items.length;
            }
        });
        console.log(`📊 Tổng số lectures trong sections 11-16: ${totalLectures}`);
        
        return foundFullData;
    } else {
        console.log('\n❌ Không tìm thấy đầy đủ sections 11-16 trong HTML/script tags');
        console.log('💡 Có thể cần tìm API endpoint hoặc sử dụng Puppeteer để trigger "Show more"');
    }
}

function extractSections(data) {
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

findHiddenSections().catch(console.error);
