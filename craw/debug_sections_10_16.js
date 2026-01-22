#!/usr/bin/env node
/**
 * Script debug để kiểm tra các session 10-16 có lectures trong __NEXT_DATA__ không
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function debugSections10_16() {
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
    
    // Tìm __NEXT_DATA__
    let nextData = null;
    const nextDataScript = $('script#__NEXT_DATA__').html();
    if (nextDataScript) {
        try {
            nextData = JSON.parse(nextDataScript);
            console.log('✅ Tìm thấy __NEXT_DATA__');
        } catch (e) {
            console.log('❌ Lỗi parse __NEXT_DATA__:', e.message);
        }
    } else {
        console.log('⚠️  Không tìm thấy script#__NEXT_DATA__');
    }
    
    // Tìm trong script tags khác
    if (!nextData) {
        console.log('🔍 Đang tìm trong các script tags khác...');
        $('script').each((i, elem) => {
            const scriptContent = $(elem).html();
            if (!scriptContent) return;
            
            // Tìm script lớn có chứa curriculum
            if (scriptContent.length > 100000 && scriptContent.includes('curriculum') && scriptContent.includes('sections')) {
                try {
                    const data = JSON.parse(scriptContent);
                    if (data.props && data.props.pageProps) {
                        nextData = data;
                        console.log('✅ Tìm thấy trong script tag lớn');
                        return false; // break
                    }
                } catch (e) {
                    // Ignore
                }
            }
        });
    }
    
    if (!nextData) {
        console.log('❌ Không tìm thấy __NEXT_DATA__');
        return;
    }
    
    // Tìm curriculum trong nextData
    const findSections = (obj, path = []) => {
        if (typeof obj !== 'object' || obj === null) return null;
        
        if (obj.sections && Array.isArray(obj.sections)) {
            return { path, sections: obj.sections };
        }
        
        if (obj.curriculum && obj.curriculum.sections && Array.isArray(obj.curriculum.sections)) {
            return { path: [...path, 'curriculum'], sections: obj.curriculum.sections };
        }
        
        if (obj.course && obj.course.curriculum && obj.course.curriculum.sections) {
            return { path: [...path, 'course', 'curriculum'], sections: obj.course.curriculum.sections };
        }
        
        for (const key in obj) {
            if (typeof obj[key] === 'object' && obj[key] !== null && path.length < 10) {
                const found = findSections(obj[key], [...path, key]);
                if (found) return found;
            }
        }
        
        return null;
    };
    
    const sectionsData = findSections(nextData);
    
    if (!sectionsData) {
        console.log('❌ Không tìm thấy sections trong __NEXT_DATA__');
        console.log('📝 Đang lưu __NEXT_DATA__ để debug...');
        await fs.writeFile('debug_next_data.json', JSON.stringify(nextData, null, 2), 'utf-8');
        console.log('✅ Đã lưu debug_next_data.json');
        return;
    }
    
    console.log(`\n✅ Tìm thấy ${sectionsData.sections.length} sections tại path: ${sectionsData.path.join(' -> ')}`);
    
    // Kiểm tra các section 10-16
    console.log('\n📊 Kiểm tra các section 10-16:');
    for (let i = 9; i < sectionsData.sections.length && i < 16; i++) {
        const section = sectionsData.sections[i];
        const hasItems = section.items && Array.isArray(section.items) && section.items.length > 0;
        console.log(`\n  Section ${i + 1} (index ${i}):`);
        console.log(`    Title: ${section.title || 'N/A'}`);
        console.log(`    lectureCount: ${section.lectureCount || 0}`);
        console.log(`    items.length: ${section.items?.length || 0}`);
        console.log(`    contentLength: ${section.contentLength || 0} seconds`);
        console.log(`    Có items: ${hasItems ? '✅' : '❌'}`);
        
        if (hasItems) {
            console.log(`    Items đầu tiên:`);
            section.items.slice(0, 3).forEach((item, idx) => {
                console.log(`      ${idx + 1}. ${item.title || 'N/A'} (${item.durationInSeconds || 0}s)`);
            });
        }
    }
    
    // Lưu sections 10-16 để kiểm tra
    const sections10_16 = sectionsData.sections.slice(9, 16);
    await fs.writeFile('debug_sections_10_16.json', JSON.stringify(sections10_16, null, 2), 'utf-8');
    console.log('\n✅ Đã lưu sections 10-16 vào debug_sections_10_16.json');
}

debugSections10_16().catch(console.error);
