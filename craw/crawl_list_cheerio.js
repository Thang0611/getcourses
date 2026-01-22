#!/usr/bin/env node
/**
 * Script crawl danh sách khóa học Udemy từ file - Cheerio version
 */

const fs = require('fs').promises;
const path = require('path');
const UdemyCheerioCrawler = require('./udemy_crawler_cheerio.js');

async function loadUrlsFromFile(filename) {
    try {
        const content = await fs.readFile(filename, 'utf-8');
        const urls = content
            .split('\n')
            .map(line => line.trim())
            .filter(line => line && !line.startsWith('#'))
            .map(line => {
                if (line.startsWith('http')) {
                    return line;
                } else if (line.startsWith('www.udemy.com')) {
                    return `https://${line}`;
                } else if (line.includes('/course/')) {
                    return line.startsWith('http') ? line : `https://www.udemy.com${line}`;
                }
                return line;
            });
        return urls;
    } catch (error) {
        console.error(`Không thể đọc file ${filename}:`, error.message);
        process.exit(1);
    }
}

async function main() {
    const args = process.argv.slice(2);

    if (args.length === 0) {
        console.log(`
Crawl danh sách khóa học Udemy từ file

Cách sử dụng:
  node crawl_list_cheerio.js <input_file>
  
Tùy chọn:
  --max-concurrent <n>    Số requests đồng thời (mặc định: 5)
  --delay <ms>            Delay giữa các request (mặc định: 1000ms)
  --cookies <file>        File chứa cookies (mặc định: cookies.txt)
  --output-json <file>    File JSON output
  --output-csv <file>     File CSV output
  --resume                Tiếp tục từ file output đã có
        `);
        process.exit(0);
    }

    const inputFile = args[0];
    const options = {
        maxConcurrent: 5,
        delay: 1000,
        cookiesFile: 'cookies.txt',
    };
    let outputJson = 'udemy_courses_cheerio.json';
    let outputCsv = 'udemy_courses_cheerio.csv';
    let resume = false;

    // Parse arguments
    for (let i = 1; i < args.length; i++) {
        if (args[i] === '--max-concurrent') {
            options.maxConcurrent = parseInt(args[++i]);
        } else if (args[i] === '--delay') {
            options.delay = parseInt(args[++i]);
        } else if (args[i] === '--cookies') {
            options.cookiesFile = args[++i];
        } else if (args[i] === '--output-json') {
            outputJson = args[++i];
        } else if (args[i] === '--output-csv') {
            outputCsv = args[++i];
        } else if (args[i] === '--resume') {
            resume = true;
        }
    }

    // Load URLs
    const urls = await loadUrlsFromFile(inputFile);
    console.log(`Đã đọc ${urls.length} URLs từ ${inputFile}`);

    // Load existing courses if resume
    let existingCourses = [];
    let crawledUrls = new Set();

    if (resume) {
        try {
            const existingData = await fs.readFile(outputJson, 'utf-8');
            existingCourses = JSON.parse(existingData);
            crawledUrls = new Set(existingCourses.map(c => c.url));
            console.log(`Đã tìm thấy ${existingCourses.length} khóa học đã crawl, sẽ skip các URL đã có`);
        } catch (error) {
            // File doesn't exist, continue
        }
    }

    // Filter URLs
    const urlsToCrawl = urls.filter(url => !crawledUrls.has(url));

    if (urlsToCrawl.length === 0) {
        console.log('Tất cả URLs đã được crawl!');
        return;
    }

    console.log(`Sẽ crawl ${urlsToCrawl.length} khóa học mới`);
    console.log(`Sử dụng ${options.maxConcurrent} requests đồng thời\n`);

    // Crawl
    const crawler = new UdemyCheerioCrawler(options);
    
    // Load cookies trước khi crawl
    await crawler.loadCookies();
    
    const startTime = Date.now();

    const newCourses = await crawler.crawlCourses(urlsToCrawl);
    const elapsed = (Date.now() - startTime) / 1000;

    // Combine results
    const allCourses = [...existingCourses, ...newCourses];

    if (allCourses.length > 0) {
        await crawler.saveToJson(allCourses, outputJson);
        await crawler.saveToCsv(allCourses, outputCsv);
        console.log(`\nTổng cộng: ${allCourses.length} khóa học`);
        console.log(`  - Đã có sẵn: ${existingCourses.length}`);
        console.log(`  - Mới crawl: ${newCourses.length}`);
        console.log(`  - Thời gian: ${elapsed.toFixed(2)} giây`);
    }
}

main().catch(error => {
    console.error('Lỗi:', error);
    process.exit(1);
});
