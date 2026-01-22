#!/usr/bin/env node
/**
 * Debug script để kiểm tra việc trích xuất __next_f
 */

const cheerio = require('cheerio');
const fs = require('fs').promises;

async function debugNextF() {
    const url = 'https://www.udemy.com/course/the-complete-web-development-bootcamp/';
    
    let cookies = '';
    try {
        cookies = await fs.readFile('cookies.txt', 'utf-8');
    } catch (e) {}
    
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
    
    const $ = cheerio.load(response.body);
    
    // Tìm script chứa __next_f
    let foundScript = null;
    $('script').each((i, elem) => {
        const content = $(elem).html();
        if (content && content.includes('__next_f') && content.includes('curriculum')) {
            foundScript = content;
            return false;
        }
    });
    
    if (!foundScript) {
        console.log('❌ Không tìm thấy script chứa __next_f');
        return;
    }
    
    console.log('✅ Tìm thấy script chứa __next_f\n');
    
    // Test extraction logic
    const pushStart = 'self.__next_f.push([1,"';
    const pushIdx = foundScript.indexOf(pushStart);
    
    console.log(`Push start index: ${pushIdx}`);
    
    if (pushIdx >= 0) {
        const jsonStart = pushIdx + pushStart.length;
        const pushEnd = foundScript.lastIndexOf('"])', foundScript.length);
        
        console.log(`JSON start: ${jsonStart}, End: ${pushEnd}`);
        console.log(`JSON string length: ${pushEnd - jsonStart}`);
        
        if (pushEnd > jsonStart) {
            let jsonString = foundScript.substring(jsonStart, pushEnd);
            console.log(`\nFirst 200 chars: ${jsonString.substring(0, 200)}`);
            
            // Unescape
            jsonString = jsonString
                .replace(/\\"/g, '"')
                .replace(/\\\\/g, '\\')
                .replace(/\\n/g, '\n')
                .replace(/\\r/g, '\r')
                .replace(/\\t/g, '\t')
                .replace(/\\u([0-9a-fA-F]{4})/g, (m, code) => String.fromCharCode(parseInt(code, 16)));
            
            console.log(`\nAfter unescape, first 200 chars:`);
            console.log(jsonString.substring(0, 200));
            
            // Tìm null,{
            const nullIdx = jsonString.indexOf('null,{');
            console.log(`\nnull,{ index: ${nullIdx}`);
            
            if (nullIdx >= 0) {
                const objStart = nullIdx + 'null,'.length;
                const objEnd = jsonString.lastIndexOf('}]');
                console.log(`Object start: ${objStart}, End: ${objEnd}`);
                
                if (objEnd > objStart) {
                    const actualJsonStr = jsonString.substring(objStart, objEnd);
                    console.log(`\nActual JSON length: ${actualJsonStr.length}`);
                    console.log(`First 300 chars: ${actualJsonStr.substring(0, 300)}`);
                    
                    try {
                        const data = JSON.parse(actualJsonStr);
                        console.log('\n✅ Parse thành công!');
                        console.log(`Type: ${typeof data}`);
                        console.log(`Keys: ${Object.keys(data).slice(0, 10).join(', ')}`);
                        
                        // Tìm curriculum
                        if (data.course && data.course.curriculum) {
                            console.log('\n✅ Tìm thấy curriculum!');
                            const curriculum = data.course.curriculum;
                            if (curriculum.sections) {
                                console.log(`Sections: ${curriculum.sections.length}`);
                                if (curriculum.sections.length > 0) {
                                    console.log(`First section: ${curriculum.sections[0].title}`);
                                    console.log(`First section items: ${curriculum.sections[0].items?.length || 0}`);
                                }
                            }
                        } else {
                            console.log('\n⚠️  Không tìm thấy course.curriculum');
                            console.log('Đang tìm curriculum trong nested structure...');
                            
                            // Recursive search
                            const findCurriculum = (obj, path = '') => {
                                if (typeof obj !== 'object' || obj === null) return null;
                                
                                if (obj.curriculum && obj.curriculum.sections) {
                                    console.log(`Found at path: ${path}`);
                                    return obj.curriculum;
                                }
                                
                                for (const key in obj) {
                                    if (typeof obj[key] === 'object' && obj[key] !== null) {
                                        const found = findCurriculum(obj[key], path ? `${path}.${key}` : key);
                                        if (found) return found;
                                    }
                                }
                                return null;
                            };
                            
                            const curriculum = findCurriculum(data);
                            if (curriculum) {
                                console.log(`✅ Tìm thấy curriculum tại nested path!`);
                                console.log(`Sections: ${curriculum.sections?.length || 0}`);
                            } else {
                                console.log('❌ Không tìm thấy curriculum trong nested structure');
                            }
                        }
                    } catch (e) {
                        console.log(`\n❌ Parse error: ${e.message}`);
                        console.log(`Error at position: ${e.message.match(/position (\d+)/)?.[1] || 'unknown'}`);
                    }
                }
            }
        }
    }
}

debugNextF().catch(console.error);
