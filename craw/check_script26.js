const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

const script = $('script').eq(26).html();
console.log('Script 26 length:', script.length);
console.log('\nFirst 1000 chars:');
console.log(script.substring(0, 1000));

console.log('\nChecking for sections:');
const bai10 = script.includes('Bài 10:');
const bai15 = script.includes('Bài 15:');
console.log('Có Bài 10:', bai10);
console.log('Có Bài 15:', bai15);

// Tìm tất cả "Bài X:"
const baiMatches = script.match(/Bài \d+:/g);
if (baiMatches) {
    console.log(`\nTìm thấy ${baiMatches.length} sections:`, baiMatches.slice(0, 10));
}

// Kiểm tra có curriculum không
const hasCurriculum = script.includes('curriculum');
const hasSections = script.includes('"sections"');
console.log('\nHas curriculum:', hasCurriculum);
console.log('Has sections:', hasSections);
