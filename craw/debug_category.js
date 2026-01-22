#!/usr/bin/env node
/**
 * Script để debug và tìm category/topic của khóa học
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function debugCategory(url) {
    const { gotScraping } = await import('got-scraping');
    
    // Load cookies nếu có
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {
        // Không có cookies file, tiếp tục
    }
    
    console.log(`\n📡 Đang fetch: ${url}`);
    
    const response = await gotScraping({
        url: url,
        method: 'GET',
        http2: true,
        headers: { 
            'Cookie': cookies, 
            'Referer': url,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9,vi-VN;q=0.8,vi;q=0.7'
        },
        timeout: { request: 30000 }
    });
    
    const $ = cheerio.load(response.body);
    
    console.log('\n=== 1. Tìm topic/category links ===');
    $('a[href*="topic"], a[href*="category"], a[href*="/topic/"]').each((i, elem) => {
        const href = $(elem).attr('href');
        const text = $(elem).text().trim();
        if (text && text.length < 100) {
            console.log(`  - "${text}" -> ${href}`);
        }
    });
    
    console.log('\n=== 2. Tìm breadcrumb ===');
    const breadcrumbSelectors = [
        '[data-purpose="breadcrumb"]',
        '.breadcrumb',
        'nav[aria-label*="breadcrumb"]',
        '[class*="breadcrumb"]',
        'nav ol',
        '[role="navigation"] ol'
    ];
    
    breadcrumbSelectors.forEach(selector => {
        const elems = $(selector);
        if (elems.length > 0) {
            console.log(`  - Selector "${selector}": ${elems.length} found`);
            elems.each((i, elem) => {
                const text = $(elem).text().trim();
                const html = $(elem).html();
                if (text && text.length < 200) {
                    console.log(`    Text: "${text}"`);
                    console.log(`    HTML: ${html?.substring(0, 150)}...`);
                }
            });
        }
    });
    
    console.log('\n=== 3. Tìm trong JSON-LD ===');
    $('script[type="application/ld+json"]').each((i, elem) => {
        try {
            const scriptContent = $(elem).html();
            if (!scriptContent) return;
            
            let jsonLdData = null;
            if (scriptContent.trim().startsWith('[')) {
                jsonLdData = JSON.parse(scriptContent);
                if (Array.isArray(jsonLdData)) {
                    jsonLdData = jsonLdData.find(item => {
                        const type = item['@type'];
                        return type === 'Course' || (Array.isArray(type) && type.some(t => t.includes('Course')));
                    });
                }
            } else {
                jsonLdData = JSON.parse(scriptContent);
                
                if (jsonLdData['@graph'] && Array.isArray(jsonLdData['@graph'])) {
                    jsonLdData = jsonLdData['@graph'].find(item => {
                        const type = item['@type'];
                        return type === 'Course' || (Array.isArray(type) && type.some(t => t.includes('Course')));
                    });
                }
            }
            
            if (jsonLdData) {
                if (jsonLdData.about) {
                    console.log('  - about:', JSON.stringify(jsonLdData.about, null, 2));
                }
                if (jsonLdData.category) {
                    console.log('  - category:', JSON.stringify(jsonLdData.category, null, 2));
                }
                if (jsonLdData.keywords) {
                    console.log('  - keywords:', JSON.stringify(jsonLdData.keywords, null, 2));
                }
            }
        } catch (e) {
            // Ignore
        }
    });
    
    console.log('\n=== 4. Tìm trong __NEXT_DATA__ ===');
    const nextDataScript = $('script#__NEXT_DATA__').html();
    if (nextDataScript) {
        try {
            const nextData = JSON.parse(nextDataScript);
            
            // Tìm course data
            const findCourseData = (obj) => {
                if (typeof obj !== 'object' || obj === null) return null;
                if (obj.course) return obj.course;
                if (obj.props?.pageProps?.course) return obj.props.pageProps.course;
                
                for (const key in obj) {
                    if (key.toLowerCase().includes('course')) {
                        const found = findCourseData(obj[key]);
                        if (found) return found;
                    }
                }
                return null;
            };
            
            const courseData = findCourseData(nextData);
            if (courseData) {
                console.log('  - primaryCategory:', JSON.stringify(courseData.primaryCategory, null, 2));
                console.log('  - categories:', JSON.stringify(courseData.categories, null, 2));
                console.log('  - topicId:', courseData.topicId);
                console.log('  - topic:', courseData.topic);
            }
        } catch (e) {
            console.log('  - Lỗi parse __NEXT_DATA__:', e.message);
        }
    }
    
    console.log('\n=== 5. Tìm trong các script tags khác ===');
    $('script').each((i, elem) => {
        const content = $(elem).html();
        if (content && content.includes('Japanese Language') && content.length < 5000) {
            console.log(`  - Script ${i}: ${content.substring(0, 200)}...`);
        }
    });
}

// Run
const url = process.argv[2] || 'https://www.udemy.com/course/japanese-n5-course-vn/';
debugCategory(url).catch(console.error);
