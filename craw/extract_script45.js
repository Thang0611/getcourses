#!/usr/bin/env node
/**
 * Script để extract và parse script tag 45 (có thể chứa đầy đủ sections)
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function extractScript45() {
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
    const scriptContent = script45.html();
    
    if (!scriptContent) {
        console.log('❌ Script tag 45 rỗng');
        return;
    }
    
    console.log(`✅ Tìm thấy script tag 45, size: ${scriptContent.length}`);
    
    // Lưu script content
    await fs.writeFile('script45_raw.txt', scriptContent, 'utf-8');
    console.log('✅ Đã lưu script45_raw.txt');
    
    // Thử parse JSON
    try {
        const data = JSON.parse(scriptContent);
        console.log('✅ Parse JSON thành công');
        
        // Lưu parsed data
        await fs.writeFile('script45_parsed.json', JSON.stringify(data, null, 2), 'utf-8');
        console.log('✅ Đã lưu script45_parsed.json');
        
        // Tìm sections
        const sections = findSections(data);
        if (sections && sections.length > 0) {
            console.log(`\n✅ Tìm thấy ${sections.length} sections trong script45`);
            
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
                    console.log(`    - Bài cuối cùng: ${section.items[section.items.length - 1].title || 'N/A'}`);
                }
            }
            
            // Lưu sections 11-16
            if (sections.length >= 16) {
                const sections11_16 = sections.slice(10, 16);
                await fs.writeFile('script45_sections_11_16.json', JSON.stringify(sections11_16, null, 2), 'utf-8');
                console.log('\n✅ Đã lưu sections 11-16 vào script45_sections_11_16.json');
            }
        } else {
            console.log('❌ Không tìm thấy sections trong script45');
            
            // Tìm các keys có thể chứa sections
            console.log('\n🔍 Đang tìm các keys có thể chứa sections...');
            const keys = Object.keys(data);
            console.log(`  Top-level keys: ${keys.join(', ')}`);
            
            // Tìm đệ quy
            const findAnySections = (obj, path = [], depth = 0) => {
                if (depth > 5) return null;
                if (!obj || typeof obj !== 'object') return null;
                
                if (obj.sections && Array.isArray(obj.sections) && obj.sections.length > 0) {
                    return { path, sections: obj.sections };
                }
                
                for (const key in obj) {
                    if (typeof obj[key] === 'object' && obj[key] !== null) {
                        const found = findAnySections(obj[key], [...path, key], depth + 1);
                        if (found) return found;
                    }
                }
                
                return null;
            };
            
            const found = findAnySections(data);
            if (found) {
                console.log(`\n✅ Tìm thấy sections tại path: ${found.path.join(' -> ')}`);
                console.log(`   Số sections: ${found.sections.length}`);
            }
        }
    } catch (e) {
        console.log(`❌ Lỗi parse JSON: ${e.message}`);
        console.log('💡 Có thể không phải JSON thuần, đang tìm pattern...');
        
        // Tìm pattern sections trong string
        if (scriptContent.includes('"sections"')) {
            console.log('✅ Tìm thấy pattern "sections" trong script');
            
            // Tìm vị trí sections
            const sectionsIndex = scriptContent.indexOf('"sections"');
            if (sectionsIndex > 0) {
                console.log(`   Vị trí: ${sectionsIndex}`);
                
                // Lấy 1000 ký tự sau "sections"
                const preview = scriptContent.substring(sectionsIndex, sectionsIndex + 1000);
                console.log(`\n   Preview:\n${preview.substring(0, 500)}...`);
            }
        }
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

extractScript45().catch(console.error);
