const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

const script = $('script').eq(45).html();
console.log('Script 45 length:', script.length);

// Tìm các patterns khác nhau
console.log('\nChecking patterns:');
console.log('Has __next_f:', script.includes('__next_f'));
console.log('Has self.__next_f:', script.includes('self.__next_f'));
console.log('Has __next_f.push:', script.includes('__next_f.push'));

// Tìm vị trí "curriculum"
const curriculumPos = script.indexOf('curriculum');
if (curriculumPos >= 0) {
    console.log(`\nTìm thấy "curriculum" tại vị trí ${curriculumPos}`);
    console.log('Context (300 chars around):');
    console.log(script.substring(Math.max(0, curriculumPos - 150), curriculumPos + 150));
}

// Tìm vị trí "sections"
const sectionsPos = script.indexOf('"sections"');
if (sectionsPos >= 0) {
    console.log(`\nTìm thấy "sections" tại vị trí ${sectionsPos}`);
    console.log('Context (300 chars around):');
    console.log(script.substring(Math.max(0, sectionsPos - 150), sectionsPos + 150));
}

// Tìm "Bài 15"
const bai15Pos = script.indexOf('Bài 15:');
if (bai15Pos >= 0) {
    console.log(`\nTìm thấy "Bài 15:" tại vị trí ${bai15Pos}`);
    console.log('Context (200 chars around):');
    console.log(script.substring(Math.max(0, bai15Pos - 100), bai15Pos + 100));
}
