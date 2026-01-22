#!/usr/bin/env node
/**
 * Debug script để kiểm tra HTML và tìm dữ liệu curriculum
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
    console.log(`📄 HTML length: ${response.body.length} characters\n`);
    
    const $ = cheerio.load(response.body);
    
    // Kiểm tra các keywords
    const keywords = ['__NEXT_DATA__', 'curriculum', 'sections', 'window.udemy', 'udemy.course'];
    
    console.log('🔍 Tìm kiếm keywords trong HTML:');
    keywords.forEach(keyword => {
        const count = (response.body.match(new RegExp(keyword, 'gi')) || []).length;
        console.log(`   ${keyword}: ${count} lần`);
    });
    
    // Kiểm tra script tags
    console.log('\n📜 Kiểm tra script tags:');
    const scripts = [];
    $('script').each((i, elem) => {
        const content = $(elem).html() || '';
        const id = $(elem).attr('id') || '';
        const type = $(elem).attr('type') || '';
        
        if (content.length > 100) {
            scripts.push({
                index: i,
                id: id,
                type: type,
                length: content.length,
                hasNextData: content.includes('__NEXT_DATA__'),
                hasCurriculum: content.includes('curriculum'),
                hasSections: content.includes('sections')
            });
        }
    });
    
    console.log(`   Tổng số script tags: ${$('script').length}`);
    console.log(`   Script tags có nội dung > 100 chars: ${scripts.length}`);
    
    const relevantScripts = scripts.filter(s => s.hasNextData || s.hasCurriculum || s.hasSections);
    if (relevantScripts.length > 0) {
        console.log('\n✅ Tìm thấy script tags liên quan:');
        relevantScripts.forEach(s => {
            console.log(`   Script #${s.index}:`);
            console.log(`     - ID: ${s.id || 'none'}`);
            console.log(`     - Type: ${s.type || 'none'}`);
            console.log(`     - Length: ${s.length}`);
            console.log(`     - Has __NEXT_DATA__: ${s.hasNextData}`);
            console.log(`     - Has curriculum: ${s.hasCurriculum}`);
            console.log(`     - Has sections: ${s.hasSections}`);
        });
        
        // Lưu script có chứa curriculum
        const curriculumScript = relevantScripts.find(s => s.hasCurriculum || s.hasSections);
        if (curriculumScript) {
            const scriptContent = $('script').eq(curriculumScript.index).html();
            await fs.writeFile(
                'debug_curriculum_script.js',
                scriptContent.substring(0, 50000), // First 50k chars
                'utf-8'
            );
            console.log('\n💾 Đã lưu script content vào: debug_curriculum_script.js');
        }
    } else {
        console.log('\n❌ Không tìm thấy script tags có chứa curriculum/sections');
    }
    
    // Kiểm tra xem có phải là trang login không
    if (response.body.includes('login') || response.body.includes('sign in')) {
        console.log('\n⚠️  Có thể đang ở trang login');
    }
    
    // Lưu HTML sample
    await fs.writeFile(
        'debug_html_sample.html',
        response.body.substring(0, 50000),
        'utf-8'
    );
    console.log('\n💾 Đã lưu HTML sample vào: debug_html_sample.html');
}

main().catch(console.error);
