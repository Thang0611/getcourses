const fs = require('fs');
const cheerio = require('cheerio');

const html = fs.readFileSync('debug_page_scan.html', 'utf8');
const $ = cheerio.load(html);

// Tìm script tag có nhiều section titles nhất
let maxCount = 0;
let bestScript = null;
let bestIndex = -1;

$('script').each((i, elem) => {
    const content = $(elem).html();
    if (content) {
        // Đếm số lần xuất hiện "Bài X:"
        const count = (content.match(/Bài \d+:/g) || []).length;
        if (count > maxCount) {
            maxCount = count;
            bestScript = content;
            bestIndex = i;
        }
    }
});

console.log(`Script ${bestIndex} có ${maxCount} section titles`);
console.log(`Script length: ${bestScript ? bestScript.length : 0}`);

if (bestScript) {
    // Tìm sections trong script này
    const sectionsMatch = bestScript.match(/"sections":\s*\[/);
    if (sectionsMatch) {
        console.log('✅ Tìm thấy sections array trong script này');
        
        // Thử tìm số lượng sections
        const sectionIdMatches = bestScript.match(/"id":\s*"[^"]+"/g);
        if (sectionIdMatches) {
            console.log(`Có ${sectionIdMatches.length} section IDs`);
        }
        
        // Tìm "Bài 15" để xem có đầy đủ không
        const bai15 = bestScript.includes('Bài 15:');
        console.log(`Có Bài 15: ${bai15 ? 'Có' : 'Không'}`);
    }
}
