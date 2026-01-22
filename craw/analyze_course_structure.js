#!/usr/bin/env node
/**
 * Script phân tích cấu trúc trang Udemy để tìm curriculum data
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function analyzeCourseStructure(url) {
    console.log(`\n🔍 Phân tích: ${url}\n`);
    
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
    
    console.log(`✅ Status: ${response.statusCode}`);
    console.log(`📄 Body size: ${(response.body.length / 1024).toFixed(2)} KB\n`);
    
    const $ = cheerio.load(response.body);
    
    // 1. Kiểm tra __NEXT_DATA__
    console.log('=== 1. Kiểm tra __NEXT_DATA__ ===');
    const nextDataScript = $('script#__NEXT_DATA__').html();
    if (nextDataScript) {
        console.log('✅ Tìm thấy script#__NEXT_DATA__');
        console.log(`   Size: ${(nextDataScript.length / 1024).toFixed(2)} KB`);
        
        try {
            const data = JSON.parse(nextDataScript);
            console.log('✅ Parse JSON thành công');
            
            // Tìm curriculum
            const findPath = (obj, path) => {
                let current = obj;
                for (const key of path) {
                    if (current && typeof current === 'object' && key in current) {
                        current = current[key];
                    } else {
                        return null;
                    }
                }
                return current;
            };
            
            const paths = [
                ['props', 'pageProps', 'course', 'curriculum', 'sections'],
                ['props', 'pageProps', 'course', 'curriculum'],
                ['props', 'pageProps', 'course'],
                ['props', 'pageProps'],
            ];
            
            for (const path of paths) {
                const found = findPath(data, path);
                if (found) {
                    console.log(`\n✅ Tìm thấy tại: ${path.join(' -> ')}`);
                    if (Array.isArray(found)) {
                        console.log(`   Type: Array, Length: ${found.length}`);
                        if (found.length > 0 && found[0].items) {
                            console.log(`   First section has ${found[0].items?.length || 0} items`);
                        }
                    } else if (found.sections) {
                        console.log(`   Type: Object, Has sections: ${Array.isArray(found.sections)}`);
                        if (Array.isArray(found.sections)) {
                            console.log(`   Sections count: ${found.sections.length}`);
                        }
                    } else if (found.curriculum) {
                        console.log(`   Type: Object, Has curriculum property`);
                        if (found.curriculum.sections) {
                            console.log(`   Curriculum sections count: ${found.curriculum.sections.length}`);
                        }
                    }
                }
            }
        } catch (e) {
            console.log(`❌ Lỗi parse JSON: ${e.message}`);
        }
    } else {
        console.log('❌ Không tìm thấy script#__NEXT_DATA__');
    }
    
    // 2. Kiểm tra các script tags khác
    console.log('\n=== 2. Kiểm tra các script tags ===');
    const scripts = $('script');
    console.log(`   Tổng số script tags: ${scripts.length}`);
    
    let largeScripts = [];
    scripts.each((i, elem) => {
        const content = $(elem).html();
        if (content && content.length > 50000) {
            largeScripts.push({
                id: $(elem).attr('id') || 'no-id',
                size: content.length,
                hasCurriculum: content.includes('curriculum'),
                hasSections: content.includes('sections'),
                hasItems: content.includes('"items"')
            });
        }
    });
    
    if (largeScripts.length > 0) {
        console.log(`\n   Scripts lớn (>50KB): ${largeScripts.length}`);
        largeScripts.forEach((s, i) => {
            console.log(`   ${i + 1}. ID: ${s.id}, Size: ${(s.size / 1024).toFixed(2)} KB`);
            console.log(`      Has curriculum: ${s.hasCurriculum}, Has sections: ${s.hasSections}, Has items: ${s.hasItems}`);
        });
    }
    
    // 3. Tìm trong HTML
    console.log('\n=== 3. Kiểm tra HTML elements ===');
    const curriculumElements = $('[class*="curriculum"], [data-purpose*="curriculum"], [id*="curriculum"]');
    console.log(`   Elements có "curriculum": ${curriculumElements.length}`);
    
    const sectionElements = $('[class*="section"], [data-purpose*="section"]');
    console.log(`   Elements có "section": ${sectionElements.length}`);
    
    // 4. Tìm JSON-LD
    console.log('\n=== 4. Kiểm tra JSON-LD ===');
    const jsonLd = $('script[type="application/ld+json"]');
    console.log(`   JSON-LD scripts: ${jsonLd.length}`);
    jsonLd.each((i, elem) => {
        try {
            const data = JSON.parse($(elem).html());
            if (data['@type'] === 'Course') {
                console.log(`   ✅ Tìm thấy Course JSON-LD`);
                console.log(`      Title: ${data.name || 'N/A'}`);
            }
        } catch (e) {
            // Ignore
        }
    });
    
    // 5. Tìm window.udemy hoặc các biến global
    console.log('\n=== 5. Tìm window variables ===');
    scripts.each((i, elem) => {
        const content = $(elem).html();
        if (content) {
            if (content.includes('window.udemy')) {
                console.log('   ✅ Tìm thấy window.udemy');
            }
            if (content.includes('__NEXT_DATA__') && !$(elem).attr('id')) {
                console.log('   ✅ Tìm thấy __NEXT_DATA__ (không có id)');
            }
        }
    });
    
    console.log('\n✅ Hoàn thành phân tích!\n');
}

// Main
const url = process.argv[2] || 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
analyzeCourseStructure(url).catch(console.error);
