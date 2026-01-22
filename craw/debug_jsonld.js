#!/usr/bin/env node
/**
 * Script để debug và xem nội dung JSON-LD từ trang Udemy
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function debugJsonLd(url) {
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
        
        // Tìm tất cả JSON-LD scripts
        const jsonLdScripts = $('script[type="application/ld+json"]');
        
        console.log(`📋 Tìm thấy ${jsonLdScripts.length} JSON-LD script(s)\n`);
        
        if (jsonLdScripts.length === 0) {
            console.log('❌ Không tìm thấy JSON-LD scripts');
            return;
        }
        
        jsonLdScripts.each((i, elem) => {
            try {
                const scriptContent = $(elem).html();
                if (!scriptContent) return;
                
                console.log(`\n=== JSON-LD Script ${i + 1} ===`);
                console.log(`Size: ${(scriptContent.length / 1024).toFixed(2)} KB\n`);
                
                // Parse JSON-LD
                let jsonLdData = null;
                
                if (scriptContent.trim().startsWith('[')) {
                    jsonLdData = JSON.parse(scriptContent);
                    if (Array.isArray(jsonLdData)) {
                        console.log(`📦 Type: Array với ${jsonLdData.length} items\n`);
                        jsonLdData.forEach((item, idx) => {
                            console.log(`  Item ${idx + 1}:`);
                            console.log(`    @type: ${item['@type'] || 'N/A'}`);
                            console.log(`    name: ${item.name || item.headline || 'N/A'}`);
                            if (item['@type'] === 'Course' || item['@type']?.includes('Course')) {
                                console.log(`    ✅ Đây là Course object!`);
                            }
                            console.log('');
                        });
                        
                        // Tìm Course object
                        const courseObj = jsonLdData.find(item => {
                            const type = item['@type'];
                            return type === 'Course' || 
                                   type === 'http://schema.org/Course' ||
                                   type === 'https://schema.org/Course' ||
                                   (Array.isArray(type) && type.some(t => t.includes('Course')));
                        });
                        
                        if (courseObj) {
                            console.log('\n📚 Course Object Details:');
                            console.log(JSON.stringify(courseObj, null, 2));
                            
                            // Tìm sections
                            console.log('\n🔍 Đang tìm sections...');
                            const findSections = (obj, depth = 0) => {
                                if (depth > 10) return null;
                                if (!obj || typeof obj !== 'object') return null;
                                
                                if (obj.sections && Array.isArray(obj.sections)) {
                                    return obj.sections;
                                }
                                if (obj.curriculum && obj.curriculum.sections && Array.isArray(obj.curriculum.sections)) {
                                    return obj.curriculum.sections;
                                }
                                
                                for (const key in obj) {
                                    if (obj.hasOwnProperty(key) && typeof obj[key] === 'object') {
                                        const found = findSections(obj[key], depth + 1);
                                        if (found) return found;
                                    }
                                }
                                return null;
                            };
                            
                            const sections = findSections(courseObj);
                            if (sections) {
                                console.log(`✅ Tìm thấy ${sections.length} sections!`);
                                console.log(JSON.stringify(sections.slice(0, 1), null, 2)); // Show first section
                            } else {
                                console.log('❌ Không tìm thấy sections trong Course object');
                                console.log('📋 Các keys có trong Course object:');
                                console.log(Object.keys(courseObj).join(', '));
                            }
                        }
                    }
                } else {
                    jsonLdData = JSON.parse(scriptContent);
                    console.log(`📦 Type: Object`);
                    console.log(`    @type: ${jsonLdData['@type'] || 'N/A'}`);
                    console.log(`    name: ${jsonLdData.name || jsonLdData.headline || 'N/A'}`);
                    
                    // Hiển thị toàn bộ nội dung
                    console.log('\n📄 Full JSON-LD Content:');
                    console.log(JSON.stringify(jsonLdData, null, 2));
                    
                    if (jsonLdData['@type'] === 'Course' || jsonLdData['@type']?.includes('Course')) {
                        console.log(`    ✅ Đây là Course object!`);
                    } else {
                        console.log(`    ⚠️  Không phải Course object, đây là: ${jsonLdData['@type'] || 'Unknown'}`);
                    }
                }
                
            } catch (e) {
                console.error(`❌ Lỗi parse JSON-LD script ${i + 1}: ${e.message}`);
            }
        });
        
    } catch (error) {
        console.error(`❌ Lỗi khi fetch: ${error.message}`);
    }
}

// Main
async function main() {
    const url = process.argv[2] || 'https://www.udemy.com/course/japanese-n5-course-vn';
    await debugJsonLd(url);
}

if (require.main === module) {
    main().catch(console.error);
}

module.exports = { debugJsonLd };
