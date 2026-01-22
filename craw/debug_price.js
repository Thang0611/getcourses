#!/usr/bin/env node
/**
 * Script để debug và tìm giá của khóa học
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function debugPrice(url) {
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
    
    console.log('\n=== 1. Tìm price elements ===');
    const priceSelectors = [
        '[data-purpose="course-price-text"]',
        '[data-purpose="price-text"]',
        '[class*="price"]',
        '[class*="Price"]',
        '[data-testid*="price"]'
    ];
    
    priceSelectors.forEach(selector => {
        const elems = $(selector);
        if (elems.length > 0) {
            console.log(`\n  Selector "${selector}": ${elems.length} found`);
            elems.each((i, elem) => {
                const text = $(elem).text().trim();
                const html = $(elem).html();
                const dataAttr = $(elem).attr('data-price');
                console.log(`    [${i}] Text: "${text}"`);
                console.log(`        HTML: ${html?.substring(0, 150)}`);
                console.log(`        data-price: ${dataAttr || 'N/A'}`);
            });
        }
    });
    
    console.log('\n=== 2. Tìm trong JSON-LD ===');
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
                if (jsonLdData.offers) {
                    console.log('  - offers:', JSON.stringify(jsonLdData.offers, null, 2));
                }
                if (jsonLdData.price) {
                    console.log('  - price:', jsonLdData.price);
                }
            }
        } catch (e) {
            // Ignore
        }
    });
    
    console.log('\n=== 3. Tìm trong __NEXT_DATA__ ===');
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
                console.log('  - price:', courseData.price);
                console.log('  - priceDetail:', JSON.stringify(courseData.priceDetail, null, 2));
                console.log('  - discount:', courseData.discount);
                console.log('  - isPaid:', courseData.isPaid);
                console.log('  - isFree:', courseData.isFree);
            }
        } catch (e) {
            console.log('  - Lỗi parse __NEXT_DATA__:', e.message);
        }
    }
    
    console.log('\n=== 4. Tìm text chứa giá ===');
    const bodyText = $('body').text();
    const pricePatterns = [
        /\$\s*(\d+(?:[.,]\d+)?)/g,
        /(\d+(?:[.,]\d+)?)\s*USD/g,
        /Free|Miễn phí/i
    ];
    
    pricePatterns.forEach((pattern, i) => {
        const matches = bodyText.match(pattern);
        if (matches && matches.length > 0) {
            console.log(`  Pattern ${i+1}:`, matches.slice(0, 5).join(', '));
        }
    });
}

// Run
const url = process.argv[2] || 'https://www.udemy.com/course/japanese-n5-course-vn/';
debugPrice(url).catch(console.error);
