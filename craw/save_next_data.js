#!/usr/bin/env node
/**
 * Script để lưu __NEXT_DATA__ ra file để debug
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function saveNextData() {
    const { gotScraping } = await import('got-scraping');
    
    const url = 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
    
    // Load cookies
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {}
    
    console.log('Fetching...');
    const response = await gotScraping({
        url: url,
        method: 'GET',
        http2: true,
        headers: { 'Cookie': cookies, 'Referer': url },
        timeout: { request: 30000 }
    });
    
    const $ = cheerio.load(response.body);
    
    // Tìm __NEXT_DATA__
    const nextDataScript = $('script#__NEXT_DATA__').html();
    if (!nextDataScript) {
        console.log('❌ Không tìm thấy __NEXT_DATA__');
        return;
    }
    
    const data = JSON.parse(nextDataScript);
    
    // Lưu toàn bộ data
    await fs.writeFile('next_data_full.json', JSON.stringify(data, null, 2));
    console.log('✅ Đã lưu next_data_full.json');
    
    // Tìm và lưu course data
    const findCourse = (obj, path = []) => {
        if (typeof obj !== 'object' || obj === null) return [];
        
        const results = [];
        if (obj.course || obj.curriculum || obj.sections) {
            results.push({ path, data: obj });
        }
        
        for (const key in obj) {
            if (typeof obj[key] === 'object' && obj[key] !== null && path.length < 10) {
                results.push(...findCourse(obj[key], [...path, key]));
            }
        }
        
        return results;
    };
    
    const courseResults = findCourse(data);
    console.log(`Tìm thấy ${courseResults.length} objects có course/curriculum/sections`);
    
    if (courseResults.length > 0) {
        await fs.writeFile('next_data_course.json', JSON.stringify(courseResults.slice(0, 3), null, 2));
        console.log('✅ Đã lưu next_data_course.json (first 3 results)');
        
        // Tìm path đến curriculum
        courseResults.slice(0, 3).forEach((r, i) => {
            console.log(`\nResult ${i + 1}: Path = ${r.path.join(' -> ')}`);
            if (r.data.curriculum) {
                console.log('  Has curriculum:', !!r.data.curriculum);
                if (r.data.curriculum.sections) {
                    console.log('  Has sections:', Array.isArray(r.data.curriculum.sections), 'Length:', r.data.curriculum.sections?.length);
                }
            }
            if (r.data.sections) {
                console.log('  Has sections (direct):', Array.isArray(r.data.sections), 'Length:', r.data.sections?.length);
            }
        });
    }
}

saveNextData().catch(console.error);
