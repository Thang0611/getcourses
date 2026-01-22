#!/usr/bin/env node
/**
 * Debug script để kiểm tra cấu trúc curriculum trong __NEXT_DATA__
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function debugCurriculum() {
    const { gotScraping } = await import('got-scraping');
    const url = 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
    
    // Load cookies
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {
        console.log('No cookies file');
    }
    
    console.log('Fetching page...');
    const response = await gotScraping({
        url: url,
        method: 'GET',
        http2: true,
        headers: {
            'Cookie': cookies,
            'Referer': url,
        },
        timeout: { request: 30000 }
    });
    
    const $ = cheerio.load(response.body);
    
    // Tìm __NEXT_DATA__
    const nextDataScript = $('script#__NEXT_DATA__').html();
    if (!nextDataScript) {
        console.log('❌ Không tìm thấy __NEXT_DATA__');
        return;
    }
    
    console.log('✅ Tìm thấy __NEXT_DATA__');
    const data = JSON.parse(nextDataScript);
    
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
        ['props'],
    ];
    
    console.log('\n=== Tìm kiếm curriculum ===');
    for (const path of paths) {
        const found = findPath(data, path);
        if (found) {
            console.log(`\n✅ Tìm thấy tại: ${path.join(' -> ')}`);
            console.log('Type:', Array.isArray(found) ? 'Array' : typeof found);
            if (Array.isArray(found)) {
                console.log('Length:', found.length);
                if (found.length > 0) {
                    console.log('First item keys:', Object.keys(found[0]).slice(0, 10));
                }
            } else if (typeof found === 'object') {
                console.log('Keys:', Object.keys(found).slice(0, 20));
                if (found.sections) {
                    console.log('Has sections:', Array.isArray(found.sections), 'Length:', found.sections?.length);
                }
            }
        }
    }
    
    // Tìm trong toàn bộ object
    console.log('\n=== Tìm "curriculum" trong toàn bộ object ===');
    const searchFor = (obj, key, path = []) => {
        if (typeof obj !== 'object' || obj === null) return [];
        
        const results = [];
        if (key in obj) {
            results.push({ path: [...path, key], value: obj[key] });
        }
        
        for (const k in obj) {
            if (typeof obj[k] === 'object' && obj[k] !== null) {
                results.push(...searchFor(obj[k], key, [...path, k]));
            }
        }
        
        return results;
    };
    
    const curriculumResults = searchFor(data, 'curriculum');
    console.log(`Tìm thấy ${curriculumResults.length} kết quả với key "curriculum":`);
    curriculumResults.forEach((r, i) => {
        console.log(`\n${i + 1}. Path: ${r.path.join(' -> ')}`);
        if (Array.isArray(r.value)) {
            console.log(`   Type: Array, Length: ${r.value.length}`);
        } else if (typeof r.value === 'object') {
            console.log(`   Type: Object, Keys: ${Object.keys(r.value).slice(0, 10).join(', ')}`);
        }
    });
    
    // Tìm "sections"
    console.log('\n=== Tìm "sections" trong toàn bộ object ===');
    const sectionsResults = searchFor(data, 'sections');
    console.log(`Tìm thấy ${sectionsResults.length} kết quả với key "sections":`);
    sectionsResults.slice(0, 5).forEach((r, i) => {
        console.log(`\n${i + 1}. Path: ${r.path.join(' -> ')}`);
        if (Array.isArray(r.value)) {
            console.log(`   Type: Array, Length: ${r.value.length}`);
            if (r.value.length > 0) {
                console.log(`   First item keys: ${Object.keys(r.value[0]).slice(0, 10).join(', ')}`);
            }
        }
    });
}

debugCurriculum().catch(console.error);
