const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

// Tìm script tags có chứa cả "curriculum" và "sections"
const candidates = [];

$('script').each((i, elem) => {
    const content = $(elem).html();
    if (content && content.includes('curriculum') && content.includes('sections')) {
        const length = content.length;
        const hasCourse = content.includes('"course"');
        const hasNextF = content.includes('__next_f');
        
        candidates.push({
            index: i,
            length: length,
            hasCourse: hasCourse,
            hasNextF: hasNextF
        });
    }
});

console.log(`Tìm thấy ${candidates.length} script tags có curriculum và sections:\n`);
candidates.forEach(c => {
    console.log(`Script ${c.index}: length=${c.length}, hasCourse=${c.hasCourse}, hasNextF=${c.hasNextF}`);
});

// Tìm script lớn nhất
if (candidates.length > 0) {
    const largest = candidates.reduce((a, b) => a.length > b.length ? a : b);
    console.log(`\nScript lớn nhất: Script ${largest.index} (${largest.length} chars)`);
    
    const script = $('script').eq(largest.index).html();
    
    // Đếm sections
    const sectionMatches = script.match(/\"title\":\s*\"Bài \d+:/g);
    console.log(`Có ${sectionMatches ? sectionMatches.length : 0} section titles`);
    
    // Kiểm tra có Bài 15 không
    const hasBai15 = script.includes('Bài 15:');
    console.log(`Có Bài 15: ${hasBai15}`);
    
    // Tìm vị trí "sections"
    const sectionsPos = script.indexOf('"sections"');
    if (sectionsPos >= 0) {
        console.log(`\nTìm thấy "sections" tại vị trí ${sectionsPos}`);
        console.log('Context (200 chars around):');
        console.log(script.substring(Math.max(0, sectionsPos - 100), sectionsPos + 100));
    }
}
