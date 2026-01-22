#!/usr/bin/env node
/**
 * Kiểm tra nội dung script tag chứa curriculum
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function inspectScriptContent(url) {
    console.log(`\n🔍 Kiểm tra script content từ: ${url}\n`);
    
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {}
    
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
    
    const $ = cheerio.load(response.body);
    
    // Tìm script lớn
    let foundScript = null;
    $('script').each((i, elem) => {
        const content = $(elem).html();
        if (!content || content.length < 50000) return;
        
        if (content.includes('curriculum') && content.includes('sections')) {
            foundScript = content;
            return false; // Break
        }
    });
    
    if (foundScript) {
        console.log(`✅ Tìm thấy script lớn (${(foundScript.length / 1024).toFixed(2)} KB)\n`);
        
        // Lưu một phần để xem
        const sample = foundScript.substring(0, 5000);
        console.log('=== Sample đầu tiên (5000 chars) ===');
        console.log(sample);
        console.log('\n=== Sample cuối cùng (5000 chars) ===');
        console.log(foundScript.substring(foundScript.length - 5000));
        
        // Tìm các pattern có thể
        console.log('\n=== Tìm các pattern ===');
        
        // Tìm "sections"
        const sectionsMatches = foundScript.match(/"sections"\s*:\s*\[/g);
        console.log(`Tìm thấy "sections": ${sectionsMatches ? sectionsMatches.length : 0} lần`);
        
        // Tìm "curriculum"
        const curriculumMatches = foundScript.match(/"curriculum"\s*:/g);
        console.log(`Tìm thấy "curriculum": ${curriculumMatches ? curriculumMatches.length : 0} lần`);
        
        // Tìm "items"
        const itemsMatches = foundScript.match(/"items"\s*:\s*\[/g);
        console.log(`Tìm thấy "items": ${itemsMatches ? itemsMatches.length : 0} lần`);
        
        // Tìm vị trí của "curriculum"
        const curriculumIdx = foundScript.indexOf('"curriculum"');
        if (curriculumIdx > 0) {
            console.log(`\nVị trí "curriculum": ${curriculumIdx}`);
            console.log('Context (200 chars before and after):');
            const start = Math.max(0, curriculumIdx - 100);
            const end = Math.min(foundScript.length, curriculumIdx + 100);
            console.log(foundScript.substring(start, end));
        }
        
        // Lưu toàn bộ vào file để phân tích
        await fs.writeFile('script_content_full.txt', foundScript, 'utf-8');
        console.log('\n💾 Đã lưu toàn bộ script content vào script_content_full.txt');
    } else {
        console.log('❌ Không tìm thấy script lớn chứa curriculum');
    }
}

const url = process.argv[2] || 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
inspectScriptContent(url).catch(console.error);
