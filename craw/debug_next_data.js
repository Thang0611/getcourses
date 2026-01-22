#!/usr/bin/env node
/**
 * Debug script để kiểm tra __NEXT_DATA__ trong HTML
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function main() {
    const { gotScraping } = await import('got-scraping');
    
    const url = 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
    
    // Load cookies
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {
        console.log('⚠️  Không tìm thấy cookies.txt');
    }
    
    console.log('📡 Đang fetch page...');
    const response = await gotScraping({
        url: url,
        method: 'GET',
        http2: true,
        headerGeneratorOptions: {
            browsers: [{ name: 'chrome', minVersion: 110 }],
            devices: ['desktop'],
            operatingSystems: ['windows'],
        },
        headers: {
            'Cookie': cookies,
            'Referer': url,
            'Accept-Language': 'en-US,en;q=0.9,vi-VN;q=0.8,vi;q=0.7',
            'Cache-Control': 'no-cache',
            'Upgrade-Insecure-Requests': '1',
        },
        https: { rejectUnauthorized: false },
        retry: { limit: 0 },
        timeout: { request: 30000 }
    });
    
    console.log(`✅ Status: ${response.statusCode}`);
    
    const $ = cheerio.load(response.body);
    
    // Tìm __NEXT_DATA__
    const nextDataScript = $('script#__NEXT_DATA__').html();
    
    if (nextDataScript) {
        console.log('✅ Tìm thấy __NEXT_DATA__ script tag');
        console.log(`   Length: ${nextDataScript.length} characters`);
        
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
            ];
            
            console.log('\n🔍 Đang tìm curriculum...');
            for (const path of paths) {
                const found = findPath(data, path);
                if (found) {
                    console.log(`✅ Tìm thấy tại: ${path.join(' -> ')}`);
                    if (Array.isArray(found)) {
                        console.log(`   Type: Array, Length: ${found.length}`);
                        if (found.length > 0) {
                            console.log(`   First item keys: ${Object.keys(found[0]).slice(0, 10).join(', ')}`);
                        }
                    } else if (found.sections) {
                        console.log(`   Type: Object, có sections: ${Array.isArray(found.sections)}`);
                        if (Array.isArray(found.sections)) {
                            console.log(`   Sections length: ${found.sections.length}`);
                        }
                    } else {
                        console.log(`   Type: Object, keys: ${Object.keys(found).slice(0, 10).join(', ')}`);
                    }
                    break;
                }
            }
            
            // Lưu một phần data để kiểm tra
            await fs.writeFile(
                'debug_next_data_sample.json',
                JSON.stringify(data, null, 2).substring(0, 10000),
                'utf-8'
            );
            console.log('\n💾 Đã lưu sample vào: debug_next_data_sample.json');
            
        } catch (e) {
            console.log(`❌ Lỗi parse JSON: ${e.message}`);
        }
    } else {
        console.log('❌ Không tìm thấy __NEXT_DATA__ script tag');
        
        // Kiểm tra các script tags khác
        const scripts = $('script').length;
        console.log(`   Tổng số script tags: ${scripts}`);
        
        // Tìm script có chứa __NEXT_DATA__
        let foundInScript = false;
        $('script').each((i, elem) => {
            const content = $(elem).html() || '';
            if (content.includes('__NEXT_DATA__')) {
                foundInScript = true;
                console.log(`   ✅ Tìm thấy __NEXT_DATA__ trong script tag #${i}`);
            }
        });
        
        if (!foundInScript) {
            console.log('   ❌ Không tìm thấy __NEXT_DATA__ trong bất kỳ script tag nào');
        }
    }
}

main().catch(console.error);
